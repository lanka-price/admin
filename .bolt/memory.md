# Project memory

## Product intent & audience

- Analytics/monitoring dashboard for data pipelines: metrics overview, source coverage charts, activity log, data quality checks, records, and a scraper tool.
- Audience works with data ingestion/monitoring; values at-a-glance health of sources and audit checks.

## Brand personality & voice

- "Green, editorial" look — calm, data-forward, not flashy. Professional, understated copy.

## Visual design & UX direction

- Green design language throughout; editorial feel rather than heavy SaaS styling.
- Patterns to keep: skeleton/shimmer loading states for cards, charts, tables; animated count-up metric numbers; hover micro-interactions (card lift, link arrow nudge, pulsing live status dot, animated chart bars).
- Data quality: summary banner ("all checks passed") plus severity-coded cards (green = clean, amber = flagged).
- Source freshness visualized as small lag bars (green = current, amber = stale).
- Chart tooltips styled with colored swatches matching each source.
- Dashboard page is the polish reference; other pages (charts, records, scraper) still unpolished.

## Decisions, constraints & rationale

- Framework: Next.js.
- Prefer incremental polish that preserves existing structure/design language over redesigns.
- Careful with full-file rewrites in a page component — a past rewrite dropped the `Status` import and broke the build; verify imports after large edits.
- Clean up dead code left behind by iterative edits (e.g., unused metric fields) rather than leaving convoluted blocks.
- Build verification (`next build`) used as the compile check; runtime/data behavior only verifiable in user preview.

## Open questions & assumptions

- Assumed user wants the dashboard's existing green aesthetic retained, not replaced.
- Whether to extend the same polish (skeletons, animations, severity coding) to charts, records, and scraper pages is unanswered.