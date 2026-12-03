# BuckBase

Hunting intelligence and camp management for a private hunting camp: stand picks from the wind, saved hunts, wildlife history, creek crossing reports, stand draws, a season calendar, kills, a Wanted board, Hall of Fame with family standings, projects and camp history.

**Status: v0.10 front end.** Everything runs in the browser and saves to that browser (localStorage + IndexedDB for photos). There is no shared database, sign-in, live weather or push notifications yet. See *Roadmap*.

## Files

```
index.html             app shell
css/app.css            design system + all styles
js/engine.js           pure logic: sun/legal light, stand scoring, briefings, feeder math, patterns
js/ui.js               icons, instruments (wind strip, wind rose, feeder drawing, map), photo store
js/geo.js              Google Maps import (KML/KMZ/GPX/GeoJSON/CSV/pasted pins), property map, photo EXIF
js/data.js             local store + the sample camp (The Bluffs) + LDWF Deer Area 6 season dates
js/app.js              screens, dialogs, actions, router (#hash routes)
manifest.webmanifest   install-to-home-screen
sw.js                  offline app shell (bump VERSION each deploy)
_headers               Cloudflare Pages security headers
icons/                 app icons
```

No build step and no dependencies to install. The only external files are Google Fonts (Public Sans), a QR-code library and JSZip (for KMZ files) from cdnjs, and — on the property map's Satellite view — Esri World Imagery tiles. Check Esri's terms before commercial use.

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

## Deploy on Cloudflare Pages

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git** → pick the repo.
2. Framework preset: **None**. Build command: *(leave empty)*. Build output directory: `/`.
3. Deploy. You get `https://<project>.pages.dev`; add your own domain later under **Custom domains**.
4. In BuckBase: **Camp management → Members → Invite by text**, and set the web address to that URL so invite links point at the live site.
5. On phones, open the site and use **Share → Add to Home Screen** (iPhone) or **Install app** (Android).

Every push to `main` redeploys. Bump `VERSION` in `sw.js` each release so phones pick up the new files.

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

`.github/workflows/tactacam-sync.yml` runs [reveal_cli](https://github.com/jrprice78/reveal_cli) every 3 hours, then `tools/tactacam_build.py` writes `data/tactacam/sync.json` (cameras, photo times, Tactacam tags, the weather Tactacam recorded) and small re-encoded thumbnails (EXIF and GPS removed). The site reads that file on load; tags you add in BuckBase stay on your device.

**Read this first**
- reveal_cli is **unofficial** and uses Tactacam's private API, which can change at any time. Review Tactacam's terms before turning this on.
- Its licence is **PolyForm Noncommercial**: fine for your own camp, not for a BuckBase you sell. A paid version would need Tactacam's permission or a different route.
- **`data/tactacam/` is published with the site.** Put the site behind **Cloudflare Access** (Zero Trust → Access → Applications → add your `*.pages.dev` / custom domain, allow your camp members' emails) *before* turning the sync on. Keep the GitHub repo private.

**Turn it on**
1. GitHub repo → Settings → Secrets and variables → Actions → **Secrets**: `REVEAL_EMAIL`, `REVEAL_PASSWORD` (your Reveal login — stored encrypted, never in the code).
2. Same page → **Variables**: `TACTACAM_SYNC` = `on`. Optional: `TACTACAM_START` (first day to pull, e.g. `2026-11-01`), `TACTACAM_KEEP_DAYS` (thumbnail history, default 120).
3. Actions tab → **Tactacam sync** → **Run workflow** (put a start date in the box the first time). Check the run log, then open BuckBase → Cameras.

Each run commits only what changed, and Cloudflare Pages redeploys. Turn it off by setting `TACTACAM_SYNC` to anything else. Thumbnails add a few MB to the repo per week of photos; moving them to Cloudflare R2 is the next step if the repo grows too large.

## Season dates

The calendar is pre-filled with the LDWF 2026–27 dates for **Deer Area 6** (all of West Feliciana Parish). Check the official pamphlet each year — either-sex vs. bucks-only days and CWD-zone seasons depend on location.
