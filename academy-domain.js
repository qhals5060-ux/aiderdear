import { validateAssessment } from './assessments.js';

// Pure validation shared by storage and the browser UI. No paid services.
export const MAX_FILE_SIZE = 5 * 1024 * 1024;
export const MAX_ATTACHMENT_BYTES = 80 * 1024 * 1024;
export const MAX_METADATA_BYTES = 650 * 1024;
export const CHUNK_SIZE = 384 * 1024;
export const DATA_KEYS = ['courses', 'students', 'records', 'loans', 'events', 'posts', 'attachments'];
export const attendanceLabels = Object.freeze({ present: '출석', late: '지각', absent: '결석' });
export const uid = () => globalThis.crypto.randomUUID();
export const clone = (value) => JSON.parse(JSON.stringify(value));
export function createInitialData(courseTitles = []) {
  const colors = ['#3366b5', '#507fd0', '#508ca8', '#626fb3', '#244c80'];
  return {
    courses: courseTitles.map((title, i) => ({
      id: `course-${i + 1}`,
      title,
      days: [],
      start: '',
      end: '',
      description: '',
      color: colors[i % colors.length],
    })),
    students: [],
    records: [],
    loans: [],
    events: [],
    posts: [],
    attachments: [],
  };
}
function fail(message) {
  throw new Error(message);
}
function text(value, label, max = 200, required = false) {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim()))
    fail(`${label}을(를) 확인해 주세요.`);
}
function option(value, values, label) {
  if (!values.includes(value)) fail(`${label} 값이 올바르지 않습니다.`);
}
export function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
// Legacy corrections used the lesson day in the filename. Resolve them without
// changing the original file, timestamp, or existing family snapshots.
export function attachmentDate(file) {
  if (validDate(file?.lessonDate)) return file.lessonDate;
  const created = typeof file?.createdAt === 'string' ? file.createdAt : '';
  const stamp = Date.parse(created);
  const uploaded = Number.isFinite(stamp) && validDate(created.slice(0, 10))
    ? new Date(stamp + 9 * 3600000).toISOString().slice(0, 10)
    : '';
  const prefix = String(file?.name || '').match(/^(?:(\d{4})[-._ ]?)?(\d{2})[-._ ]?(\d{2})(?=[_ .-]|$)/);
  if (!prefix) return uploaded;
  let [, year, month, day] = prefix;
  if (!year) {
    if (!uploaded) return '';
    // A December lesson may be uploaded in January and vice versa.
    const gap = Number(month) - Number(uploaded.slice(5, 7));
    year = String(Number(uploaded.slice(0, 4)) + (gap > 6 ? -1 : gap < -6 ? 1 : 0));
  }
  const candidate = `${year}-${month}-${day}`;
  return validDate(candidate) ? candidate : uploaded;
}
function date(value, label, required = false) {
  if ((value || required) && !validDate(value)) fail(`${label}을(를) 확인해 주세요.`);
}
function timestamp(value) {
  if (
    typeof value !== 'string' ||
    value.length > 40 ||
    !/^\d{4}-\d{2}-\d{2}T/.test(value) ||
    !Number.isFinite(Date.parse(value))
  )
    fail('기록 작성일을 확인해 주세요.');
}
function time(value) {
  return typeof value === 'string' && (!value || /^([01]\d|2[0-3]):[0-5]\d$/.test(value));
}
export function endOfClass(start) {
  if (!start) return '';
  if (!time(start)) throw Error('시작 시간을 확인해 주세요.');
  const [h, m] = start.split(':');
  return String((Number(h) + 3) % 24).padStart(2, '0') + ':' + m;
}
function times(row, allowMissingEnd = false) {
  if (!time(row.start) || !time(row.end)) fail('수업 시간을 확인해 주세요.');
  if (allowMissingEnd && row.start && (row.end === '' || row.end === endOfClass(row.start))) return;
  if ((row.start || row.end) && (!row.start || !row.end || row.end <= row.start))
    fail('종료 시간은 시작 시간보다 늦어야 합니다.');
}
function rows(data, key, max) {
  if (!Array.isArray(data[key]) || data[key].length > max) fail(`${key} 항목 수가 저장 한도를 초과했습니다.`);
  const ids = new Set();
  for (const row of data[key]) {
    if (
      !row ||
      typeof row !== 'object' ||
      typeof row.id !== 'string' ||
      !/^[A-Za-z0-9_-]{1,100}$/.test(row.id) ||
      ids.has(row.id)
    )
      fail(`${key} 항목 ID가 잘못되었거나 중복됩니다.`);
    ids.add(row.id);
  }
  return ids;
}

/** Keep multiple messages under one lesson without duplicating attendance.
 * The colon suffix is only for UI actions. Persisted row IDs never contain colons.
 */
