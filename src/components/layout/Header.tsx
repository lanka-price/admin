"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Search, Database, ShieldAlert, Cpu, Server, FileText, Activity } from "lucide-react";

export default function Header() {
  const [searchCategory, setSearchCategory] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  return (
    <header className="bg-amazon-navy text-white text-xs select-none">
      {/* Top Main Navigation Bar */}
      <div className="max-w-[1600px] mx-auto px-4 py-2.5 flex items-center justify-between gap-4">
        {/* Brand Logo Section */}
        <Link href="/" className="flex items-center gap-2 group shrink-0">
          <div className="flex flex-col">
            <span className="text-xl font-bold tracking-tight text-white flex items-center gap-1">
              Lanka<span className="text-amazon-orange">Price</span>
              <span className="text-[10px] font-normal uppercase bg-[#37475A] text-amazon-orange px-1.5 py-0.5 rounded border border-[#485769] ml-1">
                Admin Console
              </span>
            </span>
            <div className="h-0.5 bg-gradient-to-r from-amazon-orange to-transparent w-full rounded-full group-hover:from-white transition-colors" />
          </div>
        </Link>

        {/* Global Admin Search Bar */}
        <div className="flex-1 max-w-3xl flex items-center">
          <div className="relative flex w-full rounded-[4px] overflow-hidden focus-within:ring-2 focus-within:ring-amazon-orange">
            <select
              value={searchCategory}
              onChange={(e) => setSearchCategory(e.target.value)}
              className="bg-[#F3F3F3] hover:bg-[#E6E6E6] text-amazon-primary text-xs px-3 py-2 border-r border-[#D5D9D9] outline-none cursor-pointer font-medium"
            >
              <option value="all">All DB Tables</option>
              <option value="prices">Prices Table</option>
              <option value="commodities">Commodities</option>
              <option value="markets">Markets</option>
              <option value="documents">Source PDFs</option>
              <option value="predictions">ML Predictions</option>
            </select>
            <input
              type="text"
              placeholder="Search price records, market code, commodity alias, PDF hash..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-3 py-2 text-sm text-amazon-primary bg-white outline-none placeholder:text-amazon-muted"
            />
            <button className="bg-amazon-orange hover:bg-[#F3A847] text-amazon-navy px-4 py-2 flex items-center justify-center transition-colors">
              <Search className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>
        </div>

        {/* System Health Indicators */}
        <div className="flex items-center gap-5 text-xs shrink-0">
          <div className="flex items-center gap-2 bg-[#232F3E] border border-[#37475A] px-2.5 py-1 rounded">
            <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <div className="flex flex-col text-[11px]">
              <span className="text-gray-400 uppercase text-[9px] font-semibold leading-tight">Database</span>
              <span className="font-semibold text-emerald-400">PostgreSQL (Prod)</span>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-[#232F3E] border border-[#37475A] px-2.5 py-1 rounded">
            <Activity className="w-3.5 h-3.5 text-amazon-orange" />
            <div className="flex flex-col text-[11px]">
              <span className="text-gray-400 uppercase text-[9px] font-semibold leading-tight">Scraper Latency</span>
              <span className="font-semibold text-white">42ms · 99.8%</span>
            </div>
          </div>

          <div className="flex items-center gap-2 border-l border-[#37475A] pl-4">
            <div className="w-7 h-7 rounded bg-amazon-orange text-amazon-navy font-bold flex items-center justify-center text-xs shadow-inner">
              AP
            </div>
            <div className="flex flex-col text-left">
              <span className="font-semibold text-white leading-none">Admin User</span>
              <span className="text-[10px] text-gray-400 leading-tight">System Overseer</span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
