import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { pushState, togglePush, disablePush, queuePush } from '../push.js';
import { entries, sampleInbox, classWeek } from '../inbox-data.js';

test('week number follows the course or the student’s own records, then defaults to one', () => {
  const data = {
    courses: [{ id: 'a' }],
    records: [
      { courseId: 'b', studentId: 's', date: '2026-09-19' },
      { courseId: 'a', studentId: 'other', date: '2026-12-05' },
      { courseId: 'a', studentId: 's', date: '2026-12-19' },
    ],
  };
  assert.equal(classWeek(data, 'a', '2026-12-26', 's'), 2);
  assert.equal(classWeek(data, 'a', '2026-12-26', 'new'), 1);
  assert.equal(classWeek(data, 'a', '2026-12-12', 's'), 1);
  data.courses[0].startDate = '2026-12-05';
  assert.equal(classWeek(data, 'a', '2026-12-26', 's'), 4);
});

test('the sample parent sees only results and alerts in the received tab, never the shared teacher board', () => {
  const items = sampleInbox();
  assert.deepEqual(items.map((m) => m.kind), ['request', 'borrow', 'return']);
  const posts = [{ id: 'new', title: '공지' }];
  const incoming = (forParent) => entries(items, posts, [], forParent).filter((m) => m.inbound);
  assert.equal(incoming(false).length, 4);
  assert.equal(incoming(true).length, 0);
  items[1].status = 'done';
  items[1].resolvedAt = new Date().toISOString();
  assert.equal(incoming(true)[0].key, 'result_' + items[1].id);
});

test('a teacher device stores the verified account email; a family device has only its family scope', async (t) => {
  const store = new Map(), writes = new Map();
  let active, permission = 'default';
  const registration = {
    pushManager: {
      async getSubscription() { return active; },
      async subscribe(options) {
        assert.equal(options.userVisibleOnly, true);
        assert.equal(options.applicationServerKey.length, 65);
        active = {
          toJSON: () => ({ endpoint: 'https://push.example.org/test', keys: { auth: 'test', p256dh: 'test' } }),
          async unsubscribe() { active = null; },
        };
        return active;
      },
    },
  };
  const mocks = {
    localStorage: {
      getItem: (key) => store.get(key),
      setItem: (key, value) => store.set(key, value),
      removeItem: (key) => store.delete(key),
    },
    Notification: {
      get permission() { return permission; },
      async requestPermission() { return (permission = 'granted'); },
    },
    navigator: {
      userAgent: 'Android',
      serviceWorker: { ready: Promise.resolve(registration), getRegistration: async () => registration },
    },
    window: { Notification: {}, PushManager: {} },
    matchMedia: () => ({ matches: false }),
  };
  for (const [key, value] of Object.entries(mocks)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, key, original);
      else delete globalThis[key];
    });
  }
  const timer = globalThis.setTimeout;
  t.mock.method(globalThis, 'setTimeout', (fn, time) => timer(fn, time).unref());
  const ctx = {
    firebase: {
      doc: (_, name, id) => name + '/' + id,
      setDoc: async (key, record) => writes.set(key, record),
      deleteDoc: async (key) => writes.delete(key),
      serverTimestamp: () => 'server',
    },
    auth: { currentUser: { uid: 'teacher', email: 'teacher@example.org' } },
    ownerId: 'teacher',
    familyKey: '',
  };
  assert.equal(pushState(ctx), '알림 켜기');
  await togglePush(ctx);
  assert.equal(pushState(ctx), '알림 끄기');
  assert.equal([...writes.values()][0].teacherEmail, 'teacher@example.org');
  await disablePush(ctx);
  assert.equal(active, null);
  assert.equal(writes.size, 0);
  ctx.auth.currentUser = { uid: 'parent' };
  ctx.familyKey = 'a'.repeat(64);
  await togglePush(ctx);
  const sub = [...writes.values()][0];
  assert.equal('teacherEmail' in sub, false);
  assert.equal(sub.familyKey, ctx.familyKey);
  assert.equal(sub.role, 'parent');
  await queuePush(ctx, 'request', 'test', 'teacher', ctx.familyKey);
  assert.deepEqual(Object.keys(writes.get('pushJobs/request_test')).sort(),
    ['createdAt', 'familyKey', 'kind', 'ownerId', 'refId', 'status']);
  await togglePush(ctx);
  assert.equal(active, null);
  mocks.navigator.userAgent = 'iPhone';
  assert.equal(pushState(ctx), '홈 화면 설치 안내');
  assert.match(await togglePush(ctx), /홈 화면/);
});

test('lock screen text omits private content and the push click skips the preview tab', async () => {
  const handlers = {}, shown = [], navigation = [];
  const script = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
  const self = {
    location: { origin: 'https://academy.example' },
    addEventListener: (key, callback) => { handlers[key] = callback; },
    registration: { showNotification: async (...args) => shown.push(args) },
    clients: {
      matchAll: async () => [{ url: 'https://academy.example/?preview=1#courses' }],
      openWindow: async (url) => navigation.push(url),
    },
  };
  runInNewContext(script, { self, URL });
  let operation;
  const waitUntil = (p) => { operation = p; };
  handlers.push({ data: { json: () => ({ kind: 'alert', id: 'alert_x', body: 'private' }) }, waitUntil });
  await operation;
  assert.equal(shown[0][0], '문해와 사유');
  assert.match(shown[0][1].body, /수업 알림/);
  handlers.push({ data: { json: () => ({ kind: 'parkingDone', id: 'parkingDone_x',
    studentName: 'private', plate: '123가4567', familyKey: 'private' }) }, waitUntil });
  await operation;
  assert.equal(shown[1][1].body, '주차 요청이 처리되었습니다.');
  assert.equal(shown[1][1].tag, 'parkingDone_x');
  assert.equal(shown[1][1].data.url, '/#inbox');
  handlers.push({ data: { json: () => ({ kind: 'staffContact', id: 'staffContact_x',
    body: 'private', teacherEmail: 'private@example.invalid' }) }, waitUntil });
  await operation;
  assert.equal(shown[2][1].body, '강사에게서 새 연락이 왔습니다.');
  assert.equal(shown[2][1].data.url, '/#inbox');
  assert.doesNotMatch(JSON.stringify(shown), /123가4567/);
  assert.ok(!JSON.stringify(shown).includes('private'));
  handlers.notificationclick({ notification: { close() {} }, waitUntil });
  await operation;
  assert.deepEqual(navigation, ['/#inbox']);
});
