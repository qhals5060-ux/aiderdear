import test from 'node:test';
import assert from 'node:assert/strict';
import { lessonForStaff, publishLesson, forLesson } from '../staff-lessons.js';
import { loanDelta, changeCounts, replaceBooks, staffData, validateStaff } from '../shared-data.js';

const date = '2026-12-19';
const message = {
  id: 'alert',
  kind: 'alert',
  ownerId: 'teacher',
  studentId: 'student',
  week: 3,
  lessonDate: date,
  body: '학부모에게 실제 발송한 본문',
  familyKey: 'private',
};
const user = { uid: 'teacher', name: '연습 강사', email: 'teacher@example.invalid' };
const record = {
  studentId: 'student',
  courseId: 'class',
  date,
  examScore: 0,
  feedback: '전달함',
  feedbackSent: true,
  priorFeedback: [
    { feedback: 'private', feedbackSent: false },
    { feedback: '추가 전달', feedbackSent: true },
  ],
};
const data = {
  students: [{ id: 'student', name: '연습 학생', courseIds: ['class'], notes: 'private' }],
  courses: [
    { id: 'class', title: '연습 수업' },
    { id: 'other', title: 'private' },
  ],
  records: [
    { ...record, studentId: 'other', feedback: 'private' },
    { ...record, date: '2026-12-12', feedback: 'private' },
    { ...record, courseId: 'other', feedback: 'private' },
    record,
  ],
  attachments: [
    {
      id: 'file',
      studentId: 'student',
      name: '1219_연습.pdf',
      type: 'application/pdf',
      size: 42,
      createdAt: '2026-12-21T05:00:00Z',
    },
    { id: 'other', studentId: 'other' },
  ],
};
const project = (patch = {}, fileIds = ['file', 'file']) =>
  lessonForStaff(data, user, { ...message, ...patch }, { courseId: 'class', fileIds });

test('staff snapshot restricts lesson, student, course, delivered feedback and chosen files', () => {
  const lesson = project();
  assert.equal(lesson.alertBody, message.body);
  assert.equal(lesson.records.length, 1);
  assert.equal(lesson.records[0].feedback, '전달함\n\n추가 전달');
  assert.equal(lesson.records[0].examScore, '0');
  assert.doesNotMatch(JSON.stringify(lesson), /private/);
  assert.deepEqual(
    lesson.attachments.map((f) => f.id),
    ['file'],
  );
  assert.equal(forLesson(data.attachments[0], date), true);
  assert.equal(forLesson(data.attachments[0], '2026-12-21'), false);
  for (const patch of [{ kind: 'request' }, { ownerId: 'other' }, { week: 0 }, { lessonDate: '2026-02-30' }])
    assert.throws(() => project(patch));
  assert.throws(() => project({}, ['other']));
  assert.throws(() => project({}, ['a', 'b', 'c', 'd', 'e']), /4개/);
  assert.throws(() => lessonForStaff(data, user, message, { courseId: 'other' }));
});

test('notification, projection and exact attachment grants share one write batch', () => {
  const writes = [],
    stamp = Symbol();
  const ctx = { firebase: { doc: (_, ...path) => path.join('/'), serverTimestamp: () => stamp } };
  publishLesson({ set: (...args) => writes.push(args) }, ctx, 'message-ref', message, project());
  assert.deepEqual(
    writes.map(([key]) => key),
    ['message-ref', 'staffLessons/alert', 'staffFileGrants/teacher/files/file'],
  );
  assert.equal(writes[0][1].createdAt, stamp);
  assert.equal(writes[1][1].createdAt, stamp);
  assert.equal(writes[1][1].alertBody, writes[0][1].body);
  assert.equal('familyKey' in writes[1][1], false);
  assert.deepEqual(writes[2][1], {
    ownerId: 'teacher',
    studentId: 'student',
    fileId: 'file',
    alertId: 'alert',
  });
});

test('normalized loan counts enforce stock, ignore returned copies and preserve previous revisions', () => {
  const book = { id: 'b', title: '연습 A', total: 2, location: '', note: '' };
  const before = { books: [book], counts: new Map(), revision: 1 };
  const loans = [{ title: '연습 a' }, { title: '연습Ａ' }, { title: '연습 A', returnedAt: date }];
  const active = changeCounts(before, loanDelta([], loans));
  assert.deepEqual([...active.counts], [['연습a', 2]]);
  assert.equal(before.counts.size, 0);
  assert.throws(() => changeCounts(active, loanDelta([], loans.slice(0, 1))), /수량/);
  assert.equal(changeCounts(active, loanDelta(loans, [])).counts.size, 0);
  for (const books of [[], [{ ...book, title: '변경' }], [{ ...book, total: 1 }]])
    assert.throws(() => replaceBooks(active, [book], books));
  assert.throws(() => replaceBooks(active, [], [book]), /다른 사용자/);
  assert.equal(replaceBooks(active, [book], [{ ...book, total: null }]).books[0].total, null);
});

test('staff data requires linked people, valid complaint dates, 1–5 ratings and valid loans', () => {
  const shared = {
    ...staffData(),
    teachers: [{ id: 't', name: '연습 강사' }],
    students: [{ id: 's', name: '연습 학생', teacherId: 't' }],
    evaluations: [{ id: 'e', teacherId: 't', date, skill: 1, communication: 3, response: 5 }],
    complaints: [{ id: 'c', teacherId: 't', studentId: 's', date, body: '테스트' }],
    loans: [{ id: 'l', studentId: 's', title: '연습', borrowedAt: date, returnedAt: date }],
  };
  assert.doesNotThrow(() => validateStaff(shared));
  for (const [key, patch] of [
    ['evaluations', { response: 6 }],
    ['evaluations', { communication: 2.5 }],
    ['complaints', { studentId: 'unknown' }],
    ['complaints', { date: '2026-02-30' }],
    ['students', { teacherId: 'other' }],
    ['loans', { returnedAt: '2026-12-18' }],
  ]) {
    assert.throws(() => validateStaff({ ...shared, [key]: [{ ...shared[key][0], ...patch }] }));
  }
});
