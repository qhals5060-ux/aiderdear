import { validDate, validateData } from './academy-domain.js';
import { normalizeTitle } from './catalog.js';

export const validInboxId = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(id);
export const koreaDate = (now = Date.now()) =>
  new Date(new Date(now).getTime() + 9 * 3600_000).toISOString().slice(0, 10);

// The family session supplies titles only. Never accept an arbitrary title from a text field.
export function borrowChoices(titles, loans, messages) {
  const taken = new Set(loans.filter((loan) => !loan.returnedAt).map((loan) => normalizeTitle(loan.title)));
  for (const m of messages) {
    if (m.kind === 'borrow' && m.status === 'pending') taken.add(normalizeTitle(m.book));
  }
  const choices = [];
  for (const title of titles) {
    if (typeof title !== 'string' || title.length > 300) continue;
    const key = normalizeTitle(title);
    if (!key || taken.has(key)) continue;
    taken.add(key);
    choices.push(title.trim());
  }
  return choices.sort((a, b) => a.localeCompare(b, 'ko', { numeric: true }));
}

function field(value = '', max, label, required = false) {
  if (typeof value !== 'string' || (required && !value.trim()) || value.trim().length > max)
    throw Error(`${label}을(를) 확인해 주세요. 최대 ${max}자까지 입력할 수 있습니다.`);
  return value.trim();
}

function contactMessage(teacherEmail, body, id, createdAt, replyTo, teacherUid) {
  if (replyTo && (!validInboxId(replyTo) || replyTo === id))
    throw Error('답장할 연락을 다시 선택해 주세요.');
  const contact = { id, teacherEmail, body: field(body, 1200, '내용', true), createdAt };
  // Staff messages predate the sender field. Keep the original document shape for them.
  if (teacherUid) contact.sender = 'teacher';
  if (replyTo) contact.replyTo = replyTo;
  const job = { kind: teacherUid ? 'staffContact' : 'contact', refId: id,
    ownerId: teacherUid || 'staff-shared', familyKey: '', teacherEmail, createdAt, status: 'pending' };
  return { contact, job };
}

export function staffContact(user, body, id, createdAt, replyTo = '') {
  const teacherEmail = String(user?.email || '').trim().toLowerCase();
  if (!user?.uid || user.uid === 'staff-shared' || !/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(teacherEmail))
    throw Error('강사 계정으로 로그인해 주세요.');
  return contactMessage(teacherEmail, body, id, createdAt, replyTo, user.uid);
}

// The directory is read again inside the transaction. A change since the
// compose dialog opened must never redirect a private message.
export function teacherContact(teachers, teacherId, body, expectedEmail, id, createdAt, replyTo = '') {
  const target = teachers.find((t) => t.id === teacherId);
  if (!target || target.status === '퇴직') throw Error('재직 중인 강사를 선택해 주세요.');
  const teacherEmail = String(target.email || '').trim().toLowerCase();
  if (!/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(teacherEmail) || teacherEmail.length > 200)
    throw Error('이 강사에게 연결된 수신 계정이 없습니다.');
  if (teacherEmail !== String(expectedEmail || '').trim().toLowerCase())
    throw Error('강사 정보가 변경되었습니다. 강사 목록에서 받는 사람을 다시 선택해 주세요.');
  return contactMessage(teacherEmail, body, id, createdAt, replyTo);
}

// Identity always comes from the active session, never from arbitrary form attributes.
export function buildMessage(input, { id, ownerId, studentId, familyKey = '' }, nowISO = new Date().toISOString()) {
  if (!validInboxId(id) || !validInboxId(studentId) || !validInboxId(ownerId))
    throw Error('학생과 강사 연결을 확인해 주세요.');
  const { kind } = input;
  if (!['request', 'borrow', 'return', 'alert'].includes(kind)) throw Error('요청 종류를 확인해 주세요.');
  const isBook = kind === 'borrow' || kind === 'return';
  if (isBook && (!validDate(input.body) || input.body < koreaDate(nowISO)))
    throw Error('방문 예정일은 오늘부터 선택할 수 있습니다.');
  const body = isBook ? input.body : field(input.body, 1200, '내용', true);
  const book = isBook ? field(input.book, 300, '도서명', true) : '';
  const loanId = kind === 'return' ? input.loanId : '';
  if (kind === 'return' && !validInboxId(loanId)) throw Error('반납할 대출 기록을 선택해 주세요.');
  const week = kind === 'alert' ? (input.week ?? 0) : 0;
  const lessonDate = kind === 'alert' ? (input.lessonDate ?? '') : '';
  if (!Number.isInteger(week) || week < 0 || week > 999) throw Error('주차는 0~999 사이의 정수로 입력해 주세요.');
  if (lessonDate !== '' && !validDate(lessonDate)) throw Error('수업일을 확인해 주세요.');
  return {
    id, ownerId, studentId, familyKey, kind, body, book, loanId, week, lessonDate,
    createdAt: nowISO, status: 'pending', reply: '', resolvedAt: null,
  };
}

// Parent profile loans already belong to a single student. Teacher workspaces must be filtered first.
export function checkBookRequest(loans, message) {
  if (message.kind === 'borrow') {
    const title = normalizeTitle(message.book);
    if (loans.some((l) => !l.returnedAt && normalizeTitle(l.title) === title))
      throw Error('이미 대출 중인 도서입니다.');
  }
  if (message.kind === 'return') {
    const loan = loans.find((l) => l.id === message.loanId);
    if (!loan || loan.returnedAt || loan.title.trim() !== message.book)
      throw Error('반납할 도서가 대출 기록과 일치하지 않거나 이미 반납되었습니다.');
  }
}

// Deterministic IDs keep transaction retries side-effect free. The request and loan
// live in separate collections, so the same ID can be used for both.
export function resolveInbox(data, message, decision, nowISO = new Date().toISOString()) {
  if (message.status !== 'pending' || message.resolvedAt != null) throw Error('이미 처리된 요청입니다.');
  if (!['request', 'borrow', 'return'].includes(message.kind)) throw Error('처리할 수 없는 요청입니다.');
  if (!data.students.some((s) => s.id === message.studentId)) throw Error('등록된 학생을 찾을 수 없습니다.');
  const { status } = decision;
  if (!['done', 'declined'].includes(status)) throw Error('처리 상태를 확인해 주세요.');
  const reply = field(decision.reply, 600, '답변');
  const result = { ...message, status, reply, resolvedAt: nowISO };
  if (status === 'declined' || message.kind === 'request') return { data, message: result };
  const { studentId, book, loanId, id } = message;
  checkBookRequest(data.loans.filter((l) => l.studentId === studentId), message);
  const today = koreaDate(nowISO);
  let loans;
  if (message.kind === 'borrow') {
    if (data.loans.some((l) => l.id === id)) throw Error('이미 처리한 대출 요청입니다.');
    loans = [...data.loans, { id, studentId, title: book, borrowedAt: today, returnedAt: '', dueAt: '' }];
  } else {
    loans = data.loans.map((l) => l.id === loanId && l.studentId === studentId ? { ...l, returnedAt: today } : l);
  }
  return { data: validateData({ ...data, loans }), message: result };
}
