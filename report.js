import { sharedAssessment, summarizeAssessments, writingLabels } from './assessments.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;',
})[c]);
const percent = (rate) => Number(rate.toFixed(1)) + '%';
const day = (date) => esc(date.replaceAll('-', '.'));
const short = (date) => Number(date.slice(5, 7)) + '/' + Number(date.slice(8));
const label = (row, names) => day(row.date) + ' · ' + esc(names.get(row.courseId) || '이전 강좌');
const lineCount = 8;
const noData = (item) => `<p class="rp-blank">${item} 평가 기록이 없습니다.</p>`;
const option = (title, value, selected) =>
  `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(title)}</option>`;

export function quizResult(v) {
  return v ? `${v.correct}/${v.total} · ${percent(v.correct * 100 / v.total)}` : '—';
}
function plotLine(rows, names, index) {
  const n = rows.length, pos = index ?? n - 1;
  const start = Math.max(0, Math.min(n-lineCount, pos-3));
  const view = rows.slice(start, start+lineCount);
  const selected = rows[pos];
  const points = view.map((r,i) => ({
    x: view.length === 1 ? 196 : 46 + i*300/(view.length-1),
    y: 167 - 1.4*r.rate, r, id:start+i,
  }));
  const grid = [0,25,50,75,100].map((v) => `<g transform="translate(0 ${167-v*1.4})">
    <path d="M36 0H356" stroke="#dfe7f2" stroke-dasharray="${v ? '3 3' : 'none'}"/>
    <text x="29" y="4" text-anchor="end">${v}%</text></g>`).join('');
  const path = points.map(({x,y})=>x+','+y).join(' ');
  const marks = points.map(({x,y,r,id})=> `<g>
    <text x="${x}" y="189">${short(r.date)}</text>
    <text class="rp-value" x="${x}" y="${y-11}">${Number(r.rate.toFixed(1))}</text>
    <circle cx="${x}" cy="${y}" r="${id===pos ? 5 : 3.6}" fill="${id===pos ? '#2460bc' : '#fff'}" stroke="#2866c3" stroke-width="2"/>
    <circle data-point="${id}" role="button" tabindex="0" aria-label="${label(r,names)} ${quizResult(r)}" aria-pressed="${id===pos}" cx="${x}" cy="${y}" r="17" fill="transparent"><title>${label(r,names)} · ${quizResult(r)}</title></circle>
  </g>`).join('');
  return `<svg class="rp-line" viewBox="0 0 374 200" role="group" aria-label="수업별 어휘 정답률">${grid}
    ${points.length>1 ? `<polygon points="${points[0].x},167 ${path} ${points.at(-1).x},167" fill="#357be5" opacity=".09"/>
    <polyline points="${path}" stroke="#2866c3" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`:''}
    ${marks}</svg>
    <div class="rp-pick"><button type="button" data-point="${pos-1}" aria-label="이전 어휘 평가" ${pos===0?'disabled':''}>‹</button>
    <span aria-live="polite">${label(selected,names)} <b>${quizResult(selected)}</b></span>
    <button type="button" data-point="${pos+1}" aria-label="다음 어휘 평가" ${pos===n-1?'disabled':''}>›</button></div>`;
}
function vocabCard(summary, names) {
  const {vocabulary:v,rate}=summary;
  const total=v.reduce((acc,r)=>acc+r.total,0);
  const correct=v.reduce((acc,r)=>acc+r.correct,0);
  return `<section class="rp-card"><div class="rp-h"><h3>어휘 정답률</h3><span>${v.length}회</span></div>
    ${!v.length ? noData('어휘') : `<div class="rp-summary"><strong>${percent(rate)}</strong>
    <span>누적 정답률</span><span>${total.toLocaleString('ko-KR')}문제 중 ${correct.toLocaleString('ko-KR')}개 정답</span></div>
    <div class="rp-chart" data-rp-line>${plotLine(v,names)}</div>`}</section>`;
}

