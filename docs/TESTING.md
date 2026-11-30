# Testing

```bash
npm test
```
Uses Node's built-in `node:test`. 29 tests, about 1 second. API tests start the real server on a random port with an in-memory database and **no keys**, which is exactly how judges run it.

## What is covered
| File | Covers |
|---|---|
| `test/parser.test.js` | 11 real-style sentences (Hinglish, Devanagari, Marathi, English, kharchi, half day, "kal/parso", word order "700 bola" vs "bola 700", payment-only, unknown contractor), spoken numbers, ask-don't-guess, one-field correction, yes/no/intents, suspicious amounts |
| `test/ledger.test.js` | Hash chain detects tampering, dues with kharchi and corrections, payments vs work days, 90-day window, trust levels, India date |
| `test/api.test.js` | Starts without keys, login required, "key not set" for Whisper, demo numbers (62 days, ₹1,800, ₹2,200), full voice flow speak → ask → answer → correct → yes → save → dues update, voice questions, share + certifier view (no transcripts), role check on verify, signup, PIN lockout, admin-only routes |

## Manual checklist (before a demo)
1. Fresh start: delete `data/hisaab.db*`, `npm start`, see "[seed] demo data created".
2. Mobile size in the browser. Demo login → ₹2,200, 62/90, trust strip, 4 contractors.
3. Type `aaj Sharma ji ki site pe 9 se 6, 700 bola tha` → asks paid → `paanch sau` → `nahi, 600 mile the` → `haan` → Sharma ji ₹1,900, 15 days.
4. Tap 🔊 on cards; hear Hindi read-back (needs a Hindi voice on the device).
5. Hold the mic in Chrome and speak the same sentence.
6. Share → WhatsApp link opens; "Open the record" shows the certifier view; print preview looks clean.
7. Switch language to मराठी and English; labels and read-back change.
8. With `GROQ_API_KEY`: `/api/config` shows `groq:true`; speak → `engine: "ai+rules"`.

## Last run
30 Nov 2026: 29/29 passing. Manual steps 1–3, 6 done in the browser at mobile size; Groq Whisper and extraction checked with a generated clip.
