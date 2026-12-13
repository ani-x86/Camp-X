# AGENTS.md — CampX (Root Entry Point)

> Read this file first, every session. It links to every other spec. If a spec and your instinct disagree, the spec wins; if two specs disagree, stop and ask.

## 1. Project overview
**CampX** is a private, campus-only marketplace for students of R. C. Patel Institute of Technology (RCPIT). Students buy and sell used items (books, lab gear, electronics, hostel items) and complete the exchange in person at approved campus meeting spots.

- Access is **invite-by-institute only**: login is **PRN + institute-generated password**. There is no public signup.
- Pages after login: **Dashboard**, **Purchases**, **Profile** (plus **Admin** for admins).
- Payment happens **outside the app** (user responsibility). CampX only coordinates the exchange and records both parties' confirmation.
- Phone number is mandatory for every user, including admins, and is revealed only to a trade counterparty after the meetup is confirmed.

## 2. Tech stack
| Concern | Choice |
|---|---|
| Framework | Next.js (App Router), React, TypeScript (`strict`) |
| Styling / UI | Tailwind CSS + shadcn/ui, lucide-react (thin line icons) |
| Database | PostgreSQL (Neon or Supabase) |
| ORM | Prisma (raw SQL migrations where Prisma cannot express a constraint) |
| Auth | Credentials login, `jose` JWT in httpOnly cookie, argon2id hashing |
| Images | Cloudinary (signed direct uploads) |
| Validation | Zod (shared client + server schemas) |
| Rate limiting | Upstash Redis |
| Jobs | Vercel Cron (or pg_cron) |
| Tests | Vitest, Testing Library, Playwright |
| Package manager | pnpm |

## 3. Commands
```bash
pnpm install              # install deps
pnpm dev                  # local dev server
pnpm build                # production build (must pass before finishing a task)
pnpm lint                 # ESLint, zero warnings allowed
pnpm typecheck            # tsc --noEmit
pnpm test                 # unit + integration (Vitest)
pnpm test:e2e             # Playwright
pnpm db:migrate           # apply migrations (see .agents/skills/db-migration)
pnpm db:seed              # seed categories + meeting spots
pnpm import:students      # import dataset CSV -> users (idempotent)
```

## 4. Mandatory execution protocol
1. Read `AGENTS.md`, `OBJECTIVES.md`, and every file in `.agents/rules/` **before touching code**.
2. Open `PHASES.md`, find the **Active Phase**, and build **only** what is scoped to it. Do not pull work forward.
3. Before finishing, validate your change against `PRD.md`, `SYSTEM_ARCHITECTURE.md`, `DATABASE.md`, and `DESIGN.md`.
4. Run the `code-review` skill (`.agents/skills/code-review/SKILL.md`) on your own diff.
5. Run `pnpm lint && pnpm typecheck && pnpm test && pnpm build`. All must pass.
6. Update the checklist in `PHASES.md`. Do not mark a phase complete unless every verification item is checked.

## 5. Specification map
| File | Purpose |
|---|---|
| [OBJECTIVES.md](./OBJECTIVES.md) | Goals, KPIs, non-goals, performance budgets, constraints |
| [ROLES.md](./ROLES.md) | Agent personas + application RBAC |
| [PRD.md](./PRD.md) | User stories, requirements, edge cases, acceptance criteria |
| [SYSTEM_ARCHITECTURE.md](./SYSTEM_ARCHITECTURE.md) | Boundaries, data flow, API contracts, caching, errors |
| [DATABASE.md](./DATABASE.md) | Schema, indexes, query rules, migrations |
| [DESIGN.md](./DESIGN.md) | Design system, components, accessibility, state patterns |
| [PHASES.md](./PHASES.md) | Roadmap, deliverables, verification gates |
| `.agents/rules/*.md` | clean-code, optimization, security, testing |
| `.agents/skills/*/SKILL.md` | code-review, db-migration workflows |

## 6. Global coding standards (summary; details in rules/)
- TypeScript `strict`, no `any`, no non-null `!` without a comment explaining why.
- Server Components by default; add `"use client"` only for interactivity.
- All input validated with Zod at the boundary; never trust client data.
- All state changes to trades go through `lib/trade-machine.ts`. No ad-hoc status updates.
- One responsibility per file; functions under ~40 lines; no dead code or commented-out blocks.
- No N+1 queries. No secrets in code, logs, or client bundles.

## 7. Hard "never" list
- Never store or log plaintext passwords, JWTs, or full phone numbers.
- Never return `phone`, `guardian_name`, or `password_hash` from any listing/feed endpoint.
- Never reveal a counterparty's phone before the trade reaches `meetup_confirmed`.
- Never write a status transition outside the trade state machine.
- Never skip a failing test or lint rule to finish a task.

## 8. Assumptions log
Open decisions are tracked in `PRD.md` §9 ("Decisions & Assumptions"). If you must assume something not covered there, add it to that list and tell the user.
