import { reportView } from './report.js';
import { monthlyPeriods } from './monthly-data.js';
import { monthlyText } from './monthly-text.js';
import { sharedAssessment } from './assessments.js';

// Curves share the same spine so the page motif stays sharp at every width.
const bookArt = `<svg class="mr-art" viewBox="0 0 420 164" fill="none" aria-hidden="true">
  <circle cx="248" cy="116" r="105" fill="#87c9ff" fill-opacity=".09"/>
  <circle cx="248" cy="116" r="125" stroke="#b4dcff" stroke-opacity=".18"/>
  ${Array.from({length:15},(_,n)=>`<path d="M22 ${160-4*n} Q140 ${120-10*n} 233 134 Q302 ${125-10*n} 447 ${149-5*n}"
    stroke="#88ceff" stroke-opacity="${.18+n*.029}" stroke-width=".85"/>`).join('')}
  <g stroke="#ccedff" stroke-linecap="round" stroke-linejoin="round">
    <path d="M233 132Q188 91 118 99L104 37Q183 33 233 84Q281 33 360 37L346 99Q276 91 233 132Z" fill="#63aaff" fill-opacity=".26" stroke-width="1.4"/>
    <path d="M233 132V84M233 132Q192 98 112 109L94 49L105 48M233 132Q280 98 354 109L371 49L360 48" stroke-width="1.5"/>
    <path d="M233 132Q183 103 102 122L84 60L97 60M233 132Q281 103 363 122L382 60L368 60" opacity=".78"/>
    <path d="M117 37L110 22Q192 20 233 84Q273 20 353 22L347 37"/>
    <path d="M140 53q36 4 61 23M144 64q34 4 56 20M324 53q-36 4-61 23M320 64q-34 4-56 20" opacity=".67"/>
  </g>
  <path d="M233 13Q235 32 253 34Q235 36 233 55Q231 36 213 34Q231 32 233 13Z" fill="#b8f4fa"/>
  <path d="M269 8q1 8 9 9q-8 1-9 9q-1-8-9-9q8-1 9-9M66 58q1 8 9 9q-8 1-9 9q-1-8-9-9q8-1 9-9" fill="white"/>
</svg>`;
const marks = [
  '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><path d="m12 12 9-9m0 0v4m0-4h-4"/>',
  '<path d="m3 17 6-6 4 4 8-9m0 0v6m0-6h-6"/>',
  '<path d="M7 21V4q4-2 7 0t7 0v10q-4 2-7 0t-7 0M3 21h8"/>',
];
function narrative(text,esc) {
  const paragraphs = text.trim().split(/\n(?=\[[^\]\n]{1,24}\]\s*\n)/);
  return `<div class="mr-body">${paragraphs.map(part => {
    const match = part.trim().match(/^\[([^\]\n]{1,24})\][ \t]*\n/);
    const title = match ? match[1] : '종합 의견';
    const slot = /지도 초점|학습 과정/.test(title) ? 0 : /보완|다음/.test(title) ? 2 : 1;
    return `<section class="mr-topic mr-topic-${slot}">
      <h4><svg viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${marks[slot]}</svg>${esc(title)}</h4>
      <p>${esc(part.trim().slice(match?.[0].length || 0).trim())}</p></section>`;
  }).join('')}</div>`;
}

const periodName = (period) => `${period.startWeek}~${period.startWeek + 3}주차`;
const range = (period) => [period.startDate, period.endDate].map(d => d.replaceAll('-', '.')).join(' – ');
const savedFor = (student, course, period) => student.monthlyReports?.find(r =>
  r.courseId === course.id && r.startDate === period.startDate && r.startWeek === period.startWeek);
const generate = (student, course, period) => monthlyText({
  studentName: student.name, courseTitle: course.title, startWeek: period.startWeek,
  endWeek: period.endWeek, entries: period.entries,
});

