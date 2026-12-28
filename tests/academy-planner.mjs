import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialData, validateData } from '../academy-domain.js';
import { familyProjection } from '../family-data.js';
import { makePlannerNotes } from '../planner-notes.js';

const day = '2026-12-26';
const tomorrow = '2026-12-27';
function setup() {
  let db = createInitialData(['연습 강좌']);
  db.events.push({id:'regular', title:'기존 일정', date:day, start:'11:00', end:'14:00', courseId:'course-1'});
  const state = {};
  const planner = makePlannerNotes({
    data: () => db, dateKey: () => day,
    prettyDate: (value) => value,
    personalHeader: (tab, action) => action,
    empty: (text) => text,
    esc: (s) => String(s).replaceAll('<','&lt;').replaceAll('"','&quot;'),
    btn: (text, action, cls, attrs) => `<button data-action="${action}" ${attrs}>${text}</button>`,
    icon: () => '',
    openDialog: (title, body, save) => {
      state.body = body;
      state.submit = (form) => save(new URLSearchParams(form));
    },
    confirmDelete: (title, action) => { state.del = action; },
    change: (key, row) => {
      assert.equal(key, 'events');
      const index = db.events.findIndex((r) => r.id === row.id);
      const events = [...db.events];
      events[index === -1 ? events.length : index] = row;
      db = validateData({ ...db, events });
    },
    remove: (key, id) => {
      assert.equal(key, 'events');
      db = validateData({ ...db, events: db.events.filter((row) => row.id !== id) });
    },
  });
  return {
    ...planner, state,
    data: () => db,
    act: (action, id, date = day) => planner.actions(date, id)['planner-' + action](),
  };
}

test('teacher to-dos and memos stay separate from calendar events, dates and family records', async () => {
  const p = setup();
  assert.doesNotMatch(p.view('todo'), /기존 일정/);
  assert.match(p.view('memo'), /등록된 메모가 없습니다/);
  p.act('todo');
  assert.match(p.state.body, /value="2026-12-26"/);
  await p.state.submit({ date:day, title:'  <중요> 첨삭  ' });
  const task = p.data().events[1];
  assert.equal(task.title, '<중요> 첨삭');
  assert.equal(task.done, false);
  assert.match(p.view('todo'), /role="checkbox" aria-checked="false"/);
  p.act('memo');
  await p.state.submit({ date:day, notes:'수업 전\n<개인 메모>' });
  const memo = p.data().events[2];
  assert.match(p.view('todo'), /&lt;중요>/);
  assert.doesNotMatch(p.view('todo'), /개인 메모/);
  assert.match(p.view('memo'), /&lt;개인 메모>/);
  assert.doesNotMatch(p.view('memo'), /중요|기존 일정/);
  assert.doesNotMatch(JSON.stringify(familyProjection('t', { id:'s', courseIds:['course-1'] }, p.data())), /개인 메모|중요|기존 일정/);
  p.act('toggle', task.id);
  assert.match(p.view('todo'), /1\/1 완료.*aria-checked="true"/s);
  p.act('edit', task.id);
  await p.state.submit({ date:tomorrow, title:'추가 첨삭' });
  assert.equal(p.data().events[1].done, true);
  assert.match(p.view('todo'), /data-date="2026-12-27".*추가 첨삭/s);
  p.act('toggle', task.id, tomorrow);
  assert.equal(p.data().events[1].done, false);
  p.act('edit', memo.id);
  assert.match(p.state.body, /&lt;개인 메모>/);
  await p.state.submit({ date:day, notes:'바꾼 메모' });
  assert.match(p.view('memo'), /바꾼 메모/);
  p.act('delete', memo.id);
  assert.equal(p.data().events.length, 3);
  p.state.del();
  assert.doesNotMatch(p.view('memo'), /바꾼 메모/);
  p.act('delete', task.id, tomorrow);
  p.state.del();
  assert.deepEqual(p.data().events.map((r) => r.id), ['regular']);
});

test('the personal space shows all dates, remembers the date by tab and resets on account change', async () => {
  const p = setup();
  for (const date of [day, tomorrow]) {
    p.act('todo');
    await p.state.submit({date, title: date === day ? '오늘 과제' : '내일 첨삭'});
  }
  p.act('memo');
  await p.state.submit({date:day,notes:'수업 준비'});
  assert.match(p.view('todo'), /내일 첨삭.*오늘 과제/s);
  p.filter('todo', tomorrow);
  assert.match(p.view('todo'), /0\/1 완료/);
  assert.match(p.view('todo'), /data-action="planner-todo"[^>]+data-date="2026-12-27"/);
  assert.doesNotMatch(p.view('todo'), /오늘 과제/);
  assert.match(p.view('memo'), /수업 준비/);
  p.reset();
  assert.match(p.view('todo'), /오늘 과제/);
});

test('schedule checklist follows the selected date, shares completion and excludes notes', async () => {
  const p = setup();
  assert.match(p.checklist(day), /등록된 할 일이 없습니다/);
  assert.match(p.checklist(day), /data-action="planner-todo"[^>]+data-date="2026-12-26"/);
  p.act('todo');
  await p.state.submit({date:day, title:'<첨삭> 검토'});
  p.act('memo');
  await p.state.submit({date:day, notes:'개인 노트'});
  p.act('todo');
  await p.state.submit({date:tomorrow, title:'다음 수업'});
  p.filter('todo', tomorrow);
  assert.match(p.checklist(day), /0\/1 완료.*aria-checked="false".*&lt;첨삭>/s);
  assert.doesNotMatch(p.checklist(day), /다음 수업|기존 일정|개인 노트/);
  const id = p.data().events[1].id;
  p.act('toggle', id);
  assert.match(p.checklist(day), /1\/1 완료.*aria-checked="true"/s);
  p.filter('todo', '');
  assert.match(p.view('todo'), /1\/2 완료/);
  p.act('toggle', id);
  assert.match(p.checklist(day), /0\/1 완료/);
});

test('invalid dates and blank or stale items cannot overwrite a regular event or a different day', async () => {
  const p = setup();
  for(const op of ['edit', 'toggle', 'delete']) assert.throws(() => p.act(op, 'regular'));
  p.act('todo');
  await assert.rejects(p.state.submit({ date:day, title:' ' }));
  await assert.rejects(p.state.submit({ date:'2026-12-32', title:'제목' }));
  await assert.rejects(p.state.submit({ date:day, title:'가'.repeat(121) }));
  p.act('memo');
  await assert.rejects(p.state.submit({ date:day, notes:'   ' }));
  await p.state.submit({ date:day, notes:'수업 자료' });
  const memo = p.data().events[1];
  assert.throws(() => p.act('toggle', memo.id));
  assert.throws(() => p.act('delete', memo.id, tomorrow));
  p.act('edit', memo.id);
  p.act('delete', memo.id);
  p.state.del();
  await assert.rejects(p.state.submit({ date:day, notes:'예전 내용' }));
  assert.equal(p.data().events.length, 1);
});
