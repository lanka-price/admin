"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BarChart3, Clock3, Database, FileText, Info, MapPin, RefreshCw, ShieldCheck, TriangleAlert } from "lucide-react";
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

function AnimatedValue({ value }: { value: number | null }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    if (value == null) return;
    const start = performance.now();
    const from = display;
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min((now - start) / 700, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (value - from) * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return <>{value == null ? "—" : formatCount(display)}</>;
}

function MetricCard({ label, value, note, icon: Icon, skeleton, isDays }: { label: string; value: number | null; note: string; icon: typeof Database; skeleton?: boolean; isDays?: boolean }) {
  return (
    <article className="metric-card amz-card metric-card-hover">
      <div className="metric-label"><span className="metric-icon"><Icon size={17} strokeWidth={1.8} /></span>{label}</div>
      {skeleton ? (
        <>
          <span className="skeleton metric-skeleton" aria-hidden="true" />
          <span className="skeleton skeleton-line" aria-hidden="true" />
        </>
      ) : (
        <>
          <p className="metric-value">{isDays ? (value == null ? "—" : value) : <AnimatedValue value={value} />}{isDays && value != null ? <span className="metric-unit">{value === 1 ? "day" : "days"}</span> : null}</p>
          <p className="metric-note">{note}</p>
        </>
      )}
    </article>
  );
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
  const anomalies = report?.priceAnomalies
    ? Object.entries({ "Invalid averages": report.priceAnomalies.invalidAvg, "Inverted ranges": report.priceAnomalies.invertedRange, "Extreme outliers": report.priceAnomalies.extremeOutlier, "Future dates": report.priceAnomalies.futureDates })
    : null;
  const anomalyTotal = anomalies?.reduce((sum, [, count]) => sum + Number(count), 0) ?? null;

  const metrics = [
    { label: "Price observations", value: counts?.prices ?? null, note: "Estimated rows across recorded sources", icon: Database, skeleton: !report && loading },
    { label: "Markets", value: counts?.markets ?? null, note: `${formatCount(counts?.commodities)} commodities in the catalog`, icon: MapPin, skeleton: !report && loading },
    { label: "Source documents", value: counts?.sourceDocuments ?? null, note: `${formatCount(counts?.documentChunks)} indexed excerpts`, icon: FileText, skeleton: !report && loading },
    { label: "Largest source lag", value: lag, note: lag == null ? "Awaiting source freshness" : `${lag} ${lag === 1 ? "day" : "days"} behind the latest record`, icon: Clock3, skeleton: !report && loading, isDays: true },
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
          <Link href="/scraper" className="btn-secondary btn-lift">Scraper runs <ArrowRight size={15} className="btn-arrow" /></Link>
        </div>
      </section>

      <div className="overview-meta" aria-live="polite">
        <Status label={error ? report ? "Refresh failed" : "Unavailable" : loading ? "Loading" : report?.reportMode === "summary" ? "Live summary" : "Live audit"} tone={error ? "danger" : loading ? "neutral" : "good"} pulse={!error && !loading} />
        {report ? <span><Clock3 size={15} />As of {formatAdminTime(report.generatedAt)} · Sri Lanka time</span> : null}
      </div>
      {error ? <p className="workspace-notice" role="alert">{report ? "The refresh failed. The previous snapshot is shown." : "The dashboard could not load price data. Use Refresh to try again."}</p> : null}

      <section className="metrics-grid" aria-label="Market data totals">
        {metrics.map(({ label, value, note, icon: Icon, skeleton, isDays }) => (
          <MetricCard key={label} label={label} value={value} note={note} icon={Icon} skeleton={skeleton} isDays={isDays} />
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
                  <Tooltip cursor={{ fill: "#edf0e6", radius: 6 }} content={({ active, payload, label }) => active && payload?.length ? (
                    <div className="chart-tooltip"><strong>{monthLabel(String(label))}</strong>{payload.map((item) => <span key={item.name}><i style={{ background: item.color }} />{item.name} · {formatCount(Number(item.value))}</span>)}</div>
                  ) : null} />
                  {sources.map(({ id, color }) => <Bar key={id} dataKey={id} fill={color} radius={[4, 4, 0, 0]} maxBarSize={27} isAnimationActive={true} animationDuration={600} animationEasing="ease-out" />)}
                </BarChart>
              </ResponsiveContainer>
            ) : loading ? (
              <div className="chart-skeleton">
                {[62, 88, 45, 74, 55, 80].map((height, index) => <span key={index} className="skeleton chart-skeleton-bar" style={{ height: `${height}%` }} aria-hidden="true" />)}
              </div>
            ) : <div className="workspace-empty h-full"><BarChart3 size={23} className="mx-auto mb-1" />Monthly counts are unavailable.</div>}
          </div>
        </section>

        <section className="dashboard-panel amz-card" aria-labelledby="freshness-heading">
          <div className="panel-header"><div><h2 id="freshness-heading">Source freshness</h2><p>Latest recorded date per source</p></div><Link href="/pdf-viewer" className="panel-link">Source library <ArrowRight size={14} className="btn-arrow" /></Link></div>
          <div className="source-list">
            {freshness.map(({ id, name, row }) => {
              const days = row?.days_behind;
              const fresh = days != null && days <= 3;
              return (
                <div key={id} className="source-row">
                  <span className="source-icon"><FileText size={17} /></span>
                  <div className="source-row-copy">
                    <strong>{id}</strong>
                    <small>{name}</small>
                    {loading && !report ? <span className="skeleton skeleton-line" aria-hidden="true" /> : <small>{formatAdminDate(row?.max_date)}</small>}
                    {days != null ? (
                      <div className="lag-track" role="img" aria-label={`${id} freshness: ${days} days behind`}>
                        <span className={`lag-fill ${fresh ? "lag-good" : "lag-warn"}`} style={{ width: `${Math.min((days / 7) * 100, 100)}%` }} />
                      </div>
                    ) : null}
                  </div>
                  <Status label={days == null ? "Unavailable" : days > 3 ? `${days}d behind` : days === 0 ? "Current" : `${days}d ago`} tone={days == null ? "neutral" : fresh ? "good" : "warn"} />
                </div>
              );
            })}
          </div>
          <p className="source-note"><Info size={14} />Lag counts calendar days. Weekend and publication schedules can affect freshness.</p>
        </section>
      </div>

      <section className="dashboard-panel amz-card" aria-labelledby="activity-heading">
        <div className="panel-header"><div><h2 id="activity-heading">Recent operations</h2><p>Scraper runs, price backfills, and document ingestion</p></div><Link href="/actions" className="panel-link">View activity log <ArrowRight size={14} className="btn-arrow" /></Link></div>
        {operations.length ? <OperationsTable rows={operations} /> : <div className="workspace-empty">{loading ? <span className="table-skeleton">{[0, 1, 2].map((index) => <span key={index} className="skeleton skeleton-line" aria-hidden="true" />)}</span> : "No recent operations could be loaded."}</div>}
      </section>

      <section className="dashboard-panel amz-card" aria-labelledby="quality-heading">
        <div className="panel-header">
          <div><h2 id="quality-heading">Data quality</h2><p>Audit checks across the price archive</p></div>
          <Link href="/charts" className="panel-link">Inspect prices <ArrowRight size={14} className="btn-arrow" /></Link>
        </div>
        {anomalies ? (
          <>
            <p className={`quality-summary ${anomalyTotal === 0 ? "quality-clean" : "quality-flagged"}`}>
              {anomalyTotal === 0 ? <ShieldCheck size={15} /> : <TriangleAlert size={15} />}
              {anomalyTotal === 0 ? "All audit checks passed — no anomalies detected in the archive." : `${formatCount(anomalyTotal)} records flagged across all audit checks.`}
            </p>
            <div className="quality-grid">
              {anomalies.map(([label, count]) => (
                <div key={label} className={`quality-card ${Number(count) > 0 ? "quality-flagged" : "quality-clean"}`}>
                  <strong>{formatCount(Number(count))}</strong>
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </>
        ) : <p className="source-note mt-3"><TriangleAlert size={15} />{loading ? "Checking audit availability…" : "Numeric anomaly checks are unavailable in the current snapshot."}</p>}
        {report?.corruptedCommodities?.length ? (
          <details className="mt-3">
            <summary className="cursor-pointer font-semibold">Flagged commodities ({report.corruptedCommodities.length} shown)</summary>
            <ul className="mt-2 list-disc pl-5 text-amazon-secondary">{report.corruptedCommodities.map((row) => <li key={row.id}>{row.name} · {row.category}</li>)}</ul>
          </details>
        ) : null}
      </section>
    </div>
  );
}
