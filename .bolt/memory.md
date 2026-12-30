# Project memory

## Product intent & audience

- Analytics/monitoring workspace for agri/data pipelines: main dashboard, price analysis (inline corrections, verified PDF prices, forecasts, anomaly flags), records with inspector, scraper runs, agri news, source library, engagement (push sending/publishing), activity log.
- Audience works with data ingestion/monitoring; values at-a-glance health of sources and audit checks.

## Brand personality & voice

- "Green, editorial" look — calm, data-forward, not flashy. Professional, understated, plain-language copy (e.g., publish actions explained in simple terms).

## Visual design & UX direction

- Single green design system across ALL pages now (2024 full redesign replaced earlier gray/orange/blue inconsistencies).
- Shared page header pattern on every page: dark green icon tile, title, one-line description, page actions (refresh/export/run) right-aligned.
- Conventions: green tab underline systems (no orange accents), consistent status badges, styled modals (centered dialogs, no raw JSON dumps), toggle switches over checkboxes, labeled form fields, skeleton/shimmer loading states everywhere, styled toasts.
- Micro-interactions: card lift on hover, animated count-ups, lag bars, pulsing live dots, terminal-styled log output (scraper console in deep forest green).
- Chart tooltips with colored swatches per source; brand palette throughout.
- Data quality: summary banner + severity-coded cards (green = clean, amber = flagged).

## Decisions, constraints & rationale

- Framework: Next.js.
- Full visual redesign completed while preserving all working logic (corrections, exports, scraper runs, push, publishing) — presentation/logic separation was the guiding principle.
- Prefer incremental polish over redesigns when possible; the full rebuild was user-requested due to poor UX on non-dashboard pages.
- Careful with full-file rewrites in page components — a past rewrite dropped the `Status` import and broke the build; verify imports after large edits.
- Clean up dead code from iterative edits; use `next build` as compile check; runtime/data behavior only verifiable in user preview.

## Open questions & assumptions

- Assumed user's "redesign all" meant visual/UX overhaul keeping features intact — confirmed by approach taken.
- Awaiting user feedback on the new unified design system; further refinements likely per-page.