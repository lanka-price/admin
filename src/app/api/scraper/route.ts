import { NextResponse } from "next/server";
import { execFile } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import util from "util";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

const execFileAsync = util.promisify(execFile);

export const dynamic = "force-dynamic";

interface DiscoveredPdf {
  source: string;
  date: string;
  url: string;
  filename: string;
}

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

function encodeUrlPath(rawUrl: string): string {
  const u = new URL(rawUrl);
  u.pathname = u.pathname
    .split("/")
    .map((seg) => encodeURIComponent(decodeURIComponent(seg)))
    .join("/");
  return u.toString();
}

async function fetchHtml(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  return await res.text();
}

async function discoverCbslDaily(): Promise<DiscoveredPdf[]> {
  const html = await fetchHtml("https://www.cbsl.gov.lk/en/statistics/economic-indicators/price-report");
  const matches = Array.from(html.matchAll(/href="([^"]*price_report_[^"]*\.pdf)"/gi)).map((m) => m[1]);
  const seen = new Set<string>();
  const out: DiscoveredPdf[] = [];

  for (const href of matches) {
    const full = new URL(href, "https://www.cbsl.gov.lk").toString();
    if (seen.has(full)) continue;
    seen.add(full);
    const m = href.match(/(20\d{2})(\d{2})(\d{2})/);
    const date = m ? `${m[1]}-${m[2]}-${m[3]}` : "unknown";
    out.push({
      source: "CBSL_DAILY",
      date,
      url: full,
      filename: full.split("/").pop() || "cbsl.pdf",
    });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

async function discoverHartiDaily(): Promise<DiscoveredPdf[]> {
  const html = await fetchHtml("https://www.harti.gov.lk/daily-price.php");
  const matches = Array.from(html.matchAll(/href="([^"]+\.pdf)"/gi)).map((m) => m[1]);
  const seen = new Set<string>();
  const out: DiscoveredPdf[] = [];

  for (const href of matches) {
    const m1 = href.match(/(\d{4})\.(\d{2})\.(\d{2})/);
    const m2 = href.match(/(\d{2})-(\d{2})-(\d{4})/);
    const date = m1 ? `${m1[1]}-${m1[2]}-${m1[3]}` : m2 ? `${m2[3]}-${m2[2]}-${m2[1]}` : null;
    if (!date) continue;
    const full = new URL(href, "https://www.harti.gov.lk/").toString();
    if (seen.has(full)) continue;
    seen.add(full);
    out.push({
      source: "HARTI_DAILY",
      date,
      url: encodeUrlPath(full),
      filename: decodeURIComponent(full.split("/").pop() || "harti.pdf"),
    });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

async function discoverHartiWeekly(): Promise<DiscoveredPdf[]> {
  const html = await fetchHtml("https://www.harti.gov.lk/weekly-price.php");
  const matches = Array.from(html.matchAll(/href="([^"]+\.pdf)"/gi)).map((m) => m[1]);
  const seen = new Set<string>();
  const out: DiscoveredPdf[] = [];

  for (const href of matches) {
    const full = new URL(href, "https://www.harti.gov.lk/").toString();
    if (seen.has(full)) continue;
    seen.add(full);
    // Support both week-numbered (weekly_10_2026_Sin.pdf / week 32) and year-folder patterns
    const wm = href.match(/weekly[_-](\d{1,2})[_-](20\d{2})/i) || href.match(/(20\d{2}).*?week[\s_%-]*(\d{1,2})/i);
    let label = "unknown";
    if (wm) {
      const year = wm[1].length === 4 ? wm[1] : wm[2];
      const week = (wm[1].length === 4 ? wm[2] : wm[1]).padStart(2, "0");
      label = `${year}-W${week}`;
    } else {
      const ym = href.match(/(20\d{2})/);
      if (ym) label = `${ym[1]}-W00`;
    }
    out.push({
      source: "HARTI_WEEKLY",
      date: label,
      url: encodeUrlPath(full),
      filename: decodeURIComponent(full.split("/").pop() || "harti_weekly.pdf"),
    });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

async function downloadAndExtractSample(pdf: DiscoveredPdf): Promise<{
  bytes: number;
  textLines: number;
  sample: string;
}> {
  const res = await fetch(pdf.url, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`Download failed HTTP ${res.status} for ${pdf.url}`);
  const arr = Buffer.from(await res.arrayBuffer());
  if (!arr.subarray(0, 5).toString("ascii").startsWith("%PDF-")) {
    throw new Error(`Invalid PDF header for ${pdf.filename}`);
  }

  const tmpFile = path.join(os.tmpdir(), `lp_admin_${Date.now()}_${Math.random().toString(36).slice(2)}.pdf`);
  fs.writeFileSync(tmpFile, arr);

  try {
    const { stdout } = await execFileAsync("pdftotext", [tmpFile, "-"], { maxBuffer: 10 * 1024 * 1024 });
    const lines = stdout
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    return {
      bytes: arr.length,
      textLines: lines.length,
      sample: lines.slice(0, 8).join(" | ").slice(0, 260),
    };
  } finally {
    fs.unlink(tmpFile, () => undefined);
  }
}

export async function GET() {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("scraper_logs")
      .select("*")
      .order("started_at", { ascending: false })
      .limit(30);
    if (error) throw new Error(error.message);
    return NextResponse.json({ success: true, logs: data || [] });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || "Failed to load scraper logs" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const startedMs = Date.now();
  const logs: string[] = [];
  const log = (msg: string) => logs.push(`[${new Date().toISOString()}] ${msg}`);

  let supabase: ReturnType<typeof getSupabaseAdmin> | null = null;
  let logRowId: number | null = null;

  try {
    const body = await request.json().catch(() => ({}));
    const source: string = body.source || "VALIDATE_ALL";
    const targetDate: string | null = body.targetDate || null;
    const mode: string = body.mode || "validate";

    supabase = getSupabaseAdmin();

    const { data: insertedLog, error: insertErr } = await supabase
      .from("scraper_logs")
      .insert({
        source,
        mode,
        target_date: targetDate && /^\d{4}-\d{2}-\d{2}$/.test(targetDate) ? targetDate : null,
        status: "RUNNING",
        triggered_by: "admin_dashboard",
        log_lines: [`[${new Date().toISOString()}] Started ${source} (${mode})`],
      })
      .select("id, run_id")
      .single();

    if (!insertErr && insertedLog) {
      logRowId = insertedLog.id;
    }

    let documentsFound = 0;
    let rowsExtracted = 0;
    const results: Record<string, any> = {};

    const runCbsl = async () => {
      log("Discovering CBSL Daily Price Reports...");
      const docs = await discoverCbslDaily();
      documentsFound += docs.length;
      log(`CBSL Daily discovered ${docs.length} PDFs on page 0. Latest: ${docs[0]?.date || "N/A"}`);
      const chosen = (targetDate ? docs.find((d) => d.date === targetDate) : null) || docs[0];
      if (!chosen) throw new Error("No CBSL Daily PDF found");
      log(`Downloading & extracting ${chosen.filename} (${chosen.date})...`);
      const ext = await downloadAndExtractSample(chosen);
      rowsExtracted += ext.textLines;
      log(`CBSL OK: ${ext.bytes.toLocaleString()} bytes, ${ext.textLines} non-empty text lines extracted.`);
      results.cbsl = { latestDate: docs[0]?.date, tested: chosen, ...ext };
    };

    const runHartiDaily = async () => {
      log("Discovering HARTI Daily Bulletins...");
      const docs = await discoverHartiDaily();
      documentsFound += docs.length;
      log(`HARTI Daily discovered ${docs.length} dated PDFs. Latest: ${docs[0]?.date || "N/A"}`);
      const chosen = (targetDate ? docs.find((d) => d.date === targetDate) : null) || docs[0];
      if (!chosen) throw new Error("No HARTI Daily PDF found");
      log(`Downloading & extracting ${chosen.filename} (${chosen.date})...`);
      const ext = await downloadAndExtractSample(chosen);
      rowsExtracted += ext.textLines;
      log(`HARTI Daily OK: ${ext.bytes.toLocaleString()} bytes, ${ext.textLines} non-empty text lines extracted.`);
      results.hartiDaily = { latestDate: docs[0]?.date, tested: chosen, ...ext };
    };

    const runHartiWeekly = async () => {
      log("Discovering HARTI Weekly Bulletins (with fixed week-number parser)...");
      const docs = await discoverHartiWeekly();
      documentsFound += docs.length;
      log(`HARTI Weekly discovered ${docs.length} PDFs. Latest: ${docs[0]?.date || "N/A"} (${docs[0]?.filename || ""})`);
      const chosen = docs[0];
      if (chosen) {
        const ext = await downloadAndExtractSample(chosen);
        rowsExtracted += ext.textLines;
        log(`HARTI Weekly OK: ${ext.bytes.toLocaleString()} bytes, ${ext.textLines} text lines extracted.`);
        results.hartiWeekly = { latestLabel: chosen.date, tested: chosen, ...ext };
      }
    };

    if (source === "CBSL_DAILY") {
      await runCbsl();
    } else if (source === "HARTI_DAILY") {
      await runHartiDaily();
    } else if (source === "HARTI_WEEKLY") {
      await runHartiWeekly();
    } else {
      await runCbsl();
      await runHartiDaily();
      await runHartiWeekly();
    }

    const durationMs = Date.now() - startedMs;
    log(`Completed in ${durationMs}ms.`);

    if (logRowId) {
      await supabase
        .from("scraper_logs")
        .update({
          status: "COMPLETED",
          documents_found: documentsFound,
          rows_extracted: rowsExtracted,
          duration_ms: durationMs,
          log_lines: logs,
          finished_at: new Date().toISOString(),
        })
        .eq("id", logRowId);
    }

    return NextResponse.json({
      success: true,
      source,
      targetDate,
      documentsFound,
      rowsExtracted,
      durationMs,
      logs,
      results,
    });
  } catch (err: any) {
    const durationMs = Date.now() - startedMs;
    const message = err?.message || "Unknown scraper error";
    log(`ERROR: ${message}`);

    if (supabase && logRowId) {
      await supabase
        .from("scraper_logs")
        .update({
          status: "FAILED",
          duration_ms: durationMs,
          error_message: message,
          log_lines: logs,
          finished_at: new Date().toISOString(),
        })
        .eq("id", logRowId);
    }

    return NextResponse.json(
      { success: false, error: message, durationMs, logs },
      { status: 500 }
    );
  }
}
