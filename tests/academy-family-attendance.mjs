import test from 'node:test';
import assert from 'node:assert/strict';
import { familyViews } from '../family.js';
import { familyProjection } from '../family-data.js';

function setup() {
  const ui = familyViews({
    btn: () => '', icon: () => '',
    esc: (value) => String(value).replaceAll('<', '&lt;').replaceAll('>', '&gt;'),
  });
  const student = { id: 'first', name: '학생', courseIds: ['a', 'b'] };
  const row = (date, attendance, courseId = 'a') => ({
    studentId: student.id, date, attendance, courseId, homework: 'done', exam: 'unmarked',
  });
  const profile = familyProjection('owner', student, {
    loans: [], attachments: [],
    courses: [{ id: 'a', title: '논리반' }, { id: 'b', title: '독해반' }],
    records: [
      row('2028-01-31', 'absent'),
      row('2028-02-01', 'excused'),
      row('2028-02-11', 'unmarked'),
      row('2028-02-29', 'present'),
      row('2028-02-29', 'late', 'b'),
      { ...row('2028-03-01', 'present'), studentId: 'other' },
    ],
  });
  const render = () => ui.portal({ profile, tab: 'attendance' });
  const change = (name, value) => {
    const panel = { innerHTML: '' };
    ui.filterAttendance({
      dataset: { familyAttendance: name }, value, closest: () => ({ querySelector: () => panel }),
    }, profile);
    return panel.innerHTML;
  };
  return { profile, render, change };
}

test('family attendance counts sessions, separates unmarked and covers leap days with two classes', () => {
  const { render } = setup();
  const html = render();
  assert.match(html, /data-id="attendance"[^>]*aria-selected="true"[^>]*>출석 확인/);
  assert.match(html, /2028년 2월 출석 달력/);
  assert.match(html, /총 4회/);
  for (const label of ['출석', '지각', '공결', '미확인']) assert.ok(html.includes('<dt>' + label + '</dt><dd>1'));
  assert.match(html, /<dt>결석<\/dt><dd>0/);
  assert.match(html, /<tr><td><\/td><td><\/td><td><time datetime="2028-02-01"/);
  assert.match(html, /datetime="2028-02-29" data-status="multiple">29<small>2건/);
  assert.equal(html.match(/<li>/g)?.length, 4);
  assert.doesNotMatch(html, /2028-02-30|2028-03-01|2028-01-31/);
});

test('changing month and course redraws only results, retaining the selection for the same child', () => {
  const { render, change, profile } = setup();
  render();
  const course = change('course', 'b');
  assert.match(course, /총 1회/);
  assert.match(course, /독해반.*지각/);
  assert.doesNotMatch(course, /논리반|family-tabs|family-header/);
  assert.match(change('month', '2028-01'), /선택한 달에 출석 기록이 없습니다/);
  assert.match(render(), /value="2028-01" selected/);
  assert.match(change('course', ''), /<dt>결석<\/dt><dd>1/);
  profile.ownerId = 'new-owner';
  assert.match(render(), /value="2028-02" selected/);
});

test('no invented attendance for empty calendars, malformed dates or unrelated students', () => {
  const { render, profile } = setup();
  profile.records = [
    { studentId: 'different', date: '2028-02-01', attendance: 'present' },
    { date: '2027-02-29', attendance: 'absent' },
    { date: 'invalid', attendance: 'late' },
  ];
  const html = render();
  assert.match(html, /총 0회/);
  assert.match(html, /선택한 달에 출석 기록이 없습니다/);
  assert.doesNotMatch(html, /<li>|<time[^>]* data-status/);
});