const point = (i,value) => {
  const angle = i*2*Math.PI/5 - Math.PI/2;
  return [170+88*Math.cos(angle)*value/5,117+88*Math.sin(angle)*value/5].map(n=>+n.toFixed(2));
};
const vertices = (values) => values.map((v,i)=>point(i,v).join(',')).join(' ');
const radarLabels = [[170,16],[263,91],[230,213],[110,213],[77,91]];
function plotRadar(summary, index) {
  const {averages,writing}=summary, selected=writing[index].scores;
  const rings = [5,4,3,2,1].map(v=>
    `<polygon points="${vertices(writingLabels.map(()=>v))}" fill="${v%2?'#f6f9fe':'white'}" stroke="#dbe4f1"/>`).join('');
  const axes = writingLabels.map((s,i)=>{
    const [x,y]=radarLabels[i];
    return `<path stroke="#d6e0ef" d="M170,117L${point(i,5)}"/>
      <text x="${x}" y="${y}" text-anchor="${i===1?'start':i===4?'end':'middle'}">${s}</text>`;
  }).join('');
  const selectedMarks = selected.map((v,i)=>{
    const [x,y]=point(i,v);
    return `<circle cx="${x}" cy="${y}" r="3.5" fill="#1763b8" stroke="white" stroke-width="1.2"/>`;
  }).join('');
  return `<svg class="rp-radar" viewBox="0 0 340 225" role="img" aria-label="작문 다섯 항목 비교, 각 5점 만점">
    ${rings}${axes}
    <polygon points="${vertices(selected)}" fill="#3180df" fill-opacity=".16" stroke="#1763b8" stroke-width="2.3"/>
    <polygon points="${vertices(averages)}" fill="none" stroke="#0f877a" stroke-width="2" stroke-dasharray="5 4"/>
    ${selectedMarks}</svg>
    <table class="rp-values" aria-label="작문 세부 점수"><thead><tr><th>평가 항목</th><th>선택일</th><th>평균</th></tr></thead>
    <tbody>${writingLabels.map((name,i)=>`<tr><th>${name}</th><td>${selected[i]}</td><td>${averages[i].toFixed(1)}</td></tr>`).join('')}</tbody></table>`;
}
function writingCard(summary,names) {
  const w=summary.writing;
  return `<section class="rp-card"><div class="rp-h"><h3>작문 평가</h3><span>5점 만점 · ${w.length}회</span></div>
    ${!w.length ? noData('작문') : `<div class="rp-legend"><span>선택한 수업</span><span>누적 평균</span>
    <select aria-label="비교할 작문 수업일" data-rp-writing>${w.map((r,i)=>`<option value="${i}" ${i===w.length-1?'selected':''}>${label(r,names)}</option>`).reverse().join('')}</select></div>
    <div class="rp-radar-wrap" data-rp-radar>${plotRadar(summary,w.length-1)}</div>`}</section>`;
}
function history(entries, names, teacher) {
  if (!entries.length) return '';
  const row = ({date,courseId,assessment:a},i) => `<div class="rp-row" ${i>=8?'hidden':''}>
    <span><b>${day(date)}</b><small>${esc(names.get(courseId)||'이전 강좌')}</small></span>
    <span><small>어휘</small>${quizResult(a.vocabulary)}</span>
    <span><small>작문 평균</small>${a.writing ? (a.writing.reduce((t,n)=>t+n,0)/5).toFixed(1)+' / 5' : '—'}</span>
    ${teacher?`<span class="rp-visibility ${a.shared?'rp-shared':''}">${a.shared?'공개':'비공개'}</span>
      <button type="button" class="btn secondary small" data-action="assess" data-date="${esc(date)}" data-course="${esc(courseId)}" aria-label="${day(date)} 평가 수정">수정</button>`:''}
    </div>`;
  return `<section class="rp-card rp-history"><div class="rp-h"><h3>수업별 평가</h3><span>${entries.length}건</span></div>
    <div class="rp-rows${teacher?' rp-manage':''}">${[...entries].reverse().map(row).join('')}</div>
    ${entries.length>8?'<button type="button" class="btn ghost small" data-rp-more>더 보기</button>':''}</section>`;
}
function subset(records, cid, count) {
  const items=records.filter((r)=> !cid || r.courseId===cid);
  return count ? items.slice(-count) : items;
}
function content({records,courses,teacher},cid='',count=0) {
  const items=subset(records,cid,count);
  const names=new Map(courses.map(c=>[c.id,c.title]));
  if (!items.length) return `<div class="rp-card rp-empty"><strong>${teacher?'첫 평가를 기록해 보세요.':'아직 공유된 평가가 없습니다.'}</strong>
    <p>${teacher?'어휘 정답 수나 작문 점수를 저장하면 그래프가 표시됩니다.':'강사가 공개한 어휘와 작문 평가가 여기에 표시됩니다.'}</p></div>`;
  const summary=summarizeAssessments(items);
  return `<div class="rp-grid">${vocabCard(summary,names)}${writingCard(summary,names)}</div>${history(items,names,teacher)}`;
}

