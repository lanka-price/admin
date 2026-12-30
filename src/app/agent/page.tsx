"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { formatAdminTime } from "@/lib/adminFormat";

type SourceRow = {
  source: string;
  last_run_at: string | null;
  last_success_at: string | null;
  last_stats: { skipped?: number; failed?: number; embeddingTextsToday?: number; totals?: { chunks?: number } } | null;
};

type AgentReport = {
  sources: SourceRow[];
  corpus: { total?: number; untagged?: number; tagged_images?: number; by_doc_type?: Record<string, number>; by_language?: Record<string, number>; vectors?: Record<string, number> };
  usage: Array<{ provider: string; metric: string; count: number }>;
  actions: Array<{ id: number; actor: string; action: string; result: string; created_at: string }>;
};

export default function AgentOperationsPage() {
  const [report, setReport] = useState<AgentReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/agent", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Agent operations are unavailable");
      setReport(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Agent operations are unavailable");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const textsToday = (report?.sources ?? []).reduce((sum, row) => sum + Number(row.last_stats?.embeddingTextsToday ?? 0), 0);

  return (
    <div className="space-y-4">
      <section className="dashboard-panel amz-card panel-header">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Agent corpus</h1>
          <p>Ingestion state, embedding quota, and corpus counts for the farmer assistant. This page runs in the admin app, not on the API VM.</p>
        </div>
        <button onClick={() => void load()} disabled={loading} className="px-3 py-1.5 text-xs bg-white border border-amazon-border rounded-amz hover:bg-gray-50 flex items-center gap-1.5">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </section>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <section className="amz-card p-4">
        <p className="text-sm">Corpus chunks {report?.corpus.total ?? "—"} · untagged {report?.corpus.untagged ?? "—"} · tagged images {report?.corpus.tagged_images ?? "—"} · embedding texts today {textsToday}</p>
        <pre className="mt-3 text-xs overflow-auto">{JSON.stringify({ by_doc_type: report?.corpus.by_doc_type, by_language: report?.corpus.by_language, vectors: report?.corpus.vectors, usage: report?.usage }, null, 2)}</pre>
      </section>
      <section className="amz-card p-4 overflow-auto">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className="text-left py-2 pr-4">Source</th>
              <th className="text-left py-2 pr-4">Last success</th>
              <th className="text-left py-2 pr-4">Chunks</th>
              <th className="text-left py-2 pr-4">Failed</th>
              <th className="text-left py-2">Texts today</th>
            </tr>
          </thead>
          <tbody>
            {(report?.sources ?? []).map((row) => (
              <tr key={row.source} className="border-t border-amazon-border">
                <td className="py-2 pr-4">{row.source}</td>
                <td className="py-2 pr-4">{row.last_success_at ? formatAdminTime(row.last_success_at) : "never"}</td>
                <td className="py-2 pr-4">{row.last_stats?.totals?.chunks ?? 0}</td>
                <td className="py-2 pr-4">{row.last_stats?.failed ?? 0}</td>
                <td className="py-2">{row.last_stats?.embeddingTextsToday ?? 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
