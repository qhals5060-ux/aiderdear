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

const icons = {
  trend: '<path d="M3 4v16h18M6 15l4-5 4 3 6-8M15 5h5v5"/>',
  pen: '<path d="m4 16 13-13a2 2 0 0 1 3 3L7 19l-4 1zM14 6l4 4M12 20h9"/>',
  history: '<path d="M3 6v5h5M3 11a9 9 0 1 1 1.5 6M12 7v5l3 2"/>',
  prev: '<path d="m15 6-6 6 6 6"/>',
  next: '<path d="m9 6 6 6-6 6"/>',
};
const symbol = (name) => `<svg width="18" height="18" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8">${icons[name]}</svg>`;
const heading = (icon, title, count) => `<div class="rp-h"><h3>${symbol(icon)}${title}</h3><span>${count}</span></div>`;
const mean = (values) => values.reduce((sum,v)=>sum+v,0)/values.length;
let nextChart = 0;

// Compare actual lessons in this window, never two different classes or
// the cumulative rate against a single test.
function changeCue(rows, value, unit) {
  if (rows.length < 2 || rows.some(row => row.courseId !== rows[0].courseId)) return '';
  const first = value(rows[0]), last = value(rows.at(-1));
  const change = Number((last-first).toFixed(1));
  const kind = last > first ? 'up' : last < first ? 'down' : 'same';
  const difference = change ? (change>0?'+':'') + change + unit
    : first === last ? '변동 없음' : '0.1'+unit+' 미만';
  const format = unit === '점' ? v => v.toFixed(1)+'점' : percent;
  return `<div class="rp-change" title="${day(rows[0].date)} ${format(first)} → ${day(rows.at(-1).date)} ${format(last)}">
    <span>첫 평가 대비</span><b class="rp-${kind}">최근 ${difference}</b></div>`;
}

