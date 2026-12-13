# PRD.md — Product Requirements

Priority key: **P0** = must ship in v1 · **P1** = should ship · **P2** = nice to have.

## 1. Personas
- **Student seller:** wants to clear out books/gear quickly and safely.
- **Student buyer:** wants cheap, nearby, trustworthy items.
- **Admin:** keeps the platform safe and spots/lists up to date.

## 2. User stories
| ID | Story | Priority |
|---|---|---|
| US-01 | As a student, I log in with my PRN and the institute password so I can access CampX. | P0 |
| US-02 | As a first-time user, I must set a new password before using the app. | P0 |
| US-03 | As any user (including admin), I must add a phone number before using the app. | P0 |
| US-04 | As a seller, I list a product with photos, title, description, category, condition, and price. | P0 |
| US-05 | As a buyer, I browse, search, and filter available products on the dashboard. | P0 |
| US-06 | As a buyer, I press **Grab** to reserve a product; it disappears for everyone else. | P0 |
| US-07 | As a buyer, I press **Leave** to release the product back to the dashboard. | P0 |
| US-08 | As a buyer, I choose one of the 4 meeting spots (shown as images) and propose a date/time. | P0 |
| US-09 | As a seller, I accept or counter the proposed meetup. | P0 |
| US-10 | As both parties, after acceptance we see each other's contact details. | P0 |
| US-11 | As a buyer, I tap **Received**; as a seller, I tap **Paid** once the exchange and payment are done. | P0 |
| US-12 | As a buyer, I see all my past and active purchases with seller info and product details. | P0 |
| US-13 | As a user, I edit my profile (phone, display details) and change my password. | P0 |
| US-14 | As a user, I get in-app notifications about grabs, proposals, acceptances, and completions. | P1 |
| US-15 | As a buyer, I see "similar items" and a price hint on a listing. | P1 |
| US-16 | As a user, I can save items to a wishlist. | P2 |
| US-17 | As a user, I can report a listing. | P1 |
| US-18 | As an admin, I manage meeting spots (add/edit/disable, image, name). | P0 |
| US-19 | As an admin, I review reports, resolve disputes, and remove listings. | P1 |
| US-20 | As a user, I rate the other party after a completed trade. | P2 |

## 3. Functional requirements

### 3.1 Authentication and onboarding
- **FR-A1** Login accepts only PRN + password. Generic error on failure ("Invalid PRN or password").
- **FR-A2** Initial passwords come from the institute CSV; they are hashed at import and never stored in plaintext.
- **FR-A3** Users with `must_change_password = true` are redirected to `/onboarding/password` until changed. New password: ≥ 8 chars, differs from old, does not contain the PRN.
- **FR-A4** Users with `phone = null` are redirected to `/onboarding/phone` until set. Format: Indian mobile, 10 digits starting 6–9, stored normalized (`+91XXXXXXXXXX`).
- **FR-A5** 5 failed logins lock the PRN for 15 minutes; IP + PRN rate limits apply.
- **FR-A6** Changing the password increments `token_version`, invalidating other sessions.

### 3.2 Listings
- **FR-L1** Fields: title (3–80), description (≤ 1000), category (enum), condition (new / like-new / good / fair), price (₹0–₹1,00,000, integer), 1–5 images.
- **FR-L2** Images upload straight to Cloudinary via server-signed params; only the `public_id` + URL are stored.
- **FR-L3** Dashboard shows only `status = available`, newest first, cursor-paginated.
- **FR-L4** Sellers can edit/remove only while the listing is `available`.
- **FR-L5** Search by title (substring/trigram); filter by category and price range.

### 3.3 Grab / Leave
- **FR-G1** One button whose label/role depends on state: Grab (available, not own) → Leave (own active grab). Sellers see Edit/Remove instead.
- **FR-G2** Grab is atomic: exactly one user wins a simultaneous grab; losers see "Already grabbed".
- **FR-G3** A grabbed listing is hidden from all feeds except for buyer, seller, and admin.
- **FR-G4** Leave before `meetup_confirmed` frees the listing immediately.
- **FR-G5** A user may hold at most 3 active grabs.
- **FR-G6** A grab expires 24 h after creation if no meetup proposal is sent; the listing is re-listed and both parties notified.

### 3.4 Meetup
- **FR-M1** Spot picker shows exactly the admin-active spots as image cards with the location name.
- **FR-M2** Buyer proposes spot + date + time. Allowed window: next 7 days, 08:00–18:00 campus time. (Default; see D-02.)
- **FR-M3** Seller can accept, or counter with a different time/spot (one counter round, then accept/decline). A proposal unanswered for 24 h expires the trade.
- **FR-M4** On acceptance, status becomes `meetup_confirmed`, and each party can see the other's name, phone, roll no, branch/year. Guardian name is **never** shown.
- **FR-M5** Either party can cancel after confirmation with a mandatory reason; the listing is re-listed and both parties notified.

