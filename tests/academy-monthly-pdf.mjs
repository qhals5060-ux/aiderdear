import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutMonthly, monthlySummary, pdfFromPages } from '../monthly-pdf.js';

const measure = line => [...line].length * 16;
const pagesText = pages => pages.flatMap(page=>page.blocks).flatMap(section=>section.lines).join('');

test('monthly PDF lays out custom sections and reserves space for figures', () => {
  const text='[지도 초점]\n논리를 연습했습니다.\n\n[성장과 변화]\n본문에서 근거를 찾았습니다.\n[다음 지도 방향]\n근거의 설득력을 비교합니다.';
  const pages = layoutMonthly(text, measure, true);
  assert.equal(pages.length,1);
  assert.deepEqual(pages[0].blocks.map(s=>s.title), ['지도 초점','성장과 변화','다음 지도 방향']);
  assert.ok(pages[0].charts+262<pages[0].blocks[0].y);
  assert.equal(layoutMonthly('직접 작성한 문장입니다.', measure, false)[0].charts,undefined);
});

test('unspaced Korean and long custom text paginate intact with a single chart area', () => {
  for(const text of ['가'.repeat(2999)+'끝', '긴문장\n'.repeat(130)+'마지막', '가\n'.repeat(28)+'[마무리]\n끝']) {
    const pages = layoutMonthly(text, measure, true);
    assert.equal(pagesText(pages),text.replace(/[\n]|\[마무리\]/g,''));
    assert.equal(pages.filter(p=>p.charts).length,1);
    for(const page of pages){
      const last=page.blocks.at(-1);
      if(last) assert.ok(last.y+53+last.lines.length*24 <= 1060);
      if(page.charts) assert.ok(page.charts+262 < page.blocks[0].y);
      for(const block of page.blocks) assert.ok(block.lines.every(line=>measure(line)<=692));
    }
  }
});

test('binary JPEG lengths and PDF object byte offsets are internally consistent', async () => {
  const sample = new Uint8Array([255,216,0,32,13,10,255,217]);
  const pdf=pdfFromPages([sample, sample]);
  assert.equal(pdf.type,'application/pdf');
  const bytes=Buffer.from(await pdf.arrayBuffer()).toString('latin1');
  const offset=Number(bytes.match(/startxref\n(\d+)\n%%EOF/)[1]);
  assert.match(bytes.slice(offset),/^xref\n0 9\n/);
  assert.match(bytes,/\/Count 2\b/);
  assert.equal(bytes.match(/\/Length 8 >>\nstream/g).length,2);
  bytes.slice(offset).split('\n').slice(3,11).forEach((row,i)=>{
    assert.ok(bytes.slice(Number(row.slice(0,10))).startsWith((i+1)+' 0 obj\n'));
  });
});

test('edited paragraphs retain indentation, blank lines and punctuation, including across A4 pages', () => {
  const paragraphs = ['  첫 줄   공백', '', '', '“둘째 줄”과  ‘따옴표’입니다.', '문장입니다!  ', ''];
  const layout = layoutMonthly(paragraphs.join('\r\n'),measure,false);
  assert.deepEqual(layout[0].blocks[0].lines,paragraphs);
  const text='하'.repeat(43)+'”입니다.  '+('   들여쓰기와 쉼표, 그리고 말줄임표…  '.repeat(95));
  const pages=layoutMonthly(text,measure,true);
  assert.ok(pages.length>1);
  assert.equal(pagesText(pages),text);
  assert.ok(!pages[0].blocks[0].lines[1].startsWith('”'));
  assert.equal(pages[1].blocks[0].continued,true);
  assert.ok(pages.every(p=>p.blocks.every(block=>block.lines.every(line=>measure(line)<=692))));
});

test('a report with only published numeric assessments still has one printable page', () => {
  const [page]=layoutMonthly('',measure,true);
  assert.deepEqual(page.blocks,[]);
  assert.ok(page.charts>200 && page.charts+262<1067);
});

test('monthly metrics use the recorded denominator for each field and only shared scores', () => {
  const lessons=[
    {attendance:'present',homework:'done'},
    {attendance:'late',homework:'missing'},
    {attendance:'absent',homework:'missing'},
    {attendance:'excused',homework:'unmarked'},
    {attendance:'unmarked'},
  ];
  const records=[
    {date:'2026-12-05',assessment:{shared:true,vocabulary:{correct:0,total:5},writing:[4,4,4,4,4]}},
    {date:'2026-12-12',assessment:{shared:true,vocabulary:{correct:15,total:15},writing:[5,5,5,5,5]}},
    {date:'2026-12-19',assessment:{shared:false,vocabulary:{correct:3,total:20},writing:[1,1,1,1,1]}},
  ];
  const {metrics,writing,vocabulary}=monthlySummary({lessons,records});
  assert.deepEqual(metrics.map(m=>m.ratio),[2/3,1/3,.75,.9]);
  assert.deepEqual(metrics.map(m=>m.value),['2','1','75','4.5']);
  assert.equal(writing.length,2);
  assert.equal(vocabulary.length,2);
  assert.ok(monthlySummary({records:[records[2]]}).metrics.every(m=>m.value===undefined));
  assert.equal(monthlySummary({records:[records[0]]}).metrics[2].value,'0');
});

test('vocabulary charts retain legacy results and separate only the levels actually taken', () => {
  const records = [
    {correct:7,total:10},
    {basic:8,correct:8,total:10},
    {advanced:0,correct:0,total:10},
    {basic:9,advanced:7,correct:16,total:20},
    {basic:6,correct:6,total:10},
  ].map((vocabulary,i)=>({date:'2026-12-0'+(i+1),assessment:{vocabulary,shared:i!==4}}));
  const summary = monthlySummary({ records });
  assert.equal(summary.rate,62);
  assert.equal(summary.vocabulary.length,4);
  assert.deepEqual(summary.levels,[
    {title:'기본',correct:17,total:20},
    {title:'심화',correct:7,total:20},
  ]);
  const levels = i => monthlySummary({records:[records[i]]}).levels;
  assert.deepEqual(levels(0),[]);
  assert.deepEqual(levels(1),[{title:'기본',correct:8,total:10}]);
  assert.deepEqual(levels(2),[{title:'심화',correct:0,total:10}]);
  assert.deepEqual(levels(4),[]);
});

test('a short overflow moves several intact lines onto the continuation page', () => {
  const text=Array.from({length:31},(_,i)=>'문장 '+(i+1)+'번째.').join('\n');
  const pages=layoutMonthly(text,measure,false);
  assert.equal(pages.length,2);
  assert.equal(pages[1].blocks[0].lines.length,6);
  assert.equal(pagesText(pages),text.replaceAll('\n',''));
});