export function quizResult(v) {
  if (!v) return '—';
  return [v.basic != null && '기본 '+v.basic+'/10',v.advanced != null && '심화 '+v.advanced+'/10',
    `${v.correct}/${v.total} · ${percent(v.correct * 100 / v.total)}`].filter(Boolean).join(' · ');
}
const levelNames = {basic:'기본',advanced:'심화'};
function levelRows(rows,key) {
  return !Object.hasOwn(levelNames,key) ? rows : rows.filter(r=>Number.isInteger(r[key]))
    .map(r=>({date:r.date,courseId:r.courseId,correct:r[key],total:10,rate:10*r[key]}));
}
function plotLine(rows, names, index) {
  const gradient = 'rp-area-' + (++nextChart);
  const n = rows.length, pos = index ?? n - 1;
  const start = Math.max(0, Math.min(n-lineCount, pos-3));
  const view = rows.slice(start, start+lineCount);
  const selected = rows[pos];
  const points = view.map((r,i) => ({
    x: view.length === 1 ? 196 : 46 + i*300/(view.length-1),
    y: 167 - 1.4*r.rate, r, id:start+i,
  }));
  const grid = [0,25,50,75,100].map((v) => `<g transform="translate(0 ${167-v*1.4})">
    <path d="M36 0H360" stroke="#dae4f3" stroke-dasharray="${v ? '3 4' : 'none'}"/>
    <text x="29" y="4" text-anchor="end">${v}%</text></g>`).join('');
  const path = points.map(({x,y})=>x+','+y).join(' ');
  const marks = points.map(({x,y,r,id})=> `<g>
    <text x="${x}" y="189">${short(r.date)}</text>
    <text class="rp-value${id===pos?' rp-active':''}" x="${x}" y="${y-12}">${Number(r.rate.toFixed(1))}</text>
    ${id===pos ? `<circle cx="${x}" cy="${y}" r="10" fill="#2163cc" opacity=".13"/>` : ''}
    <circle cx="${x}" cy="${y}" r="${id===pos ? 5.6 : 4}" fill="${id===pos ? '#2163cc' : '#fff'}" stroke="${id===pos ? '#fff' : '#2163cc'}" stroke-width="2"/>
    <circle data-point="${id}" role="button" tabindex="0" aria-label="${label(r,names)} ${quizResult(r)}" aria-pressed="${id===pos}" cx="${x}" cy="${y}" r="17" fill="transparent"><title>${label(r,names)} · ${quizResult(r)}</title></circle>
  </g>`).join('');
  return `<svg class="rp-line" viewBox="0 0 374 200" role="group" aria-label="수업별 어휘 정답률">${grid}
    ${points.length>1 ? `<defs><linearGradient id="${gradient}" x1="0" y1="27" x2="0" y2="167" gradientUnits="userSpaceOnUse">
      <stop stop-color="#4285f5" stop-opacity=".26"/><stop offset="1" stop-color="#4285f5" stop-opacity=".02"/>
    </linearGradient></defs>
    <polygon points="${points[0].x},167 ${path} ${points.at(-1).x},167" fill="url(#${gradient})"/>
    <polyline points="${path}" stroke="#2163cc" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`:''}
    <path d="M${points[pos-start].x} ${points[pos-start].y}V167" stroke="#2163cc" opacity=".5" stroke-dasharray="3 3"/>
    ${marks}</svg>
    <div class="rp-pick"><button type="button" data-point="${pos-1}" aria-label="이전 어휘 평가" ${pos===0?'disabled':''}>${symbol('prev')}</button>
    <span aria-live="polite">${label(selected,names)} <b>${quizResult(selected)}</b></span>
    <button type="button" data-point="${pos+1}" aria-label="다음 어휘 평가" ${pos===n-1?'disabled':''}>${symbol('next')}</button></div>`;
}
function vocabCard(summary, names, level='') {
  const v = levelRows(summary.vocabulary,level);
  const total=v.reduce((acc,r)=>acc+r.total,0);
  const correct=v.reduce((acc,r)=>acc+r.correct,0);
  const rate = total ? correct*100/total : 0;
  const levels = Object.keys(levelNames).filter(k=>summary.vocabulary.some(r=>r[k]!=null));
  const choice = levels.length ? `<div class="rp-levels" role="group" aria-label="어휘 시험 종류">
    ${['',...levels].map(k=>{
      const rows = levelRows(summary.vocabulary,k);
      const n=rows.reduce((sum,r)=>sum+r.correct,0),m=rows.reduce((sum,r)=>sum+r.total,0);
      return `<button type="button" data-rp-level="${k}" aria-pressed="${k===level}">${levelNames[k] || '전체'} <b>${n}/${m}</b></button>`;
    }).join('')}</div>` : '';
  return `<section class="rp-card rp-vocab">${heading('trend','어휘 정답률',v.length+'회')}
    ${!v.length ? noData('어휘') : `<div class="rp-summary"><div><strong>${percent(rate)}</strong>
    <span>누적 정답률</span><small>${total.toLocaleString('ko-KR')}문제 중 ${correct.toLocaleString('ko-KR')}개 정답</small></div>
    ${changeCue(v,r=>r.rate,'%p')}</div>
    ${choice}<div class="rp-chart" data-rp-line>${plotLine(v,names)}</div>`}</section>`;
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
    `<polygon points="${vertices(writingLabels.map(()=>v))}" fill="${v%2?'#f4f8ff':'white'}" stroke="#d0def1"/>`).join('');
  const axes = writingLabels.map((s,i)=>{
    const [x,y]=radarLabels[i];
    return `<path stroke="#d6e0ef" d="M170,117L${point(i,5)}"/>
      <text x="${x}" y="${y}" text-anchor="${i===1?'start':i===4?'end':'middle'}">${s}</text>`;
  }).join('');
  const selectedMarks = selected.map((v,i)=>{
    const [x,y]=point(i,v);
    return `<circle cx="${x}" cy="${y}" r="4.5" fill="#2163cc" stroke="white" stroke-width="1.6"/>`;
  }).join('');
  return `<svg class="rp-radar" viewBox="0 0 340 225" role="img" aria-label="작문 다섯 항목 비교, 각 5점 만점">
    ${rings}${axes}
    <polygon points="${vertices(selected)}" fill="#3479e5" fill-opacity=".17" stroke="#2163cc" stroke-width="2.6" stroke-linejoin="round"/>
    <polygon points="${vertices(averages)}" fill="none" stroke="#078476" stroke-width="2.1" stroke-dasharray="5 4" stroke-linejoin="round"/>
    ${selectedMarks}</svg>
    <table class="rp-values" aria-label="작문 세부 점수"><thead><tr><th>평가 항목</th><th>선택일</th><th>평균</th></tr></thead>
    <tbody>${writingLabels.map((name,i)=>`<tr><th>${name}</th><td>${selected[i]}</td><td>${averages[i].toFixed(1)}</td></tr>`).join('')}</tbody></table>`;
}
function writingCard(summary,names) {
  const w=summary.writing;
  return `<section class="rp-card">${heading('pen','작문 평가',w.length+'회')}
    ${!w.length ? noData('작문') : `<div class="rp-writing-summary"><div><strong>${mean(summary.averages).toFixed(1)}점</strong>
      <span>누적 평균</span><small>5개 항목 · 각 5점 만점</small></div>
      ${changeCue(w,r=>mean(r.scores),'점')}</div>
    <div class="rp-radar-wrap" data-rp-radar>${plotRadar(summary,w.length-1)}</div>
    <div class="rp-legend"><span>선택한 수업</span><span>누적 평균</span>
    <select aria-label="비교할 작문 수업일" data-rp-writing>${w.map((r,i)=>`<option value="${i}" ${i===w.length-1?'selected':''}>${label(r,names)}</option>`).reverse().join('')}</select></div>
    `}</section>`;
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
  return `<section class="rp-card rp-history">${heading('history','수업별 평가',entries.length+'건')}
    <div class="rp-rows${teacher?' rp-manage':''}">${[...entries].reverse().map(row).join('')}</div>
    ${entries.length>8?'<button type="button" class="btn ghost small" data-rp-more>더 보기</button>':''}</section>`;
}
function subset(records, cid, count) {
  const items=records.filter((r)=> !cid || r.courseId===cid);
  return count ? items.slice(-count) : items;
}
function content({records,courses,teacher,period},cid='',count=0) {
  const items=subset(records,cid,count);
  const names=new Map(courses.map(c=>[c.id,c.title]));
  if (!items.length) return `<div class="rp-card rp-empty"><strong>${teacher?'첫 평가를 기록해 보세요.':'아직 공유된 평가가 없습니다.'}</strong>
    <p>${teacher?'어휘 정답 수나 작문 점수를 저장하면 그래프가 표시됩니다.':'강사가 공개한 어휘와 작문 평가가 여기에 표시됩니다.'}</p></div>`;
  const summary=summarizeAssessments(items);
  return `<div class="rp-grid">${vocabCard(summary,names)}${writingCard(summary,names)}</div>${period ? '' : history(items,names,teacher)}`;
}

