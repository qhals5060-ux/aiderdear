import assert from 'node:assert/strict';
import { createECDH, randomBytes } from 'node:crypto';
import test from 'node:test';
import { deliver } from '../deliver.mjs';
function mockKey() {
  const key = createECDH('prime256v1');
  key.generateKeys();
  return {
    publicKey: key.getPublicKey().toString('base64url'),
    privateKey: key.getPrivateKey().toString('base64url'),
  };
}
const signing = mockKey();
const env = {
  VAPID_PRIVATE_KEY: signing.privateKey,
  VAPID_PUBLIC_KEY: signing.publicKey,
  VAPID_SUBJECT: 'mailto:relay@example.org',
};
const keys = { p256dh: mockKey().publicKey, auth: randomBytes(16).toString('base64url') };
const endpoint = 'https://fcm.googleapis.com/fcm/send/fake';
const msg = { kind: 'alert', id: 'alert_1234', private: 'NEVER_INCLUDE_ME' };
test('real encrypted Web Push envelope, only a mocked HTTP client', async (t) => {
  const send = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 201 }));
  for (const hostname of [
    'fcm.googleapis.com',
    'web.push.apple.com',
    'updates.push.services.mozilla.com',
    'wns2-db5.notify.windows.com',
  ]) {
    const address = 'https://' + hostname + '/fcm/send/mock';
    assert.deepEqual(await deliver({ endpoint: address, keys }, msg, env), { status: 201 });
    const [url, request] = send.mock.calls.at(-1).arguments;
    assert.equal(url, address);
    assert.equal(request.method.toUpperCase(), 'POST');
    assert.equal(request.redirect, 'error');
    const headers = new Headers(request.headers);
    assert.equal(headers.get('TTL'), '1800');
    assert.equal(headers.get('Content-Encoding'), 'aes128gcm');
    assert.ok(headers.get('Authorization')?.startsWith('vapid '));
    const body = Buffer.from(request.body);
    assert.equal(body.length, 4096);
    assert.ok(!body.includes(msg.private) && !body.includes(msg.id));
  }
});
test('contact and parking notifications use the encrypted delivery path', async (t) => {
  const send = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 201 }));
  const kinds = ['contact', 'staffContact', 'parking', 'parkingDone'];
  for (const kind of kinds) {
    const id = kind + '_2b72820e-826a-4a49-8d5f-96dd21985aff';
    assert.equal((await deliver({ endpoint, keys }, { kind, id }, env)).status, 201);
    assert.equal(new Headers(send.mock.calls.at(-1).arguments[1].headers).get('Content-Encoding'), 'aes128gcm');
  }
  assert.equal(send.mock.callCount(), kinds.length);
});
test('untrusted endpoints, unknown kinds, invalid IDs and invalid keys fail before sending', async (t) => {
  const send = t.mock.method(globalThis, 'fetch', async () => {
    throw Error('unexpected request');
  });
  const bad = [
    'https://fcm.googleapis.com@example.org/x',
    'https://abc@fcm.googleapis.com/q',
    'https://web.push.apple.com.evil.test/abc',
    'http://fcm.googleapis.com/x',
    'https://fcm.googleapis.com:443/x',
    'https://[::1]/x',
    'https://127.0.0.1/x',
    'https://push.apple.com.invalid/x',
  ];
  for (const url of bad) assert.equal((await deliver({ endpoint: url, keys }, msg, env)).status, 400);
  assert.equal((await deliver({ endpoint, keys }, { kind: 'message', id: 'ok' }, env)).status, 400);
  assert.equal((await deliver({ endpoint, keys }, { kind: 'post', id: 'bad id' }, env)).status, 400);
  assert.equal((await deliver({ endpoint, keys: {} }, msg, env)).status, 400);
  assert.equal(send.mock.callCount(), 0);
});
test('return status only for gone devices and transient network errors', async (t) => {
  let status = 410;
  t.mock.method(globalThis, 'fetch', async () => {
    if (status === 503) throw Error();
    return new Response(null, { status });
  });
  for (status of [404, 410, 429, 503])
    assert.deepEqual(await deliver({ endpoint, keys }, msg, env), { status });
});
