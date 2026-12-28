import { deliver } from './deliver.mjs';

// A scheduled worker only. The Firebase ID token has no application or admin
// privileges: the relay account is authorized exclusively by Firestore rules.
const TOKEN_URL = 'https://securetoken.googleapis.com/v1/token?key=AIzaSyALzfkvB9MscSFBxz6I4mtHtCmx1G5bdaw';
const API = 'https://firestore.googleapis.com/v1/';
const ROOT = 'projects/aiderdear-1bbca/databases/(default)/documents';
const JOB_LIMIT = 4, SCAN_LIMIT = 4, SEND_LIMIT = 3, RETRIES = 3;
const DAY = 86400_000;
const deviceId = /^[A-Za-z0-9_-]{1,100}$/;
const documentId = (doc) => doc.name.split('/').pop();
const string = (v) => ({ stringValue: v });
const stringAt = (doc, name) => doc.fields[name]?.stringValue || '';
const stamp = (ms) => ({ timestampValue: new Date(ms).toISOString() });
const at = (doc, key) => Date.parse(doc.fields[key]?.timestampValue);
const field = (fieldPath) => ({ fieldPath });
let cached;

async function tokenFor(env, request, now) {
  if (!env.REFRESH_TOKEN) throw Error('Relay authorization missing');
  if (cached?.source === env.REFRESH_TOKEN && cached.until > now) return cached.id;
  const response = await request(TOKEN_URL, {
    method: 'POST',
    redirect: 'error',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: env.REFRESH_TOKEN }).toString(),
  });
  if (!response.ok) throw Error('Relay authorization failed');
  const auth = await response.json();
  if (!auth.id_token) throw Error('Relay session missing');
  cached = {
    source: env.REFRESH_TOKEN,
    id: auth.id_token,
    until: now + Math.max(0, Number(auth.expires_in) - 300) * 1000,
  };
  return cached.id;
}

function database(request, token) {
  const call = async (method, path, data, skip = []) => {
    const res = await request(API + path, {
      method, redirect: 'error',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      ...(data ? { body: JSON.stringify(data) } : {}),
    });
    if (res.status === 401 && cached?.id === token) cached = undefined;
    if (skip.includes(res.status)) {
      await res.body?.cancel();
      return null;
    }
    if (!res.ok) throw Error('Relay database unavailable (' + res.status + ')');
    return res.json();
  };
  return {
    async query(collectionId, key, value, limit, cursor = '', office = false) {
      const devices = collectionId === 'pushDevices';
      const structuredQuery = {
        from: [{ collectionId }],
        where: { fieldFilter: { field: field(key), op: 'EQUAL', value: string(value) } },
        orderBy: [{ field: field('__name__'), direction: 'ASCENDING' }],
        limit,
      };
      // The list response deliberately excludes subscription endpoints and keys.
      if (devices) {
        const fields = office ? ['teacherEmail','userId','ownerId','familyKey','role'] :
          key === 'teacherEmail' ? ['teacherEmail', 'role'] : ['ownerId', 'familyKey', 'role'];
        structuredQuery.select = { fields: fields.map(field) };
      }
      if (cursor) structuredQuery.startAt = {
        values: [{ referenceValue: ROOT + '/pushDevices/' + cursor }], before: false,
      };
      const results = await call('POST', ROOT + ':runQuery', { structuredQuery });
      return results.map((row) => row.document).filter(Boolean);
    },
    async patch(doc, fields) {
      const params = new URLSearchParams({ 'currentDocument.updateTime': doc.updateTime });
      for (const name of Object.keys(fields)) params.append('updateMask.fieldPaths', name);
      const result = await call('PATCH', doc.name + '?' + params, { fields }, [409, 412]);
      if (result) doc.updateTime = result.updateTime;
      return Boolean(result);
    },
    // A direct read rechecks the teacher allowlist or active session at send time.
    active: (name) => call('GET', name, null, [403, 404]),
    remove: (doc) => call('DELETE', doc.name + '?currentDocument.updateTime=' +
      encodeURIComponent(doc.updateTime), null, [404, 409, 412]),
  };
}

