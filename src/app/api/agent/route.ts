import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = getSupabaseAdmin();
    const day = new Date().toISOString().slice(0, 10);
    const [{ data: states, error: stateError }, { data: stats, error: statsError }, { data: usage, error: usageError }] = await Promise.all([
      supabase.from("ingestion_state").select("source,last_run_at,last_success_at,last_stats").order("source"),
      supabase.rpc("admin_corpus_stats"),
      supabase.from("api_usage_daily").select("provider,metric,count").eq("day", day),
    ]);
    if (stateError) throw new Error(stateError.message);
    if (statsError) throw new Error(statsError.message);
    if (usageError) throw new Error(usageError.message);
    return NextResponse.json({
      success: true,
      sources: states ?? [],
      corpus: stats ?? {},
      usage: usage ?? [],
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load agent operations";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
