import type { ReactNode } from "react";
import "./globals.css";
import Header from "@/components/layout/Header";
import SubNav from "@/components/layout/SubNav";

export const metadata = {
  title: { default: "Lanka Price · Operations", template: "%s · Lanka Price" },
  description: "Monitor Sri Lankan price observations, source freshness, and bulletin ingestion.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a href="#main" className="skip-link">Skip to main content</a>
        <div className="workspace-shell">
          <SubNav />
          <div className="workspace-main">
            <Header />
            <main id="main" className="workspace-content">{children}</main>
          </div>
        </div>
      </body>
    </html>
  );
}
