import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { CHUNK_SIZE, MAX_FILE_SIZE } from '../academy-domain.js';
import { MAX_VAULT_BYTES, MAX_VAULT_FILES, privateVault } from '../vault-store.js';

// In-memory Firestore adapter. Only the private index can be read to list files.
function setup() {
  const docs = new Map(), reads = [];
  const read = async (ref) => {
    reads.push(ref);
    const value = docs.get(ref);
    return { exists: () => !!value, data: () => value?.data ? value : structuredClone(value) };
  };
  const firebase = {
    doc: (_, ...parts) => parts.join('/'),
    serverTimestamp: () => 100,
    getDocFromServer: read,
    Bytes: { fromUint8Array: (data) => ({ toUint8Array: () => data }) },
    runTransaction: async (_, body) => {
      const changes = new Map();
      await body({ get: read, set: (ref, value) => changes.set(ref, value), delete: (ref) => changes.set(ref, null) });
      for (const [ref, val] of changes) {
        if (val) docs.set(ref, val);
        else docs.delete(ref);
      }
    },
  };
  return { docs, reads, vault: (owner, check = () => {}) => privateVault({ firebase, owner, check }) };
}

const pdf = () => new File(['%PDF-1.6\n', new Uint8Array(CHUNK_SIZE)], '수업 자료.PDF');
const base = 'academyOwners/first/vault/main';
test('private files use the correct owner namespace, permit duplicate names and download only intact chunks', async () => {
  const { docs, reads, vault } = setup();
  const first = vault('first'), second = vault('second');
  const a = await first.add(pdf()), b = await first.add(pdf());
  assert.notEqual(a.id, b.id);
  assert.equal(docs.get(base).bytes, a.size + b.size);
  assert.equal(docs.size, 5);
  assert([...docs.keys()].every((k) => k.startsWith(base)));
  reads.length = 0;
  assert.equal((await first.list()).length, 2);
  assert.deepEqual(reads, [base]);
  assert.deepEqual(await second.list(), []);
  await assert.rejects(second.download(a.id));
  await assert.rejects(second.remove(a.id));
  await assert.rejects(first.download('../files/foreign'));
  const { blob, name } = await first.download(a.id);
  assert.equal(name, a.name);
  assert.equal(blob.type, 'application/octet-stream');
  assert.deepEqual(await blob.arrayBuffer(), await pdf().arrayBuffer());
  await first.remove(a.id);
  assert.deepEqual(await first.list(), [b]);
  assert.equal(docs.get(base).bytes, b.size);
  assert.equal(docs.size, 3);
  await assert.rejects(first.remove(a.id));
  await assert.rejects(first.download(a.id));
  docs.delete(base + '/files/' + b.id + '/chunks/0');
  await assert.rejects(first.download(b.id), /보관 파일/);
});

test('vault validates extension, signature, size and session before committing a file', async () => {
  const { docs, vault } = setup();
  const v = vault('first');
  for (const bad of [
    new File(['hello'], 'bad.exe'), new File(['hello'], 'wrong.png'), new File(['hello'], 'script.html'),
    new File(['abc'], '../file.txt'), new File(['abc'], 'wrong.xlsx'), new File([], 'empty.txt'),
    new File(['\0abc'], 'data.csv'), new File([new Uint8Array(MAX_FILE_SIZE+1)], 'too-big.pdf'),
  ]) await assert.rejects(v.add(bad));
  await assert.rejects(vault('first', () => { throw Error('stale'); }).add(pdf()), /stale/);
  assert.equal(docs.size, 0);
  for (const [ext, bytes] of [
    ['hwpx', [80,75,3,4]], ['xlsx', [80,75,3,4]], ['hwp', [208,207,17,224,161,177,26,225]],
    ['png', [137,80,78,71,13,10,26,10]], ['jpeg', [255,216,255]],
  ]) await v.add(new File([new Uint8Array(bytes)], '자료.' + ext));
  await v.add(new File(['RIFF0000WEBP'], '수업.webp'));
  await v.add(new File(['0000ftypheic'], '사진.heic'));
  await v.add(new File(['이름,과목'], '과목.csv'));
  assert.equal((await v.list()).length, 8);
});

test('the transaction enforces both quota limits against the latest file index', async () => {
  const { docs, vault } = setup();
  const v = vault('first');
  await v.list();
  for (const [count, size, failure] of [[MAX_VAULT_FILES, 1, /500개/], [MAX_VAULT_BYTES / MAX_FILE_SIZE, MAX_FILE_SIZE, /80MB/]]) {
    const files = {};
    for (let i = 0; i < count; i++) {
      const id = String(i).padStart(36, '0');
      files[id] = { id, name: 'file.pdf', size, createdAt: '2026-12-28T00:00:00Z' };
    }
    docs.set(base, { files, bytes: count * size });
    await assert.rejects(v.add(pdf()), failure);
    assert.equal(docs.size, 1);
    assert.equal(docs.get(base).bytes, count * size);
  }
});

test('store blocks signed-out access and keeps preview files outside student records', async () => {
  globalThis.location = { hostname: 'localhost', search: '?preview=1' };
  globalThis.sessionStorage = { getItem() {}, removeItem() {} };
  const { store } = await import('../academy-store.js?vault-test');
  await assert.rejects(store.listVault(), /로그인/);
  await store.init();
  const first = await store.addVaultFile(pdf());
  assert.deepEqual(await store.listVault(), [first]);
  assert.equal(store.snapshot.data.attachments.length, 0);
  await store.removeVaultFile(first.id);
  assert.deepEqual(await store.listVault(), []);
  await store.logout();
  await assert.rejects(store.downloadVaultFile(first.id), /로그인/);
});

test('Firestore vault permissions remain owner-only and bound uploads to a matching manifest mutation', async () => {
  const rules = await readFile(new URL('../firestore.rules', import.meta.url), 'utf8');
  const section = rules.slice(rules.indexOf('match /academyOwners/{uid}/vault/main'), rules.indexOf('match /academyNotices/'));
  assert.equal(section.match(/allow get: if owner\(uid\);/g)?.length, 2);
  assert.doesNotMatch(section, /linkedParentFile|staffCanDownload|allow list: if true/);
  assert.ok(section.includes('next.bytes <= 83886080'));
  assert.ok(section.includes('next.files.diff(files).affectedKeys().hasOnly([id])'));
  assert.ok(section.includes('index.updatedAt == request.time && index.changed == id'));
});
