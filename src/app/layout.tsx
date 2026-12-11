import React from "react";
import "./globals.css";
import Header from "@/components/layout/Header";
import SubNav from "@/components/layout/SubNav";

export const metadata = {
  title: "LankaPrice Admin Dashboard | Amazon Web Design System",
  description: "High-density admin control panel for LankaPrice commodity database, charts, scraper triggers, and PDF bulletin auditor.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-[#EAEDED] text-[#0F1111] antialiased min-h-screen flex flex-col font-sans">
        <Header />
        <SubNav />
        <main className="flex-1 max-w-[1600px] w-full mx-auto p-4 md:p-6">
          {children}
        </main>
        <footer className="bg-[#131921] border-t border-[#232F3E] text-gray-400 text-xs py-4 px-6 mt-12 select-none">
          <div className="max-w-[1600px] mx-auto flex flex-col md:flex-row justify-between items-center gap-2">
            <div className="flex items-center gap-4">
              <span className="text-white font-semibold">LankaPrice Intelligence System v2.6.4</span>
              <span>·</span>
              <span>PostgreSQL / Supabase Sync: <strong className="text-emerald-400 font-mono">ACTIVE</strong></span>
              <span>·</span>
              <span>Scraper Engine: <strong className="text-amazon-orange font-mono">READY</strong></span>
            </div>
            <div className="text-[11px] text-gray-500">
              Amazon Design System — Utilitarian, Dense & Conversion-Focused Administration
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
