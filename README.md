# Hisaab · हिसाब

**A spoken work diary for India's construction workers.** Speak your day for ten seconds; Hisaab turns it into a locked, cross-checked work record that helps you get the welfare board's 90-day work certificate and recover unpaid wages.

> Built for **India Runs on Voice** (Scaler × Wispr Flow), theme: *Livelihoods and small business*. Built by voice with Wispr Flow.

## Start it (one command, no keys needed)

```bash
docker compose up --build
```

Open **http://localhost:3000** and tap **"डेमो: रमेश के रूप में खोलें"** (Demo: open as Ramesh).

Without Docker (Node 22.13 or newer, no `npm install` needed, there are zero dependencies):

```bash
npm start
```

No `.env` is required. Optional extras are in [`.env.example`](.env.example).

## The problem in one paragraph

Ramesh is a *beldar* (helper) in Nagpur. He works under 5–6 contractors a year, is paid in cash, and can't comfortably read or write. The only record of his work is the contractor's notebook. To register with the Maharashtra Construction Workers' Welfare Board (MahaBOCW) and get health, education and other benefits, he must show a **certificate of 90 days of construction work in the last 12 months** (mahabocw.in). No contractor signs it, so he never registers. And when ₹200 a day goes missing, he can't prove it.

## What Hisaab does

1. **Speak the day** (Hindi, Marathi, English or mixed): *"Aaj Sharma ji ki site pe 9 se 6, 700 bola tha, 500 mile."*
2. **It reads back:** *"Sharma ji, आज, 9 से 6, 700 बोला, 500 मिले, 200 बाकी। सही है?"* He can correct one field by voice (*"nahi, 600 mile the"*) and confirm with *"haan"*.
3. **Each entry is locked**: SHA-256 fingerprint chain + time + location (if allowed). Editing an old entry is detectable.
4. **Home screen speaks**: total dues, dues per contractor, and **62/90 days** toward the board card.
5. **Ask by voice**: *"Sharma ji pe kitna baaki hai?"*, *"Board card ke liye kitne din bache?"*
6. **"Record bhej do"**: one tap sends a WhatsApp link to a Gram Sevak, contractor, union or labour office. They see a one-page **certifier view** with every day graded 🟢 strong / 🟡 medium / ⚪ self-reported / 🔴 conflicting, based on location and **matching logs from co-workers**.

Hisaab **supports** the official certificate; it doesn't replace it. The certifying authority decides.

## Two voice modes

| Mode | When | Speech to text | Understanding |
|---|---|---|---|
| **No keys** (what judges get by default) | `GROQ_API_KEY` empty | Browser speech recognition (hi-IN / mr-IN / en-IN, Chrome/Android) | Built-in Hindi/Marathi/English parser (`src/parser.js`) |
| **Groq** | `GROQ_API_KEY` set | Groq Whisper large-v3 | Groq `openai/gpt-oss-120b` JSON extraction, gaps filled by the parser, checked by plain code |

No microphone (e.g. desktop Firefox)? Type the sentence or tap a sample under the mic button: the same pipeline runs.

## Demo logins (all fictional, PIN `1234`)

| Who | Phone | Role |
|---|---|---|
| Ramesh | 9000000001 | worker (62 days, ₹1,800 due from Sharma ji, ₹400 from Gupta ji) |
| Gram Sevak (demo) | 9000000009 | certifier (can mark a shared record as reviewed) |
| Admin (demo) | 9000000000 | admin |

## Project map

| Path | What |
|---|---|
| `server.js` | HTTP server, static files, `.env` loader |
| `src/parser.js` | Speech understanding without AI: Devanagari → Latin, spoken numbers, amounts, times, corrections, intents |
| `src/ledger.js` | Fingerprint chain, dues, 90-day count, trust levels |
| `src/api.js` | All `/api/*` routes |
| `src/db.js` | SQLite (Node built-in `node:sqlite`) schema and queries |
| `src/auth.js` | Phone + PIN login, JWT (HS256) cookie, roles, lockout |
| `src/groq.js` | Optional Groq Whisper + AI extraction |
| `src/speech.js` | What the app says back, in hi / mr / en |
| `src/seed.js` | Fictional demo data |
| `public/` | Worker app (`index.html`, `app.js`, `style.css`) and certifier view (`certify.*`) |
| `test/` | 29 tests: parser, ledger, full API flow |
| `docs/` | Product plan, architecture, API, database, auth, UI rules, testing, debugging, roadmap… |

## Docs

[Product plan](docs/PRODUCT_PLAN.md) · [Feature guide](docs/FEATURE_GUIDE.md) · [Architecture](docs/ARCHITECTURE.md) · [Database](docs/DATABASE.md) · [API](docs/API.md) · [Auth](docs/AUTH.md) · [UI rule book](docs/UI_RULEBOOK.md) · [Integrations](docs/INTEGRATIONS.md) · [MCP](docs/MCP.md) · [Setup](docs/SETUP.md) · [Testing](docs/TESTING.md) · [Debugging](docs/DEBUGGING.md) · [Roadmap](docs/ROADMAP.md) · [Agent rules](AGENTS.md) · [Progress](PROGRESS.md)

## Tests

```bash
npm test
```

## Team

Chahak Anchliya · Deven Mundada (Team "Nagpur's wispr")

## License

MIT. All demo people, contractors and numbers are fictional.
