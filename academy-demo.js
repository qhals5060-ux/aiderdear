import { createInitialData, validateData } from './academy-domain.js';

// Each guest gets an in-memory sample. No authentication, Firestore or local file store is opened.
export function demoData(now = new Date()) {
  const day = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
  const data = createInitialData(['예비초6 논리반']);
  const course = data.courses[0];
  Object.assign(course, { id: 'sample-class', days: [now.getDay()], start: '14:00', end: '17:00' });
  data.students.push({
    id: 'sample-student',
    name: '김윤환',
    grade: '예비초6',
    parentName: '',
    parentPhone: '',
    notes: '',
    courseIds: [course.id],
  });
  data.records.push({
    id: 'sample-record',
    studentId: 'sample-student',
    courseId: course.id,
    date: day,
    attendance: 'present',
    homework: 'done',
    exam: 'unmarked',
    examScore: '',
    feedback: '',
    feedbackSent: false,
  });
  return validateData(data);
}
