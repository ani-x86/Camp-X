# DATABASE.md

PostgreSQL 15+. Managed through Prisma; constraints Prisma cannot express (partial unique indexes, CHECKs, trigram indexes) live in raw SQL migrations. All timestamps are `timestamptz` (UTC); display in `Asia/Kolkata`.

## 1. Entity relationships
```
branches 1──* users *──1 local_guardians
users 1──* listings 1──* listing_images
users 1──* trades (as buyer)      listings 1──* trades (only one ACTIVE at a time)
users 1──* trades (as seller)     meeting_spots 1──* trades
users 1──* notifications          listings 1──* reports *──1 users (reporter)
users 1──* audit_log (actor)      trades 1──* ratings (P2)
users 1──* wishlist_items *──1 listings (P2)
```

## 2. Schema (reference DDL)
```sql
CREATE TYPE user_role       AS ENUM ('student','admin');
CREATE TYPE listing_status  AS ENUM ('available','reserved','sold','removed');
CREATE TYPE item_condition  AS ENUM ('new','like_new','good','fair');
CREATE TYPE item_category   AS ENUM ('books','electronics','lab_gear','stationery','hostel','clothing','other');
CREATE TYPE trade_status    AS ENUM ('grabbed','meetup_proposed','meetup_confirmed',
                                     'completed','cancelled','expired','disputed');

CREATE TABLE branches (
  id    smallserial PRIMARY KEY,
  code  text NOT NULL UNIQUE,                 -- 'AIML'
  name  text NOT NULL                         -- 'Artificial Intelligence and Machine Learning'
);

CREATE TABLE local_guardians (                -- faculty "LG"; shared by many students
  id    smallserial PRIMARY KEY,
  name  text NOT NULL UNIQUE                  -- e.g. 'P.B.Baviskar'
);

CREATE TABLE users (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prn                   text NOT NULL UNIQUE CHECK (prn ~ '^[0-9]{9}$'),   -- text, never a number
  full_name             text NOT NULL,        -- verbatim from CSV: UPPERCASE, surname first
  roll_no               smallint NOT NULL CHECK (roll_no > 0),
  branch_id             smallint NOT NULL REFERENCES branches(id),
  year                  smallint NOT NULL CHECK (year BETWEEN 1 AND 4),   -- from "Current Year"
  join_year             smallint NOT NULL,    -- from "Batch" (2024-2028 -> 2024)
  end_year              smallint NOT NULL CHECK (end_year > join_year),   -- (-> 2028)
  college_name          text NOT NULL,        -- verbatim from CSV
  local_guardian_id     smallint REFERENCES local_guardians(id),
  phone                 text UNIQUE CHECK (phone ~ '^\+91[6-9][0-9]{9}$'),
  password_hash         text NOT NULL,        -- argon2id
  must_change_password  boolean NOT NULL DEFAULT true,
  token_version         integer NOT NULL DEFAULT 0,
  failed_logins         smallint NOT NULL DEFAULT 0,
  locked_until          timestamptz,
  role                  user_role NOT NULL DEFAULT 'student',
  is_active             boolean NOT NULL DEFAULT true,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE listings (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id   uuid NOT NULL REFERENCES users(id),
  title       text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 80),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 1000),
  category    item_category NOT NULL,
  condition   item_condition NOT NULL,
  price       integer NOT NULL CHECK (price BETWEEN 0 AND 100000),
  status      listing_status NOT NULL DEFAULT 'available',
  version     integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  sold_at     timestamptz
);

CREATE TABLE listing_images (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id           uuid NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  cloudinary_public_id text NOT NULL,
  url                  text NOT NULL,
  position             smallint NOT NULL CHECK (position BETWEEN 0 AND 4),
  UNIQUE (listing_id, position)
);

CREATE TABLE meeting_spots (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  image_url   text NOT NULL,
  sort_order  smallint NOT NULL DEFAULT 0,
  is_active   boolean NOT NULL DEFAULT true
);

CREATE TABLE trades (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id         uuid NOT NULL REFERENCES listings(id),
  buyer_id           uuid NOT NULL REFERENCES users(id),
  seller_id          uuid NOT NULL REFERENCES users(id),
  status             trade_status NOT NULL DEFAULT 'grabbed',
  spot_id            uuid REFERENCES meeting_spots(id),
  meet_at            timestamptz,
  proposed_by        uuid REFERENCES users(id),
  counter_used       boolean NOT NULL DEFAULT false,
  buyer_received_at  timestamptz,
  seller_paid_at     timestamptz,
  cancel_reason      text,
  expires_at         timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CHECK (buyer_id <> seller_id)
);

CREATE TABLE notifications (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type       text NOT NULL,
  payload    jsonb NOT NULL DEFAULT '{}',
  read_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE reports (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id   uuid NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  reporter_id  uuid NOT NULL REFERENCES users(id),
  reason       text NOT NULL CHECK (char_length(reason) BETWEEN 5 AND 500),
  status       text NOT NULL DEFAULT 'open',
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (listing_id, reporter_id)
);

CREATE TABLE audit_log (
  id         bigserial PRIMARY KEY,
  actor_id   uuid REFERENCES users(id),
  action     text NOT NULL,
  target     text,
  meta       jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE price_stats (                -- refreshed daily by cron
  category   item_category PRIMARY KEY,
  median     integer NOT NULL,
  p25        integer NOT NULL,
  p75        integer NOT NULL,
  sample     integer NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
```

