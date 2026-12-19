"use client";

import React, { useState, useEffect } from "react";
import {
  Database,
  Search,
  Plus,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  X,
  CheckCircle2,
} from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";

const tabs = [
  { id: "prices", label: "Prices" },
  { id: "commodities", label: "Commodities" },
  { id: "markets", label: "Markets" },
  { id: "documents", label: "Source documents" },
] as const;

type TabId = (typeof tabs)[number]["id"];

export default function DatabaseExplorer() {
  const [activeTab, setActiveTab] = useState<TabId>("prices");
  const [searchQuery, setSearchQuery] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedMarketFilter, setSelectedMarketFilter] = useState("all");
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState("all");

  // Pagination & Live Data State
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecordsCount, setTotalRecordsCount] = useState<number | null>(null);
  const [pricesList, setPricesList] = useState<any[]>([]);
  const [commoditiesList, setCommoditiesList] = useState<any[]>([]);
  const [marketsList, setMarketsList] = useState<any[]>([]);
  const [documentsList, setDocumentsList] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [qualitySummary, setQualitySummary] = useState<{ review: number; flags: Record<string, number> }>({ review: 0, flags: {} });
  const [catalogCounts, setCatalogCounts] = useState({ commodities: 0, markets: 0 });

  // Inspector & Modal State
  const [selectedRecord, setSelectedRecord] = useState<any | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Form State for Manual Insert
  const [newCommodity, setNewCommodity] = useState("");
  const [newCategory, setNewCategory] = useState("Vegetables");
  const [newMarket, setNewMarket] = useState("");
  const [newPriceAvg, setNewPriceAvg] = useState("");
  const [newPriceLow, setNewPriceLow] = useState("");
  const [newPriceHigh, setNewPriceHigh] = useState("");

  const fetchDatabaseData = async (signal?: AbortSignal) => {
    setIsLoading(true);
    setError(null);
    try {
      if (activeTab === "prices") {
        const url = `/api/db?action=prices&page=${page}&limit=50&search=${encodeURIComponent(submittedSearch)}&market=${encodeURIComponent(selectedMarketFilter)}&category=${encodeURIComponent(selectedCategoryFilter)}`;
        const res = await fetch(url, { signal });
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.error || "Records could not be loaded.");
        setPricesList(json.records);
        setTotalPages(json.totalPages);
        setTotalRecordsCount(json.total);
        setQualitySummary(json.qualitySummary ?? { review: 0, flags: {} });
        setCatalogCounts(json.catalogCounts ?? { commodities: 0, markets: 0 });
      } else if (activeTab === "commodities") {
        const res = await fetch("/api/db?action=commodities", { signal });
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.error || "Records could not be loaded.");
        setCommoditiesList(json.data);
      } else if (activeTab === "markets") {
        const res = await fetch("/api/db?action=markets", { signal });
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.error || "Records could not be loaded.");
        setMarketsList(json.data);
      } else if (activeTab === "documents") {
        const res = await fetch("/api/db?action=documents", { signal });
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.error || "Records could not be loaded.");
        setDocumentsList(json.data);
      }
    } catch (err) {
      if (!signal?.aborted) setError(err instanceof Error ? err.message : "Records could not be loaded.");
    } finally {
      if (!signal?.aborted) setIsLoading(false);
    }
  };

  useEffect(() => {
    const search = new URLSearchParams(window.location.search).get("search")?.trim() ?? "";
    setSearchQuery(search);
    setSubmittedSearch(search);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    void fetchDatabaseData(controller.signal);
    return () => controller.abort();
    // Requests are tied to submitted filters and cancelled when the selection changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, activeTab, page, submittedSearch, selectedMarketFilter, selectedCategoryFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const search = searchQuery.trim();
    if (page === 1 && search === submittedSearch) {
      void fetchDatabaseData();
      return;
    }
    setPage(1);
    setSubmittedSearch(search);
  };

  const handleAddRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/db", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "insert",
          commodity: newCommodity,
          category: newCategory,
          market: newMarket,
          priceLow: parseFloat(newPriceLow),
          priceHigh: parseFloat(newPriceHigh),
          priceAvg: parseFloat(newPriceAvg),
          unit: "Rs/kg",
          priceType: "wholesale",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Record could not be added.");
      setIsAddModalOpen(false);
      fetchDatabaseData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Record could not be added.");
    }
  };

  const exportCSV = () => {
    const headers = "ID,Date,Commodity,Category,Market,PriceLow,PriceHigh,PriceAvg,Unit,Source\n";
    const cell = (value: unknown) => {
      const text = String(value ?? "");
      const safe = typeof value === "string" && /^\s*[=+@-]/.test(text) ? "'" + text : text;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const rows = pricesList
      .map((p) => [p.id, p.date, p.commodity_name, p.category, p.market_name, p.price_low, p.price_high, p.price_avg, p.unit, p.source_id].map(cell).join(","))
      .join("\n");
    const blob = new Blob([headers + rows], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `LankaPrice_Database_Export_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    setTimeout(() => window.URL.revokeObjectURL(url), 1000);
  };

  const tabCount = (id: TabId) => {
    if (id === "prices") return totalRecordsCount?.toLocaleString();
    if (id === "commodities") return (catalogCounts.commodities || commoditiesList.length || 0).toLocaleString();
    if (id === "markets") return (catalogCounts.markets || marketsList.length || 0).toLocaleString();
    if (id === "documents") return documentsList.length ? documentsList.length.toLocaleString() : undefined;
    return undefined;
  };

  return (
    <div className="space-y-4">
      <PageHeader icon={Database} title="Price records and catalog" subtitle="Browse recorded prices, commodity and market catalogs, and source documents.">
        <button onClick={exportCSV} className="btn-secondary"><FileSpreadsheet size={15} /> Export CSV</button>
        <button onClick={() => setIsAddModalOpen(true)} className="btn-cta"><Plus size={15} /> Add record</button>
      </PageHeader>

      {error ? <p className="workspace-notice" role="alert">{error}</p> : null}

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3" aria-label="Records overview">
        <article className="metric-card amz-card metric-card-hover" style={{ minHeight: 0 }}>
          <p className="metric-label">Price records</p>
          <p className="metric-value">{totalRecordsCount == null ? "—" : totalRecordsCount.toLocaleString()}</p>
          <p className="metric-note">All archive rows, including records needing review</p>
        </article>
        <article className="metric-card amz-card metric-card-hover" style={{ minHeight: 0 }}>
          <p className="metric-label">Needs review</p>
          <p className={`metric-value ${qualitySummary.review > 0 ? "text-[#946222]" : "text-[#246342]"}`}>{isLoading ? "…" : qualitySummary.review}</p>
          <p className="metric-note">On the current page · blanks are labelled below</p>
        </article>
        <article className="metric-card amz-card metric-card-hover" style={{ minHeight: 0 }}>
          <p className="metric-label">Commodity catalog</p>
          <p className="metric-value">{catalogCounts.commodities ? catalogCounts.commodities.toLocaleString() : "—"}</p>
          <p className="metric-note">Named commodities available for filtering</p>
        </article>
        <article className="metric-card amz-card metric-card-hover" style={{ minHeight: 0 }}>
          <p className="metric-label">Market catalog</p>
          <p className="metric-value">{catalogCounts.markets ? catalogCounts.markets.toLocaleString() : "—"}</p>
          <p className="metric-note">Market centres available for filtering</p>
        </article>
      </section>

      <div className="amz-card overflow-hidden !border-0">
        <div className="tab-nav" role="tablist" aria-label="Record catalogs">
          {tabs.map((tab) => {
            const count = tabCount(tab.id);
            return (
              <button key={tab.id} role="tab" aria-selected={activeTab === tab.id} onClick={() => { setActiveTab(tab.id); setPage(1); }}>
                {tab.label}{count ? <span className="text-[var(--muted)] font-normal"> · {count}</span> : null}
              </button>
            );
          })}
        </div>

        {/* Filter Toolbar */}
        <form onSubmit={handleSearchSubmit} className="dashboard-panel flex flex-col md:flex-row items-center justify-between gap-3 border-b border-[var(--line)] bg-[#f8faf4]">
          <div className="flex items-center gap-2 w-full md:w-auto flex-1 flex-wrap">
            <div className="relative flex-1 max-w-md min-w-[180px]">
              <Search size={15} className="absolute left-2.5 top-[10px] text-[var(--muted)]" />
              <input
                type="text"
                placeholder="Search by commodity name, market, PDF source..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="amz-input !pl-8 w-full"
              />
            </div>

            {activeTab === "prices" && (
              <>
                <select
                  value={selectedMarketFilter}
                  onChange={(e) => { setSelectedMarketFilter(e.target.value); setPage(1); }}
                  className="amz-select"
                  aria-label="Filter by market"
                >
                  <option value="all">All markets</option>
                  <option value="Dambulla">Dambulla</option>
                  <option value="Pettah">Pettah</option>
                  <option value="Narahenpita">Narahenpita</option>
                  <option value="Meegoda">Meegoda</option>
                  <option value="Keppetipola">Keppetipola</option>
                  <option value="Peliyagoda">Peliyagoda</option>
                </select>
                <select
                  value={selectedCategoryFilter}
                  onChange={(e) => { setSelectedCategoryFilter(e.target.value); setPage(1); }}
                  className="amz-select"
                  aria-label="Filter by category"
                >
                  <option value="all">All categories</option>
                  <option value="Vegetables">Vegetables</option>
                  <option value="Rice & Grains">Rice &amp; Grains</option>
                  <option value="Spices & Essential">Spices &amp; Essential</option>
                  <option value="Fish & Dried Fish">Fish &amp; Dried Fish</option>
                  <option value="Fruits">Fruits</option>
                </select>
              </>
            )}

            <button type="submit" className="btn-primary">Search</button>
          </div>

          {activeTab === "prices" && (
            <div className="flex items-center gap-3 text-xs">
              <span className="text-[var(--muted)] whitespace-nowrap">
                Page <strong>{page}</strong> of <strong>{totalPages.toLocaleString()}</strong>
              </span>
              <div className="flex items-center gap-1">
                <button type="button" disabled={page <= 1 || isLoading} onClick={() => setPage((p) => Math.max(p - 1, 1))} className="btn-secondary !min-h-0 !py-1.5 !px-2" aria-label="Previous page">
                  <ChevronLeft size={14} />
                </button>
                <button type="button" disabled={page >= totalPages || isLoading} onClick={() => setPage((p) => Math.min(p + 1, totalPages))} className="btn-secondary !min-h-0 !py-1.5 !px-2" aria-label="Next page">
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </form>

        {/* Data Table Content */}
        {isLoading && !pricesList.length && activeTab === "prices" ? (
          <div className="table-skeleton p-4">{[0, 1, 2, 3, 4, 5].map((index) => <span key={index} className="skeleton skeleton-line" aria-hidden="true" />)}</div>
        ) : isLoading ? (
          <div className="p-10 text-center text-xs text-[var(--muted)] flex items-center justify-center gap-2">
            <RefreshCw size={14} className="animate-spin" /> Loading records…
          </div>
        ) : activeTab === "prices" ? (
          <div className="overflow-x-auto">
            <table className="amz-table">
              <thead>
                <tr>
                  <th>ID</th><th>Date</th><th>Commodity</th><th>Category</th><th>Market centre</th><th>Source</th><th>Type</th>
                  <th className="text-right">Low</th><th className="text-right">High</th><th className="text-right">Avg (Rs/kg)</th><th>Source file</th><th>Quality</th><th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {pricesList.map((row) => (
                  <tr key={row.id}>
                    <td className="font-mono text-[var(--muted)]">{row.id}</td>
                    <td className="font-mono whitespace-nowrap">{row.date}</td>
                    <td className="font-semibold">{row.commodity_name}</td>
                    <td className="text-[var(--muted)]">{row.category}</td>
                    <td className="font-medium">{row.market_name}</td>
                    <td><span className="badge badge-neutral">{row.source_id}</span></td>
                    <td><span className="badge badge-info uppercase">{row.price_type}</span></td>
                    <td className="text-right text-[var(--muted)]">{row.price_low !== null ? row.price_low : <span className="missing-value">Not recorded</span>}</td>
                    <td className="text-right text-[var(--muted)]">{row.price_high !== null ? row.price_high : <span className="missing-value">Not recorded</span>}</td>
                    <td className="amz-price text-right">{row.price_avg == null || !Number.isFinite(Number(row.price_avg)) ? <span className="missing-value">Not recorded</span> : Number(row.price_avg).toFixed(2)}</td>
                    <td className="source-file-cell" title={row.source_pdf || "No source file recorded"}>{row.source_pdf || <span className="missing-value">Not linked</span>}</td>
                    <td>{row.quality_status === "READY" ? <span className="badge badge-good">Ready</span> : <span className="badge badge-warn" title={row.quality_flags?.join(", ")}>Review · {row.quality_flags?.length ?? 0}</span>}</td>
                    <td className="text-right">
                      <button onClick={() => setSelectedRecord(row)} className="amz-link font-semibold">Inspect</button>
                    </td>
                  </tr>
                ))}
                {!pricesList.length ? <tr><td colSpan={13} className="workspace-empty">No records match these filters. Try clearing a filter or searching another source.</td></tr> : null}
              </tbody>
            </table>
          </div>
        ) : activeTab === "commodities" ? (
          <div className="overflow-x-auto">
            <table className="amz-table">
              <thead><tr><th>ID</th><th>Commodity name</th><th>Category</th><th>Default unit</th><th>Catalog status</th></tr></thead>
              <tbody>
                {commoditiesList.map((c) => (
                  <tr key={c.id}>
                    <td className="font-mono text-[var(--muted)]">{c.id}</td>
                    <td className="font-semibold">{c.name}</td>
                    <td>{c.category}</td>
                    <td className="text-[var(--muted)]">{c.unit || "Rs/kg"}</td>
                    <td><span className="badge badge-good"><CheckCircle2 size={11} /> Available for filtering</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : activeTab === "markets" ? (
          <div className="overflow-x-auto">
            <table className="amz-table">
              <thead><tr><th>ID</th><th>Market name</th><th>District</th><th>Province</th><th>Catalog status</th></tr></thead>
              <tbody>
                {marketsList.map((m) => (
                  <tr key={m.id}>
                    <td className="font-mono text-[var(--muted)]">{m.id}</td>
                    <td className="font-semibold">{m.name}</td>
                    <td>{m.district || "—"}</td>
                    <td>{m.province || "—"}</td>
                    <td><span className="badge badge-good"><CheckCircle2 size={11} /> Available for filtering</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="amz-table">
              <thead><tr><th>Document ID</th><th>Source</th><th>Document date</th><th>Source URL</th><th>Download status</th><th>Parse status</th></tr></thead>
              <tbody>
                {documentsList.map((d) => (
                  <tr key={d.document_id}>
                    <td className="font-mono text-[var(--muted)]">{d.document_id}</td>
                    <td className="font-semibold">{d.source_id}</td>
                    <td className="font-mono">{d.document_date}</td>
                    <td className="font-mono text-[var(--muted)] truncate max-w-[250px]">{d.source_url}</td>
                    <td><span className={`badge ${d.download_status === "downloaded" || d.fetch_status === "downloaded" ? "badge-good" : "badge-neutral"}`}>{d.download_status || d.fetch_status || "Not recorded"}</span></td>
                    <td><span className={`badge ${d.parse_status === "parsed" ? "badge-good" : "badge-info"}`}>{d.parse_status || "Not recorded"}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Record Inspector Modal */}
      {selectedRecord && (
        <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setSelectedRecord(null); }}>
          <div className="modal-card max-w-lg" role="dialog" aria-modal="true" aria-labelledby="inspect-title">
            <div className="modal-header">
              <div>
                <h3 id="inspect-title">{selectedRecord.commodity_name} · {selectedRecord.date}</h3>
                <p>Price record #{selectedRecord.id}</p>
              </div>
              <button onClick={() => setSelectedRecord(null)} className="modal-close" aria-label="Close"><X size={15} /></button>
            </div>
            <div className="modal-body">
              <dl className="detail-grid">
                <div><dt>Data quality</dt><dd>{selectedRecord.quality_status === "READY" ? <span className="badge badge-good">Ready</span> : <span className="badge badge-warn">Needs review</span>}</dd></div>
                <div><dt>Review notes</dt><dd>{selectedRecord.quality_flags?.length ? selectedRecord.quality_flags.join(" · ") : "No issues detected"}</dd></div>
                <div><dt>Average price</dt><dd className="amz-price">{selectedRecord.price_avg == null ? "Not recorded" : `Rs ${selectedRecord.price_avg} ${selectedRecord.unit || ""}`}</dd></div>
                <div><dt>Range</dt><dd>{selectedRecord.price_low ?? "Not recorded"} – {selectedRecord.price_high ?? "Not recorded"}</dd></div>
                <div><dt>Commodity</dt><dd>{selectedRecord.commodity_name}</dd></div>
                <div><dt>Category</dt><dd>{selectedRecord.category}</dd></div>
                <div><dt>Market centre</dt><dd>{selectedRecord.market_name}</dd></div>
                <div><dt>District</dt><dd>{selectedRecord.district || "—"}</dd></div>
                <div><dt>Source</dt><dd>{selectedRecord.source_id}</dd></div>
                <div><dt>Price type</dt><dd className="capitalize">{selectedRecord.price_type}</dd></div>
                <div className="detail-wide"><dt>Source file</dt><dd className="font-mono text-xs">{selectedRecord.source_pdf || "Not linked"}</dd></div>
              </dl>
            </div>
            <div className="modal-footer">
              <button onClick={() => setSelectedRecord(null)} className="btn-secondary">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Add New Record Modal */}
      {isAddModalOpen && (
        <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setIsAddModalOpen(false); }}>
          <form onSubmit={handleAddRecord} className="modal-card max-w-md" role="dialog" aria-modal="true" aria-labelledby="add-record-title">
            <div className="modal-header">
              <div>
                <h3 id="add-record-title">Add a price record</h3>
                <p>Saved directly to the price archive</p>
              </div>
              <button type="button" onClick={() => setIsAddModalOpen(false)} className="modal-close" aria-label="Close"><X size={15} /></button>
            </div>
            <div className="modal-body">
              <div className="field">
                <label className="field-label" htmlFor="new-commodity">Commodity name</label>
                <input id="new-commodity" type="text" value={newCommodity} onChange={(e) => setNewCommodity(e.target.value)} className="amz-input" required />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="field">
                  <label className="field-label" htmlFor="new-category">Category</label>
                  <select id="new-category" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} className="amz-select">
                    <option value="Vegetables">Vegetables</option>
                    <option value="Rice & Grains">Rice &amp; Grains</option>
                    <option value="Spices & Essential">Spices &amp; Essential</option>
                    <option value="Fish & Dried Fish">Fish &amp; Dried Fish</option>
                    <option value="Fruits">Fruits</option>
                  </select>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="new-market">Market</label>
                  <input id="new-market" type="text" value={newMarket} onChange={(e) => setNewMarket(e.target.value)} className="amz-input" required />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="field">
                  <label className="field-label" htmlFor="new-low">Low (Rs)</label>
                  <input id="new-low" type="number" value={newPriceLow} onChange={(e) => setNewPriceLow(e.target.value)} className="amz-input" required />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="new-high">High (Rs)</label>
                  <input id="new-high" type="number" value={newPriceHigh} onChange={(e) => setNewPriceHigh(e.target.value)} className="amz-input" required />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="new-avg">Avg (Rs)</label>
                  <input id="new-avg" type="number" value={newPriceAvg} onChange={(e) => setNewPriceAvg(e.target.value)} className="amz-input" required />
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" onClick={() => setIsAddModalOpen(false)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary"><CheckCircle2 size={15} /> Save price record</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
