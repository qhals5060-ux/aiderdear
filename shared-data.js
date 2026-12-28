import { createInitialData, MAX_METADATA_BYTES, validDate } from './academy-domain.js';
import { normalizeTitle, defaultBooks, validateBooks } from './catalog.js';

export function staffData() {
  return { ...createInitialData(), teachers: [], evaluations: [], complaints: [], tasks: [], todos: [], memos: [] };
}

const must = (ok, message) => { if (!ok) throw Error(message); };
const text = (value) => typeof value === 'string' && !!value.trim();
const sizeOK = (value) => new TextEncoder().encode(JSON.stringify(value)).length <= MAX_METADATA_BYTES;

export function validateStaff(data) {
  const fields = Object.keys(staffData());
  must(data && Object.keys(data).length === fields.length, '실무 자료 구성이 변경되었습니다.');
  const ids = {};
  for (const key of fields) {
    const max = ['courses', 'records', 'attachments'].includes(key) ? 0 :
      ['students', 'teachers'].includes(key) ? 1000 : 3000;
    const rows = data[key];
    must(Array.isArray(rows) && rows.length <= max, '실무 자료의 항목 수를 확인해 주세요.');
    ids[key] = new Set();
    for (const row of rows) {
      must(typeof row?.id === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(row.id) && !ids[key].has(row.id),
        '중복되거나 잘못된 항목입니다.');
      ids[key].add(row.id);
    }
  }
  for (const row of [...data.students, ...data.teachers]) must(text(row.name), '이름을 입력해 주세요.');
  for (const row of [...data.students, ...data.tasks, ...data.complaints, ...data.evaluations])
    must(!row.teacherId || ids.teachers.has(row.teacherId), '담당 강사를 다시 선택해 주세요.');
  for (const row of [...data.evaluations, ...data.complaints])
    must(ids.teachers.has(row.teacherId) && validDate(row.date), '담당 강사와 날짜를 확인해 주세요.');
  for (const row of data.complaints)
    must(ids.students.has(row.studentId) && text(row.body), '컴플레인 내용과 대상 학생을 확인해 주세요.');
  for (const row of data.evaluations)
    must([row.skill, row.communication, row.response].every(n=>Number.isInteger(n)&&n>=1&&n<=5), '평가는 1~5점으로 입력해 주세요.');
  for (const row of data.loans) {
    must(ids.students.has(row.studentId), '대출 학생을 확인해 주세요.');
    must(text(row.title) && row.title.length <= 300 && validDate(row.borrowedAt), '도서명과 대출일을 확인해 주세요.');
    for (const date of [row.dueAt, row.returnedAt])
      must(!date || (validDate(date) && date >= row.borrowedAt), '반납일은 대출일보다 빠를 수 없습니다.');
  }
  must(sizeOK(data), '실무 공용 자료의 용량 한도에 도달했습니다.');
  return data;
}

// Only the title and open count leave the record owner's workspace.
export function outstanding(rows) {
  const counts = new Map();
  for (const loan of rows) {
    if (loan.returnedAt) continue;
    const key = normalizeTitle(loan.title);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return counts;
}
export function loanDelta(before, after) {
  const old = outstanding(before), next = outstanding(after);
  const changes = new Map();
  for (const title of new Set([...old.keys(), ...next.keys()])) {
    const n = (next.get(title) || 0) - (old.get(title) || 0);
    if (n) changes.set(title, n);
  }
  return changes;
}
export function catalogSnapshot(value) {
  if (!value) return { revision: 0, books: defaultBooks(), counts: new Map() };
  must(value.version === 1 && Number.isSafeInteger(value.revision) && value.revision > 0 &&
    value.counts && typeof value.counts === 'object' && !Array.isArray(value.counts), '도서관 자료를 확인해 주세요.');
  validateBooks(value.books);
  const counts = new Map();
  for (const [key, n] of Object.entries(value.counts)) {
    must(key.startsWith('t-') && Number.isSafeInteger(n) && n >= 0, '도서별 대출 현황을 확인해 주세요.');
    if (n) counts.set(key.slice(2), n);
  }
  return { revision: value.revision, books: value.books, counts };
}
// Parent requests use titles only. Inventory, notes and private loans stay separate.
export function borrowTitles(books) {
  return validateBooks(books).map(book=>book.title.trim());
}
export function catalogFields({ revision, books, counts }) {
  validateBooks(books);
  must(counts.size <= 3000, '대출 중인 도서의 종류가 한도를 넘었습니다.');
  const data = { version: 1, revision: revision + 1, books,
    counts: Object.fromEntries([...counts].map(([title, n]) => ['t-' + title, n])) };
  must(sizeOK(data), '도서관 자료의 용량 한도에 도달했습니다.');
  return data;
}
export function changeCounts(current, delta) {
  const counts = new Map(current.counts);
  const catalog = new Map(current.books.map((b) => [normalizeTitle(b.title), b]));
  for (const [title, change] of delta) {
    const next = (counts.get(title) || 0) + change;
    const book = catalog.get(title);
    if (book && change > 0 && book.total != null && next > book.total)
      throw Error('『' + book.title + '』의 대출 가능 수량이 부족합니다. 보유 권수를 확인해 주세요.');
    if (next > 0) counts.set(title, next);
    else counts.delete(title);
  }
  return { ...current, counts };
}
export function replaceBooks(current, previous, books) {
  validateBooks(books);
  const stable = (rows) => JSON.stringify(rows.map(({id,title,total,location,note}) => [id,title,total,location,note]));
  must(stable(current.books) === stable(previous), '다른 사용자가 도서를 변경했습니다. 창을 닫고 다시 열어 주세요.');
  const byId = new Map(books.map((b) => [b.id, b]));
  for (const old of current.books) {
    const title = normalizeTitle(old.title);
    if (current.counts.get(title)) {
      const next = byId.get(old.id);
      must(next && normalizeTitle(next.title) === title, '대출 중인 도서는 이름을 변경하거나 삭제할 수 없습니다.');
    }
  }
  for (const b of books)
    must(b.total == null || b.total >= (current.counts.get(normalizeTitle(b.title)) || 0),
      '보유 권수를 현재 대출 수보다 적게 설정할 수 없습니다.');
  return { ...current, books };
}
