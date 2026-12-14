# SYSTEM_ARCHITECTURE.md

## 1. High-level view
```
 Browser (mobile / desktop, PWA)
        │  HTTPS
        ▼
 Next.js on Vercel ───────────────────────────────┐
  ├─ Server Components (read paths, SSR)          │
  ├─ Server Actions / Route Handlers (mutations)  │
  ├─ middleware.ts (session + onboarding gate)    │
  └─ Cron route handlers (/api/cron/*)            │
        │                │               │        │
        ▼                ▼               ▼        ▼
   PostgreSQL        Cloudinary      Upstash    Sentry
  (Prisma, TX)   (signed uploads,   (rate limit) (errors)
                  image delivery)
```
The browser uploads images **directly** to Cloudinary using a signature minted by the server. Images never pass through our server.

## 2. Layering and boundaries
| Layer | Location | May depend on | Must not |
|---|---|---|---|
| UI | `src/app/**`, `src/components/**` | services (via actions/fetchers), validators | touch Prisma, contain business rules |
| Actions / Handlers | `src/app/**/actions.ts`, `src/app/api/**` | services, authz, validators | contain SQL or multi-step logic |
| Services (domain) | `src/lib/services/*` | repositories, trade-machine, authz | import from UI |
| Trade machine | `src/lib/trade-machine.ts` | pure types only | do I/O |
| Repositories | `src/lib/db/*` | Prisma | contain business rules |
| Integrations | `src/lib/cloudinary.ts`, `src/lib/ratelimit.ts` | env | leak secrets to client |

Dependencies point **downward only**.

## 3. Request flows

### 3.1 Login
1. `POST /login` (server action) → rate-limit by IP and PRN → look up user → verify argon2id hash.
2. On success, sign JWT `{sub, role, tv}` (`tv` = `token_version`), set httpOnly, Secure, SameSite=Lax cookie, 8 h expiry.
3. `middleware.ts` verifies the JWT on each request and applies the onboarding gate (password → phone → app).

### 3.2 Create listing
1. Client requests `POST /api/uploads/sign` (authed, rate-limited) → server returns signed Cloudinary params (folder `campx/listings`, size/type limits).
2. Client compresses and uploads each image to Cloudinary, receives `public_id` + `secure_url`.
3. Client calls `createListing` with Zod-validated data + image refs; server verifies the `public_id` prefix, then inserts listing + images in one transaction.

### 3.3 Grab (critical path)
```
BEGIN;
  UPDATE listings SET status='reserved', version=version+1
   WHERE id=$1 AND status='available' AND seller_id <> $me;   -- 0 rows → 409
  -- check active-grab cap for $me (count active trades) → 429/422 if ≥ 3
  INSERT INTO trades (listing_id, buyer_id, seller_id, status, expires_at)
   VALUES ($1,$me,<seller>,'grabbed', now()+interval '24 hours');
  INSERT INTO notifications (...seller...);
COMMIT;
```
The partial unique index (`one_active_trade_per_listing`) is the final safety net.

### 3.4 Leave
Transaction: set trade `cancelled` (only allowed from `grabbed|meetup_proposed`, or `meetup_confirmed` with a reason), set listing `available`, notify seller.

### 3.5 Meetup
`proposeMeetup` → `acceptMeetup` / `counterMeetup` → `confirmed`. Each transition is validated by `trade-machine.ts` (`canTransition(trade, action, actor)`).

### 3.6 Completion
`confirmReceived` (buyer) and `confirmPaid` (seller) each set a timestamp idempotently. When both exist within the same transaction → `completed` + listing `sold`.

## 4. Trade state machine
| From | Action (actor) | To |
|---|---|---|
| — | grab (student) | grabbed |
| grabbed | propose (buyer) | meetup_proposed |
| grabbed | leave (buyer) / expire (system) | cancelled / expired |
| meetup_proposed | accept (counterparty) | meetup_confirmed |
| meetup_proposed | counter (counterparty, once) | meetup_proposed |
| meetup_proposed | leave / expire | cancelled / expired |
| meetup_confirmed | cancel(+reason) (either) | cancelled |
| meetup_confirmed | received + paid | completed |
| meetup_confirmed | one confirm + 72 h after meet_at | disputed |
| disputed | admin resolve | completed / cancelled |

Active statuses (listing locked): `grabbed, meetup_proposed, meetup_confirmed, disputed`.

## 5. API contracts
Mutations use Server Actions; where a REST endpoint is needed (uploads, cron, polling), use Route Handlers. All responses share one envelope.

```ts
type Ok<T>  = { ok: true;  data: T }
type Err    = { ok: false; error: { code: ErrorCode; message: string; fields?: Record<string,string> } }
```

