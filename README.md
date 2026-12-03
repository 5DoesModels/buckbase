# BuckBase

Hunting intelligence and camp management for a private hunting camp: stand picks from the wind, wildlife history, stand draws, a season calendar, kills, a Wanted board, Hall of Fame with family standings, projects and camp history.

**Status: v0.13.** The app runs in the browser and saves to that browser (localStorage + IndexedDB for photos). The wind forecast is live (National Weather Service, Open-Meteo backup). A small Cloudflare Worker reads photos of stand charts with Workers AI. There is no shared database or sign-in yet — see *Roadmap*.

## Files

```
index.html             app shell
css/app.css            design system + all styles
js/engine.js           pure logic: sun/legal light, S–F wind grades, stand scoring, briefings, feeder math
js/ui.js               icons, instruments (wind strip, wind rose, feeder drawing), photo store
js/geo.js              Google Earth import (KML/KMZ/GPX/GeoJSON/CSV/pasted pins), projection, photo EXIF
js/data.js             local store + the sample camp (The Bluffs) + LDWF Deer Area 6 season dates
js/app.js              screens, dialogs, actions, router (#hash routes)
worker.js              Cloudflare Worker: serves the site + POST /api/read-stands (stand-chart photo reader)
wrangler.jsonc         Cloudflare config (static assets + Workers AI binding)
manifest.webmanifest   install-to-home-screen
sw.js                  offline app shell (bump VERSION each deploy)
_headers               security headers (CSP allows the weather and map services)
icons/                 app icons
```

No build step. External services: Google Fonts, cdnjs (QR codes, JSZip, pdf.js, MapLibre), Esri map tiles, USGS streams, api.weather.gov and api.open-meteo.com.

## Wind grades

