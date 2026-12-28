import test from 'node:test';
import assert from 'node:assert/strict';
import { borrowChoices, buildMessage, resolveInbox, checkBookRequest, koreaDate } from '../communication.js';
import { entries, messageText, sampleInbox } from '../inbox-data.js';
import { createInitialData } from '../academy-domain.js';
import { familyChanges } from '../family-data.js';

const identity = { ownerId: 't1', studentId: 's1', familyKey: 'a'.repeat(64), id: 'm1' };
const now = '2026-12-31T15:01:00Z';
function fixture() {
  const data = createInitialData();
  data.students.push(
    { id: 's1', name: '학생 가', parentKey: identity.familyKey, courseIds: [] },
    { id: 's2', name: '학생 나', parentKey: 'b'.repeat(64), courseIds: [] },
  );
  return data;
}
const visit = '2027-01-03';
const borrow = () => buildMessage({ kind: 'borrow', book: '예시 도서', body: visit }, identity, now);
const approve = { status: 'done', reply: '확인했습니다.' };

test('messages use trusted identity, strict fields, and validated alert context', () => {
  const row = buildMessage({
    kind: 'request', ownerId: 'other', studentId: 'other', status: 'done', reply: 'x',
    body: ' 상담 부탁드립니다. ', loanId: 'other', book: 'x', week: 5,
  }, identity, now);
  assert.deepEqual(row, {
    ...identity, kind: 'request', body: '상담 부탁드립니다.', status: 'pending', createdAt: now,
    reply: '', resolvedAt: null, book: '', loanId: '', week: 0, lessonDate: '',
  });
  for (const input of [
    { kind: 'unknown' }, { kind: 'request', body: '  ' }, { kind: 'request', body: 'a'.repeat(1201) },
    { kind: 'borrow', book: 'x'.repeat(301), body: visit }, { kind: 'borrow', body: visit },
    { kind: 'return', book: '예시', body: visit }, { kind: 'return', book: '예시', loanId: 'a/b', body: visit },
    { kind: 'alert', body: '알림', week: -1 },
    { kind: 'alert', body: '알림', week: 1.5 }, { kind: 'alert', body: '알림', week: 1000 },
    { kind: 'alert', body: '알림', lessonDate: '2026-02-29' },
  ]) assert.throws(() => buildMessage(input, identity, now));
  const alert = buildMessage({ kind: 'alert', week: 3, lessonDate: '2028-02-29', body: '안내' }, identity);
  assert.equal(alert.week, 3);
  assert.equal(alert.lessonDate, '2028-02-29');
  assert.throws(() => resolveInbox(fixture(), alert, approve));
});

test('declines and text replies leave loans untouched and cannot be resolved twice', () => {
  const data = fixture();
  const declined = resolveInbox(data, borrow(), { status: 'declined' }, now);
  assert.equal(declined.data, data);
  assert.equal(declined.message.status, 'declined');
  assert.throws(() => resolveInbox(data, declined.message, approve));
  const request = buildMessage({ kind: 'request', body: '질문' }, identity, now);
  const result = resolveInbox(data, request, approve, now);
  assert.equal(result.message.reply, approve.reply);
  assert.equal(result.message.resolvedAt, now);
  assert.equal(result.data, data);
  assert.throws(() => resolveInbox(data, request, { status: 'pending' }));
  assert.throws(() => resolveInbox(data, request, { status: 'done', reply: 'x'.repeat(601) }));
});

test('loan approval in Korea creates exactly one loan and updates only its linked family', () => {
  const data = fixture();
  const item = borrow();
  const result = resolveInbox(data, item, approve, now);
  assert.equal(data.loans.length, 0);
  assert.equal(item.status, 'pending');
  assert.equal(result.data.loans[0].borrowedAt, '2027-01-01');
  assert.deepEqual(result, resolveInbox(data, item, approve, now));
  assert.throws(() => resolveInbox(result.data, { ...item, id: 'another', book: '예시도서' }, approve, now));
  const edits = familyChanges('t1', data, result.data);
  assert.equal(edits.length, 1);
  assert.equal(edits[0].key, identity.familyKey);
  assert.equal(edits[0].profile.loans[0].id, result.data.loans[0].id);
  assert.ok(!('studentId' in edits[0].profile.loans[0]));
  assert.throws(() => checkBookRequest(edits[0].profile.loans, item));
});

