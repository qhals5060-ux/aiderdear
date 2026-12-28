import { mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url);
await mkdir(new URL('public/', root), { recursive: true });
const files = [
  'index.html',
  'phone.html',
  'phone.js',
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
  'family-device.js',
  'family.js',
  'academy-demo.js',
  'catalog.js',
  'staff.js',
  'staff.css',
  'catalog.css',
  'shared-data.js',
  'staff-lessons.js',
  'staff-key.js',
  'school.css',
  'lesson-view.js',
  'lesson-view.css',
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
await copyFile(new URL('ios-widget/academy.js', root), new URL('public/iphone-widget.txt', root));
console.log(`Built ${files.length + 1} static files into ${fileURLToPath(new URL('public/', root))}`);
