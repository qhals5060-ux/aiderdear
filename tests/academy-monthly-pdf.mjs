import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutMonthly, pdfFromPages } from '../monthly-pdf.js';

const measure = line => [...line].length * 16;
const pagesText = pages => pages.flatMap(page=>page.blocks).flatMap(section=>section.lines).join('');

test('monthly PDF lays out custom sections and reserves space for figures', () => {
  const text='[지도 초점]\n논리를 연습했습니다.\n\n[성장과 변화]\n본문에서 근거를 찾았습니다.\n[다음 지도 방향]\n근거의 설득력을 비교합니다.';
  const pages = layoutMonthly(text, measure, true);
  assert.equal(pages.length,1);
  assert.deepEqual(pages[0].blocks.map(s=>s.title), ['지도 초점','성장과 변화','다음 지도 방향']);
  assert.ok(pages[0].charts>pages[0].blocks[2].y+53);
  assert.equal(layoutMonthly('직접 작성한 문장입니다.', measure, false)[0].charts,undefined);
});

test('unspaced Korean and long custom text paginate intact with a single chart area', () => {
  for(const text of ['가'.repeat(2999)+'끝', '긴문장\n'.repeat(130)+'마지막', '가\n'.repeat(28)+'[마무리]\n끝']) {
    const pages = layoutMonthly(text, measure, true);
    assert.equal(pagesText(pages),text.replace(/[\n]|\[마무리\]/g,''));
    assert.equal(pages.filter(p=>p.charts).length,1);
    for(const page of pages){
      const last=page.blocks.at(-1);
      if(last) assert.ok(last.y+53+(last.lines.length-1)*26 < (page.charts || 1067));
      if(page.charts) assert.ok(page.charts+278 < 1067);
      for(const block of page.blocks) assert.ok(block.lines.every(line=>measure(line)<=704));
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
