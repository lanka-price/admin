import { formatAdminTime, formatCount, statusLabel, statusTone } from "@/lib/adminFormat";
import type { DataQualityReport } from "@/lib/supabaseAdmin";

export function Status({ label, tone, pulse }: { label: string; tone?: string; pulse?: boolean }) {
  return <span className={`overview-status ${tone ?? statusTone(label)}`}><i aria-hidden="true" className={pulse ? "status-dot-pulse" : undefined} />{label}</span>;
}

export function recentOperations(report: DataQualityReport | null) {
  if (!report) return [];
  return [
    ...report.recentScraperLogs.map((run) => ({
      id: `scraper-${run.id}`, source: run.source,
      type: /news/i.test(run.source) ? "News scraper" : /backfill/i.test(`${run.source} ${run.mode}`) ? "Price backfill" : "Bulletin scraper",
      status: run.status,
      time: run.started_at, detail: run.rows_extracted == null ? "—" : `${formatCount(run.rows_extracted)} rows extracted`,
    })),
    ...report.recentIngestionRuns.map((run) => ({
      id: `ingestion-${run.run_id}`, source: run.source, type: "Document ingestion", status: run.status,
      time: run.started_at, detail: run.chunks_created == null ? "—" : `${formatCount(run.chunks_created)} chunks created`,
    })),
  ].sort((a, b) => (b.time ?? "").localeCompare(a.time ?? ""));
}

export function OperationsTable({ rows }: { rows: ReturnType<typeof recentOperations> }) {
  return (
    <div className="activity-table">
      <table className="amz-table">
        <thead><tr><th scope="col">Source</th><th scope="col">Job</th><th scope="col">Status</th><th scope="col">Started</th><th scope="col">Output</th></tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td className="font-semibold">{row.source || "Unspecified"}</td><td>{row.type}</td>
              <td><Status label={statusLabel(row.status || "Unknown")} /></td>
              <td className="whitespace-nowrap">{formatAdminTime(row.time)}</td><td className="whitespace-nowrap">{row.detail}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