test('return must match student, title and active loan ID, and cannot predate borrowing', () => {
  const { data } = resolveInbox(fixture(), borrow(), approve, now);
  const request = buildMessage({
    kind: 'return', loanId: data.loans[0].id, book: '예시 도서', body: visit,
  }, { ...identity, id: 'm2' }, now);
  for (const wrong of [{ studentId: 's2' }, { book: '다른 책' }, { loanId: 'other' }])
    assert.throws(() => resolveInbox(data, { ...request, ...wrong }, approve, now));
  assert.throws(() => resolveInbox(data, request, approve, '2026-12-31T14:59:59Z'));
  const result = resolveInbox(data, request, approve, now);
  assert.equal(result.data.loans[0].returnedAt, '2027-01-01');
  assert.equal(data.loans[0].returnedAt, '');
  assert.throws(() => resolveInbox(result.data, request, approve, now));
  assert.throws(() => resolveInbox(result.data, borrow(), approve, now));
});

test('borrow choices contain only catalog titles, excluding open loans and pending applications', () => {
  const loans = [{ title: '책 A' }, { title: '책 B', returnedAt: '2026-12-01' }];
  const pending = borrow();
  const declined = { ...pending, status: 'declined', book: '책 C' };
  const titles = ['책 Ａ', '책 B', '책b', '예시도서', '책 C', '', null, 'z'.repeat(301)];
  assert.deepEqual(borrowChoices(titles, loans, [pending, declined]), ['책 B', '책 C']);
  assert.deepEqual(borrowChoices([], loans, [pending]), []);
});

test('new book visits require a real date on or after Korea today, without free text', () => {
  assert.equal(koreaDate('2026-12-31T14:59:59Z'), '2026-12-31');
  assert.equal(koreaDate(now), '2027-01-01');
  for (const kind of ['borrow', 'return']) {
    const input = { kind, book: '도서', loanId: 'l' };
    for (const body of [undefined, '', '방문', '2026-12-31', '2027-02-29', visit + ' 메모', visit + ' ']) {
      assert.throws(() => buildMessage({ ...input, body }, identity, now), /방문 예정일/);
    }
    for (const body of ['2027-01-01', '2028-02-29']) {
      const row = buildMessage({ ...input, body }, identity, now);
      assert.equal(row.body, body);
      for (const parent of [true, false])
        assert.equal(messageText(entries([row], [], [], parent)[0]), '방문 예정일 · ' + body);
    }
  }
  assert.equal(messageText({ kind: 'request', body: visit }), visit);
  const sample = sampleInbox(Date.parse(now));
  assert.deepEqual(sample.slice(1).map((m) => m.body), ['2027-01-02', '2027-01-02']);
});

test('previous free-text loan requests remain readable and actionable', () => {
  const old = { ...borrow(), body: '수업 후 방문하겠습니다.' };
  assert.equal(messageText(old), old.body);
  const { data } = resolveInbox(fixture(), old, approve, now);
  const back = { ...old, kind: 'return', loanId: old.id, id: 'm2', body: '' };
  assert.equal(resolveInbox(data, back, approve, now).data.loans[0].returnedAt, koreaDate(now));
});

test('guest and signed-out modes cannot subscribe to or mutate the cloud inbox', async () => {
  globalThis.sessionStorage = { getItem: () => '' };
  globalThis.location = new URL('https://localhost/?preview=1');
  const { store } = await import('../academy-store.js?demo-no-messages');
  for (const mode of ['none', 'demo']) {
    if (mode === 'demo') await store.init();
    assert.equal(store.snapshot.mode, mode);
    assert.equal(store.notificationContext(), null);
    store.watchMessages(() => assert.fail())();
    store.watchBoard(() => assert.fail())();
    await assert.rejects(store.sendMessage({ kind: 'request', body: '연습용' }));
    await assert.rejects(store.resolveMessage('m1', approve));
  }
});
