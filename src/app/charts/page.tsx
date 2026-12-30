"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import {
  TrendingUp,
  AlertTriangle,
  CalendarOff,
  CheckCircle2,
  Edit3,
  Save,
  X,
  Plus,
  RefreshCw,
} from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";

const lineColors = {
  recorded: "#236041",
  band: "#9db29f",
  forecast: "#2e5a74",
  forecastBand: "#8fb0c2",
};

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ name: string; value: number | null; color?: string; stroke?: string }>; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <strong>{label}</strong>
      {payload.map((item) => (
        <span key={item.name}><i style={{ background: item.stroke ?? item.color }} />{item.name} · {item.value != null ? `Rs ${item.value}` : "Missing"}</span>
      ))}
    </div>
  );
}

export default function PriceChartsAndCorrectionsPage() {
  const [commodities, setCommodities] = useState<{ id: number; canonical_name: string; category: string }[]>([]);
  const [markets, setMarkets] = useState<{ id: number; name: string; district: string | null }[]>([]);
  const [commodityId, setCommodityId] = useState<string>("");
  const [marketId, setMarketId] = useState<string>("");
  const [priceType, setPriceType] = useState<string>("wholesale");
  const [days, setDays] = useState<number>(60);

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const chartRequest = useRef<AbortController | null>(null);
  const [showForecast, setShowForecast] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Inline edit state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editLow, setEditLow] = useState<string>("");
  const [editHigh, setEditHigh] = useState<string>("");
  const [editAvg, setEditAvg] = useState<string>("");

  // Add verified PDF price modal for a missing weekday
  const [fillDate, setFillDate] = useState<string | null>(null);
  const [fillSource, setFillSource] = useState<string>("HARTI");
  const [fillLow, setFillLow] = useState<string>("");
  const [fillHigh, setFillHigh] = useState<string>("");
  const [fillAvg, setFillAvg] = useState<string>("");
  const [fillPdf, setFillPdf] = useState<string>("");

  const loadChartData = async (cId = commodityId, mId = marketId, pType = priceType, winDays = days) => {
    chartRequest.current?.abort();
    const controller = new AbortController();
    chartRequest.current = controller;
    setLoading(true);
    setError(null);
    setEditingId(null);
    setFillDate(null);
    try {
      const params = new URLSearchParams({ priceType: pType, days: String(winDays) });
      if (cId) params.set("commodityId", cId);
      if (mId) params.set("marketId", mId);
      const res = await fetch(`/api/charts?${params.toString()}`, { signal: controller.signal });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Failed to load chart data");
      setData(json);
      if (json.commodities?.length) setCommodities(json.commodities);
      if (json.markets?.length) setMarkets(json.markets);
      if (!cId && json.selected?.commodityId) setCommodityId(String(json.selected.commodityId));
      if (!mId && json.selected?.marketId) setMarketId(String(json.selected.marketId));
    } catch (e: any) {
      if (!controller.signal.aborted) setError(e.message || String(e));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    loadChartData();
    return () => chartRequest.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const startEdit = (row: any) => {
    setEditingId(row.id);
    setEditLow(row.price_low ?? "");
    setEditHigh(row.price_high ?? "");
    setEditAvg(String(row.price_avg ?? ""));
  };

  const saveEdit = async (id: number) => {
    try {
      const res = await fetch("/api/charts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          price_low: editLow === "" ? null : Number(editLow),
          price_high: editHigh === "" ? null : Number(editHigh),
          price_avg: Number(editAvg),
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      setEditingId(null);
      showToast(`Corrected price row #${id} to Rs ${editAvg}`);
      loadChartData();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const submitVerifiedMissingDay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fillDate) return;
    try {
      const res = await fetch("/api/charts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: fillDate,
          commodity_id: Number(commodityId),
          market_id: Number(marketId),
          source_id: fillSource,
          price_type: priceType,
          price_low: fillLow === "" ? null : Number(fillLow),
          price_high: fillHigh === "" ? null : Number(fillHigh),
          price_avg: Number(fillAvg),
          unit: data?.selected?.unit || "Rs/kg",
          source_pdf: fillPdf,
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      setFillDate(null);
      setFillLow("");
      setFillHigh("");
      setFillAvg("");
      setFillPdf("");
      showToast(`Added verified PDF price for ${fillDate}`);
      loadChartData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const stats = data?.stats;
  const canShowForecast = priceType === "wholesale" && showForecast;
  const series: any[] = data?.series ?? [];
  const visibleSeries = canShowForecast ? series : series.filter((point: any) => point.date <= data?.selected?.endIso);

  return (
    <div className="space-y-4">
      <PageHeader icon={TrendingUp} title="Price analysis" subtitle="Review recorded prices, check coverage gaps, and verify corrections against a source bulletin.">
        <button onClick={() => loadChartData()} disabled={loading} className="btn-secondary">
          <RefreshCw size={15} className={loading ? "animate-spin" : undefined} /> Refresh
        </button>
      </PageHeader>

      {toast && <div className="toast toast-good" role="status"><CheckCircle2 size={15} /> {toast}</div>}
      {error && (
        <div className="toast toast-error" role="alert">
          <AlertTriangle size={15} /> {error}
          <button onClick={() => setError(null)} className="ml-auto" aria-label="Dismiss error"><X size={14} /></button>
        </div>
      )}

      {/* Filter bar */}
      <div className="dashboard-panel amz-card grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="field">
          <label className="field-label" htmlFor="filter-commodity">Commodity</label>
          <select id="filter-commodity" className="amz-select" value={commodityId} onChange={(e) => { setCommodityId(e.target.value); loadChartData(e.target.value, marketId, priceType, days); }}>
            {commodities.map((c) => <option key={c.id} value={c.id}>{c.canonical_name} ({c.category})</option>)}
          </select>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="filter-market">Market</label>
          <select id="filter-market" className="amz-select" value={marketId} onChange={(e) => { setMarketId(e.target.value); loadChartData(commodityId, e.target.value, priceType, days); }}>
            {markets.map((m) => <option key={m.id} value={m.id}>{m.name} {m.district ? `(${m.district})` : ""}</option>)}
          </select>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="filter-type">Price type</label>
          <select id="filter-type" className="amz-select" value={priceType} onChange={(e) => { setPriceType(e.target.value); loadChartData(commodityId, marketId, e.target.value, days); }}>
            <option value="wholesale">Wholesale</option>
            <option value="retail">Retail</option>
          </select>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="filter-window">Window</label>
          <select id="filter-window" className="amz-select" value={days} onChange={(e) => { const d = Number(e.target.value); setDays(d); loadChartData(commodityId, marketId, priceType, d); }}>
            <option value={30}>Last 30 days</option>
            <option value={60}>Last 60 days</option>
            <option value={90}>Last 90 days</option>
            <option value={180}>Last 180 days</option>
          </select>
        </div>
      </div>

      {/* KPI Cards */}
      {stats ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "Weekday coverage", value: `${stats.coveragePct}%`, note: `${stats.observedWeekdays} / ${stats.totalWeekdays} weekdays`, tone: "" },
            { label: "Missing weekdays", value: stats.missingWeekdays, note: "Shown as gaps (not imputed)", tone: Number(stats.missingWeekdays) > 0 ? "text-[#81551f]" : "" },
            { label: "Flagged anomalies", value: stats.anomalyCount, note: "\u226540% jump or inverted range", tone: Number(stats.anomalyCount) > 0 ? "text-[#953b2e]" : "" },
            { label: "Model forecasts", value: priceType !== "wholesale" || data?.forecastsAvailable === false ? "—" : data?.forecasts?.length ?? 0, note: priceType !== "wholesale" ? "Wholesale only" : data?.forecasts?.[0]?.strategy ? `Strategy: ${data.forecasts[0].strategy}` : data?.forecastsAvailable === false ? "Forecast data unavailable" : "No active forecast", tone: "" },
          ].map((kpi) => (
            <article key={kpi.label} className="metric-card amz-card metric-card-hover" style={{ minHeight: 0 }}>
              <div className="metric-label">{kpi.label}</div>
              <p className={`metric-value ${kpi.tone}`}>{kpi.value}</p>
              <p className="metric-note">{kpi.note}</p>
            </article>
          ))}
        </div>
      ) : loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((index) => (
            <article key={index} className="metric-card amz-card" style={{ minHeight: 0 }}>
              <span className="skeleton skeleton-line" style={{ width: "55%" }} aria-hidden="true" />
              <span className="skeleton metric-skeleton" aria-hidden="true" />
              <span className="skeleton skeleton-line" aria-hidden="true" />
            </article>
          ))}
        </div>
      ) : null}

      {/* EXPERIMENTAL direction signals */}
      {priceType === "wholesale" ? (
        <details className="dashboard-panel amz-card">
          <summary className="flex cursor-pointer items-center justify-between gap-2 flex-wrap">
            <span className="text-sm font-bold flex items-center gap-2">
              Price direction signal
              <span className="badge badge-warn">Experimental</span>
            </span>
            <span className="text-[11px] text-[var(--muted)]">
              {data?.direction?.[0]?.origin_date ? `Origin ${data.direction[0].origin_date} · model lgbm_direction_v1` : "No direction signal for this series"}
            </span>
          </summary>
          <p className="text-[11px] text-[var(--muted)] my-3">
            Model probabilities for a decline, little change, or a rise over each horizon.
          </p>
          {(data?.direction ?? []).length === 0 ? (
            <div className="text-xs text-[var(--muted)]">No direction signals stored for this commodity and market yet.</div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {(data.direction as any[]).map((d) => {
                const dirColor = d.predicted_direction === "UP" ? "text-[#246342]" : d.predicted_direction === "DOWN" ? "text-[#953b2e]" : "";
                return (
                  <div key={d.horizon_bdays} className="quality-card">
                    <span className="field-label">Next {d.horizon_bdays} business day{d.horizon_bdays > 1 ? "s" : ""}</span>
                    <strong className={dirColor}>{d.predicted_direction}</strong>
                    <div className="mt-2 space-y-1 text-[11px] font-mono text-[var(--muted)]">
                      <div className="flex justify-between"><span>Up</span><span>{(d.prob_up * 100).toFixed(0)}%</span></div>
                      <div className="flex justify-between"><span>Flat</span><span>{(d.prob_flat * 100).toFixed(0)}%</span></div>
                      <div className="flex justify-between"><span>Down</span><span>{(d.prob_down * 100).toFixed(0)}%</span></div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </details>
      ) : null}

      {/* Main Price Chart */}
      <div className="dashboard-panel amz-card">
        <div className="panel-header mb-3">
          <div>
            <h2>Observed prices</h2>
            <p>{[data?.selected?.source, data?.selected?.unit, data?.selected?.startIso && `${data.selected.startIso} to ${data.selected.endIso}`].filter(Boolean).join(" · ") || (loading ? "Loading observations…" : "No recorded prices match these filters.")}</p>
          </div>
          {priceType === "wholesale" && data?.forecasts?.length > 0 ? (
            <label className="switch">
              <input type="checkbox" checked={showForecast} onChange={(event) => setShowForecast(event.target.checked)} />
              <i aria-hidden="true" /> Show model forecasts
            </label>
          ) : null}
        </div>
        <div className="h-[340px] w-full">
          {loading && !data ? (
            <div className="chart-skeleton h-[300px]">{[40, 65, 52, 78, 60, 84, 48, 70].map((height, index) => <span key={index} className="skeleton chart-skeleton-bar" style={{ height: `${height}%` }} aria-hidden="true" />)}</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={visibleSeries} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e9de" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#59695e" }} minTickGap={24} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#59695e" }} axisLine={false} tickLine={false} width={44} />
                <Tooltip content={<ChartTooltip />} />
                <Line type="monotone" dataKey="price_avg" name="Recorded average" stroke={lineColors.recorded} strokeWidth={2.5} dot={{ r: 2.5 }} connectNulls={false} isAnimationActive animationDuration={600} />
                <Line type="monotone" dataKey="price_low" name="Observed low" stroke={lineColors.band} strokeWidth={1} strokeDasharray="2 2" dot={false} connectNulls={false} isAnimationActive={false} />
                <Line type="monotone" dataKey="price_high" name="Observed high" stroke={lineColors.band} strokeWidth={1} strokeDasharray="2 2" dot={false} connectNulls={false} isAnimationActive={false} />
                <Line type="monotone" dataKey="forecast_avg" hide={!canShowForecast} name="Forecast median (q50)" stroke={lineColors.forecast} strokeWidth={2.5} strokeDasharray="5 5" dot={{ r: 3.5 }} connectNulls={false} isAnimationActive={false} />
                <Line type="monotone" dataKey="forecast_low" hide={!canShowForecast} name="Forecast low (q10)" stroke={lineColors.forecastBand} strokeWidth={1.5} strokeDasharray="3 3" dot={false} connectNulls={false} isAnimationActive={false} />
                <Line type="monotone" dataKey="forecast_high" hide={!canShowForecast} name="Forecast high (q90)" stroke={lineColors.forecastBand} strokeWidth={1.5} strokeDasharray="3 3" dot={false} connectNulls={false} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Two-column layout: Missing Weekdays + Anomalies & Inline Corrections */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Missing weekdays */}
        <div className="dashboard-panel amz-card">
          <h3 className="panel-header !p-0 flex items-center gap-1.5 !mb-0">
            <CalendarOff size={15} style={{ color: "#946222" }} /> Missing weekdays {data ? `(${data?.missingDates?.length ?? 0})` : ""}
          </h3>
          <p className="text-[11px] text-[var(--muted)] mt-2 mb-3">
            Click a missing weekday to add a verified price directly from an official CBSL/HARTI PDF.
          </p>
          <div className="max-h-[340px] overflow-y-auto divide-y divide-[var(--line)]">
            {(data?.missingDates ?? []).length === 0 ? (
              <div className="text-xs text-[#246342] py-4 font-semibold">{loading ? "Checking coverage…" : "No missing weekdays in this window."}</div>
            ) : (
              (data?.missingDates ?? []).map((d: string) => (
                <div key={d} className="py-2 flex items-center justify-between text-xs gap-2">
                  <span className="font-mono text-[var(--ink)]">{d}</span>
                  <button onClick={() => setFillDate(d)} className="badge badge-warn !py-1 !px-2.5 cursor-pointer hover:!bg-[#f2e2c4]">
                    <Plus size={12} /> Add PDF price
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Anomalies & Recent Observations with inline correction */}
        <div className="lg:col-span-2 dashboard-panel amz-card">
          <div className="panel-header !p-0">
            <h3 className="flex items-center gap-1.5 text-sm font-bold">
              <AlertTriangle size={15} style={{ color: "#946222" }} /> Flagged anomalies &amp; recent observations
            </h3>
            <span className="text-[11px] text-[var(--muted)]">Correct a value inline, or add a verified PDF price for a missing day.</span>
          </div>
          <div className="activity-table overflow-x-auto max-h-[360px] overflow-y-auto">
            <table className="amz-table">
              <thead className="sticky top-0 z-10">
                <tr><th>Date</th><th>Source</th><th>Low</th><th>High</th><th>Avg</th><th>Flag</th><th className="text-right">Action</th></tr>
              </thead>
              <tbody>
                {loading && !data ? [0, 1, 2, 3, 4].map((index) => (
                  <tr key={index}><td colSpan={7}><span className="skeleton skeleton-line" style={{ width: "100%" }} aria-hidden="true" /></td></tr>
                )) : (data?.recentRows ?? []).map((r: any) => {
                  const anomaly = (data?.anomalies ?? []).find((a: any) => a.id === r.id);
                  const isEditing = editingId === r.id;
                  return (
                    <tr key={r.id} className={anomaly ? "bg-[#fbf0ec]" : undefined}>
                      <td className="font-mono">{r.date}</td>
                      <td><span className="badge badge-neutral">{r.source_id}</span></td>
                      <td>{isEditing ? <input value={editLow} onChange={(e) => setEditLow(e.target.value)} className="amz-input !py-0.5 !px-1.5 w-16" inputMode="decimal" /> : r.price_low ?? "—"}</td>
                      <td>{isEditing ? <input value={editHigh} onChange={(e) => setEditHigh(e.target.value)} className="amz-input !py-0.5 !px-1.5 w-16" inputMode="decimal" /> : r.price_high ?? "—"}</td>
                      <td className="font-semibold">{isEditing ? <input value={editAvg} onChange={(e) => setEditAvg(e.target.value)} className="amz-input !py-0.5 !px-1.5 w-16" inputMode="decimal" /> : `Rs ${r.price_avg}`}</td>
                      <td>{anomaly ? <span className="badge badge-danger">{anomaly.reason}</span> : <span className="badge badge-good">OK</span>}</td>
                      <td className="text-right">
                        {isEditing ? (
                          <div className="inline-flex gap-1">
                            <button onClick={() => saveEdit(r.id)} className="btn-primary !min-h-0 !py-1 !px-2"><Save size={12} /> Save</button>
                            <button onClick={() => setEditingId(null)} className="btn-secondary !min-h-0 !py-1 !px-2">Cancel</button>
                          </div>
                        ) : (
                          <button onClick={() => startEdit(r)} className="btn-secondary !min-h-0 !py-1 !px-2"><Edit3 size={12} /> Correct</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal for adding a verified PDF price on a missing weekday */}
      {fillDate && (
        <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setFillDate(null); }}>
          <form onSubmit={submitVerifiedMissingDay} className="modal-card max-w-md" role="dialog" aria-modal="true" aria-labelledby="fill-modal-title">
            <div className="modal-header">
              <div>
                <h3 id="fill-modal-title">Add verified PDF price</h3>
                <p>{fillDate} · verified against an official bulletin only</p>
              </div>
              <button type="button" onClick={() => setFillDate(null)} className="modal-close" aria-label="Close"><X size={15} /></button>
            </div>
            <div className="modal-body">
              <p className="text-[11px] text-[var(--muted)]">
                Only enter prices verified directly from an official CBSL or HARTI PDF. Predicted or interpolated values are prohibited.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <div className="field">
                  <label className="field-label" htmlFor="fill-source">Source</label>
                  <select id="fill-source" className="amz-select" value={fillSource} onChange={(e) => setFillSource(e.target.value)}>
                    <option value="HARTI">HARTI</option>
                    <option value="CBSL">CBSL</option>
                  </select>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="fill-pdf">Official PDF filename *</label>
                  <input id="fill-pdf" required placeholder="e.g. 2026-10-09_HARTI.pdf" value={fillPdf} onChange={(e) => setFillPdf(e.target.value)} className="amz-input" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="field">
                  <label className="field-label" htmlFor="fill-low">Low (Rs)</label>
                  <input id="fill-low" type="number" step="0.01" className="amz-input" value={fillLow} onChange={(e) => setFillLow(e.target.value)} />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="fill-high">High (Rs)</label>
                  <input id="fill-high" type="number" step="0.01" className="amz-input" value={fillHigh} onChange={(e) => setFillHigh(e.target.value)} />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="fill-avg">Avg (Rs) *</label>
                  <input id="fill-avg" required type="number" step="0.01" className="amz-input" value={fillAvg} onChange={(e) => setFillAvg(e.target.value)} />
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" onClick={() => setFillDate(null)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">Save verified price</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
