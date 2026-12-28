import test from 'node:test';
import assert from 'node:assert/strict';
import { makeStaff } from '../staff.js';
import { staffData } from '../shared-data.js';

function office(sendTeacherContact = () => assert.fail('unexpected send')) {
  const data = staffData();
  data.teachers.push(
    { id: 'a', name: '<강사>', status: '재직', email: 'Test@Example.invalid' },
    { id: 'b', name: '퇴직자', status: '퇴직', email: 'former@example.invalid' },
    { id: 'c', name: '미입력', status: '휴직' },
  );
  const events = {}, notices = [];
  let ui, dialog;
  const dom = globalThis.document;
  try {
    globalThis.document = { addEventListener: (name, listener) => { events[name] = listener; } };
    ui = makeStaff({
      get: () => data,
      sendTeacherContact,
      esc: (value) => String(value).replaceAll('<', '&lt;'),
      icon: () => '',
      header: () => '',
      empty: () => '',
      dateKey: () => '2026-12-28',
      render: () => {},
      toast: (text) => notices.push(text),
      openDialog: (title, body, save, submit) => { dialog = { title, body, save, submit }; },
    });
  } finally {
    if (dom === undefined) delete globalThis.document;
    else globalThis.document = dom;
  }
  function click(staffAction, staffId) {
    dialog = null;
    const dataset = { staffAction, staffKind: 'teachers', staffId };
    events.click({ target: { closest: () => ({ dataset }) } });
    return dialog;
  }
  ui.page('work');
  click('tab', 'teachers');
  return { ui, data, notices, open: (id) => click('contact', id) };
}

const form = (body) => new Map([['body', body], ['teacherEmail', 'other@example.invalid']]);

test('signed-in staff only enter a message for the selected teacher, without extra authentication', () => {
  const { ui, data, notices, open } = office();
  assert.equal(ui.page('work').match(/>강사 연락</g).length, 2);
  assert.equal(open('b'), null);
  assert.equal(open('c'), null);
  assert.match(notices.at(-1), /수신 계정.*편집/);
  data.teachers[2].email = 'wrong/address';
  assert.equal(open('c'), null);
  const modal = open('a');
  assert.equal(modal.title, '강사 연락');
  assert.equal(modal.submit, '보내기');
  assert.match(modal.body, /&lt;강사> 강사/);
  assert.doesNotMatch(modal.body, /@|이메일|로그인|인증|입력어|<input|<select/);
  assert.equal(modal.body.match(/<textarea/g).length, 1);
  assert.match(modal.body, /maxlength="1200" required/);
  assert.doesNotMatch(ui.page('students'), /강사 연락/);
  assert.equal(open('a'), null);
});

test('contact validates, keeps the draft retryable and suppresses duplicate sends', async () => {
  const calls = [];
  const { open, notices } = office(async (...args) => {
    calls.push(args);
    if (calls.length === 1) throw Error('offline');
  });
  const { save } = open('a');
  await assert.rejects(save(form(' \t ')), /입력/);
  await assert.rejects(save(form('가'.repeat(1201))), /1,200/);
  assert.equal(calls.length, 0);
  await assert.rejects(save(form(' 확인 바랍니다. ')), /offline/);
  assert.equal(notices.length, 0);
  const pending = save(new Map([['body', ' 확인 바랍니다. ']]));
  await assert.rejects(save(form('duplicate')), /전송 중/);
  assert.deepEqual(await pending, { quiet: true });
  const expected = ['a', '확인 바랍니다.', 'Test@Example.invalid'];
  assert.deepEqual(calls, [expected, expected]);
  assert.match(notices[0], /알림을 보냈습니다/);
});

test('a reassigned address, retirement or a changed staff session invalidates an open contact form', async () => {
  const { data, ui, open } = office();
  let modal = open('a');
  data.teachers[0].email = 'new@example.invalid';
  await assert.rejects(modal.save(form('확인')), /최신/);
  modal = open('a');
  data.teachers[0].status = '퇴직';
  await assert.rejects(modal.save(form('확인')), /최신/);
  data.teachers[0].status = '재직';
  modal = open('a');
  ui.reset();
  await assert.rejects(modal.save(form('확인')), /최신/);
});