### 3.5 Completion
- **FR-C1** After `meet_at`, buyer sees **Received**, seller sees **Paid**. Each press is timestamped and irreversible.
- **FR-C2** When both are set, the trade becomes `completed`, the listing becomes `sold`, and it is removed from the dashboard permanently.
- **FR-C3** If only one confirmation exists 72 h after `meet_at`, the trade becomes `disputed` and the admin is notified. The listing stays locked.

### 3.6 Purchases page
- **FR-P1** Tabs: **Active** and **History**.
- **FR-P2** Each card: product images, title, price, seller name, spot, date/time, status, and seller phone (only if `meetup_confirmed` or later).
- **FR-P3** A seller sees the equivalent view for items they sold under the same page (a "Sales" tab).

### 3.7 Profile
- **FR-PR1** Shows name, PRN, roll no, branch, year, college, join/end year (read-only, from CSV).
- **FR-PR2** Editable: phone, password. Guardian name is stored but not displayed anywhere in the UI.

### 3.8 Admin
- **FR-AD1** CRUD on meeting spots (image via Cloudinary). Minimum 1 active spot; the picker is designed for 4.
- **FR-AD2** Reports queue, listing takedown, dispute resolution (force-complete or cancel with note).
- **FR-AD3** Read-only audit log view.

### 3.9 Helper components (P1/P2)
- Live search, category chips, similar items, price hint (median of completed trades in the same category), countdown chip on grabbed items, notification bell, wishlist, skeleton loaders, empty states, PWA install prompt, QR handover confirm (P2).

## 4. Edge cases
| Case | Expected behavior |
|---|---|
| Two users Grab simultaneously | One succeeds; other gets a clear message and the card disappears |
| Seller removes listing as buyer grabs | Removal blocked once reserved |
| Buyer grabs own listing | Rejected server-side |
| Buyer is at the 3-grab cap | Grab rejected with explanation |
| Buyer never proposes a meetup | Auto-expire at 24 h; listing re-listed |
| Proposed time in the past or outside window | Validation error |
| Spot disabled by admin after proposal | Trade stays valid; picker excludes it for new proposals |
| User tries phone-reveal API before confirmation | 403 |
| Image upload fails midway | Listing not created; user can retry; orphaned Cloudinary assets cleaned by job |
| User logs in after password reset by admin | `must_change_password` flow runs again |
| Duplicate PRN in CSV | Import fails with a report; nothing partially applied |
| Network drop on Received/Paid tap | Idempotent endpoint; safe to retry |

## 5. Acceptance criteria (representative)
- **AC-01 (US-02):** *Given* `must_change_password = true`, *when* the user requests `/dashboard`, *then* they are redirected to `/onboarding/password` and cannot reach any other app route.
- **AC-02 (US-03):** *Given* no phone, *when* the user submits an invalid number, *then* the form shows an error and the profile is unchanged.
- **AC-03 (US-06, FR-G2):** *Given* 20 concurrent Grab requests for one listing, *then* exactly one trade exists and 19 requests receive `409 ALREADY_GRABBED`.
- **AC-04 (FR-G3):** *Given* a grabbed listing, *then* it does not appear in any other student's feed, search, or "similar items".
- **AC-05 (FR-M4):** *Given* status `meetup_proposed`, *then* neither party's phone appears in any API response; *after* `meetup_confirmed`, both do.
- **AC-06 (FR-C2):** *Given* buyer pressed Received and seller pressed Paid, *then* the listing is `sold`, absent from the dashboard, and present in both users' history.
- **AC-07 (FR-G6):** *Given* a grab with no proposal for 24 h, *then* the cron job sets the trade to `expired` and the listing to `available`.
- **AC-08 (Responsive):** Dashboard, Purchases, and Profile render without horizontal scroll at 360 px and 1440 px widths.

## 6. Feature priorities (release plan)
- **v1.0 (P0):** US-01 to US-13, US-18.
- **v1.1 (P1):** US-14, US-15, US-17, US-19.
- **v1.2 (P2):** US-16, US-20, QR handover, PWA polish.

## 7. Out of scope
See `OBJECTIVES.md` §4.

## 8. Analytics (privacy-light)
Count events only (no personal data): onboarding_completed, listing_created, grab, leave, meetup_confirmed, trade_completed, trade_expired.

## 9. Decisions & Assumptions
| ID | Decision / Assumption | Status |
|---|---|---|
| D-01 | **Buyer proposes** spot + time; seller accepts or counters once. (Alternative: seller publishes slots.) | Assumed — confirm with product owner |
| D-02 | Meetup window: next 7 days, 08:00–18:00 IST | Assumed |
| D-03 | Grab expiry 24 h; proposal response expiry 24 h; completion dispute after 72 h | Assumed |
| D-04 | Max 3 active grabs per user | Assumed |
| D-05 | Payment is entirely off-platform | Decided |
| D-06 | Guardian name stored, never displayed or exposed | Decided |
| D-07 | PWA instead of native app for v1 | Decided |
