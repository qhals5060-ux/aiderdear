import {
  choices,
  makeFeedback,
  feedbackPreferences,
  feedbackStyles,
  feedbackLengths,
} from './feedback-text.js';

const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char],
  );
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
let activeTool,
  serial = 0;

/** All text stays in this dialog until save({studentId, courseId, date, feedback}).
 * existing(sid,cid,date) is synchronous. Saving never changes feedbackSent here.
 */
export function openFeedbackTool({
  students = [],
  courses = [],
  initialCourseId = '',
  initialStudentId = '',
  date = today(),
  teacherName = '',
  preferenceKey = '',
  existing = () => undefined,
  save,
  toast = () => {},
} = {}) {
  if (activeTool?.dialog.isConnected) {
    activeTool.dialog.focus();
    return activeTool;
  }
  if (typeof save !== 'function') throw new Error('피드백 저장 기능이 연결되지 않았습니다.');
  const single = initialStudentId ? students.find((s) => s.id === initialStudentId) : null;
  if (initialStudentId && !single) {
    toast('학생을 찾을 수 없습니다.', true);
    return;
  }
  const available = single ? courses.filter((c) => single.courseIds.includes(c.id)) : courses;
  // Only the style and length are remembered. No student, class or free text is persisted.
  const storageKey = preferenceKey ? `munsayu:feedback:v1:${preferenceKey}` : '';
  let preferences = feedbackPreferences();
  if (storageKey) {
    try {
      preferences = feedbackPreferences(JSON.parse(localStorage.getItem(storageKey)));
    } catch {
      /* Restricted storage or an invalid entry. Use the defaults for this dialog. */
    }
  }
  const blankLesson = () => ({
    topic: '',
    lessonType: '기본',
    summary: '',
    core: false,
    flare: false,
    other: false,
    notice: '',
  });
  const common = {
    teacher: teacherName || '',
    branch: '',
    courseId: available.some((c) => c.id === initialCourseId) ? initialCourseId : available[0]?.id || '',
    date: date || today(),
    ...preferences,
    ...blankLesson(),
  };
  const drafts = new Map(),
    selections = new Map(),
    expanded = new Map(),
    lessons = new Map();
  const sessionKey = () => JSON.stringify([common.courseId, common.date]);
  const lessonFields = Object.keys(blankLesson());
  const dialog = document.createElement('dialog'),
    id = `feedback-tool-${++serial}`;
  dialog.className = 'feedback-dialog';
  dialog.setAttribute('aria-labelledby', `${id}-title`);
  const courseTitle = () => courses.find((c) => c.id === common.courseId)?.title || '';
  const roster = () => (single ? [single] : students.filter((s) => s.courseIds.includes(common.courseId)));
  const chosen = () => {
    if (!selections.has(common.courseId)) selections.set(common.courseId, new Set(roster().map((s) => s.id)));
    return selections.get(common.courseId);
  };
  const currentStudents = () => roster().filter((s) => chosen().has(s.id));
  const draftKey = (sid, cid = common.courseId, day = common.date) => JSON.stringify([sid, cid, day]);
  const dirty = (d) => d.text !== d.baseline;
  const unsaved = () => [...drafts.values()].filter((d) => dirty(d) || d.optionsChanged).length;
  const getDraft = (sid) => {
    const key = draftKey(sid);
    if (!drafts.has(key)) {
      const stored = existing(sid, common.courseId, common.date)?.feedback || '';
      drafts.set(key, {
        key,
        sid,
        cid: common.courseId,
        date: common.date,
        text: stored,
        baseline: stored,
        manual: !!stored,
        pending: false,
        optionsChanged: false,
        attitude: '',
        strengths: [],
        improvements: [],
        extra: '',
        encourage: true,
        variant: Math.max(
          0,
          roster().findIndex((s) => s.id === sid),
        ),
        busy: false,
        confirm: '',
      });
    }
    return drafts.get(key);
  };
  const button = (text, action, extra = '') =>
    `<button type="button" class="feedback-button" data-feedback-action="${action}" ${extra}>${text}</button>`;
  dialog.innerHTML = `<header class="feedback-header"><h2 id="${id}-title">피드백 자동 완성</h2><button type="button" class="feedback-close" data-feedback-action="close" aria-label="피드백 도구 닫기">×</button></header>
  <div class="feedback-scroll"><section class="feedback-common" aria-label="공통 수업 정보"><div class="feedback-common-grid">
  <label>강좌<select data-feedback-common="courseId" aria-label="피드백 강좌">${available.length ? available.map((c) => `<option value="${esc(c.id)}" ${c.id === common.courseId ? 'selected' : ''}>${esc(c.title)}</option>`).join('') : '<option value="">수강 강좌 없음</option>'}</select></label>
  <label>수업일<input type="date" data-feedback-common="date" value="${esc(common.date)}" required aria-label="피드백 수업일"></label>
  <label>담당 선생님<input data-feedback-common="teacher" maxlength="80" value="${esc(common.teacher)}" placeholder="선생님 이름"></label>
  <label>지점 · 교실<input data-feedback-common="branch" maxlength="100" placeholder="분당"></label>
  <label class="feedback-type">수업 유형<select data-feedback-common="lessonType">${['기본', '통합 수업', '독해', '토론·발표', '글쓰기', '문법', '모의UN'].map((v) => `<option>${v}</option>`).join('')}</select></label>
  <label class="feedback-wide">주제 · 읽은 책<input data-feedback-common="topic" maxlength="200" placeholder="인물의 선택과 근거 찾기"></label>
  <label class="feedback-summary">공통 수업 내용<textarea data-feedback-common="summary" rows="1" maxlength="2000" placeholder="함께 읽거나 토론한 내용"></textarea></label>
  <label>문체<select data-feedback-common="style">${Object.entries(feedbackStyles)
    .map(
      ([value, label]) =>
        `<option value="${value}" ${value === common.style ? 'selected' : ''}>${label}</option>`,
    )
    .join('')}</select></label>
  <label>목표 분량<select data-feedback-common="targetLength">${feedbackLengths.map((n) => `<option value="${n}" ${n === common.targetLength ? 'selected' : ''}>약 ${n}자</option>`).join('')}</select></label>
  <div class="feedback-full feedback-notices" role="group" aria-label="마지막 안내">
  <strong>안내</strong>
  <label><input type="checkbox" data-feedback-common="core">CORE 문제풀이</label>
  <label><input type="checkbox" data-feedback-common="flare">FLARE 고쳐쓰기</label>
  <label><input type="checkbox" data-feedback-common="other" aria-controls="${id}-notice" aria-expanded="false">기타</label>
  <input id="${id}-notice" data-feedback-common="notice" aria-label="기타 안내" maxlength="300" placeholder="추가로 안내할 내용" hidden>
  </div></div></section>
  <section class="feedback-roster" ${single || roster().length <= 1 ? 'hidden' : ''}><div class="feedback-section-title"><h3>학생 <span data-feedback-roster-count></span></h3>${button('선택 해제', 'select-all')}</div><div class="feedback-student-picker" data-feedback-picker></div></section>
  <div class="feedback-cards" data-feedback-cards></div></div>
  <footer class="feedback-footer"><span data-feedback-drafts role="status">‘전달 완료’ 후 학부모에게 보입니다.</span>${button('닫기', 'close')}</footer>`;
  const cards = dialog.querySelector('[data-feedback-cards]');
  const findCard = (sid) =>
    [...cards.querySelectorAll('[data-feedback-card]')].find((card) => card.dataset.feedbackCard === sid);
  function updateFooter() {
    const n = unsaved();
    dialog.querySelector('[data-feedback-drafts]').textContent = n
      ? `미저장 초안 ${n}개`
      : '‘전달 완료’ 후 학부모에게 보입니다.';
  }
  function renderPicker() {
    const list = roster(),
      selected = chosen();
    dialog.querySelector('.feedback-roster').hidden = !!single || list.length <= 1;
    dialog.querySelector('[data-feedback-roster-count]').textContent =
      `${list.filter((s) => selected.has(s.id)).length}/${list.length}명`;
    dialog.querySelector('[data-feedback-picker]').innerHTML = list.length
      ? list
          .map(
            (s) =>
              `<label><input type="checkbox" data-feedback-student="${esc(s.id)}" ${selected.has(s.id) ? 'checked' : ''}><span>${esc(s.name)}</span><small>${esc(s.grade || '')}</small></label>`,
          )
          .join('')
      : '<p class="feedback-empty">이 강좌에 등록된 학생이 없습니다.</p>';
    dialog.querySelector('[data-feedback-action="select-all"]').textContent =
      list.length && list.every((s) => selected.has(s.id)) ? '선택 해제' : '전체 선택';
  }
  function tags(d, kind, title, max) {
    const selected = d[kind];
    return `<fieldset class="feedback-tag-section"><legend>${title} <span data-feedback-count="${kind}">${selected.length}/${max}</span></legend>${Object.entries(
      choices[kind] || {},
    )
      .map(
        ([group, items]) =>
          `<details class="feedback-tag-group" ${group === '공통' ? 'open' : ''}><summary>${esc(group)}</summary><div class="feedback-tags">${items.map((value) => `<button type="button" class="feedback-tag ${selected.includes(value) ? 'is-selected' : ''}" data-feedback-tag="${kind}" data-feedback-value="${esc(value)}" aria-pressed="${selected.includes(value)}">${esc(value)}</button>`).join('')}</div></details>`,
      )
      .join('')}</fieldset>`;
  }
  function renderCards() {
    const list = currentStudents();
    cards.innerHTML = list.length
      ? list
          .map((s, index) => {
            const d = getDraft(s.id),
              open = expanded.has(d.key) ? expanded.get(d.key) : Boolean(single || index === 0);
            return `<details class="feedback-card" data-feedback-card="${esc(s.id)}" ${open ? 'open' : ''}><summary><span class="feedback-avatar">${esc(s.name.slice(0, 1))}</span><span class="feedback-card-name">${esc(s.name)}<small>${esc(s.grade || '')} · ${esc(courseTitle())}</small></span><span class="feedback-state" data-feedback-state></span><span class="feedback-chevron" aria-hidden="true">⌄</span></summary><div class="feedback-card-body">
      <div class="feedback-card-editor"><fieldset class="feedback-tag-section"><legend>태도 <span data-feedback-count="attitude">${d.attitude ? 1 : 0}/1</span></legend><div class="feedback-tags">${choices.attitude.map((value) => `<button type="button" class="feedback-tag" data-feedback-tag="attitude" data-feedback-value="${esc(value)}" aria-pressed="${d.attitude === value}">${esc(value)}</button>`).join('')}</div></fieldset>
      ${tags(d, 'strengths', '강점', 2)}${tags(d, 'improvements', '보완점', 3)}
      <label class="feedback-extra">이 학생에게 덧붙일 말<textarea data-feedback-option="extra" rows="2" maxlength="2000" placeholder="스스로 질문을 만든 장면이 인상적이었습니다.">${esc(d.extra)}</textarea></label>
      <label class="feedback-encourage"><input type="checkbox" data-feedback-option="encourage" ${d.encourage ? 'checked' : ''}>따뜻한 격려로 마무리</label></div>
      <div class="feedback-preview"><div class="feedback-preview-heading"><h4>학부모에게 전할 글</h4><span data-feedback-length></span></div><p class="feedback-protected" data-feedback-protected hidden></p><textarea class="feedback-preview-text" data-feedback-preview rows="12" maxlength="10000" aria-label="${esc(s.name)} 학생 피드백" placeholder="태도와 강점을 선택하거나 여기에 직접 작성하세요.">${esc(d.text)}</textarea>
      <div class="feedback-confirm" data-feedback-confirm hidden role="alert"><p data-feedback-confirm-message></p><div>${button('교체하기', 'confirm', 'data-feedback-confirm-button')}${button('현재 글 유지', 'cancel-confirm')}</div></div>
      <div class="feedback-card-actions">${button('복사', 'copy')}${button('다시 생성', 'regenerate')}${button('저장', 'save', 'data-feedback-save')}</div></div></div></details>`;
          })
          .join('')
      : `<div class="feedback-empty">${common.courseId ? '피드백을 작성할 학생을 선택해 주세요.' : '학생의 수강 강좌를 먼저 등록해 주세요.'}</div>`;
    for (const s of list) refreshCard(s.id);
    updateFooter();
  }
  function refreshCard(sid) {
    const card = findCard(sid);
    if (!card) return;
    const d = getDraft(sid),
      preview = card.querySelector('[data-feedback-preview]');
    if (preview.value !== d.text) preview.value = d.text;
    card.querySelector('[data-feedback-length]').textContent =
      `${Array.from(d.text).length.toLocaleString('ko-KR')}자 · 목표 ${common.targetLength}자`;
    const state = card.querySelector('[data-feedback-state]');
    state.textContent = d.busy ? '저장 중' : dirty(d) ? '작성 중' : d.baseline ? '저장된 글' : '새 피드백';
    state.classList.toggle('is-dirty', dirty(d));
    const note = card.querySelector('[data-feedback-protected]');
    note.hidden = !d.manual && !d.pending;
    note.textContent = d.pending
      ? '바뀐 선택을 반영하려면 ‘다시 생성’을 누르세요.'
      : d.baseline === d.text
        ? '저장된 글을 불러왔습니다.'
        : '직접 수정한 글입니다.';
    for (const tag of card.querySelectorAll('[data-feedback-tag]')) {
      const selected =
        tag.dataset.feedbackTag === 'attitude'
          ? d.attitude === tag.dataset.feedbackValue
          : d[tag.dataset.feedbackTag].includes(tag.dataset.feedbackValue);
      tag.classList.toggle('is-selected', selected);
      tag.setAttribute('aria-pressed', String(selected));
      tag.disabled = d.busy;
    }
    card.querySelector('[data-feedback-count="attitude"]').textContent = (d.attitude ? 1 : 0) + '/1';
    for (const kind of ['strengths', 'improvements'])
      card.querySelector(`[data-feedback-count="${kind}"]`).textContent =
        `${d[kind].length}/${kind === 'strengths' ? 2 : 3}`;
    for (const node of card.querySelectorAll('button,input,select,textarea')) node.disabled = d.busy;
    card.querySelector('[data-feedback-save]').disabled = d.busy || !d.text.trim() || !common.courseId;
    const confirm = card.querySelector('[data-feedback-confirm]');
    confirm.hidden = !d.confirm;
    if (d.confirm) {
      card.querySelector('[data-feedback-confirm-message]').textContent =
        d.confirm === 'save'
          ? '기존 피드백을 교체하고 다시 ‘전달 전’으로 저장할까요?'
          : '현재 작성한 글을 새로 만든 문장으로 교체할까요?';
      card.querySelector('[data-feedback-confirm-button]').textContent =
        d.confirm === 'save' ? '기존 피드백 덮어쓰기' : '새 문장으로 교체';
    }
    updateFooter();
  }
  function generate(sid, explicit = false) {
    const d = getDraft(sid),
      s = students.find((row) => row.id === sid);
    if (!s) return;
    if (d.manual && !explicit) {
      d.pending = true;
      refreshCard(sid);
      return;
    }
    try {
      d.text = makeFeedback({
        format: 'message',
        style: common.style,
        targetLength: common.targetLength,
        notices: { core: common.core, flare: common.flare, other: common.other ? common.notice : '' },
        name: s.name,
        teacher: common.teacher,
        branch: common.branch,
        course: courseTitle(),
        topic: common.topic,
        lessonType: common.lessonType,
        summary: common.summary,
        attitude: d.attitude,
        strengths: d.strengths,
        improvements: d.improvements,
        extra: d.extra,
        encourage: d.encourage,
        variant: d.variant,
      });
      d.manual = false;
      d.pending = false;
      d.optionsChanged = false;
      d.confirm = '';
      refreshCard(sid);
    } catch (error) {
      toast(error.message || '문장을 만들지 못했습니다.', true);
    }
  }
  function changedOptions(sid) {
    const d = getDraft(sid);
    d.optionsChanged = true;
    d.confirm = '';
    generate(sid);
  }
  function syncCommon(field) {
    const input = dialog.querySelector(`[data-feedback-common="${field}"]`);
    if (input.type === 'checkbox') input.checked = common[field];
    else input.value = common[field];
    if (field === 'other') {
      input.setAttribute('aria-expanded', String(common.other));
      dialog.querySelector('[data-feedback-common="notice"]').hidden = !common.other;
    }
  }
  function commonChanged(field, value) {
    if ([...drafts.values()].some((d) => d.busy)) {
      syncCommon(field);
      toast('저장이 끝난 뒤 공통 수업 정보를 변경해 주세요.', true);
      return;
    }
    if (field === 'date' || field === 'courseId') {
      if (field === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        dialog.querySelector('[data-feedback-common="date"]').value = common.date;
        toast('수업일을 선택해 주세요.', true);
        return;
      }
      lessons.set(sessionKey(), Object.fromEntries(lessonFields.map((key) => [key, common[key]])));
      common[field] = value;
      const session = lessons.get(sessionKey()) || blankLesson();
      for (const key of lessonFields) {
        common[key] = session[key];
        syncCommon(key);
      }
      renderPicker();
      renderCards();
      return;
    }
    common[field] = value;
    if (field === 'other') {
      syncCommon('other');
      if (value) dialog.querySelector('[data-feedback-common="notice"]').focus();
    }
    const preference = field === 'style' || field === 'targetLength';
    if (preference) {
      const next = feedbackPreferences(common);
      Object.assign(common, next);
      if (storageKey) {
        try {
          localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          /* Still usable for the current session. */
        }
      }
    }
    for (const s of currentStudents()) {
      const d = getDraft(s.id);
      if (!d.text && (preference || (field === 'other' && !common.notice.trim()))) refreshCard(s.id);
      else generate(s.id);
    }
  }
  async function saveOne(sid, confirmed = false) {
    const d = getDraft(sid);
    if (d.busy) return;
    const feedback = d.text.trim();
    if (!feedback) {
      toast('피드백 내용을 입력해 주세요.', true);
      return;
    }
    const stored = existing(sid, d.cid, d.date)?.feedback || '';
    if (!confirmed && stored && stored !== feedback) {
      d.confirm = 'save';
      refreshCard(sid);
      return;
    }
    d.busy = true;
    d.confirm = '';
    refreshCard(sid);
    try {
      await save({ studentId: sid, courseId: d.cid, date: d.date, feedback });
      d.baseline = feedback;
      d.text = feedback;
      d.manual = true;
      d.pending = false;
      d.optionsChanged = false;
      toast('피드백을 저장했습니다.');
    } catch (error) {
      toast(error.message || '저장하지 못했습니다. 작성한 글은 이 창에 남아 있습니다.', true);
    } finally {
      d.busy = false;
      if (d.key === draftKey(sid)) refreshCard(sid);
      updateFooter();
    }
  }
  async function copyOne(sid) {
    const d = getDraft(sid);
    if (!d.text.trim()) {
      toast('복사할 피드백이 없습니다.', true);
      return;
    }
    try {
      await navigator.clipboard.writeText(d.text);
      toast('피드백을 복사했습니다.');
    } catch {
      const preview = findCard(sid)?.querySelector('[data-feedback-preview]');
      preview?.focus();
      preview?.select();
      toast('글을 선택했습니다. 기기의 복사 메뉴를 이용해 주세요.', true);
    }
  }
  function requestClose() {
    if ([...drafts.values()].some((d) => d.busy)) {
      toast('저장이 끝난 뒤 닫아 주세요.', true);
      return;
    }
    if (
      unsaved() &&
      !window.confirm('저장하지 않은 피드백이 있습니다. 이 창을 닫으면 초안이 사라집니다. 닫을까요?')
    )
      return;
    dialog.close();
  }
  dialog.addEventListener('input', (event) => {
    const el = event.target;
    if (el.dataset.feedbackCommon && el.tagName !== 'SELECT' && el.type !== 'date' && el.type !== 'checkbox') {
      commonChanged(el.dataset.feedbackCommon, el.value);
      return;
    }
    const sid = el.closest('[data-feedback-card]')?.dataset.feedbackCard;
    if (!sid) return;
    const d = getDraft(sid);
    if (el.hasAttribute('data-feedback-preview')) {
      d.text = el.value;
      d.manual = true;
      d.confirm = '';
      refreshCard(sid);
    } else if (el.dataset.feedbackOption === 'extra') {
      d.extra = el.value;
      changedOptions(sid);
    }
  });
  dialog.addEventListener('change', (event) => {
    const el = event.target;
    if (el.dataset.feedbackCommon) {
      if (el.tagName === 'SELECT' || el.type === 'date') commonChanged(el.dataset.feedbackCommon, el.value);
      if (el.type === 'checkbox') commonChanged(el.dataset.feedbackCommon, el.checked);
      return;
    }
    if (el.dataset.feedbackStudent) {
      const selected = chosen();
      el.checked ? selected.add(el.dataset.feedbackStudent) : selected.delete(el.dataset.feedbackStudent);
      renderPicker();
      renderCards();
      return;
    }
    const sid = el.closest('[data-feedback-card]')?.dataset.feedbackCard;
    if (!sid) return;
    const d = getDraft(sid);

    if (el.dataset.feedbackOption === 'encourage') {
      d.encourage = el.checked;
      changedOptions(sid);
    }
  });
  dialog.addEventListener('click', (event) => {
    const el = event.target.closest('button');
    if (!el) return;
    if (el.dataset.feedbackAction === 'close') {
      requestClose();
      return;
    }
    if (el.dataset.feedbackAction === 'select-all') {
      const list = roster(),
        selected = chosen(),
        all = list.every((s) => selected.has(s.id));
      list.forEach((s) => (all ? selected.delete(s.id) : selected.add(s.id)));
      renderPicker();
      renderCards();
      return;
    }
    const sid = el.closest('[data-feedback-card]')?.dataset.feedbackCard;
    if (!sid) return;
    const d = getDraft(sid);
    if (d.busy) return;
    if (el.dataset.feedbackTag === 'attitude') {
      d.attitude = d.attitude === el.dataset.feedbackValue ? '' : el.dataset.feedbackValue;
      changedOptions(sid);
      return;
    }
    if (el.dataset.feedbackTag) {
      const kind = el.dataset.feedbackTag,
        value = el.dataset.feedbackValue,
        max = kind === 'strengths' ? 2 : 3;
      if (d[kind].includes(value)) d[kind] = d[kind].filter((v) => v !== value);
      else if (d[kind].length < max) d[kind].push(value);
      else {
        toast(`${kind === 'strengths' ? '강점은' : '보완점은'} 최대 ${max}개까지 선택할 수 있어요.`, true);
        return;
      }
      changedOptions(sid);
      return;
    }
    const action = el.dataset.feedbackAction;
    if (action === 'copy') void copyOne(sid);
    else if (action === 'save') void saveOne(sid);
    else if (action === 'regenerate') {
      if (d.manual && d.text.trim()) {
        d.confirm = 'regenerate';
        refreshCard(sid);
      } else {
        d.variant++;
        generate(sid, true);
      }
    } else if (action === 'cancel-confirm') {
      d.confirm = '';
      refreshCard(sid);
    } else if (action === 'confirm') {
      if (d.confirm === 'save') void saveOne(sid, true);
      else {
        d.variant++;
        generate(sid, true);
      }
    }
  });
  dialog.addEventListener(
    'toggle',
    (event) => {
      const card = event.target;
      if (card.hasAttribute('data-feedback-card')) expanded.set(draftKey(card.dataset.feedbackCard), card.open);
    },
    { capture: true },
  );
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    requestClose();
  });
  const beforeUnload = (event) => {
    if (unsaved()) {
      event.preventDefault();
      event.returnValue = '';
    }
  };
  window.addEventListener('beforeunload', beforeUnload);
  dialog.addEventListener(
    'close',
    () => {
      window.removeEventListener('beforeunload', beforeUnload);
      dialog.remove();
      if (activeTool?.dialog === dialog) activeTool = null;
    },
    { once: true },
  );
  document.body.append(dialog);
  renderPicker();
  renderCards();
  dialog.showModal();
  activeTool = { dialog, close: requestClose };
  return activeTool;
}
