import { lessonGroups } from './lesson-groups.js';
import { reportView, quizResult } from './report.js';
import { feedbackItems } from './academy-domain.js';
import { exampleStudent, starterBlock, starterRemoval, unusedExampleCourse } from './academy-demo.js';

export function makeRecords(ctx) {
  const {
    esc,
    icon,
    btn,
    empty,
    data,
    course,
    student,
    courseOptions,
    recordFor,
    recordSelect,
    prettyDate,
    dateKey,
    attendanceLabels,
    taskLabels,
    header,
  } = ctx;

  const attrs = (id) => `data-id="${esc(id)}"`;
  const studentHref = (id) => `#students/${encodeURIComponent(id)}`;
  const courseHref = (id) => `#courses/${encodeURIComponent(id)}`;
  const count = (n, unit = '') => `<span class="count">${n}${unit}</span>`;
  const courseLinks = (s) =>
    `<div class="course-links">${s.courseIds
      .map((id) => `<a class="badge blue" href="${courseHref(id)}">${esc(course(id)?.title || '강좌')}</a>`)
      .join('')}</div>`;
  const factLink = (s, tab, content, extra = '') =>
    `<a class="record-fact ${extra}" href="${studentHref(s.id)}/${tab}">${content}</a>`;
  const dateInput = (value) =>
    `<label class="inline-field"><span class="sr-only">기록일</span><input type="date" id="record-date" value="${esc(value)}" aria-label="학습 기록일"></label>`;
  const fileSize = (bytes) =>
    bytes < 1024 * 1024
      ? `${Math.max(1, Math.ceil(bytes / 1024))} KB`
      : `${(bytes / 1024 / 1024).toFixed(2)} MB`;

  const starterCourseButton = (id) =>
    id === 'sample-class' && unusedExampleCourse(data())
      ? btn('예시 강좌 삭제', 'starter-delete', 'danger small', attrs(id))
      : '';

  function students(state) {
    const { chosenStudent, filterCourse = '', search = '' } = state;
    const selected = chosenStudent && student(chosenStudent);
    if (selected && !state.split) return studentDetail(selected, state);

    const query = search.trim().toLocaleLowerCase('ko-KR');
    const list = data().students.filter(
      (s) =>
        (!filterCourse || s.courseIds.includes(filterCourse)) &&
        (!query ||
          `${s.name} ${s.grade} ${s.parentName} ${s.parentPhone}`.toLocaleLowerCase('ko-KR').includes(query)),
    );
    const controls = `<div class="record-toolbar"><input class="search" id="search" type="search" value="${esc(search)}" placeholder="학생 · 학부모 검색" aria-label="학생 검색"><select id="course-filter" aria-label="강좌 필터">${courseOptions(filterCourse, '전체 강좌')}</select>${btn(icon('plus') + '학생 등록', 'student-new', 'primary', `data-course="${esc(filterCourse)}"`)}</div>`;

    return (
      header('학생 관리', controls + starterCourseButton('sample-class'), count(list.length, '명')) +
      `<section class="panel student-roster">${
        list.length
          ? `<div class="table-scroll"><table class="data-table student-table"><thead><tr><th scope="col">학생</th><th scope="col">수강 강좌</th><th scope="col">피드백</th><th scope="col">도서</th><th scope="col">첨삭</th><th scope="col">최근 수업</th></tr></thead><tbody>${list
              .map((s) => {
                const recent = data().records
                  .filter(r=>r.studentId===s.id && s.courseIds.includes(r.courseId) && (!filterCourse || r.courseId===filterCourse) && r.date <= dateKey())
                  .sort((a,b)=>b.date.localeCompare(a.date))[0];
                const latestCourse = recent?.courseId || filterCourse || s.courseIds[0];
                const latest = `<div class="recent-lesson"><time>${esc(recent?.date || '기록 없음')}</time>${ctx.weekButton?.(s,latestCourse,recent?.date || dateKey()) || ''}</div>`;
                const feedbacks = feedbackItems(data().records.filter((r) => r.studentId === s.id)).sort(
                  (a, b) => b.date.localeCompare(a.date),
                );
                const pending = feedbacks.filter((r) => !r.feedbackSent).length;
                const loans = data().loans.filter((l) => l.studentId === s.id && !l.returnedAt).length;
                const files = data().attachments.filter((a) => a.studentId === s.id).length;
                const feedbackFact = pending
                  ? `<span class="badge amber">전달 전 ${pending}</span>`
                  : feedbacks.length
                    ? `<span>${esc(feedbacks[0].date)}</span>`
                    : '<span class="muted-text">—</span>';
                return `<tr data-roster-id="${esc(s.id)}" data-latest="${esc(recent?.date || dateKey())}" data-latest-cid="${esc(latestCourse)}" class="${s.id===chosenStudent ? 'selected-row' : ''}"><td><a class="student-cell" href="${studentHref(s.id)}"><span class="avatar">${esc(s.name[0] || '')}</span><span><strong>${esc(s.name)}</strong><small class="student-grade">${esc(s.grade || '학년 미입력')}</small></span></a></td><td>${courseLinks(s)}</td><td>${factLink(s, 'feedback', feedbackFact, pending ? 'pending' : '')}</td><td>${factLink(s, 'loans', loans ? `대여 중 <strong>${loans}</strong>` : '<span class="muted-text">—</span>')}</td><td>${factLink(s, 'attachments', files ? `<strong>${files}</strong>개` : '<span class="muted-text">—</span>')}</td><td>${latest}</td></tr>`;
              })
              .join('')}</tbody></table></div>`
          : empty(query || filterCourse ? '검색 결과가 없습니다.' : '등록된 학생이 없습니다.')
      }</section>` +
      (state.split ? `<div id="student-pane">${selected && list.includes(selected) ? studentDetail(selected, state) : ''}</div>` : '')
    );
  }

  function studentDetail(s, { invite, chosenCourse, studentTab = 'learning', recordDate = dateKey() }) {
    const cid = s.courseIds.includes(chosenCourse) ? chosenCourse : s.courseIds[0] || '';
    const records = data()
      .records.filter((r) => r.studentId === s.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    const parent = [s.parentName, s.parentPhone].filter(Boolean).map(esc).join(' · ');
    if (studentTab === 'attachments') studentTab = 'feedback';
    const tabs = { learning: '학습', report: '리포트', feedback: '피드백 · 첨삭', loans: '도서' };
    const titleMeta = s.grade ? `<span class="student-grade">${esc(s.grade)}</span>` : '';
    const example = exampleStudent(s);
    const blocked = example && starterBlock(data(), s);
    const top =
      header(
        s.name,
        btn('학생 편집', 'student-edit', 'secondary small', attrs(s.id)) +
          (example
            ? btn('예시 학생 삭제', 'starter-delete', 'danger small',
                attrs(s.id) + (blocked ? ' disabled aria-describedby="starter-block"' : ''))
            : '') +
          btn('닫기', 'pane-close', 'ghost small'),
        titleMeta,
      ) +
      (blocked ? `<p class="item-meta" id="starter-block">${esc(blocked)}</p>` : '') +
      `<div class="student-subline">${courseLinks(s)}${ctx.weekButton && !ctx.split ? ctx.weekButton(s,cid,recordDate) : ''}${parent ? `<span class="item-meta">${s.parentName ? '학부모' : '연락처'} ${parent}</span>` : ''}</div>` +
      (s.notes
        ? `<details class="student-notes"><summary>학생 메모</summary><p>${esc(s.notes)}</p></details>`
        : '') +
      (invite ? `<details class="student-link"><summary>학부모 연결 · ${s.parentKey?'발급됨':'미발급'}</summary>${invite(s)}</details>` : '') +
      `<div class="detail-tabs tabs" role="tablist" aria-label="학생 기록">${Object.entries(tabs)
        .map(([key, label]) =>
          btn(
            label,
            'student-tab',
            studentTab === key ? 'active' : '',
            `data-id="${key}" role="tab" aria-selected="${studentTab === key}"`,
          ),
        )
        .join('')}</div>`;

    return top + `<div id="student-tab-panel" role="tabpanel">${studentPanel(s, cid, studentTab, recordDate, records)}</div>`;
  }
  function studentPanel(s, cid, studentTab, recordDate, rows) {
    const records = rows || data().records.filter((r)=>r.studentId === s.id).sort((a,b)=>b.date.localeCompare(a.date));
    if (studentTab === 'feedback' || studentTab === 'attachments') return lessonView(s, cid, records, recordDate);
    if (studentTab === 'loans') return loanView(s);
    if (studentTab === 'report') return (ctx.reportPanel || reportView)({
      attachments:data().attachments.filter(a => a.studentId === s.id),
      student:s, records, courses:s.courseIds.map(course).filter(Boolean), teacher:true, courseId:cid, date:recordDate,
    });
    return learningView(s, cid, recordDate, records);
  }

  function learningView(s, cid, recordDate, records) {
    const r = recordFor(s.id, cid, recordDate) || {};
    const evaluation = r.assessment;
    const assessmentRow = cid ? `<div class="rp-learn">
      <strong>어휘 · 작문</strong>
      <span>${evaluation ? [
        evaluation.vocabulary ? '어휘 '+quizResult(evaluation.vocabulary) : '',
        evaluation.writing ? '작문 평균 '+(evaluation.writing.reduce((t,n)=>t+n,0)/5).toFixed(1)+'/5' : '',
        evaluation.shared?'공개':'비공개',
      ].filter(Boolean).join('　'):'평가 전'}</span>
      ${btn(evaluation?'평가 수정':'평가 입력','assess','secondary small',`data-course="${esc(cid)}" data-date="${esc(recordDate)}"`)}
      ${btn('리포트 보기','student-tab','ghost small','data-id="report"')}</div>` : '';
    const courseFilter = `<label class="inline-field"><span class="sr-only">강좌</span><select id="record-course" aria-label="학습 기록 강좌">${s.courseIds.map((id) => `<option value="${esc(id)}" ${id === cid ? 'selected' : ''}>${esc(course(id)?.title || '강좌')}</option>`).join('')}</select></label>`;
    const selectors = [
      ['출석', 'attendance', r.attendance || 'unmarked', attendanceLabels],
      ['과제', 'homework', r.homework || 'unmarked', taskLabels],
      ['시험', 'exam', r.exam || 'unmarked', taskLabels],
    ]
      .map(
        ([label, key, value, labels]) =>
          key === 'attendance'
            ? `<div class="check-card"><span>${label}</span>${recordSelect(s.id, cid, key, value, labels)}</div>`
            : `<label class="check-card"><span>${label}</span>${recordSelect(s.id, cid, key, value, labels)}</label>`,
      )
      .join('');
    return (
      `<section class="panel"><div class="panel-header"><h2>학습 체크</h2><div class="record-filters">${courseFilter}${dateInput(recordDate)}</div></div><div class="panel-body">${cid ? `<div class="check-grid">${selectors}<label class="check-card"><span>시험 점수 · 메모</span><input type="text" maxlength="100" data-score-student="${esc(s.id)}" data-score-course="${esc(cid)}" value="${esc(r.examScore || '')}" placeholder="예: 85 / 100" aria-label="시험 점수"></label></div>` : empty('학생 편집에서 수강 강좌를 선택해 주세요.')}</div></section>` +
      assessmentRow +
      `<section class="panel record-history"><div class="panel-header"><h2>최근 기록 ${count(Math.min(records.length, 40), '건')}</h2></div>${
        records.length
          ? `<div class="table-scroll"><table class="data-table"><thead><tr><th scope="col">수업일</th><th scope="col">강좌</th><th scope="col">출석</th><th scope="col">과제</th><th scope="col">시험</th><th scope="col">점수</th><th scope="col">수업 기록</th></tr></thead><tbody>${records
              .slice(0, 40)
              .map(
                (row) =>
                  `<tr><td>${esc(row.date)}</td><td>${esc(course(row.courseId)?.title || '—')}</td><td>${esc(attendanceLabels[row.attendance] || '—')}</td><td>${esc(taskLabels[row.homework] || '미확인')}</td><td>${esc(taskLabels[row.exam] || '미확인')}</td><td>${esc(row.examScore || '—')}</td><td>${btn('피드백 · 첨삭', 'lesson-day', 'secondary small', attrs(row.date) + ` data-course="${esc(row.courseId)}"`)}</td></tr>`,
              )
              .join('')}</tbody></table></div>`
          : empty('학습 기록이 없습니다.')
      }</section>`
    );
  }

  function lessonView(s, cid, records, day) {
    const files = data().attachments.filter((file) => file.studentId === s.id);
    const groups = lessonGroups(records, files);
    const dates = [...new Set([day, ...records.map((r) => r.date), ...groups.map((g) => g.date)])].sort().reverse();
    const byDate = new Map(groups.map((group) => [group.date, group]));
    const current = byDate.get(day);
    const index = dates.indexOf(day);
    const label = (date) => date.replaceAll('-', '.') + ' (' + '일월화수목금토'[new Date(date + 'T12:00:00').getDay()] + ')';
    const total = (date) => {
      const group = byDate.get(date);
      return `피드백 ${group?.feedback.length || 0} · 첨삭 ${group?.files.length || 0}`;
    };
    const days = dates.map((date) => `<button type="button" data-action="lesson-day" ${attrs(date)}
        ${date === day ? 'aria-current="date"' : ''}>
        <strong>${esc(label(date))}</strong><small>${total(date)}</small></button>`).join('');
    const step = (date, direction, text) =>
      btn(icon(direction), 'lesson-day', 'secondary small', `aria-label="${text}" ${date ? attrs(date) : 'disabled'}`);
    const options = dates.map((date) =>
      `<option value="${esc(date)}" ${date === day ? 'selected' : ''}>${esc(label(date))} · ${total(date)}</option>`,
    ).join('');
    const controls = `<div class="lesson-picker">
      <div class="lesson-selector-head"><h2>수업일</h2>
        ${btn(icon('calendar') + '날짜 선택', 'lesson-pick', 'secondary small')}</div>
      <div class="lesson-days" role="group" aria-label="수업일 목록">${days}</div>
      <div class="lesson-jump">
        ${step(dates[index+1], 'prev', '이전 수업')}
        <select id="lesson-select" aria-label="수업일 목록">${options}</select>
        ${step(dates[index-1], 'next', '다음 수업')}
      </div></div>`;
    const alert = s.courseIds.includes(cid) ? ctx.weekButton?.(s, cid, day) || '' : '';
    const subject = s.courseIds.length > 1
      ? `<select id="record-course" aria-label="피드백 작성 및 알림 강좌">${s.courseIds.map((id) =>
        `<option value="${esc(id)}" ${id === cid ? 'selected' : ''}>${esc(course(id)?.title || '강좌')}</option>`
      ).join('')}</select>`
      : `<span class="lesson-subject">${esc(course(cid)?.title || '수업 기록')}</span>`;
    return `<section class="lesson-browser panel" aria-label="수업일별 피드백과 첨삭">
      ${controls}
      <div class="lesson-content">
        <div class="lesson-heading"><h2 aria-live="polite"><time datetime="${esc(day)}">${esc(label(day))}</time></h2>${subject}${alert}</div>
        ${attachmentView(s, current?.files || [], day)}
        ${feedbackView(s, current?.feedback || [])}
      </div></section>`;
  }

  function feedbackView(s, list) {
    const items = list.map((r) => `<article class="feedback-item">
      <div class="lesson-message-bar">
        <div class="post-meta"><strong>${esc(course(r.courseId)?.title || '강좌')}</strong>
          <span class="badge ${r.feedbackSent ? 'green' : 'amber'}">${r.feedbackSent ? '전달 완료' : '전달 전'}</span>
        </div>
        <div class="post-actions">
          ${btn('내용 복사', 'feedback-copy', 'secondary small', attrs(r.id))}
          ${btn('수정', 'feedback-edit', 'ghost small', attrs(r.id))}
          ${btn(r.feedbackSent ? '전달 취소' : '전달 완료', 'feedback-sent', 'ghost small', attrs(r.id))}
        </div>
      </div>
      <p class="feedback-content">${esc(r.feedback)}</p></article>`).join('');
    return `<section class="lesson-feedback">
      <div class="lesson-actions"><h2>피드백 ${count(list.length)}</h2>
        <div class="header-actions">
          ${btn('직접 작성', 'feedback-new', 'secondary small', attrs(s.id))}
          ${btn('자동 완성', 'compose-feedback', 'primary small', attrs(s.id) + ' aria-label="피드백 자동 완성"')}
        </div>
      </div>
      ${items || '<p class="lesson-blank">이 수업일에 작성한 피드백이 없습니다.</p>'}
    </section>`;
  }

  function attachmentView(s, list, day) {
    const items = list.map((a) => `<div class="lesson-file">
      <button type="button" class="file-name" data-action="attachment-open" aria-label="${esc(a.name)} 내려받기" ${attrs(a.id)}>
        ${icon('file')}<span>${esc(a.name)}</span><small>${fileSize(a.size)}</small>
      </button>
      <div class="post-actions">
        ${btn('수업일 변경', 'attachment-date', 'ghost small', attrs(a.id))}
        ${btn('삭제', 'attachment-delete', 'ghost small', attrs(a.id))}
      </div>
    </div>`).join('');
    return `<section class="lesson-attachments">
      <div class="lesson-actions"><h2>첨삭 ${count(list.length)}</h2>
        <div class="header-actions">
          <span class="item-meta">PDF · PNG · JPG / 최대 5MB</span>
          ${btn(icon('plus') + '파일 추가', 'attachment-add', 'secondary small')}
          <input type="file" id="attachment-input" data-student="${esc(s.id)}" data-date="${esc(day)}" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" hidden>
        </div>
      </div>
      ${items || '<p class="lesson-blank">이 수업일에 등록한 첨삭이 없습니다.</p>'}
    </section>`;
  }

  function loanView(s) {
    const list = data()
      .loans.filter((l) => l.studentId === s.id)
      .sort(
        (a, b) =>
          Number(Boolean(a.returnedAt)) - Number(Boolean(b.returnedAt)) ||
          b.borrowedAt.localeCompare(a.borrowedAt),
      );
    return `<section class="panel"><div class="panel-header"><h2>도서 대여 ${count(list.filter((l) => !l.returnedAt).length, '권 대여 중')}</h2>${btn('+ 대여 등록', 'loan-new', 'primary', attrs(s.id))}</div>${
      list.length
        ? `<div class="table-scroll"><table class="data-table item-table record-loans"><thead><tr><th scope="col">도서</th><th scope="col">대여일</th><th scope="col">반납 예정</th><th scope="col">상태</th><th scope="col">관리</th></tr></thead><tbody>${list
            .map((l) => {
              const overdue = !l.returnedAt && l.dueAt && l.dueAt < dateKey();
              return `<tr><td><strong>${esc(l.title)}</strong></td><td>${esc(l.borrowedAt)}</td><td>${esc(l.dueAt || '—')}</td><td><span class="badge ${l.returnedAt ? 'green' : overdue ? 'red' : 'blue'}">${l.returnedAt ? '반납 완료' : overdue ? '반납 지연' : '대여 중'}</span>${l.returnedAt ? `<small class="item-meta">${esc(l.returnedAt)}</small>` : ''}</td><td><div class="post-actions">${btn(l.returnedAt ? '반납 취소' : '반납 확인', 'loan-return', 'secondary small', attrs(l.id))}${btn('편집', 'loan-edit', 'ghost small', attrs(l.id))}</div></td></tr>`;
            })
            .join('')}</tbody></table></div>`
        : empty('대여 기록이 없습니다.')
    }</section>`;
  }

  function posts({
    postKind = 'all',
    search = '',
    staff = false,
    sharedPosts = [],
    books = [],
    accountId = '',
    loading = false,
    error = '',
  }) {
    const labels = { notice: '학원 공지', payment: '결제 요청', question: '질문' };
    const filters = {
      all: '전체',
      notice: '학원 공지',
      library: '학원 교재',
      payment: '결제 요청',
      question: '질문',
    };
    const query = search.trim().toLocaleLowerCase('ko-KR');
    const toolbar = `<div class="toolbar post-toolbar"><div class="tabs" role="tablist" aria-label="글 유형">${Object.entries(
      filters,
    )
      .map(([key, title]) =>
        btn(
          title,
          'post-filter',
          postKind === key ? 'active' : '',
          `data-id="${key}" role="tab" aria-selected="${postKind === key}"`,
        ),
      )
      .join(
        '',
      )}</div><input id="search" class="search" type="search" value="${esc(search)}" placeholder="${postKind === 'library' ? '교재 이름 검색' : '제목 · 내용 검색'}" aria-label="${postKind === 'library' ? '교재 검색' : '공지 검색'}"></div>`;
    const status = error
      ? `<div class="callout error" role="alert">${esc(error)}</div>`
      : loading
        ? '<p class="item-meta" role="status">공유 자료를 불러오는 중입니다.</p>'
        : '';

    if (postKind === 'library') {
      const list = books
        .filter(
          (book) =>
            !query ||
            String(book.name || '')
              .replace(/[_\s]/g, '')
              .toLocaleLowerCase('ko-KR')
              .includes(query.replace(/[_\s]/g, '')),
        )
        .sort((a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true }));
      const upload =
        '<label class="btn primary" for="book-input">+ 교재 등록</label><input type="file" id="book-input" accept=".pdf,application/pdf" hidden>';
      return (
        header('공지사항', upload, count(list.length, '개')) +
        toolbar +
        status +
        `<section class="panel library-panel"><div class="panel-header"><h2>학원 교재</h2><span class="item-meta">강사와 실무자만 내려받을 수 있습니다.</span></div>${
          list.length
            ? `<div class="table-scroll"><table class="data-table item-table book-table"><thead><tr><th scope="col">교재</th><th scope="col">등록일</th><th scope="col">크기</th><th scope="col">관리</th></tr></thead><tbody>${list
                .map((book) => {
                  const originalName = String(book.name || '교재.pdf');
                  const title =
                    originalName
                      .replace(/\.pdf$/i, '')
                      .replace(/^코스모플레어_(\d+)_/, '코스모플레어 $1권 · ')
                      .replace(/_+/g, ' · ')
                      .replace(/\s+/g, ' ')
                      .trim() || originalName;
                  const own = Boolean(accountId && book.ownerId === accountId);
                  return `<tr><td><div class="book-title" title="${esc(originalName)}">${icon('file')}<strong>${esc(title)}</strong></div></td><td>${esc(book.createdAt?.slice(0, 10) || '—')}</td><td>${fileSize(book.size || 0)}</td><td><div class="post-actions">${btn('내려받기', 'book-download', 'secondary small', `${attrs(book.id)}${accountId ? '' : ' disabled aria-disabled="true"'}`)}${own ? btn('삭제', 'book-delete', 'ghost small', attrs(book.id)) : ''}</div></td></tr>`;
                })
                .join('')}</tbody></table></div>`
            : empty(
                query
                  ? '검색 결과가 없습니다.'
                  : loading
                    ? '교재를 불러오는 중입니다.'
                    : '등록된 교재가 없습니다.',
              )
        }</section>`
      );
    }

    const list = [
      ...data().posts.map((post) => ({ post, shared: false })),
      ...sharedPosts.map((post) => ({ post, shared: true })),
    ]
      .filter(
        ({ post }) =>
          (postKind === 'all' || post.kind === postKind) &&
          (!query || `${post.title} ${post.body}`.toLocaleLowerCase('ko-KR').includes(query)),
      )
      .sort(
        (a, b) =>
          Number(b.post.pinned) - Number(a.post.pinned) ||
          (b.post.createdAt || '').localeCompare(a.post.createdAt || ''),
      );

    return (
      header('공지사항', btn(icon('plus') + '글 작성', 'post-new', 'primary'), count(list.length, '건')) +
      toolbar +
      status +
      `<div class="post-list">${
        list.length
          ? list
              .map((p) => {
                const { post, shared } = p;
                const stateLabel =
                  post.status === 'done' ? (post.kind === 'payment' ? '입금 확인' : '답변 완료') : '확인 대기';
                const canManage = !post.ownerId || post.ownerId === accountId;
                const actionAttrs = `${attrs(post.id)}${shared ? ' data-shared="true"' : ''}`;
                const privateContext = shared || staff
                  ? ''
                  : `<span>${esc(course(post.courseId)?.title || '전체 강좌')}</span>${post.studentId && student(post.studentId) ? `<a href="${studentHref(post.studentId)}">${esc(student(post.studentId).name)}</a>` : ''}`;
                return `<article class="panel post-item"><div class="post-meta"><span class="badge ${post.kind === 'payment' ? 'amber' : post.kind === 'question' ? 'blue' : 'green'}">${labels[post.kind] || '공지'}</span><span class="scope-label">${shared ? '공유' : staff ? '실무자 공용' : '개인'}</span>${post.pinned ? '<span>고정</span>' : ''}<time datetime="${esc(post.createdAt || '')}">${esc(post.createdAt?.slice(0, 10) || '')}</time>${privateContext}</div><div class="post-heading"><h2>${esc(post.title)}</h2>${post.kind !== 'notice' ? `<span class="badge ${post.status === 'done' ? 'green' : 'amber'}">${stateLabel}</span>` : ''}</div>${post.kind === 'payment' ? `<div class="payment-summary">${Number(post.amount || 0).toLocaleString('ko-KR')}<small>원</small>${post.dueDate ? `<span>납부 기한 ${esc(post.dueDate)}</span>` : ''}</div>` : ''}<p class="post-content">${esc(post.body)}</p><div class="post-actions">${btn('내용 복사', 'post-copy', 'secondary small', actionAttrs)}${canManage ? btn('수정', 'post-edit', 'ghost small', actionAttrs) + (post.kind !== 'notice' ? btn(post.status === 'done' ? '미완료로' : post.kind === 'payment' ? '입금 확인' : '답변 완료', 'post-done', 'ghost small', actionAttrs) : '') + btn('삭제', 'post-delete', 'ghost small', actionAttrs) : ''}</div></article>`;
              })
              .join('')
          : `<section class="panel">${empty(query ? '검색 결과가 없습니다.' : '등록된 글이 없습니다.')}</section>`
      }</div>`
    );
  }

  function settings({ snapshot, installAction = '' }) {
    const bytes = data().attachments.reduce((sum, a) => sum + a.size, 0);
    const cloud = snapshot.mode === 'cloud';
    const storageLabel = cloud
      ? 'Google 계정 · 클라우드 저장'
      : snapshot.mode === 'local'
        ? '이 기기 · 테스트 저장'
        : '선택 전';
    const accountButtons = snapshot.user
      ? btn('로그아웃', 'logout', 'secondary')
      : btn('Google 로그인', 'login', 'primary') +
        (snapshot.mode === 'none' ? btn('이 기기에 저장', 'local', 'secondary') : '');

    const restore = cloud
      ? ''
      : '<label class="btn secondary" for="import-input">백업 복원</label><input type="file" id="import-input" accept="application/json,.json" hidden>';
    return (
      header('설정') +
      `<div class="settings-grid"><section class="panel"><div class="panel-header"><h2>계정 · 저장</h2></div><div class="panel-body"><dl class="info-list settings-summary"><dt>저장 방식</dt><dd>${storageLabel}</dd><dt>계정</dt><dd>${esc(snapshot.user?.email || '로그인 전')}</dd><dt>개인 첨삭</dt><dd>${data().attachments.length}개 · ${(bytes / 1024 / 1024).toFixed(2)} / 80 MB</dd><dt>개인 자료</dt><dd>학생 · 학습 기록 · 첨삭</dd><dt>공유 자료</dt><dd>학원 공지 · 교재 · 도서관</dd></dl><div class="settings-actions">${accountButtons}${installAction}</div>${!cloud ? '<p class="settings-note">기기 저장 자료는 브라우저 삭제 시 사라집니다. 계정 자료와 자동 병합되지 않습니다.</p>' : '<p class="settings-note">개인 자료는 본인 계정에서, 학원 공지와 교재는 강사와 실무자가 함께 확인합니다.</p>'}</div></section><section class="panel"><div class="panel-header"><h2>${cloud ? '개인 자료 백업' : '백업 · 복원'}</h2></div><div class="panel-body"><div class="settings-actions">${btn('백업 내려받기', 'backup', 'primary')}${restore}</div><p class="settings-note">학생 정보와 개인 첨삭 원본을 포함합니다. 백업은 개인 공간에 보관하세요.</p>${!cloud ? '<p class="settings-note">복원 시 현재 기기 자료를 교체합니다.</p>' : ''}</div></section><section class="panel"><div class="panel-header"><h2>사용 범위</h2></div><div class="panel-body"><dl class="info-list settings-summary"><dt>개인 파일</dt><dd>파일당 5MB · 전체 80MB</dd><dt>요금</dt><dd>유료 전환 기능 없음</dd></dl><p class="settings-note">무료 한도를 넘으면 저장이 일시 제한될 수 있습니다.</p><p class="settings-note">피드백·결제 요청은 기록과 복사만 지원합니다. 문자 전송과 실제 결제는 처리하지 않습니다.</p></div></section></div>`
    );
  }

  return {
    students,
    posts,
    settings,
    studentPanel,
    studentDetail,
    starterCourseButton,
    starterRemoval: (id) => starterRemoval(data(), id),
  };
}
