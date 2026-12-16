"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BarChart3, Clock3, Database, FileText, Info, MapPin, RefreshCw, TriangleAlert } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DataQualityReport } from "@/lib/supabaseAdmin";
import { formatAdminDate, formatAdminTime, formatCount } from "@/lib/adminFormat";
import { OperationsTable, recentOperations, Status } from "@/components/Operations";

const sources = [
  { id: "HARTI", name: "Food commodities bulletins", color: "#36734e" },
  { id: "CBSL", name: "Daily price reports", color: "#b6c98e" },
] as const;

function coverageData(report: DataQualityReport | null) {
  const months = new Map<string, { month: string; HARTI?: number; CBSL?: number }>();
  for (const row of report?.monthlyCoverage2026 ?? []) {
    if (row.source_id !== "HARTI" && row.source_id !== "CBSL") continue;
    const month = row.month.slice(0, 7);
    const point = months.get(month) ?? { month };
    if (row.price_rows != null && Number.isFinite(Number(row.price_rows))) point[row.source_id] = Number(row.price_rows);
    months.set(month, point);
  }
  return [...months.values()].sort((a, b) => a.month.localeCompare(b.month)).slice(-6);
}

function monthLabel(month: string) {
  const date = new Date(`${month}-01T00:00:00Z`);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" }).format(date) : month;
}

