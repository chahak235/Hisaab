# Progress

## Round 2 build (30 Nov 2026)

### Done
- [x] Zero-dependency Node 22 server with built-in SQLite, Dockerfile and `docker-compose.yml` (port 3000), starts with no keys
- [x] Voice understanding without AI: Hindi / Marathi / English, Latin or Devanagari, spoken numbers ("saade saat sau", "satshe"), times ("9 se 6", "9 te 5"), kharchi, "kal / parso", half day, payment-only notes
- [x] Ask-one-missing-field, read-back, one-field voice correction ("nahi, 600 mile the"), yes/no
- [x] Optional Groq mode: Whisper large-v3 speech-to-text + `openai/gpt-oss-120b` extraction, merged with the parser, validated by plain code
- [x] Append-only entries with SHA-256 fingerprint chain; corrections as linked entries
- [x] Dues per contractor, 90-day count over a rolling 12 months (India date)
- [x] Trust level per day (strong / medium / self / conflict) from location + co-worker logs
- [x] Phone + PIN login, JWT cookie, roles (worker / certifier / admin), PIN lockout, audit log
- [x] Worker app: spoken home screen, contractor ledger, hold-to-talk mic, type fallback, sample sentences, share sheet
- [x] Share via WhatsApp link with random token; certifier view with print-to-PDF and "reviewed" action
- [x] Fictional demo data: Ramesh, 62 days, ₹1,800 + ₹400 due, one conflict day
- [x] 29 automated tests (parser, ledger, end-to-end API) all passing
- [x] Docs: product plan, UI rules, architecture, database, API, auth, MCP, integrations, setup, feature guide, testing, debugging, roadmap, agent rules

### Verified by hand (in the browser, mobile size)
- Demo login → home shows ₹2,200 due, 62/90, trust strip, 4 contractors
- Typed "aaj Sharma ji ki site pe 9 se 6, 700 bola tha" → asks "कितने मिले?" → "paanch sau" → read-back → "nahi, 600 mile the" changes only "paid" → "haan" saves → Sharma ji ₹1,900, 15 days
- Share → certifier view shows 63 days, trust breakdown, chain intact, conflict day
- Groq: Whisper transcribed a test clip; AI + rules extraction returns the right fields

### Not verified
- `docker compose up` itself (Docker isn't installed on the build machine; the same production server was tested with Node)
- Real microphone input on an Android phone and real Marathi speech (needs a phone test)

### Next
See [docs/ROADMAP.md](docs/ROADMAP.md): WhatsApp voice-note channel, offline queue, contractor weekly confirmation, IVR for basic phones.
