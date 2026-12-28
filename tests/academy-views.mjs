import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRecords } from '../records.js';
import { attendanceLabels } from '../academy-domain.js';

// Pure renderer fixtures: no browser, network, Firebase or real student data.
const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char],
  );
const taskLabels = { unmarked: '미확인', done: '완료', missing: '미완료' };
function fixture() {
  const state = {
    courses: [
      { id: 'c1', title: '논리 & 사고' },
      { id: 'c2', title: '독해반' },
    ],
    students: [
      {
        id: 's1',
        name: '가상학생 <하나>',
        grade: '초5',
        parentName: 'Parent Alpha',
        parentPhone: '010-0000-0001',
        courseIds: ['c1'],
        notes: '메모 <script>alert(1)</script>',
      },
      {
        id: 's2',
        name: '가상학생 둘',
        grade: '초6',
        parentName: 'Parent Beta',
        parentPhone: '010-0000-0002',
        courseIds: ['c2'],
        notes: '',
      },
    ],
    records: [
      {
        id: 'r1',
        studentId: 's1',
        courseId: 'c1',
        date: '2026-12-27',
        attendance: 'absent',
        homework: 'missing',
        exam: 'unmarked',
        examScore: '',
        feedback: '먼저 작성한 피드백',
        feedbackSent: true,
      },
      {
        id: 'r2',
        studentId: 's1',
        courseId: 'c1',
        date: '2026-12-28',
        attendance: 'present',
        homework: 'done',
        exam: 'done',
        examScore: '85 / 100',
        feedback: '새 피드백 <img src=x onerror=alert(1)>',
        feedbackSent: false,
      },
      {
        id: 'r3',
        studentId: 's2',
        courseId: 'c2',
        date: '2026-12-28',
        attendance: 'late',
        homework: 'done',
        exam: 'done',
        examScore: '다른 학생 점수',
        feedback: '다른 학생 피드백',
        feedbackSent: false,
      },
    ],
    loans: [
      {
        id: 'l1',
        studentId: 's1',
        title: '대여 중인 책',
        borrowedAt: '2026-12-01',
        dueAt: '2026-12-20',
        returnedAt: '',
      },
      {
        id: 'l2',
        studentId: 's1',
        title: '반납한 책',
        borrowedAt: '2026-12-10',
        dueAt: '2026-12-20',
        returnedAt: '2026-12-21',
      },
      {
        id: 'l3',
        studentId: 's2',
        title: '다른 학생 도서',
        borrowedAt: '2026-12-01',
        dueAt: '',
        returnedAt: '',
      },
    ],
    attachments: [
      {
        id: 'f"1',
        studentId: 's1',
        name: '첨삭 <초안>.pdf',
        size: 2 * 1024 * 1024,
        createdAt: '2026-12-28T09:00:00Z',
      },
      { id: 'f2', studentId: 's1', name: '작은 이미지.png', size: 100, createdAt: '2026-12-27T09:00:00Z' },
      { id: 'f3', studentId: 's2', name: '다른 학생 파일.jpg', size: 100, createdAt: '2026-12-28T10:00:00Z' },
    ],
    posts: [
      {
        id: 'p1',
        kind: 'notice',
        title: '고정 공지',
        body: '겨울 안내',
        pinned: true,
        courseId: 'c1',
        studentId: '',
        amount: 0,
        status: 'open',
        dueDate: '',
        createdAt: '2026-12-01T09:00:00Z',
      },
      {
        id: 'p2',
        kind: 'payment',
        title: '수강료 요청',
        body: 'Payment ALPHA <script>alert(1)</script>',
        pinned: false,
        courseId: 'c1',
        studentId: 's1',
        amount: 120000,
        status: 'open',
        dueDate: '2026-12-31',
        createdAt: '2026-12-28T09:00:00Z',
      },
      {
        id: 'p3',
        kind: 'question',
        title: '독서 질문',
        body: 'Reading BETA',
        pinned: false,
        courseId: 'c2',
        studentId: 's2',
        amount: 0,
        status: 'done',
        dueDate: '',
        createdAt: '2026-12-27T09:00:00Z',
      },
    ],
  };
  const course = (id) => state.courses.find((row) => row.id === id);
  const student = (id) => state.students.find((row) => row.id === id);
  const btn = (label, action, classes = '', attrs = '') =>
    `<button class="${classes}" data-action="${action}" ${attrs}>${esc(label)}</button>`;
  const view = makeRecords({
    esc,
    icon: (name) => `<svg data-icon="${name}"></svg>`,
    btn,
    empty: (title) => `<p class="empty-state">${esc(title)}</p>`,
    data: () => state,
    course,
    student,
    courseOptions: (selected, title) =>
      `<option value="">${esc(title)}</option>${state.courses.map((row) => `<option value="${row.id}" ${selected === row.id ? 'selected' : ''}>${esc(row.title)}</option>`).join('')}`,
    recordFor: (sid, cid, date) =>
      state.records.find((row) => row.studentId === sid && row.courseId === cid && row.date === date),
    recordSelect: (sid, cid, field, value, labels) =>
      `<select data-student="${esc(sid)}" data-course="${esc(cid)}" data-field="${field}"><option selected value="${value}">${esc(labels[value])}</option></select>`,
    prettyDate: (date) => date,
    dateKey: () => '2026-12-28',
    attendanceLabels,
    taskLabels,
    header: (title, actions = '', meta = '') => `<header><h1>${esc(title)}</h1>${meta}${actions}</header>`,
  });
  return { state, view };
}
const detail = (view, tab, extra = {}) =>
  view.students({
    chosenStudent: 's1',
    chosenCourse: 'c1',
    studentTab: tab,
    recordDate: '2026-12-28',
    ...extra,
  });

