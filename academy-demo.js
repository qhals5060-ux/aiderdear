import { createInitialData, validateData } from './academy-domain.js';

const exampleTitle = '예비초6 논리반';
const exampleDescription = '예시 강좌입니다. 사용법을 익힌 후 삭제해도 됩니다.';
const exampleName = '김윤환';

// Each guest gets an in-memory sample. No authentication, Firestore or local file store is opened.
export function demoData(now = new Date()) {
  const day = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
  const data = createInitialData([exampleTitle]);
  const course = data.courses[0];
  Object.assign(course, {
    id: 'sample-class',
    days: [now.getDay()],
    start: '14:00',
    end: '17:00',
    description: exampleDescription,
  });
  data.students.push({
    id: 'sample-student',
    name: exampleName,
    grade: '예비초6',
    parentName: '유시내',
    parentPhone: '',
    notes: '예시 학생입니다. 실제 학생이나 학부모와 연결되지 않습니다.',
    courseIds: [course.id],
  });
  const then = new Date(now);
  then.setDate(then.getDate() - 14);
  course.startDate = [
    then.getFullYear(),
    String(then.getMonth() + 1).padStart(2, '0'),
    String(then.getDate()).padStart(2, '0'),
  ].join('-');
  data.loans.push({
    id: 'sample-loan',
    studentId: 'sample-student',
    title: '별을 헤아리며',
    borrowedAt: course.startDate,
    dueAt: day,
    returnedAt: '',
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

export function exampleStudent(s) {
  return s?.id === 'sample-student' && s.name === exampleName;
}

export function unusedExampleCourse(data) {
  const id = 'sample-class';
  const course = data.courses.find((row) => row.id === id);
  return (
    course?.title === exampleTitle &&
    course.description === exampleDescription &&
    !data.students.some((s) => s.courseIds.includes(id)) &&
    !['records', 'events', 'posts', 'attachments', 'loans'].some((key) =>
      data[key].some((row) => row.courseId === id),
    )
  );
}

export function starterBlock(data, student) {
  if (student.parentKey) return '예시 학생을 삭제하려면 먼저 학부모 연결을 해제해 주세요.';
  if (data.attachments.some((file) => file.studentId === student.id))
    return '예시 학생을 삭제하려면 피드백 · 첨삭 탭에서 파일을 먼저 삭제해 주세요.';
  return '';
}

export function starterRemoval(data, id) {
  let next = { ...data };
  let title = '';
  if (id === 'sample-student') {
    const student = data.students.find(exampleStudent);
    if (!student) throw Error('예시 학생을 찾을 수 없습니다.');
    const blocked = starterBlock(data, student);
    if (blocked) throw Error(blocked);
    next.students = data.students.filter((s) => s.id !== id);
    next.records = data.records.filter((row) => row.studentId !== id);
    next.loans = data.loans.filter((row) => row.studentId !== id);
    title = `예시 학생 ${student.name}의 정보와 학습·피드백·대여 기록`;
    if (data.posts.some((post) => post.studentId === id)) {
      next.posts = data.posts.map((post) => (post.studentId === id ? { ...post, studentId: '' } : post));
      title = '연결된 게시글은 남겨 둡니다. ' + title;
    }
  } else if (id !== 'sample-class') {
    throw Error('예시 자료만 삭제할 수 있습니다.');
  }
  if (unusedExampleCourse(next)) {
    next.courses = next.courses.filter((c) => c.id !== 'sample-class');
    title += (title ? '과 ' : '') + `예시 강좌 ‘${exampleTitle}’`;
  }
  if (!title) throw Error('사용 중인 강좌는 삭제할 수 없습니다.');
  return { title: title + '을', next: validateData(next) };
}

// Keep the marker outside the editable workspace so removing an example is permanent.
export async function starterSnapshot(firebase, cloud, uid) {
  const workspace = firebase.doc(cloud, 'academyOwners', uid, 'workspace', 'main');
  const marker = firebase.doc(cloud, 'academyOwners', uid, 'preferences', 'starter');
  const unchanged = await firebase.runTransaction(cloud, async (tx) => {
    const started = await tx.get(marker);
    const snapshot = await tx.get(workspace);
    if (started.exists()) return snapshot;

    const previous = snapshot.data();
    const data = previous ? validateData(previous.data) : createInitialData();
    const sample = demoData();

    // Never attach examples to existing IDs, or import the guest's library loan.
    tx.set(marker, { added: true });
    for (const key of ['courses', 'students', 'records']) {
      const row = sample[key][0];
      if (data[key].some((existing) => existing.id === row.id)) return snapshot;
      data[key].push(row);
    }
    let next;
    try {
      next = validateData(data);
    } catch (error) {
      // Both inputs were valid. An account at its storage limit must still open.
      if (previous && error.message.includes('한도')) return snapshot;
      throw error;
    }
    tx.set(workspace, {
      version: 1,
      revision: (previous?.revision ?? 0) + 1,
      updatedAt: firebase.serverTimestamp(),
      data: next,
    });
  });
  return unchanged ?? firebase.getDocFromServer(workspace);
}
