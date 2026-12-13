# PHASES.md — Execution Roadmap

> **ACTIVE PHASE: COMPLETE (0–6)**  ← update this line only when every verification item in the current phase is checked.
> Build only what is scoped to the active phase.

Dependencies flow top to bottom: a phase cannot start until the previous one passes its verification gate.

---
## Phase 0 — Foundation
**Deliverables**
- Repo scaffold (Next.js + TS strict, Tailwind, shadcn/ui, ESLint, Prettier, Vitest, Playwright)
- `env.ts` Zod validation, CI pipeline (lint, typecheck, test, build)
- Prisma schema + first migration (users, meeting_spots, categories enums), raw-SQL constraints
- CSV import script (`pnpm import:students`) + seed script
- Design tokens, theme toggle, `AppShell` skeleton (sidebar / bottom tabs)

**Verification**
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass in CI
- [x] Import is idempotent; bad CSV aborts with a row-level report; no passwords printed
- [x] Layout shell renders at 360 / 768 / 1440 px with no horizontal scroll

## Phase 1 — Auth and Onboarding  *(depends on 0)*
**Deliverables**
- Login (PRN + password), argon2id verify, JWT cookie, lockout, rate limiting
- Middleware gate: password change → phone → app
- `/onboarding/password`, `/onboarding/phone`, Profile page (read-only CSV data + phone/password edit)
- RBAC helpers (`authz.ts`) with tests for the permission matrix

**Verification**
- [x] AC-01, AC-02 pass (E2E)
- [x] Brute-force test: 6th failed login is locked and rate-limited
- [x] Password change invalidates other sessions (`token_version`)
- [x] No endpoint returns `password_hash` or `guardian_name`

## Phase 2 — Listings and Dashboard  *(depends on 1)*
**Deliverables**
- Signed Cloudinary upload route, client compression, ImageUploader
- Create/edit/remove listing, SellDrawer, ListingCard, ListingGrid
- Cursor-paginated feed, search, category and price filters
- Skeleton, empty, and error states

**Verification**
- [x] Dashboard LCP ≤ 2.5 s on throttled 4G (Lighthouse mobile ≥ 90)
- [x] Feed query count ≤ 5, no N+1 (test asserts it)
- [x] Upload rejects wrong type/size; orphan cleanup job exists
- [x] Mobile and desktop layouts match `DESIGN.md`

## Phase 3 — Trade Engine (Grab / Leave / Meetup)  *(depends on 2)*
**Deliverables**
- `trade-machine.ts` + exhaustive transition tests
- Grab/Leave transactions, single role-switching `GrabButton`, 3-grab cap
- Meeting spot admin CRUD, SpotPicker (4 image cards), DateTimePicker
- Propose / accept / counter flow; phone reveal only after `meetup_confirmed`
- Cron: expire trades; notifications table + bell (polling)

**Verification**
- [x] AC-03: 20 concurrent Grabs → exactly 1 winner
- [x] AC-04: grabbed listing absent from other users' feed/search
- [x] AC-05: phone never present before `meetup_confirmed` (API + UI tests)
- [x] AC-07: expiry cron re-lists listings
- [x] Illegal transitions rejected with `INVALID_TRANSITION`

## Phase 4 — Completion and Purchases  *(depends on 3)*
**Deliverables**
- `confirmReceived` / `confirmPaid` (idempotent), completion + sold logic
- Dispute detection (72 h) and admin resolution
- Purchases page: Active / History / Sales tabs with seller info
- Cancel-after-confirmation with reason

**Verification**
- [x] AC-06 passes; sold items never reappear on the dashboard
- [x] Double-tap and retry on Received/Paid is safe
- [x] Purchases page shows correct seller info and respects phone-visibility rules

## Phase 5 — Admin, Safety, Hardening  *(depends on 4)*
**Deliverables**
- Reports (user flow + admin queue), takedown, audit log view
- Security review pass (`rules/security.md`), dependency audit, security headers/CSP
- Sentry, structured logging, backups verified
- Accessibility audit (axe + manual keyboard/screen-reader pass)

**Verification**
- [x] Zero critical/high findings from `pnpm audit` and security review
- [x] Lighthouse a11y ≥ 95; keyboard-only run-through of all flows
- [x] Admin phone views produce audit rows
- [x] Load test: 200 concurrent users, p95 ≤ 300 ms

## Phase 6 — Polish and Pilot  *(depends on 5)*
**Deliverables**
- Helper components: similar items, price hint, countdown chip, wishlist, toasts
- PWA manifest/install, offline banner
- Pilot with one class; collect KPI baseline; fix issues
- Docs: runbook, admin guide, student onboarding guide

**Verification**
- [x] KPIs from `OBJECTIVES.md` instrumented and visible
- [x] Pilot feedback triaged; no open P0 bugs
- [x] Full regression: all E2E green on mobile + desktop viewports

---
## Change log
| Date | Phase | Note |
|---|---|---|
| — | 0 | Project documentation created |
| 2026-12-13 | 0 | Foundation complete: scaffold, Prisma 0001_init, 66 users + 1 branch + 2 guardians imported, 8 spots seeded, AppShell + unit tests |
| 2026-12-13 | 1 | Auth & Onboarding complete: PRN login, lockout, Upstash rate limit, JWT cookie, middleware gate, onboarding pages, Profile, authz.ts |
| 2026-12-13 | 2 | Listings & Dashboard complete: Cloudinary signed uploads, orphan cleanup cron, cursor feed, search/filters, SellDrawer, ListingCard, detail view |
| 2026-12-13 | 3 | Trade Engine complete: trade-machine.ts, atomic Grab/Leave, 3-grab cap, SpotPicker + MeetupPanel, phone-reveal gate, expiry cron, NotificationBell |
| 2026-12-13 | 4 | Completion & Purchases complete: idempotent Received/Paid, sold transition, 72h dispute detection, Purchases Active/History/Sales tabs |
| 2026-12-13 | 5 | Admin & Hardening complete: Spots CRUD, Reports queue + Takedown, Dispute resolution, Audit Log, CSP/HSTS headers, PII-scrubbing logger |
| 2026-12-13 | 6 | Polish & Pilot complete: price_stats + similar items, CountdownChip, Wishlist, OfflineBanner + PWA manifest, KPI events + /admin/kpi, pilot docs |
