import { uid, validDate } from './academy-domain.js';

export const BOOK_TITLES = Object.freeze([
  '꼴찌에게 보내는 갈채',
  '노인과 바다',
  '별을 헤아리며',
  '동물농장',
  '공정하다는 착각',
  '기억 전달자',
  '타임머신',
  '페스트',
  '난장이가 쏘아올린 작은 공',
  '소설가 구보씨의 일일',
]);
export const defaultBooks = () => BOOK_TITLES.map((title, i) => ({
  id: 'book-' + (i + 1), title, total: null, location: '', note: '',
}));
export const normalizeTitle = (title) => String(title ?? '').normalize('NFKC').toLowerCase().replace(/\s+/g, '');
export function validateBooks(rows) {
  if (!Array.isArray(rows) || rows.length > 2000) throw Error('도서는 최대 2,000종까지 등록할 수 있습니다.');
  const ids = new Set(), titles = new Set();
  for (const row of rows) {
    if (typeof row?.id !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(row.id) || ids.has(row.id))
      throw Error('도서 등록 정보를 확인해 주세요.');
    if (Object.keys(row).some((k) => !['id', 'title', 'total', 'location', 'note'].includes(k)))
      throw Error('도서 정보 형식을 확인해 주세요.');
    if (typeof row.title !== 'string' || !normalizeTitle(row.title) || /[\r\n]/.test(row.title) || row.title.length > 300)
      throw Error('도서명을 300자 이내로 입력해 주세요.');
    if (titles.has(normalizeTitle(row.title))) throw Error('이미 등록된 도서명입니다. 기존 도서의 보유 수량을 수정해 주세요.');
    if (row.total !== null && (!Number.isInteger(row.total) || row.total < 0 || row.total > 9999))
      throw Error('보유 수량은 0~9,999 사이의 정수로 입력해 주세요.');
    if (typeof row.location !== 'string' || row.location.length > 100 || typeof row.note !== 'string' || row.note.length > 600)
      throw Error('위치는 100자, 메모는 600자 이내로 입력해 주세요.');
    ids.add(row.id);
    titles.add(normalizeTitle(row.title));
  }
  return rows;
}

export function availableCopies(book, count) {
  return book.total === null ? null : Math.max(0, book.total - count);
}

// The only cross-account information used here is the aggregate number on loan.
// Never send a previously unlisted loan title to the shared catalog automatically.
export function inventoryRows(books, loans, counts) {
  const current = new Map();
  for (const loan of loans) {
    if (loan.returnedAt) continue;
    const key = normalizeTitle(loan.title);
    const entry = current.get(key) ?? { title: loan.title, id: loan.id, count: 0 };
    entry.count++;
    current.set(key, entry);
  }
  const known = new Set(books.map((b) => normalizeTitle(b.title)));
  const missing = [];
  for (const [key, m] of current) {
    if (!known.has(key))
      missing.push({ id: m.id, title: m.title, total: null, location: '', note: '', unlisted: true });
  }
  return [...books, ...missing].map((book) => {
    const key = normalizeTitle(book.title);
    const active = Math.max(current.get(key)?.count || 0, counts.get(key) || 0);
    return { ...book, active, available: availableCopies(book, active) };
  });
}

export function validateCatalogChange(before, after, loans, counts) {
  validateBooks(after);
  const next = new Map(after.map((b) => [b.id,b]));
  const open = inventoryRows(before, loans, counts);
  for (const book of open) {
    if (book.unlisted || !book.active) continue;
    if (!next.has(book.id) || next.get(book.id).title !== book.title)
      throw Error('대출 중인 도서는 제목을 바꾸거나 삭제할 수 없습니다.');
  }
  for (const row of inventoryRows(after, loans, counts)) {
    if (row.total !== null && row.total < row.active)
      throw Error('현재 대출 중인 수량보다 적게 설정할 수 없습니다.');
  }
  return after;
}

