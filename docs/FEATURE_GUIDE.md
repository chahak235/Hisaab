# Feature guide

How each feature works and how to try it. Start the app and tap **Demo: open as Ramesh**.

## 1. Log a day by voice
- **Hold** the green mic (दबाकर बोलो), speak, release. Or type in "…or type what you'd say", or tap a sample.
- Try: `Aaj Sharma ji ki site pe 9 se 6 kaam kiya, 700 bola tha, 500 mile`
- Also understood: Devanagari (`आज शर्मा जी की साइट पे…`), Marathi (`9 te 5, satshe tharle, paachshe milale`), English, `kal` / `parso`, `aadha din`, `kharchi 300`, `saade saat sau` = 750, `dedh hazaar` = 1500.

## 2. Missing information is asked, never guessed
Say `aaj Sharma ji ki site pe 9 se 6, 700 bola tha` → the app asks **"कितने मिले? सिर्फ रकम बोलिए।"**. Answer `paanch sau`. After two failed answers a number pad appears.

## 3. Read back and voice correction
The app reads the entry back and shows it as icon cards. Say `nahi, 600 mile the`: only **paid** changes (highlighted). Say `haan` or tap ✓ to save. A chime and "लिख लिया" confirm.

## 4. Locked record
Every saved entry gets a SHA-256 fingerprint that includes the previous one. The home screen shows 🔒 "रिकॉर्ड सुरक्षित" (record intact). Changing any old row in the database breaks the chain and the screen shows a warning.

## 5. Spoken home screen
- 💰 **Total due** (tap to hear it).
- 🪪 **Days ring**: distinct work days in the last 12 months out of 90 (tap to hear "90 में से 62 दिन…").
- **Trust strip**: how many days are strong / medium / self-reported / conflicting.
- **Contractor cards**: dues and days; 🔊 speaks the dues; tap to open the ledger.

## 6. Ask by voice
`Sharma ji pe kitna baaki hai?` · `Board card ke liye kitne din bache?` · `kitna baaki hai` · `record bhej do`

## 7. Contractor ledger
Each entry: date, hours, promised / paid / kharchi, trust badge, "👥 N others logged this too", what was said, fingerprint.

## 8. Send the record
Tap **रिकॉर्ड भेज दो** → choose Gram Sevak / Contractor / Union-NGO / Labour office → **WhatsApp** opens with a message and a link. Nothing is sent until the worker sends it.

## 9. Certifier view (`/c/<token>`)
One page for the person who signs: days in 12 months, date range, trust breakdown, per-contractor table, every day with evidence, co-worker agree/disagree counts, location match, fingerprint, and integrity. **Print / Save PDF** prints a clean page. A logged-in certifier can mark it **reviewed**. Links expire after 30 days.

## 10. Trust levels
| Level | Rule |
|---|---|
| 🟢 Strong | location matched the site AND 2+ co-workers logged the same site and day (or contractor confirmed) |
| 🟡 Medium | location matched OR 1 co-worker agrees |
| ⚪ Self-reported | only the worker's word |
| 🔴 Conflict | 2+ co-workers logged clearly different hours (e.g. half day vs full day) |
The demo has one conflict day: Ramesh said 9–6, three co-workers said 9–1.

## 11. Languages
Hindi, Marathi, English: pick on the login screen or the top-right selector. Read-back is in Devanagari for hi/mr so the phone voice pronounces it correctly.

## 12. Accounts
Phone + 4-digit PIN; new workers can sign up. Roles: worker, certifier, admin. 5 wrong PINs lock the phone number for 15 minutes.
