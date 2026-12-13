-- Phase 6: Wishlist items (P2) and privacy-light KPI count events (PRD §8)

CREATE TABLE wishlist_items (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, listing_id)
);

CREATE INDEX wishlist_user_idx ON wishlist_items (user_id, created_at DESC);

CREATE TABLE kpi_events (
  id         bigserial PRIMARY KEY,
  event_type text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX kpi_events_type_created_idx ON kpi_events (event_type, created_at DESC);
