import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOOK_TITLES, defaultBooks, normalizeTitle, validateBooks, inventoryRows, availableCopies,
  validateCatalogChange, addCatalogLoan, returnCatalogLoan, makeCatalog,
} from '../catalog.js';

const today = '2027-01-04';
const students = [{ id: 'a', name: '가상 학생' }, { id: 'b', name: '다른 학생' }];
const loan = { id: 'l1', studentId: 'a', title: '노인과 바다', borrowedAt: '2026-12-30', dueAt: '2027-01-03', returnedAt: '' };
const nextLoan = { studentId: 'b', borrowedAt: today, dueAt: '' };

test('catalog starts with ten stable, independent shared titles and no invented stock', () => {
  assert.deepEqual(BOOK_TITLES, [
    '꼴찌에게 보내는 갈채', '노인과 바다', '별을 헤아리며', '동물농장', '공정하다는 착각',
    '기억 전달자', '타임머신', '페스트', '난장이가 쏘아올린 작은 공', '소설가 구보씨의 일일',
  ]);
  const books = validateBooks(defaultBooks());
  assert.deepEqual(books.map((b) => b.title), BOOK_TITLES);
  assert.deepEqual(books, defaultBooks());
  assert.ok(books.every((b) => b.total === null && b.location === '' && b.note === ''));
  books[0].total = 2;
  assert.equal(defaultBooks()[0].total, null);
  assert.equal(normalizeTitle(' Ａ  B   다\n'), 'ab다');
  assert.equal(normalizeTitle('기억  전달자'), normalizeTitle('기억전달자'));
});

test('reject invalid shared metadata, duplicate book names and private fields', () => {
  const [book] = defaultBooks();
  for (const invalid of [
    { total: -1 }, { total: 1.5 }, { total: 10000 }, { total: '2' }, { title: '  ' },
    { note: 'a'.repeat(601) }, { location: 'b'.repeat(101) }, { title: 'c'.repeat(301) },
    { id: 'bad/path' }, { studentId: 'private' },
  ]) assert.throws(() => validateBooks([{ ...book, ...invalid }]));
  assert.throws(() => validateBooks([book, { ...book, title: '다른 도서' }]));
  assert.throws(() => validateBooks([book, { ...book, id: 'b', title: ' 꼴찌에게보내는 갈채' }]));
  assert.throws(() => validateBooks(Array(2001).fill(book)));
  assert.ok(validateBooks([{ ...book, total: 0 }]));
});

test('aggregate stock already includes teacher loans and protects occupied titles from deletion or rename', () => {
  const book = { ...defaultBooks()[1], total: 3 };
  const counts = new Map([['노인과바다', 2]]);
  const before = [book];
  const [row] = inventoryRows(before, [loan], counts);
  assert.equal(row.active, 2);
  assert.equal(row.available, 1);
  assert.equal(availableCopies(book, 9), 0);
  assert.equal(availableCopies(defaultBooks()[2], 2), null);
  assert.throws(() => validateCatalogChange(before, [], [], counts));
  assert.throws(() => validateCatalogChange(before, [{ ...book, title: '변경' }], [], counts));
  assert.throws(() => validateCatalogChange(before, [{ ...book, total: 1 }], [loan], counts));
  assert.throws(() => validateCatalogChange(before, [], [loan], new Map()));
  assert.doesNotThrow(() => validateCatalogChange(before, [{ ...book, total: 2 }], [loan], counts));
});

test('legacy unlisted books are local only, visible for registration, and omitted after return', () => {
  const counts = new Map([['등록외도서', 1], ['비공개도서', 8]]);
  const data = [{ ...loan, title: '등록 외 도서' }];
  const [entry] = inventoryRows([], data, counts);
  assert.equal(entry.title, '등록 외 도서');
  assert.equal(entry.unlisted, true);
  assert.equal(entry.active, 1);
  assert.deepEqual(inventoryRows([], [{ ...loan, returnedAt: today }], counts), []);
  assert.throws(() => validateCatalogChange([], [{ ...defaultBooks()[1], title: '등록외도서', total: 0 }], data, counts));
});

test('new loans check student, dates, duplicate titles and remaining shared stock', () => {
  const data = { students, loans: [loan] }, book = { ...defaultBooks()[1], total: 2 };
  const add = (fields, counts = new Map()) => addCatalogLoan(data, book, counts, { ...nextLoan, ...fields }, today);
  assert.throws(() => add({ studentId: 'a' }));
  assert.throws(() => add({ studentId: 'stranger' }));
  assert.throws(() => add({ borrowedAt: '2027-01-05' }));
  assert.throws(() => add({ dueAt: '2027-01-02' }));
  assert.throws(() => add({}, new Map([['노인과바다', 2]])));
  const after = add({});
  assert.equal(after.length, 2);
  assert.equal(after[1].title, book.title);
  assert.equal(after[1].studentId, 'b');
  assert.equal(after[1].returnedAt, '');
  assert.equal(data.loans.length, 1);
});

test('returns preserve the history and reject stale confirmations or invalid dates', () => {
  const after = returnCatalogLoan([loan], loan, today, today);
  assert.equal(after[0].returnedAt, today);
  assert.equal(loan.returnedAt, '');
  assert.throws(() => returnCatalogLoan(after, loan, today, today));
  assert.throws(() => returnCatalogLoan([{ ...loan, studentId: 'b' }], loan, today, today));
  for (const bad of ['2026-12-29', '2027-01-05', '', '2026-12-32'])
    assert.throws(() => returnCatalogLoan([loan], loan, bad, today));
});

test('catalog renderer restricts private history to the current workspace and escapes labels', () => {
  let role = 'cloud';
  const ui = makeCatalog({
    mode: () => role, books: defaultBooks, counts: () => new Map([['타계정도서', 3]]),
    get: () => ({ students, loans: [loan, { ...loan, id: 'l2', title: '예시 <script>' }] }),
    esc: (s) => String(s).replaceAll('<', '&lt;').replaceAll('>', '&gt;'),
    icon: () => '', header: (t, a) => t + a, empty: (s) => s, dateKey: () => today,
  });
  const view = ui.page();
  assert.match(view, /가상 학생/);
  assert.match(view, /반납 지연/);
  assert.match(view, /미등록 · 목록에 추가/);
  assert.match(view, /예시 &lt;script&gt;/);
  assert.doesNotMatch(view, /<script>|타계정도서/);
  role = 'staff';
  assert.match(ui.page(), /실무자 대출 관리/);
  role = 'demo';
  assert.match(ui.page(), /대출 등록/);
  role = 'parent';
  assert.equal(ui.page(), '');
});
