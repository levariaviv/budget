import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const PUBLIC = ['manifest.webmanifest', 'icons/icon.svg', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png'];

// writes dist/sw.js with the exact list of built files, so the app opens offline
function serviceWorker() {
  return {
    name: 'budget-sw',
    apply: 'build',
    generateBundle(_, bundle) {
      const files = ['/', ...Object.keys(bundle).map(f => '/' + f), ...PUBLIC.map(f => '/' + f)];
      const tag = createHash('sha256').update(Object.values(bundle).map(b => b.code || b.source).join('')).digest('hex').slice(0, 12);
      const src = readFileSync('sw.template.js', 'utf8').replace('__CACHE__', `budget-${tag}`).replace('__FILES__', JSON.stringify(files));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: src });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), serviceWorker()],
  build: { modulePreload: { polyfill: false }, sourcemap: false },
});
