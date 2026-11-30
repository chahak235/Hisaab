# Integrations

| Service | Status | How | Config |
|---|---|---|---|
| **Browser speech recognition** (Web Speech API) | Built | `SpeechRecognition` with `hi-IN` / `mr-IN` / `en-IN`, hold-to-talk, live words. Works in Chrome / Android Chrome / Edge. | none |
| **Browser text-to-speech** | Built | `speechSynthesis`, rate 0.9; picks a Hindi voice for Marathi if no Marathi voice exists | none |
| **Groq Whisper large-v3** | Built (optional) | `POST /openai/v1/audio/transcriptions`, temperature 0, prompt with local words (kharchi, beldar, tharle, milale…), 20 s timeout | `GROQ_API_KEY`, `GROQ_STT_MODEL` |
| **Groq LLM extraction** | Built (optional) | `openai/gpt-oss-120b`, JSON mode, strict prompt "never guess amounts"; result merged with the rule parser and validated by code | `GROQ_API_KEY`, `GROQ_LLM_MODEL` |
| **WhatsApp** | Built (link) | `https://wa.me/?text=…` share link; the worker picks the contact and sends | none |
| **Geolocation** | Built | Read once at save time (4 s timeout), only with permission; matched to site within 400 m | none |
| **Print to PDF** | Built | Certifier view has print styles; the browser renders Devanagari correctly (no PDF library) | none |
| **MahaBOCW** | Manual | The worker/helper uses the record to get the 90-day certificate and apply via mahabocw.in / facilitation centre. No API exists. | none |
| WhatsApp Business voice notes | Roadmap | Worker sends a voice note to a number; same pipeline replies with voice | WhatsApp Cloud API token |
| IVR (basic phones) | Roadmap | Missed call → call back → speak the day | telephony provider |
| Sarvam / AI4Bharat speech | Roadmap option | Indic-tuned STT/TTS if Whisper struggles with Marathi | provider key |

## Swapping providers
`src/groq.js` exposes `enabled()`, `transcribe(buffer, mime, lang)` and `extract(text, today, contractors)`. A new provider just needs the same three functions. The rest of the app doesn't change.
