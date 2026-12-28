import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { run } from '../worker.mjs';

const documents = 'projects/aiderdear-1bbca/databases/(default)/documents';
const api = 'https://firestore.googleapis.com/v1/';
const time = Date.parse('2027-02-01T00:00:00Z');
const key = 'c'.repeat(64);
const contactId = '2b72820e-826a-4a49-8d5f-96dd21985aff';
const str = (stringValue) => ({ stringValue });
const stamp = (ms) => ({ timestampValue: new Date(ms).toISOString() });
const response = (status, value) => ({ status, ok: status >= 200 && status < 300, json: async () => structuredClone(value) });
let counter = 0;

function fixture(kind, age = 1000) {
  let revision = 0;
  const env = { REFRESH_TOKEN: 'synthetic-' + (++counter) };
  const writes = [], deliveries = [], verified = [], queries = [];
  const devices = new Map(), revoked = new Set(), codes = new Map();
  const job = {
    name: documents + '/pushJobs/' + kind + '_msg',
    fields: {
      ownerId: str('a'), kind: str(kind), refId: str('msg'), status: str('pending'),
      familyKey: str(['post', 'book'].includes(kind) ? '' : key), createdAt: stamp(time - age),
    }, updateTime: new Date(time - age).toISOString(),
  };
  if (kind === 'contact') Object.assign(job.fields, {
    ownerId: str('staff-shared'), familyKey: str(''), teacherEmail: str('target@example.org'),
  });
  if (kind === 'staffContact') {
    job.name = documents + '/pushJobs/staffContact_' + contactId;
    Object.assign(job.fields, {
      refId: str(contactId), ownerId: str('teacher-uid'), familyKey: str(''), teacherEmail: str('sender@example.org'),
    });
  }
  const device = (id, ownerId, role = 'teacher', familyKey = role === 'teacher' ? '' : key) => {
    const name = documents + '/pushDevices/' + id;
    devices.set(name, {
      name, updateTime: job.updateTime,
      fields: {
        ownerId: str(ownerId), userId: str(role === 'teacher' ? ownerId : id), role: str(role), familyKey: str(familyKey),
        subscription: { mapValue: { fields: {
          endpoint: str('https://push.example.invalid/' + id),
          keys: { mapValue: { fields: { auth: str('synthetic'), p256dh: str('synthetic') } } },
        } } },
      },
    });
    return devices.get(name).fields;
  };
  const mock = { refreshes: 0, race: false };
  if (kind === 'parkingDone') {
    Object.assign(job.fields, {ownerId: str('staff-shared'), familyKey: str('')});
    mock.original = {fields:{
      kind: str('parking'), refId: str('msg'), ownerId: str('staff-shared'), familyKey: str(''),
      recipient: {mapValue:{fields:{ownerId:str('a'), familyKey:str(key)}}},
    }};
  }
  const request = async (url, options) => {
    if (url.startsWith('https://securetoken.googleapis.com/v1/token?')) {
      mock.refreshes++;
      assert.equal(new URLSearchParams(options.body).get('refresh_token'), env.REFRESH_TOKEN);
      return response(200, { id_token: 'synthetic', expires_in: '3600' });
    }
    assert.ok(url.startsWith(api + documents));
    assert.equal(options.headers.Authorization, 'Bearer synthetic');
    const [path, search] = url.slice(api.length).split('?');
    if (options.method === 'POST') {
      assert.equal(path, documents + ':runQuery');
      const { structuredQuery: q } = JSON.parse(options.body);
      const { collectionId } = q.from[0];
      queries.push(collectionId);
      const { field, value } = q.where.fieldFilter;
      if (kind === 'parkingDone' && collectionId === 'pushDevices') {
        assert.equal(field.fieldPath, 'familyKey');
        assert.deepEqual(value, str(key));
      }
      if (kind === 'contact' && collectionId === 'pushDevices') {
        assert.equal(field.fieldPath, 'teacherEmail');
        assert.deepEqual(value, job.fields.teacherEmail);
        assert.deepEqual(q.select.fields.map((f) => f.fieldPath).sort(), ['role', 'teacherEmail']);
      }
      if (kind === 'staffContact' && collectionId === 'pushDevices') {
        assert.equal(field.fieldPath, 'role');
        assert.deepEqual(value, str('teacher'));
        assert.deepEqual(q.select.fields.map((f) => f.fieldPath).sort(), ['familyKey', 'ownerId', 'role', 'teacherEmail', 'userId']);
      }
      assert.ok(q.limit > 0 && q.limit <= 5);
      const cursor = q.startAt?.values[0].referenceValue || '';
      assert.deepEqual(q.orderBy, [{ field: { fieldPath: '__name__' }, direction: 'ASCENDING' }]);
      if (cursor) assert.equal(q.startAt.before, false);
      assert.ok(['pushJobs', 'pushDevices'].includes(collectionId));
      const rows = collectionId === 'pushJobs' ? [job] : [...devices.values()];
      return response(200, rows.filter((doc) => doc.fields[field.fieldPath]?.stringValue === value.stringValue && doc.name > cursor)
        .sort((a,b) => a.name < b.name ? -1 : 1).slice(0, q.limit).map((doc) => ({
          document: q.select ? { ...doc, fields: Object.fromEntries(q.select.fields.map(({fieldPath}) => [fieldPath,doc.fields[fieldPath]])) } : doc,
        })));
    }
    const device = devices.get(path);
    if (options.method === 'GET') {
      if (path === documents + '/pushJobs/parking_msg') return mock.original ? response(200, mock.original) : response(404);
      if (path === documents + '/pushJobs/parkingDone_msg') return mock.closed ? response(200, {}) : response(404);
      assert.ok(device);
      const id = path.split('/').pop();
      verified.push(id);
      mock.beforeGet?.(id, device);
      return revoked.has(id) ? response(403) : response(200, device);
    }
    const params = new URLSearchParams(search);
    assert.equal(params.get('currentDocument.updateTime'), (device || job).updateTime);
    if (options.method === 'DELETE') {
      assert.ok(devices.delete(path));
      return response(200, {});
    }
    assert.equal(options.method, 'PATCH');
    assert.equal(path, job.name);
    if (mock.race) return response(409);
    const { fields } = JSON.parse(options.body);
    assert.deepEqual(params.getAll('updateMask.fieldPaths'), Object.keys(fields));
    assert.ok(Object.keys(fields).every((k) => ['status', 'cursor', 'leaseUntil', 'attempts', 'retryDevice'].includes(k)));
    Object.assign(job.fields, fields);
    job.updateTime = new Date(time + ++revision).toISOString();
    writes.push(fields);
    return response(200, job);
  };
  const send = async (sub, payload) => {
    const id = sub.endpoint.split('/').pop();
    deliveries.push({ id, payload });
    return { status: codes.get(id) || 201 };
  };
  return Object.assign(mock, { writes, deliveries, verified, queries, devices, revoked, codes, device, job,
    tick: (dryRun = false) => run(env, { request, send, now: () => time, dryRun }) });
}

