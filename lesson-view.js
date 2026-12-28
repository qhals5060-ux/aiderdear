import { validDate } from './academy-domain.js';
import { sharedAssessment, writingLabels } from './assessments.js';
import { makeMonthlyUI } from './monthly-ui.js';
import { monthlyText } from './monthly-text.js';

const attendanceLabels = { present: '출석', absent: '결석', late: '지각', excused: '공결' };
const taskLabels = { done: '완료', missing: '미완료' };
const display = (map, key) => (Object.hasOwn(map, key) ? map[key] : '미확인');
const email = (value) => (typeof value === 'string' ? value.trim().toLowerCase() : '');
const hasId = (value) => typeof value === 'string' && value.length > 0;
const compare = (a, b) => a.localeCompare(b, 'ko');
const groupKey = (row) => JSON.stringify([row.ownerId, row.studentId]);
const entries = (v) => (Array.isArray(v) ? v : []);
const isHistory = row => row.origin === 'delivered-feedback';

function deliveredMessages(row, record) {
  if (!record || record.feedbackSent === false) return [];
  const texts = isHistory(row) && Array.isArray(row.feedbackMessages)
    ? row.feedbackMessages : [record.feedback];
  return texts.filter(text => typeof text === 'string' && text.trim());
}

// Both read-only views pass only published scores to the chart, never the rest
// of the lesson (which can include feedback, exam notes and file metadata).
export function sharedReportRecord(record, date = record?.date) {
  const assessment = sharedAssessment(record?.assessment);
  if (!assessment || !validDate(date) || !hasId(record.courseId)) return null;
  return { date, courseId: record.courseId, assessment };
}

export function lessonScores(value) {
  const assessment = sharedAssessment(value);
  if (!assessment) return '';
  const { vocabulary, writing } = assessment;
  let quiz = '';
  if (vocabulary) {
    const { correct, total } = vocabulary;
    const percent = Number((100 * correct / total).toFixed(1));
    quiz = `<div><dt>어휘 정답률</dt><dd>${percent}% <span>(${correct}/${total})</span></dd></div>`;
  }
  const dimensions = writing
    ? writingLabels.map((label, i) => `<div><dt>${label}</dt><dd>${writing[i]}점</dd></div>`).join('')
    : '';
  return `<dl class="lesson-scores" aria-label="수업별 평가">${quiz}${dimensions}</dl>`;
}

function scopeFor(data, studentId) {
  if (studentId === null) return { accept: () => true };
  const student = data.students.find((s) => s.id === studentId);
  if (!student?.name) return { error: '학생 정보를 다시 확인해 주세요.' };
  const teacher = data.teachers.find((t) => t.id === student.teacherId);
  const address = email(teacher?.email);
  if ('sourceOwnerId' in student || 'sourceStudentId' in student) {
    if (!hasId(student.sourceOwnerId) || !hasId(student.sourceStudentId))
      return { error: '학생의 강사 계정 연결 정보를 확인해 주세요.' };
    return {
      student, teacher, address, linked: true,
      accept: row => row.ownerId === student.sourceOwnerId && row.studentId === student.sourceStudentId,
    };
  }
  const duplicate = data.students.some(
    (s) =>
      s.id !== student.id &&
      s.name === student.name &&
      (!address ||
        s.teacherId === student.teacherId ||
        email(data.teachers.find((t) => t.id === s.teacherId)?.email) === address),
  );
  return {
    student,
    teacher,
    address,
    duplicate,
    accept: (row) => row.studentName === student.name && (!address || email(row.teacherEmail) === address),
  };
}

