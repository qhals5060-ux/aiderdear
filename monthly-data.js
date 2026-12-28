import { validDate } from './academy-domain.js';

const dayMs = 86400000;
const dateAt = (anchor, days) => new Date(anchor + days * dayMs).toISOString().slice(0, 10);

// A change detector for saved drafts. Only the chronology and delivered words
// contribute, so editing a quiz or an unsent message leaves a review intact.
function sourceKey(studentId, courseId, period) {
  const { startWeek, endWeek, startDate, endDate, entries } = period;
  const source = JSON.stringify([studentId, courseId, startWeek, endWeek, startDate, endDate, entries]);
  let hash = 0xcbf29ce484222325n;
  for (let i = 0; i < source.length; i++)
    hash = BigInt.asUintN(64, (hash ^ BigInt(source.charCodeAt(i))) * 0x100000001b3n);
  return hash.toString(16).padStart(16, '0');
}

// Scope before establishing week 1. Use ISO lesson dates, never the date a
// message was delivered. Missing lessons do not shift subsequent weeks.
export function monthlyPeriods(student, course, records) {
  if (!student?.id || !course?.id) return [];
  const rows = records
    .filter((r) => r.studentId === student.id && r.courseId === course.id && validDate(r.date))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (!rows.length) return [];
  const anchor = Date.parse(course.startDate || rows[0].date);
  if (!Number.isFinite(anchor)) return [];
  const groups = new Map();
  for (const row of rows) {
    const days = (Date.parse(row.date) - anchor) / dayMs;
    if (days < 0) continue;
    const week = Math.floor(days / 7) + 1;
    const offset = Math.floor(days / 28) * 28;
    if (!groups.has(offset)) {
      groups.set(offset, {
        startWeek: offset / 7 + 1, endWeek: offset / 7 + 4,
        startDate: dateAt(anchor, offset), endDate: dateAt(anchor, offset + 27),
        records: [], entries: [],
      });
    }
    const period = groups.get(offset);
    period.records.push(row);
    // Each lesson is unique by student, course and day. Include earlier
    // deliveries even when the latest version is still a draft.
    const seen = new Set();
    for (const message of [...(row.priorFeedback || []), row]) {
      if (message.feedbackSent !== true || typeof message.feedback !== 'string') continue;
      const text = message.feedback.trim();
      if (!text || seen.has(text)) continue;
      seen.add(text);
      period.entries.push({ date: row.date, week, text });
    }
  }
  return [...groups.values()]
    .filter((p) => p.entries.length || p.records.some((row) => row.assessment || row.feedback?.trim() || row.priorFeedback?.length))
    .reverse()
    .map((p) => ({ ...p, sourceKey: sourceKey(student.id, course.id, p) }));
}

// Project only a teacher-approved version that still matches the delivered
// feedback. Withdrawing a source message also withdraws the prior summary.
export function publishedPeriods(student, course, records) {
  if (!student?.monthlyReports?.length || !course?.id) return [];
  const results = [];
  for (const period of monthlyPeriods(student, course, records)) {
    if (!period.entries.length) continue;
    const { startWeek, startDate, endDate, sourceKey } = period;
    const saved = student.monthlyReports.find((r) =>
      r.courseId === course.id && r.startWeek === startWeek && r.startDate === startDate);
    if (saved?.shared === true && saved.sourceKey === sourceKey && typeof saved.text === 'string' && saved.text.trim())
      results.push({ startWeek, startDate, endDate, text: saved.text });
  }
  return results;
}