test('cron only, read-only smoke uses no device or mutation rights and caches authorization', async () => {
  assert.equal(worker.fetch, undefined);
  const f = fixture('request');
  f.device('teacher', 'a');
  assert.equal((await f.tick(true)).jobs, 1);
  await f.tick(true);
  assert.deepEqual(f.queries, ['pushJobs', 'pushJobs']);
  assert.equal(f.refreshes, 1);
  assert.deepEqual(f.writes, []);
  assert.deepEqual(f.deliveries, []);
});

for (const kind of ['alert', 'result', 'request', 'post', 'book']) {
  test(kind + ' only reaches matching, currently authorized devices with an opaque payload', async () => {
    const f = fixture(kind);
    f.device('t1', 'a');
    f.device('t2', 'b');
    f.device('p1', 'a', 'parent');
    f.device('p2', 'b', 'parent');
    f.device('p3', 'a', 'parent', 'd'.repeat(64));
    f.device('p4', 'a', 'parent');
    f.revoked.add('p4');
    const parents = ['alert', 'result'].includes(kind);
    const expected = parents ? ['p1'] : kind === 'request' ? ['t1'] : ['t1', 't2'];
    assert.equal((await f.tick()).done, 1);
    assert.deepEqual(f.deliveries, expected.map((id) => ({ id, payload: { kind, id: kind + '_msg' } })));
    if (parents) assert.deepEqual(f.verified, ['p1', 'p4']);
    assert.equal((await f.tick()).jobs, 0);
  });
}

test('staff contacts reach only current devices of the addressed teacher, with no message or email in the push', async () => {
  const f = fixture('contact');
  const email = f.job.fields.teacherEmail;
  for (const id of ['a', 'b', 'revoked']) f.device(id, 'target').teacherEmail = email;
  f.revoked.add('revoked');
  f.device('different', 'other').teacherEmail = str('other@example.org');
  f.device('staff', 'staff-shared');
  f.device('family', 'target', 'parent');
  f.device('badrole', 'other', 'parent').teacherEmail = email;
  const stats = await f.tick();
  assert.equal(stats.done, 1);
  assert.equal(stats.scanned, 4);
  assert.deepEqual(f.verified, ['a', 'b', 'revoked']);
  assert.deepEqual(f.deliveries, ['a', 'b'].map(id => ({ id, payload: { kind: 'contact', id: 'contact_msg' } })));
  assert.equal((await f.tick()).jobs, 0);
});

