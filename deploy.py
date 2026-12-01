#!/usr/bin/env python3
"""Build the app and deploy dist/ to Firebase Hosting via the REST API.
Needs npm, gcloud (logged in to the personal account) and Python's standard library.
Usage: python3 -I deploy.py
"""
import gzip, hashlib, json, subprocess, sys, urllib.request
from pathlib import Path

PROJECT = 'budget-pwa-100f15'
SITE = PROJECT
ACCOUNT = 'lev.ari.aviv@gmail.com'
APP = Path(__file__).resolve().parent
ROOT = APP / 'dist'
API = 'https://firebasehosting.googleapis.com/v1beta1'

CSP = ("default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; "
       "connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; "
       "object-src 'none'; frame-ancestors 'none'")
CONFIG = {'headers': [
    {'glob': '**', 'headers': {
        'Cache-Control': 'no-cache',  # index.html / sw.js must revalidate so updates land
        'Content-Security-Policy': CSP,
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'X-Frame-Options': 'DENY',
        'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
        'Cross-Origin-Opener-Policy': 'same-origin'}},
    {'glob': '**/assets/**', 'headers': {'Cache-Control': 'public, max-age=31536000, immutable'}},  # hashed names
    {'glob': '**/*.webmanifest', 'headers': {'Content-Type': 'application/manifest+json'}}]}


def token():
    return subprocess.check_output(['gcloud', 'auth', 'print-access-token', f'--account={ACCOUNT}'], text=True).strip()


def call(method, url, body=None, raw=None, ctype='application/json'):
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    req = urllib.request.Request(url, data=data, method=method, headers={
        'Authorization': f'Bearer {TOKEN}', 'x-goog-user-project': PROJECT, 'Content-Type': ctype})
    try:
        with urllib.request.urlopen(req) as r:
            txt = r.read().decode()
            return json.loads(txt) if txt.strip() else {}
    except urllib.error.HTTPError as e:
        sys.exit(f'{method} {url} -> {e.code}\n{e.read().decode()}')


subprocess.run(['npm', 'run', 'build'], cwd=APP, check=True)
TOKEN = token()
blobs = {}
for f in sorted(p for p in ROOT.rglob('*') if p.is_file()):
    gz = gzip.compress(f.read_bytes(), mtime=0)
    blobs['/' + f.relative_to(ROOT).as_posix()] = (hashlib.sha256(gz).hexdigest(), gz)

ver = call('POST', f'{API}/sites/{SITE}/versions', {'config': CONFIG})['name']
print('version', ver)
pop = call('POST', f'{API}/{ver}:populateFiles', {'files': {p: h for p, (h, _) in blobs.items()}})
need = set(pop.get('uploadRequiredHashes', []))
for p, (h, gz) in blobs.items():
    if h in need:
        call('POST', f"{pop['uploadUrl']}/{h}", raw=gz, ctype='application/octet-stream')
        print('uploaded', p)
call('PATCH', f'{API}/{ver}?update_mask=status', {'status': 'FINALIZED'})
rel = call('POST', f'{API}/sites/{SITE}/releases?versionName={ver}', {})
print('released', rel.get('name'), '->', f'https://{SITE}.web.app')
