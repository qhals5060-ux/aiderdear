import test from 'node:test';
import assert from 'node:assert/strict';
import { demoData, starterRemoval, starterSnapshot } from '../academy-demo.js';
import { makeRecords } from '../records.js';
import { createInitialData, endOfClass, validateData } from '../academy-domain.js';
test('class ends exactly three hours after start and empty schedules stay empty', () => {
  assert.equal(endOfClass('18:00'), '21:00');
  assert.equal(endOfClass('10:00'), '13:00');
  assert.equal(endOfClass('10:30'), '13:30');
  assert.equal(endOfClass('22:30'), '01:30');
  assert.equal(endOfClass(''), '');
  const d = demoData();
  d.courses[0].start = '22:30';
  d.courses[0].end = endOfClass('22:30');
  assert.doesNotThrow(() => validateData(d));
});
test('demo has one standalone sample, never reads Firebase or persists local edits', async () => {
  globalThis.location = new URL('https://localhost/?preview=1');
  globalThis.sessionStorage = {
    getItem() {
      return null;
    },
  };
  const { store } = await import('../academy-store.js?isolated-sample');
  await store.init();
  const d = store.snapshot.data;
  assert.equal(d.courses.length, 1);
  assert.equal(d.courses[0].title, '예비초6 논리반');
  assert.equal(d.students.length, 1);
  assert.equal(d.students[0].name, '김윤환');
  assert.equal(d.students[0].parentPhone, '');
  assert.equal(store.snapshot.mode, 'demo');
  assert.equal(store.snapshot.canWrite, true);
  d.records[0].feedback = '임시 입력';
  await store.save(d);
  assert.equal(store.snapshot.data.records[0].feedback, '임시 입력');
  await store.init();
  assert.equal(store.snapshot.data.records[0].feedback, '');
  await assert.rejects(store.getBoard('academyLibrary'));
});

function fakeStore() {
  const docs = new Map();
  const read = (key) => {
    const value = docs.get(key);
    return { exists: () => value !== undefined, data: () => value };
  };
  const firebase = {
    doc: (_, ...parts) => parts.join('/'),
    getDocFromServer: read,
    serverTimestamp: () => 'server-time',
    async runTransaction(_, operation) {
      const changes = new Map();
      const result = await operation({
        get(key) {
          assert.equal(changes.size, 0, 'reads precede writes');
          return read(key);
        },
        set(key, value) {
          if (key.endsWith('/starter')) assert.equal(docs.has(key), false);
          changes.set(key, value);
        },
      });
      changes.forEach((value, key) => docs.set(key, value));
      return result;
    },
  };
  return { docs, open: (uid) => starterSnapshot(firebase, {}, uid) };
}

test('each teacher gets one local-date starter with no demo loans, even after re-login', async () => {
  const { docs, open } = fakeStore();
  const key = 'academyOwners/one/workspace/main';
  const today = demoData().records[0].date;
  const first = await open('one');
  assert.ok(first.exists());
  const { revision, data } = first.data();
  assert.equal(revision, 1);
  assert.equal(data.courses[0].id, 'sample-class');
  assert.match(data.courses[0].description, /예시/);
  assert.equal(data.students[0].id, 'sample-student');
  assert.equal(data.students[0].name, '김윤환');
  assert.equal(data.students[0].parentName, '유시내');
  assert.match(data.students[0].notes, /예시/);
  assert.equal(data.records[0].date, today);
  assert.equal(data.records[0].id, 'sample-record');
  assert.deepEqual(data.loans, []);
  assert.deepEqual(docs.get('academyOwners/one/preferences/starter'), { added: true });
  assert.deepEqual((await open('one')).data(), first.data());
  docs.set(key, { ...first.data(), revision: 2, data: createInitialData() });
  assert.deepEqual((await open('one')).data().data, createInitialData());
  assert.equal((await open('two')).data().data.students.length, 1);
  assert.equal(docs.size, 4);
});

test('merge advances existing revision once, preserving teacher records and outstanding loans', async () => {
  const { docs, open } = fakeStore();
  const original = createInitialData(['수업 A']);
  original.students.push({ id: 'a', name: '학생 A', courseIds: ['course-1'] });
  original.loans.push({ id: 'b', studentId: 'a', title: '도서 A', borrowedAt: '2026-01-01' });
  const before = structuredClone(original);
  docs.set('academyOwners/teacher/workspace/main', { version: 1, revision: 9, data: original });
  const result = (await open('teacher')).data();
  assert.equal(result.revision, 10);
  assert.equal(result.updatedAt, 'server-time');
  assert.deepEqual(result.data.loans, before.loans);
  assert.deepEqual(result.data.students[0], before.students[0]);
  assert.deepEqual(result.data.courses[0], before.courses[0]);
  assert.equal(result.data.students.length, 2);
  assert.equal(result.data.courses.length, 2);
  assert.deepEqual((await open('teacher')).data(), result);
});

