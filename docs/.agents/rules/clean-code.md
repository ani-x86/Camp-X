# Rule: Clean Code

Applies to every file. Violations block completion.

## Naming
- Files/folders: `kebab-case` (`listing-card.tsx`). React components: `PascalCase`. Functions/variables: `camelCase`. Constants: `UPPER_SNAKE_CASE`. DB columns: `snake_case`. Types/interfaces: `PascalCase`, no `I` prefix.
- Booleans read as questions: `isActive`, `hasPhone`, `canGrab`.
- Functions are verbs (`createListing`, `confirmReceived`); data is nouns. No abbreviations except common ones (`id`, `url`, `prn`).
- Name by intent, not implementation (`expireStaleTrades`, not `runCron2`).

## Structure and modularity
- One responsibility per file and per function. Target: functions ≤ 40 lines, files ≤ 300 lines, components ≤ 150 lines. Split when exceeded.
- Respect layer boundaries from `SYSTEM_ARCHITECTURE.md` §2: UI → actions → services → repositories. No upward or skipping imports.
- Business rules live in `services/` and `trade-machine.ts`, never in components or route handlers.
- Prefer composition over inheritance. Prefer pure functions; isolate side effects at the edges.
- Co-locate a component with its tests and styles; share only when used in ≥ 2 places.

## DRY and SOLID
- **DRY:** a rule or schema is defined once (Zod schemas are shared by client and server). Duplicate logic twice → leave it; three times → extract.
- **S:** each module has one reason to change.
- **O:** add behavior through new modules or config (e.g., a new category) without editing core logic.
- **L/I:** keep interfaces small; do not force callers to depend on fields they do not use (separate `ListingCard` DTO from `ListingDetail` DTO).
- **D:** services depend on repository interfaces/functions, not on Prisma directly in business code.

## Strict typing
- `tsconfig`: `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `exactOptionalPropertyTypes`.
- No `any`, no `@ts-ignore`. If unavoidable, use `@ts-expect-error` with a one-line reason and a linked issue.
- Derive types from Zod (`z.infer`) and Prisma; do not hand-duplicate shapes.
- Exhaustive `switch` on unions with a `never` check (especially trade status/actions).
- Public functions have explicit return types.

## Lint and format
- ESLint (`next/core-web-vitals`, `@typescript-eslint/strict`, `eslint-plugin-jsx-a11y`, `import/order`), Prettier. **Zero warnings.**
- No `console.log` in committed code (use the logger). No commented-out code, no TODOs without an issue reference.
- Imports use the `@/` alias; no deep relative chains (`../../../`).

## Errors and comments
- Expected failures return typed results; throw only for bugs/infra. Never swallow errors silently.
- Comments explain **why**, not what. Public service functions get a short doc comment describing invariants.

## React specifics
- Server Components by default; `"use client"` only where needed and as low in the tree as possible.
- No data fetching in `useEffect` when a server fetch works. Keys are stable ids, never array indexes for dynamic lists.
- Memoize only after measuring.

## Git hygiene
- Small, focused commits: `type(scope): summary` (Conventional Commits). One concern per PR.
