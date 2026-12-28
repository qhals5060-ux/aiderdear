import { attachmentDate, feedbackItems, validDate } from './academy-domain.js';
import { sharedAssessment } from './assessments.js';

export function lessonForStaff(data, user, message, input) {
  const { id, ownerId, studentId, kind, week, lessonDate } = message;
  const student = data.students.find((s) => s.id === studentId);
  const course = data.courses.find((c) => c.id === input.courseId);
  if (kind !== 'alert' || !student || !course || !student.courseIds.includes(course.id) ||
      user.uid !== ownerId || !validDate(lessonDate) || week < 1)
    throw Error('알림을 보낼 학생과 강좌, 수업일을 확인해 주세요.');
  const row = data.records.find((r) => r.studentId === studentId && r.courseId === course.id && r.date === lessonDate);
  const records = [];
  if (row) {
    const assessment = sharedAssessment(row.assessment);
    const feedback = feedbackItems([row]).filter((m) => m.feedbackSent).map((m) => m.feedback).join('\n\n');
    if (feedback.length > 50000) throw Error('한 수업의 전달 완료 피드백이 너무 깁니다.');
    records.push({
      courseId: course.id, date: lessonDate,
      attendance: row.attendance || 'unmarked', homework: row.homework || 'unmarked',
      exam: row.exam || 'unmarked', examScore: String(row.examScore ?? ''), feedback,
      ...(assessment ? { assessment } : {}),
    });
  }
  const files = [...new Set(input.fileIds || [])];
  if (files.length > 4) throw Error('첨삭은 한 번에 4개까지 선택해 주세요.');
  const attachments = files.map((key) => {
    const file = data.attachments.find((a) => a.id === key && a.studentId === studentId);
    if (!file) throw Error('선택한 학생의 첨삭 파일을 확인해 주세요.');
    return { id: file.id, name: file.name, type: file.type, size: file.size };
  });
  return {
    id, ownerId, studentId, studentName: student.name, grade: student.grade || '',
    teacherName: (user.name || '강사').slice(0,100), teacherEmail: user.email, lessonDate, week,
    ...(message.body ? {alertBody: message.body} : {}),
    courses: [{id:course.id, title:course.title}], records, attachments,
  };
}

// The family notification and the corresponding staff snapshot either both
// commit, or neither becomes visible. No separate read access to the roster.
export function publishLesson(batch, ctx, ref, message, lesson) {
  const { firebase, cloud } = ctx;
  const createdAt = firebase.serverTimestamp();
  batch.set(ref, { ...message, createdAt });
  batch.set(firebase.doc(cloud, 'staffLessons', message.id), { ...lesson, createdAt });
  for (const { id } of lesson.attachments) {
    batch.set(firebase.doc(cloud, 'staffFileGrants', message.ownerId, 'files', id), {
      ownerId: message.ownerId, studentId: message.studentId, fileId: id, alertId: message.id,
    });
  }
}

export function forLesson(file, day) {
  return validDate(day) && attachmentDate(file) === day;
}
