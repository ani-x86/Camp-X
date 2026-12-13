---
name: db-migration
description: Safe, reversible PostgreSQL schema migration workflow for CampX (Prisma + raw SQL). Use whenever changing tables, columns, indexes, constraints, enums, or data backfills.
---

# DB Migration Skill

Goal: change the schema **without downtime, data loss, or broken constraints**, and always with a way back.

## Principles
- Forward-only, versioned migrations; never edit an applied migration.
- One concern per migration (e.g., add column, then backfill, then add constraint, in separate steps).
- **Expand → Migrate → Contract** for breaking changes, spread over separate releases.
- Update `DATABASE.md` in the same PR as the migration.

## Workflow
1. **Plan**
   - State the change, why, tables affected, expected row counts, and lock impact.
   - Classify: *additive* (safe), *backfill* (data), or *destructive* (drop/rename/type change). Destructive requires the expand/contract plan.
2. **Write**
   - Edit `prisma/schema.prisma`, then `pnpm prisma migrate dev --create-only --name <short_name>`.
   - Add anything Prisma cannot express (partial unique indexes, CHECKs, `pg_trgm`) as raw SQL in the generated migration file.
   - Use `IF NOT EXISTS` where safe; create indexes on big tables with `CREATE INDEX CONCURRENTLY` (separate migration, outside a transaction).
   - New NOT NULL columns: add nullable → backfill in batches → set `NOT NULL` (or add with a default).
3. **Write the rollback**
   - Create `rollback.sql` next to the migration (or document in the PR) that reverses it. For destructive steps, state that rollback = restore from backup + the pre-drop snapshot table.
4. **Verify locally**
   - Fresh DB: `pnpm db:migrate` then `pnpm db:seed` succeeds.
   - Copy of realistic data (anonymized): run migration, check row counts, constraints, and `EXPLAIN` for affected queries.
   - Run rollback on a copy; confirm schema returns to prior state.
   - Integration tests pass (`pnpm test`), including invariant tests (reserved ⇔ active trade; sold ⇔ completed trade).
5. **Backup and deploy**
   - Take/confirm a DB snapshot **before** applying to production.
   - Apply with `pnpm prisma migrate deploy` in the release pipeline, not from a laptop.
   - Deploy order for breaking changes: (1) expand schema, (2) deploy code that works with both, (3) backfill, (4) switch reads/writes, (5) contract in a later release.
6. **Post-deploy checks**
   - Verify migration recorded in `_prisma_migrations`, app health OK, error rate normal, slow-query log clean.
   - Keep the snapshot for 7 days.

## Checklist (all must be checked)
- [ ] Migration named and scoped to one concern
- [ ] Lock/duration risk assessed; big-table indexes use `CONCURRENTLY`
- [ ] Rollback script or documented restore path exists and was tested
- [ ] Backfills are batched (≤ 1,000 rows) and idempotent
- [ ] Constraints/indexes match `DATABASE.md`; doc updated
- [ ] No private data (phone, guardian, hashes) copied into logs or temp tables
- [ ] Prod snapshot taken before apply
- [ ] Tests + invariants pass on migrated schema

## Never
- Never run ad-hoc DDL on production, edit applied migrations, drop columns in the same release that stops using them, or backfill millions of rows in one statement.
