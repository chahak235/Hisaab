# Setup

## Option A: Docker (what judges use)
```bash
git clone https://github.com/chahak235/Hisaab.git
cd Hisaab
docker compose up --build
```
Open http://localhost:3000. No `.env` needed. Data persists in the `hisaab-data` volume.

Optional keys: create a `.env` next to `docker-compose.yml`:
```
GROQ_API_KEY=your_key
JWT_SECRET=a_long_random_string
```
then `docker compose up --build` again.

## Option B: Node directly
Needs **Node 22.13 or newer** (built-in SQLite). No `npm install`: there are no dependencies.
```bash
npm start          # http://localhost:3000
npm run dev        # restarts on file changes
npm test           # 29 tests
```
Optional: copy `.env.example` to `.env` (or `.env.local`) and fill values. Both files are git-ignored.

## Option C: deploy (live link)
Any host that runs a Dockerfile works (Render, Railway, Fly.io, a VPS):
1. Create a new web service from the GitHub repo, environment **Docker**, port **3000**.
2. Add environment variables in the host's dashboard: `JWT_SECRET` (long random), optionally `GROQ_API_KEY`, and `PUBLIC_URL=https://your-app-url` (so share links use the public address).
3. Add a persistent disk mounted at `/app/data` if you want data to survive redeploys.
Microphone access needs **HTTPS** (hosts give this automatically) or localhost.

## Option D: Vercel (live link)
`api/index.js` + `vercel.json` run the same handler as a Vercel function.
1. vercel.com → Add New → Project → import `chahak235/Hisaab`. Framework preset: **Other**. Leave build settings empty.
2. Environment Variables: `JWT_SECRET` (long random string, required so logins survive across instances), optionally `GROQ_API_KEY`.
3. Deploy. Open the `.vercel.app` URL.
Limits: Vercel's disk is temporary, so the database lives in `/tmp` and is **re-created with fresh demo data on every cold start**. New entries and share links last only while an instance is warm. Fine for a demo; use Docker hosting for a real pilot.

## Using voice
- Best in **Chrome on Android** or desktop Chrome/Edge (browser speech recognition).
- With `GROQ_API_KEY` set, any browser with a microphone works (audio goes to Groq Whisper).
- No mic? Type in the box under the samples.
