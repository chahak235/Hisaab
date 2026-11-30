# API

Base: same origin, JSON. Auth: `hisaab_token` httpOnly cookie (or `Authorization: Bearer <jwt>`). Errors: `{ "error": "code" }`.

| Method & path | Role | Body / query | Returns |
|---|---|---|---|
| GET `/api/health` | public | | `{ok:true}` |
| GET `/api/config` | public | | `{groq, languages, version}` |
| POST `/api/auth/signup` | public | `{name, phone, pin, lang}` | 201 `{user}` + cookie |
| POST `/api/auth/login` | public | `{phone, pin}` | `{user}` + cookie · 401 wrong · 429 locked |
| POST `/api/auth/demo` | public | `{as: "worker"|"certifier"|"admin"}` | `{user}` + cookie |
| POST `/api/auth/logout` | any | | clears cookie |
| GET `/api/auth/me` | logged in | | `{user}` |
| POST `/api/me/lang` | logged in | `{lang}` | `{ok}` |
| GET `/api/summary` | worker, admin | | `{total_due, days, days_needed, trust, dues[], chain, by_contractor[], speak}` |
| GET `/api/entries` | worker, admin | `?contractor=<id>` | `{entries[], chain}` newest first |
| POST `/api/entries` | worker | `{draft, transcript, lang, lat, lng, corrects_id}` | 201 `{entry:{id,hash,geo_match}, speak}` |
| GET `/api/chain` | logged in | | `{ok, count, head}` or `{ok:false, brokenAt}` |
| POST `/api/voice/transcribe` | logged in | raw audio body, `?lang=` | `{text}` · 503 `key_not_set` |
| POST `/api/voice/understand` | worker | `{text, lang, stage, draft, ask_field}` | see below |
| POST `/api/shares` | worker | `{audience}` | 201 `{token, link, whatsapp, expires_at}` |
| GET `/api/certify/:token` | public (token) | | record for the certifier (no transcripts) |
| POST `/api/certify/:token/verify` | certifier, admin | `{note}` | `{verified_at}` |
| GET `/api/admin/users` | admin | | `{users[]}` |
| GET `/api/admin/audit` | admin | | `{audit[]}` |

## `/api/voice/understand`
`stage`: `new` (default), `answer` (with `ask_field`), `confirm` (with `draft`).

Responses (`action`):
- `ask`: `{ask_field, speak, draft}`, one missing or suspicious field
- `confirm`: `{speak, draft, due, changed?}`, read this back
- `save`: `{draft}`, the worker said yes; client then POSTs `/api/entries`
- `answer`: `{speak, data}`, a question like dues or days
- `share`: open the share sheet
- `retry`: `{speak}`, didn't understand
`engine` tells you `rules` or `ai+rules`.

Example:
```bash
curl -c c.txt -X POST localhost:3000/api/auth/demo -d '{}'
curl -b c.txt -X POST localhost:3000/api/voice/understand -d '{"text":"Aaj Sharma ji 9 se 6, 700 bola, 500 mile","lang":"hi"}'
```
