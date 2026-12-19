import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export default function PageHeader({ icon: Icon, title, subtitle, children }: { icon: LucideIcon; title: string; subtitle: string; children?: ReactNode }) {
  return (
    <section className="page-header amz-card">
      <div className="page-header-copy">
        <span className="page-header-icon"><Icon size={20} strokeWidth={1.8} /></span>
        <div>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
      </div>
      {children ? <div className="page-header-actions">{children}</div> : null}
    </section>
  );
}
