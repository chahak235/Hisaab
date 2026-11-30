# Architecture

One Node 22 process. No npm dependencies, no build step. SQLite via the built-in `node:sqlite`.

```
 Phone browser (PWA)                         Node server (server.js)
 ┌──────────────────────────┐                ┌─────────────────────────────────────────┐
 │ hold-to-talk mic          │  audio (Groq)  │ /api/voice/transcribe → src/groq.js      │──► Groq Whisper (optional)
 │  ├─ Groq mode: MediaRec.  │ ─────────────► │                                          │
 │  └─ no-key: Web Speech    │  text          │ /api/voice/understand                    │
 │ type box / sample chips   │ ─────────────► │   detectIntent → question? answer it     │
 │                           │                │   log? → groq.extract (optional) ──────────► Groq gpt-oss-120b
 │ read-back: speechSynthesis│ ◄───────────── │        + parser.parseLog (always)        │
 │ draft cards, ✓ ✗          │  speak + draft │        → validate (plain code)           │
 │                           │                │        → ask missing / confirm / save    │
 │ save (+ location)         │ ─────────────► │ /api/entries → db.insertEntry (hash chain)│
 │ home / ledger             │ ◄───────────── │ /api/summary, /api/entries (ledger.js)   │
 │ share sheet → wa.me       │ ─────────────► │ /api/shares → random token               │
 └──────────────────────────┘                │ /c/<token> → certify.html                │
 Certifier browser ───────────────────────────► /api/certify/<token> (public, expiring)   │
                                             │ SQLite file: data/hisaab.db              │
                                             └─────────────────────────────────────────┘
```

## Modules
| File | Responsibility | Pure? |
|---|---|---|
| `src/parser.js` | Transliterate Devanagari, normalize spellings, spoken numbers, extract fields, corrections, intents | yes |
| `src/ledger.js` | Hash chain, dues, 90-day window, trust levels, India date | yes |
| `src/speech.js` | Read-back sentences per language | yes |
| `src/groq.js` | Optional Whisper + LLM calls with timeouts | network |
| `src/db.js` | Schema, queries, append-only insert | DB |
| `src/auth.js` | JWT HS256, scrypt PIN hashes, cookies, lockout | yes |
| `src/api.js` | Routes, role checks, the voice state machine | glue |
| `src/seed.js` | Fictional demo data | DB |

## The voice state machine
`new` → (question → `answer`) | (missing field → `ask`) | (`confirm`) → `confirm` stage: correction → `confirm` again; "haan" → `save`; "nahi" → `retry`. The client holds the draft; the server is stateless between steps, so a dropped connection loses nothing saved.

## Key decisions
- **Zero dependencies**: judges start it with one command; nothing to break on install.
- **Rules first, AI optional**: the app is fully usable with no key; AI only improves accuracy and never decides money alone (`validate()` runs after it).
- **Append-only + hash chain**: corrections are new rows pointing at the old one (`corrects_id`).
- **Trust is computed, not stored**: it changes as co-workers log, so it's derived at read time.
- **India time** for "today" so dates don't jump at 5:30 am.