## 3. Critical constraints and indexes
```sql
-- One active trade per listing (the concurrency safety net)
CREATE UNIQUE INDEX one_active_trade_per_listing
  ON trades (listing_id)
  WHERE status IN ('grabbed','meetup_proposed','meetup_confirmed','disputed');

-- Dashboard feed (cursor pagination: created_at DESC, id DESC)
CREATE INDEX listings_feed_idx ON listings (created_at DESC, id DESC) WHERE status = 'available';
CREATE INDEX listings_category_idx ON listings (category, created_at DESC) WHERE status = 'available';
CREATE INDEX listings_seller_idx ON listings (seller_id, created_at DESC);

-- Fuzzy search on titles
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX listings_title_trgm ON listings USING gin (title gin_trgm_ops);

-- Trades lookups
CREATE INDEX trades_buyer_idx  ON trades (buyer_id,  created_at DESC);
CREATE INDEX trades_seller_idx ON trades (seller_id, created_at DESC);
CREATE INDEX trades_active_expiry_idx ON trades (expires_at)
  WHERE status IN ('grabbed','meetup_proposed');

-- Notifications
CREATE INDEX notifications_user_idx ON notifications (user_id, created_at DESC);
CREATE INDEX notifications_unread_idx ON notifications (user_id) WHERE read_at IS NULL;

-- Users
-- users.prn and users.phone are already UNIQUE indexes (login lookup uses prn)
CREATE INDEX users_class_idx    ON users (branch_id, join_year, roll_no);   -- not UNIQUE: no division column in the CSV
CREATE INDEX users_guardian_idx ON users (local_guardian_id);
```
Invariants enforced in code **and** tests: `listings.status = 'reserved'` ⇔ an active trade exists; `listings.status = 'sold'` ⇔ a `completed` trade exists.

## 4. Data validation constraints
| Field | Rule |
|---|---|
| PRN | Exactly 9 digits (`^[0-9]{9}$`), read and stored as **text**, globally unique |
| Full name | Trimmed, inner spaces collapsed, stored verbatim (UPPERCASE, surname first) |
| Roll no | Positive integer; unique within the imported file |
| Current Year (CSV) | One of: `First Year (FY)`, `Second Year (SY)`, `Third Year (TY)`, `Final Year (…)` → 1–4; any other label aborts the import |
| Batch (CSV) | `YYYY-YYYY`; second year must be greater than the first |
| Branch (CSV) | `Full name (CODE)`; code and name are split into `branches` |
| Phone | Normalize input (strip spaces/`+91`/`0`), store `+91` + 10 digits starting 6–9 |
| Password | ≥ 8 chars, ≠ previous, must not contain PRN; hashed with argon2id |
| Title / description | Trimmed, strip control characters; length per DDL |
| Price | Integer rupees, 0–100000 |
| Images | 1–5 per listing; `public_id` must start with `campx/listings/`; types jpg/png/webp; ≤ 1 MB after compression |
| meet_at | Must be future, ≤ 7 days ahead, 08:00–18:00 IST, spot must be active at proposal time |