export function feedbackItems(lessons) {
  return lessons
    .flatMap((row) => [
      row,
      ...(row.priorFeedback || []).map((m, i) => ({
        id: `${row.id}:${i}`,
        studentId: row.studentId,
        courseId: row.courseId,
        date: row.date,
        feedback: m.feedback,
        feedbackSent: m.feedbackSent,
        feedbackChatDate: m.feedbackChatDate,
        feedbackSentDate: m.feedbackSentDate,
      })),
    ])
    .filter((row) => row.feedback);
}
export function feedbackTarget(records, id) {
  const [key, index] = id.split(':');
  const row = records.find((r) => r.id === key);
  const entry = index === undefined ? row : row?.priorFeedback?.[index];
  if (!row || !entry) fail('피드백을 찾을 수 없습니다.');
  return {
    row,
    entry,
    withChanges(patch) {
      if (entry === row) return { ...row, ...patch };
      return { ...row, priorFeedback: row.priorFeedback.map((m) => (m === entry ? { ...m, ...patch } : m)) };
    },
  };
}
export function validateData(input) {
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    Object.keys(input).some((key) => !DATA_KEYS.includes(key))
  )
    fail('학원 데이터 형식이 올바르지 않습니다.');
  const data = clone(input);
  const courseIds = rows(data, 'courses', 20);
  const studentIds = rows(data, 'students', 1000);
  rows(data, 'records', 10000);
  rows(data, 'loans', 3000);
  rows(data, 'events', 3000);
  rows(data, 'posts', 3000);
  rows(data, 'attachments', 500);
  const course = (id, required = false) => {
    if ((id || required) && !courseIds.has(id)) fail('연결된 강좌를 찾을 수 없습니다.');
  };
  const student = (id, required = true) => {
    if ((id || required) && !studentIds.has(id)) fail('연결된 학생을 찾을 수 없습니다.');
  };
  for (const row of data.courses) {
    text(row.title, '강좌 이름', 100, true);
    text(row.description || '', '강좌 설명', 2000);
    if (
      !Array.isArray(row.days) ||
      row.days.some((day) => !Number.isInteger(day) || day < 0 || day > 6) ||
      new Set(row.days).size !== row.days.length
    )
      fail('수업 요일을 확인해 주세요.');
    times(row, true);
    if (row.startDate) date(row.startDate, '개강일', true);
    if (!/^#[0-9a-f]{6}$/i.test(row.color || '#3366b5')) fail('강좌 색상을 확인해 주세요.');
  }
  for (const row of data.students) {
    text(row.name, '학생 이름', 100, true);
    text(row.grade || '', '학년', 80);
    text(row.parentName || '', '학부모 이름', 100);
    text(row.parentPhone || '', '학부모 연락처', 40);
    text(row.notes || '', '학생 메모', 10000);
    if (!Array.isArray(row.courseIds) || new Set(row.courseIds).size !== row.courseIds.length)
      fail('수강 강좌를 확인해 주세요.');
    row.courseIds.forEach((id) => course(id, true));
    if (row.monthlyReports !== undefined) {
      if (!Array.isArray(row.monthlyReports)) fail('월간 리포트 목록을 확인해 주세요.');
      const periods = new Set();
      for (const report of row.monthlyReports) {
        if (!report || typeof report.shared !== 'boolean' ||
            !Number.isSafeInteger(report.startWeek) || report.startWeek < 1 || report.startWeek % 4 !== 1 ||
            !/^[0-9a-f]{16}$/.test(report.sourceKey))
          fail('월간 리포트의 주차와 공개 설정을 확인해 주세요.');
        course(report.courseId, true);
        date(report.startDate, '리포트 시작일', true);
        text(report.text, '월간 리포트', 3000, true);
        const key = `${report.courseId}/${report.startDate}`;
        if (periods.has(key)) fail('같은 강좌와 기간의 월간 리포트가 중복됩니다.');
        periods.add(key);
      }
    }
  }
  const recordKeys = new Set();
  for (const row of data.records) {
    student(row.studentId);
    course(row.courseId, true);
    date(row.date, '수업일', true);
    // Keep legacy excused records readable without counting them as absences.
    option(row.attendance, ['unmarked', 'excused', ...Object.keys(attendanceLabels)], '출결');
    option(row.homework, ['unmarked', 'done', 'missing'], '과제');
    option(row.exam, ['unmarked', 'done', 'missing'], '시험');
    text(String(row.examScore ?? ''), '시험 점수', 100);
    if (row.assessment !== undefined) validateAssessment(row.assessment);
    if (row.priorFeedback !== undefined && !Array.isArray(row.priorFeedback))
      fail('이전 피드백을 확인해 주세요.');
    for (const m of [row, ...(row.priorFeedback || [])]) {
      if (!m || typeof m.feedbackSent !== 'boolean') fail('피드백 전달 여부를 확인해 주세요.');
      text(m.feedback || '', '피드백', 20000, m !== row);
      if (m.feedbackChatDate) date(m.feedbackChatDate, '카톡 기록일', true);
      if (m.feedbackSentDate) date(m.feedbackSentDate, '발송일', true);
    }
    const key = `${row.studentId}/${row.courseId}/${row.date}`;
    if (recordKeys.has(key)) fail('동일한 날짜·학생·강좌의 수업 기록이 중복됩니다.');
    recordKeys.add(key);
  }
  for (const row of data.loans) {
    student(row.studentId);
    text(row.title, '도서명', 300, true);
    date(row.borrowedAt, '대여일', true);
    date(row.dueAt, '반납 예정일');
    date(row.returnedAt, '반납일');
    if (row.dueAt && row.dueAt < row.borrowedAt) fail('반납 예정일은 대여일보다 빠를 수 없습니다.');
    if (row.returnedAt && row.returnedAt < row.borrowedAt) fail('반납일은 대여일보다 빠를 수 없습니다.');
  }
  for (const row of data.events) {
    if (row.kind === 'todo' && typeof row.done !== 'boolean') fail('할 일의 완료 여부를 확인해 주세요.');
    if (row.kind === 'memo' && !row.notes?.trim()) fail('메모 내용을 입력해 주세요.');
    text(row.title, '일정 제목', 300, true);
    date(row.date, '일정 날짜', true);
    times(row);
    course(row.courseId);
    text(row.notes || '', '일정 메모', 10000);
  }
  for (const row of data.posts) {
    timestamp(row.createdAt);
    option(row.kind, ['notice', 'payment', 'question'], '게시글 종류');
    text(row.title, '게시글 제목', 300, true);
    text(row.body || '', '내용', 50000);
    course(row.courseId);
    student(row.studentId, false);
    date(row.dueDate, '요청 기한');
    if (
      row.amount !== '' &&
      row.amount != null &&
      (!Number.isFinite(Number(row.amount)) || Number(row.amount) < 0 || Number(row.amount) > 100000000)
    )
      fail('결제 요청 금액을 확인해 주세요.');
    option(row.status, ['open', 'done'], '처리 상태');
    if (typeof row.pinned !== 'boolean') fail('상단 고정 여부를 확인해 주세요.');
  }
  let bytes = 0;
  for (const row of data.attachments) {
    timestamp(row.createdAt);
    if (row.lessonDate !== undefined) date(row.lessonDate, '첨삭 수업일', true);
    student(row.studentId);
    text(row.name, '파일 이름', 300, true);
    option(row.type, ['application/pdf', 'image/png', 'image/jpeg'], '파일 형식');
    if (!Number.isSafeInteger(row.size) || row.size <= 0 || row.size > MAX_FILE_SIZE)
      fail('파일당 최대 5MB까지 보관할 수 있습니다.');
    bytes += row.size;
  }
  if (bytes > MAX_ATTACHMENT_BYTES)
    fail('첨삭 파일은 총 80MB까지 보관할 수 있습니다. 기존 파일을 백업하고 정리해 주세요.');
  if (new TextEncoder().encode(JSON.stringify(data)).byteLength > MAX_METADATA_BYTES)
    fail('무료 저장 한도 보호를 위해 기록 크기를 제한합니다. 백업 후 오래된 기록을 정리해 주세요.');
  return data;
}
export function attachmentType(file) {
  const name = String(file.name || '');
  const extension = name.split('.').pop()?.toLowerCase();
  const types = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' };
  if (!types[extension] || (file.type && file.type !== types[extension]))
    fail('PDF, PNG, JPG 파일만 첨부할 수 있습니다.');
  if (!Number.isSafeInteger(file.size) || file.size <= 0 || file.size > MAX_FILE_SIZE)
    fail('파일은 5MB 이하로 선택해 주세요.');
  return types[extension];
}
export function assertAttachmentSignature(type, bytes) {
  const starts = (values) => values.every((value, index) => bytes[index] === value);
  const valid =
    type === 'application/pdf'
      ? starts([37, 80, 68, 70, 45])
      : type === 'image/png'
        ? starts([137, 80, 78, 71, 13, 10, 26, 10])
        : type === 'image/jpeg' && starts([255, 216, 255]);
  if (!valid) fail('파일 내용이 PDF, PNG, JPG 형식과 일치하지 않습니다.');
}
export function isTeacher(user) {
  return Boolean(
    user?.uid &&
      user.emailVerified === true &&
      user.providerData?.some((entry) => entry.providerId === 'google.com'),
  );
}