// Store only displayable numeric fields in the filter data. Never serialize lesson text or notes.
export function reportView({records=[],courses=[],teacher=false,courseId='',date='',menu='',period=false}) {
  const sorted=[];
  for(const r of records) {
    const assessment=teacher?r.assessment:sharedAssessment(r.assessment);
    if (assessment) sorted.push({date:r.date,courseId:r.courseId,assessment});
  }
  sorted.sort((a,b)=>a.date.localeCompare(b.date)||a.courseId.localeCompare(b.courseId));
  const options=courses.map(({id,title})=>({id,title}));
  const state={records:sorted,courses:options,teacher,period};
  if (period) return !sorted.length ? '' :
    `<section class="assessment-report mr-scores" aria-label="4주간 평가" data-review="${esc(JSON.stringify(state))}">${content(state)}</section>`;
  const filter=options.length>1?`<select data-rp-course aria-label="리포트 강좌"><option value="">전체 강좌</option>${options.map(c=>option(c.title,c.id,'')).join('')}</select>`:'';
  return `<section class="assessment-report" data-review="${esc(JSON.stringify(state))}">
    <div class="rp-toolbar">${menu || '<h2>학습 리포트</h2>'}
    ${teacher?`<button type="button" class="btn primary small" data-action="assess" data-date="${esc(date)}" data-course="${esc(courseId)}">+ 평가 입력</button>`:''}
    <div class="rp-filters">${filter}<select data-rp-count aria-label="리포트 조회 범위">
    <option value="0">전체 기간</option>${[4,8,12].map(n=>option('최근 '+n+'회',n,0)).join('')}</select></div></div>
    <div data-rp-result>${content(state)}</div></section>`;
}

export function handleReportEvent(e) {
  const el=e.target.closest('[data-rp-course],[data-rp-count],[data-point],[data-rp-writing],[data-rp-more],[data-rp-level]');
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
  const count=Number(root.querySelector('[data-rp-count]')?.value || 0);
  if(el.hasAttribute('data-rp-level')){
    const level=el.dataset.rpLevel;
    const rows=summarizeAssessments(subset(state.records,cid,count));
    const names=new Map(state.courses.map(c=>[c.id,c.title]));
    el.closest('.rp-vocab').outerHTML=vocabCard(rows,names,level);
    root.querySelector('[data-rp-level][aria-pressed=true]')?.focus({preventScroll:true});
    return;
  }
  if(el.hasAttribute('data-rp-writing')||el.hasAttribute('data-point')){
    const summary=summarizeAssessments(subset(state.records,cid,count));
    if(el.hasAttribute('data-rp-writing')){
      root.querySelector('[data-rp-radar]').innerHTML=plotRadar(summary,Number(el.value));
    } else {
      const index=Number(el.dataset.point);
      const vocabulary=levelRows(summary.vocabulary,root.querySelector('[data-rp-level][aria-pressed=true]')?.dataset.rpLevel);
      if(!vocabulary[index]) return;
      const line=root.querySelector('[data-rp-line]');
      line.innerHTML=plotLine(vocabulary,new Map(state.courses.map(c=>[c.id,c.title])),index);
      if (e.type==='keydown'||e.detail===0) line.querySelector('circle[data-point="'+index+'"]')?.focus({preventScroll:true});
    }
  } else {
    const add=root.querySelector('[data-action="assess"]');
    if(add && cid) add.dataset.course=cid;
    root.querySelector('[data-rp-result]').innerHTML=content(state,cid,count);
  }
}
