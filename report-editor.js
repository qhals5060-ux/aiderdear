import { validateAssessment, vocabularyLevels, writingLabels } from './assessments.js';

const textOf = (n) => n ?? '';
export function assessmentFromForm(form) {
  const correct = form.get('correct')?.trim() || '', total = form.get('total')?.trim() || '';
  const writing = writingLabels.map((_,i) => form.get('axis'+i));
  const a = { shared:form.has('shareAssessment') };
  const split = vocabularyLevels(form.get('basic'),form.get('advanced'));
  if (split) a.vocabulary = split;
  else if (correct || total) {
    if(!/^\d{1,4}$/.test(correct) || !/^\d{1,4}$/.test(total))
      throw Error('어휘 정답 수와 전체 문항 수를 모두 입력해 주세요.');
    a.vocabulary={correct:Number(correct),total:Number(total)};
  }
  if (writing.some(Boolean)) a.writing=writing.map(Number);
  return a.writing || a.vocabulary ? validateAssessment(a) : null;
}

function fields(a) {
  const v=a?.vocabulary, legacy=v && v.basic===undefined && v.advanced===undefined;
  return `<div class="ae-head"><strong>어휘 퀴즈</strong><output class="ae-rate" aria-live="polite"></output>
    <button type="button" data-clear="quiz">지우기</button></div>
    <div class="ae-quiz">
    ${legacy ? `<div class="ae-legacy"><input type="hidden" name="correct" value="${v.correct}"><input type="hidden" name="total" value="${v.total}">기존 점수 ${v.correct}/${v.total} · 새 점수를 입력하면 교체됩니다.</div>` : ''}
    ${[['basic','기본'],['advanced','심화']].map(([key,label])=>
      `<label>${label} 정답 수<span class="ae-level"><input type="text" inputmode="numeric" name="${key}" maxlength="2" value="${textOf(v?.[key])}" placeholder="미응시" autocomplete="off"><span>/ 10</span></span></label>`).join('')}</div>
    <div class="ae-head"><strong>작문 평가</strong><small>항목별 5점 만점</small><button type="button" data-clear="writing">지우기</button></div>
    <div class="ae-scores">${writingLabels.map((label,i)=>`<div role="radiogroup" aria-label="${label}"><span>${label}</span>
      ${[1,2,3,4,5].map(n=>`<label><input type="radio" name="axis${i}" value="${n}" aria-label="${label} ${n}점" ${a?.writing?.[i]===n?'checked':''}><span>${n}</span></label>`).join('')}</div>`).join('')}</div>
    <label class="ae-share"><input type="checkbox" name="shareAssessment" ${a?.shared?'checked':''}>학부모 리포트에 공개</label>
    <p class="ae-note">공개한 점수는 수업 알림과 공개한 월간 리포트에서 실무자도 볼 수 있습니다.</p>`;
}

export function openAssessment({s,courses,cid,date,find,save,openDialog,esc}) {
  const byId=new Map(courses.map(c=>[c.id,c]));
  const initial=byId.has(cid)?cid:s.courseIds[0];
  if(!byId.has(initial)) throw Error('강좌를 먼저 선택해 주세요.');
  let currentDay=date, currentCourse=initial, previous, dirty=false;
  const body=`<div class="ae-edit span-2">
    <div class="ae-context"><label>강좌<select name="courseId">${courses.map(c=>
      `<option value="${esc(c.id)}" ${c.id===initial?'selected':''}>${esc(c.title)}</option>`).join('')}</select></label>
    <label>수업일<input type="date" name="date" value="${esc(date)}" required></label></div>
    <div class="ae-fields"></div></div>`;
  openDialog(s.name+' · 어휘와 작문 평가',body,async(form)=>{
    if(form.get('courseId')!==currentCourse || form.get('date')!==currentDay || !currentDay)
      throw Error('강좌와 수업일을 확인해 주세요.');
    const value=assessmentFromForm(form);
    if(!value && !previous) throw Error('어휘나 작문 중 하나 이상 입력해 주세요.');
    if(!value && !window.confirm('이 수업의 어휘·작문 평가를 삭제할까요? 출결과 피드백은 유지됩니다.')) return {stayOpen:true};
    if(JSON.stringify(previous)!==JSON.stringify(find(currentCourse,currentDay))) throw Error('평가가 바뀌었습니다. 창을 닫고 다시 열어 주세요.');
    await save(currentCourse,currentDay,value);
  });
  const root=document.querySelector('#dialog-body .ae-edit');
  if(!root) return;
  const content=root.querySelector('.ae-fields');
  const lesson=root.querySelector('[name="date"]'), course=root.querySelector('[name="courseId"]');
  function showRate(){
    document.querySelector('#dialog-error').hidden=true;
    const output=root.querySelector('.ae-rate');
    try {
      const v=vocabularyLevels(root.querySelector('[name="basic"]').value,root.querySelector('[name="advanced"]').value);
      output.textContent=v ? v.correct+'/'+v.total+' · '+Number((v.correct*100/v.total).toFixed(1))+'%' : '';
    } catch { output.textContent='각 0~10개'; }
  }
  function load(){
    currentDay=lesson.value;
    currentCourse=course.value;
    previous=find(currentCourse,currentDay);
    content.innerHTML=fields(previous);
    dirty=false;
    showRate();
  }
  root.querySelector('.ae-context').addEventListener('change',()=>{
    if(currentDay===lesson.value&&currentCourse===course.value) return;
    if(dirty&&!window.confirm('저장하지 않은 점수가 있습니다. 다른 수업을 열까요?')){
      lesson.value=currentDay;
      course.value=currentCourse;
      return;
    }
    load();
  });
  content.addEventListener('input',()=>{ dirty=true; showRate(); });
  content.addEventListener('click',e=>{
    const clear=e.target.closest('[data-clear]');
    if(!clear) return;
    if(clear.dataset.clear==='writing') content.querySelectorAll('[type=radio]').forEach(n=>n.checked=false);
    else {
      content.querySelector('.ae-legacy')?.remove();
      content.querySelectorAll('.ae-quiz input').forEach(n=>n.value='');
    }
    dirty=true;
    showRate();
  });
  load();
}
