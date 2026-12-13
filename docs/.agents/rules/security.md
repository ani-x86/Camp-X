# Rule: Security

Treat every input as hostile and every response as potentially public. Review this file on every auth, upload, trade, or admin change.

## Authentication and sessions
- Passwords hashed with **argon2id** (or bcrypt cost ≥ 12). Never log or return hashes or plaintext.
- Login errors are generic ("Invalid PRN or password"); response time should not reveal whether a PRN exists.
- Lock for 15 min after 5 failures; rate-limit by IP **and** PRN (Upstash).
- Session = signed JWT (`jose`, HS256 or better) in an **httpOnly, Secure, SameSite=Lax** cookie, 8 h expiry, carrying `sub`, `role`, `tv`. Reject if `tv` ≠ `users.token_version`. Bump `token_version` on password change.
- Enforce the onboarding gate (password → phone) in middleware **and** re-check in server actions.
- Re-validate the user (`is_active`) on sensitive actions.

## Authorization
- Authorize **server-side on every request** using `lib/authz.ts`. Never trust client-provided roles, ids, or prices.
- Check ownership/participation on every trade or listing mutation (IDOR protection): the actor must be the buyer, seller, or admin as defined in `ROLES.md`.
- Phone reveal only through `toTradeView(viewer)` after `meetup_confirmed`; admin reveals are audited.

## Input validation and output encoding
- Validate every input with Zod at the boundary (type, length, enum, range). Reject unknown keys (`.strict()`).
- Use Prisma parameterized queries; **no string-built SQL**. Raw SQL uses tagged templates only.
- React escapes output by default; **never** use `dangerouslySetInnerHTML` with user content.
- Normalize and strip control characters from text fields; limit lengths.
- Validate redirect targets against an allowlist (no open redirects).

## Secrets and configuration
- Secrets only in environment variables, validated at boot (`env.ts`). Never commit `.env*`, the student CSV, or API keys. Never prefix secrets with `NEXT_PUBLIC_`.
- Cloudinary `API_SECRET` stays server-side; uploads use short-lived signatures limited to folder, type, and size.
- Cron endpoints require `Authorization: Bearer $CRON_SECRET`.
- Rotate secrets on suspected exposure; document in the runbook.

## Uploads
- Accept jpg/png/webp only; ≤ 1 MB after compression (enforced by Cloudinary preset **and** server check of returned metadata).
- Verify `public_id` prefix on create; do not trust client URLs without matching the public_id.
- Strip EXIF/GPS data (Cloudinary transformation) to protect location privacy.

## Web hardening
- Security headers: `Content-Security-Policy` (self + Cloudinary + Sentry), `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera only if QR feature is enabled), `frame-ancestors 'none'`.
- CSRF: use Server Actions (built-in origin checks) and SameSite cookies; verify `Origin` on any custom POST handler.
- Rate-limit Grab, upload-sign, report, and login endpoints.

## Privacy and data protection
- Collect minimum data. `guardian_name` and `phone` are sensitive: no logging, no analytics, no exposure in feeds, errors, or URLs.
- Follow retention in `DATABASE.md` §8. Provide an admin process to delete a user's personal data on institute request.
- Logs and Sentry events must scrub PRN, phone, and tokens.

## Dependency and supply-chain safety
- Pin versions with a lockfile; install with `pnpm install --frozen-lockfile` in CI.
- Run `pnpm audit` and Dependabot/Renovate weekly; no known critical/high vulnerabilities at phase gates.
- Add dependencies only when necessary; prefer well-maintained, widely used packages; review install scripts and licenses.

## Security checklist for PRs touching sensitive areas
- [ ] Authz check present and tested for each role
- [ ] Zod schema covers every input
- [ ] No private field in any response/DTO
- [ ] Rate limit applied where abusable
- [ ] No secret/PII in logs
