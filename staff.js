import { uid, validDate } from './academy-domain.js';

const labels = {
  students: '학생',
  teachers: '강사',
  tasks: '행정 업무',
  events: '일정',
  todos: '할 일',
  memos: '메모',
  complaints: '학부모 컴플레인',
  evaluations: '강사 평가',
};
const scores = { skill: '강의 실력', communication: '원내 소통', response: '응대 능력' };
const ratingValues = [1, 2, 3, 4, 5];
const statuses = {
  students: ['재원', '휴원', '퇴원'],
  teachers: ['재직', '휴직', '퇴직'],
  tasks: ['대기', '진행 중', '완료'],
  complaints: ['접수', '처리 중', '처리 완료'],
};
const calendarKinds = ['events', 'todos', 'memos'];
const days = ['일', '월', '화', '수', '목', '금', '토'];
const compare = (a, b) => a.localeCompare(b, 'ko');
const named = (a, b) => compare(a.name, b.name);
const normalize = (v) =>
  String(v ?? '')
    .replace(/[\s-]/g, '')
    .toLocaleLowerCase('ko-KR');
const statusOf = (kind, row) => row.status || statuses[kind]?.[0] || '';
const invalid = (msg) => {
  throw Error(msg);
};
const stale = () => invalid('다른 사용자가 변경한 항목입니다. 최신 내용을 확인한 후 다시 열어 주세요.');
function guardRemoval(data, kind, id) {
  if (kind === 'students') {
    const loans = data.loans.filter((r) => r.studentId === id);
    if (loans.some((r) => !r.returnedAt)) invalid('대출 중인 도서를 먼저 반납해 주세요.');
    if (loans.length) invalid('대출 이력이 있는 학생입니다. 퇴원 상태로 변경하면 기록을 보존할 수 있습니다.');
    if (['records', 'posts', 'attachments', 'complaints'].some((k) => data[k]?.some((r) => r.studentId === id)))
      invalid('연결된 기록이 있습니다. 퇴원 상태로 변경해 주세요.');
  }
  if (
    kind === 'teachers' &&
    ['evaluations', 'complaints'].some((k) => data[k]?.some((r) => r.teacherId === id))
  )
    invalid('강사 평가나 컴플레인 기록이 있습니다. 퇴직 상태로 변경하면 기록을 보존할 수 있습니다.');
  if (
    kind === 'teachers' &&
    [data.students, data.tasks].some((rows) => rows.some((row) => row.teacherId === id))
  )
    invalid('담당 학생이나 업무가 있습니다. 담당 강사를 변경한 뒤 삭제해 주세요.');
}

