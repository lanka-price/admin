"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Bot, ChartNoAxesCombined, Database, FileText, LayoutDashboard, Leaf, Megaphone, Newspaper, Workflow } from "lucide-react";

export const navigation = [
  { label: "Overview", href: "/", icon: LayoutDashboard },
  { label: "Price analysis", href: "/charts", icon: ChartNoAxesCombined },
  { label: "Records", href: "/database", icon: Database },
  { label: "Scraper runs", href: "/scraper", icon: Workflow },
  { label: "Agent corpus", href: "/agent", icon: Bot },
  { label: "Source library", href: "/pdf-viewer", icon: FileText },
  { label: "Agri news", href: "/news", icon: Newspaper },
  { label: "Engagement", href: "/engagement", icon: Megaphone },
  { label: "Activity log", href: "/actions", icon: Activity },
];

export default function SubNav() {
  const pathname = usePathname();

  return (
    <aside className="workspace-sidebar">
      <Link href="/" className="workspace-brand">
        <span className="brand-mark"><Leaf size={23} strokeWidth={1.8} /></span>
        <span><strong>Lanka Price</strong><small>Admin workspace</small></span>
      </Link>
      <nav aria-label="Workspace" className="workspace-nav">
        <p>Workspace</p>
        {navigation.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}>
            <Icon size={18} strokeWidth={1.75} /><span>{label}</span>
          </Link>
        ))}
      </nav>
      <div className="workspace-sidebar-footer"><span>Sri Lanka</span><small>Reporting time · Asia/Colombo</small></div>
    </aside>
  );
}