// Distinct teacher namespaces may use the same local student, course and attachment IDs.
function indexRows(rows, scope) {
  const identities = new Set();
  const latest = new Map();
  const sorted = entries(rows)
    .filter(
      (r) =>
        r &&
        hasId(r.id) &&
        hasId(r.ownerId) &&
        hasId(r.studentId) &&
        hasId(r.studentName) &&
        validDate(r.lessonDate) &&
        scope.accept(r),
    )
    // An import timestamp is not a delivery timestamp. Real sends always win.
    .sort((a, b) => Number(isHistory(a)) - Number(isHistory(b)) ||
      (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0) || compare(b.id, a.id));
  for (const row of sorted) {
    const courses = entries(row.courses).filter((c) => hasId(c?.id));
    const records = entries(row.records).filter(
      (r) => hasId(r?.courseId) && (!r.date || r.date === row.lessonDate),
    );
    const ids = new Set(records.map((r) => r.courseId));
    if (!ids.size) {
      if (hasId(row.courseId)) ids.add(row.courseId);
      else for (const c of courses) ids.add(c.id);
    }
    if (!ids.size) ids.add('');
    for (const cid of ids) {
      const key = JSON.stringify([row.ownerId, row.studentId, row.lessonDate, cid]);
      // Preserve each delivery, but never reintroduce superseded lesson
      // scores, attachments or feedback into either report.
      const historical = isHistory(row);
      const alert = historical ? null : { createdAt:row.createdAt, text:typeof row.alertBody === 'string' ? row.alertBody : '' };
      const anchor = validDate(row.monthlyStartDate) ? row.monthlyStartDate : '';
      if (latest.has(key)) {
        const current = latest.get(key);
        if (alert) current.alerts.push(alert);
        if (current.row.week === row.week && !current.anchor) current.anchor = anchor;
        continue;
      }
      const record = records.find((r) => r.courseId === cid);
      const messages = deliveredMessages(row, record);
      if (historical && !messages.length) continue;
      const title = courses.find((c) => c.id === cid)?.title || '수업';
      latest.set(key, { row, record, title, messages, anchor, alerts:alert ? [alert] : [] });
    }
  }
  const dates = new Map();
  for (const lesson of latest.values()) {
    const { row } = lesson;
    const key = groupKey(row);
    identities.add(key);
    if (!dates.has(row.lessonDate)) dates.set(row.lessonDate, new Map());
    const group = dates.get(row.lessonDate);
    if (!group.has(key)) group.set(key, { key, row, lessons: [] });
    group.get(key).lessons.push(lesson);
  }
  return { dates, ambiguous: !!scope.student && !scope.linked && (scope.duplicate || identities.size > 1 || !scope.address) };
}

// Only the latest alert for each course and day enters indexRows. Its week
// number is authoritative even if some weeks have no alerts, or the first
// alert is well after the course began.
function reportsFor(dates, current) {
  const records = [], courses = new Map();
  const student = { id: current.key, name: current.row.studentName };
  for (const [date, groups] of dates) {
    for (const { record, row, title, messages, anchor } of groups.get(current.key)?.lessons || []) {
      if (!record) continue;
      const historical = isHistory(row);
      const entry = historical ? null : sharedReportRecord(record, date);
      if (entry) records.push(entry);
      const { week } = row, id = record.courseId;
      if (!entry && !messages.length) continue;
      if (!courses.has(id)) courses.set(id, { id, title, periods: new Map() });
      if (!Number.isInteger(week) || week < 1 || week > 999) continue;
      const startWeek = week - (week - 1) % 4;
      const { periods } = courses.get(id);
      if (!periods.has(startWeek)) periods.set(startWeek, []);
      periods.get(startWeek).push({ date, week, messages, anchor, historical, scored: !!entry });
    }
  }
  const list = [];
  for (const { id, title, periods } of courses.values()) {
    const monthlyReports = [];
    for (const [startWeek, items] of periods) {
      items.sort((a,b) => compare(a.date,b.date));
      const first = items[0];
      const explicitStart = items.find(item => item.anchor)?.anchor;
      const anchor = explicitStart ? Date.parse(explicitStart) : Date.parse(first.date) - (first.week - startWeek) * 7 * 86400000;
      const startDate = new Date(anchor).toISOString().slice(0,10);
      const endDate = new Date(anchor + 27 * 86400000).toISOString().slice(0,10);
      const text = monthlyText({
        studentName: student.name, courseTitle: title, startWeek, endWeek: startWeek + 3,
        entries: items.flatMap(({ date, week, messages }) => messages.map(text => ({ date, week, text }))),
      });
      const scoreDates = items.filter(item => item.scored).map(item => item.date);
      const source = items.some(item => item.historical) ? 'history' : 'alerts';
      if (text || scoreDates.length)
        monthlyReports.push({ startWeek, startDate, endDate, text, scoreDates, source });
    }
    monthlyReports.sort((a,b) => compare(b.startDate,a.startDate));
    if (monthlyReports.length || records.some(r => r.courseId === id)) list.push({ id, title, monthlyReports });
  }
  return { student, records, courses: list };
}

