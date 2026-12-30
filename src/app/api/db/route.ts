import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

function priceQuality(row: { price_low: number | null; price_high: number | null; price_avg: number | null; source_pdf: string | null }) {
  const flags: string[] = [];
  const low = row.price_low == null ? null : Number(row.price_low);
  const high = row.price_high == null ? null : Number(row.price_high);
  const average = row.price_avg == null ? null : Number(row.price_avg);
  const hasLow = low != null && Number.isFinite(low);
  const hasHigh = high != null && Number.isFinite(high);
  const hasAverage = average != null && Number.isFinite(average);

  if (!hasAverage) flags.push("Missing average");
  if (!hasLow || !hasHigh) flags.push("Missing range");
  if (hasLow && hasHigh && low > high) flags.push("Inverted range");
  if (hasAverage && hasLow && average < low) flags.push("Average below low");
  if (hasAverage && hasHigh && average > high) flags.push("Average above high");
  if (!row.source_pdf) flags.push("Missing source file");

  return { quality_status: flags.length ? "REVIEW" : "READY", quality_flags: flags };
}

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

      const [commodityCatalog, marketCatalog] = await Promise.all([
        supabase.from("commodity").select("id, name, canonical_name, category, unit").order("name", { ascending: true }).limit(1000),
        supabase.from("market").select("id, name, district, province").order("name", { ascending: true }).limit(1000),
      ]);
      if (commodityCatalog.error) throw new Error(commodityCatalog.error.message);
      if (marketCatalog.error) throw new Error(marketCatalog.error.message);

      const commodities = commodityCatalog.data ?? [];
      const markets = marketCatalog.data ?? [];
      const commodityById = new Map(commodities.map((commodity) => [commodity.id, commodity]));
      const marketById = new Map(markets.map((marketRow) => [marketRow.id, marketRow]));
      const matchingCommodityIds = commodities
        .filter((commodity) => !search || [commodity.name, commodity.canonical_name, commodity.category].some((value) => value?.toLowerCase().includes(search.toLowerCase())))
        .map((commodity) => commodity.id);
      const matchingMarketIds = markets
        .filter((marketRow) => !search || [marketRow.name, marketRow.district, marketRow.province].some((value) => value?.toLowerCase().includes(search.toLowerCase())))
        .map((marketRow) => marketRow.id);

      let query = supabase
        .from("price")
        .select("id, date, commodity_id, market_id, source_id, price_type, price_low, price_high, price_avg, unit, source_pdf", { count: "exact" })
        .order("date", { ascending: false })
        .order("id", { ascending: false })
        .range(offset, offset + limit - 1);

      if (market !== "all") {
        const marketIds = markets.filter((marketRow) => marketRow.name.toLowerCase().includes(market.toLowerCase())).map((marketRow) => marketRow.id);
        query = marketIds.length ? query.in("market_id", marketIds) : query.eq("id", -1);
      }
      if (category !== "all") {
        const categoryIds = commodities.filter((commodity) => commodity.category === category).map((commodity) => commodity.id);
        query = categoryIds.length ? query.in("commodity_id", categoryIds) : query.eq("id", -1);
      }
      if (search) {
        const escaped = search.slice(0, 100).replace(/[^\p{L}\p{M}\p{N} .&'-]/gu, "").trim();
        if (escaped) {
          const clauses = [`source_id.ilike.%${escaped}%`, `source_pdf.ilike.%${escaped}%`];
          if (matchingCommodityIds.length) clauses.push(`commodity_id.in.(${matchingCommodityIds.join(",")})`);
          if (matchingMarketIds.length) clauses.push(`market_id.in.(${matchingMarketIds.join(",")})`);
          query = query.or(clauses.join(","));
        }
      }

      const { data, count, error } = await query;
      if (error) throw new Error(error.message);

      const records = (data ?? []).map((row) => ({
        ...row,
        commodity_name: commodityById.get(row.commodity_id)?.name ?? `Commodity #${row.commodity_id}`,
        category: commodityById.get(row.commodity_id)?.category ?? "Uncategorised",
        market_name: marketById.get(row.market_id)?.name ?? `Market #${row.market_id}`,
        district: marketById.get(row.market_id)?.district ?? null,
        ...priceQuality(row),
      }));
      const qualitySummary = records.reduce((summary, row) => {
        if (row.quality_status === "REVIEW") summary.review += 1;
        row.quality_flags.forEach((flag: string) => { summary.flags[flag] = (summary.flags[flag] ?? 0) + 1; });
        return summary;
      }, { review: 0, flags: {} as Record<string, number> });

      const total = count ?? records.length;
      return NextResponse.json({
        success: true,
        records,
        total,
        page,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        qualitySummary,
        catalogCounts: { commodities: commodities.length, markets: markets.length },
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
