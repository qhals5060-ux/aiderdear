import test from 'node:test';
import assert from 'node:assert/strict';
import { demoData } from '../academy-demo.js';
import { endOfClass, validateData } from '../academy-domain.js';
test('class ends exactly three hours after start and empty schedules stay empty', () => {
  assert.equal(endOfClass('18:00'), '21:00');
  assert.equal(endOfClass('10:00'), '13:00');
  assert.equal(endOfClass('10:30'), '13:30');
  assert.equal(endOfClass('22:30'), '01:30');
  assert.equal(endOfClass(''), '');
  const d = demoData();
  d.courses[0].start = '22:30';
  d.courses[0].end = endOfClass('22:30');
  assert.doesNotThrow(() => validateData(d));
});
test('demo has one standalone sample, never reads Firebase or persists local edits', async () => {
  globalThis.location = new URL('https://example.invalid/?preview=1#courses');
  globalThis.sessionStorage = {
    getItem() {
      throw Error('private storage accessed');
    },
  };
  const { store } = await import('../academy-store.js?isolated-sample');
  await store.init();
  const d = store.snapshot.data;
  assert.equal(d.courses.length, 1);
  assert.equal(d.courses[0].title, '예비초6 논리반');
  assert.equal(d.students.length, 1);
  assert.equal(d.students[0].name, '김윤환');
  assert.equal(d.students[0].parentPhone, '');
  assert.equal(store.snapshot.mode, 'demo');
  assert.equal(store.snapshot.canWrite, true);
  d.records[0].feedback = '임시 입력';
  await store.save(d);
  assert.equal(store.snapshot.data.records[0].feedback, '임시 입력');
  await store.init();
  assert.equal(store.snapshot.data.records[0].feedback, '');
  await assert.rejects(store.getBoard('academyLibrary'));
});
