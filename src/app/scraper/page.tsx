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
import PageHeader from "@/components/layout/PageHeader";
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
    } catch {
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
      <PageHeader icon={Zap} title="Bulletin scraper" subtitle="Check CBSL and HARTI bulletins by date and review the recorded output of previous runs.">
        <button onClick={loadHistory} className="btn-secondary"><RefreshCw size={15} /> Refresh logs</button>
      </PageHeader>

      {historyError ? <p role="alert" className="workspace-notice">Scraper history could not be refreshed. Try Refresh Logs again.</p> : null}

      {/* Controls */}
      <div className="dashboard-panel amz-card grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="field md:col-span-4">
          <label className="field-label" htmlFor="scraper-source"><span className="inline-flex items-center gap-1"><Globe size={12} /> Target source</span></label>
          <select id="scraper-source" value={selectedSource} onChange={(e) => setSelectedSource(e.target.value)} className="amz-select">
            <option value="VALIDATE_ALL">All sources (CBSL + HARTI Daily + HARTI Weekly)</option>
            <option value="CBSL_DAILY">CBSL Daily Price Report</option>
            <option value="HARTI_DAILY">HARTI Daily Food Bulletin</option>
            <option value="HARTI_WEEKLY">HARTI Weekly Bulletin (Fixed Week Parser)</option>
          </select>
        </div>

        <div className="field md:col-span-3">
          <label className="field-label" htmlFor="scraper-date"><span className="inline-flex items-center gap-1"><Calendar size={12} /> Target date</span></label>
          <input id="scraper-date" type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className="amz-input font-mono" />
        </div>

        <div className="md:col-span-5 flex flex-wrap gap-2">
          <button onClick={() => runScraper()} disabled={isRunning} className="btn-cta">
            {isRunning ? <RotateCw size={15} className="animate-spin" /> : <Play size={15} />}
            {isRunning ? "Running live scrape…" : "Run scraper / validator"}
          </button>
          <button onClick={() => runScraper("CBSL_DAILY")} disabled={isRunning} className="btn-secondary">Test CBSL</button>
          <button onClick={() => runScraper("HARTI_DAILY")} disabled={isRunning} className="btn-secondary">Test HARTI daily</button>
        </div>
      </div>

      {/* Live Console */}
      <section className="console" aria-label="Live execution console">
        <div className="console-bar">
          <span className="flex items-center gap-1.5"><Terminal size={14} /> Live execution console</span>
          <button onClick={() => setConsoleLogs([])}>Clear</button>
        </div>
        <div className="console-body">
          {!consoleLogs.length ? <p className="opacity-60">Run a bulletin check to see its output here.</p> : null}
          {consoleLogs.map((line, i) => (
            <div key={i} className={line.includes("[ERROR]") ? "console-error" : line.includes("[SUCCESS]") ? "console-success" : undefined}>{line}</div>
          ))}
        </div>
      </section>

      {/* Persistent Supabase Logs Table */}
      <section className="dashboard-panel amz-card space-y-3">
        <div className="panel-header">
          <div><h2>Run history</h2><p>{history.length} recent runs recorded</p></div>
        </div>
        <div className="activity-table overflow-x-auto">
          <table className="amz-table">
            <thead>
              <tr>
                <th>ID</th><th>Started</th><th>Source</th><th>Target date</th><th>Status</th>
                <th className="text-right">PDFs</th><th className="text-right">Lines</th><th className="text-right">Duration</th><th>Details</th>
              </tr>
            </thead>
            <tbody>
              {history.map((row) => (
                <React.Fragment key={row.id}>
                  <tr>
                    <td className="font-mono text-[var(--muted)]">#{row.id}</td>
                    <td className="whitespace-nowrap">{formatAdminTime(row.started_at)}</td>
                    <td className="font-semibold">{row.source}</td>
                    <td className="font-mono">{row.target_date || "latest"}</td>
                    <td>
                      {row.status === "COMPLETED" ? (
                        <span className="badge badge-good"><CheckCircle2 size={11} /> Completed</span>
                      ) : (
                        <span className="badge badge-danger"><XCircle size={11} /> {row.status?.toLowerCase()}</span>
                      )}
                    </td>
                    <td className="text-right font-mono">{row.documents_found ?? "—"}</td>
                    <td className="text-right font-mono">{row.rows_extracted ?? "—"}</td>
                    <td className="text-right font-mono">{row.duration_ms ? `${row.duration_ms}ms` : "—"}</td>
                    <td>
                      <button onClick={() => setExpandedId(expandedId === row.id ? null : row.id)} className="amz-link font-semibold">
                        {expandedId === row.id ? "Hide logs" : "View logs"}
                      </button>
                    </td>
                  </tr>
                  {expandedId === row.id && (
                    <tr>
                      <td colSpan={9} className="p-0">
                        <div className="console-body !h-auto max-h-[280px] m-0 rounded-none border-0">
                          {row.error_message && <div className="console-error font-semibold">Error: {row.error_message}</div>}
                          {(row.log_lines || []).map((l, idx) => <div key={idx}>{l}</div>)}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
              {!history.length && (
                <tr><td colSpan={9} className="workspace-empty">No scraper logs recorded yet. Run a bulletin check above to see its output here.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
