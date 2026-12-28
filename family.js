import { lessonGroups } from './lesson-groups.js';
import { lessonScores, sharedReportRecord } from './lesson-view.js';
import { reportView } from './report.js';
import { attendanceLabels, validDate } from './academy-domain.js';
export function familyViews({ esc, icon, btn, empty, prettyDate, reportPanel = reportView }) {
  const logo = () =>
    '<img class="family-logo" src="/munsayu.avif" alt="문해와 사유" width="800" height="172" fetchpriority="high">';
  const action = (label, name, style = 'secondary', attrs = '') =>
    btn(label, name, `family-button family-button-${style}`, `type="button" ${attrs}`);
  const idAttr = (id) => `data-id="${esc(id)}"`;
  const items = (value) => (Array.isArray(value) ? value : []);
  const fullDate = (value) =>
    /^\d{4}-\d{2}-\d{2}$/.test(String(value || '')) ? String(value).replaceAll('-', '.') : '—';
  const date = (value) => `<time datetime="${esc(value || '')}">${esc(fullDate(value))}</time>`;
  const size = (value) => {
    const bytes = Number(value);
    if (!Number.isFinite(bytes) || bytes < 0) return '';
    return bytes < 1024 * 1024
      ? `${Math.max(1, Math.ceil(bytes / 1024))} KB`
      : `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  };
  const blank = (text) => `<div class="family-empty">${esc(text)}</div>`;
  const message = (loading, error) =>
    error
      ? `<p class="family-message family-message-error" role="alert">${esc(error)}</p>`
      : loading
        ? '<p class="family-message" role="status">불러오는 중입니다.</p>'
        : '';
  const score = (value) => {
    if (typeof value === 'string' && /^\d{1,3}(?:\.\d{1,2})?\s*\/\s*\d{1,3}$/.test(value)) return value;
    if (typeof value === 'number') return Number.isFinite(value) ? value : null;
    if (typeof value !== 'string' || !/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(value.trim())) return null;
    const number = Number(value.trim());
    return Number.isFinite(number) ? number : null;
  };
  const labels = {
    attendance: attendanceLabels,
    homework: { unmarked: '미확인', done: '완료', missing: '미완료' },
    exam: { unmarked: '미확인', done: '완료', missing: '미완료' },
  };
  const hasStatus = (key, value) => typeof value === 'string' && Object.hasOwn(labels[key], value);
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  const statusClass = (value) =>
    ['present', 'done'].includes(value)
      ? 'family-status-good'
      : ['absent', 'missing'].includes(value)
        ? 'family-status-missing'
        : value === 'late'
          ? 'family-status-late'
          : '';

  function login({ role = '', loading = false, error = '', parentSaved = false, useCode = false, installAction = '' } = {}) {
    const disabled = loading ? ' disabled aria-disabled="true"' : '';
    const parent = role === 'parent';
    const teacher = role === 'teacher';
    const staff = role === 'staff';
    const roleButton = (name, label, caption, symbol, selected) =>
      `<button type="button" class="family-role${selected ? ' family-role-selected' : ''}" data-action="role-${name}" aria-pressed="${selected}"${disabled}><span class="family-role-icon" aria-hidden="true">${icon(symbol)}</span><strong>${label}</strong><small>${caption}</small></button>`;
    const teacherForm = `<div class="family-teacher-login"><p class="family-form-intro">강사로 등록한 Google 계정을 사용하세요.</p>${action('<span class="family-google" aria-hidden="true">G</span>Google 이메일 로그인', 'login', 'google', disabled)}</div>`;
    const staffForm = `<form id="staff-login" class="family-parent-form" aria-label="실무자 로그인" aria-busy="${loading}"><label class="family-field"><span>실무자 입력어</span><input class="office-entry" name="entry" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="128" placeholder="공용 입력어" required${disabled}></label><button type="submit" class="family-button family-button-primary"${disabled}>${loading ? '확인 중…' : '로그인'}</button></form>`;
    const first = !parentSaved || useCode;
    const codeFields = `<label class="family-field"><span>개별 연결 코드</span><input name="code" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="처음 연결할 때 한 번만 입력하세요" maxlength="128" required${disabled}></label>
      <label class="family-remember"><input name="remember" type="checkbox" checked${disabled}>다음부터 이 기기에서 휴대폰 번호로 로그인</label>`;
    const options = parentSaved ? `<div class="family-device-actions">${action(first ? '번호로 로그인' : '새 코드 입력','parent-switch','quiet',disabled)}
      ${action('기기 등록 해제','parent-clear','quiet',disabled)}</div>` : '';
    const parentForm = `<form id="parent-login" class="family-parent-form" aria-label="학부모 로그인" aria-busy="${loading}">
      <label class="family-field"><span>휴대폰 번호</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="010-0000-0000" maxlength="30" required${disabled}></label>
      ${first ? codeFields : ''}
      <button type="submit" class="family-button family-button-primary"${disabled}>${loading ? '확인 중…' : '로그인'}</button>${options}
    </form>`;
    return `<section class="family-login" aria-label="문해와 사유 로그인">
      <div class="family-login-shell">
        <div class="family-login-brand">${logo()}</div>
        <div class="family-login-heading">
          <h1 class="login-heading">로그인하기</h1>
          ${installAction ? `<div class="family-install">${installAction}</div>` : ''}
        </div>
        <div class="family-role-list" role="group" aria-label="로그인 유형">
          ${roleButton('parent', '학부모', '자녀 기록', 'users', parent)}
          ${roleButton('teacher', '강사', '수업 관리', 'book', teacher)}
          ${roleButton('staff', '실무자', '학원 운영', 'case', staff)}
        </div>
        ${parent ? parentForm : staff ? staffForm : teacher ? teacherForm : ''}
        ${message(loading && !parent, error)}
      </div>
    </section>`;
  }

  function portal({
    profile,
    tab = 'records',
    loading = false,
    error = '',
    installAction = '',
    bell = '',
    tools = '',
    preview = false,
  } = {}) {
    const top = `<header class="family-header"><div class="family-header-brand">${logo()}</div><div class="family-header-actions">${bell}${installAction && !preview ? `<div class="family-install">${installAction}</div>` : ''}${preview ? '<button type="button" data-inbox="switch" class="btn small secondary">강사 화면</button>' : action('로그아웃', 'logout', 'quiet')}</div></header>`;
    if (!profile)
      return `<div class="family-portal">${top}${message(loading, error)}${!loading && !error ? blank('연결된 학생 정보를 확인할 수 없습니다.') : ''}</div>`;

    const courses = items(profile.courses);
    const records = [...items(profile.records)].sort((a, b) =>
      String(b.date || '').localeCompare(String(a.date || '')),
    );
    const title = (id) => courses.find((c) => c.id === id)?.title || '';
    const tabs = {
      records: '학습 기록',
      attendance: '출석 확인',
      feedback: '피드백 · 첨삭',
      report: '리포트',
      loans: '도서',
    };
    const activeTab = tab === 'attachments' ? 'feedback' : Object.hasOwn(tabs, tab) ? tab : 'records';
    const timetable = (c) => {
      const weekdays = items(c.days)
        .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
        .map((n) => days[n]);
      return weekdays.length && c.start && c.end ? `${weekdays.join('·')} ${c.start}–${c.end}` : '시간표 미정';
    };
    const child = `<section class="family-child" aria-label="자녀 정보"><div class="family-child-heading"><h1>${esc(profile.studentName || '학생')}</h1>${profile.grade ? `<span class="family-grade">${esc(profile.grade)}</span>` : ''}</div>${courses.length ? `<div class="family-courses" aria-label="수강 강좌">${courses.map((c) => `<div class="family-course"><strong>${esc(c.title)}</strong><span>${esc(timetable(c))}</span></div>`).join('')}</div>` : ''}</section>`;
    const navigation = `<div class="family-tabs" role="tablist" aria-label="자녀 학습 정보">${Object.entries(
      tabs,
    )
      .map(
        ([key, label]) =>
          `<button type="button" class="family-tab${activeTab === key ? ' family-tab-active' : ''}" data-action="family-tab" data-id="${key}" role="tab" aria-selected="${activeTab === key}" aria-controls="family-content">${label}</button>`,
      )
      .join('')}</div>`;

    let content;
    if (activeTab === 'attendance') {
      content = attendancePanel(profile);
    } else if (activeTab === 'report') {
      content = reportPanel({
        attachments:items(profile.attachments),
        lessons:records.map(({courseId,date,attendance,homework,exam})=>({courseId,date,attendance,homework,exam})),
        student:{id:profile.studentId, name:profile.studentName},
        records: records.map((r) => sharedReportRecord(r)).filter(Boolean),
        courses: courses.map(({ id, title, monthlyReports }) => ({ id, title, monthlyReports })),
      });
    } else if (activeTab === 'feedback') {
      const lessons = lessonGroups(records, items(profile.attachments))
        .map(({ date, files, feedback }) => ({
          date,
          files,
          feedback: feedback.filter((r) => r.feedbackSent !== false && typeof r.feedback === 'string' && r.feedback.trim()),
        }))
        .filter(({ feedback, files }) => feedback.length || files.length);
      const lessonRows = lessons.map(({ date: day, feedback, files }, index) => {
        const weekday = days[new Date(day + 'T00:00:00Z').getUTCDay()];
        const counts = [
          feedback.length && `피드백 ${feedback.length}건`,
          files.length && `첨삭 ${files.length}개`,
        ].filter(Boolean).join(' · ');
        const messages = feedback.map((r) => {
          const course = title(r.courseId);
          return `<article class="family-feedback">${course ? `<h3>${esc(course)}</h3>` : ''}
            <p class="family-feedback-body">${esc(r.feedback)}</p></article>`;
        }).join('');
        return `<details class="family-lesson"${index === 0 ? ' open' : ''}>
          <summary><strong>${weekday ? `${date(day)} (${weekday})` : '수업일 미정'}</strong>
            <span>${counts}</span>${icon('next')}</summary>
          ${files.length ? fileList(files) : ''}${messages}
        </details>`;
      }).join('');
      content = `<section class="family-panel family-lessons" aria-label="수업일별 피드백과 첨삭">
        ${lessonRows || blank('아직 전달된 피드백이나 첨삭 파일이 없습니다.')}</section>`;
    } else if (activeTab === 'loans') {
      const list = [...items(profile.loans)].sort(
        (a, b) =>
          Number(Boolean(a.returnedAt)) - Number(Boolean(b.returnedAt)) ||
          String(b.borrowedAt || '').localeCompare(String(a.borrowedAt || '')),
      );
      content = panel(
        '도서 대여',
        list.length,
        list.length
          ? `<div class="family-loans">${list.map((loan) => `<article class="family-loan"><div class="family-loan-heading"><strong>${esc(loan.title)}</strong><span class="family-badge${loan.returnedAt ? ' family-badge-returned' : ''}">${loan.returnedAt ? '반납 완료' : '대여 중'}</span></div>${!loan.returnedAt && loan.id && tools ? `<button type="button" class="btn small secondary" data-inbox="return" data-id="${esc(loan.id)}">반납 신청</button>` : ''}<div class="family-loan-dates"><span>대여 ${date(loan.borrowedAt)}</span>${loan.returnedAt ? `<span>반납 ${date(loan.returnedAt)}</span>` : loan.dueAt ? `<span>반납 예정 ${date(loan.dueAt)}</span>` : ''}</div></article>`).join('')}</div>`
          : blank('도서 대여 기록이 없습니다.'),
      );
    } else {
      content = panel(
        '학습 기록',
        records.length,
        records.length
          ? `<div class="family-records">${records
              .map((r) => {
                const result = score(r.score);
                return `<article class="family-record"><div class="family-item-heading">${date(r.date)}<span>${esc(title(r.courseId))}</span></div><dl class="family-checks${result !== null ? ' family-checks-score' : ''}">${[
                  ['attendance', '출석'],
                  ['homework', '과제'],
                  ['exam', '시험'],
                ]
                  .map(([key, label]) => {
                    const status = hasStatus(key, r[key]) ? r[key] : 'unmarked';
                    return `<div><dt>${label}</dt><dd class="${statusClass(status)}">${esc(labels[key][status] ?? '—')}</dd></div>`;
                  })
                  .join(
                    '',
                  )}${result !== null ? `<div><dt>점수</dt><dd>${esc(result)}</dd></div>` : ''}</dl>${lessonScores(r.assessment)}</article>`;
              })
              .join('')}</div>`
          : blank('학습 기록이 없습니다.'),
      );
    }
    return `<div class="family-portal">${top}<div class="family-summary">${child}${tools}</div>${navigation}${message(loading, error)}<div id="family-content" class="family-content" role="tabpanel" aria-label="${tabs[activeTab]}">${content}</div></div>`;
  }

  // Store filter choices only. Each render uses the current guardian projection.
  let attendanceChoice = {};
  const familyKey = (profile) => JSON.stringify([profile.ownerId, profile.studentId]);
  const monthName = (key) => `${key.slice(0, 4)}년 ${Number(key.slice(5))}월`;
  function attendanceData(profile) {
    const key = familyKey(profile);
    if (key !== attendanceChoice.key) attendanceChoice = { key };
    const courses = items(profile.courses);
    const rows = items(profile.records).filter((r) =>
      validDate(r?.date) && (!r.studentId || r.studentId === profile.studentId) && hasStatus('attendance', r.attendance));
    const months = [...new Set(rows.map((r) => r.date.slice(0, 7)))].sort().reverse();
    const now = new Date();
    const current = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const fallback = months[0] || current;
    if (!months.includes(current)) months.push(current);
    const month = months.includes(attendanceChoice.month) ? attendanceChoice.month : fallback;
    const course = courses.find((c) => c.id === attendanceChoice.course)?.id || '';
    const lessons = rows.filter((r) => r.date.startsWith(month) && (!course || r.courseId === course))
      .map((r) => ({
        date: r.date,
        title: courses.find((c) => c.id === r.courseId)?.title || '강좌 미지정',
        status: r.attendance,
      }))
      .sort((a, b) => b.date.localeCompare(a.date));
    return { months: months.sort().reverse(), courses, month, course, lessons };
  }

  function attendancePanel(profile) {
    const data = attendanceData(profile);
    const option = (id, label, selected) =>
      `<option value="${esc(id)}"${id === selected ? ' selected' : ''}>${esc(label)}</option>`;
    return `<section class="family-attendance" aria-label="월별 출석 확인">
      <div class="fa-controls">
        <select aria-label="출석 확인 월" data-family-attendance="month">
          ${data.months.map((m) => option(m, monthName(m), data.month)).join('')}
        </select>
        <select aria-label="출석 확인 강좌" data-family-attendance="course">
          <option value="">전체 강좌</option>
          ${data.courses.map((c) => option(c.id, c.title, data.course)).join('')}
        </select>
      </div>
      <div class="fa-results" aria-live="polite">${attendanceResults(data)}</div>
    </section>`;
  }

  function filterAttendance(field, profile) {
    const fieldName = field.dataset.familyAttendance;
    const panel = field.closest('.family-attendance')?.querySelector('.fa-results');
    if (!panel || !profile || familyKey(profile) !== attendanceChoice.key || !['month', 'course'].includes(fieldName)) return;
    attendanceChoice[fieldName] = field.value;
    panel.innerHTML = attendanceResults(attendanceData(profile));
  }

  function attendanceResults({ month, lessons }) {
    const statuses = Object.keys(attendanceLabels);
    const byDay = new Map();
    const counts = Object.fromEntries(statuses.map((s) => [s, 0]));
    for (const { date, status } of lessons) {
      counts[status]++;
      if (!byDay.has(date)) byDay.set(date, []);
      byDay.get(date).push(status);
    }
    const stats = statuses.map((status) =>
      `<div data-status="${status}"><dt>${labels.attendance[status]}</dt><dd>${counts[status]}<small>회</small></dd></div>`,
    ).join('');
    const first = new Date(month + '-01T00:00:00Z');
    const offset = first.getUTCDay();
    const last = new Date(first).setUTCMonth(first.getUTCMonth() + 1, 0);
    const length = new Date(last).getUTCDate();
    const weeks = Array.from({ length: Math.ceil((offset + length) / 7) }, (_, week) =>
      '<tr>' + days.map((_, index) => {
        const day = week * 7 + index + 1 - offset;
        if (day < 1 || day > length) return '<td></td>';
        const key = month + '-' + String(day).padStart(2, '0');
        const marks = byDay.get(key) || [];
        const status = marks.length > 1 ? 'multiple' : marks[0];
        const tag = marks.length > 1 ? `${marks.length}건` : labels.attendance[status];
        return `<td><time datetime="${key}"${status ? ` data-status="${status}"` : ''}>${day}${tag ? `<small>${tag}</small>` : ''}</time></td>`;
      }).join('') + '</tr>',
    ).join('');
    const list = lessons.map(({date, title, status}) => {
      const day = new Date(date + 'T00:00:00Z');
      return `<li><time datetime="${date}">${day.getUTCDate()}일 (${days[day.getUTCDay()]})</time>
        <span>${esc(title)}</span><strong data-status="${status}">${labels.attendance[status]}</strong></li>`;
    }).join('');
    return `<section class="fa-overview family-panel">
        <h2>출석 현황 <span>총 ${lessons.length}회</span></h2>
        <dl>${stats}</dl>
      </section>
      <section class="fa-calendar family-panel">
        <h2>${monthName(month)} 출석 달력</h2>
        <table aria-label="${monthName(month)} 출석 달력">
          <thead><tr>${days.map((d) => `<th scope="col">${d}</th>`).join('')}</tr></thead>
          <tbody>${weeks}</tbody>
        </table>
      </section>
      <section class="fa-details family-panel">
        <h2>수업별 출석 기록</h2>
        ${list ? `<ul>${list}</ul>` : blank('선택한 달에 출석 기록이 없습니다.')}
      </section>`;
  }

  function panel(title, length, content) {
    return `<section class="family-panel"><div class="family-panel-heading"><h2>${title}</h2><span>${length}건</span></div>${content}</section>`;
  }

  function fileList(list) {
    return `<div class="family-files">${list
      .map((file) => {
        const name = String(file.name || '파일');
        const info = size(file.size);
        return `<article class="family-file"><span class="family-file-icon" aria-hidden="true">${icon('file')}</span><div class="family-file-description"><strong title="${esc(name)}">${esc(name)}</strong>${info ? `<span>${esc(info)}</span>` : ''}</div>${action('내려받기', 'family-download', 'secondary', `${idAttr(file.id)} aria-label="${esc(name)} 내려받기"`)}</article>`;
      })
      .join('')}</div>`;
  }

  function invite(s) {
    if (!s) return '';
    const active = Boolean(s.parentKey);
    const phone = String(s.parentPhone || '').trim();
    return `<section class="family-invite" aria-label="학부모 연결 관리"><div class="family-invite-copy"><h3>학부모 연결</h3><p>${esc(phone || '연락처 미등록')}<span class="family-invite-state">${active ? '코드 발급됨' : '미발급'}</span></p></div><div class="family-invite-actions">${action(active ? '재발급' : '발급', 'parent-issue', 'secondary', idAttr(s.id))}${active ? action('연결 해제', 'parent-revoke', 'quiet', idAttr(s.id)) : ''}</div></section>`;
  }

  return { login, portal, invite, filterAttendance };
}