test('full workspace and ID collision leave all teacher data untouched', async () => {
  const { docs, open } = fakeStore();
  const full = createInitialData(Array(20).fill('수업'));
  const collision = createInitialData();
  collision.students.push({ id: 'sample-student', name: '학생 A', courseIds: [] });
  for (const [uid, data] of Object.entries({ full, collision })) {
    const saved = { version: 1, revision: 8, data };
    const expected = structuredClone(saved);
    docs.set(`academyOwners/${uid}/workspace/main`, saved);
    assert.deepEqual((await open(uid)).data(), expected);
  }
});

test('removal deletes only the example and its history, keeping private posts and real students', () => {
  const data = demoData();
  data.courses.push(createInitialData(['수업 A']).courses[0]);
  data.students.push({ id: 'a', name: '학생 A', courseIds: ['course-1'] });
  data.records.push({ ...data.records[0], id: 'r', studentId: 'a', courseId: 'course-1' });
  data.loans.push({ ...data.loans[0], id: 'b', studentId: 'a' });
  data.posts.push({
    id: 'p', kind: 'question', status: 'open', title: '질문', studentId: 'sample-student',
    pinned: false, createdAt: new Date().toISOString(),
  });
  const before = structuredClone(data);
  const { next, title } = starterRemoval(data, 'sample-student');
  assert.match(title, /예시 강좌/);
  for (const key of ['courses', 'students', 'records', 'loans']) assert.deepEqual(next[key], [before[key][1]]);
  assert.deepEqual(next.posts, [{ ...before.posts[0], studentId: '' }]);
  assert.deepEqual(data, before);
  assert.throws(() => starterRemoval(data, 'a'));
  assert.throws(() => starterRemoval(data, 'sample-class'));
});

test('preserve reused courses and allow explicit removal of a remaining empty example', () => {
  const data = demoData();
  data.students.push({ id: 'a', name: '학생 A', courseIds: ['sample-class'] });
  const { next } = starterRemoval(data, 'sample-student');
  assert.deepEqual(next.courses, data.courses);
  assert.throws(() => starterRemoval(next, 'sample-class'));
  next.students[0].courseIds = [];
  next.events.push({ id: 'e', courseId: 'sample-class', title: '행사', date: '2026-12-01', start: '', end: '' });
  assert.throws(() => starterRemoval(next, 'sample-class'));
  next.events = [];
  assert.equal(starterRemoval(next, 'sample-class').next.courses.length, 0);
  next.courses[0].title = '새 강좌';
  assert.throws(() => starterRemoval(next, 'sample-class'));
});

test('student detail explains blocking links and attachments and never offers deletion of real namesakes', () => {
  const data = demoData();
  const student = data.students[0];
  const views = makeRecords({
    data: () => data, dateKey: () => '2026-12-01', course: () => data.courses[0], esc: String,
    header: (_, controls) => controls, btn: (title, action, cls, attrs) => `${action} ${attrs} ${title}`,
    empty: () => '', student: () => student, icon: () => '',
  });
  const render = (row = student) => views.studentDetail(row, { studentTab: 'feedback' });
  assert.match(render(), /starter-delete data-id="sample-student" 예시 학생 삭제/);
  assert.doesNotMatch(render({ ...student, id: 'real' }), /starter-delete/);
  assert.equal(views.starterCourseButton('sample-class'), '');
  student.parentKey = 'linked';
  assert.match(render(), /disabled.*학부모 연결을 해제/);
  assert.throws(() => views.starterRemoval(student.id), /학부모 연결/);
  delete student.parentKey;
  data.attachments.push({ studentId: student.id });
  assert.match(render(), /disabled.*첨삭 탭/);
  assert.throws(() => views.starterRemoval(student.id), /첨삭 탭/);
  data.attachments = [];
  data.students = [];
  data.records = [];
  data.loans = [];
  assert.match(views.starterCourseButton('sample-class'), /예시 강좌 삭제/);
});
