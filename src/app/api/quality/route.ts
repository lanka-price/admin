import { NextResponse } from "next/server";
import { fetchDataQualityReport } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const report = await fetchDataQualityReport();
    return NextResponse.json({ success: true, data: report });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to fetch data quality report" },
      { status: 500 }
    );
  }
}
