# Rule: Testing

**No task is complete until the required tests exist and pass.** Tests are written with (or before) the code they cover.

## Test pyramid and tools
| Level | Tool | Scope |
|---|---|---|
| Unit | Vitest | Pure logic: `trade-machine`, `authz`, validators, mappers, price-hint math, date-window rules |
| Integration | Vitest + real Postgres (test container / ephemeral Neon branch) | Services + repositories, transactions, constraints, query counts |
| Component | Testing Library | Interactive components (GrabButton states, SpotPicker, forms) |
| E2E | Playwright (Chromium + mobile viewport) | Full user journeys |
| Non-functional | axe-core, Lighthouse CI, k6/autocannon | Accessibility, performance, concurrency |

## Coverage requirements
- **Overall** line coverage ≥ 80%; **`lib/trade-machine.ts`, `lib/authz.ts`, `lib/services/*`, validators ≥ 95%**.
- Every transition in the state machine table (valid **and** invalid) has a test.
- Every cell of the RBAC matrix in `ROLES.md` has a test.
- Every API/action has: success, validation failure, unauthorized, forbidden, and (where relevant) conflict cases.

## Mandatory test scenarios
1. **Concurrency:** 20 parallel Grabs on one listing → exactly one trade, others `ALREADY_GRABBED`.
2. **Privacy:** phone/guardian/hash absent from feed, listing detail, trade view before confirmation, errors, and logs.
3. **Onboarding gate:** cannot reach app routes with `must_change_password` or missing phone.
4. **Expiry job:** stale grabs/proposals expire and listings re-list; job is idempotent.
5. **Completion:** both confirmations → `completed` + `sold`; retries are safe; one confirmation → `disputed` after 72 h.
6. **Query count:** dashboard, purchases, profile render within the query budget (no N+1).
7. **Import:** idempotent, atomic on error, does not overwrite onboarded users' password/phone.
8. **Responsive/a11y:** key pages at 360 and 1440 px; axe reports zero serious/critical violations.

## E2E journeys (minimum)
- First login → set password → add phone → dashboard.
- Seller creates listing with images → appears on dashboard.
- Buyer grabs → listing disappears for another user → buyer leaves → listing reappears.
- Grab → pick spot/time → seller accepts → contacts visible → Received + Paid → listing gone, in Purchases history.
- Admin adds/disables a meeting spot → picker reflects it.

## Practices
- Deterministic tests: freeze time (`vi.useFakeTimers`), seed data with factories, no reliance on test order, no real Cloudinary calls (mock the SDK; contract-test the signing function).
- Test names state behavior: `it("rejects grab when buyer already holds 3 active grabs")`.
- Bug fix = failing regression test first.
- Flaky tests are fixed or quarantined within 48 h; never silently retried to green.

## Definition of Done (task level)
- [ ] Code matches `PRD.md` acceptance criteria and the other specs
- [ ] New/changed behavior has tests at the right levels
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass
- [ ] E2E affected journeys pass (mobile + desktop viewport)
- [ ] `code-review` skill run, findings resolved
- [ ] `PHASES.md` checklist updated