test('student index reports linked feedback/files/loans and filters by course and parent search', () => {
  const { view } = fixture();
  const all = view.students({});
  assert.match(all, /가상학생 &lt;하나&gt;/);
  assert.match(all, /전달 전 1/);
  assert.match(all, /대여 중 <strong>1<\/strong>/);
  assert.match(all, /href="#students\/s1\/attachments"><strong>2<\/strong>개/);
  const filtered = view.students({ filterCourse: 'c1' });
  assert.match(filtered, /가상학생 &lt;하나&gt;/);
  assert.doesNotMatch(filtered, /가상학생 둘/);
  const searched = view.students({ search: '  PARENT BETA  ' });
  assert.match(searched, /가상학생 둘/);
  assert.doesNotMatch(searched, /가상학생 &lt;하나&gt;/);
  assert.match(view.students({ search: '없는 학생' }), /검색 결과가 없습니다/);
});

test('student learning view selects the requested date and keeps other student records private', () => {
  assert.deepEqual(attendanceLabels,{present:'출석',late:'지각',absent:'결석'});
  const { view } = fixture();
  const html = detail(view, 'learning');
  assert.match(html, /data-field="attendance"><option selected value="present">출석/);
  assert.match(html, /data-field="homework"><option selected value="done">완료/);
  assert.match(html, /value="85 \/ 100"/);
  assert.match(html, /학부모 Parent Alpha · 010-0000-0001/);
  assert.match(html, /메모 &lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<script>|다른 학생 점수|Parent Beta/);
  const earlier = detail(view, 'learning', { recordDate: '2026-12-27' });
  assert.match(earlier, /data-field="attendance"><option selected value="absent">결석/);
});

