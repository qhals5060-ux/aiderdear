import test from 'node:test';
import assert from 'node:assert/strict';
import { attachmentDate, createInitialData, validateData } from '../academy-domain.js';
import { familyChanges, familyProjection } from '../family-data.js';
import { forLesson } from '../staff-lessons.js';

const legacy = {
  id: 'file1', studentId: 'student1', name: '1219_첨삭.pdf',
  size: 180, type: 'application/pdf', createdAt: '2026-12-21T01:23:00Z',
};

test('legacy correction dates use filename prefixes, then Korea upload day', () => {
  const createdAt = '2026-12-31T15:05:30Z';
  for (const name of ['1226_첨삭.pdf', '20261226_첨삭.pdf', '2026-12-26.pdf', '12.26 답안.jpg'])
    assert.equal(attachmentDate({ name, createdAt }), '2026-12-26');
  for (const name of ['첨삭.pdf', '2026-02-30.pdf', '123456_사진.png', '1331_file.pdf'])
    assert.equal(attachmentDate({ name, createdAt }), '2027-01-01');
  assert.equal(attachmentDate({ name: '0102_답안.jpg', createdAt: '2026-12-30T06:00:00Z' }), '2027-01-02');
  assert.equal(attachmentDate({ name: '2024_02_29.pdf' }), '2024-02-29');
  assert.equal(attachmentDate({ name: '1219.pdf' }), '');
  assert.equal(attachmentDate({ createdAt: 'bad date' }), '');
  assert.equal(attachmentDate(undefined), '');
});

test('a chosen lesson date overrides a conflicting filename, including staff alert selection', () => {
  const file = { ...legacy, lessonDate: '2026-12-26' };
  assert.equal(attachmentDate(file), file.lessonDate);
  assert.equal(forLesson(file, '2026-12-26'), true);
  for (const day of ['2026-12-19', '2026-12-21', '']) assert.equal(forLesson(file, day), false);
  assert.equal(forLesson(legacy, '2026-12-19'), true);
});

test('changing a lesson day updates only the linked child and preserves the upload timestamp', () => {
  const data = createInitialData();
  data.students = ['student1', 'student2'].map((id, i) => ({
    id, name: '연습 학생', courseIds: [], parentKey: (i ? 'b' : 'a').repeat(64),
  }));
  data.attachments = [legacy, { ...legacy, id: 'file2', studentId: 'student2', name: '별도.png', type: 'image/png' }];
  const previous = validateData(data);
  const projected = familyProjection('owner', data.students[0], previous);
  assert.equal(attachmentDate(projected.attachments[0]), '2026-12-19');
  assert.deepEqual(familyChanges('owner', previous, data), []);
  for (const lessonDate of ['', null, '2026-02-29', '2026-12-26T00:00:00Z']) {
    data.attachments[0] = { ...legacy, lessonDate };
    assert.throws(() => validateData(data), /첨삭 수업일/);
  }
  data.attachments[0] = { ...legacy, lessonDate: '2026-12-26' };
  const changes = familyChanges('owner', previous, validateData(data));
  assert.equal(changes.length, 1);
  assert.equal(changes[0].key, data.students[0].parentKey);
  assert.deepEqual(changes[0].profile.attachments, [{ ...projected.attachments[0], lessonDate: '2026-12-26' }]);
  assert.equal(changes[0].profile.attachments[0].createdAt, legacy.createdAt);
});

test('attaching a correction saves the selected day and rejects invalid dates before commit', async (t) => {
  globalThis.location = new URL('http://localhost/?preview=1');
  globalThis.sessionStorage = { getItem: () => null };
  t.after(() => {
    delete globalThis.location;
    delete globalThis.sessionStorage;
  });
  const { store } = await import('../academy-store.js?attachment-day-test');
  await store.init();
  const pdf = new File(['%PDF-1.4\n%%EOF'], legacy.name, { type: legacy.type });
  const file = await store.attach(pdf, 'sample-student', '2026-12-26');
  assert.equal(file.lessonDate, '2026-12-26');
  await assert.rejects(store.attach(pdf, 'sample-student', '2026-12-32'), /첨삭 수업일/);
  assert.deepEqual(store.snapshot.data.attachments, [file]);
});