function matches(job, device) {
  const role = stringAt(device, 'role');
  const sameOwner = stringAt(job, 'ownerId') === stringAt(device, 'ownerId');
  switch (stringAt(job, 'kind')) {
    case 'book':
    case 'post':
      return role === 'teacher';
    case 'request':
      return role === 'teacher' && sameOwner;
    case 'staffContact':
    case 'parking':
      // Office devices use the school role without an instructor email.
      // The per-device read also requires a live staff session.
      return role === 'teacher' && device.fields.teacherEmail === undefined && !!stringAt(device,'userId') &&
        device.fields.familyKey?.stringValue === '' && stringAt(device,'ownerId') === stringAt(device,'userId');
    case 'contact':
      return role === 'teacher' && !!stringAt(device, 'teacherEmail') &&
        stringAt(device, 'teacherEmail') === stringAt(job, 'teacherEmail');
    case 'result':
    case 'parkingDone':
    case 'alert':
      return role === 'parent' && sameOwner && /^[a-f0-9]{64}$/.test(stringAt(job, 'familyKey')) &&
        stringAt(job, 'familyKey') === stringAt(device, 'familyKey');
    default:
      return false;
  }
}

function subscription(device) {
  const s = device.fields.subscription?.mapValue?.fields;
  const k = s?.keys?.mapValue?.fields;
  if (!s?.endpoint?.stringValue || !k?.auth?.stringValue || !k.p256dh?.stringValue) return null;
  return { endpoint: s.endpoint.stringValue, keys: { auth: k.auth.stringValue, p256dh: k.p256dh.stringValue } };
}

