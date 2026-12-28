import { sharedAssessment } from './assessments.js';
import { monthFiles, publishedPeriods } from './monthly-data.js';

// Guardian-facing data is a separate, explicit projection. Never copy the workspace.
export function normalizeMobile(raw) {
  return String(raw || '')
    .trim()
    .replace(/[\s().-]/g, '')
    .replace(/^\+82(?:0)?/, '0');
}
export function newFamilyCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const random = crypto.getRandomValues(new Uint8Array(26));
  const s = Array.from(random, (b) => alphabet[b & 31]).join('');
  return s.slice(0, 6) + '-' + s.slice(6).match(/.{5}/g).join('-');
}
export async function familyKey(phone, rawCode) {
  const number = normalizeMobile(phone);
  if (!/^01[016789]\d{7,8}$/.test(number)) throw Error('등록된 휴대폰 번호를 확인해 주세요.');
  const code = String(rawCode || '')
    .replace(/[\s-]/g, '')
    .toUpperCase();
  if (!/^[A-HJ-NP-Z2-9]{26}$/.test(code)) throw Error('강사에게 받은 연결 코드를 확인해 주세요.');
  const input = new TextEncoder().encode('munsayu-family-v1\n' + number + '\n' + code);
  const hash = await crypto.subtle.digest('SHA-256', input);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
}
export function familyProjection(ownerId, s, data) {
  const own = (row) => row.studentId === s.id;
  const courses = data.courses
    .filter((c) => s.courseIds.includes(c.id))
    .map((course) => {
      const { id, title, days, start, end } = course;
      const monthlyReports = publishedPeriods(s, course, data.records).map(period => ({
        ...period, fileIds:monthFiles(s,id,period,data.records,data.attachments).map(f=>f.id),
      }));
      return { id, title, days, start: start || '', end: end || '',
        ...(monthlyReports.length ? { monthlyReports } : {}) };
    });
  const records = data.records
    .filter(own)
    .map((r) => {
      const priorFeedback = (r.priorFeedback || [])
        .filter((m) => m.feedbackSent === true && m.feedback)
        .map((m) => ({
          feedback: m.feedback,
          ...(m.feedbackSentDate ? { feedbackSentDate: m.feedbackSentDate } : {}),
        }));
      const score = String(r.examScore ?? '').trim();
      const assessment = sharedAssessment(r.assessment);
      return {
        date: r.date,
        courseId: r.courseId,
        attendance: r.attendance,
        homework: r.homework,
        exam: r.exam,
        feedback: r.feedbackSent ? r.feedback || '' : '',
        ...(r.feedbackSent && r.feedbackSentDate ? { feedbackSentDate: r.feedbackSentDate } : {}),
        ...(priorFeedback.length ? { priorFeedback } : {}),
        ...(assessment ? { assessment } : {}),
        score: /^\d{1,3}(?:\.\d{1,2})?(?:\s*\/\s*\d{1,3})?$/.test(score) ? score : '',
      };
    })
    .filter(
      (r) =>
        r.attendance !== 'unmarked' ||
        r.homework !== 'unmarked' ||
        r.exam !== 'unmarked' ||
        r.feedback ||
        r.priorFeedback?.length ||
        r.assessment ||
        r.score,
    );
  const loans = data.loans.filter(own).map((l) => ({
    id: l.id,
    title: l.title,
    borrowedAt: l.borrowedAt,
    dueAt: l.dueAt || '',
    returnedAt: l.returnedAt || '',
  }));
  const attachments = data.attachments
    .filter(own)
    .map(({ id, name, type, size, createdAt, lessonDate }) => ({
      id, name, type, size, createdAt,
      ...(lessonDate ? { lessonDate } : {}),
    }));
  return {
    ownerId,
    studentId: s.id,
    studentName: s.name,
    grade: s.grade || '',
    courses,
    records,
    loans,
    attachments,
  };
}
export function familyChanges(ownerId, before, after) {
  function projections(data) {
    const result = new Map();
    for (const s of data.students) {
      if (!s.parentKey) continue;
      if (!/^[0-9a-f]{64}$/.test(s.parentKey) || result.has(s.parentKey))
        throw Error('학부모 연결 정보가 잘못되었습니다.');
      result.set(s.parentKey, familyProjection(ownerId, s, data));
    }
    return result;
  }
  const a = projections(before),
    b = projections(after),
    edits = [];
  for (const [key, value] of a) {
    const next = b.get(key);
    if (!next) edits.push({ key, remove: true });
    else if (next.studentId !== value.studentId) throw Error('연결 코드는 다른 학생에게 옮길 수 없습니다.');
  }
  for (const [key, profile] of b) {
    if (JSON.stringify(a.get(key)) !== JSON.stringify(profile)) edits.push({ key, profile });
  }
  return edits;
}
