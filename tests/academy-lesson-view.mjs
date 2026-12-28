import test from 'node:test';
import assert from 'node:assert/strict';
import { makeLessonView } from '../lesson-view.js';

function row(patch = {}) {
  const { lessonDate = '2026-12-26', course = 'a', feedback = '새 피드백', ...fields } = patch;
  return {
    id: 'message-a',
    studentId: 'source-student',
    ownerId: 'owner-a',
    studentName: '가상 학생',
    teacherName: '가상 강사',
    teacherEmail: 'test@example.invalid',
    grade: '테스트 학년',
    lessonDate,
    week: 4,
    createdAt: lessonDate + 'T18:00:00Z',
    courses: [{ id: course, title: '강좌 ' + course }],
    records: [
      {
        courseId: course,
        date: lessonDate,
        attendance: 'present',
        homework: 'done',
        exam: 'done',
        examScore: '85',
        feedback,
      },
    ],
    attachments: [],
    ...fields,
  };
}

function setup(t) {
  const previous = globalThis.document;
  const hooks = {};
  let modal,
    role = 'staff',
    stopped = 0;
  const office = {
    students: [{ id: 'office-student', name: '가상 학생', teacherId: 'local-teacher' }],
    teachers: [{ id: 'local-teacher', name: '강사 이름', email: 'test@example.invalid' }],
  };
  const watchers = [],
    downloads = [];
  globalThis.document = {
    addEventListener: (name, cb) => {
      hooks[name] = cb;
    },
    body: {
      append: (el) => {
        modal = el;
      },
    },
    createElement: () => {
      const events = {};
      return {
        events,
        open: false,
        addEventListener: (name, cb) => {
          events[name] = cb;
        },
        setAttribute() {},
        querySelector: () => null,
        showModal() {
          this.open = true;
        },
        close() {
          this.open = false;
          events.close?.();
        },
        remove() {
          this.removed = true;
        },
      };
    },
  };
  t.after(() => {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  });
  const widget = makeLessonView({
    get: () => office,
    mode: () => role,
    esc: (v) =>
      String(v ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('"', '&quot;'),
    icon: (n) => n,
    toast: () => {},
    prettyDate: (d) => d,
    dateKey: () => '2026-12-26',
    watch: (next, fail) => {
      watchers.push({ next, fail });
      return () => {
        stopped++;
      };
    },
    download: (source, attachment) => downloads.push({ source, attachment }),
  });
  return {
    widget,
    office,
    watchers,
    downloads,
    get modal() {
      return modal;
    },
    get html() {
      return modal.innerHTML;
    },
    get stopped() {
      return stopped;
    },
    role: (r) => {
      role = r;
    },
    open: (student = false, report = false) =>
      hooks.click({
        target: {
          closest: () => ({ dataset: { lessons: report ? (student ? 'report' : 'reports') : (student ? 'student' : 'all'), studentId: 'office-student' } }),
        },
      }),
    update: (rows) => watchers.at(-1).next(rows),
    choose: (key, value) => modal.events.change({ target: { dataset: { lessonFilter: key }, value } }),
    file: () =>
      modal.events.click({
        target: {
          closest: (selector) => (selector === '[data-lesson-file]' ? { dataset: { lessonFile: '0' } } : null),
        },
      }),
  };
}
test('lesson view starts only in staff mode, unsubscribes on reset or close and ignores stale results', (t) => {
  const s = setup(t);
  s.role('cloud');
  s.open();
  assert.equal(s.watchers.length, 0);
  s.role('staff');
  s.open();
  s.update([row()]);
  assert.match(s.html, /새 피드백/);
  s.modal.close();
  assert.equal(s.stopped, 1);
  s.open();
  s.watchers[0].next([row({ feedback: '이전 세션' })]);
  assert.doesNotMatch(s.html, /이전 세션/);
  s.update([]);
  assert.match(s.html, /수업 기록이 없습니다/);
  s.widget.reset();
  assert.equal(s.stopped, 2);
  assert.equal(s.modal.removed, true);
});
test('per-student scope uses exact name and teacher email, latest per course, date selection, safe text and file source', (t) => {
  const s = setup(t);
  s.open(true);
  const attachment = { id: 'one', name: '<첨삭>.pdf', size: 8400 };
  const current = row({ feedback: '강사 <의견>', attachments: [attachment] });
  s.update([
    row({
      id: 'old',
      createdAt: '2026-12-26T15:00:00Z',
      feedback: '예전 피드백',
      attachments: [{ id: 'old', name: 'old.pdf' }],
    }),
    row({ id: 'other', ownerId: 'owner-b', teacherEmail: 'wrong@example.invalid', feedback: '다른 강사' }),
    row({ id: 'name', studentName: '가상 학생2', feedback: '다른 수강생' }),
    row({ id: 'older', lessonDate: '2026-12-19', feedback: '지난 수업' }),
    current,
    row({ id: 'another', course: 'b', feedback: '다른 과목' }),
  ]);
  assert.match(s.html, /강사 &lt;의견>/);
  assert.match(s.html, /다른 과목/);
  assert.doesNotMatch(s.html, /지난 수업|예전 피드백|old\.pdf|다른 강사|다른 수강생|<첨삭>|<의견>/);
  assert.match(s.html, /4주차/);
  assert.match(s.html, /출석/);
  assert.match(s.html, /85/);
  s.file();
  assert.deepEqual(s.downloads, [{ source: current, attachment }]);
  s.choose('date', '2026-12-19');
  assert.match(s.html, /지난 수업/);
  assert.doesNotMatch(s.html, /다른 과목/);
  s.file();
  assert.equal(s.downloads.length, 1);
});
test('office roster is optional in global view, with namespace isolation and duplicate-name confirmation', (t) => {
  const s = setup(t);
  s.office.students = [];
  s.open();
  s.update([
    row({ feedback: '첫 기록' }),
    row({
      ownerId: 'owner-z',
      teacherName: '별도 강사',
      teacherEmail: 'z@example.invalid',
      feedback: '둘째 기록',
    }),
  ]);
  assert.doesNotMatch(s.html, /첫 기록|둘째 기록/);
  assert.match(s.html, /같은 이름/);
  s.choose('person', '0');
  assert.match(s.html, /첫 기록/);
  assert.doesNotMatch(s.html, /둘째 기록/);
  s.choose('person', '1');
  assert.match(s.html, /둘째 기록/);
  assert.doesNotMatch(s.html, /첫 기록/);
  s.watchers[0].fail();
  assert.equal(s.stopped, 1);
  assert.doesNotMatch(s.html, /둘째 기록/);
});
test('a missing teacher email or ambiguous roster row never auto-selects a child', (t) => {
  const s = setup(t);
  s.office.teachers[0].email = '';
  s.open(true);
  s.update([row()]);
  assert.match(s.html, /이메일이 없습니다/);
  assert.doesNotMatch(s.html, /새 피드백/);
  s.choose('person', '0');
  assert.match(s.html, /새 피드백/);
  s.office.teachers[0].email = 'test@example.invalid';
  s.office.students.push({ ...s.office.students[0], id: 'other-id' });
  s.open(true);
  s.update([row()]);
  assert.doesNotMatch(s.html, /새 피드백/);
  assert.match(s.html, /학생 선택/);
});
test('staff sees the actual alert even without other records, keeps earlier messages and isolates the student', (t) => {
  const s = setup(t);
  s.open(true);
  s.update([
    row({ id:'first', alertBody:'첫 번째 <알림>', createdAt:'2026-12-26T06:00:00Z', feedback:'더 이상 보이면 안 되는 피드백' }),
    row({ id:'next', alertBody:'수정 안내입니다.\n자료를 열어 주세요.', records:[] }),
    row({ id:'other', studentName:'다른 학생', alertBody:'다른 학생의 알림' }),
    row({ id:'wrong', teacherEmail:'wrong@example.invalid', alertBody:'다른 강사의 알림' }),
    row({ id:'older', lessonDate:'2026-12-19', alertBody:'예전 수업일의 알림' }),
  ]);
  assert.match(s.html, /학부모 알림.*2026\.12\.27 03:00 발송.*수정 안내입니다\.\n자료를 열어 주세요\..*이전 발송 1건.*첫 번째 &lt;알림>/s);
  assert.doesNotMatch(s.html, /<알림>|더 이상 보이면|다른 학생의 알림|다른 강사의 알림|예전 수업일의 알림/);
  s.choose('date','2026-12-19');
  assert.match(s.html, /예전 수업일의 알림/);
  assert.doesNotMatch(s.html, /수정 안내입니다/);
  s.update([row()]);
  assert.match(s.html, /알림 본문이 저장되지 않은 기록/);
});

function historyRow(patch = {}) {
  const feedbackMessages = ['<첫 안내>\n[이번 주 과제]\n문제 풀이', '글에서 주장과 근거를 찾아 스스로 설명했습니다.'];
  return row({
    id:'historical', origin:'delivered-feedback', createdAt:'2027-03-02T12:00:00Z',
    lessonDate:'2026-12-21', week:3, monthlyStartDate:'2026-12-05',
    feedbackMessages, feedback:feedbackMessages.join('\n\n'), ...patch,
  });
}

test('older delivered texts show the original messages and lesson day without invented alerts, grades or send times', (t) => {
  const s = setup(t);
  s.open(true);
  const entry = historyRow({ alertBody:'보내지 않은 알림', attachments:[{id:'none',name:'없는 파일'}] });
  entry.records[0].assessment = { shared:true, vocabulary:{correct:3,total:10} };
  s.update([entry]);
  assert.match(s.html,/기존 전달 피드백.*2026-12-21.*&lt;첫 안내>\n\[이번 주 과제\].*글에서 주장과 근거/s);
  assert.equal(s.html.match(/class="lv-feedback"/g)?.length,2);
  assert.doesNotMatch(s.html,/2027-03|2027\.03|lv-delivery|lv-earlier|lv-checks|lesson-scores|학부모 알림|보내지 않은 알림|없는 파일/);
  s.open(true,true);
  s.update([entry]);
  assert.match(s.html,/1~4주차/);
  assert.match(s.html,/2026\.12\.05 – 2027\.01\.01/);
  assert.match(s.html,/근거/);
  assert.doesNotMatch(s.html,/첫 안내|문제 풀이|2027-03|2027\.03|없는 파일/);
});

test('real sends supersede imported feedback for the same student, date and course regardless of import time', (t) => {
  const s = setup(t);
  const sent = [
    historyRow({ lessonDate:'2026-12-26', week:4 }),
    row({ id:'previous', createdAt:'2026-12-26T06:00:00Z', alertBody:'첫 알림', feedback:'이전 피드백' }),
    row({ id:'newest', alertBody:'정정 알림', feedback:'두 단어의 의미를 비교하고 어휘를 정확하게 골랐습니다.' }),
  ];
  s.open(true);
  s.update(sent);
  assert.match(s.html,/정정 알림.*이전 발송 1건.*첫 알림.*두 단어/s);
  assert.doesNotMatch(s.html,/이전 피드백|기존 전달 피드백|첫 안내|주장과 근거|2027\.03/);
  s.open(true,true);
  s.update(sent);
  assert.match(s.html,/어휘/);
  assert.doesNotMatch(s.html,/이전 피드백|첫 안내|주장과 근거|2027\.03/);
});

test('an imported student is bound to the original teacher and student IDs even after a name change', (t) => {
  const s = setup(t);
  const student = s.office.students[0];
  Object.assign(student,{sourceOwnerId:'owner-a',sourceStudentId:'source-student'});
  s.office.students.push({...student,id:'other',sourceStudentId:'second-student'});
  const sent = [
    row({studentName:'이전 학생명',alertBody:'선택한 학생에게 보낸 알림',feedback:'글에서 근거를 찾아 주장을 설명했습니다.'}),
    row({id:'second',studentId:'second-student',alertBody:'동명이인 알림',feedback:'다른 학생의 어휘가 향상되었습니다.'}),
    row({id:'third',ownerId:'owner-b',alertBody:'다른 강사 알림',feedback:'다른 강사 수업에서 발표했습니다.'}),
  ];
  s.open(true);
  s.update(sent);
  assert.match(s.html,/선택한 학생에게 보낸 알림/);
  assert.doesNotMatch(s.html,/동명이인 알림|다른 강사 알림|학생 선택/);
  s.open(true,true);
  s.update(sent);
  assert.match(s.html,/근거/);
  assert.doesNotMatch(s.html,/다른 학생의 어휘|다른 강사 수업/);
  delete student.sourceStudentId;
  s.update(sent);
  assert.match(s.html,/연결 정보/);
  assert.doesNotMatch(s.html,/근거|동명이인 알림/);
});

test('file-only delivery remains available without disclosing other dates', (t) => {
  const s = setup(t);
  s.open(true);
  s.update([row({ records: [], attachments: [{ id: 'image', name: '샘플.png' }] })]);
  assert.match(s.html, /샘플.png/);
  s.office.teachers[0].email = 'mismatch@example.invalid';
  s.file();
  assert.equal(s.downloads.length, 0);
  s.update([row()]);
  assert.doesNotMatch(s.html, /샘플.png|새 피드백/);
});

test('staff report is accessible without a date or scores, using only sent lesson text for the chosen identity', (t) => {
  const s = setup(t);
  s.open(true, true);
  const unpublished = row({id:'draft',lessonDate:'2026-12-19',week:3,feedback:'공개하지 않은 발표 과제를 설명했습니다.'});
  unpublished.records[0].feedbackSent = false;
  s.update([
    row({ feedback: '글에서 주장과 근거를 찾아 스스로 설명했습니다.' }),
    row({id:'old',createdAt:'2026-12-26T15:00:00Z',feedback:'이전 원고를 다시 작성한 학생입니다.'}),
    row({id:'wrongteacher',teacherEmail:'other@example.invalid',lessonDate:'2026-12-12',feedback:'틀린 강사의 원고를 발표했습니다.'}),
    row({id:'otherdate',week:6,lessonDate:'2027-01-09',feedback:'어휘의 의미를 정확하게 파악했습니다.'}),
    unpublished,
  ]);
  assert.match(s.html, /학생 리포트/);
  assert.match(s.html, /data-mr="monthly"/);
  assert.match(s.html, /1~4주차/);
  assert.match(s.html, /5~8주차/);
  assert.match(s.html, /어휘/);
  assert.doesNotMatch(s.html, /data-lesson-filter="date"|이전 원고|틀린 강사|공개하지 않은|data-mr="edit"|data-lesson-file/);
});

test('staff report picker spans all dates and never mixes students with the same name', (t) => {
  const s = setup(t);
  s.open(false,true);
  s.update([
    row({feedback:'주장을 뒷받침하는 근거를 제시했습니다.'}),
    row({id:'other',ownerId:'z',lessonDate:'2026-12-19',week:3,feedback:'두 단어의 의미를 비교하고 어휘를 정확하게 골랐습니다.'}),
  ]);
  assert.match(s.html,/학생 선택/);
  assert.doesNotMatch(s.html,/뒷받침|두 단어/);
  s.choose('person','0');
  assert.match(s.html,/근거/);
  assert.doesNotMatch(s.html,/두 단어/);
  s.choose('person','1');
  assert.match(s.html,/어휘/);
  assert.doesNotMatch(s.html,/뒷받침/);
});

test('staff report uses only latest shared scores for the chosen teacher/student across lesson dates', (t) => {
  const s = setup(t);
  s.open();
  const scored = (patch, shared = true) => {
    const snapshot = row(patch);
    snapshot.records[0].assessment = { shared, vocabulary: { correct: 7, total: 10 }, writing: [1, 2, 3, 4, 5] };
    return snapshot;
  };
  const now = row();
  const previous = scored({ id: 'previous', lessonDate: '2026-12-19' });
  const otherTeacher = scored({ id: 'other-owner', ownerId: 'owner-z', lessonDate: '2026-12-12' });
  const otherChild = scored({ id: 'another-child', studentId: 'other-student', lessonDate: '2026-12-05' });
  const hidden = scored({ id: 'hidden', lessonDate: '2026-11-28' }, false);
  const rest = [now, otherTeacher, otherChild, hidden];
  s.update(rest);
  assert.doesNotMatch(s.html, /lv-report|lesson-scores/);
  s.update([previous, ...rest]);
  assert.match(s.html, /lv-report/);
  assert.doesNotMatch(s.html, /class="lesson-scores"/);
  s.choose('date', previous.lessonDate);
  assert.match(s.html, /class="lesson-scores".*70%.*7\/10.*주제 이해.*1점.*맞춤법.*5점/s);
  s.update([previous, ...rest, row({ id: 'resent', lessonDate: previous.lessonDate, createdAt: '2026-12-20T00:00:00Z' })]);
  assert.doesNotMatch(s.html, /lv-report|lesson-scores/);
});
