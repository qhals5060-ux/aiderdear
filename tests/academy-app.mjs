import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source = (name) => readFile(new URL('../' + name, import.meta.url), 'utf8');

test('installation provides standalone, maskable and Apple home screen icons', async () => {
  const manifest = JSON.parse(await source('manifest.webmanifest'));
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.name, '문해와 사유');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.start_url, '/?app=1');
  assert.ok(manifest.icons.some((x) => x.purpose === 'maskable'));
  const html = await source('index.html');
  assert.match(html, /apple-touch-icon[^>]*app-180\.png/);
  for (const size of [180, 192, 512]) {
    const bytes = await readFile(new URL('../app-' + size + '.png', import.meta.url));
    assert.equal(bytes.readUInt32BE(16), size);
    assert.equal(bytes.readUInt32BE(20), size);
    if (size !== 180)
      assert.ok(manifest.icons.some((x) => x.src === '/app-' + size + '.png' && x.sizes === size + 'x' + size));
  }
});
test('offline cache is restricted to the connection notice', async () => {
  const sw = await source('sw.js');
  assert.match(sw, /cache\.add\(['"]\/offline.html['"]\)/);
  assert.doesNotMatch(sw, /cache\.put|cache\.addAll|academyOwners|academyLibrary|firebaseio/);
  assert.match(sw, /request\.mode/);
  const offline = await source('offline.html');
  assert.doesNotMatch(offline, /<script|firebase|indexedDB/i);
});