export default function Overview() {
  const [report, setReport] = useState<DataQualityReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const refresh = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch("/api/quality", { cache: "no-store", signal });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error("Could not load the dashboard");
      setReport(json.data);
    } catch {
      if (!signal?.aborted) setError(true);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    return () => controller.abort();
  }, [refresh]);

  const coverage = coverageData(report);
  const operations = recentOperations(report).slice(0, 5);
  const freshness = sources.map((source) => ({ ...source, row: report?.freshnessBySource.find((row) => row.source_id === source.id) }));
  const lags = freshness.flatMap(({ row }) => row?.days_behind != null ? [Number(row.days_behind)] : []);
  const lag = lags.length > 0 ? Math.max(...lags) : null;
  const counts = report?.tableCounts;
  const metrics = [
    { label: "Price observations", value: formatCount(counts?.prices), note: "Estimated rows across recorded sources", icon: Database },
    { label: "Markets", value: formatCount(counts?.markets), note: `${formatCount(counts?.commodities)} commodities in the catalog`, icon: MapPin },
    { label: "Source documents", value: formatCount(counts?.sourceDocuments), note: `${formatCount(counts?.documentChunks)} indexed excerpts`, icon: FileText },
    { label: "Largest source lag", value: lag == null ? "—" : `${lag} ${lag === 1 ? "day" : "days"}`, note: lags.length === 2 ? "HARTI and CBSL · calendar days" : "Across sources with a latest record", icon: Clock3 },
  ];

  return (
    <div className="overview">
      <section className="overview-hero" aria-labelledby="overview-heading">
        <div className="hero-copy">
          <span className="hero-kicker">Sri Lankan market data</span>
          <h1 id="overview-heading">Market operations</h1>
          <p>Track wholesale and retail observations, check source freshness, and review bulletin ingestion.</p>
        </div>
        <div className="hero-actions">
          <button type="button" onClick={() => refresh()} disabled={loading} className="btn-quiet">
            <RefreshCw size={15} className={loading ? "animate-spin" : undefined} />{loading ? "Refreshing…" : "Refresh"}
          </button>
          <Link href="/scraper" className="btn-secondary">Scraper runs <ArrowRight size={15} /></Link>
        </div>
      </section>

      <div className="overview-meta" aria-live="polite">
        <Status label={error ? report ? "Refresh failed" : "Unavailable" : loading ? "Loading" : report?.reportMode === "summary" ? "Live summary" : "Live audit"} tone={error ? "danger" : loading ? "neutral" : "good"} />
        {report ? <span><Clock3 size={15} />As of {formatAdminTime(report.generatedAt)} · Sri Lanka time</span> : null}
      </div>
      {error ? <p className="workspace-notice" role="alert">{report ? "The refresh failed. The previous snapshot is shown." : "The dashboard could not load price data. Use Refresh to try again."}</p> : null}

      <section className="metrics-grid" aria-label="Market data totals">
        {metrics.map(({ label, value, note, icon: Icon }) => (
          <article className="metric-card amz-card" key={label}>
            <div className="metric-label"><span className="metric-icon"><Icon size={17} strokeWidth={1.8} /></span>{label}</div>
            <p className="metric-value">{value}</p>
            <p className="metric-note">{note}</p>
          </article>
        ))}
      </section>

      <div className="overview-grid">
        <section className="dashboard-panel amz-card" aria-labelledby="coverage-heading">
          <div className="panel-header">
            <div><h2 id="coverage-heading">Monthly price coverage</h2><p>Recorded observations by reporting source</p></div>
            <div className="chart-key">{sources.map(({ id, color }) => <span key={id}><i style={{ background: color }} />{id}</span>)}</div>
          </div>
          <div className="chart-frame">
            {coverage.length ? (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={coverage} margin={{ top: 13, right: 6, bottom: 0, left: -10 }} barGap={5}>
                  <CartesianGrid vertical={false} stroke="#e5e9de" strokeDasharray="4 4" />
                  <XAxis dataKey="month" tickFormatter={monthLabel} axisLine={false} tickLine={false} tickMargin={9} tick={{ fill: "#59695e", fontSize: 11 }} />
                  <YAxis width={48} tickFormatter={(value) => value >= 1000 ? `${value / 1000}k` : String(value)} axisLine={false} tickLine={false} tick={{ fill: "#59695e", fontSize: 11 }} />
                  <Tooltip cursor={{ fill: "#edf0e6" }} content={({ active, payload, label }) => active && payload?.length ? (
                    <div className="chart-tooltip"><strong>{monthLabel(String(label))}</strong>{payload.map((item) => <span key={item.name}>{item.name} · {formatCount(Number(item.value))}</span>)}</div>
                  ) : null} />
                  {sources.map(({ id, color }) => <Bar key={id} dataKey={id} fill={color} radius={[4, 4, 0, 0]} maxBarSize={27} isAnimationActive={false} />)}
                </BarChart>
              </ResponsiveContainer>
            ) : <div className="workspace-empty h-full"><BarChart3 size={23} className="mx-auto mb-1" />{loading ? "Loading coverage…" : "Monthly counts are unavailable."}</div>}
          </div>
        </section>

        <section className="dashboard-panel amz-card" aria-labelledby="freshness-heading">
          <div className="panel-header"><div><h2 id="freshness-heading">Source freshness</h2><p>Latest recorded date per source</p></div><Link href="/pdf-viewer" className="panel-link">Source library <ArrowRight size={14} /></Link></div>
          <div className="source-list">
            {freshness.map(({ id, name, row }) => {
              const days = row?.days_behind;
              return (
                <div key={id} className="source-row">
                  <span className="source-icon"><FileText size={17} /></span>
                  <div><strong>{id}</strong><small>{name}</small><small>{formatAdminDate(row?.max_date)}</small></div>
                  <Status label={days == null ? "Unavailable" : days > 3 ? `${days}d behind` : days === 0 ? "Current" : `${days}d ago`} tone={days == null ? "neutral" : days > 3 ? "warn" : "good"} />
                </div>
              );
            })}
          </div>
          <p className="source-note"><Info size={14} />Lag counts calendar days. Weekend and publication schedules can affect freshness.</p>
        </section>
      </div>

      <section className="dashboard-panel amz-card" aria-labelledby="activity-heading">
        <div className="panel-header"><div><h2 id="activity-heading">Recent operations</h2><p>Scraper runs, price backfills, and document ingestion</p></div><Link href="/actions" className="panel-link">View activity log <ArrowRight size={14} /></Link></div>
        {operations.length ? <OperationsTable rows={operations} /> : <div className="workspace-empty">{loading ? "Loading activity…" : "No recent operations could be loaded."}</div>}
      </section>

      <section className="dashboard-panel amz-card" aria-labelledby="quality-heading">
        <div className="panel-header"><div><h2 id="quality-heading">Data quality</h2><p>Audit checks across the price archive</p></div><Link href="/charts" className="panel-link">Inspect prices <ArrowRight size={14} /></Link></div>
        {report?.priceAnomalies ? (
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            {Object.entries({ "Invalid averages": report.priceAnomalies.invalidAvg, "Inverted ranges": report.priceAnomalies.invertedRange, "Extreme outliers": report.priceAnomalies.extremeOutlier, "Future dates": report.priceAnomalies.futureDates }).map(([label, count]) => (
              <div key={label} className="source-note"><div><strong className="block text-lg">{formatCount(count)}</strong>{label}</div></div>
            ))}
          </div>
        ) : <p className="source-note mt-3"><TriangleAlert size={15} />{loading ? "Checking audit availability…" : "Numeric anomaly checks are unavailable in the current snapshot."}</p>}
        {report?.corruptedCommodities?.length ? (
          <details className="mt-3"><summary className="cursor-pointer font-semibold">Flagged commodities ({report.corruptedCommodities.length} shown)</summary><ul className="mt-2 list-disc pl-5 text-amazon-secondary">{report.corruptedCommodities.map((row) => <li key={row.id}>{row.name} · {row.category}</li>)}</ul></details>
        ) : null}
      </section>
    </div>
  );
}
