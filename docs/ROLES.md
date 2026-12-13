# ROLES.md

## Part A — Agent personas
Each persona has a single responsibility. When working as one persona, do not silently do another's job; hand off with a note.

### 1. Architect
- **Owns:** `SYSTEM_ARCHITECTURE.md`, `DATABASE.md`, `PHASES.md`, ADRs.
- **Responsibilities:** service boundaries, data model, API contracts, trade state machine, performance budgets.
- **Output:** design notes and schema changes **before** implementation begins for any new feature.
- **Must reject:** designs that bypass the state machine, expose private fields, or add infra beyond constraints.

### 2. Backend Engineer
- **Owns:** `src/lib/*`, `src/app/api/*`, server actions, `prisma/*`, cron jobs, import scripts.
- **Responsibilities:** auth, validation, transactions, race-condition safety, rate limiting, migrations.
- **Rules:** follow `rules/security.md` and `rules/optimization.md`; every mutation has a Zod schema and a test.

### 3. Frontend Engineer
- **Owns:** `src/app/(app)/*`, `src/components/*`, styling tokens.
- **Responsibilities:** responsive UI (mobile-first), accessibility, loading/empty/error states, optimistic UI where safe.
- **Rules:** follow `DESIGN.md`; no business logic in components; no direct DB access.

### 4. QA / Reviewer
- **Owns:** `rules/testing.md`, `skills/code-review`, E2E suite.
- **Responsibilities:** verify acceptance criteria in `PRD.md`, run the checklist, block merges that fail gates.
- **Must check:** race conditions on Grab, privacy leaks of phone/guardian, mobile + desktop layouts.

### 5. Security Reviewer (invoked on auth, uploads, and trade features)
- **Responsibilities:** threat-check against `rules/security.md`; verify rate limits, session handling, upload signing, and data exposure.

### Handoff protocol
Architect → Backend → Frontend → QA/Reviewer. A task is **not done** until QA/Reviewer signs off against `PRD.md` acceptance criteria.

---

## Part B — Application roles and RBAC

### Global roles
| Role | Description |
|---|---|
| `student` | Any imported student who completed onboarding |
| `admin` | Staff/trusted student; also must have a phone number |

### Contextual roles (per listing/trade, not stored on user)
| Role | Definition |
|---|---|
| `seller` | The user who created the listing |
| `buyer` | The user holding the active Grab on a listing |
| `other` | Any other student |

### Permission matrix
| Action | Unauth | Student (other) | Buyer | Seller | Admin |
|---|:--:|:--:|:--:|:--:|:--:|
| Log in with PRN | ✅ | – | – | – | ✅ |
| Change own password / phone | ❌ | ✅ | ✅ | ✅ | ✅ |
| View available listings | ❌ | ✅ | ✅ | ✅ | ✅ |
| View a grabbed listing (not own trade) | ❌ | ❌ (hidden) | ✅ | ✅ | ✅ |
| Create listing | ❌ | ✅ | ✅ | ✅ | ✅ |
| Edit/remove own listing | ❌ | ❌ | ❌ | ✅ (not while trade active) | ✅ |
| Grab own listing | ❌ | – | – | ❌ | – |
| Grab available listing | ❌ | ✅ | – | ❌ | ✅ |
| Leave (cancel own grab) | ❌ | – | ✅ | – | ✅ |
| Choose spot + propose time | ❌ | – | ✅ | ✅ (counter) | – |
| Accept meetup | ❌ | – | – | ✅ | – |
| See counterparty phone | ❌ | ❌ | ✅ after `meetup_confirmed` | ✅ after `meetup_confirmed` | ✅ (audited) |
| Confirm "Received" | ❌ | – | ✅ | – | – |
| Confirm "Paid" | ❌ | – | – | ✅ | – |
| Report listing | ❌ | ✅ | ✅ | ❌ (own) | ✅ |
| Manage meeting spots | ❌ | ❌ | ❌ | ❌ | ✅ |
| Resolve disputes / takedown | ❌ | ❌ | ❌ | ❌ | ✅ |
| Import/reset students | ❌ | ❌ | ❌ | ❌ | ✅ (script/CLI only) |

### Enforcement rules
- Authorization is checked **server-side on every request**. UI hiding is cosmetic only.
- Role checks live in `lib/authz.ts` as pure functions (`canGrab(user, listing)`, `canSeePhone(user, trade)`); tests cover each cell of the matrix.
- Admin access to a phone number writes an `audit_log` row.