export function addCatalogLoan(data, book, counts, loan, today) {
  if (!data.students.some((s) => s.id === loan.studentId)) throw Error('학생을 선택해 주세요.');
  if (!book) throw Error('도서를 선택해 주세요.');
  if (!validDate(loan.borrowedAt) || loan.borrowedAt > today) throw Error('대출일은 오늘까지 선택할 수 있습니다.');
  if (loan.dueAt && (!validDate(loan.dueAt) || loan.dueAt < loan.borrowedAt))
    throw Error('반납 예정일은 대출일 이후여야 합니다.');
  const title = normalizeTitle(book.title);
  const open = data.loans.filter((l) => !l.returnedAt && normalizeTitle(l.title) === title);
  if (open.some((l) => l.studentId === loan.studentId)) throw Error('이 학생은 이미 해당 도서를 대출 중입니다.');
  if (availableCopies(book, Math.max(open.length, counts.get(title) || 0)) === 0)
    throw Error('대출 가능한 도서가 없습니다. 반납 또는 보유 수량을 확인해 주세요.');
  return [...data.loans, {
    id: uid(), studentId: loan.studentId, title: book.title,
    borrowedAt: loan.borrowedAt, dueAt: loan.dueAt || '', returnedAt: '',
  }];
}

export function returnCatalogLoan(loans, original, date, today) {
  const current = loans.find((l) => l.id === original.id);
  if (!current || current.returnedAt || current.studentId !== original.studentId ||
      current.title !== original.title || current.borrowedAt !== original.borrowedAt)
    throw Error('대출 기록이 변경되었습니다. 내역을 다시 확인해 주세요.');
  if (!validDate(date) || date < current.borrowedAt || date > today)
    throw Error('반납일은 대출일부터 오늘까지 선택할 수 있습니다.');
  return loans.map((l) => l === current ? { ...l, returnedAt: date } : l);
}

