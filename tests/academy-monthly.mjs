import test from 'node:test';
import assert from 'node:assert/strict';
import { demoData } from '../academy-demo.js';
import { validateData } from '../academy-domain.js';
import { familyProjection, familyChanges } from '../family-data.js';
import { monthlyPeriods, staffReportChanges, readStaffPublication } from '../monthly-data.js';
import { makeMonthlyUI } from '../monthly-ui.js';

function fixture() {
  const data = demoData(new Date(2026, 11, 26));
  const student = data.students[0], course = data.courses[0], row = data.records[0];
  student.parentKey = 'a'.repeat(64);
  row.feedback = '선택한 근거가 설득력이 있습니다.';
  row.feedbackSent = true;
  row.priorFeedback = [{feedback:'비공개 초안',feedbackSent:false}];
  const { startWeek, startDate, sourceKey } = monthlyPeriods(student, course, data.records)[0];
  student.monthlyReports = [{courseId:course.id, startWeek, startDate, sourceKey,
    shared:false, text:'검토한 총평 <내용>'}];
  return data;
}
test('monthly reports survive validation and only explicit publication updates the family view', () => {
  const data = validateData(fixture());
  const previous = structuredClone(data);
  delete previous.students[0].monthlyReports;
  assert.deepEqual(familyChanges('owner',previous,data),[]);
  const shared = structuredClone(data);
  shared.students[0].monthlyReports[0].shared = true;
  const changes = familyChanges('owner',data,shared);
  assert.equal(changes.length,1);
  assert.equal(changes[0].profile.courses[0].monthlyReports[0].text,'검토한 총평 <내용>');
  assert.doesNotMatch(JSON.stringify(changes[0].profile),/sourceKey|비공개 초안/);
  const withdrawn = structuredClone(shared);
  withdrawn.records[0].feedbackSent = false;
  const [edit] = familyChanges('owner',shared,withdrawn);
  assert.doesNotMatch(JSON.stringify(edit.profile),/monthlyReports|검토한 총평|선택한 근거/);
  for (const patch of [{shared:1},{text:' '},{text:'a'.repeat(3001)},{startWeek:3},{startDate:'bad'},{sourceKey:'invalid'}]) {
    const bad = structuredClone(data);
    Object.assign(bad.students[0].monthlyReports[0],patch);
    assert.throws(()=>validateData(bad));
  }
  data.students[0].monthlyReports.push(data.students[0].monthlyReports[0]);
  assert.throws(()=>validateData(data), /중복/);
});

test('the staff copy exactly follows the family-approved text and exposes only its own published data',()=>{
  const user={uid:'owner',name:'선생님',email:'example@example.invalid'};
  const old=fixture(), data=structuredClone(old);
  const student=data.students[0], row=data.records[0], draft=student.monthlyReports[0];
  data.attachments=[{id:'this-file',name:'첨삭.pdf',type:'application/pdf',size:105,studentId:student.id,lessonDate:row.date}];
  data.attachments.push({...data.attachments[0],studentId:'other',id:'another-child'},
    {...data.attachments[0],lessonDate:'2021-01-03',id:'another-period'});
  row.assessment={shared:false,vocabulary:{correct:9,total:10,basic:9}};
  student.notes='상담 비공개';
  assert.deepEqual(staffReportChanges(user,old,data),[]);
  draft.shared=true;
  const [change]=staffReportChanges(user,old,data);
  const [published]=readStaffPublication({id:change.key,data:()=>change.value});
  assert.equal(published.text,familyProjection(user.uid,student,data).courses[0].monthlyReports[0].text);
  assert.deepEqual(change.value.fileIds,['this-file']);
  assert.deepEqual(published.attachments.map(f=>f.id),['this-file']);
  assert.deepEqual(published.records,[]);
  assert.equal(published.lessons.length,1);
  assert.doesNotMatch(JSON.stringify(change.value),/상담 비공개|parentKey|sourceKey|비공개 초안|another-|vocabulary|feedback/);
  assert.deepEqual(staffReportChanges(user,data,data),[]);
  const revision=structuredClone(data);
  revision.students[0].monthlyReports[0].text='수정본\n다음 문단';
  revision.records[0].assessment.shared=true;
  const edit=staffReportChanges(user,data,revision)[0];
  assert.equal(edit.value.periods[0].text,'수정본\n다음 문단');
  assert.equal(edit.value.periods[0].records[0].assessment.vocabulary.basic,9);
  for(const mutate of [d=>d.students[0].monthlyReports[0].shared=false,
    d=>d.records[0].feedbackSent=false, d=>d.records[0].feedback='원문 수정',
    d=>d.students=[], d=>d.students[0].courseIds=[]]){
    const copy=structuredClone(data);
    mutate(copy);
    assert.deepEqual(staffReportChanges(user,data,copy),[{key:change.key,remove:true}]);
  }
});

test('monthly display is scoped to one course, escapes teacher edits and resets on switching viewers', async () => {
  const data = fixture();
  const student = data.students[0];
  const {view,handle} = makeMonthlyUI({
    esc:s=>String(s).replaceAll('<','&lt;'), redraw:()=>{},
  });
  const tab = (action, value) => handle({
    type:value?'change':'click', target:{closest:()=>({dataset:{mr:action}, value,
      matches:()=>!!value, closest:()=>({querySelector:()=>null})})},
  });
  const teacher = () => view({student,teacher:true,courses:data.courses,records:data.records});
  assert.doesNotMatch(teacher(),/검토한 총평/);
  await tab('monthly');
  assert.match(teacher(),/검토한 총평 &lt;내용>/);
  assert.doesNotMatch(teacher(),/비공개 초안|<내용>/);
  const other = {...data.courses[0],id:'other',title:'다른 강좌'};
  data.courses.push(other);
  student.courseIds.push(other.id);
  data.records.push({...data.records[0],courseId:'other',id:'changed',feedback:'두 관점의 차이를 설명했습니다.'});
  await tab('course','other');
  assert.match(teacher(),/두 관점/);
  assert.doesNotMatch(teacher(),/검토한 총평/);
  const profile=familyProjection('owner',student,data);
  const parent = () => view({student:{id:student.id,name:student.name},courses:profile.courses,records:profile.records});
  assert.doesNotMatch(parent(),/두 관점|검토한 총평|data-mr="edit"/);
  await tab('monthly');
  assert.match(parent(),/아직 공개된 월간 리포트가 없습니다/);
});
