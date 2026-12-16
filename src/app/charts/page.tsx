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
  Legend,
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

export default function PriceChartsAndCorrectionsPage() {
  const [commodities, setCommodities] = useState<any[]>([]);
  const [markets, setMarkets] = useState<any[]>([]);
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
    setData(null);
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

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-amazon-orange" />
            Price analysis
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Review recorded prices, check coverage gaps, and verify corrections against a source bulletin.
          </p>
        </div>

        <button
          onClick={() => loadChartData()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-gray-300 rounded hover:bg-gray-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {toast && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2 rounded text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {toast}
        </div>
      )}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-2 rounded text-xs flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)}><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {/* Filter bar */}
      <div className="bg-white border border-gray-200 rounded-lg p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-gray-600 mb-1">Commodity</label>
          <select
            value={commodityId}
            onChange={(e) => {
              setCommodityId(e.target.value);
              loadChartData(e.target.value, marketId, priceType, days);
            }}
            className="w-full border border-gray-300 rounded px-2.5 py-1.5 text-xs bg-white"
          >
            {commodities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.canonical_name} ({c.category})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-gray-600 mb-1">Market</label>
          <select
            value={marketId}
            onChange={(e) => {
              setMarketId(e.target.value);
              loadChartData(commodityId, e.target.value, priceType, days);
            }}
            className="w-full border border-gray-300 rounded px-2.5 py-1.5 text-xs bg-white"
          >
            {markets.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} {m.district ? `(${m.district})` : ""}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-gray-600 mb-1">Price Type</label>
          <select
            value={priceType}
            onChange={(e) => {
              setPriceType(e.target.value);
              loadChartData(commodityId, marketId, e.target.value, days);
            }}
            className="w-full border border-gray-300 rounded px-2.5 py-1.5 text-xs bg-white"
          >
            <option value="wholesale">Wholesale</option>
            <option value="retail">Retail</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-gray-600 mb-1">Window</label>
          <select
            value={days}
            onChange={(e) => {
              const d = Number(e.target.value);
              setDays(d);
              loadChartData(commodityId, marketId, priceType, d);
            }}
            className="w-full border border-gray-300 rounded px-2.5 py-1.5 text-xs bg-white"
          >
            <option value={30}>Last 30 days</option>
            <option value={60}>Last 60 days</option>
            <option value={90}>Last 90 days</option>
            <option value={180}>Last 180 days</option>
          </select>
        </div>
      </div>

      {/* KPI Cards */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-white border border-gray-200 rounded-lg p-3.5">
            <div className="text-[11px] text-gray-500">Weekday Coverage</div>
            <div className="text-xl font-bold text-gray-900 mt-1">{stats.coveragePct}%</div>
            <div className="text-[11px] text-gray-500">{stats.observedWeekdays} / {stats.totalWeekdays} weekdays</div>
          </div>
          <div className="bg-white border border-gray-200 rounded-lg p-3.5">
            <div className="text-[11px] text-gray-500 flex items-center gap-1">
              <CalendarOff className="w-3.5 h-3.5 text-amber-600" /> Missing Weekdays
            </div>
            <div className="text-xl font-bold text-amber-700 mt-1">{stats.missingWeekdays}</div>
            <div className="text-[11px] text-gray-500">Shown as gaps (not imputed)</div>
          </div>
          <div className="bg-white border border-gray-200 rounded-lg p-3.5">
            <div className="text-[11px] text-gray-500 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 text-red-600" /> Flagged Anomalies
            </div>
            <div className="text-xl font-bold text-red-700 mt-1">{stats.anomalyCount}</div>
            <div className="text-[11px] text-gray-500">&ge;40% jump or inverted range</div>
          </div>
          <div className="bg-white border border-gray-200 rounded-lg p-3.5">
            <div className="text-[11px] text-gray-500">Model Forecasts</div>
            <div className="text-xl font-bold text-indigo-700 mt-1">{priceType !== "wholesale" || data?.forecastsAvailable === false ? "—" : data?.forecasts?.length ?? 0}</div>
            <div className="text-[11px] text-gray-500">
              {priceType !== "wholesale" ? "Wholesale only" : data?.forecasts?.[0]?.strategy ? `Strategy: ${data.forecasts[0].strategy}` : data?.forecastsAvailable === false ? "Forecast data unavailable" : "No active forecast"}
            </div>
          </div>
        </div>
      )}

      {/* EXPERIMENTAL direction signals */}
      {priceType === "wholesale" ? <details className="amz-card p-4">
        <summary className="flex cursor-pointer items-center justify-between gap-2">
          <span className="text-sm font-semibold text-amazon-primary flex items-center gap-2">
            Price Direction Signal
            <span className="px-1.5 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 rounded">EXPERIMENTAL</span>
          </span>
          <span className="text-[11px] text-gray-500">
            {data?.direction?.[0]?.origin_date ? `Origin ${data.direction[0].origin_date} · model lgbm_direction_v1` : "No direction signal for this series"}
          </span>
        </summary>
        <p className="text-[11px] text-gray-500 my-3">
          Model probabilities for a decline, little change, or a rise over each horizon.
        </p>
        {(data?.direction ?? []).length === 0 ? (
          <div className="text-xs text-gray-500">No direction signals stored for this commodity and market yet.</div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {(data.direction as any[]).map((d) => {
              const dirColor = d.predicted_direction === "UP" ? "text-emerald-700" : d.predicted_direction === "DOWN" ? "text-red-700" : "text-gray-700";
              return (
                <div key={d.horizon_bdays} className="border border-gray-200 rounded p-3">
                  <div className="text-[11px] text-gray-500">Next {d.horizon_bdays} business day{d.horizon_bdays > 1 ? "s" : ""}</div>
                  <div className={`text-lg font-bold mt-0.5 ${dirColor}`}>{d.predicted_direction}</div>
                  <div className="mt-2 space-y-1 text-[11px] font-mono">
                    <div className="flex justify-between"><span>Up</span><span>{(d.prob_up * 100).toFixed(0)}%</span></div>
                    <div className="flex justify-between"><span>Flat</span><span>{(d.prob_flat * 100).toFixed(0)}%</span></div>
                    <div className="flex justify-between"><span>Down</span><span>{(d.prob_down * 100).toFixed(0)}%</span></div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </details> : null}

      {/* Main Price Chart */}
      <div className="bg-white border border-gray-200 rounded-lg p-4">
        <div className="panel-header mb-3">
          <div><h2>Observed prices</h2>
            <p>{[data?.selected?.source, data?.selected?.unit, data?.selected?.startIso && `${data.selected.startIso} to ${data.selected.endIso}`].filter(Boolean).join(" · ") || (loading ? "Loading observations…" : "No recorded prices match these filters.")}</p>
          </div>
          {priceType === "wholesale" && data?.forecasts?.length > 0 ? <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={showForecast} onChange={(event) => setShowForecast(event.target.checked)} /> Show model forecasts</label> : null}
        </div>
        <div className="h-[340px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={canShowForecast ? data?.series ?? [] : (data?.series ?? []).filter((point: any) => point.date <= data?.selected?.endIso)} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} minTickGap={24} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip
                contentStyle={{ fontSize: "12px" }}
                formatter={(val: any, name: string) => [val !== null ? `Rs ${val}` : "Missing", name]}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Line
                type="monotone"
                dataKey="price_avg"
                name="Recorded average"
                stroke="#0f766e"
                strokeWidth={2.5}
                dot={{ r: 2.5 }}
                connectNulls={false}
              />
              <Line
                type="monotone"
                dataKey="price_low"
                name="Observed Low"
                stroke="#94a3b8"
                strokeWidth={1}
                strokeDasharray="2 2"
                dot={false}
                connectNulls={false}
              />
              <Line
                type="monotone"
                dataKey="price_high"
                name="Observed High"
                stroke="#94a3b8"
                strokeWidth={1}
                strokeDasharray="2 2"
                dot={false}
                connectNulls={false}
              />
              <Line
                type="monotone"
                dataKey="forecast_avg"
                hide={!canShowForecast}
                name="ML Forecast Median (q50)"
                stroke="#6366f1"
                strokeWidth={2.5}
                strokeDasharray="5 5"
                dot={{ r: 3.5 }}
                connectNulls={false}
              />
              <Line
                type="monotone"
                dataKey="forecast_low"
                hide={!canShowForecast}
                name="Forecast Low (q10)"
                stroke="#a5b4fc"
                strokeWidth={1.5}
                strokeDasharray="3 3"
                dot={false}
                connectNulls={false}
              />
              <Line
                type="monotone"
                dataKey="forecast_high"
                hide={!canShowForecast}
                name="Forecast High (q90)"
                stroke="#a5b4fc"
                strokeWidth={1.5}
                strokeDasharray="3 3"
                dot={false}
                connectNulls={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Two-column layout: Missing Weekdays + Anomalies & Inline Corrections */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Missing weekdays */}
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-gray-800 flex items-center gap-1.5 mb-2">
            <CalendarOff className="w-4 h-4 text-amber-600" />
            Missing Weekdays ({data?.missingDates?.length ?? 0})
          </h3>
          <p className="text-[11px] text-gray-500 mb-3">
            Click a missing weekday to add a verified price directly from an official CBSL/HARTI PDF.
          </p>
          <div className="max-h-[340px] overflow-y-auto divide-y divide-gray-100">
            {(data?.missingDates ?? []).length === 0 ? (
              <div className="text-xs text-emerald-700 py-4">No missing weekdays in this window.</div>
            ) : (
              (data?.missingDates ?? []).map((d: string) => (
                <div key={d} className="py-2 flex items-center justify-between text-xs">
                  <span className="font-mono text-gray-700">{d}</span>
                  <button
                    onClick={() => setFillDate(d)}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] bg-amber-50 text-amber-800 border border-amber-200 rounded hover:bg-amber-100"
                  >
                    <Plus className="w-3 h-3" /> Add PDF Price
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Anomalies & Recent Observations with inline correction */}
        <div className="lg:col-span-2 bg-white border border-gray-200 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-gray-800 flex items-center gap-1.5 mb-2">
            <AlertTriangle className="w-4 h-4 text-red-600" />
            Flagged Anomalies &amp; Recent Observations (Inline Correction)
          </h3>
          <div className="overflow-x-auto max-h-[360px] overflow-y-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-gray-50 text-gray-600 sticky top-0">
                <tr>
                  <th className="p-2 border-b">Date</th>
                  <th className="p-2 border-b">Source</th>
                  <th className="p-2 border-b">Low</th>
                  <th className="p-2 border-b">High</th>
                  <th className="p-2 border-b">Avg</th>
                  <th className="p-2 border-b">Flag</th>
                  <th className="p-2 border-b text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {(data?.recentRows ?? []).map((r: any) => {
                  const anomaly = (data?.anomalies ?? []).find((a: any) => a.id === r.id);
                  const isEditing = editingId === r.id;
                  return (
                    <tr key={r.id} className={anomaly ? "bg-red-50/60" : "hover:bg-gray-50"}>
                      <td className="p-2 font-mono">{r.date}</td>
                      <td className="p-2">{r.source_id}</td>
                      <td className="p-2">
                        {isEditing ? (
                          <input value={editLow} onChange={(e) => setEditLow(e.target.value)} className="w-16 border rounded px-1 py-0.5" />
                        ) : (
                          r.price_low ?? "—"
                        )}
                      </td>
                      <td className="p-2">
                        {isEditing ? (
                          <input value={editHigh} onChange={(e) => setEditHigh(e.target.value)} className="w-16 border rounded px-1 py-0.5" />
                        ) : (
                          r.price_high ?? "—"
                        )}
                      </td>
                      <td className="p-2 font-semibold">
                        {isEditing ? (
                          <input value={editAvg} onChange={(e) => setEditAvg(e.target.value)} className="w-16 border rounded px-1 py-0.5" />
                        ) : (
                          `Rs ${r.price_avg}`
                        )}
                      </td>
                      <td className="p-2">
                        {anomaly ? (
                          <span className="px-1.5 py-0.5 bg-red-100 text-red-700 rounded text-[10px] font-mono">
                            {anomaly.reason}
                          </span>
                        ) : (
                          <span className="text-emerald-700 text-[10px]">OK</span>
                        )}
                      </td>
                      <td className="p-2 text-right">
                        {isEditing ? (
                          <div className="inline-flex gap-1">
                            <button
                              onClick={() => saveEdit(r.id)}
                              className="px-2 py-0.5 bg-emerald-600 text-white rounded inline-flex items-center gap-1"
                            >
                              <Save className="w-3 h-3" /> Save
                            </button>
                            <button
                              onClick={() => setEditingId(null)}
                              className="px-2 py-0.5 bg-gray-200 text-gray-700 rounded"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => startEdit(r)}
                            className="px-2 py-0.5 border border-gray-300 rounded hover:bg-gray-100 inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3 h-3" /> Correct
                          </button>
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
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <form
            onSubmit={submitVerifiedMissingDay}
            className="bg-white rounded-lg shadow-xl max-w-md w-full p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-gray-900">
                Add Verified PDF Price for {fillDate}
              </h4>
              <button type="button" onClick={() => setFillDate(null)}>
                <X className="w-4 h-4 text-gray-500" />
              </button>
            </div>
            <p className="text-[11px] text-gray-500">
              Only enter prices verified directly from an official CBSL or HARTI PDF. Predicted or interpolated values are prohibited.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-gray-600">Source</label>
                <select value={fillSource} onChange={(e) => setFillSource(e.target.value)} className="w-full border rounded px-2 py-1 text-xs">
                  <option value="HARTI">HARTI</option>
                  <option value="CBSL">CBSL</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-600">Official PDF filename *</label>
                <input
                  required
                  placeholder="e.g. 2026-10-09_HARTI.pdf"
                  value={fillPdf}
                  onChange={(e) => setFillPdf(e.target.value)}
                  className="w-full border rounded px-2 py-1 text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-gray-600">Low (Rs)</label>
                <input type="number" step="0.01" value={fillLow} onChange={(e) => setFillLow(e.target.value)} className="w-full border rounded px-2 py-1 text-xs" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-600">High (Rs)</label>
                <input type="number" step="0.01" value={fillHigh} onChange={(e) => setFillHigh(e.target.value)} className="w-full border rounded px-2 py-1 text-xs" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-600">Avg (Rs) *</label>
                <input required type="number" step="0.01" value={fillAvg} onChange={(e) => setFillAvg(e.target.value)} className="w-full border rounded px-2 py-1 text-xs" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setFillDate(null)} className="px-3 py-1.5 text-xs border rounded">
                Cancel
              </button>
              <button type="submit" className="px-3 py-1.5 text-xs bg-amazon-navy text-white rounded font-medium">
                Save Verified Price
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