test('feedback, file metadata and book statuses stay scoped to their student and escape content', () => {
  const { view } = fixture();
  const feedback = detail(view, 'feedback');
  assert.match(feedback, /새 피드백/);
  assert.doesNotMatch(feedback, /먼저 작성한 피드백|작은 이미지/);
  assert.ok(feedback.indexOf('2026.12.28') < feedback.indexOf('2026.12.27'));
  const previous = detail(view, 'feedback', { recordDate: '2026-12-27' });
  assert.match(previous, /먼저 작성한 피드백/);
  assert.match(previous, /작은 이미지/);
  assert.doesNotMatch(previous, /새 피드백|초안|다른 학생 파일/);
  assert.match(feedback, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(feedback, /전달 전/);
  assert.match(previous, /전달 완료/);
  assert.doesNotMatch(feedback, /<img|다른 학생 피드백/);
  const files = detail(view, 'attachments');
  assert.match(files, /첨삭 &lt;초안&gt;\.pdf/);
  assert.match(files, /2026-12-28/);
  assert.match(files, /2\.00 MB/);
  assert.equal(files, feedback);
  assert.match(previous, /1 KB/);
  assert.match(files, /data-id="f&quot;1"/);
  assert.doesNotMatch(files, /data-id="f"1"|다른 학생 파일/);
  const loans = detail(view, 'loans');
  assert.match(loans, /1권 대여 중/);
  assert.match(loans, /반납 지연/);
  assert.match(loans, /반납 완료/);
  assert.ok(loans.indexOf('대여 중인 책') < loans.indexOf('반납한 책'));
  assert.doesNotMatch(loans, /다른 학생 도서/);
});

test('two messages show the lesson date and keep source timestamps out of the displayed date', () => {
  const { state, view } = fixture();
  const lesson = state.records[1];
  lesson.feedback = '추가로 보낸 글';
  lesson.feedbackSent = true;
  lesson.feedbackSentDate = '2026-12-30';
  lesson.priorFeedback = [
    { feedback: '첫 안내 <예시>', feedbackSent: true, feedbackChatDate: '2026-12-29' },
  ];
  state.records[2].priorFeedback = [{ feedback: '다른 반의 첫 안내', feedbackSent: true }];
  const feedback = detail(view, 'feedback');
  assert.equal(feedback.match(/추가로 보낸 글/g)?.length, 1);
  assert.equal(feedback.match(/첫 안내 &lt;예시&gt;/g)?.length, 1);
  assert.doesNotMatch(feedback, /<예시>|다른 반의 첫 안내|다른 학생 피드백/);
  assert.doesNotMatch(feedback, /발송일|카톡 기록|2026[-.]12[-.](30|29)/);
  assert.equal(feedback.match(/datetime="2026-12-28"/g)?.length, 1);
  assert.match(feedback, /피드백 2 · 첨삭 1/);
  assert.equal(feedback.match(/data-action="feedback-edit"/g)?.length, 2);
  assert.equal(lesson.priorFeedback[0].feedbackChatDate, '2026-12-29');
  const history = detail(view, 'learning');
  assert.equal(history.match(/<td>2026-12-28<\/td>/g)?.length, 1);
  assert.equal(history.match(/<td>출석<\/td>/g)?.length, 1);
});

test('files on a separate day stay accessible and two courses on the same date share one date entry', () => {
  const { state, view } = fixture();
  state.students[0].courseIds.push('c2');
  state.records.push({ ...state.records[1], courseId:'c2', id:'r4', feedback:'독해 피드백' });
  state.attachments[0].lessonDate = '2026-12-19';
  const both = detail(view, 'feedback');
  assert.match(both, /피드백 2 · 첨삭 0/);
  assert.match(both, /새 피드백/);
  assert.match(both, /독해 피드백/);
  assert.equal(both.match(/<option value="2026-12-28"/g)?.length, 1);
  assert.doesNotMatch(both, /초안|다른 학생/);
  const onlyFile = detail(view, 'feedback', { recordDate: '2026-12-19' });
  assert.match(onlyFile, /첨삭 &lt;초안&gt;/);
  assert.match(onlyFile, /data-date="2026-12-19"/);
  assert.match(onlyFile, /data-action="attachment-date"/);
  assert.doesNotMatch(onlyFile, /새 피드백|독해 피드백|작은 이미지|다른 학생/);
  const noRecords = detail(view, 'feedback', { recordDate: '2027-01-02' });
  assert.match(noRecords, /data-date="2027-01-02"/);
  assert.doesNotMatch(noRecords, /data-action="attachment-open"|data-action="feedback-edit"/);
  assert.match(detail(view,'learning'), /data-action="lesson-day" data-id="2026-12-28" data-course="c2"/);
});

test('student and course navigation encode unsafe IDs independently of text escaping', () => {
  const { state, view } = fixture();
  state.students[0].id = 's/"<1';
  state.courses[0].id = 'c/"<1';
  state.students[0].courseIds = ['c/"<1'];
  const html = view.students({ filterCourse: 'c/"<1' });
  assert.match(html, /href="#students\/s%2F%22%3C1"/);
  assert.match(html, /href="#courses\/c%2F%22%3C1"/);
  assert.doesNotMatch(html, /href="#students\/s\/"|href="#courses\/c\/"/);
});

test('post filters combine kind and case-insensitive text, preserve pinned order and show request metadata', () => {
  const { view } = fixture();
  const all = view.posts({});
  assert.ok(all.indexOf('<h2>고정 공지') < all.indexOf('<h2>수강료 요청'));
  assert.ok(all.indexOf('<h2>수강료 요청') < all.indexOf('<h2>독서 질문'));
  const payments = view.posts({ postKind: 'payment', search: '  alpha  ' });
  assert.match(payments, /<h2>수강료 요청<\/h2>/);
  assert.match(payments, /120,000/);
  assert.match(payments, /납부 기한 2026-12-31/);
  assert.match(payments, /href="#students\/s1"/);
  assert.match(payments, /Payment ALPHA &lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(payments, /<script>|<h2>고정 공지|<h2>독서 질문/);
  assert.match(view.posts({ postKind: 'question' }), /답변 완료/);
  assert.match(view.posts({ postKind: 'notice', search: 'alpha' }), /검색 결과가 없습니다/);
});
test('only the writer sees shared post controls and no private roster is resolved', () => {
  const { state, view } = fixture();
  state.posts = [];
  const sharedPosts = [
    { id: 'p', title: '공지', body: '안내', kind: 'notice', ownerId: 'first', studentId: 's1', courseId: 'c1' },
  ];
  const guest = view.posts({ sharedPosts, accountId: 'second' });
  assert.match(guest, /공유/);
  assert.doesNotMatch(guest, /post-edit|post-delete|가상학생|논리 &amp; 사고/);
  const author = view.posts({ sharedPosts, accountId: 'first' });
  assert.match(author, /post-edit/);
  assert.match(author, /post-delete/);
});
test('library gives each signed-in teacher download access and only the uploader can remove a book', () => {
  const { view } = fixture();
  const books = [3, 10, 5].map((n) => ({
    ownerId: 'first',
    name: '교재_' + n + '_테스트.pdf',
    id: 'pdf-' + n,
    size: 15330,
  }));
  const read = view.posts({ books, postKind: 'library', accountId: 'second' });
  assert.equal(read.match(/book-download/g).length, 3);
  assert.doesNotMatch(read, /book-delete|가상학생|studentId/);
  assert.ok(read.indexOf('pdf-5') < read.indexOf('pdf-10'));
  const owner = view.posts({ books, postKind: 'library', accountId: 'first' });
  assert.equal(owner.match(/book-delete/g).length, 3);
});