async function processJob(db, job, env, send, now, stats) {
  const kind = stringAt(job, 'kind'), id = documentId(job);
  if (stringAt(job, 'status') !== 'pending' || at(job, 'leaseUntil') > now()) return;
  const expired = () => !(at(job, 'createdAt') > now() - DAY);
  const finish = async () => {
    if (await db.patch(job, { status: string('done'), leaseUntil: stamp(0) })) stats.done++;
  };
  if (expired() || !deviceId.test(stringAt(job, 'refId')) || id !== kind + '_' + stringAt(job, 'refId'))
    return finish();

  let targetField = 'role', targetValue = 'teacher', audience = job;
  if (kind === 'parking' || kind === 'parkingDone') {
    if (stringAt(job,'ownerId') !== 'staff-shared' || job.fields.familyKey?.stringValue !== '' ||
        'teacherEmail' in job.fields) return finish();
    const ref = stringAt(job, 'refId');
    if (kind === 'parking') {
      // A staff member can close the request in the app before the next scheduled run.
      if (await db.active(ROOT + '/pushJobs/parkingDone_' + ref)) return finish();
    } else {
      // Only the parent can set the return address, in the original private job.
      // Never use a recipient supplied by the staff device or expose it in the payload.
      const original = await db.active(ROOT + '/pushJobs/parking_' + ref);
      const recipient = original?.fields.recipient?.mapValue?.fields;
      if (!recipient || stringAt(original, 'kind') !== 'parking' || stringAt(original, 'refId') !== ref ||
          stringAt(original, 'ownerId') !== 'staff-shared' || original.fields.familyKey?.stringValue !== '' ||
          !/^[A-Za-z0-9_-]{1,128}$/.test(recipient.ownerId?.stringValue || '') ||
          !/^[a-f0-9]{64}$/.test(recipient.familyKey?.stringValue || '')) return finish();
      audience = { fields: { kind: job.fields.kind, ownerId: recipient.ownerId, familyKey: recipient.familyKey } };
      targetField = 'familyKey';
      targetValue = stringAt(audience, targetField);
    }
  } else if (kind === 'staffContact') {
    // Firestore verifies the sender at creation. Their email never selects recipients.
    const owner = stringAt(job, 'ownerId'), email = stringAt(job, 'teacherEmail');
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(stringAt(job, 'refId')) ||
        !/^[A-Za-z0-9_-]{1,128}$/.test(owner) || owner === 'staff-shared' ||
        job.fields.familyKey?.stringValue !== '' || 'recipient' in job.fields ||
        email.length > 200 || email !== email.toLowerCase() || !/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(email))
      return finish();
  } else if (kind === 'contact') {
    targetField = 'teacherEmail';
    targetValue = stringAt(job, targetField);
    if (stringAt(job, 'ownerId') !== 'staff-shared' || job.fields.familyKey?.stringValue !== '' ||
        targetValue.length > 200 || targetValue !== targetValue.toLowerCase() ||
        !/^[^\s@/]+@[^\s@/]+$/.test(targetValue)) return finish();
  } else if (kind === 'alert' || kind === 'result') {
    targetField = 'familyKey';
    targetValue = stringAt(job, targetField);
  }
  const cursor = stringAt(job, 'cursor');
  const count = SCAN_LIMIT - stats.scanned;
  const office = kind === 'parking' || kind === 'staffContact';
  const devices = await db.query('pushDevices', targetField, targetValue, count + 1, cursor, office);
  if (!devices.length) return finish();

  // A CAS on updateTime makes overlapping runs harmless. An interrupted run
  // resumes at the last acknowledged device, never at the start of a large job.
  const lease = () => stamp(now() + 55_000);
  if (!await db.patch(job, { leaseUntil: lease() })) return;
  let last = cursor;
  let index = 0;
  for (; index < devices.length && stats.scanned < SCAN_LIMIT && stats.attempted < SEND_LIMIT; index++) {
    const row = devices[index], target = documentId(row);
    stats.scanned++;
    if (!deviceId.test(target)) throw Error('Invalid device ID');
    if (!matches(audience, row)) { last = target; continue; }
    const active = await db.active(row.name);
    const sub = active && matches(audience, active) && subscription(active);
    if (!sub) { last = target; continue; }
    if (expired()) return finish();
    stats.attempted++;
    let code;
    try {
      code = (await send(sub, { kind, id }, env)).status;
    } catch {
      code = 0;
    }
    if (code >= 200 && code < 300) stats.sent++;
    else if (code === 410 || code === 404) {
      await db.remove(active);
      stats.expired++;
    } else if (!code || code === 408 || code === 429 || code >= 500) {
      const attempts = (stringAt(job, 'retryDevice') === target ? Number(job.fields.attempts?.integerValue) : 0) + 1;
      if (attempts < RETRIES) {
        await db.patch(job, {
          cursor: string(last), attempts: { integerValue: String(attempts) },
          retryDevice: string(target), leaseUntil: stamp(0),
        });
        stats.deferred++;
        return;
      }
    }
    last = target;
    if (index + 1 === devices.length) return finish();
    const pause = stats.attempted === SEND_LIMIT || stats.scanned === SCAN_LIMIT;
    if (!await db.patch(job, {
      cursor: string(last), retryDevice: string(''), attempts: { integerValue: '0' },
      leaseUntil: pause ? stamp(0) : lease(),
    }) || pause) return;
  }
  if (index === devices.length) return finish();
  await db.patch(job, { cursor: string(last), leaseUntil: stamp(0) });
}

// dryRun only refreshes the restricted session and counts pending jobs. It never
// reads devices, writes a checkpoint, or submits a notification.
export async function run(env, { dryRun = false, request = fetch, send = deliver, now = Date.now } = {}) {
  const db = database(request, await tokenFor(env, request, now()));
  const jobs = await db.query('pushJobs', 'status', 'pending', JOB_LIMIT);
  const stats = { jobs: jobs.length, done: 0, scanned: 0, attempted: 0, sent: 0, expired: 0, deferred: 0 };
  if (!dryRun) {
    for (const job of jobs) {
      if (stats.scanned >= SCAN_LIMIT || stats.attempted >= SEND_LIMIT) break;
      await processJob(db, job, env, send, now, stats);
    }
  }
  return stats;
}

export default {
  async scheduled(_event, env) { await run(env); },
};
