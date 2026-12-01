# Budget

Private monthly budget PWA for iPhone. Categories: eating out, gas, motorcycle insurance, enjoying, rent + bills, investments, plus monthly net income.

## Privacy model
- All data is stored only on the device (IndexedDB), encrypted with AES-GCM-256.
- The key is derived from a 6-digit PIN with PBKDF2-SHA256 (600,000 rounds) and kept in memory only while unlocked.
- Auto-locks after 1 minute in the background; the screen is covered in the app switcher.
- No server, no analytics, no third-party code. The CSP blocks every network request except the app's own files.
- This repo and the hosted site contain code only. No user data ever leaves the phone.
- Backups are exported as an encrypted file with a separate passphrase (12+ characters).

## Install on iPhone
1. Open the site URL in Safari.
2. Share → Add to Home Screen.
3. Open Budget from the Home Screen and create the PIN there (Safari tab storage is separate from the Home Screen app).

## Update
Push to `main`. The app picks up the new version on the next launch after it was opened online (stale-while-revalidate). Bump `CACHE` in `sw.js` and `VERSION` in `app.js` on each release.
