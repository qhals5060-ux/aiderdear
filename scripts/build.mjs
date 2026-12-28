import { mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url);
await mkdir(new URL('public/', root), { recursive: true });
const files = [
  'index.html',
  'academy.js',
  'academy.css',
  'academy-store.js',
  'academy-domain.js',
  'academy-icon.svg',
  'manifest.webmanifest',
  'sw.js',
  'munsayu.avif',
  'records.js',
  'family-data.js',
  'family.js',
  'academy-demo.js',
  'inbox-ui.js',
  'inbox-data.js',
  'inbox.css',
  'communication.js',
  'push.js',
  'push-config.js',
  'feedback-ui.js',
  'feedback.css',
  'feedback-text.js',
  'family.css',
  'app-180.png',
  'app-192.png',
  'app-512.png',
  'offline.html',
];
for (const file of files) await copyFile(new URL(file, root), new URL(`public/${file}`, root));
console.log(`Built ${files.length} static files into ${fileURLToPath(new URL('public/', root))}`);
