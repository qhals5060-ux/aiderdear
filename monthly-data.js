import { attachmentDate, validDate } from './academy-domain.js';
import { sharedAssessment } from './assessments.js';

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

// Corrections are stored by student and lesson day. Do not guess the course
// when a multi-course student has no matching lesson that day.
export function monthFiles(student, courseId, period, records, attachments) {
  const dates = new Set(records.filter(row => row.studentId === student.id && row.courseId === courseId)
    .map(row => row.date));
  return (attachments || []).flatMap(file => {
    if (file.studentId !== student.id || (file.courseId && file.courseId !== courseId)) return [];
    const lessonDate = attachmentDate(file);
    if (!lessonDate || lessonDate < period.startDate || lessonDate > period.endDate ||
        (!file.courseId && !dates.has(lessonDate) && student.courseIds.length !== 1)) return [];
    const {id,name,type,size} = file;
    return [{id,name,type,size,lessonDate}];
  }).sort((a,b) => a.lessonDate.localeCompare(b.lessonDate) || a.id.localeCompare(b.id));
}

// A single staff document per instructor/student keeps withdrawal, text,
// file access and the public score series in sync in the family transaction.
export function staffPublications(user, data) {
  const docs = new Map();
  for (const student of data.students) {
    if (!student.monthlyReports?.some(r => r.shared)) continue;
    const periods = [];
    for (const course of data.courses) {
      if (!student.courseIds.includes(course.id)) continue;
      for (const report of publishedPeriods(student,course,data.records)) {
        const records = [], lessons = [];
        for (const row of data.records) {
          if (row.studentId !== student.id || row.courseId !== course.id ||
              row.date < report.startDate || row.date > report.endDate) continue;
          lessons.push({date:row.date,attendance:row.attendance || 'unmarked',homework:row.homework || 'unmarked',exam:row.exam || 'unmarked'});
          const assessment = sharedAssessment(row.assessment);
          if (assessment) records.push({date:row.date,courseId:course.id,assessment});
        }
        periods.push({...report, courseId:course.id, courseTitle:course.title,
          lessons:lessons.sort((a,b)=>a.date.localeCompare(b.date)),
          records:records.sort((a,b)=>a.date.localeCompare(b.date)),
          attachments:monthFiles(student,course.id,report,data.records,data.attachments)});
      }
    }
    if (periods.length) docs.set(user.uid + '~' + student.id, {
      ownerId:user.uid, studentId:student.id, studentName:student.name,
      teacherName:(user.name || '강사').slice(0,100), teacherEmail:user.email,
      periods, fileIds:[...new Set(periods.flatMap(p=>p.attachments.map(file=>file.id)))],
    });
  }
  return docs;
}

export function staffReportChanges(user,before,after) {
  const old = staffPublications(user,before), next = staffPublications(user,after);
  const changes = [];
  for (const key of old.keys()) if (!next.has(key)) changes.push({key,remove:true});
  for (const [key,value] of next) {
    if (JSON.stringify(old.get(key)) !== JSON.stringify(value)) changes.push({key,value});
  }
  return changes;
}

export function readStaffPublication(doc) {
  const {ownerId,studentId,studentName,teacherName,teacherEmail,periods} = doc.data();
  if (doc.id !== ownerId + '~' + studentId || !Array.isArray(periods)) return [];
  return periods.flatMap(p => {
    if (!p || typeof p.text !== 'string' || !p.text.trim() || typeof p.courseId !== 'string' ||
        typeof p.courseTitle !== 'string' || !validDate(p.startDate) || !validDate(p.endDate) ||
        !Number.isSafeInteger(p.startWeek) || p.startWeek < 1 || p.startWeek % 4 !== 1) return [];
    const {startWeek,startDate,endDate,courseId,courseTitle,text,records,attachments,lessons} = p;
    return [{ownerId,studentId,studentName,teacherName,teacherEmail,
      startWeek,startDate,endDate,courseId,courseTitle,text,records,attachments,lessons}];
  });
}
