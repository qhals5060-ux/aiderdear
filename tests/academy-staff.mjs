import test from 'node:test';
import assert from 'node:assert/strict';
import { makeStaff } from '../staff.js';
import { staffData, validateStaff } from '../shared-data.js';

function fixture() {
  let data = staffData(),
    dialog,
    alert,
    view = '';
  const listeners = {};
  const dateKey = (d = new Date(2026, 11, 28)) =>
    [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join(
      '-',
    );
  const esc = (v) =>
    String(v ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('"', '&quot;')
      .replaceAll('<', '&lt;');
  const old = globalThis.document;
  globalThis.document = {
    addEventListener: (key, fn) => {
      listeners[key] = fn;
    },
  };
  let ui;
  try {
    ui = makeStaff({
      get: () => structuredClone(data),
      save: async (next) => {
        data = validateStaff(next);
      },
      esc,
      icon: (name) => name,
      header: (t, a, m) => t + a + m,
      empty: (t) => t,
      prettyDate: (date) => date,
      dateKey,
      toast: (msg) => {
        alert = msg;
      },
      openDialog: (title, body, action) => {
        dialog = { title, body, action };
      },
      confirmDelete: (title, action) => {
        dialog = { title, action };
      },
      render: () => {},
    });
  } finally {
    if (old === undefined) delete globalThis.document;
    else globalThis.document = old;
  }
  const page = (r) => (view = ui.page(r));
  function click(action, kind = '', id = '', day = '') {
    alert = '';
    dialog = null;
    const dataset = { staffAction: action, staffKind: kind, staffId: id, staffDate: day, staffSection: day };
    listeners.click({ target: { closest: () => ({ dataset }) } });
    return dialog;
  }
  const submit = (values) => dialog.action(new Map(Object.entries(values)));
  const edit = (kind, id, values) => {
    click('edit', kind, id);
    return submit(values);
  };
  const update = (kind, id, value) =>
    listeners.change({
      target: {
        dataset: { staffKind: kind, staffId: id },
        hasAttribute: (x) => x === (kind === 'todos' ? 'data-staff-tick' : 'data-staff-status'),
        value,
        checked: value,
      },
    });
  const filter = (kind, key, value) =>
    listeners.input({
      target: {
        dataset: { staffFilter: key },
        value,
        closest: () => ({ dataset: { staffKind: kind }, querySelector: () => null }),
      },
    });
  return {
    ui,
    page,
    click,
    submit,
    edit,
    update,
    filter,
    get alert() {
      return alert;
    },
    get data() {
      return data;
    },
  };
}
test('staff shared schedule handles month changes, day details, edits and deletions', async () => {
  const s = fixture();
  assert.match(s.page('schedule'), /2026년 12월/);
  s.click('next');
  assert.match(s.page('schedule'), /2027년 1월/);
  s.click('prev');
  s.click('today');
  s.click('day', '', '', '2026-12-30');
  assert.match(s.click('edit', 'events').body, /2026-12-30/);
  const input = {
    title: '상담 시간',
    date: '2026-12-30',
    start: '15:00',
    end: '16:00',
    notes: '안내 <script>',
  };
  await assert.rejects(s.submit({ ...input, end: '14:00' }), /종료 시간/);
  await s.submit(input);
  await s.edit('todos', '', { title: '자료 준비', date: input.date });
  await s.edit('memos', '', { body: '일정 조율\n<메모>', date: input.date });
  assert.match(s.page('schedule'), /15:00 – 16:00/);
  assert.doesNotMatch(s.page('schedule'), /<메모>|<script>|data-action=/);
  await s.update('todos', s.data.todos[0].id, true);
  assert.equal(s.data.todos[0].done, true);
  await s.edit('events', s.data.events[0].id, { ...input, title: '재조정' });
  assert.match(s.page('schedule'), /재조정/);
  for (const kind of ['events', 'todos', 'memos']) {
    await s.click('delete', kind, s.data[kind][0].id).action();
    assert.equal(s.data[kind].length, 0);
  }
});
test('staff directories assign a teacher, filter contacts, protect loans and avoid editing accounts', async () => {
  const s = fixture();
  s.page('work');
  s.click('tab', 'teachers');
  const teacher = {
    name: '가상 강사',
    email: 'test@example.invalid',
    subjects: '독서',
    phone: '',
    notes: '',
    status: '재직',
  };
  await s.edit('teachers', '', teacher);
  const teacherId = s.data.teachers[0].id;
  assert.match(s.page('work'), /test@example\.invalid/);
  assert.doesNotMatch(s.page('work'), /권한|로그인|data-action=/);
  s.page('students');
  const student = {
    name: '연습 학생',
    grade: '초등',
    courses: '가상 강좌',
    parentName: '보호자',
    parentPhone: '000-1234-5678',
    status: '재원',
    teacherId,
    notes: '',
  };
  await s.edit('students', '', student);
  const studentId = s.data.students[0].id;
  Object.assign(s.data.students[0],{sourceOwnerId:'owner-a',sourceStudentId:'source-a'});
  await s.edit('students', studentId, {...student,notes:'연결 유지 확인'});
  assert.equal(s.data.students[0].sourceOwnerId,'owner-a');
  assert.equal(s.data.students[0].sourceStudentId,'source-a');
  for (const key of ['가상 강사', '보호자', '0001234', '가상 강좌']) {
    s.filter('students', 'q', key);
    assert.match(s.page('students'), /연습 학생/);
  }
  s.filter('students', 'q', '다른 검색어');
  assert.doesNotMatch(s.page('students'), /연습 학생/);
  s.click('delete', 'teachers', teacherId);
  assert.match(s.alert, /담당 학생/);
  s.data.loans.push({ id: 'a', studentId, title: '테스트', borrowedAt: '2026-12-05', returnedAt: '' });
  s.click('delete', 'students', studentId);
  assert.match(s.alert, /반납/);
  s.data.loans[0].returnedAt = '2026-12-10';
  s.click('delete', 'students', studentId);
  assert.match(s.alert, /대출 이력/);
  await s.edit('students', studentId, { ...student, status: '퇴원', teacherId: '' });
  assert.equal(s.data.loans[0].studentId, studentId);
  assert.equal(s.data.students[0].status, '퇴원');
  await s.click('delete', 'teachers', teacherId).action();
  assert.equal(s.data.teachers.length, 0);
});
test('staff work status persists and concurrent edits cannot clobber or cross sessions', async () => {
  const s = fixture();
  s.page('work');
  const entry = { title: '교재 정리', date: '', teacherId: '', status: '대기', notes: '' };
  await s.edit('tasks', '', entry);
  const id = s.data.tasks[0].id;
  await s.update('tasks', id, '진행 중');
  assert.equal(s.data.tasks[0].status, '진행 중');
  s.click('edit', 'tasks', id);
  s.data.tasks[0].title = '다른 기기에서 변경';
  await assert.rejects(s.submit(entry), /다른 사용자/);
  assert.equal(s.data.tasks[0].title, '다른 기기에서 변경');
  s.click('edit', 'tasks', id);
  s.ui.reset();
  await assert.rejects(s.submit(entry), /다른 사용자/);
  assert.equal(s.ui.page('settings'), '');
});
test('staff complaints follow both student and original teacher even after reassignment', async () => {
  const s = fixture();
  s.data.teachers.push(
    { id: 'first', name: '가상 강사', status: '재직' },
    { id: 'second', name: '다른 강사', status: '재직' },
  );
  const row = {
    id: 'student-1',
    name: '가상 학생',
    parentName: '보호자',
    parentPhone: '',
    teacherId: 'first',
    grade: '가상 학년',
    courses: '가상 강의',
    status: '재원',
  };
  s.data.students.push(row);
  assert.match(s.page('students'), /data-lessons="all"/);
  assert.match(s.page('students'), /data-lessons="reports"/);
  assert.match(s.page('students'), /data-lessons="report" data-student-id="student-1"/);
  assert.match(s.page('students'), /data-lessons="student" data-student-id="student-1"/);
  s.click('history', 'students', row.id, 'complaints');
  assert.match(s.page('students'), /학부모 컴플레인 기록/);
  const input = { date: '2026-12-19', body: '<테스트> 응대 문의', status: '접수', reply: '' };
  s.click('add-history', 'students', row.id, 'complaints');
  await s.submit(input);
  assert.equal(s.data.complaints.length, 1);
  const c = s.data.complaints[0];
  assert.equal(c.teacherId, 'first');
  assert.equal(c.studentId, row.id);
  assert.match(s.page('students'), /&lt;테스트/);
  await s.edit('students', row.id, { ...row, teacherId: 'second' });
  s.page('work');
  s.click('tab', 'teachers');
  s.click('history', 'teachers', 'second', 'complaints');
  assert.doesNotMatch(s.page('work'), /응대 문의/);
  s.click('history', 'teachers', 'first', 'complaints');
  assert.match(s.page('work'), /응대 문의/);
  await s.edit('complaints', c.id, { ...input, status: '처리 완료', reply: '답변 전달함' });
  s.click('history', 'students', row.id, 'complaints');
  assert.match(s.page('students'), /답변 전달함/);
  assert.equal(s.data.complaints.length, 1);
  s.click('delete', 'teachers', 'first');
  assert.match(s.alert, /컴플레인/);
  s.click('delete', 'students', row.id);
  assert.match(s.alert, /연결된 기록/);
  await s.click('delete', 'complaints', c.id).action();
  assert.equal(s.data.complaints.length, 0);
});
test('staff evaluations stay on the correct teacher and validate all three scores', async () => {
  const s = fixture();
  s.data.teachers.push(
    { id: 'a', name: '강사 A', status: '재직' },
    { id: 'b', name: '강사 B', status: '재직' },
  );
  s.page('work');
  s.click('tab', 'teachers');
  s.click('history', 'teachers', 'a', 'evaluations');
  const form = s.click('add-history', 'teachers', 'a', 'evaluations');
  for (const text of ['강의 실력', '원내 소통', '응대 능력']) assert.ok(form.body.includes(text));
  const scores = { date: '2026-12-20', skill: '5', communication: '4', response: '3', notes: '평가 의견' };
  await assert.rejects(s.submit({ ...scores, response: '6' }), /1~5점/);
  await s.submit(scores);
  assert.equal(s.data.evaluations[0].skill, 5);
  assert.equal(s.data.evaluations[0].teacherId, 'a');
  assert.match(s.page('work'), /평가 의견/);
  s.click('history', 'teachers', 'b', 'evaluations');
  assert.doesNotMatch(s.page('work'), /평가 의견/);
  s.click('delete', 'teachers', 'a');
  assert.match(s.alert, /강사 평가/);
  const key = s.data.evaluations[0].id;
  await s.edit('evaluations', key, { ...scores, notes: '수정된 평가', response: '5' });
  assert.equal(s.data.evaluations[0].response, 5);
  await s.click('delete', 'evaluations', key).action();
  assert.equal(s.data.evaluations.length, 0);
});
