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
  const staff = ui.login({role:'staff'});
  assert.match(staff, /id="staff-login"/);
  assert.equal(staff.match(/<input /g).length,1);
  assert.doesNotMatch(staff, /Google|이메일|preview=1|강사 화면 미리보기/);
  assert.doesNotMatch(ui.login({role:'teacher'}), /preview=1/);
  const parent = ui.login({ role: 'parent' });
  assert.match(parent, /name="phone"/);
  assert.match(parent, /name="code"/);
});
test('family portal has no private routes or edit controls and displays only delivered text', () => {
  const data = setup(),
    profile = familyProjection('teacher', data.students[0], data);
  for (const tab of ['records', 'feedback', 'report', 'loans', 'attachments', 'library']) {
    const html = ui.portal({ profile, tab });
    assert.doesNotMatch(html, /#students|#courses|data-action="post-|file-input|book-delete|옆 반|초안|기밀/);
    if (tab === 'feedback') assert.match(html, /전달한 내용/);
    if (tab === 'attachments') assert.match(html, /family-download/);
    if (tab === 'records') assert.match(html, /95 \/ 100/);
  }
  assert.doesNotMatch(ui.invite(data.students[0]), /a{64}/);
});

test('family reports only display shared scores of the connected child, including a real zero', () => {
  const d = setup();
  d.records[0].assessment = { shared: true, vocabulary: { correct: 0, total: 17 }, writing: [1, 2, 3, 4, 5] };
  d.records[1].assessment = { shared: false, vocabulary: { correct: 803, total: 940 } };
  d.records[3].assessment = { shared: true, vocabulary: { correct: 702, total: 830 } };
  const profile = familyProjection('teacher', d.students[0], d);
  const daily = ui.portal({ profile });
  assert.match(daily, /어휘 정답률.*0%.*0\/17.*주제 이해.*1점.*맞춤법.*5점/s);
  assert.equal(daily.match(/class="lesson-scores"/g).length, 1);
  const report = ui.portal({ profile, tab: 'report' });
  assert.match(report, /data-id="report" role="tab" aria-selected="true"/);
  assert.match(report, /주제 이해/);
  assert.doesNotMatch(report, /점수 메모|전달한 내용|옆 반|2반|비공개|초안/);
  const oldData = setup();
  const oldProfile = familyProjection('teacher', oldData.students[0], oldData);
  const empty = ui.portal({ profile: oldProfile, tab: 'report' });
  assert.equal(ui.portal({ profile: { ...oldProfile, records: d.records.slice(1, 2) }, tab: 'report' }), empty);
});

test('two sent messages from one lesson reach the family without a second attendance row or private fields', () => {
  const data = setup();
  data.records[0].feedbackSentDate = '2026-12-14';
  data.records[0].priorFeedback = [
    { feedback: '첫 번째 전달문', feedbackSent: true, feedbackChatDate: '2026-12-13', notes: '강사 비공개' },
    { feedback: '보류한 초안', feedbackSent: false, staffMemo: '내부용' },
  ];
  data.records[3].priorFeedback = [{ feedback: '다른 반 전달문', feedbackSent: true }];
  const profile = familyProjection('teacher', data.students[0], data);
  assert.doesNotMatch(JSON.stringify(profile), /비공개|내부용|초안|다른 반 전달문|staffMemo|notes/);
  assert.equal(profile.records.filter((r) => r.date === '2026-12-12').length, 1);
  const html = ui.portal({ profile, tab: 'feedback' });
  assert.equal(html.match(/첫 번째 전달문/g)?.length, 1);
  assert.equal(html.match(/전달한 내용/g)?.length, 1);
  const changed = structuredClone(data);
  changed.records[0].priorFeedback[1].feedback = '수정 중인 초안';
  assert.deepEqual(familyChanges('teacher', data, changed), []);
});

test('a sent earlier message survives a newer draft even if the lesson has no other public records', () => {
  const data = setup();
  const changed = structuredClone(data);
  changed.records[2].priorFeedback = [
    { feedback: '이미 전달한 문구', feedbackSent: true, feedbackSentDate: '2026-12-27' },
  ];
  const changes = familyChanges('teacher', data, changed);
  assert.equal(changes.length, 1);
  const { profile } = changes[0];
  assert.doesNotMatch(JSON.stringify(profile), /초안|비공개|옆 반/);
  assert.match(ui.portal({ profile, tab: 'feedback' }), /이미 전달한 문구/);
  changed.records[2].priorFeedback[0].feedbackSent = false;
  const revoked = familyProjection('teacher', changed.students[0], changed);
  assert.doesNotMatch(JSON.stringify(revoked), /이미 전달한 문구|초안/);
});

test('parents get one section per lesson, including corrections uploaded later and file-only lessons', () => {
  const data = setup();
  const file = data.attachments[0];
  file.lessonDate = '2026-12-12';
  data.attachments.push(
    { ...file, id: 'b', name: '보충.png' },
    { ...file, id: 'c', name: '두 번째.pdf', lessonDate: '2026-12-19' },
  );
  data.records[0].feedbackSentDate = '2026-12-13';
  data.records[2].priorFeedback = [{ feedback: '지난 메시지', feedbackSent: true }];
  const profile = familyProjection('teacher', data.students[0], data);
  const html = ui.portal({ profile, tab: 'feedback' });
  assert.equal(ui.portal({ profile, tab: 'attachments' }), html);
  const lessons = [...html.matchAll(/<details class="family-lesson".*?<\/details>/gs)].map(([section]) => section);
  assert.equal(lessons.length, 3);
  assert.match(lessons[0], / open>.*2026\.12\.26.*\(토\).*피드백 1건.*지난 메시지/s);
  assert.match(lessons[1], /2026\.12\.19.*첨삭 1개.*두 번째.pdf/s);
  assert.match(lessons[2], /2026\.12\.12.*피드백 1건 · 첨삭 2개.*전달한 내용/s);
  assert.equal(lessons[2].match(/data-action="family-download"/g)?.length, 2);
  assert.doesNotMatch(lessons[1] + lessons[2], / open>/);
  assert.doesNotMatch(html, /초안|옆 반|2026\.12\.1[34]/);
});

test('a draft alone cannot create a parent lesson or affect the lesson counts', () => {
  const profile = {
    records: [{ date: '2026-12-12', feedbackSent: false, feedback: '내부 초안' }],
    attachments: [],
  };
  const html = ui.portal({ profile, tab: 'feedback' });
  assert.doesNotMatch(html, /<details|내부 초안|2026\.12\.12/);
  assert.match(html, /아직 전달된 피드백이나 첨삭 파일이 없습니다/);
});
