import test from 'node:test';
import assert from 'node:assert/strict';

// Optional integration fixture; production has no runtime package dependencies.
// Run with ACADEMY_FAKE_IDB pointing to fake-indexeddb's ESM entry, or install
// fake-indexeddb in the development environment before running this file.
let idb;
try { idb = await import(process.env.ACADEMY_FAKE_IDB || 'fake-indexeddb'); } catch {}
test('IndexedDB roundtrip, files/backup, multi-tab conflicts and rollback', {skip: !idb}, async () => {
  globalThis.indexedDB = new idb.IDBFactory();
  const savedSession = new Map();
  globalThis.sessionStorage = {getItem: key => savedSession.get(key) || null, setItem: (key, value) => savedSession.set(key, value), removeItem: key => savedSession.delete(key)};
  const downloads = [];
  globalThis.document = {body: {append() {}}, createElement() { return {click() {downloads.push(this.download);}, remove() {}}; }};
  // Object URLs need no timer in tests; keep the store's production cleanup timer
  // from extending the node test process after a successful download.
  const nativeTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (...args) => { const timer = nativeTimeout(...args); timer.unref?.(); return timer; };
  const {store} = await import('../academy-store.js?storage-test-one');
  await assert.rejects(store.save(store.snapshot.data), /기록을 정상적으로/);
  await store.useLocal(); assert.equal(store.snapshot.canWrite, true);
  const data = store.snapshot.data;
  data.courses.push({id:'course-1',title:'테스트 강좌',days:[],start:'',end:'',description:''});
  data.students.push({id: 'student-1', name: '테스트학생', grade: '초5', parentName: '학부모', parentPhone: '010-0000-0000', courseIds: ['course-1'], notes: ''});
  const saving = store.save(data);
  await assert.rejects(store.save(data), /저장 중/); await saving;
  assert.equal(store.snapshot.data.students[0].name, '테스트학생');
  const pdf = new File(['%PDF-1.4\n%%EOF'], '첨삭.pdf', {type: 'application/pdf'});
  const metadata = await store.attach(pdf, 'student-1');
  assert.equal(store.snapshot.data.attachments.length, 1);
  const downloaded = await store.openAttachment(metadata.id); assert.equal(await downloaded.text(), await pdf.text());
  assert.equal(downloads.at(-1), '첨삭.pdf');
  const backup = await store.exportBackup(); assert.equal(backup.files.length, 1);
  await store.removeAttachment(metadata.id); assert.equal(store.snapshot.data.attachments.length, 0);
  await store.importBackup(new File([JSON.stringify(backup)], 'backup.json', {type: 'application/json'}));
  assert.equal(store.snapshot.data.attachments.length, 1);
  assert.equal(await (await store.openAttachment(metadata.id)).text(), await pdf.text());
  const hostile = structuredClone(backup); hostile.data.students[0].id = 'x" onmouseover="alert(1)';
  await assert.rejects(store.importBackup(new File([JSON.stringify(hostile)], 'bad.json')), /ID/);
  assert.equal(store.snapshot.data.students[0].id, 'student-1');
  const {store: secondTab} = await import('../academy-store.js?storage-test-two'); await secondTab.useLocal();
  const secondData = secondTab.snapshot.data; secondData.students[0].name = '다른 탭에서 수정'; await secondTab.save(secondData);
  const staleData = store.snapshot.data; staleData.students[0].name = '오래된 창 수정';
  await assert.rejects(store.save(staleData), /다른 창/);
  assert.equal(store.snapshot.data.students[0].name, '테스트학생');
  await store.useLocal(); assert.equal(store.snapshot.data.students[0].name, '다른 탭에서 수정');
  await store.logout(); assert.equal(store.snapshot.data.students.length, 0); assert.equal(store.snapshot.canWrite, false);
  await assert.rejects(store.save(data), /기록을 정상적으로/);
  await store.useLocal(); assert.equal(store.snapshot.data.students[0].name, '다른 탭에서 수정');
  globalThis.setTimeout = nativeTimeout;
});
