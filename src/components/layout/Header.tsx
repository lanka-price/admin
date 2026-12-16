"use client";

import { CalendarDays, Search } from "lucide-react";
import { usePathname } from "next/navigation";
import { navigation } from "./SubNav";
import { formatAdminDate } from "@/lib/adminFormat";

export default function Header() {
  const pathname = usePathname();
  const page = navigation.find(({ href }) => href === pathname)?.label ?? "Operations";

  return (
    <header className="workspace-header">
      <div className="workspace-location"><span>Operations</span><span aria-hidden="true">/</span><strong>{page}</strong></div>
      <div className="workspace-tools">
        <form action="/database" method="get" className="workspace-search">
          <button aria-label="Search price records" type="submit"><Search size={17} /></button>
          <input name="search" aria-label="Search price records" placeholder="Search crop, market, or source" />
        </form>
        <div className="workspace-date"><CalendarDays size={16} /><time suppressHydrationWarning dateTime={new Date().toISOString().slice(0, 10)}>{formatAdminDate(new Date().toISOString(), true)}</time></div>
      </div>
    </header>
  );
}
