import test from 'node:test';
import assert from 'node:assert/strict';
import { assessmentFromForm } from '../report-editor.js';
import { reportView } from '../report.js';

function read(fields) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, String(value));
  return assessmentFromForm(form);
}

test('Empty assessment clears scores, zero correct is saved privately and partial scores fail', () => {
  assert.equal(read({shareAssessment:'on'}), null);
  assert.deepEqual(read({correct:0,total:8}), {shared:false,vocabulary:{correct:0,total:8}});
  assert.throws(()=>read({correct:1}), /모두/);
  assert.throws(()=>read({correct:9,total:8}), /정답 수/);
  assert.throws(()=>read({axis0:1,axis4:2}), /다섯/);
  assert.deepEqual(read({axis0:5,axis1:4,axis2:3,axis3:2,axis4:1,shareAssessment:'on'}),
    {shared:true,writing:[5,4,3,2,1]});
});

test('Ten-question vocabulary levels are independent and preserve zero attempts',()=>{
  assert.deepEqual(read({basic:'0',advanced:''}).vocabulary,{basic:0,correct:0,total:10});
  assert.deepEqual(read({advanced:8}).vocabulary,{advanced:8,correct:8,total:10});
  assert.deepEqual(read({basic:10,advanced:6}).vocabulary,{basic:10,advanced:6,correct:16,total:20});
  assert.equal(read({basic:'',advanced:''}),null);
  for(const invalid of ['11','-1','2.5'])assert.throws(()=>read({advanced:invalid}),/정답 수/);
});

test('Report includes only shared numeric data for viewers, including in the filter state', () => {
  const courses = [{id:'c',title:'<test-title>'}];
  const records = [true,false].map((shared,i)=>({
    date:'2026-12-'+(19+i*7), courseId:'c', memo:'private-note',
    assessment:{shared,vocabulary:{correct:5,total:10},writing:[5,3,4,2,1]}
  }));
  const view = reportView({courses,records});
  assert.match(view, /2026-12-19/);
  assert.doesNotMatch(view, /2026-12-26|private-note|<test-title>|data-action="assess"/);
  const owned = reportView({courses,records,teacher:true});
  assert.match(owned, /2026-12-26/);
  assert.match(owned, /data-action="assess"/);
  assert.doesNotMatch(owned, /private-note|<test-title>/);
});
