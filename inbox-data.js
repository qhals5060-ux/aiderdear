import { validDate } from './academy-domain.js';
import { buildMessage, koreaDate } from './communication.js';

// Older requests can contain a free-text note or an empty body.
export function messageText({ kind, body }) {
  return (kind === 'borrow' || kind === 'return') && validDate(body) ? `방문 예정일 · ${body}` : body;
}

export function classWeek(data, courseId, lessonDate, studentId) {
  const course = data.courses.find((c) => c.id === courseId);
  const first =
    course?.startDate ||
    data.records
      .filter((r) => r.courseId === courseId && r.studentId === studentId && r.date <= lessonDate)
      .map((r) => r.date)
      .sort()[0] ||
    lessonDate;
  const days = (Date.parse(lessonDate) - Date.parse(first)) / 86400000;
  return Number.isFinite(days) ? Math.min(999, Math.max(1, Math.floor(days / 7) + 1)) : 1;
}

export function sampleInbox(now = Date.now()) {
  const date = koreaDate(now + 86400000);
  const requests = [
    { kind: 'request', body: '다음 수업이 끝난 뒤 글쓰기 과제에 대해 잠깐 상담할 수 있을까요?' },
    { kind: 'borrow', book: '동물농장', body: date },
    { kind: 'return', book: '별을 헤아리며', loanId: 'sample-loan', body: date },
  ];
  return requests.map((item, i) =>
    buildMessage(
      item,
      { id: 'sample-inbox-' + i, ownerId: 'demo', studentId: 'sample-student' },
      new Date(now - (i + 1) * 60000).toISOString(),
    ),
  );
}

export const typeNames = {
  request: '학부모 요청',
  borrow: '도서 대출 신청',
  return: '도서 반납 신청',
  alert: '수업 알림',
  post: '학원 공지',
  book: '새 교재',
  contact: '실무자 연락',
  parking: '주차 요청',
};
export function parkingRequest(profile,plate,id) {
  const vehicle = String(plate || '').normalize('NFC').replace(/[\s-]/g,'');
  if (!/^(?:[가-힣]{2})?[0-9]{2,3}[가-힣][0-9]{4}$/.test(vehicle))
    throw Error('차량번호 전체를 입력해 주세요. 예) 123가4567');
  if (!profile?.ownerId || !profile.studentId || !profile.studentName)
    throw Error('연결된 학생을 확인해 주세요.');
  return {id,scope:profile.ownerId+'~'+profile.studentId,studentName:profile.studentName,
    plate:vehicle,status:'pending'};
}

export function parkingEntry(row,parent) {
  const done = row.status === 'done';
  return {id:row.id, kind:'parking', studentName:row.studentName, status:row.status,
    body:done ? '주차 요청이 처리되었습니다.' : row.plate, createdAt:row.createdAt,
    date:parent && done ? row.resolvedAt : row.createdAt, inbound:!parent || done,
    key:(parent && done ? 'parking_done_' : 'parking_') + row.id};
}
export function entries(messages, posts, books, parent, contacts = []) {
  const list = messages.map((m) => {
    const alert = m.kind === 'alert',
      result = !alert && m.status !== 'pending';
    const inbound = parent ? alert || result : !alert;
    const date = parent && result ? m.resolvedAt : m.createdAt;
    return {
      ...m,
      date,
      inbound,
      key: (result && parent ? 'result' : alert ? 'alert' : 'request') + '_' + m.id,
    };
  });
  if (!parent) {
    for (const row of contacts)
      list.push({ ...row, kind:'contact', key:'contact_' + row.id, date:row.createdAt, inbound:!row.outgoing });
  }
  if (!parent)
    for (const [kind, rows] of [
      ['post', posts],
      ['book', books],
    ])
      for (const row of rows)
        list.push({
          id: row.id,
          key: kind + '_' + row.id,
          kind,
          date: row.createdAt,
          body: kind === 'post' ? row.title : row.name,
          inbound: true,
        });
  return list.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}