export function makeCatalog({
  get, books, counts, saveBooks, saveLoans, esc, icon, header, empty, openDialog,
  confirmDelete, toast, dateKey, prettyDate, render, mode,
}) {
  let query = '', search = '', history = false, tab = 'books', epoch = 0;
  const reset = () => { query=''; search=''; history=false; tab='books'; epoch++; };
  const allowed = () => ['cloud','staff','demo'].includes(mode());
  const rows = () => inventoryRows(books(), get().loans, counts());
  const act = (name, text, cls = 'secondary small', attrs = '') =>
    `<button type="button" class="btn ${cls}" data-catalog-action="${name}" ${attrs}>${text}</button>`;
  const picker = (name, label, active) =>
    act(name, label, active ? 'active' : '', `aria-pressed="${active}"`);
  const filterField = (name, value, placeholder) =>
    `<label class="catalog-search"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6"/></svg><input type="search" data-catalog-search="${name}" value="${esc(value)}" placeholder="${placeholder}" aria-label="${placeholder}"></label>`;
  function bookList() {
    const needle = normalizeTitle(query);
    const filtered = rows().filter((b) => [b.title,b.location].some((v) => normalizeTitle(v).includes(needle)));
    if (!filtered.length) return empty(needle ? '검색 결과가 없습니다.' : '등록된 도서가 없습니다.');
    return `<div class="catalog-line catalog-columns" aria-hidden="true"><span>도서명</span><span>대출 중</span><span>잔여 / 보유</span><span></span></div>` +
      filtered.map((b) => {
        const id = `data-catalog-id="${esc(b.id)}"`;
        const meta = b.unlisted ? '미등록 · 목록에 추가' : b.location;
        const stock = b.total === null ? '<span class="catalog-unspecified">미설정</span>' :
          `<strong class="${b.available ? 'catalog-available' : 'catalog-zero'}">${b.available}</strong><span> / ${b.total}</span>`;
        const command = b.unlisted ? 'include' : 'edit';
        return `<div class="catalog-line">
          <button type="button" class="catalog-title" data-catalog-action="${command}" ${id} aria-label="${esc(b.title)} ${b.unlisted?'도서 등록':'도서 편집'}">
            <span>${esc(b.title)}${icon('edit')}</span>${meta ? `<small>${esc(meta)}</small>` : ''}
          </button>
          <span class="catalog-taken">${b.active}권</span>
          <span class="catalog-stock">${stock}</span>
          ${b.unlisted ? act('include','등록','secondary small',id) :
            act('lend','대출','secondary small',`${id} aria-label="${esc(b.title)} 대출" ${b.available === 0 ? 'disabled' : ''}`)}
        </div>`;
      }).join('');
  }
  function loanList() {
    const { students, loans } = get();
    const names = new Map(students.map((s) => [s.id, s.name]));
    const needle = normalizeTitle(search);
    const list = loans.filter((l) => Boolean(l.returnedAt) === history && names.has(l.studentId) &&
      [names.get(l.studentId), l.title].some((v) => normalizeTitle(v).includes(needle)));
    if (!list.length) return empty(needle ? '검색 결과가 없습니다.' :
      history ? '반납 내역이 없습니다.' : '대출 중인 도서가 없습니다.');
    const today = dateKey();
    list.sort((a,b) => history ? b.returnedAt.localeCompare(a.returnedAt) :
      (a.dueAt || '9999').localeCompare(b.dueAt || '9999') || b.borrowedAt.localeCompare(a.borrowedAt));
    return list.map((l) => {
      const late = !history && l.dueAt && l.dueAt < today;
      const name = esc(names.get(l.studentId));
      const end = history ? '반납 ' + l.returnedAt : l.dueAt ? '예정 ' + l.dueAt : '';
      const tag = history ? '반납 완료' : late ? '반납 지연' : '대출 중';
      return `<article class="catalog-loan">
        <div><div class="catalog-person"><strong>${name}</strong><span class="badge ${history ? 'green' : late ? 'red' : 'blue'}">${tag}</span></div>
          <p>${esc(l.title)}</p>
          <div class="catalog-dates"><span>대출 ${esc(l.borrowedAt)}</span>${end?`<span>${esc(end)}</span>`:''}</div></div>
        ${history?'':act('return','반납','secondary small',`data-catalog-id="${esc(l.id)}" aria-label="${name} ${esc(l.title)} 반납"`)}
      </article>`;
    }).join('');
  }
  function page() {
    if (!allowed()) return '';
    const n = get().loans.filter((l) => !l.returnedAt).length;
    const actions = act('new',icon('plus')+'도서 추가','secondary') + act('lend','대출 등록','primary');
    return `<div class="catalog" data-catalog-panel="${tab}">
      ${header('도서관', actions)}
      <div class="catalog-mobile segment">${picker('books','도서 목록',tab==='books')}${picker('loans','대출 관리 · '+n,tab==='loans')}</div>
      <div class="catalog-panels">
        <section class="panel catalog-books"><div class="panel-header">
          <h2>공용 도서 <small>${books().length}종</small></h2>${filterField('books',query,'도서명 · 위치 검색')}
        </div><div data-catalog-results="books">${bookList()}</div></section>
        <section class="panel catalog-mine"><div class="panel-header">
          <h2>${mode()==='staff'?'실무자 대출 관리':'내 학생 대출 관리'}</h2>
          <div class="segment">${picker('current','대출 중 '+n,!history)}${picker('history','반납 내역',history)}</div>
        </div>
        <div class="catalog-find">${filterField('loans',search,'학생명 · 도서명 검색')}</div>
        <div data-catalog-results="loans">${loanList()}</div></section>
      </div></div>`;
  }

  function guard(fn) {
    const active = epoch;
    return async (form) => {
      if (active !== epoch || !allowed()) throw Error('계정이 변경되었습니다. 다시 열어 주세요.');
      return fn(form);
    };
  }
  function editBook(id, unlisted = false) {
    const before = books();
    const source = unlisted ? get().loans.find((l) => l.id === id && !l.returnedAt) : null;
    const old = !unlisted && id ? before.find((b) => b.id === id) : null;
    if (id && !source && !old) throw Error('도서 정보를 다시 확인해 주세요.');
    const selected = old || { id: uid(), title: source?.title || '', total: null, location: '', note: '' };
    const open = rows().find((b) => normalizeTitle(b.title) === normalizeTitle(selected.title))?.active || 0;
    const body = `<label class="field span-2">도서명 *<input name="title" required maxlength="300" value="${esc(selected.title)}" ${open ? 'readonly' : ''}></label>
      <label class="field">보유 수량<input type="number" name="total" min="${open}" max="9999" step="1" inputmode="numeric" placeholder="미설정" value="${selected.total ?? ''}"></label>
      <label class="field">위치<input name="location" maxlength="100" value="${esc(selected.location)}" placeholder="서가 위치"></label>
      <label class="field span-2">공용 메모<textarea rows="2" name="note" maxlength="600" placeholder="개인정보는 제외해 주세요.">${esc(selected.note)}</textarea></label>
      ${open ? `<p class="span-2 muted-text">${open}권 대출 중 · 모두 반납하면 제목 변경과 삭제가 가능합니다.</p>` :
        old ? `<div class="span-2">${act('remove','도서 삭제','danger small')}</div>` : ''}`;
    const persist = (next) => saveBooks(validateCatalogChange(before, next, get().loans, counts()), before);
    openDialog(old ? '도서 편집' : '도서 추가', body, guard(async (form) => {
      const read = (name) => String(form.get(name) ?? '').trim();
      const next = {
        id: selected.id, title: read('title'), total: read('total') === '' ? null : Number(read('total')),
        location: read('location'), note: read('note'),
      };
      await persist(old ? before.map((b) => b.id === old.id ? next : b) : [...before,next]);
    }));
    if (old && !open) {
      const remove = document.querySelector('#dialog-body [data-catalog-action="remove"]');
      remove?.addEventListener('click', () => {
        confirmDelete(`‘${old.title}’ 도서를`, guard(() => persist(before.filter((b) => b.id !== old.id))));
      }, {once:true});
    }
  }

  function lend(id) {
    const students = [...get().students].sort((a,b) => a.name.localeCompare(b.name,'ko'));
    if (!students.length) throw Error('학생을 먼저 등록해 주세요.');
    const choices = rows().filter((b) => !b.unlisted);
    if (!choices.length) throw Error('도서를 먼저 등록해 주세요.');
    const titles = choices.map((b) => `<option value="${esc(b.id)}" ${b.id === id ? 'selected' : ''} ${b.available === 0 ? 'disabled' : ''}>${esc(b.title)}${b.available === null ? '' : ' · 잔여 '+b.available+'권'}</option>`).join('');
    const people = students.map((s) => {
      const courses = (get().courses || []).filter((c) => s.courseIds?.includes(c.id)).map((c) => c.title);
      const label = [s.name, s.grade, ...courses].filter(Boolean).join(' · ');
      return `<option value="${esc(s.id)}">${esc(label)}</option>`;
    }).join('');
    openDialog('대출 등록', `<label class="field span-2">도서명 *<select required name="book"><option value="">도서 선택</option>${titles}</select></label>
      <label class="field span-2">학생 *<select required name="student"><option value="">학생 선택</option>${people}</select></label>
      <label class="field">대출일 *<input type="date" required name="start" max="${dateKey()}" value="${dateKey()}"></label>
      <label class="field">반납 예정일<input type="date" name="due"></label>`, guard(async (form) => {
      const book = books().find((b) => b.id === form.get('book'));
      if (!book || !choices.some((b) => b.id === book.id && b.title === book.title))
        throw Error('도서 정보가 변경되었습니다. 다시 선택해 주세요.');
      const next = addCatalogLoan(get(), book, counts(), {
        studentId: form.get('student'), borrowedAt: form.get('start'), dueAt: form.get('due'),
      }, dateKey());
      await saveLoans(next);
      history=false; tab='loans'; search=''; render();
    }), '대출 등록');
  }
  function giveBack(id) {
    const data = get(), loan = data.loans.find((l) => l.id === id && !l.returnedAt);
    if (!loan) throw Error('현재 대출 기록을 확인해 주세요.');
    const student = data.students.find((s) => s.id === loan.studentId);
    if (!student) throw Error('학생을 확인해 주세요.');
    openDialog('반납 확인',
      `<p class="span-2 catalog-summary"><strong>${esc(student.name)} · ${esc(loan.title)}</strong><br>대출일 ${esc(prettyDate(loan.borrowedAt))}</p>
      <label class="field span-2">반납일 *<input name="returned" type="date" value="${dateKey()}" min="${esc(loan.borrowedAt)}" max="${dateKey()}" required></label>`,
      guard((form) => saveLoans(returnCatalogLoan(get().loans, loan, form.get('returned'), dateKey()))),
      '반납 처리');
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('input', (event) => {
      const key = event.target.dataset?.catalogSearch;
      if (!key || !allowed()) return;
      if (key === 'books') query = event.target.value;
      else search = event.target.value;
      const result = document.querySelector(key === 'books' ? '[data-catalog-results="books"]' : '[data-catalog-results="loans"]');
      if (result) result.innerHTML = key === 'books' ? bookList() : loanList();
    });
    document.addEventListener('click', (event) => {
      const el = event.target.closest('.catalog [data-catalog-action]');
      if (!el || !allowed() || el.disabled) return;
      const { catalogAction: action, catalogId: id } = el.dataset;
      try {
        if (action === 'new') editBook();
        else if (action === 'edit' || action === 'include') editBook(id, action === 'include');
        else if (action === 'lend') lend(id);
        else if (action === 'return') giveBack(id);
        else if (action === 'current' || action === 'history') {
          history = action === 'history';
          render();
        } else if (action === 'books' || action === 'loans') {
          tab = action;
          render();
        }
      } catch (e) {
        toast(e.message || '도서 정보를 확인해 주세요.', true);
      }
    });
  }
  return { page, reset };
}
