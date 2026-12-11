import { createClient, SupabaseClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";

export interface FreshnessRow {
  source_id: string;
  min_date: string;
  max_date: string;
  total_rows: number;
  days_behind: number;
}

export interface MonthlyCoverageRow {
  source_id: string;
  month: string;
  days_with_data: number;
  price_rows: number;
  first_day: string;
  last_day: string;
}

export interface CorruptedCommodityRow {
  id: number;
  name: string;
  category: string;
  price_rows: number;
}

export interface IngestionRunRow {
  run_id: string;
  source: string;
  mode: string;
  status: string;
  stage: string | null;
  started_at: string | null;
  finished_at: string | null;
  updated_at: string | null;
  error_code: string | null;
  error_message: string | null;
  chunks_created: number;
  embeddings_created: number;
  page_count: number | null;
  tables_extracted: number | null;
}

export interface IngestionErrorRow {
  error_id: number;
  run_id: string;
  source: string;
  document_url: string;
  stage: string;
  error_code: string | null;
  error_message: string;
  logged_at: string;
}

export interface ScraperLogRow {
  id: number;
  run_id: string;
  source: string;
  mode: string;
  target_date: string | null;
  status: string;
  documents_found: number;
  rows_extracted: number;
  rows_inserted: number;
  duplicates_skipped: number;
  duration_ms: number | null;
  error_message: string | null;
  log_lines: string[];
  triggered_by: string;
  started_at: string;
  finished_at: string | null;
}

export interface DataQualityReport {
  generatedAt: string;
  tableCounts: {
    commodities: number;
    markets: number;
    prices: number;
    forecasts: number;
    sourceDocuments: number;
    documentChunks: number;
    ingestionRuns: number;
    ingestionErrors: number;
    scraperLogs: number;
  };
  freshnessBySource: FreshnessRow[];
  monthlyCoverage2026: MonthlyCoverageRow[];
  priceAnomalies: {
    invalidAvg: number;
    invertedRange: number;
    extremeOutlier: number;
    futureDates: number;
  };
  corruptedCommodities: CorruptedCommodityRow[];
  recentIngestionRuns: IngestionRunRow[];
  recentIngestionErrors: IngestionErrorRow[];
  recentScraperLogs: ScraperLogRow[];
}

function readEnvFallback(): { url?: string; key?: string } {
  const candidates = [
    path.resolve(process.cwd(), ".env.local"),
    path.resolve(process.cwd(), ".env"),
    path.resolve(process.cwd(), "../backend/ai-agent/.env"),
  ];

  let url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  let key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;

  if (url && key) return { url, key };

  for (const filePath of candidates) {
    if (!fs.existsSync(filePath)) continue;
    const content = fs.readFileSync(filePath, "utf8");
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq === -1) continue;
      const k = line.slice(0, eq).trim();
      const v = line.slice(eq + 1).trim().replace(/^['"]|['"]$/g, "");
      if (!url && (k === "SUPABASE_URL" || k === "NEXT_PUBLIC_SUPABASE_URL")) url = v;
      if (!key && (k === "SUPABASE_SERVICE_ROLE_KEY" || k === "SUPABASE_SECRET_KEY")) key = v;
    }
    if (url && key) break;
  }

  return { url, key };
}

let cachedClient: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient {
  if (cachedClient) return cachedClient;
  const { url, key } = readEnvFallback();
  if (!url || !key) {
    throw new Error(
      "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SECRET_KEY. Configure admin/.env.local."
    );
  }
  cachedClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cachedClient;
}

async function buildFallbackDataQualityReport(supabase: SupabaseClient): Promise<DataQualityReport> {
  const [
    commoditiesRes,
    marketsRes,
    pricesRes,
    forecastsRes,
    docsRes,
    chunksRes,
    runsCountRes,
    errorsCountRes,
    scraperCountRes,
    recentRunsRes,
    recentErrorsRes,
    recentScraperRes,
    corruptedRes,
    cbslLatest,
    hartiLatest,
  ] = await Promise.all([
    supabase.from("commodity").select("id", { count: "exact", head: true }),
    supabase.from("market").select("id", { count: "exact", head: true }),
    supabase.from("price").select("id", { count: "estimated", head: true }),
    supabase.from("forecast_predictions").select("forecast_id", { count: "estimated", head: true }),
    supabase.from("source_documents").select("document_id", { count: "exact", head: true }),
    supabase.from("document_chunks").select("id", { count: "exact", head: true }),
    supabase.from("ingestion_runs").select("run_id", { count: "exact", head: true }),
    supabase.from("ingestion_errors").select("error_id", { count: "exact", head: true }),
    supabase.from("scraper_logs").select("id", { count: "exact", head: true }),
    supabase.from("ingestion_runs").select("*").order("started_at", { ascending: false }).limit(20),
    supabase.from("ingestion_errors").select("*").order("logged_at", { ascending: false }).limit(20),
    supabase.from("scraper_logs").select("*").order("started_at", { ascending: false }).limit(20),
    supabase.from("commodity").select("id, name, category").neq("quality_status", "CLEAN").limit(50),
    supabase.from("price").select("date").eq("source_id", "CBSL").order("date", { ascending: false }).limit(1),
    supabase.from("price").select("date").eq("source_id", "HARTI").order("date", { ascending: false }).limit(1),
  ]);

  const todayMs = Date.now();
  const makeFreshness = (sourceId: string, latestDate?: string): FreshnessRow | null => {
    if (!latestDate) return null;
    const daysBehind = Math.max(0, Math.floor((todayMs - new Date(latestDate).getTime()) / 86_400_000));
    return { source_id: sourceId, min_date: "2015-01-01", max_date: latestDate, total_rows: 0, days_behind: daysBehind };
  };

  const freshnessBySource = [
    makeFreshness("CBSL", cbslLatest.data?.[0]?.date),
    makeFreshness("HARTI", hartiLatest.data?.[0]?.date),
  ].filter((x): x is FreshnessRow => x !== null);

  return {
    generatedAt: new Date().toISOString(),
    tableCounts: {
      commodities: commoditiesRes.count ?? 0,
      markets: marketsRes.count ?? 0,
      prices: pricesRes.count ?? 0,
      forecasts: forecastsRes.count ?? 0,
      sourceDocuments: docsRes.count ?? 0,
      documentChunks: chunksRes.count ?? 0,
      ingestionRuns: runsCountRes.count ?? 0,
      ingestionErrors: errorsCountRes.count ?? 0,
      scraperLogs: scraperCountRes.count ?? 0,
    },
    freshnessBySource,
    monthlyCoverage2026: [],
    priceAnomalies: { invalidAvg: 0, invertedRange: 0, extremeOutlier: 0, futureDates: 0 },
    corruptedCommodities: (corruptedRes.data ?? []).map((c: any) => ({
      id: c.id,
      name: c.name,
      category: c.category ?? "Unknown",
      price_rows: 0,
    })),
    recentIngestionRuns: (recentRunsRes.data ?? []) as IngestionRunRow[],
    recentIngestionErrors: (recentErrorsRes.data ?? []) as IngestionErrorRow[],
    recentScraperLogs: (recentScraperRes.data ?? []) as ScraperLogRow[],
  };
}

export async function fetchDataQualityReport(): Promise<DataQualityReport> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.rpc("get_admin_data_quality_report");
  if (error) {
    if (error.message.toLowerCase().includes("timeout")) {
      return buildFallbackDataQualityReport(supabase);
    }
    throw new Error(`Supabase RPC get_admin_data_quality_report failed: ${error.message}`);
  }
  return data as DataQualityReport;
}
