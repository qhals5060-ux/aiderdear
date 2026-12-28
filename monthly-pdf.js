import { sharedAssessment, summarizeAssessments, writingLabels } from './assessments.js';

const width = 800, height = 1131, density = 2.5, margin = 48, inner = width - 2 * margin;
const navy = '#142c53', blue = '#215ec3', muted = '#526b8a', rule = '#dbe5f2';
const font = (size, weight = 400) => weight + ' ' + size + 'px Pretendard, SUIT, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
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

function wrap(text, measure) {
  const lines = [];
  for (const paragraph of text.split(/\n+/)) {
    let line = '';
    for (const word of paragraph.trim().split(/\s+/)) {
      if (!word) continue;
      const next = line ? line + ' ' + word : word;
      if (measure(next) <= inner) { line = next; continue; }
      if (line) lines.push(line);
      line = '';
      // Names, unspaced Korean and pasted URLs can exceed a full line.
      for (const letter of word) {
        if (line && measure(line + letter) > inner) {
          lines.push(line);
          line = '';
        }
        line += letter;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

export function layoutMonthly(text, measure, charts) {
  const parts = [];
  let current = {title:'학습 총평', text:'', heading:false};
  function finishSection() {
    if (current.text.trim()) parts.push(current);
    else if (current.heading) parts.push({title:current.title, text:' '});
  }
  for (const line of text.replace(/\r\n?/g,'\n').split('\n')) {
    const match = line.trim().match(/^\[([^\]]{1,30})\]$/);
    if (match) {
      finishSection();
      current = { title:match[1], text:'', heading:true };
    } else current.text += line + '\n';
  }
  finishSection();
  const pages = [];
  const lineHeight = 26;
  let y, page;
  function newPage() {
    y = pages.length ? 110 : 245;
    page = { blocks:[] };
    pages.push(page);
  }
  newPage();
  parts.forEach(({title,text:body}, i) => {
    const lines = wrap(body, measure);
    if (!lines.length) lines.push('');
    while (lines.length) {
      const available = () => Math.floor((1040 - y - 34) / lineHeight);
      if (available() < Math.min(2, lines.length)) newPage();
      let count = Math.min(lines.length, available());
      if (count > 2 && lines.length - count === 1) count--;
      page.blocks.push({title, index:i+1, lines:lines.splice(0,count), y});
      y += count * lineHeight + 58;
      if (lines.length) newPage();
    }
  });
  if (charts) {
    if (y + 278 > 1052) {
      // Let the final short section accompany the figures when the last
      // page would otherwise hold only the charts.
      const last = page.blocks.at(-1);
      const move = page.blocks.length > 1 && last.lines.length <= 21;
      if (move) page.blocks.pop();
      newPage();
      if (move) {
        page.blocks.push({...last,y});
        y += last.lines.length * lineHeight + 58;
      }
    }
    page.charts = Math.max(y, page.blocks.length ? Math.min(751, y + 40) : y);
  }
  return pages;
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
  const box = (x,y,w,h,r,fill,stroke) => {
    ctx.beginPath();
    ctx.roundRect(x,y,w,h,r);
    ctx.fillStyle=fill; ctx.fill();
    if (stroke) {ctx.strokeStyle=stroke; ctx.lineWidth=1; ctx.stroke();}
  };
  const point = (x,y,r,color) => {
    ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fillStyle=color; ctx.fill();
  };
  ctx.fillStyle = '#fff'; ctx.fillRect(0,0,width,height);
  ctx.lineJoin='round'; ctx.lineCap='round';
  const period = model.startWeek + '~' + (model.startWeek+3) + '주차';
  const range = date(model.startDate) + ' – ' + date(model.endDate);
  label('문해와 사유',margin,47,18,navy,700);
  label('월간 학습 리포트',width-margin,46,14,muted,600,'right');
  if (pageNo === 1) {
    const grad = ctx.createLinearGradient(margin,65,width-margin,218);
    grad.addColorStop(0,'#122849'); grad.addColorStop(1,'#225db6');
    box(margin,69,inner,146,16,grad);
    // An open book formed from layered page edges.
    for(let i=0;i<=9;i++) {
      ctx.beginPath();
      ctx.moveTo(537,115+i*6);
      ctx.bezierCurveTo(571,110+i*6,606,116+i*4,634,147+i*4);
      ctx.bezierCurveTo(662,116+i*4,697,110+i*6,731,115+i*6);
      ctx.lineWidth=1.3; ctx.strokeStyle='rgba(195,226,255,'+(0.58-i*.04)+')'; ctx.stroke();
    }
    label(period+'    ·    '+range,margin+26,103,14,'#c9e2ff',600);
    label(model.studentName+' 성장 리포트',margin+26,154,33,'#fff',700,'left',448);
    label(model.courseTitle,margin+26,190,17,'#e7f2ff',500,'left',445);
  } else {
    label(model.studentName+'   ·   '+model.courseTitle,margin,78,14,navy,600,'left',490);
    label(period,width-margin,78,14,blue,600,'right');
    path([[margin,91],[width-margin,91]],rule);
  }
  for (const {title,index,lines,y} of page.blocks) {
    box(margin,y,31,26,7,'#eaf2ff');
    label(String(index).padStart(2,'0'),margin+15.5,y+18,13,blue,700,'center',27);
    label(title,margin+42,y+19,18,navy,700,'left',inner-44);
    lines.forEach((line,i)=>label(line,margin,y+53+26*i,16,'#273d59'));
  }
  if (page.charts) {
    const {vocabulary:v,writing:w,averages} = scores;
    const y = page.charts, cardWidth = v.length && w.length ? (inner-16)/2 : inner;
    const card = (x,title,count) => {
      box(x,y,cardWidth,278,13,'#f9fbff',rule);
      label(title,x+18,y+31,16,navy,700);
      label(count+'회',x+cardWidth-18,y+31,13,muted,500,'right');
    };
    if (v.length) {
      const x = margin;
      card(x,'어휘 정답률',v.length);
      label(rate(scores.rate),x+18,y+69,26,blue,700);
      const total = v.reduce((n,r)=>n+r.total,0);
      const correct = v.reduce((n,r)=>n+r.correct,0);
      label(total+'문제 중 '+correct+'개 정답',x+cardWidth-18,y+67,13,muted,500,'right',cardWidth-134);
      const left=x+64,right=x+cardWidth-25;
      const py = n=>y+228-1.25*n;
      for(const n of [0,25,50,75,100]) {
        label(n+'%',left-23,py(n)+4,11,muted,400,'right');
        path([[left-10,py(n)],[right,py(n)]],rule);
      }
      const points=v.map((r,i)=>[v.length===1 ? (left+right)/2 : left+(right-left)*i/(v.length-1),py(r.rate)]);
      if(v.length>1) {
        path([...points,[right,py(0)],[left,py(0)]],null,'#226ac413');
        path(points,blue,null,2.5);
      }
      const interval = Math.ceil((v.length-1)*50/(right-left)) || 1;
      points.forEach(([px,py],i)=>{
        point(px,py,4,blue); point(px,py,1.8,'white');
        if (i===v.length-1 || (i%interval===0 && i+interval<v.length)) {
          label(short(v[i].date),px,y+254,12,muted,500,'center');
          label(rate(v[i].rate),px,py-11,12,blue,700,'center');
        }
      });
    }
    if (w.length) {
      const x=width-margin-cardWidth, cx=x+cardWidth/2, cy=y+160;
      card(x,'작문 역량',w.length);
      label('항목별 평균  ·  5점 만점',x+18,y+56,13,muted);
      const vertex=(i,n)=>{
        const angle=(i*2/5-.5)*Math.PI;
        return [cx+Math.cos(angle)*n*13,cy+Math.sin(angle)*n*13];
      };
      for (let n=5;n>=1;n--) path(writingLabels.map((_,i)=>vertex(i,n)),rule,n%2?'#f2f6fd':'white');
      writingLabels.forEach((_,i)=>path([[cx,cy],vertex(i,5)],rule));
      const vertices=averages.map((n,i)=>vertex(i,n));
      path(vertices,blue,'#236bcb35',2.2);
      vertices.forEach(([x,y])=>point(x,y,3,blue));
      const positions=[[0,-87],[113,-24],[70,76],[-70,76],[-113,-24]];
      positions.forEach(([dx,dy],i)=>{
        label(writingLabels[i],cx+dx,cy+dy,12,navy,600,'center');
        label(averages[i].toFixed(1),cx+dx,cy+dy+16,13,blue,700,'center');
      });
    }
  }
  path([[margin,1067],[width-margin,1067]],rule);
  label(range,margin,1093,12,muted);
  label(pageNo+'   /   '+pageCount,width-margin,1093,12,muted,600,'right');
}

export async function downloadMonthly(model) {
  const scores=summarizeAssessments(model.records.filter(r=>sharedAssessment(r.assessment)));
  const canvas=document.createElement('canvas');
  canvas.width=Math.round(width*density);
  canvas.height=Math.round(height*density);
  const ctx=canvas.getContext('2d',{alpha:false});
  if (!ctx) throw Error('PDF를 만들 수 없습니다. 브라우저를 다시 열어 주세요.');
  ctx.scale(density,density);
  ctx.font=font(16);
  const pages=layoutMonthly(model.text,s=>ctx.measureText(s).width,scores.rate!==null || scores.writing.length);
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
