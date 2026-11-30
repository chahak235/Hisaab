# Debugging

| Symptom | Likely cause | Fix |
|---|---|---|
| `Cannot find module 'node:sqlite'` / `No such built-in module` | Node older than 22.13 | Use Node 22.13+ or Docker |
| Port 3000 busy | Another app on 3000 | `PORT=3001 npm start`, or change the left side of `ports` in docker-compose |
| Mic button does nothing / "voice not available" | Browser without Web Speech (Firefox, some Safari) and no Groq key | Use Chrome/Edge, set `GROQ_API_KEY`, or type in the box |
| Mic blocked | Page not on HTTPS or localhost; permission denied | Use HTTPS on the live link; allow the mic in site settings |
| Read-back is silent or English-accented | Device has no Hindi/Marathi voice | Install Google TTS Hindi voice on Android; text is still shown |
| `engine: "rules"` while a key is set | Groq call failed (bad key, model retired, timeout) | Check server log line `[groq] extract failed…`; set `GROQ_LLM_MODEL` to a model your key lists |
| `/api/voice/transcribe` 503 `key_not_set` | No Groq key | Expected; the app uses browser speech instead |
| Logged out after restart | `JWT_SECRET` not set (random each start) | Set `JWT_SECRET` |
| Wrong dates around midnight | Server/clock time zone | "Today" is computed in Asia/Kolkata (`ledger.todayIST`) |
| Amount understood wrong | Unusual phrasing | Add the sentence to `test/parser.test.js`, fix `src/parser.js`, run `npm test` |
| 🔒 shows "Record tampered!" | An old row in `entries` was edited | That's the chain doing its job. Find the row with `GET /api/chain` (`brokenAt`) |
| Demo numbers look different | Entries added during testing | Stop the app, delete `data/hisaab.db*` (ask first if it's not your own test data), restart |
| WhatsApp button opens nothing on desktop | No WhatsApp desktop/web | Use the "Open the record" link instead |

## Useful commands
```bash
curl localhost:3000/api/health
curl localhost:3000/api/config
curl -c c.txt -X POST localhost:3000/api/auth/demo -d '{}' && curl -b c.txt localhost:3000/api/summary
curl -b c.txt localhost:3000/api/chain
```
Server logs print `[seed]`, `[auth]`, `[groq]` and `[server]` prefixes.