export function makeLessonView({ get, mode, esc, icon, toast, prettyDate, dateKey, watch, download }) {
  let dialog = null,
    unsubscribe = null,
    serial = 0;
  let target = null,
    reportOnly = false,
    day = '',
    identity = '',
    rows = [],
    people = [],
    files = [];
  const staff = () => mode() === 'staff';
  const reports = makeMonthlyUI({ esc, toast, redraw: () => draw(true) });
  function reset() {
    ++serial;
    const old = dialog,
      stop = unsubscribe;
    dialog = unsubscribe = null;
    target = null;
    reportOnly = false;
    reports.reset();
    rows = [];
    people = [];
    files = [];
    day = identity = '';
    if (old?.open) old.close();
    old?.remove();
    stop?.();
  }
  const teacherLabel = (name, address) => [name, address].filter(Boolean).join(' · ') || '강사 미등록';
  const heading = (scope) => `<div class="dialog-header"><div><h2 id="lesson-title">${reportOnly ? '학생 리포트' : '발송 내역 · 수업 기록'}</h2>
    ${scope?.student ? `<p>${esc(scope.student.name)} · 담당 강사 ${esc(teacherLabel(scope.teacher?.name, scope.teacher?.email))}</p>` : ''}</div>
    <button type="button" data-lesson-close class="btn ghost" aria-label="닫기">${icon('close')}</button></div>`;
  const notice = (message) => `<div class="lv-empty" role="status">${esc(message)}</div>`;
  function error() {
    if (!staff()) return reset();
    if (!dialog) return;
    rows = [];
    people = [];
    files = [];
    dialog.innerHTML = heading() + notice('기록을 불러오지 못했습니다. 잠시 후 다시 열어 주세요.');
    const stop = unsubscribe;
    unsubscribe = null;
    ++serial;
    stop?.();
  }
  function checks(record) {
    const score = String(record.examScore ?? '').trim();
    const exam = [display(taskLabels, record.exam), score].filter(Boolean).join(' · ');
    return `<dl class="lv-checks">${[
      ['출석', display(attendanceLabels, record.attendance)],
      ['과제', display(taskLabels, record.homework)],
      ['시험', exam],
    ]
      .map(([label, value]) => `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`)
      .join('')}</dl>`;
  }
  function delivery({ createdAt, text }) {
    const stamp = Date.parse(createdAt);
    const when = Number.isFinite(stamp)
      ? new Date(stamp + 9 * 3600000).toISOString().slice(0,16).replaceAll('-','.').replace('T',' ')
      : '';
    return `<div class="lv-delivery">
      <div><strong>학부모 알림</strong>${when ? `<time datetime="${esc(createdAt)}">${when} 발송</time>` : ''}</div>
      ${text ? `<p>${esc(text)}</p>` : '<small>알림 본문이 저장되지 않은 기록입니다.</small>'}
    </div>`;
  }
  function lessonCard({ row, record, title, alerts, messages }) {
    const week = Number.isInteger(row.week) && row.week > 0 ? `<span>${row.week}주차</span>` : '';
    const heading = `<div class="lv-course"><h3>${esc(title)}</h3>${week}</div>`;
    const feedback = messages.map(text => `<p class="lv-feedback">${esc(text)}</p>`).join('');
    if (isHistory(row)) return `<article class="lv-card">${heading}
      <h4>기존 전달 피드백 · <time datetime="${row.lessonDate}">${row.lessonDate}</time></h4>${feedback}</article>`;
    const available = [];
    for (const attachment of entries(row.attachments)) {
      if (!hasId(attachment?.id) || files.some((item) => item.attachment.id === attachment.id)) continue;
      const n = files.push({ row, attachment }) - 1;
      const bytes = Number(attachment.size);
      const size =
        Number.isFinite(bytes) && bytes > 0
          ? bytes >= 1048576
            ? (bytes / 1048576).toFixed(1) + ' MB'
            : Math.ceil(bytes / 1024) + ' KB'
          : '';
      available.push(
        `<button class="lv-file" type="button" data-lesson-file="${n}">${icon('file')}<span>${esc(attachment.name || '첨삭 파일')}<small>${size}</small></span><b>다운로드</b></button>`,
      );
    }
    return `<article class="lv-card">${heading}
      ${delivery(alerts[0])}
      ${alerts.length > 1 ? `<details class="lv-earlier"><summary>이전 발송 ${alerts.length-1}건</summary>${alerts.slice(1).map(delivery).join('')}</details>` : ''}
      ${record ? checks(record) + lessonScores(record.assessment) : ''}${feedback ? '<h4>피드백</h4>' + feedback : ''}${available.length ? '<h4>첨삭</h4>' + available.join('') : ''}</article>`;
  }

  function reportFor(dates, current, open) {
    const data = reportsFor(dates, current);
    if (!data.courses.length) return reportOnly ? notice('전달된 평가나 학습 피드백이 없습니다.') : '';
    const html = reports.view({ ...data, staff:true, startMonthly: !data.records.length });
    if (reportOnly) return `<section class="lv-report">${html}</section>`;
    return `<details class="lv-report"${open ? ' open' : ''}>
      <summary>학습 · 월간 리포트${icon('next')}</summary>
      ${html}
    </details>`;
  }

  function draw(preserve = false) {
    if (!staff()) return reset();
    if (!dialog) return;
    const scope = scopeFor(get(), target);
    const openReport = preserve && dialog.querySelector('.lv-report')?.open ? identity : '';
    const top = preserve ? dialog.querySelector('.lv-scroll')?.scrollTop || 0 : 0;
    const focus = document.activeElement?.dataset?.lessonFilter;
    files = [];
    people = [];
    const head = heading(scope);
    if (scope.error) {
      dialog.innerHTML = head + notice(scope.error);
      return;
    }
    const { dates, ambiguous } = indexRows(rows, scope);
    const days = [...dates.keys()].sort().reverse();
    if (!days.length) {
      day = identity = '';
      dialog.innerHTML =
        head +
        notice(
          scope.linked ? '이 학생의 학부모에게 발송한 알림이 없습니다.' : scope.address
            ? '학생 이름과 담당 강사 이메일이 일치하는 수업 기록이 없습니다.'
            : '알림 전송이 완료된 수업 기록이 없습니다.',
        );
      return;
    }
    if (!dates.has(day)) day = days[0];
    const roster = new Map(dates.get(day));
    if (reportOnly) {
      for (const d of days) {
        for (const [key, person] of dates.get(d)) {
          if (!roster.has(key)) roster.set(key, person);
        }
      }
    }
    people = [...roster.values()].sort(
      (a, b) =>
        compare(a.row.studentName, b.row.studentName) ||
        compare(a.row.teacherName || '', b.row.teacherName || '') ||
        compare(a.key, b.key),
    );
    if (!people.some((p) => p.key === identity)) identity = '';
    if (!identity && !ambiguous && people.length === 1) identity = people[0].key;
    const current = people.find((p) => p.key === identity);
    const duplicate = people.some((p, i) => i > 0 && people[i - 1].row.studentName === p.row.studentName);
    const choices = people
      .map(({ key, row, lessons }, i) => {
        const teacher = teacherLabel(row.teacherName, row.teacherEmail);
        const label = [row.studentName, row.grade, teacher, ...lessons.map((l) => l.title)]
          .filter(Boolean)
          .join(' · ');
        return `<option value="${i}" ${key === identity ? 'selected' : ''}>${esc((duplicate ? `${i + 1}. ` : '') + label)}</option>`;
      })
      .join('');
    const dateFilter = reportOnly ? '' : `<label>수업일<select data-lesson-filter="date">
      ${days.map((d) => `<option value="${d}" ${day === d ? 'selected' : ''}>${d.slice(0, 4)}년 ${esc(prettyDate(d))}${d === dateKey() ? ' · 오늘' : ''}</option>`).join('')}</select></label>`;
    const filters = `<div class="lv-filters">${dateFilter}
      <label>학생 · 강사<select data-lesson-filter="person">${identity ? '' : '<option value="">학생 선택</option>'}${choices}</select></label></div>`;
    const caution =
      ambiguous || duplicate
        ? `<p class="lv-warning">${ambiguous && !scope.address ? '담당 강사 이메일이 없습니다.' : '같은 이름의 학생 기록이 있습니다.'} 학년과 강사, 강의를 확인하고 선택해 주세요.</p>`
        : '';
    const info = current
      ? `<div class="lv-person"><strong>${esc(current.row.studentName)}</strong>${esc(current.row.grade || '')}<small>${esc(teacherLabel(current.row.teacherName, current.row.teacherEmail))}</small></div>`
      : '';
    const body = current
      ? reportOnly ? reportFor(dates, current, true) :
        info + reportFor(dates, current, openReport === current.key) + current.lessons.map(lessonCard).join('')
      : notice(reportOnly ? '학생을 선택하면 리포트가 표시됩니다.' : '학생을 선택하면 수업 기록이 표시됩니다.');
    dialog.innerHTML = head + filters + caution + `<div class="lv-scroll">${body}</div>`;
    const scroller = dialog.querySelector('.lv-scroll');
    if (scroller) scroller.scrollTop = top;
    if (focus === 'date' || focus === 'person')
      dialog.querySelector(`[data-lesson-filter="${focus}"]`)?.focus({ preventScroll: true });
  }
  async function fileClick(button) {
    if (!staff()) return reset();
    const item = files[Number(button.dataset.lessonFile)];
    const scope = scopeFor(get(), target);
    if (
      !item ||
      scope.error ||
      !scope.accept(item.row) ||
      item.row.lessonDate !== day ||
      groupKey(item.row) !== identity
    )
      return;
    const token = serial;
    button.disabled = true;
    try {
      await download(item.row, item.attachment);
    } catch {
      if (token === serial && staff()) toast('첨삭 파일을 내려받지 못했습니다. 다시 시도해 주세요.', true);
    } finally {
      button.disabled = false;
    }
  }
  function open(id, directReport = false) {
    if (!staff()) return;
    reset();
    const scope = scopeFor(get(), id);
    if (scope.error) return toast(scope.error, true);
    target = id;
    reportOnly = directReport;
    const modal = document.createElement('dialog');
    dialog = modal;
    modal.className = 'lesson-view' + (reportOnly ? ' lv-direct' : '');
    modal.setAttribute('aria-labelledby', 'lesson-title');
    modal.innerHTML = heading(scope) + notice(reportOnly ? '리포트를 불러오는 중입니다.' : '수업 기록을 불러오는 중입니다.');
    modal.addEventListener('close', () => {
      if (dialog === modal) reset();
    });
    const handleReport = (e) => {
      if (dialog !== modal || !staff() || !e.target.closest?.('.lv-report [data-mr]')) return false;
      reports.handle(e).catch(() => toast('리포트를 다시 열어 주세요.',true));
      return true;
    };
    modal.addEventListener('click', (e) => {
      if (handleReport(e)) return;
      if (e.target.closest('[data-lesson-close]')) return reset();
      const button = e.target.closest('[data-lesson-file]');
      if (button) void fileClick(button);
    });
    modal.addEventListener('change', (e) => {
      if (handleReport(e)) return;
      const filter = e.target.dataset.lessonFilter;
      if (filter === 'date') day = e.target.value;
      else if (filter === 'person')
        identity = e.target.value === '' ? '' : people[Number(e.target.value)]?.key || '';
      else return;
      draw();
    });
    document.body.append(modal);
    modal.showModal();
    const token = serial;
    try {
      const stop = watch(
        (data) => {
          if (token !== serial) return;
          rows = data;
          draw(true);
        },
        () => {
          if (token === serial) error();
        },
      );
      if (token === serial) unsubscribe = stop;
      else stop?.();
    } catch {
      if (token === serial) error();
    }
  }
  document.addEventListener('click', (e) => {
    const button = e.target.closest('[data-lessons]');
    if (!button || !staff()) return;
    if (button.dataset.lessons === 'all') open(null);
    else if (button.dataset.lessons === 'student' && button.dataset.studentId) open(button.dataset.studentId);
    else if (button.dataset.lessons === 'reports') open(null, true);
    else if (button.dataset.lessons === 'report' && button.dataset.studentId) open(button.dataset.studentId, true);
  });
  return { reset };
}
