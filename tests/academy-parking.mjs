import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parkingRequest, parkingEntry } from '../inbox-data.js';

const profile = {
  ownerId: 'teacher-1', studentId: 'student-1', studentName: '예시',
  parentPhone: 'private-phone', parentKey: 'private-key', records: [{ feedback: 'private' }],
};
const requestId = 'example-1';
const plate = '123가4567';
const createdAt = '2026-12-12T00:00:00.000Z';
const resolvedAt = '2026-12-12T00:03:00.000Z';

test('parking requests normalize full vehicle numbers and disclose only the linked student and request', () => {
  const expected = { id: requestId, scope: 'teacher-1~student-1', studentName: '예시', status: 'pending', plate };
  for (const input of [' 123 가 4567 ', '123가-4567', plate.normalize('NFD')])
    assert.deepEqual(parkingRequest(profile, input, requestId), expected);
  assert.equal(parkingRequest(profile, '서울 12 나 3456', requestId).plate, '서울12나3456');
  assert.equal(parkingRequest(profile, '12나3456', requestId).plate, '12나3456');
  const other = parkingRequest({ ...profile, ownerId: 'teacher-2' }, plate, requestId);
  assert.notEqual(other.scope, expected.scope);
  for (const field of ['studentName', 'ownerId', 'studentId'])
    assert.throws(() => parkingRequest({ ...profile, [field]: '' }, plate, requestId), /학생/);
});

test('incomplete numbers and malformed entries cannot be submitted', () => {
  for (const bad of [null, '', ' ', '4567', '1가4567', '123가456', '1234가4567', '123A4567',
    '경123가4567', '123가45678', '12가가4567', '<b>123가4567</b>'])
    assert.throws(() => parkingRequest(profile, bad, requestId), /차량번호/);
});

test('a pending request is outbound for the family and inbound for staff, with a separate family completion', () => {
  const row = { ...parkingRequest(profile, plate, requestId), createdAt };
  const pending = parkingEntry(row, true);
  const staff = parkingEntry(row, false);
  assert.equal(pending.inbound, false);
  assert.equal(staff.inbound, true);
  assert.equal(staff.kind, 'parking');
  assert.equal(staff.date, createdAt);
  assert.equal(staff.body, plate);
  assert.equal(staff.key, 'parking_' + requestId);
  // Rendering a completed request must never repeat even a stale number.
  const done = { ...row, status: 'done', resolvedAt };
  const received = parkingEntry(done, true);
  const completed = parkingEntry(done, false);
  assert.equal(received.inbound, true);
  assert.equal(received.date, resolvedAt);
  assert.notEqual(received.key, pending.key);
  assert.equal(completed.key, staff.key);
  assert.equal(completed.date, createdAt);
  for (const entry of [received, completed]) {
    assert.match(entry.body, /처리/);
    assert.ok(!JSON.stringify(entry).includes(plate));
    assert.ok(!Object.hasOwn(entry, 'scope'));
  }
});

// Keep the same static rule contract style as the vault and assessment suites.
test('parking rules isolate each family by owner and student, and only staff may close and erase the plate', async () => {
  const rules = await readFile(new URL('../firestore.rules', import.meta.url), 'utf8');
  const section = rules.slice(rules.indexOf('match /parkingRequests/{key}'), rules.indexOf('function relay()'));
  assert.match(section, /p\.scope == profile\.ownerId \+ '~' \+ profile\.studentId/);
  assert.match(section, /allow get, list: if staff\(\) \|\| \(activeFamily\(\) && mine\(resource\.data\)\);/);
  assert.match(section, /allow create: if activeFamily\(\) && mine\(request\.resource\.data\)/);
  assert.ok(section.includes('request.resource.data.studentName == familyData().studentName'));
  assert.ok(section.includes('request.resource.data.id == key'));
  assert.ok(section.includes("request.resource.data.status == 'pending'"));
  assert.ok(section.includes("let jobKey = kind + '_' + key"));
  assert.ok(section.includes('getAfter(/databases/$(database)/documents/pushJobs/$(jobKey)).data'));
  assert.ok(section.includes("job.kind == kind && job.refId == key && job.ownerId == 'staff-shared'"));
  assert.ok(section.includes("job.createdAt == request.time && job.status == 'pending'"));
  assert.ok(section.includes("&& parkingJob('parking');"));
  const pattern = section.match(/request\.resource\.data\.plate\.matches\('([^']+)'\)/)?.[1];
  assert.ok(pattern);
  const valid = new RegExp(pattern);
  for (const value of [plate, '서울12나3456', '12나3456']) assert.ok(valid.test(value));
  for (const value of ['1234', '', '123A4567', '123가45678']) assert.ok(!valid.test(value));
  assert.ok(section.includes("allow update: if staff() && resource.data.status == 'pending'"));
  assert.ok(section.includes("affectedKeys().hasOnly(['status','plate','resolvedAt'])"));
  assert.ok(section.includes("request.resource.data.status == 'done' && request.resource.data.plate == ''"));
  assert.ok(section.includes("request.resource.data.resolvedAt == request.time && parkingJob('parkingDone')"));
  assert.ok(section.includes('allow delete: if false'));
  assert.doesNotMatch(section, /member\(\)|academyUser\(\)/);
});

test('a parking push targets shared staff and requires a matching new request in this family batch', async () => {
  const rules = await readFile(new URL('../firestore.rules', import.meta.url), 'utf8');
  const section = rules.slice(rules.indexOf('function familyParking(p)'), rules.indexOf('function finishing(p)'));
  assert.ok(section.includes('documents/parkingRequests/$(p.refId)'));
  assert.ok(section.includes('getAfter(ref).data'));
  assert.ok(section.includes("activeFamily() && p.ownerId == 'staff-shared' && p.familyKey == ''"));
  assert.ok(section.includes('!exists(ref) && item.id == p.refId && item.createdAt == request.time'));
  assert.ok(section.includes("item.scope == familyData().ownerId + '~' + familyData().studentId"));
  assert.ok(section.includes('p.recipient.ownerId == familyData().ownerId && p.recipient.familyKey == sessionKey()'));
  assert.ok(rules.includes("request.resource.data.kind == 'parking' && familyParking(request.resource.data)"));
});

test('only staff can enqueue completion on the original pending request and cannot choose a recipient', async () => {
  const rules = await readFile(new URL('../firestore.rules', import.meta.url), 'utf8');
  const section = rules.slice(rules.indexOf('match /pushJobs/{jobId}'));
  assert.ok(section.includes("p.kind == 'parking' || !('recipient' in p)"));
  assert.ok(section.includes("allow get, list: if relay();"));
  assert.ok(section.includes("request.resource.data.kind == 'parkingDone' && parkingCompletion(request.resource.data)"));
  const completion = section.slice(section.indexOf('function parkingCompletion(p)'), section.indexOf('function finishing(p)'));
  assert.ok(completion.includes('getAfter(ref).data'));
  assert.ok(completion.includes("staff() && p.ownerId == 'staff-shared' && p.familyKey == ''"));
  assert.ok(completion.includes("get(ref).data.status == 'pending' && item.id == p.refId"));
  assert.ok(completion.includes("item.status == 'done' && item.resolvedAt == request.time && item.plate == ''"));
});
