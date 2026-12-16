import { createClient, SupabaseClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";

export interface FreshnessRow {
  source_id: string;
  min_date: string | null;
  max_date: string | null;
  total_rows: number | null;
  days_behind: number | null;
}

export interface MonthlyCoverageRow {
  source_id: string;
  month: string;
  days_with_data: number | null;
  price_rows: number;
  first_day: string | null;
  last_day: string | null;
}

export interface CorruptedCommodityRow {
  id: number;
  name: string;
  category: string;
  price_rows: number | null;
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
  reportMode?: "audit" | "summary";
  tableCounts: {
    commodities: number | null;
    markets: number | null;
    prices: number | null;
    forecasts: number | null;
    sourceDocuments: number | null;
    documentChunks: number | null;
    ingestionRuns: number | null;
    ingestionErrors: number | null;
    scraperLogs: number | null;
  };
  freshnessBySource: FreshnessRow[];
  monthlyCoverage2026: MonthlyCoverageRow[];
  priceAnomalies: {
    invalidAvg: number;
    invertedRange: number;
    extremeOutlier: number;
    futureDates: number;
  } | null;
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

function reportingDate(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Colombo",
  }).formatToParts(now);
  const getPart = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value;
  return `${getPart("year")}-${getPart("month")}-${getPart("day")}`;
}

const sourceIds = ["HARTI", "CBSL"] as const;

async function fetchRecentCoverage(supabase: SupabaseClient, today: string): Promise<MonthlyCoverageRow[]> {
  const [year, month] = today.split("-").map(Number);
  const periods = Array.from({ length: 6 }, (_, index) => {
    const start = new Date(Date.UTC(year, month - 6 + index, 1)).toISOString().slice(0, 10);
    const end = new Date(Date.UTC(year, month - 5 + index, 1)).toISOString().slice(0, 10);
    return { start, end };
  });

  const rows = await Promise.all(periods.flatMap(({ start, end }) => sourceIds.map(async (source_id) => {
    const result = await supabase.from("price").select("id", { count: "exact", head: true })
      .eq("source_id", source_id).gte("date", start).lt("date", end).lte("date", today)
      .abortSignal(AbortSignal.timeout(7000));
    if (result.error || result.count == null) return null;
    return { source_id, month: start.slice(0, 7), price_rows: result.count, days_with_data: null, first_day: null, last_day: null };
  })));
  return rows.filter((row): row is NonNullable<typeof row> => row !== null);
}

async function buildFallbackDataQualityReport(supabase: SupabaseClient): Promise<DataQualityReport> {
  const now = new Date();
  const today = reportingDate(now);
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
    coverage,
  ] = await Promise.all([
    supabase.from("commodity").select("id", { count: "exact", head: true }),
    supabase.from("market").select("id", { count: "exact", head: true }),
    supabase.from("price").select("id", { count: "estimated", head: true }),
    supabase.from("forecast_predictions").select("forecast_id", { count: "estimated", head: true }),
    supabase.from("source_documents").select("document_id", { count: "exact", head: true }),
    supabase.from("document_chunks").select("chunk_id", { count: "exact", head: true }),
    supabase.from("ingestion_runs").select("run_id", { count: "exact", head: true }),
    supabase.from("ingestion_errors").select("error_id", { count: "exact", head: true }),
    supabase.from("scraper_logs").select("id", { count: "exact", head: true }),
    supabase.from("ingestion_runs").select("*").order("started_at", { ascending: false }).limit(20),
    supabase.from("ingestion_errors").select("*").order("logged_at", { ascending: false }).limit(20),
    supabase.from("scraper_logs").select("*").order("started_at", { ascending: false }).limit(20),
    supabase.from("commodity").select("id, name, category").neq("quality_status", "CLEAN").limit(50),
    supabase.from("price").select("date").eq("source_id", "CBSL").lte("date", today).order("date", { ascending: false }).limit(1),
    supabase.from("price").select("date").eq("source_id", "HARTI").lte("date", today).order("date", { ascending: false }).limit(1),
    fetchRecentCoverage(supabase, today),
  ]);

  if (pricesRes.error && hartiLatest.error && cbslLatest.error) {
    throw new Error("Price data is temporarily unavailable.");
  }

  const makeFreshness = (source_id: string, max_date: string | null): FreshnessRow => ({
    source_id,
    min_date: null,
    max_date,
    total_rows: null,
    days_behind: max_date ? Math.max(0, (Date.parse(today) - Date.parse(max_date)) / 86_400_000) : null,
  });

  const freshnessBySource = [
    makeFreshness("HARTI", hartiLatest.data?.[0]?.date ?? null),
    makeFreshness("CBSL", cbslLatest.data?.[0]?.date ?? null),
  ];

  return {
    generatedAt: now.toISOString(),
    reportMode: "summary",
    tableCounts: {
      commodities: commoditiesRes.count ?? null,
      markets: marketsRes.count ?? null,
      prices: pricesRes.count ?? null,
      forecasts: forecastsRes.count ?? null,
      sourceDocuments: docsRes.count ?? null,
      documentChunks: chunksRes.count ?? null,
      ingestionRuns: runsCountRes.count ?? null,
      ingestionErrors: errorsCountRes.count ?? null,
      scraperLogs: scraperCountRes.count ?? null,
    },
    freshnessBySource,
    monthlyCoverage2026: coverage,
    priceAnomalies: null,
    corruptedCommodities: (corruptedRes.data ?? []).map((c: any) => ({
      id: c.id,
      name: c.name,
      category: c.category ?? "Unknown",
      price_rows: null,
    })),
    recentIngestionRuns: (recentRunsRes.data ?? []) as IngestionRunRow[],
    recentIngestionErrors: (recentErrorsRes.data ?? []) as IngestionErrorRow[],
    recentScraperLogs: (recentScraperRes.data ?? []) as ScraperLogRow[],
  };
}

export async function fetchDataQualityReport(): Promise<DataQualityReport> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.rpc("get_admin_data_quality_report").abortSignal(AbortSignal.timeout(3500));
  if (error || !data) return buildFallbackDataQualityReport(supabase);
  return { ...(data as DataQualityReport), reportMode: "audit" };
}
