# Product plan

## One line
Crores of Indian construction workers can't get welfare benefits or recover wages they're owed, because they have no record of their own work. Hisaab lets them build that record by speaking for ten seconds a day.

## Problem
- Construction workers work without contracts, payslips or attendance records of their own. The only record is the contractor's notebook.
- To register (and renew every year) with the state Construction Workers' Welfare Board, a worker needs a **certificate of 90+ days of construction work in the last 12 months** (MahaBOCW, Form V; source: mahabocw.in). Registration and renewal fees were made free by a board notice dated 13 Aug 2025, so the certificate is the main barrier left.
- The board's own site (2016 figures) estimates ~17.5 lakh construction workers in Maharashtra against 2.99 lakh active registrations in Nov 2016. Old numbers, but most workers were outside the system.
- Workers also can't prove short or unpaid wages, and can't keep records themselves because forms and typing need literacy.

## Users
| User | Need | Hisaab gives |
|---|---|---|
| Worker (Ramesh, 38, beldar, Nagpur) | A record of his own work without reading or writing | Voice log, spoken dues, 62/90 progress, one-tap share |
| Certifier (contractor, Gram Sevak or official, per board rules) | Quick, trustworthy evidence before signing | One-page record with trust level per day and integrity check |
| Union / NGO helping workers apply | Less paperwork | Organised, shareable records |

How many: crores of construction workers in India; ~17.5 lakh estimated in Maharashtra alone (board website, 2016).

## Solution (Round 2 scope: one core flow)
Speak → extract → read back → correct by voice → lock → spoken home (dues + 90-day ring) → share → certifier view.

## What it depends on
| Dependency | Used for | If it gets costly or stops |
|---|---|---|
| Browser speech recognition (Chrome/Android) | Default speech-to-text, free | Groq Whisper, or a self-hosted Whisper / Indic model (e.g. AI4Bharat) |
| Groq Whisper large-v3 (optional) | Better speech-to-text on noisy, mixed speech | Falls back to browser speech; swap to Sarvam or self-hosted Whisper |
| Groq `openai/gpt-oss-120b` (optional) | Field extraction | Built-in rule parser already works without it |
| Phone text-to-speech | Reading back | Pre-recorded prompts; Sarvam/Bulbul-style Indic TTS |
| SQLite on the server | Storage | Postgres for scale; schema is plain SQL |
| WhatsApp share links (`wa.me`) | Sending records | Plain link / SMS |
No dependency is a single point of failure: with zero keys and zero paid services the core flow works.

## Launch plan
1. **Pilot (8 weeks):** ~50 workers at 3–4 Nagpur sites and labour chowks with one local union or NGO. Their helpdesk sets the app up; workers log daily; at 90 days they bring the record to get the certificate signed.
2. **Measure:** share logging 4+ days/week; entries correct first time (target >85%); time per log (<15 s); workers reaching 90 days; certificates obtained; registrations completed; dues recovered.
3. **Grow:** union-to-union and worker word of mouth; WhatsApp voice-note number (no install); IVR for basic phones; approach the welfare board / labour department to accept Hisaab records as supporting evidence.
4. **Who pays:** never the worker. Welfare boards / labour departments (cess-funded, need verified workers), unions and NGOs (staff time saved), later lenders (proof of income).

## Risks
| Risk | Design answer |
|---|---|
| Speech mishears amounts | Never guess money; read back; one-field correction; number pad after 2 failures |
| Fake days | Locked entries, location at log time, co-worker cross-checks, conflict flags; the certifier decides |
| Contractor retaliation | Nothing is sent unless the worker chooses; claiming board benefits needs no confrontation |
| Privacy | Location only at log time; random share tokens; certifier doesn't see raw transcripts |
| Workers stop logging | Daily 62/90 progress; evening reminder (roadmap) |

## Still to confirm
- Exact list of who may sign the 90-day certificate in Maharashtra (call 1800-8892-816).
- Current MahaBOCW registration numbers.