test('teacher contacts reach all active office devices across pages, with only kind and opaque ID', async () => {
  const f = fixture('staffContact');
  f.device('a', 'office-a');
  f.device('b', 'teacher-uid').teacherEmail = f.job.fields.teacherEmail;
  f.device('c', 'other-teacher').teacherEmail = str('other@example.org');
  f.device('d', 'expired');
  f.revoked.add('d');
  f.device('e', 'office-b');
  f.device('f', 'changed');
  f.beforeGet = (id, device) => {
    if (id === 'f') device.fields.teacherEmail = str('teacher@example.org');
  };
  f.device('g', 'office-c');
  f.device('parent', 'teacher-uid', 'parent');
  assert.equal((await f.tick()).done, 0);
  assert.equal((await f.tick()).done, 1);
  assert.equal((await f.tick()).jobs, 0);
  assert.deepEqual(f.verified, ['a', 'd', 'e', 'f', 'g']);
  assert.deepEqual(f.deliveries, ['a', 'e', 'g'].map(id => ({
    id, payload: { kind: 'staffContact', id: 'staffContact_' + contactId },
  })));
});

test('teacher contacts reject malformed office device identities before direct reads', async () => {
  const f = fixture('staffContact');
  f.device('a', 'office').userId = str('other');
  f.device('b', 'office').teacherEmail = str('');
  f.device('c', 'office').familyKey = str(key);
  delete f.device('d', 'office').familyKey;
  assert.equal((await f.tick()).done, 1);
  assert.deepEqual(f.verified, []);
  assert.deepEqual(f.deliveries, []);
});

test('invalid teacher-to-office contacts are closed without reading devices', async () => {
  for (const bad of [
    { teacherEmail: undefined }, { teacherEmail: str('') }, { teacherEmail: str('a@b') },
    { teacherEmail: str('UPPER@example.org') }, { teacherEmail: str('a/b@example.org') },
    { teacherEmail: str('a'.repeat(200) + '@example.org') }, { teacherEmail: str(' a@example.org') },
    { ownerId: str('staff-shared') }, { ownerId: str('') }, { ownerId: str('a/b') }, { ownerId: str('a'.repeat(129)) },
    { familyKey: str(key) }, { familyKey: undefined }, { recipient: { mapValue: { fields: {} } } },
    { createdAt: undefined }, { createdAt: stamp(time - 86401_000) }, { refId: str('non-uuid') },
  ]) {
    const f = fixture('staffContact');
    Object.assign(f.job.fields, bad);
    if (bad.refId) f.job.name = documents + '/pushJobs/staffContact_' + bad.refId.stringValue;
    f.device('office', 'office');
    assert.equal((await f.tick()).done, 1);
    assert.deepEqual(f.queries, ['pushJobs']);
    assert.deepEqual(f.deliveries, []);
  }
});

test('parking alerts only reach active staff without vehicle or family information', async () => {
  const f = fixture('parking');
  Object.assign(f.job.fields,{ownerId:str('staff-shared'),familyKey:str(''),
    recipient:{mapValue:{fields:{ownerId:str('a'),familyKey:str(key)}}}});
  f.device('staff','agent');
  f.device('expired','inactive');
  f.revoked.add('expired');
  f.device('teacher','teacher').teacherEmail = str('teacher@example.org');
  f.device('parent','teacher','parent');
  f.device('bad','user').familyKey = str(key);
  assert.equal((await f.tick()).done,1);
  assert.deepEqual(f.deliveries,[{id:'staff',payload:{kind:'parking',id:'parking_msg'}}]);
  const invalid = fixture('parking');
  invalid.device('staff','agent');
  await invalid.tick();
  assert.deepEqual(invalid.deliveries,[]);
  const closed = fixture('parking');
  Object.assign(closed.job.fields, f.job.fields, { status: str('pending') });
  closed.closed = true;
  closed.device('staff', 'agent');
  assert.equal((await closed.tick()).done, 1);
  assert.deepEqual(closed.queries, ['pushJobs']);
  assert.deepEqual(closed.deliveries, []);
});

test('parking completion reaches only the requesting family, once per active device', async () => {
  const f = fixture('parkingDone');
  f.device('p1', 'a', 'parent');
  f.device('p2', 'a', 'parent');
  f.device('otherOwner', 'b', 'parent');
  f.device('otherFamily', 'a', 'parent', 'd'.repeat(64));
  f.device('teacher', 'a');
  f.device('staff', 'agent');
  f.device('revoked', 'a', 'parent');
  f.revoked.add('revoked');
  assert.equal((await f.tick()).done, 1);
  assert.deepEqual(f.verified, ['p1', 'p2', 'revoked']);
  assert.equal((await f.tick()).jobs, 0);
  assert.deepEqual(f.deliveries, ['p1','p2'].map(id => ({id, payload:{kind:'parkingDone', id:'parkingDone_msg'}})));
});