// Keep only navigation state here. Read the current student's sources again
// before opening or saving the editor, including after an account switch.
export function makeMonthlyUI({ esc, get, openDialog, confirmDelete, change, canEdit, redraw, toast }) {
  let key = '', monthly = false, cid = '', start = '', documentData;
  function reset() {
    documentData = undefined;
    key = cid = start = '';
    monthly = false;
  }
  const option = (value, title, selected) =>
    `<option value="${esc(value)}"${selected ? ' selected' : ''}>${esc(title)}</option>`;
  const button = (action, text, style = 'secondary') =>
    `<button type="button" class="btn small ${style}" data-mr="${action}">${text}</button>`;
  function menu() {
    return `<div class="mr-menu segment" role="group" aria-label="리포트 종류">
      <button type="button" data-mr="total" aria-pressed="${!monthly}" class="btn${monthly ? '' : ' active'}">학습 리포트</button>
      <button type="button" data-mr="monthly" aria-pressed="${monthly}" class="btn${monthly ? ' active' : ''}">월간 리포트</button>
    </div>`;
  }
  function view(props) {
    documentData = undefined;
    const {student, records, courses, teacher = false} = props;
    const next = (teacher ? 'teacher:' : props.staff ? 'staff:' : 'family:') + student.id;
    if (key !== next) {
      reset();
      key = next;
      monthly = !!props.startMonthly;
    }
    if (!monthly) return reportView({...props, menu:menu()});
    const available = teacher ? courses : courses.filter(c => c.monthlyReports?.length);
    const course = available.find(c => c.id === cid) ||
      available.find(c => c.id === props.courseId) || available[0];
    cid = course?.id || '';
    const periods = !course ? [] : teacher ? monthlyPeriods(student, course, records) : course.monthlyReports;
    const period = periods.find(p => p.startDate === start) || periods.find(p => p.entries?.length) || periods[0];
    start = period?.startDate || '';
    const controls = `<div class="rp-toolbar">${menu()}<div class="rp-filters">
      ${available.length > 1 ? `<select data-mr="course" aria-label="월간 리포트 강좌">${available.map(c=>option(c.id,c.title,c.id===cid)).join('')}</select>` : ''}
      ${period ? `<select data-mr="period" aria-label="월간 리포트 기간">${periods.map(p =>
        option(p.startDate,periodName(p) + ' · ' + p.startDate.replaceAll('-','.'),p===period)).join('')}</select>` : ''}
      </div></div>`;
    const shell = content => `<section class="assessment-report mr-panel">${controls}${content}</section>`;
    if (!period) return shell(`<div class="rp-card rp-empty"><strong>${teacher
      ? '전달 완료한 피드백이 없습니다.' : props.staff ? '이 기간에 알림으로 전달된 피드백이 없습니다.' : '아직 공개된 월간 리포트가 없습니다.'}</strong>
      ${teacher ? '<p>수업 피드백을 전달 완료로 표시하면 4주 단위로 글이 만들어집니다.</p>' : ''}</div>`);

    const saved = teacher && savedFor(student,course,period);
    const stale = saved && saved.sourceKey !== period.sourceKey;
    const shared = saved?.shared && !stale;
    const text = teacher ? (saved && !stale ? saved.text : generate(student,course,period)) : period.text;
    const canWrite = teacher && period.entries.length > 0;
    const scores = teacher ? period.records : records.filter(r => r.courseId === cid &&
      (props.staff && period.scoreDates ? period.scoreDates.includes(r.date) :
        r.date >= period.startDate && r.date <= period.endDate));
    const summary = reportView({records:scores, courses:[course], teacher, period:true});
    documentData = {studentName:student.name, courseTitle:course.title, text,
      startWeek:period.startWeek, startDate:period.startDate, endDate:period.endDate,
      records:scores.flatMap(({date,assessment})=>{
        const score = sharedAssessment(assessment);
        return score ? [{date,courseId:course.id,assessment:score}] : [];
      })};
    const status = shared ? '학부모 공개' : saved && !stale ? '비공개' : '검토 전';
    const body = text ? narrative(text,esc) :
      `<p class="mr-missing">${canWrite ? '학습 관찰 문장을 찾지 못했습니다. 편집에서 직접 작성할 수 있습니다.' :
        '이 기간에 전달 완료한 피드백이 없습니다.'}</p>`;
    return shell(`<article class="rp-card mr-card">
      <header class="mr-heading">
        ${bookArt}
        <div class="mr-heading-text">
          <div class="mr-kicker"><span>${periodName(period)}</span> ${range(period)}</div>
          <h3><strong>${esc(student.name)}</strong> 성장 리포트</h3>
          <div class="mr-course">${esc(course.title)}</div>
        </div>
      </header>
      ${stale ? '<p class="mr-warning">전달한 피드백이 바뀌어 이전 글의 공개를 중단했습니다. 새 초안을 확인한 뒤 저장해 주세요.</p>' : ''}
      ${body}
      <footer class="mr-actions">
        ${teacher && (text || saved) ? `<div class="mr-source"><span class="rp-visibility ${shared ? 'rp-shared' : ''}">${status}</span>전달한 피드백 ${period.entries.length}건</div>` : ''}
        ${props.staff ? '<span class="mr-source">강사가 공유한 수업 기록 기준</span>' : ''}
        ${saved ? button('delete','저장본 삭제','ghost') : ''}
        ${text ? button('copy','글 복사','ghost') : ''}
        ${text || documentData.records.length ? button('pdf','<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/></svg>PDF 다운로드',teacher?'secondary':'primary') : ''}
        ${canWrite ? button('edit', saved && !stale ? '편집 · 공개 설정' : '검토하고 저장','primary') : ''}
      </footer>
    </article>${summary}`);
  }

  function current() {
    const student = get().students.find(s => 'teacher:' + s.id === key);
    const course = get().courses.find(c => c.id === cid);
    if (!student || !course || !student.courseIds.includes(cid) || !canEdit(student.id))
      throw Error('학생과 강좌를 다시 확인해 주세요.');
    const period = monthlyPeriods(student, course, get().records).find(p => p.startDate === start);
    if (!period) throw Error('수업 기록이 변경되었습니다. 리포트를 다시 열어 주세요.');
    return {student, course, period, saved:savedFor(student,course,period)};
  }
  function edit(deleting) {
    const {student, course, period, saved} = current();
    const same = saved && saved.sourceKey === period.sourceKey;
    const draft = generate(student,course,period);
    const persist = async (form) => {
      const latest = current();
      if (latest.period.sourceKey !== period.sourceKey || latest.student.id !== student.id ||
          latest.course.id !== course.id || JSON.stringify(latest.saved) !== JSON.stringify(saved))
        throw Error('피드백이나 리포트가 변경되었습니다. 다시 열어 주세요.');
      const reports = (latest.student.monthlyReports || []).filter(r =>
        r.courseId !== course.id || r.startDate !== period.startDate);
      if (!deleting) {
        const text = form.get('monthlyText').trim();
        if (!text || text.length > 3000) throw Error('리포트 글을 1~3,000자로 입력해 주세요.');
        reports.push({courseId:course.id, startWeek:period.startWeek, startDate:period.startDate,
          sourceKey:period.sourceKey, shared:form.has('monthlyShare'), text});
      }
      await change('students',{...latest.student,monthlyReports:reports});
    };
    if (deleting) {
      if (saved) confirmDelete('월간 리포트 저장본을', persist);
      return;
    }
    if (!period.entries.length) return;
    const initial = same ? saved.text : draft;
    openDialog('월간 리포트 · ' + periodName(period),
      `<div class="span-2 mr-editor">
        <p>${esc(student.name)} · ${esc(course.title)} · ${range(period)}</p>
        <details><summary>전달한 피드백 ${period.entries.length}건 보기</summary>
          <div>${period.entries.map(m => `<b>${m.week}주차 · ${m.date}</b><p>${esc(m.text)}</p>`).join('')}</div>
        </details>
        <label class="field">월간 리포트 글<textarea name="monthlyText" rows="10" maxlength="3000" required>${esc(initial)}</textarea></label>
        <div class="mr-rewrite"><output></output>
        ${saved && !same ? button('previous','이전 글 불러오기','ghost') : ''}
        ${draft ? button('generate','초안으로 되돌리기','ghost') : ''}</div>
        <label class="ae-share"><input type="checkbox" name="monthlyShare" ${same && saved.shared ? 'checked' : ''}>학부모 리포트에 공개</label>
        <p>학부모 화면과 PDF에는 공개한 평가 점수만 표시됩니다.</p>
      </div>`, persist);
    const editor = document.querySelector('#editor .mr-editor');
    if (!editor) return;
    const field = editor.querySelector('textarea');
    const count = () => editor.querySelector('output').textContent = field.value.length.toLocaleString('ko-KR') + ' / 3,000자';
    count();
    field.addEventListener('input', count);
    editor.addEventListener('click', e => {
      const action = e.target.closest('[data-mr]')?.dataset.mr;
      if (!['previous','generate'].includes(action)) return;
      const replacement = action === 'previous' ? saved.text : draft;
      if (field.value === replacement || (field.value && !window.confirm('현재 글을 바꾸시겠어요?'))) return;
      field.value = replacement;
      editor.querySelector('input').checked = false;
      count();
      field.focus();
    });
  }

  async function handle(e) {
    const el = e.target.closest('.assessment-report [data-mr]');
    if (!el || el.matches('select') !== (e.type === 'change')) return;
    const action = el.dataset.mr;
    if (action === 'pdf' && documentData && !el.disabled) {
      const currentReport = documentData;
      el.disabled = true;
      el.setAttribute('aria-busy','true');
      try {
        const {downloadMonthly} = await import('./monthly-pdf.js');
        if (documentData === currentReport && el.isConnected) await downloadMonthly(currentReport);
      } finally {
        el.disabled = false;
        el.removeAttribute('aria-busy');
      }
      return;
    }
    if (action === 'edit' || action === 'delete') return edit(action === 'delete');
    if (action === 'copy') {
      const body = el.closest('.mr-card').querySelector('.mr-body');
      try {
        await navigator.clipboard.writeText(documentData.text);
        toast('월간 리포트 글을 복사했습니다.');
      } catch {
        window.getSelection().selectAllChildren(body);
        toast('선택된 글을 복사해 주세요.');
      }
      return;
    }
    if (action === 'course') { cid = el.value; start = ''; }
    else if (action === 'period') start = el.value;
    else if (action === 'monthly' || action === 'total') {
      if (action === 'monthly') {
        const selected = el.closest('.assessment-report').querySelector('[data-rp-course]')?.value;
        if (selected && cid !== selected) { cid = selected; start = ''; }
      }
      monthly = action === 'monthly';
    } else return;
    const root = el.closest('dialog') || el.ownerDocument;
    redraw();
    root?.querySelector('.assessment-report [data-mr="'+action+'"]')?.focus({preventScroll:true});
  }
  return { view, handle, reset };
}