Each stand has a letter for each of the 8 winds (S best → F don't hunt it) and one overall grade. Stored as 0–5 (F=0 … S=5). Charts with numbers convert as **5 = S, 4✓ = A, 4 = B, 3 = C, 2 = D, 1 = F**.

## Stand-chart photo reader

Stands → All stands → **Grade stands from a chart** → upload a photo or PDF. The browser shrinks the image (PDFs are rendered page by page with pdf.js; PDFs that already contain text are parsed without AI) and posts it to `/api/read-stands`. The Worker asks Workers AI (`@cf/meta/llama-4-scout-17b-16e-instruct`, falling back to `@cf/meta/llama-3.2-11b-vision-instruct`) to transcribe the table as JSON. Nothing is stored. The app then shows **Check our work**, where every grade, column direction and stand match can be fixed, and asks which-is-which when a chart name fits several map stands.

Workers AI is billed per use on your Cloudflare account (a chart is a fraction of a cent; there is a free daily allowance). The route only accepts same-site requests and images under ~2.6 MB. Put Cloudflare Access in front of the site before sharing it widely.

## Run it locally

```bash
python3 -m http.server 8080
# open http://localhost:8080
```

## Put it on GitHub

```bash
git init
git add .
git commit -m "BuckBase v0.10"
git branch -M main
git remote add origin https://github.com/<you>/buckbase.git
git push -u origin main
```

Keep the repo **private** while it holds real camp information.

## Deploy on Cloudflare (Workers + static assets)

The repo is connected to the Cloudflare Worker **buckbase** with Workers Builds: every push to `main` runs `npx wrangler deploy`. The site is at `https://buckbase.<your-subdomain>.workers.dev` (Workers & Pages → buckbase → Settings → Domains & Routes). On phones, open it and use **Share → Add to Home Screen** (iPhone) or **Install app** (Android).

Bump `VERSION` in `sw.js` each release so phones pick up the new files.

## Roadmap: the shared backend on Cloudflare

Invites, members and data only become shared across phones once there is a backend. A Cloudflare-native setup keeps everything in one account:

| Need | Cloudflare piece |
|---|---|
| API (camps, stands, hunts, invites) | Pages Functions / Workers (`/api/*`) |
| Database | D1 (SQLite) — one `camp_id` on every row, checked on every request |
| Kill + camera photos | R2 bucket (private, served through the Worker) |
| Sign-in | Email magic link or SMS code via a Worker, or Cloudflare Access for a small private camp |
| Morning briefings, departure reminders | Cron Triggers + Web Push (VAPID keys stored as Worker secrets) |
| Weather | Worker fetches NWS + Open-Meteo on a schedule, stores hourly forecasts and observations |
| Tactacam REVEAL | GitHub Action + reveal_cli today (see below); move to a Worker later only if the licence and Tactacam's terms allow |

Supabase (Postgres + PostGIS + auth + storage) is the alternative if map/GIS work grows; the front end talks to `/api/*` either way.

**Invite flow once the API exists:** admin creates an invite → `POST /api/invites` returns a random code → the text says `https://<site>/#join-CODE` → the new member opens it, enters their name and phone/email → `POST /api/invites/CODE/accept` checks expiry and use count, creates the member, signs them in.

## Getting your Google Earth map into BuckBase

1. In Google Earth (earth.google.com) on a computer: home screen → your project's ⋮ menu → **Export as KML file**. (Google Earth Pro: right-click the folder → Save Place As → KMZ. My Maps: ⋮ → Export to KML/KMZ.)
2. In BuckBase: **Property map → Import from Google Earth** → choose the file.
3. Check what each pin is (stand, camera, camp, gate, crossing…), match stands to existing ones, import.
4. Rate each new stand's winds (Stand → Edit stand) so the stand picker can rank it.

Pins saved in the Google Maps app (not My Maps) can be pasted one per line: `Big Oak, 30.78123, -91.37654`.

## Tactacam sync (reveal_cli)

`.github/workflows/tactacam-sync.yml` runs [reveal_cli](https://github.com/jrprice78/reveal_cli) twice a day, right after the cameras' morning and evening uploads, then `tools/tactacam_build.py` writes `data/tactacam/sync.json` (cameras, photo times, Tactacam tags, the weather Tactacam recorded) and small re-encoded thumbnails (EXIF and GPS removed). The site reads that file on load; tags you add in BuckBase stay on your device.

**Read this first**
- reveal_cli is **unofficial** and uses Tactacam's private API, which can change at any time. Review Tactacam's terms before turning this on.
- Its licence is **PolyForm Noncommercial**: fine for your own camp, not for a BuckBase you sell. A paid version would need Tactacam's permission or a different route.
- **`data/tactacam/` is published with the site.** Put the site behind **Cloudflare Access** (Zero Trust → Access → Applications → add your `*.pages.dev` / custom domain, allow your camp members' emails) *before* turning the sync on. Keep the GitHub repo private.

**Turn it on**
1. GitHub repo → Settings → Secrets and variables → Actions → **Secrets**: `REVEAL_EMAIL`, `REVEAL_PASSWORD` (your Reveal login — stored encrypted, never in the code).
2. Same page → **Variables**: `TACTACAM_SYNC` = `on`. Optional: `TACTACAM_START` (first day to pull, e.g. `2026-11-01`), `TACTACAM_KEEP_DAYS` (thumbnail history, default 120).
3. Actions tab → **Tactacam sync** → **Run workflow** (put a start date in the box the first time). Check the run log, then open BuckBase → Cameras.

Each run commits only what changed, and Cloudflare Pages redeploys. Turn it off by setting `TACTACAM_SYNC` to anything else. Thumbnails add a few MB to the repo per week of photos; moving them to Cloudflare R2 is the next step if the repo grows too large.

## Free AI photo tags

`.github/workflows/tactacam-tag.yml` runs right after each sync. It installs Google's open-source **SpeciesNet** (MegaDetector + a species classifier, Apache-2.0) on GitHub's runner, tags the thumbnails it hasn't seen (Deer, Hog, Turkey, People, Empty…, with counts), and writes `data/tactacam/ai.json`. Nothing is sent to a paid service. Unsure results show as **Check these** in Wildlife → Cameras; any tag can be fixed with one tap. Set the repo variable `TACTACAM_TAGS` to `off` to stop it; `TAG_REGION` (default `LA`) sets the state for the species list. Expect ~3–5 s per photo on the free runner. Buck vs doe is not part of this model.

## Shared tags, learning and buck/doe guesses (Cloudflare D1 + Workers AI)

- `GET/POST /api/tags` (worker.js) stores photo tags, named bucks and buck/doe guesses in the D1 database **buckbase**. It only answers requests that came through Cloudflare Access and records who tagged what.
- "Learning": when the AI was unsure and your camp keeps answering the same way for that camera, day or night (5+ answers, 80%+ the same), the site applies that answer for you and labels it **Camp**.
- Hourly cron in the Worker: deer photos are sent to `@cf/meta/llama-4-scout-17b-16e-instruct` for a buck/doe count and rough points, about 15 an hour. On the Workers Free plan this stops at the free daily allowance and never bills.
- **Stand stats** (Stands → Stand stats): deer, bucks, does or hogs per stand, by hour, wind, temperature, pressure and moon, plus named bucks. Cameras count toward the stand set on Cameras → Edit.

## Season dates

The calendar is pre-filled with the LDWF 2026–27 dates for **Deer Area 6** (all of West Feliciana Parish). Check the official pamphlet each year — either-sex vs. bucks-only days and CWD-zone seasons depend on location.
