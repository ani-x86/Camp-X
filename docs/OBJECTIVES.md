# OBJECTIVES.md

## 1. Product goal
Give RCPIT students a trusted, fast, mobile-friendly way to pass items down to each other on campus, with a safe, structured hand-off, and no accounts for outsiders.

## 2. Success metrics (KPIs)
| KPI | Target (first 90 days after pilot) |
|---|---|
| Onboarding completion (first login → password changed + phone added) | ≥ 90% |
| Listings created per active seller | ≥ 2 |
| Grab → completed trade conversion | ≥ 50% |
| Median time from Grab to confirmed meetup | ≤ 24 h |
| Expired/abandoned grabs | ≤ 15% of grabs |
| Disputes requiring admin action | ≤ 3% of trades |
| Reported listings resolved by admin within 48 h | ≥ 95% |
| Weekly active users / enrolled users | ≥ 40% |

## 3. Performance and optimization targets
Measured on a mid-range Android phone, throttled 4G, unless stated.
| Area | Budget |
|---|---|
| Largest Contentful Paint (dashboard) | ≤ 2.5 s |
| Interaction to Next Paint | ≤ 200 ms |
| Cumulative Layout Shift | ≤ 0.1 |
| Initial JS per route (gzip) | ≤ 150 KB; shared chunk ≤ 100 KB |
| API p95 latency | ≤ 300 ms; Grab/Leave ≤ 200 ms |
| DB queries per page render | ≤ 5, no N+1 |
| Listing image delivery | Cloudinary `f_auto,q_auto`, responsive `w_` sizes, lazy-loaded below the fold |
| Uploaded image (client-side, pre-upload) | Compressed to ≤ 1 MB, max 1600 px longest edge |
| Server memory | No unbounded in-memory lists; paginate everything (cursor, page size 20) |
| Lighthouse (mobile) | Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95 |

## 4. Non-goals (v1)
- In-app payments, wallets, UPI collection, or escrow.
- In-app chat or messaging (contact is via phone after meetup confirmation).
- Public signup or non-RCPIT users.
- Native Android/iOS apps (ship a responsive, installable PWA instead).
- Delivery or shipping.
- Email/SMS notifications (in-app notifications only; revisit later).
- Auctions, bidding, or negotiation tools.

## 5. Constraints
- **Identity source of truth** is the institute-provided student CSV. CampX never creates accounts outside it.
- **Scale assumption:** ≤ 2,000 users, ≤ 500 concurrent listings. Design for this; do not over-engineer for more.
- **Budget:** free/low-tier hosting (Vercel, Neon/Supabase, Cloudinary free, Upstash free). Avoid architecture that needs paid infrastructure.
- **Privacy:** phone numbers and guardian names are sensitive personal data; follow India's DPDP Act principles (minimal collection, purpose limitation, no exposure beyond need).
- **Safety:** meetups only at admin-approved public campus spots.
- **Team:** small student team; favor boring, well-documented technology and simple code.
