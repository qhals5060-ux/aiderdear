import { reportView } from './report.js';
import { monthlyPeriods, monthFiles } from './monthly-data.js';
import { attachmentDate } from './academy-domain.js';
import { monthlyText } from './monthly-text.js';
import { sharedAssessment } from './assessments.js';
import { monthlySummary, downloadMonthly } from './monthly-pdf.js';

// Numeric cards use the same lesson and scoring conventions as the PDF.
const metricIcons = [
  '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-12 5 2 2 4-4"/>',
  '<rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 4V3h6v3H9zM9 13l2 2 4-4"/>',
  '<path d="M12 6c-2-2-6-2-10-1v14c4-1 8-1 10 1 2-2 6-2 10-1V5c-4-1-8-1-10 1Zm0 0v14"/>',
  '<path d="m4 16 12-12a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4M4 16l4 4M13 20h8"/>',
];
function indicators(model, scores, teacher) {
  const {metrics} = monthlySummary({lessons:model.lessons,records:scores},teacher);
  if (!metrics.some(m=>m.value != null)) return '';
  return `<section class="mr-stats">
    <h4>월간 학습 현황</h4>
    <div class="mr-stat-grid">${metrics.map(({title,value,unit,ratio},i)=>`<div class="mr-stat">
      <span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true">${metricIcons[i]}</svg>${title}</span>
      <div><b>${value ?? '—'}</b>${unit || ''}</div>
      <div class="mr-meter" aria-hidden="true"><i style="width:${Math.round(100*(ratio||0))}%"></i></div>
    </div>`).join('')}</div>
  </section>`;
}

function narrative(text,esc) {
  const paragraphs = text.trim().split(/\n(?=\[[^\]\n]{1,24}\][ \t]*\n)/);
  return `<div class="mr-body">${paragraphs.map((part,i) => {
    const match = part.trim().match(/^\[([^\]\n]{1,24})\][ \t]*\n/);
    const title = match ? match[1] : '학습 총평';
    return `<section class="mr-topic">
      <h4><span aria-hidden="true">${String(i+1).padStart(2,'0')}</span>${esc(title)}</h4>
      <p>${esc(part.trim().slice(match?.[0].length || 0).trim())}</p></section>`;
  }).join('')}</div>`;
}

