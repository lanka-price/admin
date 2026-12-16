"use client";

import { useEffect, useState } from "react";
import { ExternalLink, FileText, RefreshCw, Search } from "lucide-react";
import { Status } from "@/components/Operations";
import { formatAdminDate, formatAdminTime, formatCount, safeSourceUrl, statusLabel } from "@/lib/adminFormat";

interface SourceDocument {
  document_id: string;
  title?: string | null;
  source_id?: string | null;
  source_url?: string | null;
  canonical_url?: string | null;
  document_date?: string | null;
  retrieved_at?: string | null;
  page_count?: number | null;
  parse_status?: string | null;
  fetch_status?: string | null;
  sha256?: string | null;
}

function documentTitle(doc: SourceDocument) {
  return doc.title || [doc.source_id, doc.document_date].filter(Boolean).join(" · ") || doc.document_id;
}

export default function SourceLibrary() {
  const [documents, setDocuments] = useState<SourceDocument[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(false);
    fetch("/api/db?action=documents", { signal: controller.signal, cache: "no-store" })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error("Source library unavailable");
        setDocuments(json.data);
        setSelectedId((current) => json.data.some((doc: SourceDocument) => doc.document_id === current) ? current : json.data[0]?.document_id ?? null);
        setPreviewId(null);
      })
      .catch(() => { if (!controller.signal.aborted) setError(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [refresh]);

  const search = query.trim().toLowerCase();
  const visible = documents.filter((doc) => [documentTitle(doc), doc.source_id, doc.source_url, doc.document_date].some((part) => part?.toLowerCase().includes(search)));
  const selected = visible.find((doc) => doc.document_id === selectedId) ?? visible[0];
  const url = safeSourceUrl(selected?.source_url) ?? safeSourceUrl(selected?.canonical_url);
  const pdf = Boolean(url && /\.pdf$/i.test(new URL(url).pathname));

  return (
    <div className="space-y-4">
      <section className="dashboard-panel amz-card panel-header">
        <div><h1 className="text-2xl font-bold tracking-tight">Source library</h1><p>Review ingested bulletins, agricultural documents, and their original sources.</p></div>
        <button type="button" className="btn-secondary" disabled={loading} onClick={() => setRefresh((value) => value + 1)}><RefreshCw size={15} /> Refresh library</button>
      </section>
      {error ? <p role="alert" className="workspace-notice">The source library could not be refreshed.{documents.length ? " The previous results are shown." : ""}</p> : null}
      <div className="grid gap-4 lg:grid-cols-[minmax(260px,1fr)_minmax(0,2fr)]">
        <section className="dashboard-panel amz-card">
          <div className="panel-header"><div><h2>Recent documents</h2><p>{loading ? "Loading…" : `${visible.length} shown`}</p></div></div>
          <label className="relative my-3 block"><span className="sr-only">Filter source documents</span><Search size={16} className="absolute left-3 top-[10px] text-amazon-muted" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter by title, date, or source" className="amz-input w-full !pl-9" />
          </label>
          <div className="max-h-[570px] space-y-2 overflow-y-auto px-1">
            {visible.map((doc) => (
              <button type="button" key={doc.document_id} aria-pressed={selected?.document_id === doc.document_id} onClick={() => { setSelectedId(doc.document_id); setPreviewId(null); }}
                className={`flex w-full gap-2.5 rounded-amz border p-3 text-left ${selected?.document_id === doc.document_id ? "border-[#93b79a] bg-[#eaf2e7]" : "border-amazon-border hover:bg-[#f3f6ef]"}`}>
                <FileText className="mt-0.5 shrink-0 text-amazon-blue" size={17} />
                <span className="min-w-0"><strong className="block break-words text-xs">{documentTitle(doc)}</strong><span className="text-[11px] text-amazon-secondary">{formatAdminDate(doc.document_date || doc.retrieved_at)}</span></span>
              </button>
            ))}
            {!visible.length ? <p className="workspace-empty">{loading ? "Loading source documents…" : error ? "Documents are unavailable." : "No documents match this search."}</p> : null}
          </div>
        </section>
        <section className="dashboard-panel amz-card">
          {selected ? <>
            <div className="panel-header">
              <div className="min-w-0 max-w-full"><h2 className="break-words">{documentTitle(selected)}</h2><p>{selected.document_id}</p></div>
              {url ? <a className="btn-primary" href={url} target="_blank" rel="noreferrer">Open original <ExternalLink size={15} /></a> : null}
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-3 rounded-amz border border-amazon-border p-4 text-sm">
              <div><dt className="text-amazon-secondary">Document date</dt><dd>{formatAdminDate(selected.document_date)}</dd></div>
              <div><dt className="text-amazon-secondary">Retrieved</dt><dd>{formatAdminTime(selected.retrieved_at)}</dd></div>
              <div><dt className="text-amazon-secondary">Pages</dt><dd>{formatCount(selected.page_count)}</dd></div>
              <div><dt className="mb-1 text-amazon-secondary">Ingestion status</dt><dd><Status label={statusLabel(selected.parse_status || selected.fetch_status || "Unknown")} /></dd></div>
              {selected.sha256 ? <div className="col-span-2"><dt className="text-amazon-secondary">SHA-256</dt><dd className="break-all font-mono text-xs">{selected.sha256}</dd></div> : null}
            </dl>
            {pdf && url ? (
              <div className="mt-4">
                {previewId === selected.document_id ? <iframe title="Original bulletin PDF" src={url} sandbox="allow-downloads" referrerPolicy="no-referrer" className="h-[500px] w-full rounded-amz border border-amazon-border" /> :
                  <button type="button" className="btn-secondary" onClick={() => setPreviewId(selected.document_id)}>Show PDF preview</button>}
              </div>
            ) : null}
          </> : <p className="workspace-empty">{loading ? "Loading document details…" : "Select a document to view its details."}</p>}
        </section>
      </div>
    </div>
  );
}
