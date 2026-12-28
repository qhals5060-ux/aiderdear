import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  createInitialData,
  validateData,
  attachmentType,
  assertAttachmentSignature,
  isTeacher,
  MAX_FILE_SIZE,
  MAX_ATTACHMENT_BYTES,
  validDate,
} from '../academy-domain.js';
function populated() {
  const data = createInitialData(['예비초5 논리반', '예비초6 독해반', '비문학 과학', '문법 기초', '모의UN']);
  data.students.push({
    id: 'student-1',
    name: '검증학생',
    grade: '초5',
    parentName: '',
    parentPhone: '',
    courseIds: ['course-1'],
    notes: '',
  });
  data.records.push({
    id: 'record-1',
    studentId: 'student-1',
    courseId: 'course-1',
    date: '2026-12-28',
    attendance: 'present',
    homework: 'done',
    exam: 'unmarked',
    examScore: '',
    feedback: '',
    feedbackSent: false,
  });
  return data;
}
test('five-course fixture contains no personal material', () => {
  const data = createInitialData(['예비초5 논리반', '예비초6 독해반', '비문학 과학', '문법 기초', '모의UN']);
  assert.deepEqual(
    data.courses.map((row) => row.title),
    ['예비초5 논리반', '예비초6 독해반', '비문학 과학', '문법 기초', '모의UN'],
  );
  assert.equal(data.students.length + data.records.length + data.events.length + data.posts.length, 0);
  assert.deepEqual(validateData(data), data);
});
test('date-specific student records retain checks and reject duplicate keys', () => {
  const data = populated();
  assert.deepEqual(validateData(data), data);
  data.records.push({ ...data.records[0], id: 'duplicate' });
  assert.throws(() => validateData(data), /중복/);
  data.records.pop();
  data.records[0].date = '2026-02-30';
  assert.throws(() => validateData(data), /수업일/);
  assert.equal(validDate('2028-02-29'), true);
  assert.equal(validDate('2027-02-29'), false);
});
test('dangling student/course references are rejected', () => {
  const data = populated();
  data.students = [];
  assert.throws(() => validateData(data), /학생/);
  const data2 = populated();
  data2.courses = [];
  assert.throws(() => validateData(data2), /강좌/);
});
test('imported IDs must be strings and timestamps must be renderable strings', () => {
  const data = populated();
  delete data.students[0].id;
  assert.throws(() => validateData(data), /ID/);
  const other = populated();
  other.posts.push({
    id: 'post-1',
    kind: 'notice',
    title: '공지',
    body: '내용',
    courseId: '',
    studentId: '',
    dueDate: '',
    amount: 0,
    status: 'open',
    pinned: false,
    createdAt: 123,
  });
  assert.throws(() => validateData(other), /작성일/);
});
test('class time and loan return chronology validated', () => {
  const data = populated();
  data.courses[0].start = '17:00';
  data.courses[0].end = '16:00';
  assert.throws(() => validateData(data), /종료/);
  data.courses[0].end = '18:30';
  data.loans.push({
    id: 'book-1',
    studentId: 'student-1',
    title: '독서 자료',
    borrowedAt: '2026-12-28',
    dueAt: '2026-12-27',
    returnedAt: '',
  });
  assert.throws(() => validateData(data), /예정일/);
});
test('courses permit a known start without an end while event and malformed time validation remain strict', () => {
  const data = createInitialData(['예비초5 논리반', '예비초6 독해반', '비문학 과학', '문법 기초', '모의UN']);
  Object.assign(data.courses[0], { days: [1, 3], start: '16:00', end: '' });
  assert.deepEqual(validateData(data).courses[0].days, [1, 3]);
  data.events.push({
    id: 'event-1',
    title: '개별 일정',
    date: '2026-12-28',
    start: '16:00',
    end: '',
    courseId: 'course-1',
    notes: '',
  });
  assert.throws(() => validateData(data), /종료 시간/);
  data.events[0].end = '17:00';
  assert.doesNotThrow(() => validateData(data));
  data.courses[0].start = '25:00';
  assert.throws(() => validateData(data), /시간/);
  Object.assign(data.courses[0], { start: '', end: '17:00' });
  assert.throws(() => validateData(data), /종료 시간/);
  Object.assign(data.courses[0], { start: '17:00', end: '16:00' });
  assert.throws(() => validateData(data), /종료 시간/);
});
test('different teachers start empty and only verified Google users enter the cloud workspace', () => {
  const a = { uid: 'a', emailVerified: true, providerData: [{ providerId: 'google.com' }] };
  assert.equal(isTeacher(null), false);
  assert.equal(isTeacher(a), true);
  assert.equal(isTeacher({ ...a, uid: 'b' }), true);
  assert.equal(isTeacher({ ...a, emailVerified: false }), false);
  assert.equal(isTeacher({ ...a, providerData: [] }), false);
  assert.equal(createInitialData().courses.length, 0);
});
test('actual file signatures, extension/MIME and size checked', () => {
  assert.equal(attachmentType({ name: '첨삭.PDF', type: 'application/pdf', size: 12 }), 'application/pdf');
  assert.throws(() => attachmentType({ name: 'x.svg', type: 'image/svg+xml', size: 10 }), /PDF/);
  assert.throws(() => attachmentType({ name: 'x.pdf', type: 'text/html', size: 10 }), /PDF/);
  assert.throws(
    () => attachmentType({ name: 'x.pdf', type: 'application/pdf', size: MAX_FILE_SIZE + 1 }),
    /5MB/,
  );
  assertAttachmentSignature('application/pdf', new Uint8Array([37, 80, 68, 70, 45]));
  assertAttachmentSignature('image/png', new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]));
  assertAttachmentSignature('image/jpeg', new Uint8Array([255, 216, 255]));
  assert.throws(() => assertAttachmentSignature('application/pdf', new TextEncoder().encode('<html>')), /내용/);
});
test('free quota cap enforced before writes', () => {
  const data = populated();
  for (let i = 0; i < 17; i++)
    data.attachments.push({
      id: `file-${i}`,
      studentId: 'student-1',
      name: `${i}.pdf`,
      type: 'application/pdf',
      size: MAX_FILE_SIZE,
      createdAt: '2026-12-28T00:00:00Z',
    });
  assert.equal(MAX_ATTACHMENT_BYTES, 80 * 1024 * 1024);
  assert.throws(() => validateData(data), /80MB/);
});
test('rules retire legacy paths and require verified owner and advancing revision', async () => {
  const rules = await readFile(new URL('../firestore.rules', import.meta.url), 'utf8');
  assert.match(rules, /request.auth.uid == uid/);
  assert.match(rules, /email_verified == true/);
  assert.match(rules, /sign_in_provider == 'google.com'/);
  assert.match(rules, /match \/academyNotices/);
  assert.match(rules, /match \/academyLibrary/);
  assert.doesNotMatch(rules, /@gmail/);
  assert.match(rules, /match \/\{document=\*\*\} \{ allow read, write: if false; \}/);
  assert.doesNotMatch(rules, /allow (?:read|write): if true/);
  assert.match(rules, /revision == resource.data.revision \+ 1/);
  assert.match(rules, /size <= 5242880/);
  assert.match(rules, /data.size\(\) <= 393216/);
});
