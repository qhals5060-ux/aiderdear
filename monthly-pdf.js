import { sharedAssessment, summarizeAssessments, writingLabels } from './assessments.js';
import { attendanceLabels } from './academy-domain.js';

const width = 800, height = 1131, density = 2.5, margin = 54, inner = width - 2 * margin;
const navy = '#114e50', blue = '#225ce4', teal = '#129873', muted = '#536866', rule = '#dce8e4';
const gutter = 30, cardWidth = width - 2*gutter, gap = 12;
const font = (size, weight = 400) => weight + ' ' + size + 'px "Report Sans", Pretendard, SUIT, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
const rate = value => Number(value.toFixed(1)) + '%';
const date = value => value.replaceAll('-', '.');
const short = value => Number(value.slice(5, 7)) + '/' + Number(value.slice(8));

// Each JPEG is a PDF image XObject. Count bytes (including binary image data)
// rather than JS characters for PDF cross-reference offsets.
export function pdfFromPages(images) {
  const enc = new TextEncoder(), chunks = [], offsets = [0];
  let length = 0;
  function add(part) {
    const bytes = typeof part === 'string' ? enc.encode(part) : part;
    chunks.push(bytes);
    length += bytes.byteLength;
  }
  function object(id, content) {
    offsets[id] = length;
    add(id + ' 0 obj\n' + content);
  }
  add('%PDF-1.4\n');
  add(new Uint8Array([37, 226, 227, 207, 211, 10]));
  object(1, '<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  const kids = images.map((_, i) => (3 + i * 3) + ' 0 R').join(' ');
  object(2, '<< /Type /Pages /Count ' + images.length + ' /Kids [' + kids + '] >>\nendobj\n');
  images.forEach((image, i) => {
    const id = 3 + i * 3;
    const stream = 'q 595.28 0 0 841.89 0 0 cm /PageImage Do Q\n';
    object(id, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /PageImage ' +
      (id+1) + ' 0 R >> >> /Contents ' + (id+2) + ' 0 R >>\nendobj\n');
    object(id+1, '<< /Type /XObject /Subtype /Image /Width ' + Math.round(width*density) + ' /Height ' +
      Math.round(height*density) + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' +
      image.byteLength + ' >>\nstream\n');
    add(image);
    add('\nendstream\nendobj\n');
    object(id+2, '<< /Length ' + stream.length + ' >>\nstream\n' + stream + 'endstream\nendobj\n');
  });
  const xref = length;
  add('xref\n0 ' + offsets.length + '\n0000000000 65535 f \n');
  for (const offset of offsets.slice(1)) add(String(offset).padStart(10,'0') + ' 00000 n \n');
  add('trailer\n<< /Size ' + offsets.length + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
  return new Blob(chunks, { type:'application/pdf' });
}

// Wrap at the last fitting word boundary. Very long runs break only between
// graphemes, never between a Korean syllable and a following punctuation mark.
const graphemes = globalThis.Intl?.Segmenter && new Intl.Segmenter('ko', { granularity:'grapheme' });
function wrap(paragraph, measure) {
  if (measure(paragraph) <= inner) return [paragraph];
  const units = graphemes ? Array.from(graphemes.segment(paragraph), s=>s.segment) : [...paragraph];
  const lines = [];
  let start = 0;
  while (start < units.length) {
    let end = start, wordBreak = start;
    while (end < units.length && measure(units.slice(start,end+1).join('')) <= inner) {
      if (/\s/u.test(units[end])) wordBreak = end+1;
      end++;
    }
    if (end < units.length) {
      if (wordBreak > start && (wordBreak-start) > (end-start)/2) end=wordBreak;
      while (end > start+1 && (/^[.!?·,:;。，？！…%)\]〉》」』”’]/u.test(units[end]) ||
             /^[([〈《「『“‘]/u.test(units[end-1]))) end--;
    }
    end=Math.max(start+1,end);
    lines.push(units.slice(start,end).join(''));
    start=end;
  }
  return lines;
}

const lineHeight = 24, firstChartY = 316, chartHeight = 262;
export function layoutMonthly(text, measure, charts, showMetrics = true) {
  const parts = [];
  let current;
  if (text) for (const line of text.replace(/\r\n?/g,'\n').split('\n')) {
    const match = line.match(/^\[([^\]]{1,30})\]$/);
    if (match || !current) {
      current = { title:match?.[1] || '학습 총평', lines:[] };
      parts.push(current);
    }
    if (!match) current.lines.push(...wrap(line, measure));
  }
  const pages = [];
  let y, page;
  function newPage() {
    y = pages.length ? 116 : (!showMetrics && !charts ? 165 : firstChartY + (charts ? chartHeight + gap : 0));
    page = { blocks:[] };
    if (!pages.length && charts) page.charts = firstChartY;
    pages.push(page);
  }
  newPage();
  parts.forEach(({title,lines}, i) => {
    if (!lines.length) lines.push('');
    let continued = false;
    while (lines.length) {
      const available = () => Math.floor((1060 - y - 53) / lineHeight);
      if (available() < Math.min(2, lines.length)) newPage();
      let count = Math.min(lines.length, available());
      // Avoid an almost empty continuation page when the last line or
      // paragraph narrowly misses the bottom of a page.
      const remaining = lines.length - count;
      if (remaining > 0 && remaining < 6 && count >= 10) count -= 6 - remaining;
      else if (remaining === 1 && count > 2) count--;
      page.blocks.push({title, index:i+1, lines:lines.splice(0,count), y, continued});
      y += count * lineHeight + 53;
      if (lines.length) { newPage(); continued=true; }
    }
  });

  return pages;
}

// Reuse the same-origin academy wordmark when present. A locally drawn
// version of academy-icon.svg covers browsers without AVIF support.
function wordmark(ctx, label) {
  const logo = document.querySelector('img[src="/munsayu.avif"]');
  if (logo?.complete && logo.naturalWidth) {
    ctx.drawImage(logo, margin, 29, 145, 145 * logo.naturalHeight / logo.naturalWidth);
    return;
  }
  ctx.save();
  ctx.translate(margin-10,16);
  ctx.scale(.46,.46);
  ctx.strokeStyle=navy; ctx.lineWidth=4.5;
  ctx.stroke(new Path2D('M23 44v37a7 7 0 0 0 7 7h33l19-42 22 42H84 M61 72V48H30a6 6 0 0 1 0-12h31v5H31 M23 43v4 M83 88v-9'));
  ctx.fillStyle=navy;
  ctx.fill(new Path2D('M83 81c-7 0-10-3-10-9 6 0 10 4 10 9Zm0 0c0-8 4-12 12-12 0 8-4 12-12 12Z'));
  ctx.restore();
  label('문해와 사유',margin+45,52,19,navy,700);
}

// Assessment records and daily attendance may cover different lessons.
export function monthlySummary({ records = [], lessons = [] },includePrivate = false) {
  const scores = summarizeAssessments(includePrivate ? records : records.filter(r => sharedAssessment(r.assessment)));
  const attendance = lessons.filter(l => Object.hasOwn(attendanceLabels, l.attendance));
  const homework = lessons.filter(l => ['done','missing'].includes(l.homework));
  const attended = attendance.filter(l => l.attendance === 'present' || l.attendance === 'late').length;
  const done = homework.filter(l => l.homework === 'done').length;
  const mean = scores.averages && scores.averages.reduce((sum,n) => sum+n,0) / scores.averages.length;
  const ratio = (n,total) => total ? { value:String(n), unit:' / '+total+'회', ratio:n/total } : {};
  const metrics = [
    { title:'출석', ...ratio(attended,attendance.length) },
    { title:'과제 완료', ...ratio(done,homework.length) },
    { title:'어휘 정답률', color:blue, ...(scores.rate !== null && {
      value:String(Number(scores.rate.toFixed(1))), unit:'%', ratio:scores.rate/100,
    }) },
    { title:'작문 평균', ...(mean !== null && { value:mean.toFixed(1), unit:' / 5점', ratio:mean/5 }) },
  ];
  // Older quizzes have only an overall score. Count only explicit attempts
  // in each ten-question level, including attempts with zero correct answers.
  const levels = [];
  for (const [key,title] of [['basic','기본'],['advanced','심화']]) {
    const attempts = scores.vocabulary.filter(v=>Number.isInteger(v[key]));
    if (attempts.length) levels.push({
      title, correct:attempts.reduce((sum,v)=>sum+v[key],0), total:10*attempts.length,
    });
  }
  return { ...scores, metrics, levels };
}

function box(ctx,x,y,w,h,r,color,stroke) {
  const shape = new Path2D();
  shape.moveTo(x+r,y);
  shape.arcTo(x+w,y,x+w,y+h,r);
  shape.arcTo(x+w,y+h,x,y+h,r);
  shape.arcTo(x,y+h,x,y,r);
  shape.arcTo(x,y,x+w,y,r);
  shape.closePath();
  ctx.fillStyle = color;
  ctx.fill(shape);
  if (stroke) {
    ctx.strokeStyle=stroke;
    ctx.lineWidth=.9;
    ctx.stroke(shape);
  }
}

function paint(ctx, model, page, pageNo, pageCount, scores) {
  const label = (value,x,y,size,color=navy,weight=400,align='left',max=inner) => {
    ctx.font = font(size,weight);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(value,x,y,max);
  };
  const path = (points, stroke, fill, thickness=1) => {
    ctx.beginPath();
    points.forEach(([x,y],i)=> i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    if (fill) {ctx.closePath(); ctx.fillStyle=fill; ctx.fill();}
    if (stroke) {ctx.strokeStyle=stroke; ctx.lineWidth=thickness; ctx.stroke();}
  };
  const point = (x,y,r,color) => {
    ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fillStyle=color; ctx.fill();
  };
  ctx.fillStyle = '#f4f7f6'; ctx.fillRect(0,0,width,height);
  ctx.lineJoin='round'; ctx.lineCap='round';
  const period = model.startWeek + '~' + (model.startWeek+3) + '주차';
  const range = date(model.startDate) + ' – ' + date(model.endDate);
  const rightEdge=width-margin;
  const panel = (y,h,x=gutter,w=cardWidth) => box(ctx,x,y,w,h,17,'white','#e2ebe8');
  panel(17,pageNo === 1 ? 136 : 87);
  wordmark(ctx,label);
  label(range,rightEdge,50,14,muted,500,'right');
  if (pageNo === 1) {
    label(model.studentName+' 학생의 성장 리포트',margin,97,30,'#152f31',700,'left',inner);
    const badge=(value,x,color,bg)=>{
      ctx.font=font(14,600);
      const w=Math.min(468,ctx.measureText(value).width);
      box(ctx,x,111,w+22,26,6,bg);
      label(value,x+11,129,14,color,600,'left',w);
      return x+w+30;
    };
    const next=badge(model.courseTitle,margin,navy,'#e8f5f0');
    badge(period,next,muted,'#f1f4f4');
  }
  if (pageNo === 1 && scores.metrics.some(m=>m.value != null)) {
    panel(165,139);
    label('월간 학습 현황',margin,196,18,navy,700);
    const cellWidth=(inner-3*gap)/4;
    scores.metrics.forEach(({title,value='—',unit='',ratio,color=teal},i)=>{
      const x=margin+i*(cellWidth+gap);
      box(ctx,x,209,cellWidth,77,10,'#fff',rule);
      label(title,x+14,230,13,muted,600);
      label(value,x+14,260,25,'#152f31',700);
      const w=ctx.measureText(value).width;
      label(unit,x+17+w,259,14,muted,600);
      const track=cellWidth-28;
      box(ctx,x+14,271,track,4,2,'#ebf1ef');
      if (ratio>0) box(ctx,x+14,271,ratio*track,4,Math.min(2,ratio*track/2),color);
    });
  } else if (pageNo > 1) {
    label(model.studentName+'   ·   '+model.courseTitle,margin,86,15,navy,600,'left',490);
    label(period,rightEdge,86,14,teal,600,'right');
  }
  if (page.blocks.length) {
    const first=page.blocks[0], last=page.blocks.at(-1);
    panel(first.y,last.y-first.y+last.lines.length*lineHeight+53);
    for (const {title,index,lines,y,continued} of page.blocks) {
      if (y>first.y) path([[margin,y+3],[rightEdge,y+3]],rule);
      box(ctx,margin,y+15,25,23,7,'#e2f5ed');
      label(String(index).padStart(2,'0'),margin+12.5,y+31,12,navy,700,'center',21);
      label(title+(continued?'  ·  계속':''),margin+35,y+33,17,navy,700,'left',inner-35);
      lines.forEach((line,i)=>label(line,margin,y+60+lineHeight*i,16,'#233937'));
    }
  }
  if (page.charts) {
    const {vocabulary:v,writing:w,averages,levels} = scores;
    const y = page.charts, plotWidth = v.length && w.length ? (cardWidth-gap)/2 : cardWidth;
    const chartWidth = plotWidth-2*(margin-gutter);
    const chartTitle=(x,title,detail,color)=>{
      panel(y,chartHeight,x-(margin-gutter),plotWidth);
      label(title,x,y+33,17,navy,700);
      label(detail,x+chartWidth,y+32,13,color,600,'right',chartWidth-127);
    };
    if (v.length) {
      const x = margin;
      const total = v.reduce((n,r)=>n+r.total,0);
      const correct = v.reduce((n,r)=>n+r.correct,0);
      chartTitle(x,'어휘 정답률 변화',total+'문제 중 '+correct+'개 정답',blue);
      let chipX=x;
      for (const level of levels) {
        const text=level.title+'  '+level.correct+'/'+level.total;
        ctx.font=font(13,600);
        const chipWidth=Math.min((chartWidth-gap)/2,ctx.measureText(text).width+22);
        box(ctx,chipX,y+46,chipWidth,24,6,'#edf4ff');
        label(text,chipX+11,y+63,13,'#224da6',600,'left',chipWidth-22);
        chipX+=chipWidth+8;
      }
      const left=x+53,right=x+chartWidth-19;
      const py = n=>y+209-(levels.length ? 1.08 : 1.32)*n;
      for(const n of [0,25,50,75,100]) {
        label(n+'%',left-22,py(n)+4,11,muted,400,'right');
        path([[left-11,py(n)],[right+7,py(n)]],rule);
      }
      const points=v.map((r,i)=>[v.length===1 ? (left+right)/2 : left+(right-left)*i/(v.length-1),py(r.rate)]);
      if(v.length>1) {
        const area=ctx.createLinearGradient(0,py(100),0,py(0));
        area.addColorStop(0,'#225ce42c'); area.addColorStop(1,'#225ce403');
        path([...points,[right,py(0)],[left,py(0)]],null,area);
        path(points,blue,null,2.5);
      }
      const interval = Math.ceil((v.length-1)*50/(right-left)) || 1;
      points.forEach(([px,py],i)=>{
        point(px,py,4,blue);
        if(i!==v.length-1) point(px,py,1.8,'white');
        if (i===v.length-1 || (i%interval===0 && i+interval<v.length)) {
          label(short(v[i].date),px,y+237,12,muted,500,'center');
          label(rate(v[i].rate),px,py-12,12,blue,700,'center',39);
        }
      });
    }
    if (w.length) {
      const x=rightEdge-chartWidth, cx=x+chartWidth/2, cy=y+149;
      chartTitle(x,'작문 영역별 평균',w.length+'회 평가  ·  5점 만점',teal);
      const vertex=(i,n)=>{
        const angle=(i*2/5-.5)*Math.PI;
        return [cx+Math.cos(angle)*n*13,cy+Math.sin(angle)*n*13];
      };
      for (let n=5;n>=1;n--) path(writingLabels.map((_,i)=>vertex(i,n)),rule,n%2?'#f4f9f7':'white');
      writingLabels.forEach((_,i)=>path([[cx,cy],vertex(i,5)],rule));
      const vertices=averages.map((n,i)=>vertex(i,n));
      path(vertices,teal,'#12987330',2.2);
      vertices.forEach(([x,y])=>point(x,y,3,teal));
      const positions=[[0,-90],[105,-24],[70,72],[-70,72],[-105,-24]];
      positions.forEach(([dx,dy],i)=>{
        label(writingLabels[i],cx+dx,cy+dy,12,navy,600,'center');
        label(averages[i].toFixed(1),cx+dx,cy+dy+16,13,teal,700,'center');
      });
    }
  }
  label('문해와 사유    /    월간 성장 리포트',margin,1094,12,muted);
  label(String(pageNo).padStart(2,'0')+'   /   '+String(pageCount).padStart(2,'0'),rightEdge,1094,12,navy,700,'right');
}

export async function downloadMonthly(model) {
  const scores=monthlySummary(model);
  if (document.fonts) await Promise.allSettled([document.fonts.load(font(16),'한글'),document.fonts.load(font(16,700),'한글')]);
  const canvas=document.createElement('canvas');
  canvas.width=Math.round(width*density);
  canvas.height=Math.round(height*density);
  const ctx=canvas.getContext('2d',{alpha:false});
  if (!ctx) throw Error('PDF를 만들 수 없습니다. 브라우저를 다시 열어 주세요.');
  ctx.scale(density,density);
  ctx.font=font(16);
  const pages=layoutMonthly(model.text,s=>ctx.measureText(s).width,scores.rate!==null || scores.writing.length,
    scores.metrics.some(m=>m.value != null));
  const images=[];
  try {
    for (const [i,page] of pages.entries()) {
      paint(ctx,model,page,i+1,pages.length,scores);
      const image=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.95));
      if (image?.type !== 'image/jpeg') throw Error('이 기기에서 PDF를 만들 수 없습니다.');
      images.push(new Uint8Array(await image.arrayBuffer()));
    }
  } finally {
    canvas.width=canvas.height=0;
  }
  const url=URL.createObjectURL(pdfFromPages(images));
  const link=document.createElement('a');
  link.href=url;
  const safeName=model.studentName.replace(/[\\/:*?"<>|\x00-\x1f]/g,'').slice(0,48);
  link.download=safeName+'_성장리포트_'+model.startWeek+'-'+(model.startWeek+3)+'주차_'+model.startDate+'.pdf';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
