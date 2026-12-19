"use client";

import React, { useState, useEffect, useCallback } from "react";
import { formatAdminDate, safeSourceUrl } from "@/lib/adminFormat";
import { Newspaper, RefreshCw, ExternalLink, RotateCw, Sprout, AlertTriangle } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";

interface NewsRow {
  id: number;
  headline_en: string;
  summary_en: string;
  category: string;
  source: string;
  related_crop: string | null;
  source_url: string | null;
  published_at: string | null;
  created_at: string | null;
}

export default function AgriNewsPage() {
  const [articles, setArticles] = useState<NewsRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [scraping, setScraping] = useState(false);
  const [error, setError] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadArticles = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch("/api/news", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error("News is unavailable");
      setArticles(json.articles || []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadArticles();
  }, [loadArticles]);

  const triggerScrape = async () => {
    setScraping(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/news", { method: "POST" });
      const json = await res.json();
      if (json.success) {
        setStatusMsg("News scraper finished. The article list has been refreshed.");
        await loadArticles();
      } else {
        setStatusMsg(`Scrape error: ${json.error}`);
      }
    } catch {
      setStatusMsg("The scraper request failed. Check the connection and try again.");
    } finally {
      setScraping(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader icon={Newspaper} title="Agricultural news" subtitle="Review the articles available in the mobile app's News feed and follow links to their publishers.">
        <button onClick={loadArticles} disabled={loading} className="btn-secondary">
          <RefreshCw size={15} className={loading ? "animate-spin" : undefined} /> Refresh
        </button>
        <button onClick={triggerScrape} disabled={scraping} className="btn-cta">
          <RotateCw size={15} className={scraping ? "animate-spin" : undefined} />
          {scraping ? "Scraping feeds…" : "Scrape latest news"}
        </button>
      </PageHeader>

      {error ? <p className="workspace-notice" role="alert">The news feed could not be loaded. Refresh to retry.</p> : null}
      {statusMsg && <div className="toast toast-good" role="status">{statusMsg}</div>}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[0, 1, 2, 3].map((index) => (
            <article key={index} className="amz-card p-4 space-y-2.5">
              <span className="skeleton skeleton-line" style={{ width: "40%" }} aria-hidden="true" />
              <span className="skeleton skeleton-line" style={{ width: "90%", height: 14 }} aria-hidden="true" />
              <span className="skeleton skeleton-line" aria-hidden="true" />
              <span className="skeleton skeleton-line" style={{ width: "65%" }} aria-hidden="true" />
            </article>
          ))}
        </div>
      ) : !articles.length ? (
        <div className="amz-card workspace-empty"><Newspaper size={22} className="mx-auto mb-1" />No articles have been loaded.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {articles.map((a) => (
            <article key={a.id} className="amz-card tile-card p-4 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[var(--muted)]">
                  <span className="font-semibold text-[#21563b] uppercase tracking-wide">{a.source}</span>
                  <span>{formatAdminDate(a.published_at || a.created_at)}</span>
                </div>
                <h2 className="text-sm font-bold leading-snug">{a.headline_en}</h2>
                <p className="text-xs text-[var(--muted)] line-clamp-3 leading-relaxed">{a.summary_en}</p>
              </div>

              <div className="flex items-center justify-between pt-2.5 border-t border-[var(--line)] text-[11px]">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="badge badge-neutral uppercase">{a.category}</span>
                  {a.related_crop && (
                    <span className="badge badge-good"><Sprout size={11} /> {a.related_crop}</span>
                  )}
                </div>
                {safeSourceUrl(a.source_url) && (
                  <a href={safeSourceUrl(a.source_url) ?? undefined} target="_blank" rel="noreferrer" className="panel-link">
                    Source <ExternalLink size={12} />
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {scraping ? <p className="source-note"><AlertTriangle size={14} /> The scraper is running. This can take up to a minute; the list refreshes automatically when it finishes.</p> : null}
    </div>
  );
}
