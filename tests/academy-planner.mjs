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
  assert.equal(p.mark(day), '');
  assert.doesNotMatch(p.view(day), /기존 일정/);
  p.act('todo');
  assert.match(p.state.body, /value="2026-12-26"/);
  await p.state.submit({ date:day, title:'  <중요> 첨삭  ' });
  const task = p.data().events[1];
  assert.equal(task.title, '<중요> 첨삭');
  assert.equal(task.done, false);
  assert.match(p.view(day), /role="checkbox" aria-checked="false"/);
  p.act('memo');
  await p.state.submit({ date:day, notes:'수업 전\n<개인 메모>' });
  const memo = p.data().events[2];
  assert.match(p.view(day), /&lt;중요>/);
  assert.doesNotMatch(p.view(day), /<개인 메모>/);
  assert.match(p.mark(day), /할 일 1개, 메모 1개/);
  assert.equal(p.mark(tomorrow), '');
  assert.doesNotMatch(p.view(tomorrow), /중요|개인 메모/);
  assert.doesNotMatch(JSON.stringify(familyProjection('t', { id:'s', courseIds:['course-1'] }, p.data())), /개인 메모|중요|기존 일정/);
  p.act('toggle', task.id);
  assert.match(p.view(day), /1\/1 완료.*aria-checked="true"/s);
  p.act('edit', task.id);
  await p.state.submit({ date:tomorrow, title:'추가 첨삭' });
  assert.equal(p.data().events[1].done, true);
  assert.match(p.view(tomorrow), /추가 첨삭/);
  p.act('toggle', task.id, tomorrow);
  assert.equal(p.data().events[1].done, false);
  p.act('edit', memo.id);
  assert.match(p.state.body, /&lt;개인 메모>/);
  await p.state.submit({ date:day, notes:'바꾼 메모' });
  assert.match(p.view(day), /바꾼 메모/);
  p.act('delete', memo.id);
  assert.equal(p.data().events.length, 3);
  p.state.del();
  assert.equal(p.mark(day), '');
  p.act('delete', task.id, tomorrow);
  p.state.del();
  assert.deepEqual(p.data().events.map((r) => r.id), ['regular']);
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
