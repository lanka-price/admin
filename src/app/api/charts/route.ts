import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

function listWeekdays(startIso: string, endIso: string): string[] {
  const out: string[] = [];
  const cur = new Date(`${startIso}T00:00:00Z`);
  const end = new Date(`${endIso}T00:00:00Z`);
  while (cur <= end) {
    const dow = cur.getUTCDay();
    if (dow >= 1 && dow <= 5) {
      out.push(cur.toISOString().slice(0, 10));
    }
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const commodityIdParam = searchParams.get("commodityId");
  const marketIdParam = searchParams.get("marketId");
  const priceType = searchParams.get("priceType") || "wholesale";
  const days = Math.min(365, Math.max(14, parseInt(searchParams.get("days") || "60", 10) || 60));

  try {
    const supabase = getSupabaseAdmin();

    // Always return clean commodities & markets for selectors
    const [commoditiesRes, marketsRes] = await Promise.all([
      supabase
        .from("commodity")
        .select("id, canonical_name, category")
        .eq("quality_status", "CLEAN")
        .order("canonical_name", { ascending: true })
        .limit(200),
      supabase
        .from("market")
        .select("id, name, district")
        .order("name", { ascending: true })
        .limit(100),
    ]);

    if (commoditiesRes.error || marketsRes.error) throw new Error("The commodity or market catalog could not be loaded.");

    const commodities = (commoditiesRes.data ?? []).filter(
      (c) => typeof c.canonical_name === "string" && /^[A-Za-z]/.test(c.canonical_name) && !/[()']{2,}/.test(c.canonical_name)
    );
    const markets = marketsRes.data ?? [];

    // Default to first popular commodity/market (e.g., Beans / Peliyagoda or first available)
    const defaultComm =
      commodities.find((c) => c.canonical_name?.toLowerCase() === "beans") ?? commodities[0];
    const defaultMkt =
      markets.find((m) => m.name?.toLowerCase().includes("peliyagoda")) ??
      markets.find((m) => m.name?.toLowerCase().includes("dambulla")) ??
      markets[0];

    const commodityId = commodityIdParam ? parseInt(commodityIdParam, 10) : defaultComm?.id;
    const marketId = marketIdParam ? parseInt(marketIdParam, 10) : defaultMkt?.id;

    if (!commodityId || !marketId) {
      return NextResponse.json({
        success: true,
        commodities,
        markets,
        series: [],
        missingDates: [],
        anomalies: [],
        forecasts: [],
      });
    }

    // Find the latest observed date in DB (so date window aligns with real data)
    const { data: latestRow, error: latestError } = await supabase
      .from("price")
      .select("date, source_id, unit")
      .eq("commodity_id", commodityId)
      .eq("market_id", marketId)
      .eq("price_type", priceType)
      .order("date", { ascending: false })
      .order("source_id", { ascending: false })
      .order("id", { ascending: false })
      .limit(1);
    if (latestError) throw new Error(latestError.message);

    const anchor = latestRow?.[0];
    if (!anchor) {
      return NextResponse.json({
        success: true,
        selected: { commodityId, marketId, priceType, days },
        commodities,
        markets,
        series: [],
        missingDates: [],
        anomalies: [],
        recentRows: [],
        forecasts: [],
        direction: [],
      });
    }
    const endIso = anchor.date;
    const startDate = new Date(`${endIso}T00:00:00Z`);
    startDate.setUTCDate(startDate.getUTCDate() - days + 1);
    const startIso = startDate.toISOString().slice(0, 10);

    const [pricesRes, forecastsRes] = await Promise.all([
      supabase
        .from("price")
        .select("id, date, source_id, price_type, price_low, price_high, price_avg, unit, source_pdf")
        .eq("commodity_id", commodityId)
        .eq("market_id", marketId)
        .eq("price_type", priceType)
        .gte("date", startIso)
        .lte("date", endIso)
        .order("date", { ascending: true })
        .order("id", { ascending: false })
        .limit(1000),
      supabase
        .from("forecast_predictions")
        .select("target_date, predicted_price_avg, predicted_low_avg, predicted_high_avg, strategy, validation_status, horizon_day")
        .eq("commodity_id", commodityId)
        .eq("market_id", marketId)
        .eq("status", "ACTIVE")
        .order("target_date", { ascending: true })
        .limit(14),
    ]);

    if (pricesRes.error) throw new Error(pricesRes.error.message);

    // EXPERIMENTAL direction signals (LightGBM, walk-forward validated). Latest origin only.
    const { data: dirAll } = await supabase
      .from("direction_signals")
      .select("origin_date, horizon_bdays, prob_down, prob_flat, prob_up, predicted_direction, beats_baseline, run_id, model_version, status")
      .eq("commodity_id", commodityId)
      .eq("market_id", marketId)
      .eq("model_version", "lgbm_direction_v1")
      .order("origin_date", { ascending: false })
      .order("horizon_bdays", { ascending: true })
      .limit(40);
    const latestOrigin = dirAll?.[0]?.origin_date ?? null;
    const direction = (dirAll ?? []).filter((d) => d.origin_date === latestOrigin);

    const rawRows = pricesRes.data ?? [];
    // Plot the same reporting source and unit as the latest observation.
    const normalizeUnit = (unit: string | null) => unit?.toLowerCase().replace(/[.\s]/g, "") ?? null;
    const byDate = new Map<string, typeof rawRows>();
    for (const r of rawRows) {
      if (r.source_id !== anchor?.source_id || normalizeUnit(r.unit) !== normalizeUnit(anchor?.unit ?? null)) continue;
      const list = byDate.get(r.date) ?? [];
      list.push(r);
      byDate.set(r.date, list);
    }

    const weekdays = listWeekdays(startIso, endIso);
    const dates = [...new Set([...weekdays, ...byDate.keys()])].sort();
    const series: any[] = [];
    const missingDates: string[] = [];
    const anomalies: any[] = [];

    let prevAvg: number | null = null;
    for (const d of dates) {
      const dayRows = byDate.get(d);
      if (!dayRows || dayRows.length === 0) {
        missingDates.push(d);
        series.push({
          date: d,
          price_avg: null,
          price_low: null,
          price_high: null,
          isMissing: true,
          anomaly: null,
          rows: [],
        });
        continue;
      }

      const primary = dayRows[0];
      const avg = primary.price_avg == null ? null : Number(primary.price_avg);
      const low = primary.price_low == null ? null : Number(primary.price_low);
      const high = primary.price_high == null ? null : Number(primary.price_high);

      let anomalyReason: string | null = null;
      if (avg == null || !Number.isFinite(avg) || avg <= 0) {
        anomalyReason = "NON_POSITIVE_PRICE";
      } else if (low !== null && high !== null && low > high) {
        anomalyReason = "INVERTED_LOW_HIGH";
      } else if (prevAvg !== null && prevAvg > 0) {
        const pctChange = Math.abs(avg - prevAvg) / prevAvg;
        if (pctChange >= 0.4) {
          anomalyReason = `DAY_JUMP_${Math.round(pctChange * 100)}%`;
        }
      }

      if (anomalyReason) {
        for (const r of dayRows) {
          anomalies.push({ ...r, reason: anomalyReason, prev_avg: prevAvg });
        }
      }

      if (avg != null && Number.isFinite(avg) && avg > 0) prevAvg = avg;
      series.push({
        date: d,
        price_avg: avg,
        price_low: low,
        price_high: high,
        isMissing: false,
        anomaly: anomalyReason,
        sources: Array.from(new Set(dayRows.map((r) => r.source_id))),
        rows: dayRows,
      });
    }

    const forecasts = forecastsRes.data ?? [];
    const seriesByDate = new Map(series.map((pt) => [pt.date, pt]));
    for (const f of forecasts) {
      const existing = seriesByDate.get(f.target_date);
      if (existing) {
        existing.forecast_avg = Number(f.predicted_price_avg);
        existing.forecast_low = f.predicted_low_avg ? Number(f.predicted_low_avg) : null;
        existing.forecast_high = f.predicted_high_avg ? Number(f.predicted_high_avg) : null;
        existing.isForecast = true;
        existing.strategy = f.strategy;
        existing.validation_status = f.validation_status;
      } else {
        const pt = {
          date: f.target_date,
          price_avg: null,
          forecast_avg: Number(f.predicted_price_avg),
          forecast_low: f.predicted_low_avg ? Number(f.predicted_low_avg) : null,
          forecast_high: f.predicted_high_avg ? Number(f.predicted_high_avg) : null,
          isForecast: true,
          strategy: f.strategy,
          validation_status: f.validation_status,
        };
        series.push(pt);
        seriesByDate.set(f.target_date, pt);
      }
    }

    return NextResponse.json({
      success: true,
      selected: { commodityId, marketId, priceType, days, startIso, endIso, source: anchor?.source_id, unit: anchor?.unit },
      commodities,
      markets,
      stats: {
        totalWeekdays: weekdays.length,
        observedWeekdays: weekdays.length - missingDates.length,
        missingWeekdays: missingDates.length,
        coveragePct: weekdays.length
          ? Number((((weekdays.length - missingDates.length) / weekdays.length) * 100).toFixed(1))
          : 0,
        anomalyCount: anomalies.length,
      },
      series,
      missingDates: missingDates.reverse(),
      anomalies: anomalies.reverse(),
      recentRows: [...rawRows].reverse().slice(0, 30),
      forecasts,
      forecastsAvailable: !forecastsRes.error,
      direction,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || String(err) }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { id, price_low, price_high, price_avg } = body;
    if (!id || price_avg === undefined || Number(price_avg) <= 0) {
      return NextResponse.json({ success: false, error: "Valid id and positive price_avg required" }, { status: 400 });
    }
    if (price_low !== null && price_low !== undefined && price_high !== null && price_high !== undefined && Number(price_low) > Number(price_high)) {
      return NextResponse.json({ success: false, error: "price_low cannot exceed price_high" }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("price")
      .update({
        price_low: price_low === "" || price_low === null ? null : Number(price_low),
        price_high: price_high === "" || price_high === null ? null : Number(price_high),
        price_avg: Number(price_avg),
      })
      .eq("id", id)
      .select("id, date, price_low, price_high, price_avg")
      .single();

    if (error) throw new Error(error.message);
    return NextResponse.json({ success: true, updated: data });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || String(err) }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { date, commodity_id, market_id, source_id, price_type, price_low, price_high, price_avg, unit, source_pdf } = body;

    if (!date || !commodity_id || !market_id || !price_avg || Number(price_avg) <= 0) {
      return NextResponse.json({ success: false, error: "date, commodity_id, market_id, and positive price_avg are required" }, { status: 400 });
    }
    const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
    if (dow === 0 || dow === 6) {
      return NextResponse.json({ success: false, error: "Weekend dates are disallowed in official price records" }, { status: 400 });
    }
    if (!source_pdf || !String(source_pdf).trim()) {
      return NextResponse.json({ success: false, error: "Official source_pdf reference is required (never insert estimated prices)" }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("price")
      .upsert(
        {
          date,
          commodity_id: Number(commodity_id),
          market_id: Number(market_id),
          source_id: source_id || "HARTI",
          price_type: price_type || "wholesale",
          price_low: price_low === "" || price_low === null || price_low === undefined ? null : Number(price_low),
          price_high: price_high === "" || price_high === null || price_high === undefined ? null : Number(price_high),
          price_avg: Number(price_avg),
          unit: unit || "Rs/kg",
          source_pdf: String(source_pdf).trim(),
        },
        { onConflict: "source_id,date,commodity_id,market_id,price_type,unit" }
      )
      .select("id, date, price_avg")
      .single();

    if (error) throw new Error(error.message);
    return NextResponse.json({ success: true, inserted: data });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || String(err) }, { status: 500 });
  }
}
