"use client";

import React, { useState, useEffect } from "react";
import {
  Database,
  Search,
  Filter,
  Plus,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  X,
  CheckCircle2,
} from "lucide-react";

export default function DatabaseExplorer() {
  const [activeTab, setActiveTab] = useState<"prices" | "commodities" | "markets" | "documents">("prices");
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
        if (json.success) {
          setPricesList(json.records);
          setTotalPages(json.totalPages);
          setTotalRecordsCount(json.total);
        }
      } else if (activeTab === "commodities") {
        const res = await fetch("/api/db?action=commodities", { signal });
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.error || "Records could not be loaded.");
        if (json.success) setCommoditiesList(json.data);
      } else if (activeTab === "markets") {
        const res = await fetch("/api/db?action=markets", { signal });
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.error || "Records could not be loaded.");
        if (json.success) setMarketsList(json.data);
      } else if (activeTab === "documents") {
        const res = await fetch("/api/db?action=documents", { signal });
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.error || "Records could not be loaded.");
        if (json.success) setDocumentsList(json.data);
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
      if (json.success) {
        setIsAddModalOpen(false);
        fetchDatabaseData();
      }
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

  return (
    <div className="space-y-4">
      {error ? <p className="workspace-notice" role="alert">{error}</p> : null}
      {/* Top Header & Action Controls */}
      <div className="amz-card p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
        <div>
          <h1 className="text-base font-bold text-amazon-primary flex items-center gap-2">
            <Database className="w-5 h-5 text-amazon-navy" />
            Price records and catalog
          </h1>
          <p className="text-xs text-amazon-secondary">
            Browse recorded prices, commodity and market catalogs, and source documents.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={exportCSV} className="btn-secondary text-xs flex items-center gap-1.5">
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Export CSV</span>
          </button>

          <button onClick={() => setIsAddModalOpen(true)} className="btn-cta text-xs flex items-center gap-1.5">
            <Plus className="w-4 h-4" />
            <span>Insert Real DB Record</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs Bar */}
      <div className="flex items-center space-x-1 border-b border-amazon-border bg-white px-3 pt-2 rounded-t-amz">
        {[
          { id: "prices", label: `Prices (${(totalRecordsCount?.toLocaleString() ?? "—")})` },
          { id: "commodities", label: "Commodities (433)" },
          { id: "markets", label: "Markets (18)" },
          { id: "documents", label: "Source Documents" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => {
              setActiveTab(tab.id as any);
              setPage(1);
            }}
            className={`px-4 py-2 text-xs font-medium border-b-2 transition-colors ${
              activeTab === tab.id
                ? "border-amazon-orange text-amazon-orange font-bold bg-[#F7FAFA]"
                : "border-transparent text-amazon-secondary hover:text-amazon-primary"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Filter Toolbar */}
      <form onSubmit={handleSearchSubmit} className="amz-card p-3 flex flex-col md:flex-row items-center justify-between gap-3 bg-[#F9FAFA]">
        <div className="flex items-center gap-2 w-full md:w-auto flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-amazon-muted absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Search by commodity name, market, PDF source..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="amz-input pl-8 w-full text-xs"
            />
          </div>

          {activeTab === "prices" && (
            <>
              <select
                value={selectedMarketFilter}
                onChange={(e) => {
                  setSelectedMarketFilter(e.target.value);
                  setPage(1);
                }}
                className="amz-select text-xs"
              >
                <option value="all">All Markets</option>
                <option value="Dambulla">Dambulla</option>
                <option value="Pettah">Pettah</option>
                <option value="Narahenpita">Narahenpita</option>
                <option value="Meegoda">Meegoda</option>
                <option value="Keppetipola">Keppetipola</option>
                <option value="Peliyagoda">Peliyagoda</option>
              </select>

              <select
                value={selectedCategoryFilter}
                onChange={(e) => {
                  setSelectedCategoryFilter(e.target.value);
                  setPage(1);
                }}
                className="amz-select text-xs"
              >
                <option value="all">All Categories</option>
                <option value="Vegetables">Vegetables</option>
                <option value="Rice & Grains">Rice & Grains</option>
                <option value="Spices & Essential">Spices & Essential</option>
                <option value="Fish & Dried Fish">Fish & Dried Fish</option>
                <option value="Fruits">Fruits</option>
              </select>
            </>
          )}

          <button type="submit" className="btn-primary text-xs">Search</button>
        </div>

        {activeTab === "prices" && (
          <div className="flex items-center gap-3 text-xs">
            <span className="text-amazon-secondary">
              Page <strong>{page}</strong> of <strong>{totalPages.toLocaleString()}</strong> ({(totalRecordsCount?.toLocaleString() ?? "—")} items)
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={page <= 1 || isLoading}
                onClick={() => setPage((p) => Math.max(p - 1, 1))}
                className="btn-secondary text-xs px-2 py-1 disabled:opacity-50"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={page >= totalPages || isLoading}
                onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                className="btn-secondary text-xs px-2 py-1 disabled:opacity-50"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </form>

      {/* Data Table Content */}
      <div className="amz-card overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-xs text-amazon-secondary flex items-center justify-center gap-2">
            <RefreshCw className="w-4 h-4 animate-spin text-amazon-orange" />
            <span>Loading records…</span>
          </div>
        ) : activeTab === "prices" ? (
          <div className="overflow-x-auto">
            <table className="amz-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Date</th>
                  <th>Commodity</th>
                  <th>Category</th>
                  <th>Market Centre</th>
                  <th>District</th>
                  <th>Source</th>
                  <th>Type</th>
                  <th>Price Low</th>
                  <th>Price High</th>
                  <th>Avg Price (Rs/kg)</th>
                  <th>Source File</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {pricesList.map((row) => (
                  <tr key={row.id}>
                    <td className="font-mono text-xs text-amazon-secondary">{row.id}</td>
                    <td className="font-mono text-xs font-semibold whitespace-nowrap">{row.date}</td>
                    <td className="font-bold text-amazon-primary">{row.commodity_name}</td>
                    <td className="text-amazon-secondary">{row.category}</td>
                    <td className="font-medium text-amazon-blue">{row.market_name}</td>
                    <td className="text-amazon-secondary">{row.district || "N/A"}</td>
                    <td>
                      <span className="bg-gray-100 text-amazon-primary text-[10px] font-bold px-1.5 py-0.5 rounded border border-gray-300">
                        {row.source_id}
                      </span>
                    </td>
                    <td>
                      <span className="bg-blue-50 text-amazon-blue text-[10px] font-bold px-1.5 py-0.5 rounded border border-blue-200 uppercase">
                        {row.price_type}
                      </span>
                    </td>
                    <td className="text-amazon-secondary">{row.price_low !== null ? `Rs. ${row.price_low}` : "-"}</td>
                    <td className="text-amazon-secondary">{row.price_high !== null ? `Rs. ${row.price_high}` : "-"}</td>
                    <td className="amz-price font-bold">Rs. {row.price_avg.toFixed(2)}</td>
                    <td className="text-xs text-amazon-blue font-mono truncate max-w-[150px]">{row.source_pdf || "N/A"}</td>
                    <td className="text-right">
                      <button
                        onClick={() => setSelectedRecord(row)}
                        className="amz-link text-xs font-medium px-2 py-0.5"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : activeTab === "commodities" ? (
          <div className="overflow-x-auto">
            <table className="amz-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Commodity Name</th>
                  <th>Category</th>
                  <th>Default Unit</th>
                  <th>Total Price Records</th>
                </tr>
              </thead>
              <tbody>
                {commoditiesList.map((c) => (
                  <tr key={c.id}>
                    <td className="font-mono text-xs">{c.id}</td>
                    <td className="font-bold text-amazon-primary">{c.name}</td>
                    <td>{c.category}</td>
                    <td>{c.unit || "Rs/kg"}</td>
                    <td className="text-amazon-blue font-bold">{c.total_prices?.toLocaleString()} records</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : activeTab === "markets" ? (
          <div className="overflow-x-auto">
            <table className="amz-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Market Name</th>
                  <th>District</th>
                  <th>Province</th>
                  <th>Total Recorded Observations</th>
                </tr>
              </thead>
              <tbody>
                {marketsList.map((m) => (
                  <tr key={m.id}>
                    <td className="font-mono text-xs">{m.id}</td>
                    <td className="font-bold text-amazon-primary">{m.name}</td>
                    <td>{m.district || "N/A"}</td>
                    <td>{m.province || "N/A"}</td>
                    <td className="text-amazon-blue font-bold">{m.total_prices?.toLocaleString()} records</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="amz-table">
              <thead>
                <tr>
                  <th>Document ID</th>
                  <th>Source</th>
                  <th>Document Date</th>
                  <th>Source URL</th>
                  <th>Download Status</th>
                  <th>Parse Status</th>
                </tr>
              </thead>
              <tbody>
                {documentsList.map((d) => (
                  <tr key={d.document_id}>
                    <td className="font-mono text-xs">{d.document_id}</td>
                    <td className="font-bold text-amazon-primary">{d.source_id}</td>
                    <td className="font-mono text-xs">{d.document_date}</td>
                    <td className="text-xs text-amazon-blue truncate max-w-[250px]">{d.source_url}</td>
                    <td>
                      <span className="bg-emerald-50 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded border border-emerald-300">
                        {d.download_status}
                      </span>
                    </td>
                    <td>
                      <span className="bg-blue-50 text-amazon-blue text-[10px] font-bold px-2 py-0.5 rounded border border-blue-200">
                        {d.parse_status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Record Inspector Modal */}
      {selectedRecord && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-amz border border-amazon-border max-w-lg w-full p-4 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-amazon-border pb-2">
              <h3 className="text-sm font-bold text-amazon-primary">
                Price record details (ID: {selectedRecord.id})
              </h3>
              <button onClick={() => setSelectedRecord(null)} className="text-amazon-secondary hover:text-amazon-primary">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-amazon-navy text-green-400 font-mono text-xs p-3 rounded-amz overflow-x-auto max-h-[300px]">
              <pre>{JSON.stringify(selectedRecord, null, 2)}</pre>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-amazon-border">
              <button onClick={() => setSelectedRecord(null)} className="btn-secondary text-xs">
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add New Record Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <form onSubmit={handleAddRecord} className="bg-white rounded-amz border border-amazon-border max-w-md w-full p-4 space-y-3 shadow-xl">
            <div className="flex items-center justify-between border-b border-amazon-border pb-2">
              <h3 className="text-sm font-bold text-amazon-primary">
                Insert Real Record into data/processed/lanka_price.db
              </h3>
              <button type="button" onClick={() => setIsAddModalOpen(false)} className="text-amazon-secondary hover:text-amazon-primary">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div>
                <label className="text-xs font-semibold text-amazon-secondary block mb-1">Commodity Name</label>
                <input
                  type="text"
                  value={newCommodity}
                  onChange={(e) => setNewCommodity(e.target.value)}
                  className="amz-input w-full"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-amazon-secondary block mb-1">Category</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="amz-select w-full"
                >
                  <option value="Vegetables">Vegetables</option>
                  <option value="Rice & Grains">Rice & Grains</option>
                  <option value="Spices & Essential">Spices & Essential</option>
                  <option value="Fish & Dried Fish">Fish & Dried Fish</option>
                  <option value="Fruits">Fruits</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-amazon-secondary block mb-1">Market</label>
                <input
                  type="text"
                  value={newMarket}
                  onChange={(e) => setNewMarket(e.target.value)}
                  className="amz-input w-full"
                  required
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-xs font-semibold text-amazon-secondary block mb-1">Low (Rs)</label>
                  <input
                    type="number"
                    value={newPriceLow}
                    onChange={(e) => setNewPriceLow(e.target.value)}
                    className="amz-input w-full"
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-amazon-secondary block mb-1">High (Rs)</label>
                  <input
                    type="number"
                    value={newPriceHigh}
                    onChange={(e) => setNewPriceHigh(e.target.value)}
                    className="amz-input w-full"
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-amazon-secondary block mb-1">Avg (Rs)</label>
                  <input
                    type="number"
                    value={newPriceAvg}
                    onChange={(e) => setNewPriceAvg(e.target.value)}
                    className="amz-input w-full"
                    required
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-amazon-border">
              <button type="button" onClick={() => setIsAddModalOpen(false)} className="btn-secondary text-xs">
                Cancel
              </button>
              <button type="submit" className="btn-cta text-xs">
                Save price record
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
