# Roadmap (do these in order)

## Step 1: Round 2 prototype ✅ (30 Nov 2026)
Voice log → read back → voice correction → locked entry → spoken home (dues + 90 days) → share → certifier view. No keys needed. See PROGRESS.md.

## Step 2: Before the finale (by 13 Dec)
1. Test on 3–5 real Android phones with real Hindi and Marathi speech at a site; add every misheard sentence to `test/parser.test.js`.
2. Compare Groq Whisper vs browser speech vs an Indic model on 30 real clips; keep the best as default.
3. Keep the raw audio clip with each entry (stored on the phone first).
4. Offline queue: record now, process when back online.
5. Evening reminder: "आज कहाँ काम किया?" if nothing was logged.
6. Confirm who may sign the 90-day certificate in Maharashtra; adapt certifier view wording.

## Step 3: Pilot (8 weeks, ~50 workers, Nagpur, with a union/NGO)
1. Helper onboarding flow at a union desk (set up phone + PIN for the worker).
2. Weekly contractor confirmation: one-tap WhatsApp link; adds 🟢 "contractor confirmed".
3. Consent screen for co-worker cross-checks.
4. Metrics dashboard for the pilot (see PRODUCT_PLAN.md).

## Step 4: Reach
1. WhatsApp voice-note number (no install).
2. IVR for basic phones.
3. MCP server for union staff (see MCP.md).
4. Talk to MahaBOCW / labour department about accepting Hisaab records as supporting evidence.
5. More languages (Bhojpuri, Bengali, Odia for migrant workers).
