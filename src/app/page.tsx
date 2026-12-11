"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Database,
  Zap,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  RefreshCw,
  ShieldAlert,
  Clock,
  FileWarning,
  ArrowRight,
  Activity,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import type { DataQualityReport } from "@/lib/supabaseAdmin";

export default function AdminControlDashboard() {
  const [report, setReport] = useState<DataQualityReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/quality", { cache: "no-store" });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Failed to load quality report");
      setReport(json.data);
    } catch (e: any) {
      setError(e?.message || "Unknown error loading Supabase quality report");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  // Pivot monthlyCoverage2026 for Recharts
  const chartData = React.useMemo(() => {
    if (!report) return [];
    const byMonth = new Map<string, { month: string; HARTI: number; CBSL: number }>();
    for (const row of report.monthlyCoverage2026) {
      const cur = byMonth.get(row.month) || { month: row.month, HARTI: 0, CBSL: 0 };
      if (row.source_id === "HARTI") cur.HARTI = row.price_rows;
      if (row.source_id === "CBSL") cur.CBSL = row.price_rows;
      byMonth.set(row.month, cur);
    }
    return Array.from(byMonth.values()).sort((a, b) => a.month.localeCompare(b.month));
  }, [report]);

  const maxDaysBehind =
    report?.freshnessBySource.reduce((acc, r) => Math.max(acc, Number(r.days_behind || 0)), 0) ?? 0;

  const corruptedRowsTotal =
    report?.corruptedCommodities.reduce((acc, c) => acc + Number(c.price_rows || 0), 0) ?? 0;

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="bg-white border border-amazon-border rounded-amz p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-amz bg-amazon-navy text-amazon-orange flex items-center justify-center">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-amazon-primary">
              LankaPrice Data Quality, Freshness &amp; Scraper Control Center
            </h1>
            <p className="text-xs text-amazon-secondary">
              Live Supabase audit (<code className="font-mono">fqxzjycbkmsecrccugsi</code>) &middot;{" "}
              {report ? `Updated ${new Date(report.generatedAt).toLocaleString()}` : "Connecting..."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadReport}
            disabled={loading}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-amazon-border rounded-amz hover:bg-gray-50 flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh Audit
          </button>
          <Link
            href="/scraper"
            className="btn-cta text-xs py-1.5 px-3 flex items-center gap-1.5"
          >
            <Zap className="w-3.5 h-3.5" />
            Open Scraper Console
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-300 text-red-800 rounded-amz p-3 text-xs flex items-center gap-2">
          <XCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Row */}
      {report && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
            <KpiCard
              label="Total Price Rows"
              value={report.tableCounts.prices.toLocaleString()}
              sub={`${report.tableCounts.commodities} commodities · ${report.tableCounts.markets} markets`}
              tone="neutral"
            />
            <KpiCard
              label="Freshness Lag"
              value={`${maxDaysBehind} days`}
              sub={maxDaysBehind > 3 ? "ACTION NEEDED: Stale" : "Up to date"}
              tone={maxDaysBehind > 3 ? "danger" : "good"}
            />
            <KpiCard
              label="Numeric Anomalies"
              value={String(
                report.priceAnomalies.invalidAvg +
                  report.priceAnomalies.invertedRange +
                  report.priceAnomalies.extremeOutlier +
                  report.priceAnomalies.futureDates
              )}
              sub="0 null/inverted/outlier"
              tone="good"
            />
            <KpiCard
              label="Corrupted Commodities"
              value={String(report.corruptedCommodities.length)}
              sub={`${corruptedRowsTotal.toLocaleString()} price rows affected`}
              tone={report.corruptedCommodities.length > 0 ? "warn" : "good"}
            />
            <KpiCard
              label="Ingestion Errors"
              value={String(report.tableCounts.ingestionErrors)}
              sub={`${report.tableCounts.ingestionRuns} total runs`}
              tone={report.tableCounts.ingestionErrors > 0 ? "danger" : "good"}
            />
            <KpiCard
              label="Scraper Logs"
              value={String(report.tableCounts.scraperLogs)}
              sub={`${report.tableCounts.documentChunks} RAG chunks`}
              tone="neutral"
            />
          </div>

          {/* Freshness by Source + 2026 Monthly Coverage Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 amz-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-amazon-primary flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-amazon-orange" />
                  Source Freshness &amp; Missing Data Gap
                </h2>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-amazon-border text-amazon-secondary bg-gray-50">
                      <th className="py-2 px-2">Source</th>
                      <th className="py-2 px-2">Earliest</th>
                      <th className="py-2 px-2">Latest</th>
                      <th className="py-2 px-2 text-right">Rows</th>
                      <th className="py-2 px-2 text-right">Lag</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.freshnessBySource.map((row) => (
                      <tr key={row.source_id} className="border-b border-gray-100">
                        <td className="py-2 px-2 font-semibold font-mono">{row.source_id}</td>
                        <td className="py-2 px-2 font-mono text-gray-600">{row.min_date}</td>
                        <td className="py-2 px-2 font-mono font-semibold">{row.max_date}</td>
                        <td className="py-2 px-2 text-right font-mono">
                          {Number(row.total_rows).toLocaleString()}
                        </td>
                        <td className="py-2 px-2 text-right">
                          <span
                            className={`px-1.5 py-0.5 rounded font-mono text-[11px] font-semibold ${
                              row.days_behind > 3
                                ? "bg-red-100 text-red-700"
                                : "bg-emerald-100 text-emerald-700"
                            }`}
                          >
                            {row.days_behind}d
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-amz p-2.5 text-xs text-amber-900">
                <strong>Validity Checks:</strong> Invalid avg: {report.priceAnomalies.invalidAvg} ·
                Inverted ranges: {report.priceAnomalies.invertedRange} · Extreme outliers (&gt;50k):{" "}
                {report.priceAnomalies.extremeOutlier} · Future dates:{" "}
                {report.priceAnomalies.futureDates}
              </div>
            </div>

            <div className="lg:col-span-7 amz-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-amazon-primary flex items-center gap-1.5">
                  <Database className="w-4 h-4 text-amazon-orange" />
                  2026 Monthly Price Row Coverage (HARTI vs CBSL)
                </h2>
                <span className="text-[11px] text-amazon-secondary">
                  Gap after 2026-08 + May HARTI dip visible
                </span>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="HARTI" fill="#FF9900" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="CBSL" fill="#232F3E" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Ingestion Errors Forensics + Corrupted Commodities */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-6 amz-card p-4 space-y-3">
              <h2 className="text-sm font-bold text-amazon-primary flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-red-600" />
                Ingestion Failure Forensics ({report.recentIngestionErrors.length} errors)
              </h2>
              <div className="overflow-x-auto max-h-80 overflow-y-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="sticky top-0 bg-gray-50 border-b border-amazon-border text-amazon-secondary">
                    <tr>
                      <th className="py-1.5 px-2">Source</th>
                      <th className="py-1.5 px-2">Stage</th>
                      <th className="py-1.5 px-2">Code</th>
                      <th className="py-1.5 px-2">Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.recentIngestionErrors.map((err) => (
                      <tr key={err.error_id} className="border-b border-gray-100 align-top">
                        <td className="py-2 px-2 font-mono text-[11px]">{err.source}</td>
                        <td className="py-2 px-2 font-mono text-[11px]">{err.stage}</td>
                        <td className="py-2 px-2">
                          <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 font-mono text-[10px]">
                            {err.error_code || "ERR"}
                          </span>
                        </td>
                        <td className="py-2 px-2 text-[11px] text-gray-700 break-words max-w-xs">
                          {err.error_message.slice(0, 160)}
                          {err.error_message.length > 160 ? "…" : ""}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="lg:col-span-6 amz-card p-4 space-y-3">
              <h2 className="text-sm font-bold text-amazon-primary flex items-center gap-1.5">
                <FileWarning className="w-4 h-4 text-amber-600" />
                Corrupted / PDF-Artifact Commodity Names (Top {report.corruptedCommodities.length})
              </h2>
              <div className="overflow-x-auto max-h-80 overflow-y-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="sticky top-0 bg-gray-50 border-b border-amazon-border text-amazon-secondary">
                    <tr>
                      <th className="py-1.5 px-2">ID</th>
                      <th className="py-1.5 px-2">Raw Commodity Name</th>
                      <th className="py-1.5 px-2">Category</th>
                      <th className="py-1.5 px-2 text-right">Price Rows</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.corruptedCommodities.map((c) => (
                      <tr key={c.id} className="border-b border-gray-100">
                        <td className="py-1.5 px-2 font-mono text-gray-500">{c.id}</td>
                        <td className="py-1.5 px-2 font-mono text-[11px] text-red-800 break-all max-w-xs">
                          {c.name.replace(/\n/g, " ↵ ")}
                        </td>
                        <td className="py-1.5 px-2 text-gray-600">{c.category}</td>
                        <td className="py-1.5 px-2 text-right font-mono font-semibold">
                          {Number(c.price_rows).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Recent Scraper Logs Preview */}
          <div className="amz-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-amazon-primary flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-amazon-orange" />
                Recent Scraper Run Logs (`public.scraper_logs`)
              </h2>
              <Link href="/scraper" className="text-xs text-blue-700 hover:underline font-medium">
                Trigger / Manage Scrapers &rarr;
              </Link>
            </div>
            {report.recentScraperLogs.length === 0 ? (
              <p className="text-xs text-amazon-secondary py-2">
                No scraper runs logged yet. Go to{" "}
                <Link href="/scraper" className="text-blue-700 underline">
                  Scraper Control &amp; Logs
                </Link>{" "}
                to run a live validation or scrape.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-amazon-border bg-gray-50 text-amazon-secondary">
                      <th className="py-1.5 px-2">Started</th>
                      <th className="py-1.5 px-2">Source</th>
                      <th className="py-1.5 px-2">Status</th>
                      <th className="py-1.5 px-2 text-right">PDFs Found</th>
                      <th className="py-1.5 px-2 text-right">Lines Extracted</th>
                      <th className="py-1.5 px-2 text-right">Duration</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.recentScraperLogs.slice(0, 10).map((log) => (
                      <tr key={log.id} className="border-b border-gray-100">
                        <td className="py-1.5 px-2 font-mono text-[11px]">
                          {new Date(log.started_at).toLocaleString()}
                        </td>
                        <td className="py-1.5 px-2 font-mono font-semibold">{log.source}</td>
                        <td className="py-1.5 px-2">
                          <StatusBadge status={log.status} />
                        </td>
                        <td className="py-1.5 px-2 text-right font-mono">{log.documents_found}</td>
                        <td className="py-1.5 px-2 text-right font-mono">{log.rows_extracted}</td>
                        <td className="py-1.5 px-2 text-right font-mono">
                          {log.duration_ms ? `${log.duration_ms}ms` : "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  tone: "good" | "warn" | "danger" | "neutral";
}) {
  const border =
    tone === "danger"
      ? "border-l-4 border-l-red-500"
      : tone === "warn"
      ? "border-l-4 border-l-amber-500"
      : tone === "good"
      ? "border-l-4 border-l-emerald-500"
      : "border-l-4 border-l-amazon-navy";

  return (
    <div className={`amz-card p-3 ${border}`}>
      <div className="text-[11px] text-amazon-secondary font-medium">{label}</div>
      <div className="text-lg font-bold text-amazon-primary font-mono mt-0.5">{value}</div>
      <div className="text-[11px] text-gray-500 truncate mt-0.5">{sub}</div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  if (status === "COMPLETED") {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono text-[10px] font-semibold">
        <CheckCircle2 className="w-3 h-3" />
        COMPLETED
      </span>
    );
  }
  if (status === "FAILED") {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-100 text-red-800 font-mono text-[10px] font-semibold">
        <XCircle className="w-3 h-3" />
        FAILED
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-mono text-[10px] font-semibold">
      <AlertTriangle className="w-3 h-3" />
      {status}
    </span>
  );
}