Zod schemas in `src/lib/validators/*` mirror these rules; the DB CHECKs are the last line of defense.

## 5. Query optimization rules
1. **No N+1.** Fetch related rows with a single `include`/`select` or a JOIN; never query inside loops. Add a test that counts queries for dashboard and purchases renders.
2. **Select only needed columns.** Feed cards use a narrow `select` (id, title, price, condition, first image, category, created_at). Never `SELECT *` into DTOs.
3. **Cursor pagination only** (`(created_at, id) < ($c1,$c2)`); no `OFFSET` on feeds.
4. **Short transactions.** No network calls (Cloudinary, etc.) inside a transaction.
5. **Atomic conditional updates** for state changes (`UPDATE … WHERE status = 'expected'`); check affected row count.
6. **Never expose** `phone`, `prn`, `local_guardian_id`, `password_hash` in generic selects; use explicit selectors per audience (`userPublicSelect`, `userContactSelect`, `userOwnProfileSelect`). See the exposure table in §6.5.
7. **EXPLAIN** any new query touching `listings` or `trades`; it must use an index at the 10k-row scale.
8. Counts for badges (notifications) use the partial unread index.

## 6. Source datasets and import (`pnpm import:students`)

### 6.1 Files
| File | Rows | Columns | Role |
|---|---|---|---|
| `dataset/student-profile.csv` | 66 | `Full Name`, `PRN`, `Roll No`, `Branch`, `Current Year`, `Batch`, `LG Name`, `College Name` | Profile data |
| `dataset/credentials.csv` | 66 | `Name`, `PRN`, `Password` | Institute-generated initial passwords (**secret**) |

Both files are UTF-8, comma-separated, LF line endings, no BOM, no quoted fields. The importer must still use a real CSV parser (BOM- and quote-safe) so future exports do not break it.

### 6.2 Observed data profile (supplied files)
- PRNs: 66 unique, all 9 digits, and **identical sets in both files**. Names in `credentials.csv` match `Full Name` for all 66 rows (case-insensitive).
- Roll numbers: 1–66, unique and contiguous.
- Single values across all rows: one branch (AIML), one year label (`Third Year (TY)`), one batch (`2024-2028`), one college.
- `LG Name`: only **2 distinct values** (35 and 31 students), so it is a faculty local guardian shared by a group, not a per-student record. That is why it is normalized into `local_guardians`.
- PRN prefixes: `241` (58 rows), `251` (6), `221` (1), `231` (1). The prefix is **not** a reliable join year (lateral entries and repeaters exist), so derive `join_year` from `Batch` only.
- Initial passwords: 11–22 characters, each containing an uppercase letter, a lowercase letter, a digit, and a symbol from `! # $ % & * @`. None contains the PRN, whitespace, a comma, or a quote.

### 6.3 Column mapping
| Source | Target | Transform |
|---|---|---|
| profile `Full Name` | `users.full_name` | trim, collapse spaces, keep verbatim |
| profile `PRN` | `users.prn` | trim; must match `^[0-9]{9}$`; parse as string |
| profile `Roll No` | `users.roll_no` | integer |
| profile `Branch` | `branches.code` + `branches.name` → `users.branch_id` | split `Name (CODE)`; upsert by code |
| profile `Current Year` | `users.year` | label → 1–4 (see §4) |
| profile `Batch` | `users.join_year`, `users.end_year` | split on `-` |
| profile `LG Name` | `local_guardians.name` → `users.local_guardian_id` | trim; upsert by name |
| profile `College Name` | `users.college_name` | verbatim |
| credentials `PRN` | join key to the profile row | must exist in both files |
| credentials `Name` | validation only (not stored) | must equal `Full Name`, case-insensitive |
| credentials `Password` | `users.password_hash` | argon2id; `must_change_password = true` |
| *(not in CSV)* | `phone`, `role`, `token_version`, lockout fields | `phone` stays null until onboarding; `role = 'student'` |

