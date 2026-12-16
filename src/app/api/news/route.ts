import { NextResponse } from "next/server";
import { execFile } from "child_process";
import path from "path";
import util from "util";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

const execFileAsync = util.promisify(execFile);

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("news_articles")
      .select("*")
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(40);
    if (error) throw new Error(error.message);
    return NextResponse.json({ success: true, articles: data || [] });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to load news articles" },
      { status: 500 }
    );
  }
}

export async function POST() {
  try {
    const rootDir = path.resolve(process.cwd(), "..");
    const scriptPath = path.join(rootDir, "backend/data/scrape_agri_news.mjs");
    const { stdout, stderr } = await execFileAsync(process.execPath, [scriptPath], {
      cwd: rootDir,
      timeout: 90_000,
      maxBuffer: 5 * 1024 * 1024,
    });
    return NextResponse.json({
      success: true,
      stdout,
      stderr: stderr || null,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "News scraper failed" },
      { status: 500 }
    );
  }
}
