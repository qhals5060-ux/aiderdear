import test from 'node:test';
import assert from 'node:assert/strict';
import { monthlyPeriods, publishedPeriods } from '../monthly-data.js';

const student = { id: 's' };
const course = { id: 'c', startDate: '2026-12-05' };
const lesson = (date, props = {}) => ({
  studentId:'s', courseId:'c', date, feedback:'근거를 잘 찾았습니다.', feedbackSent:true, ...props,
});

test('four-week windows across years keep gaps, chronological sent entries and relevant chart rows', () => {
  const records = [
    lesson('2027-02-02'), lesson('2027-01-02'), lesson('2027-01-01', {feedbackSentDate:'2027-01-03'}),
    lesson('2026-12-12', {feedback:'', feedbackSent:false}),
    lesson('2026-12-05'), lesson('2026-12-04'), lesson('2027-01-05', {studentId:'other'}),
    lesson('2026-12-16', {courseId:'other'}),
  ];
  const copy = structuredClone(records);
  const periods = monthlyPeriods(student, course, records);
  assert.deepEqual(periods.map((p) => [p.startWeek, p.endWeek, p.startDate, p.endDate]), [
    [9,12,'2027-01-30','2027-02-26'], [5,8,'2027-01-02','2027-01-29'], [1,4,'2026-12-05','2027-01-01'],
  ]);
  assert.deepEqual(periods.map((p) => p.entries.map((e) => e.week)), [[9],[5],[1,4]]);
  assert.equal(periods[2].records.length,3);
  assert.deepEqual(records,copy);
});

test('first own lesson anchors the fallback even when blank, periods with only drafts or scores have no source text', () => {
  const rows = [lesson('2024-02-01',{studentId:'other'}),lesson('2024-02-09',{feedback:''}),
    lesson('2024-03-08',{feedbackSent:false}),lesson('2024-04-05',{feedback:'',assessment:{writing:[4,5,3,4,5]}})];
  const blocks = monthlyPeriods(student,{id:'c'},rows);
  assert.deepEqual(blocks.map((p)=>p.startWeek),[9,5]);
  assert.deepEqual(blocks.flatMap((p)=>p.entries),[]);
});

test('current and prior messages require explicit delivery and are deduplicated within each lesson', () => {
  const priorFeedback = [{feedback:'  첫 문장  ',feedbackSent:true},{feedback:'첫 문장',feedbackSent:true},
    {feedback:'미전달',feedbackSent:false},{feedback:'잘못된 상태',feedbackSent:1},{feedback:' ',feedbackSent:true}];
  const [p] = monthlyPeriods(student,course,[
    lesson('2026-12-05',{priorFeedback,feedback:'초안',feedbackSent:false}),
    lesson('2026-12-12',{priorFeedback,feedback:'다음 문장'}),
  ]);
  assert.deepEqual(p.entries.map((e)=>e.text),['첫 문장','첫 문장','다음 문장']);
  assert.match(p.sourceKey,/^[a-f0-9]{16}$/);
});

test('published reports expose no raw sources and become private when sources change or are withdrawn', () => {
  const rows = [lesson('2026-12-05'),lesson('2026-12-12'),lesson('2026-12-19',{feedbackSent:false})];
  const [p] = monthlyPeriods(student,course,rows);
  const save = {courseId:'c',startWeek:1,startDate:p.startDate,text:'강사 검토 완료',shared:true,sourceKey:p.sourceKey};
  const read = (changes = {}) => publishedPeriods({...student,monthlyReports:[{...save,...changes}]},course,rows);
  const expected = [{startWeek:1,startDate:p.startDate,endDate:p.endDate,text:save.text}];
  assert.deepEqual(read(),expected);
  for (const patch of [{shared:false},{shared:1},{sourceKey:'old'},{startWeek:5},{startDate:'2026-12-06'},{courseId:'x'}])
    assert.deepEqual(read(patch),[]);
  rows[2].feedback='새 초안';
  rows[0].assessment={writing:[5,3,2,3,4]};
  rows.reverse();
  assert.deepEqual(read(),expected);
  rows[1].feedbackSent=false;
  assert.deepEqual(read(),[]);
  rows[1].feedbackSent=true;
  rows[1].feedback='새로 작성한 피드백';
  assert.deepEqual(read(),[]);
});
