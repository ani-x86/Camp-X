# CampX Operational Runbook

## 1. Environment & Secrets
- Validate all keys in `.env` against `.env.example` (`src/lib/env.ts` checks at boot).
- Rotate `JWT_SECRET`, `CRON_SECRET`, or `CLOUDINARY_API_SECRET` immediately on suspected exposure.
- Never commit `.env*` or `csv Datasets/`.

## 2. Database & Migrations
- Apply forward-only migrations: `pnpm db:migrate:deploy`.
- Student CSV refresh: `pnpm import:students` (idempotent on PRN; never overwrites onboarded password or phone).
- Password reset via CSV: `pnpm import:students --reset-passwords <prn1,prn2>`.
- Promote admin: `pnpm admin:promote <9-digit-PRN>`.

## 3. Scheduled Cron Jobs
All cron endpoints require `Authorization: Bearer $CRON_SECRET`:
- `GET /api/cron/expire-trades` (every 15 min): expires stale grabs/proposals (>24h) and flags 72h one-sided confirmations as `disputed`.
- `GET /api/cron/cleanup-uploads` (daily): deletes Cloudinary assets for soft-removed listings >30 days old.
- `GET /api/cron/price-stats` (daily): refreshes `price_stats` median/p25/p75 per category.
