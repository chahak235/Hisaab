# Auth: login, JWT, roles

## Login
- **Phone (10 digits) + 4-digit PIN.** A PIN is easier than a password for low-literacy users and can be set by a helper at a union desk.
- PINs are stored as `salt:scrypt(pin, salt)`; compared with `timingSafeEqual`.
- **Lockout:** 5 wrong PINs within 15 minutes lock that phone number for 15 minutes (HTTP 429). In-memory; resets on restart.
- **Demo login** (`/api/auth/demo`) signs in as fictional seeded users so judges can try it instantly.

## Tokens (JWT, HS256)
- Payload: `{sub: userId, role, name, iat, exp}`; lifetime 30 days so workers rarely log in again.
- Signed with `JWT_SECRET`. If it's not set, a random secret is generated at start (everyone is logged out on restart). Set a long random value in production.
- Only `alg: HS256` is accepted; signature checked in constant time; expiry enforced.
- Sent as an **httpOnly, SameSite=Lax** cookie `hisaab_token` (add `Secure` with `COOKIE_SECURE=1` behind HTTPS). `Authorization: Bearer` also works for API clients.

## Roles
| Role | Can |
|---|---|
| worker | log entries, see own summary/ledger, ask by voice, create share links |
| certifier | open shared records, mark them reviewed |
| admin | list users, read the audit log, read summaries |
Shared records (`/c/<token>`) are viewable by anyone with the link (that's the point of sharing), but only certifiers/admins can mark them reviewed. Tokens are random and expire after 30 days; no personal data is in the URL.

## Audit log
Signups, logins, failed logins, saved entries, share creation and verification are written to `audit_log`.

## Not yet
OTP by SMS, PIN reset via a helper, per-union certifier accounts, refresh-token rotation. See ROADMAP.
