<div align="center">

<h1 align="center">CampX</h1>

<p align="center"><b>Buy, sell and pass down, only with students from your campus.</b></p>

<br>

**Sell your old stuff. Grab someone else's. Meet at a proper campus spot.**

![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-3ECF8E?logo=supabase&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-v4-06B6D4?logo=tailwindcss&logoColor=white)
![Powered by](https://img.shields.io/badge/powered%20by-chai%20%26%20deadlines-orange)

</div>

---

## 🤔 What is this?

You know how every semester someone posts *"selling my drafter, is anyone interested?"* in 14 different WhatsApp groups, and then 30 people reply *"price?"* and nobody actually buys it?

**CampX fixes that.** It is a small web app only for students of our college. You log in with your **PRN**, put your old stuff on the dashboard, and another student can **Grab** it. After that you both pick a meeting spot on campus, meet, exchange the item, and click two buttons. Done. No random uncles, no "is this still available?".

---

## 🛍️ What can you sell?

Almost anything a student actually needs (and has too many of):

<div align="center">
<img src="./.github/readme/items.svg" alt="Illustrated cards for books, headphones, calculators, electronics, hostel stuff and drafters" width="100%">
</div>

Categories in the app: **books, electronics, lab gear, stationery, hostel stuff, clothing and other.**
Yes, the calculator gets grabbed first. It always does.

---

## 🎬 How a deal works

<div align="center">
<img src="./.github/readme/grab-flow.svg" alt="The 5 steps of a CampX deal: list it, grab it, pick a spot, meet and pay, then both confirm" width="100%">
</div>

1. **List it.** Add photos, a price, and be honest about the scratches.
2. **Grab it.** One tap. The item disappears for everyone else.
3. **Pick a spot.** Choose one of the campus meeting spots (they have photos, so nobody gets lost) and a date and time. The seller accepts, or suggests one other time.
4. **Meet & pay.** Only now do you both see each other's phone number. Payment is between you two, outside the app.
5. **Received / Paid.** The buyer taps *Received*, the seller taps *Paid*. The item leaves the dashboard and shows up in your **Purchases** page.

### 🔘 The Grab button has two personalities

It is one button that changes its role:

| Who is looking | What the button says |
|---|---|
| Any other student, item is free | **Grab** |
| You, after grabbing it | **Leave** (the item goes back to the dashboard) |
| The seller | Edit / Manage |
| Everyone else, while it is grabbed | *nothing, the item is hidden* |

### 🧭 Life of a trade

```mermaid
stateDiagram-v2
    [*] --> available: listed
    available --> grabbed: Grab
    grabbed --> available: Leave / expires
    grabbed --> meetup_proposed: buyer picks spot + time
    meetup_proposed --> meetup_proposed: one counter offer
    meetup_proposed --> meetup_confirmed: seller accepts
    meetup_confirmed --> available: cancelled (reason needed)
    meetup_confirmed --> completed: Received + Paid
    meetup_confirmed --> disputed: only one side confirms
    completed --> [*]
```

Every status change goes through one file, `src/lib/trade-machine.ts`. If the UI tries something illegal, the server says no.

---

## ✨ Features

- **PRN login only.** No signup page. Passwords come from the institute, and you must change yours on first login.
- **Phone number is mandatory** for everyone, admins too.
- **Only 3 pages after login:** Dashboard, Purchases, Profile.
- **Photo uploads** straight to Cloudinary, compressed on your phone first.
- **Search, filters, price hint, similar items,** wishlist and a countdown on grabbed items.
- **Notifications bell** that quietly polls in the background.
- **Admin area:** meeting spots, reports, disputes, audit log and KPIs.
- **Works like an app.** Installable PWA, offline banner, light and dark theme.
- **Phone friendly.** Bottom tabs on mobile, sidebar on desktop.

---

## 🧰 Tech stack

| Part | What I used |
|---|---|
| Framework | Next.js 15 (App Router, Server Actions, Route Handlers), React 19 |
| Language | TypeScript with `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` |
| Styling | Tailwind CSS v4, theme tokens (light and dark), `lucide-react` |
| Database | PostgreSQL on Supabase, Prisma 6 |
| Auth | PRN + argon2id, JWT (`jose`) in an httpOnly cookie |
| Images | Cloudinary signed uploads |
| Rate limiting | Upstash Redis |
| Validation | Zod, one schema for client and server |
| Tests | Vitest, Testing Library, Playwright |
| CI | GitHub Actions |

---

## 🗺️ Rough map of the code

```text
src/
  app/            routes: login, onboarding, dashboard, listings/[id],
                  purchases, profile, admin, api (uploads, listings, trades,
                  notifications, cron)
  components/     UI pieces (ListingCard, GrabButton, SpotPicker ...)
  lib/
    services/     business logic
    db/           database access (repositories)
    mappers/      what each user is allowed to see
    trade-machine.ts   the only place that decides trade status changes
    authz.ts           who can do what
  middleware.ts   login + onboarding gate
prisma/           schema and migrations
scripts/          student import, admin promote
public/spots/     meeting spot photos
```

---

## 🚀 Run it on your laptop

You need Node.js, `pnpm`, and free accounts on Supabase, Cloudinary and Upstash.

```bash
git clone <your-repo-url>
cd campx
pnpm install
```

1. Create `.env.local` with the variables from the table below.
2. Put the two institute files in a `csv/` folder: `student-profile.csv` and `credentials.csv`.
   **Never commit this folder.** It has real passwords and it is already in `.gitignore`.
3. Set up the database and load the students:

```bash
pnpm prisma migrate dev     # create the tables
pnpm db:seed                # add meeting spots from public/spots/
pnpm import:students        # import students (safe to run twice)
pnpm admin:promote <PRN>    # make one student an admin
pnpm dev                    # open http://localhost:3000
```

After the import, delete `credentials.csv`. It has done its job.

### 🔑 Environment variables

| Variable | What it is |
|---|---|
| `DATABASE_URL` | Supabase pooled connection string |
| `DIRECT_URL` | Supabase direct connection (migrations only) |
| `JWT_SECRET` | Long random string for sessions |
| `CRON_SECRET` | Long random string that protects the cron routes |
| `CLOUDINARY_URL` | Preferred Cloudinary connection string for image uploads |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | Alternative Cloudinary credentials; ignored when `CLOUDINARY_URL` is set |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Rate limiting |
| `SENTRY_DSN` | Optional, error tracking |
| `APP_TIMEZONE` | `Asia/Kolkata` |

Secrets never get the `NEXT_PUBLIC_` prefix.

---

## 🧪 Checks before you push

```bash
pnpm lint         # zero warnings allowed
pnpm typecheck
pnpm test         # unit + component tests
pnpm test:e2e     # Playwright on desktop, tablet and mobile sizes
pnpm build
```

---

## ☁️ Deploying

I deploy on **Vercel** (free plan) with Supabase, Upstash and Cloudinary on their free tiers.

- Vercel's free plan runs cron jobs only **once a day**, so keep the daily ones (`price-stats`, `cleanup-uploads`) in `vercel.json`.
- Trigger `expire-trades` more often from a GitHub Actions schedule that calls the route with `Authorization: Bearer <CRON_SECRET>`.
- Run migrations and the student import from your own machine against the production database, not during the Vercel build.

---

## 🔒 Privacy and security

- Passwords are hashed with argon2id. Changing a password logs out the other sessions.
- 5 wrong tries lock the account for 15 minutes, and rate limits protect login and Grab.
- Your phone number is shown only to the other person in your trade, and only after the seller accepts the meetup.
- Your PRN is never shown to other students.
- Logs are scrubbed, so no phone numbers, passwords or tokens end up in them.
- Security headers (CSP, HSTS) are on.

---

## 🙋 FAQ

<details>
<summary><b>Can I grab my own listing?</b></summary>

Nice try. The server says no.
</details>

<details>
<summary><b>Two people hit Grab at the same moment. Who wins?</b></summary>

One of them. The other gets a polite "already grabbed". The database decides, not vibes.
</details>

<details>
<summary><b>I grabbed something and then ghosted the seller.</b></summary>

Grabs expire. After that the item goes back on the dashboard and the seller can breathe again. Also, please don't.
</details>

<details>
<summary><b>Why is there no in-app payment?</b></summary>

You are meeting in person anyway. Pay however you both like, then both of you confirm in the app.
</details>

<details>
<summary><b>Who can see my phone number?</b></summary>

Only the other student in your deal, and only after the meetup is confirmed.
</details>

<details>
<summary><b>I am not from RCPIT. Can I join?</b></summary>

Login needs an institute PRN, so no. Sorry, random uncles.
</details>

---

## 📚 Docs

The plan and the rules for this project live in the Markdown files in this repo:

| File | What is inside |
|---|---|
| `AGENTS.md` | Entry point: tech stack, commands, rules |
| `OBJECTIVES.md` | Goals, performance targets, non-goals |
| `ROLES.md` | Who can do what |
| `PRD.md` | User stories and acceptance criteria |
| `SYSTEM_ARCHITECTURE.md` | How the parts talk to each other |
| `DATABASE.md` | Tables, indexes, CSV import rules |
| `DESIGN.md` | Colors, components, accessibility |
| `PHASES.md` | Build roadmap with checklists |

---

<div align="center">

Made by a student, for students. 🎓

*If this saved you from one more "price?" message, drop a ⭐*

</div>