| Endpoint / Action | Method | Auth | Body → Response | Errors |
|---|---|---|---|---|
| `login` | action | – | `{prn,password}` → `{mustChangePassword, needsPhone}` | `INVALID_CREDENTIALS`, `LOCKED`, `RATE_LIMITED` |
| `changePassword` | action | user | `{current,new}` → `{}` | `WEAK_PASSWORD`, `INVALID_CREDENTIALS` |
| `setPhone` | action | user | `{phone}` → `{}` | `VALIDATION` |
| `/api/uploads/sign` | POST | user | `{}` → signed params | `RATE_LIMITED` |
| `createListing` | action | user | listing + image refs → `{id}` | `VALIDATION`, `FORBIDDEN` |
| `GET /api/listings` | GET | user | `?cursor&q&category&min&max` → `{items,nextCursor}` | – |
| `grab` | action | user | `{listingId}` → `{tradeId}` | `ALREADY_GRABBED`, `GRAB_LIMIT`, `OWN_LISTING` |
| `leave` | action | buyer | `{tradeId, reason?}` → `{}` | `INVALID_TRANSITION` |
| `proposeMeetup` | action | buyer | `{tradeId, spotId, meetAt}` → `{}` | `VALIDATION`, `INVALID_TRANSITION` |
| `respondMeetup` | action | seller | `{tradeId, accept \| counter}` → `{}` | `INVALID_TRANSITION` |
| `confirmReceived` / `confirmPaid` | action | buyer / seller | `{tradeId}` → `{status}` | `INVALID_TRANSITION` |
| `GET /api/trades` | GET | user | `?tab=active\|history\|sales` → trades (phone only if allowed) | – |
| `GET /api/notifications` | GET | user | `?after` → items | – |
| `/api/cron/expire-trades` | GET | cron secret | → `{expired:n}` | `UNAUTHORIZED` |
| `/api/cron/cleanup-uploads` | GET | cron secret | → `{deleted:n}` | `UNAUTHORIZED` |

**Serialization rule:** DTOs are built by explicit mapper functions (`toListingCard`, `toTradeView(viewer)`), never by returning raw Prisma rows. `toTradeView` includes counterparty phone **only** when `canSeePhone(viewer, trade)` is true.

## 6. Caching strategy
| Data | Strategy |
|---|---|
| Meeting spots, categories | `unstable_cache` with tags `spots`, `categories`; revalidate on admin change |
| Dashboard feed | Per-request dynamic (it is user- and state-dependent); cursor-paginated; short client cache via SWR/React Query (`staleTime` 15 s) |
| Listing detail | Dynamic; images cached by Cloudinary CDN |
| Trade state, notifications | `no-store`; poll every 20–30 s while the tab is visible |
| Static assets | Immutable, hashed (Next default) |
| Price hint | Computed daily by cron into a small table (`price_stats`) |

After any mutation, call `revalidateTag`/`revalidatePath` for affected views.

## 7. Error-handling patterns
- Services return typed `Result` objects for expected failures; **throw only for bugs/infra failures**.
- Map errors at the boundary to the envelope above with stable `code`s; never leak stack traces or SQL.
- Global `error.tsx` + route-level `error.tsx` for UI; `not-found.tsx` for 404.
- Log structured JSON (`requestId`, `userId`, `code`) to Sentry/console; **never** log passwords, tokens, or phone numbers.
- Idempotency: `confirmReceived`, `confirmPaid`, and `leave` are safe to retry.

## 8. Scalability and reliability rules
- Stay stateless: no in-memory sessions or locks; use the DB as the source of truth for concurrency.
- Pool connections (Neon pooler / Prisma Accelerate or pgbouncer); keep transactions short.
- Every list endpoint is cursor-paginated (max page size 50).
- Background work only via cron-triggered idempotent handlers.
- Feature flags via env for experimental components (suggestions, QR).
- Backups: daily DB snapshot (provider-managed); Cloudinary assets are recoverable from DB references.

## 9. Environment variables
`DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, either `CLOUDINARY_URL` or the individual `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` values, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `CRON_SECRET`, `SENTRY_DSN`, and `APP_TIMEZONE=Asia/Kolkata`. When both Cloudinary formats are set, `CLOUDINARY_URL` is authoritative. Only public values may reach the client; secrets are validated at boot with Zod (`src/lib/env.ts`).

## 10. Directory layout
```
src/
  app/
    (auth)/login/  onboarding/password/  onboarding/phone/
    (app)/dashboard/  purchases/  profile/
    admin/ spots/ reports/ disputes/ audit/
    api/ uploads/sign  listings  trades  notifications  cron/*
  components/ ui/  listing-card/  grab-button/  spot-picker/  trade-timeline/  notification-bell/
  lib/ auth.ts  authz.ts  env.ts  trade-machine.ts  cloudinary.ts  ratelimit.ts
       services/  db/  validators/  mappers/
  middleware.ts
prisma/ schema.prisma  migrations/  seed.ts
scripts/ import-students.ts
tests/ unit/  integration/  e2e/
```
