-- CampX initial schema + raw-SQL constraints and indexes (DATABASE.md §2–§3)

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TYPE user_role      AS ENUM ('student', 'admin');
CREATE TYPE listing_status AS ENUM ('available', 'reserved', 'sold', 'removed');
CREATE TYPE item_condition AS ENUM ('new', 'like_new', 'good', 'fair');
CREATE TYPE item_category  AS ENUM ('books', 'electronics', 'lab_gear', 'stationery', 'hostel', 'clothing', 'other');
CREATE TYPE trade_status   AS ENUM (
  'grabbed',
  'meetup_proposed',
  'meetup_confirmed',
  'completed',
  'cancelled',
  'expired',
  'disputed'
);

CREATE TABLE branches (
  id   smallserial PRIMARY KEY,
  code text NOT NULL UNIQUE,
  name text NOT NULL
);

CREATE TABLE local_guardians (
  id   smallserial PRIMARY KEY,
  name text NOT NULL UNIQUE
);

CREATE TABLE users (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prn                  text NOT NULL UNIQUE CHECK (prn ~ '^[0-9]{9}$'),
  full_name            text NOT NULL,
  roll_no              smallint NOT NULL CHECK (roll_no > 0),
  branch_id            smallint NOT NULL REFERENCES branches(id),
  year                 smallint NOT NULL CHECK (year BETWEEN 1 AND 4),
  join_year            smallint NOT NULL,
  end_year             smallint NOT NULL CHECK (end_year > join_year),
  college_name         text NOT NULL,
  local_guardian_id    smallint REFERENCES local_guardians(id),
  phone                text UNIQUE CHECK (phone ~ '^\+91[6-9][0-9]{9}$'),
  password_hash        text NOT NULL,
  must_change_password boolean NOT NULL DEFAULT true,
  token_version        integer NOT NULL DEFAULT 0,
  failed_logins        smallint NOT NULL DEFAULT 0,
  locked_until         timestamptz,
  role                 user_role NOT NULL DEFAULT 'student',
  is_active            boolean NOT NULL DEFAULT true,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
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
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL UNIQUE,
  image_url  text NOT NULL,
  sort_order smallint NOT NULL DEFAULT 0,
  is_active  boolean NOT NULL DEFAULT true
);

CREATE TABLE trades (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id        uuid NOT NULL REFERENCES listings(id),
  buyer_id          uuid NOT NULL REFERENCES users(id),
  seller_id         uuid NOT NULL REFERENCES users(id),
  status            trade_status NOT NULL DEFAULT 'grabbed',
  spot_id           uuid REFERENCES meeting_spots(id),
  meet_at           timestamptz,
  proposed_by       uuid REFERENCES users(id),
  counter_used      boolean NOT NULL DEFAULT false,
  buyer_received_at timestamptz,
  seller_paid_at    timestamptz,
  cancel_reason     text,
  expires_at        timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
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
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id  uuid NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES users(id),
  reason      text NOT NULL CHECK (char_length(reason) BETWEEN 5 AND 500),
  status      text NOT NULL DEFAULT 'open',
  created_at  timestamptz NOT NULL DEFAULT now(),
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

CREATE TABLE price_stats (
  category   item_category PRIMARY KEY,
  median     integer NOT NULL,
  p25        integer NOT NULL,
  p75        integer NOT NULL,
  sample     integer NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Critical constraints and indexes
CREATE UNIQUE INDEX one_active_trade_per_listing
  ON trades (listing_id)
  WHERE status IN ('grabbed', 'meetup_proposed', 'meetup_confirmed', 'disputed');

CREATE INDEX listings_feed_idx
  ON listings (created_at DESC, id DESC)
  WHERE status = 'available';

CREATE INDEX listings_category_idx
  ON listings (category, created_at DESC)
  WHERE status = 'available';

CREATE INDEX listings_seller_idx ON listings (seller_id, created_at DESC);
CREATE INDEX listings_title_trgm ON listings USING gin (title gin_trgm_ops);

CREATE INDEX trades_buyer_idx  ON trades (buyer_id, created_at DESC);
CREATE INDEX trades_seller_idx ON trades (seller_id, created_at DESC);
CREATE INDEX trades_active_expiry_idx
  ON trades (expires_at)
  WHERE status IN ('grabbed', 'meetup_proposed');

CREATE INDEX notifications_user_idx ON notifications (user_id, created_at DESC);
CREATE INDEX notifications_unread_idx ON notifications (user_id) WHERE read_at IS NULL;

CREATE INDEX users_class_idx    ON users (branch_id, join_year, roll_no);
CREATE INDEX users_guardian_idx ON users (local_guardian_id);
