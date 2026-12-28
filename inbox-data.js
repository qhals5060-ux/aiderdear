import { buildMessage } from './communication.js';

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
  const requests = [
    { kind: 'request', body: '다음 수업이 끝난 뒤 글쓰기 과제에 대해 잠깐 상담할 수 있을까요?' },
    { kind: 'borrow', book: '동물농장', body: '다음 수업 때 빌리고 싶습니다.' },
    { kind: 'return', book: '별을 헤아리며', loanId: 'sample-loan', body: '수업 시작 전에 반납하겠습니다.' },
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
};
export function entries(messages, posts, books, parent) {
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
