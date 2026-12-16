"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Zap,
  Calendar,
  Terminal,
  Play,
  CheckCircle2,
  XCircle,
  RotateCw,
  RefreshCw,
  Globe,
} from "lucide-react";
import { formatAdminTime } from "@/lib/adminFormat";
import type { ScraperLogRow } from "@/lib/supabaseAdmin";

function getYesterdayIso(): string {
  const now = new Date(Date.now() - 86_400_000);
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export default function ScraperControlPage() {
  const [targetDate, setTargetDate] = useState(getYesterdayIso());
  const [selectedSource, setSelectedSource] = useState("VALIDATE_ALL");
  const [isRunning, setIsRunning] = useState(false);
  const [consoleLogs, setConsoleLogs] = useState<string[]>([]);
  const [historyError, setHistoryError] = useState(false);
  const [history, setHistory] = useState<ScraperLogRow[]>([]);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const loadHistory = useCallback(async () => {
    try {
      const res = await fetch("/api/scraper", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error("Logs could not be loaded.");
      setHistoryError(false);
      if (Array.isArray(json.logs)) {
        setHistory(json.logs);
      }
    } catch (e) {
      setHistoryError(true);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const runScraper = async (sourceOverride?: string) => {
    const src = sourceOverride || selectedSource;
    setIsRunning(true);
    setConsoleLogs((prev) => [
      `[${formatAdminTime(new Date().toISOString())}] Starting live run: ${src} (targetDate=${targetDate})...`,
      ...prev,
    ]);

    try {
      const res = await fetch("/api/scraper", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: src, targetDate, mode: "validate" }),
      });
      const json = await res.json();
      const returnedLogs: string[] = Array.isArray(json.logs) ? json.logs : [];

      if (json.success) {
        setConsoleLogs((prev) => [
          `[SUCCESS] ${src} finished in ${json.durationMs}ms — ${json.documentsFound} PDFs discovered, ${json.rowsExtracted} lines extracted.`,
          ...returnedLogs.slice().reverse(),
          ...prev,
        ]);
      } else {
        setConsoleLogs((prev) => [
          `[ERROR] ${src} failed: ${json.error}`,
          ...returnedLogs.slice().reverse(),
          ...prev,
        ]);
      }
      await loadHistory();
    } catch (err: any) {
      setConsoleLogs((prev) => [
        `[ERROR] Request failed: ${err?.message || "network error"}`,
        ...prev,
      ]);
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="space-y-4">
      {historyError ? <p role="alert" className="workspace-notice">Scraper history could not be refreshed. Try Refresh Logs again.</p> : null}
      {/* Header */}
      <div className="amz-card p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
        <div>
          <h1 className="text-base font-bold text-amazon-primary flex items-center gap-2">
            <Zap className="w-5 h-5 text-amazon-orange fill-amazon-orange" />
            Bulletin scraper
          </h1>
          <p className="text-xs text-amazon-secondary">
            Check CBSL and HARTI bulletins by date and review the recorded output of previous runs.
          </p>
        </div>
        <button
          onClick={loadHistory}
          className="px-3 py-1.5 text-xs bg-white border border-amazon-border rounded-amz hover:bg-gray-50 flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh Logs
        </button>
      </div>

      {/* Controls */}
      <div className="amz-card p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-4">
          <label className="block text-xs font-semibold text-amazon-primary mb-1 flex items-center gap-1">
            <Globe className="w-3.5 h-3.5 text-amazon-secondary" />
            Scraper Target Source
          </label>
          <select
            value={selectedSource}
            onChange={(e) => setSelectedSource(e.target.value)}
            className="w-full border border-amazon-border rounded-amz px-2.5 py-1.5 text-xs bg-white"
          >
            <option value="VALIDATE_ALL">All Sources (CBSL + HARTI Daily + HARTI Weekly)</option>
            <option value="CBSL_DAILY">CBSL Daily Price Report</option>
            <option value="HARTI_DAILY">HARTI Daily Food Bulletin</option>
            <option value="HARTI_WEEKLY">HARTI Weekly Bulletin (Fixed Week Parser)</option>
          </select>
        </div>

        <div className="md:col-span-3">
          <label className="block text-xs font-semibold text-amazon-primary mb-1 flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5 text-amazon-secondary" />
            Target Date (fallback: latest)
          </label>
          <input
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            className="w-full border border-amazon-border rounded-amz px-2.5 py-1.5 text-xs font-mono"
          />
        </div>

        <div className="md:col-span-5 flex flex-wrap gap-2">
          <button
            onClick={() => runScraper()}
            disabled={isRunning}
            className="btn-cta text-xs py-1.5 px-4 flex items-center gap-1.5 disabled:opacity-50"
          >
            {isRunning ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            {isRunning ? "Running Live Scrape..." : "Run Scraper / Validator"}
          </button>
          <button
            onClick={() => runScraper("CBSL_DAILY")}
            disabled={isRunning}
            className="px-3 py-1.5 text-xs border border-amazon-border rounded-amz bg-white hover:bg-gray-50 disabled:opacity-50"
          >
            Test CBSL
          </button>
          <button
            onClick={() => runScraper("HARTI_DAILY")}
            disabled={isRunning}
            className="px-3 py-1.5 text-xs border border-amazon-border rounded-amz bg-white hover:bg-gray-50 disabled:opacity-50"
          >
            Test HARTI Daily
          </button>
        </div>
      </div>

      {/* Live Console */}
      <div className="amz-card overflow-hidden">
        <div className="bg-amazon-navy text-white px-3 py-2 text-xs font-semibold flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Terminal className="w-3.5 h-3.5 text-amazon-orange" />
            Live Execution Console
          </span>
          <button
            onClick={() => setConsoleLogs([])}
            className="text-[11px] text-gray-300 hover:text-white"
          >
            Clear
          </button>
        </div>
        <div className="bg-[#0F172A] text-emerald-300 font-mono text-[11px] p-3 h-52 overflow-y-auto space-y-1">
          {!consoleLogs.length ? <p className="text-gray-300">Run a bulletin check to see its output here.</p> : null}
              {consoleLogs.map((line, i) => (
            <div
              key={i}
              className={
                line.includes("[ERROR]")
                  ? "text-red-400"
                  : line.includes("[SUCCESS]")
                  ? "text-amber-300 font-semibold"
                  : "text-emerald-300"
              }
            >
              {line}
            </div>
          ))}
        </div>
      </div>

      {/* Persistent Supabase Logs Table */}
      <div className="amz-card p-4 space-y-3">
        <h2 className="text-sm font-bold text-amazon-primary">
          Run history · {history.length} recent runs
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-amazon-border bg-gray-50 text-amazon-secondary">
                <th className="py-2 px-2">ID</th>
                <th className="py-2 px-2">Started</th>
                <th className="py-2 px-2">Source</th>
                <th className="py-2 px-2">Target Date</th>
                <th className="py-2 px-2">Status</th>
                <th className="py-2 px-2 text-right">PDFs</th>
                <th className="py-2 px-2 text-right">Lines</th>
                <th className="py-2 px-2 text-right">Duration</th>
                <th className="py-2 px-2">Details</th>
              </tr>
            </thead>
            <tbody>
              {history.map((row) => (
                <React.Fragment key={row.id}>
                  <tr className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-2 px-2 font-mono text-gray-500">#{row.id}</td>
                    <td className="py-2 px-2 font-mono text-[11px]">
                      {formatAdminTime(row.started_at)}
                    </td>
                    <td className="py-2 px-2 font-mono font-semibold">{row.source}</td>
                    <td className="py-2 px-2 font-mono">{row.target_date || "latest"}</td>
                    <td className="py-2 px-2">
                      {row.status === "COMPLETED" ? (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono text-[10px] font-semibold">
                          <CheckCircle2 className="w-3 h-3" />
                          COMPLETED
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-100 text-red-800 font-mono text-[10px] font-semibold">
                          <XCircle className="w-3 h-3" />
                          {row.status}
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-2 text-right font-mono">{row.documents_found}</td>
                    <td className="py-2 px-2 text-right font-mono">{row.rows_extracted}</td>
                    <td className="py-2 px-2 text-right font-mono">
                      {row.duration_ms ? `${row.duration_ms}ms` : "-"}
                    </td>
                    <td className="py-2 px-2">
                      <button
                        onClick={() => setExpandedId(expandedId === row.id ? null : row.id)}
                        className="text-blue-700 hover:underline font-medium"
                      >
                        {expandedId === row.id ? "Hide Logs" : "View Logs"}
                      </button>
                    </td>
                  </tr>
                  {expandedId === row.id && (
                    <tr className="bg-slate-950 text-emerald-300">
                      <td colSpan={9} className="p-3 font-mono text-[11px] space-y-1">
                        {row.error_message && (
                          <div className="text-red-400 font-semibold">Error: {row.error_message}</div>
                        )}
                        {(row.log_lines || []).map((l, idx) => (
                          <div key={idx}>{l}</div>
                        ))}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
              {history.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-4 text-center text-amazon-secondary">
                    No scraper logs in Supabase yet. Click &ldquo;Run Scraper / Validator&rdquo; above.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
