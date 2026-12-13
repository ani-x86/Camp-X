---
name: code-review
description: Audit generated or modified code against PRD.md, SYSTEM_ARCHITECTURE.md, DATABASE.md, DESIGN.md and the optimization/security/testing/clean-code rules. Use before marking any task complete or opening a PR.
---

# Code Review Skill

Run this on **your own diff** before finishing a task, and as QA/Reviewer on others' work. Produce a report with sections: **Blockers**, **Should fix**, **Nits**, **Verified OK**.

## Step 0 — Scope
1. Open `PHASES.md`; confirm the diff belongs to the **active phase**. Flag any out-of-scope work.
2. List changed files (`git diff --stat`). Identify touched layers (UI, actions, services, DB).

## Step 1 — Requirements (PRD.md)
- Map the change to user stories/FRs. Is every relevant acceptance criterion satisfied?
- Check listed edge cases for this feature. Any missing handling?
- Any behavior added that is not in the PRD? (Flag it; do not silently keep it.)

## Step 2 — Architecture (SYSTEM_ARCHITECTURE.md)
- Layer boundaries respected (UI → actions → services → repositories)?
- All trade status changes go through `trade-machine.ts`? No ad-hoc `status` updates?
- Response uses the standard envelope and stable error codes? DTOs built by mappers?
- Caching/revalidation correct after mutations? Idempotent where required?

## Step 3 — Data (DATABASE.md)
- Schema/migration matches `DATABASE.md`; constraints and indexes present?
- **N+1 check:** any query in a loop or per-item fetch? Confirm with query-count test.
- Selects are narrow; pagination is cursor-based; transactions are short and contain no network calls.
- Atomic conditional updates with affected-row checks for state changes.

## Step 4 — UI (DESIGN.md)
- Uses tokens (no hard-coded colors/spacing); thin line icons only.
- Verified at 360, 768, 1440 px: no horizontal scroll, tap targets ≥ 44 px.
- Loading, empty, error states present. Overlays use `ResponsiveDialog`.
- Accessibility: labels, focus order, contrast, alt text, keyboard path, aria-live for errors.

## Step 5 — Security (rules/security.md)
- Server-side authz on every mutation; ownership/participation checked (IDOR).
- Zod validation for all inputs; no raw string SQL; no `dangerouslySetInnerHTML`.
- **Privacy leak scan:** search diff for `phone`, `guardian`, `password_hash` in any DTO/log/response. Phone only via `toTradeView` after `meetup_confirmed`.
- No secrets in code/logs/client bundle; rate limits where abusable.

## Step 6 — Optimization (rules/optimization.md)
- Bundle impact within budget (analyze if client code changed). Dynamic imports for heavy UI.
- Images via `next/image` + Cloudinary transforms with reserved space.
- Polling visibility-aware; no unbounded lists or memory growth.
- `EXPLAIN` attached for new queries on `listings`/`trades`.

## Step 7 — Quality and tests (rules/clean-code.md, rules/testing.md)
- No `any`/`@ts-ignore`; exhaustive switches; explicit return types.
- Function/file size limits; no duplication, dead code, or stray `console.log`.
- Tests added at correct levels; coverage thresholds met; concurrency/privacy tests present where relevant.
- Run: `pnpm lint && pnpm typecheck && pnpm test && pnpm build` — paste results.

## Step 8 — Verdict
- **Approve** only if there are zero Blockers and all Definition-of-Done items in `rules/testing.md` are checked.
- Otherwise list required changes with file:line references and the spec section each violates.