### 6.4 Import rules
1. **Validate everything before writing.** Abort if: the PRN sets differ (list PRNs missing on each side), a PRN or roll number is duplicated, a required cell is empty, a name does not match, or a year/batch/branch cell does not parse. The error report gives row number, PRN, and reason; it never prints a password.
2. **One transaction.** All rows apply or none do.
3. **Idempotent upsert on `prn`.** For an existing user, update only academic fields (`full_name`, `roll_no`, `branch_id`, `year`, `join_year`, `end_year`, `college_name`, `local_guardian_id`). **Never** overwrite `password_hash`, `must_change_password`, `phone`, `role`, or `token_version`. Initial passwords apply only to new PRNs.
4. **Password resets** are explicit: `pnpm import:students --reset-passwords <prn,...>` sets a new hash, `must_change_password = true`, bumps `token_version`, and writes an `audit_log` row.
5. **Yearly refresh.** `Current Year` is a snapshot; re-run the import each academic year to update `year`. Do not compute it from `join_year`.
6. **Admin bootstrap.** The CSV has no admins. Use `pnpm admin:promote <PRN>` (audited) to set `role = 'admin'`. The admin must still add a phone number.
7. **Secrets handling.** Keep `dataset/` in `.gitignore`. Do not upload `credentials.csv` to any hosted tool or commit it. Delete or encrypt it after the import. Logs and error output never contain password values.
8. **Post-import report:** users created / updated / unchanged, branches and guardians upserted, and a count by branch and year.

**Expected result for the supplied files:** 66 users, 1 branch (`AIML`), 2 local guardians, `must_change_password = true` and `phone = NULL` for all. Keep a small fixture CSV pair with the same shape for the import integration test.

### 6.5 Column exposure
| Column | Class | Visible to |
|---|---|---|
| `password_hash` | Secret | Nobody (never selected outside auth) |
| `phone` | Sensitive | Owner; trade counterparty after `meetup_confirmed`; admin (audited) |
| `prn` | Login identifier | Owner and admin only (never shown to other students) |
| `full_name`, `roll_no`, branch, `year` | Identity | Owner; trade counterparty after `meetup_confirmed`; admin |
| `college_name`, `join_year`, `end_year` | Low | Owner and admin |
| `local_guardian_id` | Low–medium | Owner (own profile) and admin; never in feeds or other users' views |

### 6.6 Data notes to confirm
- **College spelling:** the CSV says `R.C.Patil Institute of Technology Shirpur`, while these docs and the RCPIT branding use `R. C. Patel Institute of Technology`. The importer stores the CSV value verbatim. Decide which spelling the UI shows, and keep it in one constant if it differs from the CSV.
- **Name order:** names are UPPERCASE and surname first. Use a `formatName()` helper (title case) for display and never treat the first token as the first name.
- **Local guardian visibility:** this section shows it on the student's own profile. `PRD.md` (FR-PR2, D-06) and `AGENTS.md` currently say the guardian is never displayed, so those need syncing once you confirm.

## 7. Migrations
Follow `.agents/skills/db-migration/SKILL.md`. Summary: forward-only SQL migrations, one concern each, reviewed with `EXPLAIN` impact, tested on a copy, with a written rollback plan. Destructive changes use expand → migrate → contract across releases.

## 8. Retention
- Completed/cancelled trades: keep (purchase history).
- Notifications: delete after 60 days.
- Audit log: keep 12 months.
- Removed listings: soft-removed; images deleted from Cloudinary after 30 days.
