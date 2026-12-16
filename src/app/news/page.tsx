"use client";

import React, { useState, useEffect, useCallback } from "react";
import { formatAdminDate, safeSourceUrl } from "@/lib/adminFormat";
import { Newspaper, RefreshCw, ExternalLink, RotateCw, Sprout } from "lucide-react";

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
      <div className="amz-card p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
        <div>
          <h1 className="text-base font-bold text-amazon-primary flex items-center gap-2">
            <Newspaper className="w-5 h-5 text-amazon-orange" />
            Agricultural news
          </h1>
          <p className="text-xs text-amazon-secondary">
            Review the articles available in the mobile app’s News feed and follow links to their publishers.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadArticles}
            disabled={loading}
            className="px-3 py-1.5 text-xs bg-white border border-amazon-border rounded-amz hover:bg-gray-50 flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            onClick={triggerScrape}
            disabled={scraping}
            className="btn-cta text-xs py-1.5 px-3 flex items-center gap-1.5 disabled:opacity-50"
          >
            <RotateCw className={`w-3.5 h-3.5 ${scraping ? "animate-spin" : ""}`} />
            {scraping ? "Scraping Feeds..." : "Scrape Latest Agri News"}
          </button>
        </div>
      </div>

      {error ? <p className="workspace-notice" role="alert">The news feed could not be loaded. Refresh to retry.</p> : null}
      {statusMsg && (
        <div role="status" className="source-note">
          {statusMsg}
        </div>
      )}

      {!loading && !error && !articles.length ? <div className="amz-card workspace-empty">No articles have been loaded.</div> : null}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {articles.map((a) => (
          <div key={a.id} className="amz-card p-4 flex flex-col justify-between gap-2">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-amazon-secondary">
                <span className="font-semibold text-amazon-navy">{a.source}</span>
                <span className="font-mono">
                  {formatAdminDate(a.published_at || a.created_at)}
                </span>
              </div>
              <h2 className="text-sm font-bold text-amazon-primary leading-snug">
                {a.headline_en}
              </h2>
              <p className="text-xs text-gray-600 line-clamp-3">{a.summary_en}</p>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-[11px]">
              <div className="flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-700 font-mono uppercase">
                  {a.category}
                </span>
                {a.related_crop && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-medium">
                    <Sprout className="w-3 h-3" />
                    {a.related_crop}
                  </span>
                )}
              </div>
              {safeSourceUrl(a.source_url) && (
                <a
                  href={safeSourceUrl(a.source_url) ?? undefined}
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-700 hover:underline inline-flex items-center gap-1 font-medium"
                >
                  Source <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