test('parking completion never guesses a recipient and rechecks the active family at send time', async () => {
  for (const change of [
    f => { delete f.original; },
    f => { delete f.original.fields.recipient; },
    f => { f.original.fields.recipient.mapValue.fields.familyKey = str(''); },
    f => { f.original.fields.refId = str('other'); },
    f => { f.job.fields.ownerId = str('other'); },
    f => { f.job.fields.familyKey = str(key); },
  ]) {
    const f = fixture('parkingDone');
    f.device('p1','a','parent');
    change(f);
    assert.equal((await f.tick()).done, 1);
    assert.deepEqual(f.queries, ['pushJobs']);
    assert.deepEqual(f.deliveries, []);
  }
  const switched = fixture('parkingDone');
  switched.device('p1', 'a', 'parent');
  switched.beforeGet = (_, device) => { device.fields.familyKey = str('e'.repeat(64)); };
  assert.equal((await switched.tick()).done, 1);
  assert.deepEqual(switched.deliveries, []);
});

test('staff contacts recheck email and role after the device query', async () => {
  const f = fixture('contact');
  for (const id of ['changed', 'missing', 'parent']) f.device(id, 'target').teacherEmail = f.job.fields.teacherEmail;
  f.beforeGet = (id, device) => {
    if (id === 'changed') device.fields.teacherEmail = str('other@example.org');
    if (id === 'missing') delete device.fields.teacherEmail;
    if (id === 'parent') device.fields.role = str('parent');
  };
  assert.equal((await f.tick()).done, 1);
  assert.deepEqual(f.verified, ['changed', 'missing', 'parent']);
  assert.deepEqual(f.deliveries, []);
});

test('invalid staff contacts never query or notify devices', async () => {
  for (const bad of [
    { teacherEmail: undefined }, { teacherEmail: str('') }, { teacherEmail: str('no-address') },
    { teacherEmail: str('UPPER@example.org') }, { teacherEmail: str('a/b@example.org') },
    { ownerId: str('other') }, { familyKey: str(key) },
  ]) {
    const f = fixture('contact');
    Object.assign(f.job.fields, bad);
    assert.equal((await f.tick()).done, 1);
    assert.deepEqual(f.queries, ['pushJobs']);
    assert.deepEqual(f.deliveries, []);
  }
});

test('large broadcasts continue by name across bounded ticks without sending twice', async () => {
  const f = fixture('post');
  for (let i = 0; i < 9; i++) f.device('device' + i, 'teacher' + i);
  for (let i = 0; i < 3; i++) assert.equal((await f.tick()).attempted, 3);
  assert.equal(f.job.fields.status.stringValue, 'done');
  assert.equal(new Set(f.deliveries.map((x) => x.id)).size, 9);
  assert.equal(f.deliveries.length, 9);
});

test('expired subscriptions are deleted conditionally and transient failures retry just the failed device', async () => {
  const f = fixture('book');
  for (const id of ['a','b','c','d']) f.device(id, id);
  f.codes.set('b', 503);
  f.codes.set('c', 410);
  f.codes.set('d', 404);
  assert.equal((await f.tick()).deferred, 1);
  f.codes.delete('b');
  const second = await f.tick();
  assert.equal(second.expired, 2);
  assert.equal(f.devices.size, 2);
  assert.deepEqual(f.deliveries.map((x) => x.id), ['a','b','b','c','d']);
  assert.equal(f.job.fields.status.stringValue, 'done');
});

test('permanent transient outage is bounded, and skipped device pages still advance', async () => {
  const f = fixture('alert');
  for (const id of ['a', 'b', 'c', 'd', 'e']) {
    f.device(id, 'a', 'parent');
    if (id !== 'e') f.revoked.add(id);
  }
  f.codes.set('e', 429);
  const first = await f.tick();
  assert.equal(first.scanned, 4);
  assert.equal(first.attempted, 0);
  for (let i = 0; i < 3; i++) await f.tick();
  assert.equal(f.job.fields.status.stringValue, 'done');
  assert.deepEqual(f.deliveries.map((x) => x.id), ['e','e','e']);
});

test('stale jobs are closed and concurrent claims never deliver', async () => {
  const f = fixture('post', 86401_000);
  f.device('id', 'a');
  assert.equal((await f.tick()).done, 1);
  assert.deepEqual(f.queries, ['pushJobs']);
  const active = fixture('post');
  active.device('id', 'a');
  active.race = true;
  assert.equal((await active.tick()).attempted, 0);
  active.race = false;
  active.job.fields.leaseUntil = stamp(time + 1);
  assert.equal((await active.tick()).attempted, 0);
  assert.deepEqual(active.deliveries, []);
});
