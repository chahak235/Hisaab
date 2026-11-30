# Rules for AI agents (and humans) working on Hisaab

Follow these in this order.

1. **No secrets in code, ever.** Keys live only in `.env` / `.env.local` (git-ignored) or the host's settings. Never paste a key into a file that is committed, a log, a commit message or a screenshot. `.env.example` holds names and placeholders only.
2. **The app must start without any key.** `docker compose up` with no `.env` must show the main screen and the full voice flow (browser speech + built-in parser). Features that need a key say "key not set" instead of crashing.
3. **Run the tests first.** Before changing code, run `npm test` and note the result. After changing code, run it again. Don't commit with failing tests.
4. **Follow the order in [docs/ROADMAP.md](docs/ROADMAP.md).** Finish and test one step before starting the next.
5. **Ask before deleting.** Never delete files, data, the database, branches or commits without the owner's explicit OK. Prefer adding over removing.
6. **Small commits.** 2–3 files per commit with a clear message. The owner pushes.
7. **Never guess money.** Any change to parsing or extraction must keep this rule: if an amount isn't clearly said, ask; never fill one in.
8. **Keep it honest.** Hisaab supports the 90-day certificate; it is not legal proof. Don't add claims (in UI, README or deck) that it replaces the certificate, is "verified", or is government-approved.
9. **Privacy.** No personal data in URLs (share links use random tokens). Certifiers don't receive raw transcripts. Location is captured only at log time, with permission.
10. **Update [PROGRESS.md](PROGRESS.md)** after each step: what was done, what's next.
