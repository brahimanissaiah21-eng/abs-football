# ABS Football — Coach Edition (Phase 1)

حساب المدرب والطالب: حسابات حقيقية، قاعدة بيانات، ثلاث لغات (عربية RTL / English / Français).

## Run
```bash
npm install
npm run build        # builds the web app into web/dist
npm start            # server + app on http://localhost:3001
```
Development: `npm run dev:server` and `npm run dev:web` (Vite proxies /api to :3001).

Environment: `PORT`, `ABS_DATA_DIR` (database + uploads, default `server/data`), `ABS_JWT_SECRET` (optional; auto-generated and persisted otherwise), `ABS_CORS_ORIGIN`.
**Back up `ABS_DATA_DIR`** — it holds all users' data.

## Tests
`npm test -w server` — auth, tenant isolation, CRUD, cascades, ACWR/monotony/strain.

## Architecture
- `server/` Express + SQLite (better-sqlite3), JWT auth, zod validation. Every row is scoped by `owner_id`.
- `server/src/roles.js` — module/role registry. A future role (player, scout, …) = one entry here + its modules; routes check modules, never hard-coded roles.
- `web/` React + TypeScript + Vite. `src/i18n.tsx` (3 languages), `src/App.tsx` (route/module registry mirroring the server), `src/pages/*` one file per feature.

## Phase 1 status
Done: accounts & profile, Dashboard (computed from real data), My Teams + players (+CSV paste import), Exercise Library, Training Sessions (plan, attendance), Training Planning (calendar), Training Load (sRPE, ACWR, monotony, strain, team chart, alerts), Player Monitoring (roster + load status).
Next: Physical Preparation, Video Analysis (cloud upload), Scientific Library (manual references), Learning sections for students, PDF export, password reset by email.

## Load metrics
Load = session RPE (0–10) × minutes. Acute = last 7 days; Chronic = mean of the last four weekly sums; ACWR = acute / chronic (shown only after ~3 weeks of data); Monotony = mean/SD of daily load over 7 days; Strain = acute × monotony. Flags (ACWR > 1.5 or < 0.8) are decision aids, not diagnoses.

## Install as an app (PWA)
The web app is an installable PWA (manifest, icons, service worker). Over HTTPS, open the site on Android/Chrome → "Install app" / "Add to Home screen"; on iPhone use Safari → Share → "Add to Home Screen"; on Windows/Chrome/Edge use the install icon in the address bar. The app shell works offline; data (`/api`) always needs a connection.

## Deploy online
The app needs a Node server (Express + SQLite), so use a host that runs Node and keeps a persistent disk for `ABS_DATA_DIR`.

**Render (blueprint included):** push this folder to a GitHub repo → Render → New → Blueprint → select the repo. `render.yaml` creates the service, a 1 GB disk at `/data`, and a random `ABS_JWT_SECRET`.

**Any Docker host (Fly.io, Railway, VPS):**
```bash
docker build -t abs-football .
docker run -d -p 80:3001 -v abs-data:/data -e ABS_JWT_SECRET=change-me abs-football
```
Always mount `/data` on a persistent volume and back it up: it holds the database and uploaded photos.