function filesFor(props, course, period, esc) {
  if (props.staff) return period.files || '';
  const files = props.teacher
    ? monthFiles(props.student,course.id,period,props.records,props.attachments)
    : (props.attachments || []).filter(f => Array.isArray(period.fileIds) ? period.fileIds.includes(f.id)
        : attachmentDate(f) >= period.startDate && attachmentDate(f) <= period.endDate);
  return files.map(file => `<button type="button" class="mr-file"
    data-action="${props.teacher?'attachment-open':'family-download'}" data-id="${esc(file.id)}"
    aria-label="${esc(file.name)} 내려받기"><span>${esc(attachmentDate(file).slice(5).replace('-','.'))}</span>
    <strong>${esc(file.name)}</strong><svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/></svg></button>`).join('');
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
    const keyFor = p => props.staff ? p.startDate + '/' + p.startWeek : p.startDate;
    const period = periods.find(p => keyFor(p) === start) || periods.find(p => p.entries?.length) || periods[0];
    start = period ? keyFor(period) : '';
    const controls = `<div class="rp-toolbar">${menu()}<div class="rp-filters">
      ${available.length > 1 ? `<select data-mr="course" aria-label="월간 리포트 강좌">${available.map(c=>option(c.id,c.title,c.id===cid)).join('')}</select>` : ''}
      ${period ? `<select data-mr="period" aria-label="월간 리포트 기간">${periods.map(p =>
        option(keyFor(p),periodName(p) + ' · ' + p.startDate.replaceAll('-','.') + (props.staff && p.published ? ' · 공개본' : ''),p===period)).join('')}</select>` : ''}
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
    const scores = teacher ? period.records : props.staff && period.published ? (period.records || []) :
      records.filter(r => r.courseId === cid &&
      (props.staff && period.scoreDates ? period.scoreDates.includes(r.date) :
        r.date >= period.startDate && r.date <= period.endDate));
    const summary = reportView({records:scores, courses:[course], teacher, period:true});
    const lessons = teacher ? period.records : props.staff ? period.lessons || [] :
      (props.lessons || []).filter(l=>l.courseId === cid && l.date >= period.startDate && l.date <= period.endDate);
    documentData = {studentName:student.name, courseTitle:course.title, text,
      lessons:lessons.map(({date,attendance,homework,exam})=>({date,attendance,homework,exam})),
      startWeek:period.startWeek, startDate:period.startDate, endDate:period.endDate,
      records:scores.flatMap(({date,assessment})=>{
        const score = sharedAssessment(assessment);
        return score ? [{date,courseId:course.id,assessment:score}] : [];
      })};
    const files = filesFor(props, course, period, esc);
    const insight = text?.match(/(?:^|\n)\[(?:성장과 변화|관찰된 강점)\]\s*([^\n]+)/)?.[1]
      .split(/(?<=[.!?])\s+/).filter(s=>s.length >= 20 && s.length <= 100).at(-1)
      ?.replace(/^(?:이후에는|이후에|이에|그런데|그리고)\s+/, '');
    const status = shared ? '학부모 공개' : saved && !stale ? '비공개' : '검토 전';
    const body = text ? narrative(text,esc) :
      `<p class="mr-missing">${canWrite ? '학습 관찰 문장을 찾지 못했습니다. 편집에서 직접 작성할 수 있습니다.' :
        '이 기간에 전달 완료한 피드백이 없습니다.'}</p>`;
    return shell(`<article class="rp-card mr-card">
      <div class="mr-actions">
        ${teacher && (text || saved) ? `<div class="mr-source"><span class="rp-visibility ${shared ? 'rp-shared' : ''}">${status}</span>전달한 피드백 ${period.entries.length}건</div>` : ''}
        ${props.staff ? period.published
          ? '<span class="mr-source"><span class="rp-visibility rp-shared">학부모 공개본</span>강사가 공개한 최종본</span>'
          : '<span class="mr-source">공유된 수업 기록으로 작성한 초안</span>' : ''}
        ${saved ? button('delete','저장본 삭제','ghost') : ''}
        ${text ? button('copy','글 복사','ghost') : ''}
        ${text || documentData.records.length ? button('pdf','<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/></svg>PDF 다운로드',teacher?'secondary':'primary') : ''}
        ${canWrite ? button('edit', saved && !stale ? '편집 · 공개 설정' : '검토하고 저장','primary') : ''}
      </div>
      <div class="mr-paper">
        <header class="mr-heading">
          <div class="mr-mast"><img src="/munsayu.avif" width="800" height="172" alt="문해와 사유"><time>${range(period)}</time></div>
          <h3>${esc(student.name)} 학생의 성장 리포트</h3>
          <div class="mr-course"><b>${esc(course.title)}</b><span>${periodName(period)}</span></div>
        </header>
        ${stale ? '<p class="mr-warning">전달한 피드백이 바뀌어 이전 글의 공개를 중단했습니다. 새 초안을 확인한 뒤 저장해 주세요.</p>' : ''}
        ${insight ? `<section class="mr-insight"><h4><svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 3h12a4 4 0 0 1 4 4v7a4 4 0 0 1-4 4h-6l-6 4v-4a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Z"/><path stroke="white" stroke-dasharray="0 5" stroke-width="2.5" stroke-linecap="round" d="M7 11h11"/></svg>성장 한 줄 요약</h4><p>${esc(insight)}</p></section>` : ''}
        ${indicators(documentData,scores,teacher)}
        ${summary}
        ${teacher && scores.some(r=>r.assessment && !r.assessment.shared) ? '<p class="mr-private">PDF와 학부모·실무자 화면에는 공개한 점수만 표시됩니다.</p>' : ''}
        ${body}
        ${files ? `<div class="mr-files"><h4>첨삭 파일</h4><div>${files}</div></div>` : ''}
      </div>
    </article>`);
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
        <p>공개하면 실무자도 같은 글과 이 기간의 첨삭을 볼 수 있습니다. PDF에는 공개한 점수만 포함됩니다.</p>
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
