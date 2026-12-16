import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action") || "stats";

  try {
    const supabase = getSupabaseAdmin();

    if (action === "stats") {
      const [prices, commodities, markets, documents, latest] = await Promise.all([
        supabase.from("price").select("id", { count: "estimated", head: true }),
        supabase.from("commodity").select("id", { count: "exact", head: true }),
        supabase.from("market").select("id", { count: "exact", head: true }),
        supabase.from("source_documents").select("document_id", { count: "exact", head: true }),
        supabase.from("price").select("date").order("date", { ascending: false }).limit(1),
      ]);

      return NextResponse.json({
        success: true,
        data: {
          totalPrices: prices.count ?? 0,
          commodities: commodities.count ?? 0,
          markets: markets.count ?? 0,
          documents: documents.count ?? 0,
          latestDate: latest.data?.[0]?.date ?? null,
        },
      });
    }

    if (action === "prices") {
      const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "50", 10) || 50));
      const search = (searchParams.get("search") || "").trim();
      const market = (searchParams.get("market") || "all").trim();
      const category = (searchParams.get("category") || "all").trim();
      const offset = (page - 1) * limit;

      let query = supabase
        .from("v_clean_prices")
        .select(
          "id, date, commodity_id, commodity_name, category, market_id, market_name, district, source_id, price_type, price_low, price_high, price_avg, unit",
          { count: "estimated" }
        )
        .order("date", { ascending: false })
        .order("id", { ascending: false })
        .range(offset, offset + limit - 1);

      if (search) {
        const escaped = search.slice(0, 100).replace(/[^\p{L}\p{M}\p{N} .&'-]/gu, "").trim();
        if (escaped) query = query.or(`commodity_name.ilike.%${escaped}%,market_name.ilike.%${escaped}%,source_id.ilike.%${escaped}%`);
      }
      if (market && market !== "all") {
        query = query.ilike("market_name", `%${market}%`);
      }
      if (category && category !== "all") {
        query = query.eq("category", category);
      }

      const { data, count, error } = await query;
      if (error) throw new Error(error.message);

      const total = count ?? (data?.length ?? 0);
      return NextResponse.json({
        success: true,
        records: data ?? [],
        total,
        page,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      });
    }

    if (action === "commodities") {
      const { data, error } = await supabase
        .from("commodity")
        .select("*")
        .order("id", { ascending: true })
        .limit(200);
      if (error) throw new Error(error.message);
      return NextResponse.json({ success: true, data: data ?? [] });
    }

    if (action === "markets") {
      const { data, error } = await supabase
        .from("market")
        .select("*")
        .order("id", { ascending: true })
        .limit(200);
      if (error) throw new Error(error.message);
      return NextResponse.json({ success: true, data: data ?? [] });
    }

    if (action === "documents") {
      const { data, error } = await supabase
        .from("source_documents")
        .select("*")
        .order("retrieved_at", { ascending: false })
        .limit(50);
      if (error) throw new Error(error.message);
      return NextResponse.json({ success: true, data: data ?? [] });
    }

    return NextResponse.json({ success: false, error: "Invalid action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || String(err) }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const supabase = getSupabaseAdmin();

    if (body.action === "insert") {
      const { commodity, category, market, priceLow, priceHigh, priceAvg, unit, priceType } = body;

      let { data: comm } = await supabase
        .from("commodity")
        .select("id")
        .ilike("canonical_name", commodity)
        .limit(1)
        .maybeSingle();

      if (!comm) {
        const { data: created, error } = await supabase
          .from("commodity")
          .insert({ name: commodity, canonical_name: commodity, category: category || "Vegetables", unit: unit || "Rs/kg" })
          .select("id")
          .single();
        if (error) throw new Error(error.message);
        comm = created;
      }

      let { data: mkt } = await supabase
        .from("market")
        .select("id")
        .ilike("name", market)
        .limit(1)
        .maybeSingle();

      if (!mkt) {
        const { data: created, error } = await supabase
          .from("market")
          .insert({ name: market })
          .select("id")
          .single();
        if (error) throw new Error(error.message);
        mkt = created;
      }

      const today = new Date().toISOString().split("T")[0];
      const { data: inserted, error: insErr } = await supabase
        .from("price")
        .insert({
          date: today,
          commodity_id: comm.id,
          market_id: mkt.id,
          source_id: "MANUAL_ADMIN",
          price_type: priceType || "wholesale",
          price_low: priceLow,
          price_high: priceHigh,
          price_avg: priceAvg,
          unit: unit || "Rs/kg",
          source_pdf: "Manual_Admin_Ingest",
        })
        .select("id")
        .single();

      if (insErr) throw new Error(insErr.message);
      return NextResponse.json({ success: true, insertedId: inserted.id });
    }

    return NextResponse.json({ success: false, error: "Unsupported POST action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || String(err) }, { status: 500 });
  }
}
