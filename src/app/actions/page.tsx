"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, RefreshCw } from "lucide-react";
import { OperationsTable, recentOperations } from "@/components/Operations";
import { formatAdminTime, safeSourceUrl } from "@/lib/adminFormat";
import type { DataQualityReport } from "@/lib/supabaseAdmin";

const filters = ["All jobs", "Scraper runs", "Document ingestion"] as const;

export default function ActivityLog() {
  const [report, setReport] = useState<DataQualityReport | null>(null);
  const [filter, setFilter] = useState<(typeof filters)[number]>("All jobs");
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(false);
    fetch("/api/quality", { signal: controller.signal, cache: "no-store" })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error("Activity unavailable");
        setReport(json.data);
      })
      .catch(() => { if (!controller.signal.aborted) setError(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [refresh]);

  const rows = recentOperations(report).filter((row) => filter === "All jobs" ||
    (filter === "Document ingestion" ? row.type === filter : row.type !== "Document ingestion"));

  return (
    <div className="space-y-4">
      <section className="dashboard-panel amz-card panel-header">
        <div><h1 className="text-2xl font-bold tracking-tight">Activity log</h1><p>Recent bulletin checks, document ingestion runs, and reported failures.</p></div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary" disabled={loading} onClick={() => setRefresh((value) => value + 1)}><RefreshCw size={15} /> Refresh</button>
          <Link className="btn-primary" href="/scraper">Scraper console <ArrowRight size={15} /></Link>
        </div>
      </section>
      {error ? <p role="alert" className="workspace-notice">The activity log could not be refreshed.{report ? " The previous snapshot is shown." : ""}</p> : null}
      <section className="dashboard-panel amz-card">
        <div className="panel-header"><h2>Recent jobs</h2><div className="flex flex-wrap gap-2">
          {filters.map((item) => <button type="button" key={item} className={item === filter ? "btn-primary" : "btn-secondary"} aria-pressed={item === filter} onClick={() => setFilter(item)}>{item}</button>)}
        </div></div>
        {rows.length ? <OperationsTable rows={rows} /> : <p className="workspace-empty">{loading ? "Loading jobs…" : error ? "Job history is unavailable." : "No recent jobs match this filter."}</p>}
      </section>
      <section className="dashboard-panel amz-card">
        <div className="panel-header"><div><h2>Ingestion errors</h2><p>Expand a recorded error to inspect its operation and source.</p></div></div>
        {report?.recentIngestionErrors.length ? (
          <div className="mt-3 divide-y divide-amazon-border">
            {report.recentIngestionErrors.map((item) => {
              const url = safeSourceUrl(item.document_url);
              return <details className="py-3" key={item.error_id}>
                <summary className="cursor-pointer break-words font-semibold">{item.source || "Unknown source"} · {item.error_code || item.stage || "Ingestion error"} <span className="ml-2 font-normal text-amazon-secondary">{formatAdminTime(item.logged_at)}</span></summary>
                <p className="mt-2 break-words text-amazon-secondary">{item.error_message}</p>
                {url ? <a className="panel-link mt-2" href={url} target="_blank" rel="noreferrer">Open source <ArrowRight size={14} /></a> : null}
              </details>;
            })}
          </div>
        ) : <p className="workspace-empty">{loading ? "Loading errors…" : error ? "Error history is unavailable." : "No recent ingestion errors returned."}</p>}
      </section>
    </div>
  );
}
