# Rule: Optimization

Budgets come from `OBJECTIVES.md` §3. A change that breaks a budget is not done.

## Algorithmic complexity
- Feed, search, trades, and notifications queries must be **O(log n) or index-backed**; no full table scans at 10k rows (verify with `EXPLAIN`).
- No nested loops over user-sized collections in request paths. Use maps/sets for lookups (O(1)).
- Do work in SQL (aggregation, filtering, sorting) instead of loading rows into JS.
- Cron jobs process in bounded batches (≤ 500 rows) and are idempotent.

## Database and network efficiency
- **No N+1:** one query (or one `include`) per relation level. Add query-count assertions to integration tests for dashboard, purchases, and profile.
- Select only needed columns; paginate every list (cursor, default 20, max 50).
- Keep transactions short; no external calls inside them.
- Batch writes (`createMany`, single multi-row INSERT) instead of loops.
- Use connection pooling; reuse a single Prisma client instance.
- Avoid waterfalls: run independent fetches in parallel with `Promise.all`; stream with `Suspense` boundaries.

## Frontend performance
- Initial JS per route ≤ 150 KB gzip; analyze with `@next/bundle-analyzer` on every phase gate.
- Dynamic-import heavy or rarely used UI (image carousel, date picker, QR scanner, admin tables).
- Use `next/image` + Cloudinary `f_auto,q_auto` with explicit width/height or aspect-ratio; lazy-load below the fold; preload only the LCP image.
- Fonts: `next/font`, subset, `display: swap`.
- Prevent layout shift: reserve space for images, skeletons mirror final layout.
- Debounce search (250 ms); cancel in-flight requests on new input.
- Avoid unnecessary client state and re-renders; no inline object/function props in large lists without measuring.
- Polling only while the tab is visible (`document.visibilityState`), 20–30 s interval, back off on errors.

## Memory
- No unbounded in-memory caches or arrays; no module-level mutable state in serverless handlers.
- Stream or paginate anything that can grow (notifications, audit log).
- Compress images client-side to ≤ 1 MB / 1600 px before upload.

## Caching
- Follow `SYSTEM_ARCHITECTURE.md` §6. Tag caches and revalidate precisely after mutations; never cache user-private or trade data publicly.
- Set `Cache-Control: no-store` on authenticated JSON APIs.

## Profiling requirements
- Before completing a phase: run Lighthouse (mobile, throttled), record scores in `PHASES.md` change log.
- Use `EXPLAIN (ANALYZE, BUFFERS)` for any new/changed query on `listings` or `trades`; attach the plan in the PR.
- Load-test the Grab endpoint (k6 or autocannon): 200 concurrent users, p95 ≤ 200 ms, zero double-grabs.
- Investigate any regression > 10% in bundle size or p95 latency before merging.