// Store only displayable numeric fields in the filter data. Never serialize lesson text or notes.
export function reportView({records=[],courses=[],teacher=false,courseId='',date=''}) {
  const sorted=[];
  for(const r of records) {
    const assessment=teacher?r.assessment:sharedAssessment(r.assessment);
    if (assessment) sorted.push({date:r.date,courseId:r.courseId,assessment});
  }
  sorted.sort((a,b)=>a.date.localeCompare(b.date)||a.courseId.localeCompare(b.courseId));
  const options=courses.map(({id,title})=>({id,title}));
  const state={records:sorted,courses:options,teacher};
  const filter=options.length>1?`<select data-rp-course aria-label="리포트 강좌"><option value="">전체 강좌</option>${options.map(c=>option(c.title,c.id,'')).join('')}</select>`:'';
  return `<section class="assessment-report" data-review="${esc(JSON.stringify(state))}">
    <div class="rp-toolbar"><h2>학습 리포트</h2>
    ${teacher?`<button type="button" class="btn primary small" data-action="assess" data-date="${esc(date)}" data-course="${esc(courseId)}">+ 평가 입력</button>`:''}
    <div class="rp-filters">${filter}<select data-rp-count aria-label="리포트 조회 범위">
    <option value="0">전체 기간</option>${[4,8,12].map(n=>option('최근 '+n+'회',n,0)).join('')}</select></div></div>
    <div data-rp-result>${content(state)}</div></section>`;
}

export function handleReportEvent(e) {
  const el=e.target.closest('[data-rp-course],[data-rp-count],[data-point],[data-rp-writing],[data-rp-more]');
  const root=el?.closest('.assessment-report');
  if(!root || el.matches('select') !== (e.type==='change')) return;
  if(e.type==='keydown'){
    if(!el.matches('circle')||!['Enter',' '].includes(e.key)) return;
    e.preventDefault();
  }
  if(el.hasAttribute('data-rp-more')){
    const hidden=[...root.querySelectorAll('.rp-row[hidden]')];
    hidden.slice(0,12).forEach(row=>row.hidden=false);
    if(hidden.length<=12) el.remove();
    return;
  }
  const state=JSON.parse(root.dataset.review);
  const cid=root.querySelector('[data-rp-course]')?.value || '';
  const count=Number(root.querySelector('[data-rp-count]').value);
  if(el.hasAttribute('data-rp-writing')||el.hasAttribute('data-point')){
    const summary=summarizeAssessments(subset(state.records,cid,count));
    if(el.hasAttribute('data-rp-writing')){
      root.querySelector('[data-rp-radar]').innerHTML=plotRadar(summary,Number(el.value));
    } else {
      const index=Number(el.dataset.point);
      if(!summary.vocabulary[index]) return;
      const line=root.querySelector('[data-rp-line]');
      line.innerHTML=plotLine(summary.vocabulary,new Map(state.courses.map(c=>[c.id,c.title])),index);
      if (e.type==='keydown'||e.detail===0) line.querySelector('circle[data-point="'+index+'"]')?.focus({preventScroll:true});
    }
  } else {
    const add=root.querySelector('[data-action="assess"]');
    if(add && cid) add.dataset.course=cid;
    root.querySelector('[data-rp-result]').innerHTML=content(state,cid,count);
  }
}
