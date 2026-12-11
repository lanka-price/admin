"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Database, Zap, FileText, Settings, Play, ShieldCheck, Newspaper, TrendingUp } from "lucide-react";

export default function SubNav() {
  const pathname = usePathname();

  const navItems = [
    { label: "Data Quality & Overview", href: "/", icon: ShieldCheck },
    { label: "Charts & Corrections", href: "/charts", icon: TrendingUp },
    { label: "Scraper Control & Logs", href: "/scraper", icon: Zap },
    { label: "Agri News Feed", href: "/news", icon: Newspaper },
    { label: "Database Explorer", href: "/database", icon: Database },
    { label: "PDF Bulletin Inspector", href: "/pdf-viewer", icon: FileText },
    { label: "System Actions", href: "/actions", icon: Settings },
  ];

  return (
    <nav className="bg-amazon-nav text-white border-b border-[#37475A] text-xs select-none">
      <div className="max-w-[1600px] mx-auto px-4 flex items-center justify-between">
        <div className="flex items-center space-x-1 py-1 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href || (item.href !== "/" && pathname?.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded transition-all font-medium whitespace-nowrap ${
                  isActive
                    ? "bg-[#37475A] text-amazon-orange border border-amazon-orange/40 font-semibold"
                    : "text-gray-200 hover:text-white hover:bg-[#2A3749]"
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? "text-amazon-orange" : "text-gray-400"}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="hidden md:inline text-[11px] text-gray-300">
            Backend: <strong className="text-emerald-300 font-mono">Supabase (lanka-price)</strong>
          </span>
          <Link
            href="/scraper"
            className="btn-cta text-xs py-1 px-3 flex items-center gap-1.5 shadow-sm"
          >
            <Play className="w-3 h-3 fill-amazon-navy stroke-none" />
            <span>Run Live Scraper</span>
          </Link>
        </div>
      </div>
    </nav>
  );
}
