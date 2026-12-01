# Budget

Private monthly budget PWA for iPhone. Categories: eating out, gas, motorcycle insurance, enjoying, rent + bills, investments, plus monthly net income.

## Privacy model
- All data is stored only on the device (IndexedDB), protected by the iPhone's passcode/Face ID and iOS data protection. No in-app PIN (removed in 1.1.0; 1.0.x PIN stores are migrated once).
- No server, no analytics, no CDNs. Libraries (React, Recharts, Lucide, Tailwind) are pinned in `package-lock.json` and bundled at build time, so the phone only loads this site's own files. The CSP blocks every network request except those files.
- This repo and the hosted site contain code only. No user data ever leaves the phone.
- Backups are exported as an encrypted file with a separate passphrase (12+ characters).

Hosted on Firebase Hosting (GCP project `budget-pwa-100f15`): https://budget-pwa-100f15.web.app

## Install on iPhone
1. Open https://budget-pwa-100f15.web.app in Safari.
2. Share → Add to Home Screen.
3. Open Budget from the Home Screen and set it up there (Safari tab storage is separate from the Home Screen app).

## Stack
React 19 + Vite, Tailwind CSS 4 (theme limited to the design tokens: 4 font sizes, 2 weights, the 60/30/10 palette), Lucide icons, Recharts (income split donut). `npm ci` installs with install scripts disabled (`.npmrc`).

## Develop
`npm ci`, then `npm run dev`.

## Release
1. Bump `VERSION` in `src/lib.js` (the service worker cache name is derived from the build automatically).
2. Commit and push to `main`.
3. `python3 -I deploy.py`: builds with Vite, uploads `dist/` with your gcloud login, and sets the security headers (CSP, no framing, immutable cache for hashed assets).

The phone picks up the new version on the next launch after it was opened online.