export function makeStaff({
  get,
  save,
  sendTeacherContact,
  esc,
  icon,
  header,
  empty,
  openDialog,
  confirmDelete,
  toast,
  dateKey,
  prettyDate,
  render,
}) {
  let date,
    expanded,
    tab,
    filters,
    activeRoute,
    epoch = 0,
    busy = false;
  function reset() {
    epoch++;
    expanded = null;
    date = dateKey();
    tab = 'tasks';
    filters = Object.fromEntries(Object.keys(statuses).map((k) => [k, { q: '', status: '', teacher: '' }]));
    activeRoute = '';
    busy = false;
  }
  reset();
  const canAct = () => ['students', 'work', 'schedule'].includes(activeRoute);
  const button = (caption, action, attrs = '', cls = 'secondary small') =>
    `<button type="button" class="${action === 'day' ? cls : 'btn ' + cls}" data-staff-action="${action}" ${attrs}>${caption}</button>`;
  const ref = (kind, id = '') => `data-staff-kind="${kind}" data-staff-id="${esc(id)}"`;
  const count = (n) => `<span class="count">${n}</span>`;
  const addButton = (kind) => button(icon('plus') + labels[kind] + ' 등록', 'edit', ref(kind), 'primary');
  const option = (value, label, current) =>
    `<option value="${esc(value)}" ${value === current ? 'selected' : ''}>${esc(label)}</option>`;
  const editLink = (kind, row, text, cls = 'staff-link') => button(text, 'edit', ref(kind, row.id), cls);
  const removeButton = (kind, row) =>
    button(
      '삭제',
      'delete',
      ref(kind, row.id) +
        ` aria-label="${esc((row.name || row.title || (row.date && labels[kind] + ' ' + row.date) || row.body).slice(0, 40))} 삭제"`,
      'ghost small staff-remove',
    );
  const teacherOptions = (data, current, all) =>
    option('', all ? '담당 강사 전체' : '담당 미정', current) +
    (all ? option('@none', '담당 미정', current) : '') +
    [...data.teachers]
      .filter((t) => all || t.id === current || t.status !== '퇴직')
      .sort(named)
      .map((t) =>
        option(
          t.id,
          t.name +
            (t.subjects ? ' · ' + t.subjects : '') +
            (t.status && t.status !== '재직' ? ' (' + t.status + ')' : ''),
          current,
        ),
      )
      .join('');
  const statusOptions = (kind, current) => statuses[kind].map((v) => option(v, v, current)).join('');
  const scheduleLabel = (kind, row) => (kind === 'memos' ? row.body : row.title);
  function calendar(data) {
    const selected = new Date(date + 'T12:00:00');
    const y = selected.getFullYear(),
      m = selected.getMonth();
    const first = new Date(y, m, 1).getDay();
    const weeks = Math.ceil((first + new Date(y, m + 1, 0).getDate()) / 7);
    const today = dateKey(),
      daysMap = new Map();
    for (const kind of calendarKinds) {
      for (const row of data[kind]) {
        if (!daysMap.has(row.date)) daysMap.set(row.date, []);
        daysMap.get(row.date).push({ kind, row });
      }
    }
    const controls = `<div class="month-controls">${button(icon('prev'), 'prev', 'aria-label="이전 달"', 'ghost')}${button(icon('next'), 'next', 'aria-label="다음 달"', 'ghost')}${button('오늘', 'today')}</div>`;
    const month = `<section class="panel calendar-panel" aria-label="월간 일정">
      <div class="weekdays">${days.map((v) => `<span>${v}</span>`).join('')}</div>
      <div class="days" style="--weeks:${weeks}">${Array.from({ length: weeks * 7 }, (_, i) => {
        const value = new Date(y, m, i + 1 - first),
          key = dateKey(value),
          rows = daysMap.get(key) || [];
        const chips = rows
          .slice(0, 2)
          .map(
            ({ kind, row }) =>
              `<span class="chip staff-${kind} ${row.done ? 'is-done' : ''}">${esc(scheduleLabel(kind, row))}</span>`,
          )
          .join('');
        const aria =
          prettyDate(key) +
          ', ' +
          calendarKinds.map((k) => labels[k] + ' ' + rows.filter((e) => e.kind === k).length + '건').join(', ');
        return button(
          `<span class="date-num">${value.getDate()}</span><span class="chips">${chips}${rows.length > 2 ? '<small>+' + (rows.length - 2) + '</small>' : ''}</span>`,
          'day',
          `data-staff-date="${key}" aria-pressed="${date === key}" aria-label="${esc(aria)}"`,
          `day ${value.getMonth() !== m ? 'outside' : ''} ${key === today ? 'today' : ''}`,
        );
      }).join('')}</div></section>`;
    const aside = calendarKinds
      .map((kind) => {
        const rows = data[kind].filter((r) => r.date === date);
        if (kind === 'events') rows.sort((a, b) => compare(a.start || '', b.start || ''));
        const label = kind === 'events' ? prettyDate(date) + ' 일정' : labels[kind];
        const badge =
          kind === 'todos' ? rows.filter((r) => r.done).length + '/' + rows.length : rows.length + '건';
        return `<section class="panel staff-${kind}"><div class="panel-header"><h2>${label} ${count(badge)}</h2>${button(icon('plus'), 'edit', ref(kind) + ` aria-label="${labels[kind]} 추가"`, 'ghost small')}</div>
      ${
        rows
          .map((row) => {
            const tick =
              kind === 'todos'
                ? `<input type="checkbox" data-staff-tick ${ref(kind, row.id)} aria-label="${esc(row.title)} 완료" ${row.done ? 'checked' : ''}>`
                : '';
            const time =
              kind === 'events'
                ? `<small>${esc(row.start ? row.start + (row.end ? ' – ' + row.end : '') : '종일')}</small>`
                : '';
            const title = `${time}<span>${esc(scheduleLabel(kind, row))}</span>${row.notes ? `<small>${esc(row.notes)}</small>` : ''}`;
            return `<div class="staff-item ${row.done ? 'is-done' : ''}">${tick}${editLink(kind, row, title)}${removeButton(kind, row)}</div>`;
          })
          .join('') || empty('등록된 ' + labels[kind] + (kind === 'memos' ? '가' : '이') + ' 없습니다.')
      }</section>`;
      })
      .join('');
    return (
      header(`${y}년 ${m + 1}월`, addButton('events'), controls) +
      `<div class="planner"><div>${month}</div><aside class="staff-aside">${aside}</aside></div>`
    );
  }

  const tableHeaders = {
    students: ['학생', '담당 강사', '수강 강의', '학부모 · 연락처', '상태', '관리'],
    teachers: ['강사', '담당 과목', '연락처 · 이메일', '담당 학생', '상태', '관리'],
    tasks: ['업무', '담당 강사', '마감일', '상태', '관리'],
  };
  const expandedFor = (kind, id, section) =>
    expanded?.kind === kind && expanded.id === id && expanded.section === section;
  function recordLinks(kind, row, complaints, evaluations) {
    if (kind === 'tasks') return '';
    const toggle = (section, label, n) =>
      button(
        `${label} <b>${n}</b>`,
        'history',
        ref(kind, row.id) +
          ` data-staff-section="${section}" aria-expanded="${expandedFor(kind, row.id, section)}"`,
        'small staff-detail-toggle' + (n >= 100 ? ' staff-many' : ''),
      );
    const other =
      kind === 'teachers'
        ? toggle('evaluations', '강사 평가', evaluations.length)
        : `<button class="btn small staff-detail-toggle" type="button" data-lessons="student" data-student-id="${esc(row.id)}" aria-label="${esc(row.name)} 학부모 발송 내역과 수업 기록" title="학부모 알림과 수업 기록">발송 내역</button>`;
    return `<div class="staff-record-actions">${other}${toggle('complaints', '컴플레인', complaints.length)}</div>`;
  }
  function recordHistory(kind, row, complaints, evaluations, data) {
    if (!expandedFor(kind, row.id, expanded?.section)) return '';
    const section = expanded.section,
      assessment = section === 'evaluations';
    const items = (assessment ? evaluations : complaints).sort((a, b) => compare(b.date, a.date));
    const canAdd = assessment || kind === 'students' || data.students.some((s) => s.teacherId === row.id);
    const add = canAdd
      ? button(
          icon('plus') + labels[section] + ' 기록',
          'add-history',
          ref(kind, row.id) + ` data-staff-section="${section}"`,
          'small primary',
        )
      : '';
    const cards = items
      .map((item) => {
        const student = data.students.find((s) => s.id === item.studentId);
        const teacher = data.teachers.find((t) => t.id === item.teacherId);
        const person = kind === 'teachers' ? student?.name : teacher?.name;
        const summary = assessment
          ? `<div class="staff-ratings">${Object.entries(scores)
              .map(([k, title]) => `<span>${title} <b>${esc(item[k])}</b>/5</span>`)
              .join('')}</div>`
          : `<strong>${esc(person)}${kind === 'students' ? ' 강사' : ''}</strong><span class="staff-state ${item.status === '처리 완료' ? 'active' : ''}">${esc(item.status)}</span>`;
        const content = assessment ? item.notes : item.body;
        return `<article><div class="staff-history-line"><time>${esc(item.date)}</time>${summary}<div class="staff-buttons">${editLink(section, item, '편집', 'btn small ghost')}${removeButton(section, item)}</div></div>
      ${content ? `<p>${esc(content)}</p>` : ''}${item.reply ? `<p class="staff-reply"><b>조치 내용</b> ${esc(item.reply)}</p>` : ''}</article>`;
      })
      .join('');
    return `<tr class="staff-history"><td colspan="${tableHeaders[kind].length}"><section>
    <div class="staff-history-line"><h3>${esc(row.name)} · ${labels[section]} ${count(items.length + '건')}</h3>${add}</div>
    ${cards || empty(canAdd ? '아직 작성한 기록이 없습니다.' : '학생 관리에서 담당 학생을 연결하면 컴플레인을 기록할 수 있습니다.')}</section></td></tr>`;
  }
  function results(kind, data) {
    const teachers = new Map(data.teachers.map((t) => [t.id, t.name]));
    const complaintsById = new Map(),
      evaluationsById = new Map();
    function indexByOwner(entries, groups, field) {
      for (const item of entries || []) {
        if (!groups.has(item[field])) groups.set(item[field], []);
        groups.get(item[field]).push(item);
      }
    }
    if (kind !== 'tasks')
      indexByOwner(data.complaints, complaintsById, kind === 'students' ? 'studentId' : 'teacherId');
    if (kind === 'teachers') indexByOwner(data.evaluations, evaluationsById, 'teacherId');
    const sizes = new Map();
    for (const s of data.students) sizes.set(s.teacherId, 1 + (sizes.get(s.teacherId) || 0));
    const f = filters[kind],
      query = normalize(f.q);
    const rows = data[kind].filter(
      (r) =>
        (!f.status || statusOf(kind, r) === f.status) &&
        (!f.teacher || (f.teacher === '@none' ? !r.teacherId : r.teacherId === f.teacher)) &&
        (!query ||
          [
            r.name,
            r.title,
            r.grade,
            r.parentName,
            r.parentPhone,
            r.courses,
            r.email,
            r.subjects,
            r.phone,
            r.notes,
            teachers.get(r.teacherId),
          ].some((v) => normalize(v).includes(query))),
    );
    if (kind === 'tasks')
      rows.sort(
        (a, b) =>
          Number(a.status === '완료') - Number(b.status === '완료') ||
          compare(a.date || '9999-12-31', b.date || '9999-12-31'),
      );
    else rows.sort(named);
    const columns = tableHeaders[kind];
    const cells = rows.map((row) => {
      const details = kind === 'students' ? row.grade : row.notes;
      const title = editLink(
        kind,
        row,
        `<strong>${esc(row.name || row.title)}</strong>${details ? `<small>${esc(details)}</small>` : ''}`,
      );
      const teacher = esc(teachers.get(row.teacherId) || '담당 미정');
      const status = statusOf(kind, row);
      const badge =
        kind === 'tasks'
          ? `<select data-staff-status ${ref(kind, row.id)} aria-label="${esc(row.title)} 진행 상태">${statusOptions(kind, status)}</select>`
          : `<span class="staff-state ${status === statuses[kind][0] ? 'active' : ''}">${esc(status)}</span>`;
      const complaints = complaintsById.get(row.id) || [];
      const evaluations = evaluationsById.get(row.id) || [];
      const contact =
        kind === 'teachers' && status !== '퇴직'
          ? button('강사 연락', 'contact', ref(kind, row.id) + ` title="${esc(row.name)} 강사에게 연락"`, 'primary small')
          : '';
      const primary = kind === 'students'
        ? `<button type="button" class="btn primary small" data-lessons="report" data-student-id="${esc(row.id)}" aria-label="${esc(row.name)} 리포트">리포트</button>`
        : contact;
      const buttons = `<div class="staff-controls"><div class="staff-buttons${primary ? ' with-contact' : ''}">${primary}${editLink(kind, row, '편집', 'btn secondary small')}${removeButton(kind, row)}</div>${recordLinks(kind, row, complaints, evaluations)}</div>`;
      const values =
        kind === 'students'
          ? [
              title,
              teacher,
              esc(row.courses || '미등록'),
              esc(row.parentName || '') + `<small>${esc(row.parentPhone || '')}</small>`,
              badge,
              buttons,
            ]
          : kind === 'teachers'
            ? [
                title,
                esc(row.subjects || '미등록'),
                esc(row.phone || '') + `<small>${esc(row.email || '')}</small>`,
                (sizes.get(row.id) || 0) + '명',
                badge,
                buttons,
              ]
            : [
                title,
                teacher,
                `<span class="${row.date && row.date < dateKey() && status !== '완료' ? 'staff-overdue' : ''}">${esc(row.date || '미정')}</span>`,
                badge,
                buttons,
              ];
      return `<tr>${values.map((value, i) => `<td data-label="${columns[i]}">${value}</td>`).join('')}</tr>${recordHistory(kind, row, complaints, evaluations, data)}`;
    });
    if (!cells.length) {
      const message = data[kind].length
        ? '검색 조건에 맞는 항목이 없습니다.'
        : '등록된 ' + labels[kind] + (kind === 'tasks' || kind === 'teachers' ? '가' : '이') + ' 없습니다.';
      cells.push(`<tr class="staff-empty"><td colspan="${columns.length}">${empty(message)}</td></tr>`);
    }
    return `<table class="staff-table staff-${kind}" aria-label="${labels[kind]} 목록"><thead><tr>${columns.map((v) => `<th scope="col">${v}</th>`).join('')}</tr></thead><tbody>${cells.join('')}</tbody></table>`;
  }
  function directory(kind, data) {
    const work = kind !== 'students',
      f = filters[kind],
      tasks = kind === 'tasks';
    const title = work ? '업무' : '학생 관리';
    const segment = work
      ? `<div class="segment" role="group" aria-label="업무 구분">${['tasks', 'teachers'].map((k) => button(k === 'tasks' ? '행정 업무' : '강사 관리', 'tab', ref(k) + ` aria-pressed="${tab === k}"`, tab === k ? 'active' : '')).join('')}</div>`
      : '';
    const placeholder =
      kind === 'students'
        ? '학생 · 학부모 · 강의 · 연락처'
        : tasks
          ? '업무명 · 담당 강사'
          : '이름 · 과목 · 연락처';
    const owner =
      kind === 'teachers'
        ? ''
        : `<select data-staff-filter="teacher" aria-label="담당 강사 필터">${teacherOptions(data, f.teacher, true)}</select>`;
    const meta = tasks
      ? `미완료 ${data.tasks.filter((t) => t.status !== '완료').length}건`
      : data[kind].length + '명';
    return (
      header(
        title,
        (work ? '' : '<button type="button" class="btn secondary" data-lessons="all" title="학부모 알림과 수업 기록">발송 내역</button><button type="button" class="btn secondary" data-lessons="reports">리포트</button>') +
          addButton(kind),
        count(meta),
      ) +
      `<section class="panel"><div class="panel-header staff-filters" data-staff-kind="${kind}">${segment}<div class="staff-filter-fields"><input type="search" data-staff-filter="q" value="${esc(f.q)}" placeholder="${placeholder}" aria-label="${labels[kind]} 검색">${owner}
      <select data-staff-filter="status" aria-label="상태 필터">${option('', '전체 상태', f.status)}${statusOptions(kind, f.status)}</select></div></div>
    <div data-staff-results>${results(kind, data)}</div></section>`
    );
  }

  function formFields(kind, row, data) {
    const input = (title, key, type = 'text', attrs = 'maxlength="80"', wide = false) =>
      `<label class="field staff-field ${wide ? 'span-2' : ''}">${title}<input name="${key}" type="${type}" value="${esc(row[key] ?? '')}" ${attrs}></label>`;
    const area = (title, key = 'notes', required = false) =>
      `<label class="field span-2">${title}<textarea name="${key}" rows="3" maxlength="2000" ${required ? 'required' : ''}>${esc(row[key] ?? '')}</textarea></label>`;
    const select = (label, key, values) =>
      `<label class="field staff-field">${label}<select name="${key}">${values}</select></label>`;
    const teacher = () => select('담당 강사', 'teacherId', teacherOptions(data, row.teacherId || '', false));
    const status = () => select('상태', 'status', statusOptions(kind, statusOf(kind, row)));
    const dateInput = input('날짜 *', 'date', 'date', 'required');
    const title = input(labels[kind] + ' 제목 *', 'title', 'text', 'required maxlength="120"', true);
    const name = input(labels[kind] + ' 이름 *', 'name', 'text', 'required maxlength="60"');
    switch (kind) {
      case 'evaluations': {
        return (
          `<p class="span-2 staff-identity">${esc(data.teachers.find((t) => t.id === row.teacherId)?.name)} 강사</p>` +
          input('평가일 *', 'date', 'date', 'required', true) +
          `<div class="span-2 staff-score-inputs">${Object.entries(scores)
            .map(
              ([key, label]) =>
                `<label class="field">${label} *<select required name="${key}">${option('', '선택', row[key] ?? '')}${ratingValues.map((score) => option(score, score + '점', row[key])).join('')}</select></label>`,
            )
            .join('')}</div>` +
          area('종합 의견 및 개선 방향')
        );
      }
      case 'complaints': {
        const student = data.students.find((s) => s.id === row.studentId);
        const teacher = data.teachers.find((t) => t.id === row.teacherId);
        const who = student
          ? `<p class="staff-identity">${esc(student.name)} · ${esc(student.parentName || '학부모')}</p>`
          : select(
              '학생 *',
              'studentId',
              option('', '학생 선택', '') +
                data.students
                  .filter((s) => s.teacherId === row.teacherId)
                  .sort(named)
                  .map((s) =>
                    option(
                      s.id,
                      s.name + (s.grade ? ' · ' + s.grade : '') + (s.parentName ? ' · ' + s.parentName : ''),
                      '',
                    ),
                  )
                  .join(''),
            );
        return (
          who +
          (teacher
            ? `<p class="staff-identity">${esc(teacher.name)} 강사</p>`
            : select('관련 강사 *', 'teacherId', teacherOptions(data, '', false))) +
          input('접수일 *', 'date', 'date', 'required') +
          status() +
          area('컴플레인 내용 *', 'body', true) +
          area('조치 내용', 'reply')
        );
      }
      case 'events':
        return (
          title +
          dateInput +
          `<div class="staff-times span-2">${input('시작', 'start', 'time', '')}${input('종료', 'end', 'time', '')}</div>` +
          area('메모')
        );
      case 'todos':
        return (
          title +
          dateInput +
          `<label class="field checkbox-group staff-check"><input type="checkbox" name="done" ${row.done ? 'checked' : ''}>완료</label>`
        );
      case 'memos':
        return dateInput + area('메모 내용 *', 'body', true);
      case 'students':
        return (
          name +
          input('학년', 'grade', 'text', 'maxlength="40"') +
          input('학부모 성함', 'parentName', 'text', 'maxlength="60"') +
          input('학부모 연락처', 'parentPhone', 'tel', 'maxlength="30"') +
          teacher() +
          status() +
          input('수강 강의', 'courses', 'text', 'maxlength="300" placeholder="여러 강의는 쉼표로 구분"', true) +
          area('학생 메모')
        );
      case 'teachers':
        return (
          name +
          status() +
          input('연락처', 'phone', 'tel', 'maxlength="30"') +
          input('이메일', 'email', 'email', 'maxlength="200"') +
          input('담당 과목', 'subjects', 'text', 'maxlength="200"', true) +
          area('강사 메모')
        );
      case 'tasks':
        return title + teacher() + status() + input('마감일', 'date', 'date', '', true) + area('업무 내용');
    }
  }
  function readForm(kind, f) {
    const v = Object.fromEntries([...f.entries()].map(([k, val]) => [k, String(val).trim()]));
    if (kind === 'memos' && !v.body) invalid('메모 내용을 입력해 주세요.');
    if (['events', 'todos', 'tasks'].includes(kind) && !v.title) invalid('제목을 입력해 주세요.');
    if (['teachers', 'students'].includes(kind) && !v.name) invalid('이름을 입력해 주세요.');
    if (
      (calendarKinds.includes(kind) || ['complaints', 'evaluations'].includes(kind) || v.date) &&
      !validDate(v.date)
    )
      invalid('날짜를 확인해 주세요.');
    if (kind === 'complaints' && !v.body) invalid('컴플레인 내용을 입력해 주세요.');
    if (kind === 'evaluations')
      for (const key of Object.keys(scores)) {
        v[key] = Number(v[key]);
        if (!ratingValues.includes(v[key])) invalid('세 항목을 모두 1~5점으로 평가해 주세요.');
      }
    if (kind === 'events' && v.end && (!v.start || v.end <= v.start))
      invalid('시작 시간과 종료 시간을 확인해 주세요.');
    if (kind === 'todos') v.done = f.has('done');
    if (statuses[kind] && !statuses[kind].includes(v.status)) invalid('상태를 확인해 주세요.');
    return v;
  }

  // Compare the snapshot displayed when the editor opened with the most recent shared record.
  function change(kind, id) {
    if (!Object.hasOwn(labels, kind)) stale();
    const token = epoch;
    const opened = id ? get()[kind].find((x) => x.id === id) : null;
    if (id && !opened) stale();
    const expected = JSON.stringify(opened);
    return async (patch, after) => {
      if (token !== epoch) stale();
      if (busy) invalid('저장 중입니다. 잠시 후 다시 시도해 주세요.');
      const current = get(),
        list = current[kind],
        original = id ? list.find((x) => x.id === id) : null;
      if (JSON.stringify(original) !== expected) stale();
      let updated;
      if (patch === null) {
        if (!id) stale();
        guardRemoval(current, kind, id);
        updated = list.filter((x) => x.id !== id);
      } else {
        const item = { ...original, ...patch, id: id || uid() };
        if (kind === 'complaints' && !current.students.some((s) => s.id === item.studentId))
          invalid('학생을 다시 선택해 주세요.');
        if (['evaluations', 'complaints'].includes(kind) && !item.teacherId)
          invalid('관련 강사를 선택해 주세요.');
        if (
          item.teacherId &&
          !current.teachers.some(
            (t) =>
              t.id === item.teacherId &&
              (['complaints', 'evaluations'].includes(kind) ||
                t.status !== '퇴직' ||
                original?.teacherId === item.teacherId),
          )
        )
          invalid('담당 강사를 다시 선택해 주세요.');
        updated = id ? list.map((r) => (r.id === id ? item : r)) : [...list, item];
      }
      busy = true;
      try {
        await save({ ...current, [kind]: updated });
        if (epoch === token && after) after();
      } finally {
        if (epoch === token) busy = false;
      }
    };
  }
  function edit(kind, id, initial = {}) {
    const data = get(),
      update = change(kind, id);
    const row = id ? data[kind].find((r) => r.id === id) : calendarKinds.includes(kind) ? { date } : initial;
    openDialog(labels[kind] + (id ? ' 편집' : ' 등록'), formFields(kind, row, data), async (f) => {
      const values = readForm(kind, f);
      if (kind === 'evaluations' || kind === 'complaints') {
        values.teacherId = row.teacherId || values.teacherId;
        if (kind === 'complaints') {
          values.studentId = row.studentId || values.studentId;
          const student = get().students.find((s) => s.id === values.studentId);
          if (!student) invalid('학생을 선택해 주세요.');
          if (!id && student.teacherId !== data.students.find((s) => s.id === values.studentId)?.teacherId)
            stale();
          if (!id && student.teacherId && student.teacherId !== values.teacherId)
            invalid('학생의 담당 강사를 확인해 주세요.');
        }
      }
      await update(values, () => {
        if (calendarKinds.includes(kind)) date = values.date;
        else if (!id && filters[kind]) filters[kind] = { q: '', teacher: '', status: '' };
        render();
      });
    });
  }
  function contactTeacher(id) {
    const token = epoch;
    const recipient = () => get().teachers.find((t) => t.id === id && t.status !== '퇴직');
    const teacher = recipient();
    if (!teacher) stale();
    const { name, email } = teacher;
    const address = String(email || '').trim().toLowerCase();
    if (address.length > 200 || !/^[^\s@/]+@[^\s@/]+\.[^\s@/.]+$/.test(address))
      invalid('이 강사에게 연결된 수신 계정이 없습니다. 강사 정보에서 ‘편집’을 눌러 계정을 등록해 주세요.');
    let sending = false;
    openDialog(
      '강사 연락',
      `<div class="span-2 staff-identity staff-recipient"><span>받는 사람</span><strong>${esc(name)} 강사</strong></div>` +
        '<label class="field span-2">연락 내용<textarea name="body" rows="5" maxlength="1200" required autofocus placeholder="강사에게 전달할 내용을 입력해 주세요."></textarea></label>',
      async (f) => {
        if (sending) invalid('이미 전송 중입니다.');
        if (token !== epoch) stale();
        const current = recipient();
        if (!current || current.email !== email || current.name !== name) stale();
        const body = String(f.get('body') || '').trim();
        if (!body) invalid('연락 내용을 입력해 주세요.');
        if (body.length > 1200) invalid('연락 내용은 1,200자까지 입력할 수 있습니다.');
        sending = true;
        try {
          await sendTeacherContact(id, body, email);
        } catch (error) {
          sending = false;
          throw error;
        }
        if (token !== epoch) return { stayOpen: true };
        toast(`${name} 강사에게 알림을 보냈습니다.`);
        return { quiet: true };
      },
      '보내기',
    );
  }
  function remove(kind, id) {
    const data = get(),
      update = change(kind, id);
    guardRemoval(data, kind, id);
    const row = data[kind].find((r) => r.id === id);
    confirmDelete(
      `${labels[kind]} ‘${(row.name || row.title || row.body || row.date).slice(0, 45)}’ 항목을`,
      () => update(null),
    );
  }
  function page(route) {
    activeRoute = route;
    if (!canAct()) return '';
    const data = get();
    if (
      filters.students.teacher &&
      filters.students.teacher !== '@none' &&
      !data.teachers.some((t) => t.id === filters.students.teacher)
    )
      filters.students.teacher = '';
    if (
      filters.tasks.teacher &&
      filters.tasks.teacher !== '@none' &&
      !data.teachers.some((t) => t.id === filters.tasks.teacher)
    )
      filters.tasks.teacher = '';
    return `<section class="staff-page staff-route-${route}">${route === 'schedule' ? calendar(data) : directory(route === 'students' ? 'students' : tab, data)}</section>`;
  }
  function filter(target) {
    const key = target.dataset.staffFilter,
      kind = target.closest('[data-staff-kind]')?.dataset.staffKind;
    if (!filters[kind] || !Object.hasOwn(filters[kind], key)) return;
    filters[kind][key] = target.value;
    const panel = target.closest('.staff-page')?.querySelector('[data-staff-results]');
    if (panel) panel.innerHTML = results(kind, get());
  }
  const dom = globalThis.document;
  dom?.addEventListener('click', (event) => {
    if (!canAct()) return;
    const btn = event.target.closest('[data-staff-action]');
    if (!btn) return;
    const { staffAction: action, staffKind: kind, staffId: id, staffDate: day } = btn.dataset;
    try {
      if (action === 'contact' && kind === 'teachers' && activeRoute === 'work' && tab === 'teachers')
        return contactTeacher(id);
      if (action === 'history' || action === 'add-history') {
        const section = btn.dataset.staffSection;
        if (
          !['students', 'teachers'].includes(kind) ||
          !['evaluations', 'complaints'].includes(section) ||
          (kind === 'students' && section === 'evaluations')
        )
          return;
        if (action === 'history') {
          expanded = expandedFor(kind, id, section) ? null : { kind, id, section };
          render();
          return;
        }
        const data = get(),
          owner = data[kind].find((x) => x.id === id);
        if (!owner) stale();
        if (kind === 'students' && !owner.teacherId && !data.teachers.some((t) => t.status !== '퇴직'))
          invalid('업무의 강사 관리에서 강사를 먼저 등록해 주세요.');
        return edit(section, '', {
          date: dateKey(),
          teacherId: kind === 'teachers' ? id : owner.teacherId,
          ...(kind === 'students' ? { studentId: id } : {}),
        });
      }
      if (action === 'edit') return edit(kind, id);
      if (action === 'delete') return remove(kind, id);
      if (action === 'tab' && ['tasks', 'teachers'].includes(kind)) tab = kind;
      else if (action === 'day' && validDate(day)) date = day;
      else if (action === 'today') date = dateKey();
      else if (action === 'prev' || action === 'next') {
        const d = new Date(date + 'T12:00:00');
        date = dateKey(new Date(d.getFullYear(), d.getMonth() + (action === 'next' ? 1 : -1), 1));
      } else return;
      render();
    } catch (error) {
      toast(error.message, true);
    }
  });
  dom?.addEventListener('input', (e) => {
    if (canAct() && e.target.dataset.staffFilter === 'q' && !e.isComposing) filter(e.target);
  });
  dom?.addEventListener('change', async (e) => {
    const t = e.target;
    if (!canAct()) return;
    if (t.dataset.staffFilter) return filter(t);
    const { staffId: id, staffKind: kind } = t.dataset;
    if (!id) return;
    const toggle = t.hasAttribute('data-staff-tick') && kind === 'todos';
    const updateStatus =
      t.hasAttribute('data-staff-status') && kind === 'tasks' && statuses.tasks.includes(t.value);
    if (!toggle && !updateStatus) return;
    const token = epoch;
    t.disabled = true;
    try {
      await change(kind, id)(toggle ? { done: t.checked } : { status: t.value });
    } catch (error) {
      if (epoch === token) {
        toast(error.message, true);
        render();
      }
    } finally {
      t.disabled = false;
    }
  });
  return { page, reset };
}
