import test from 'node:test';
import assert from 'node:assert/strict';
import { newFamilyCode, normalizeMobile, familyKey, familyChanges, familyProjection } from '../family-data.js';
import { createInitialData } from '../academy-domain.js';
const phone = '010-0000-0000';
function setup() {
  const d = createInitialData(['1반', '2반']);
  d.students = [
    {
      id: 's1',
      name: '첫째',
      courseIds: ['course-1'],
      grade: '초5',
      notes: '비공개',
      parentPhone: phone,
      parentKey: 'a'.repeat(64),
    },
    { id: 's2', name: '다른 학생', courseIds: ['course-2'] },
  ];
  const base = {
    studentId: 's1',
    date: '2026-12-12',
    courseId: 'course-1',
    attendance: 'present',
    homework: 'done',
    exam: 'done',
    examScore: '95 / 100',
    feedbackSent: true,
    feedback: '전달한 내용',
  };
  d.records = [
    base,
    { ...base, date: '2026-12-19', feedback: '초안', feedbackSent: false, examScore: '점수 메모' },
    {
      ...base,
      date: '2026-12-26',
      attendance: 'unmarked',
      homework: 'unmarked',
      exam: 'unmarked',
      examScore: '',
      feedback: '초안2',
      feedbackSent: false,
    },
    { ...base, studentId: 's2', feedback: '옆 반' },
  ];
  d.loans = [{ studentId: 's2', title: '옆 반' }];
  d.attachments = [
    {
      studentId: 's1',
      name: '첨삭.pdf',
      id: 'a',
      size: 20,
      type: 'application/pdf',
      createdAt: '2026-12-14T00:00:00Z',
    },
    { studentId: 's2', name: '옆 반.pdf' },
  ];
  return d;
}
test('phone and teacher-issued code must both match', async () => {
  const code = newFamilyCode();
  assert.equal(normalizeMobile('+82 10 0000 0000'), '01000000000');
  const key = await familyKey(phone, code);
  assert.match(key, /^[0-9a-f]{64}$/);
  assert.equal(await familyKey('01000000000', code.toLowerCase().replaceAll('-', '')), key);
  assert.notEqual(await familyKey('010-0000-0001', code), key);
  assert.notEqual(await familyKey(phone, newFamilyCode()), key);
  await assert.rejects(familyKey(phone, ''));
  await assert.rejects(familyKey('1234', code));
});
test('projection omits private notes, drafts, phone, and other students', () => {
  const d = setup(),
    p = familyProjection('teacher', d.students[0], d);
  const text = JSON.stringify(p);
  assert.doesNotMatch(text, /옆 반|다른 학생|비공개|점수 메모|초안|010-0000|parentKey|2반/);
  assert.equal(p.records.length, 2);
  assert.equal(p.records[0].score, '95 / 100');
  assert.equal(p.records[1].score, '');
  assert.equal(p.attachments.length, 1);
  assert.equal(p.courses.length, 1);
  assert.equal(p.records[0].feedback, '전달한 내용');
});
test('revocation, rotation and relevant student changes update only linked projections', () => {
  const d = setup();
  const next = structuredClone(d);
  next.records[3].attendance = 'late';
  next.students[0].notes = '내부용';
  assert.equal(familyChanges('teacher', d, next).length, 0);
  next.records[0].homework = 'missing';
  assert.equal(familyChanges('teacher', d, next)[0].profile.records[0].homework, 'missing');
  next.students[0].parentKey = 'b'.repeat(64);
  const delta = familyChanges('teacher', d, next);
  assert.equal(delta.length, 2);
  assert.equal(delta[0].remove, true);
  assert.equal(delta[1].key, 'b'.repeat(64));
  delete next.students[0].parentKey;
  assert.deepEqual(familyChanges('teacher', d, next), [{ key: 'a'.repeat(64), remove: true }]);
  next.students[1].parentKey = d.students[0].parentKey;
  assert.throws(() => familyChanges('teacher', d, next));
});
import { familyViews } from '../family.js';
const ui = familyViews({
  icon: () => '',
  esc: (x) => String(x || ''),
  btn: (s, a, style, attrs) => '<button data-action="' + a + '" ' + attrs + '>' + s + '</button>',
});
test('roles show only the chosen login and the phone form has two required credentials', () => {
  assert.doesNotMatch(ui.login(), /id="parent-login"|data-action="login"/);
  assert.match(ui.login({ role: 'teacher' }), /data-action="login"/);
  const parent = ui.login({ role: 'parent' });
  assert.match(parent, /name="phone"/);
  assert.match(parent, /name="code"/);
});
test('family portal has no private routes or edit controls and displays only delivered text', () => {
  const data = setup(),
    profile = familyProjection('teacher', data.students[0], data);
  for (const tab of ['records', 'feedback', 'loans', 'attachments', 'library']) {
    const html = ui.portal({ profile, tab });
    assert.doesNotMatch(html, /#students|#courses|data-action="post-|file-input|book-delete|옆 반|초안|기밀/);
    if (tab === 'feedback') assert.match(html, /전달한 내용/);
    if (tab === 'attachments') assert.match(html, /family-download/);
    if (tab === 'records') assert.match(html, /95 \/ 100/);
  }
  assert.doesNotMatch(ui.invite(data.students[0]), /a{64}/);
});
