import test from 'node:test';
import assert from 'node:assert/strict';
import { hasDevices,clearDevices,forgetDevice,rememberDevice,deviceLogin } from '../family-device.js';
import { familyKey,newFamilyCode } from '../family-data.js';
import { familyViews } from '../family.js';
import { borrowTitles } from '../shared-data.js';
import { defaultBooks } from '../catalog.js';

let idb;
try { idb = await import(process.env.ACADEMY_FAKE_IDB || 'fake-indexeddb'); } catch {}
const phone = '010-1234-5678';
test('browser enrollment is private to its browser and mobile number and can be removed', {skip:!idb},async()=>{
  globalThis.indexedDB = new idb.IDBFactory();
  const browser = globalThis.indexedDB;
  const code = newFamilyCode();
  const link = await familyKey(phone, code);
  assert.equal(await hasDevices(),false);
  assert.equal(await deviceLogin(phone),null);
  const id=await rememberDevice(phone,link);
  assert.equal(await hasDevices(),true);
  const reload = await import('../family-device.js?reload');
  assert.deepEqual(await reload.deviceLogin('+82 10-1234-5678'),{id,link});
  assert.equal(await reload.deviceLogin('01012345670'),null);
  await assert.rejects(deviceLogin('1'));
  await assert.rejects(rememberDevice(phone,''));
  const stored=await new Promise((resolve,reject)=>{
    const db=indexedDB.open('munsayu-family-devices');
    db.onsuccess=()=>{
      const read=db.result.transaction('bindings').objectStore('bindings').get(id);
      read.onsuccess=()=>{db.result.close();resolve(read.result)};
      read.onerror=()=>reject(read.error);
    };
  });
  assert.equal(stored.key.extractable,false);
  assert.deepEqual(Object.keys(stored).sort(), ['id','iv','key','sealed']);
  assert.ok(!JSON.stringify(stored).includes(code));
  assert.ok(!JSON.stringify(stored).includes(link));
  assert.ok(!JSON.stringify(stored).includes(phone));
  globalThis.indexedDB=new idb.IDBFactory();
  assert.equal(await reload.deviceLogin(phone),null);
  globalThis.indexedDB=browser;
  const second=await familyKey(phone,newFamilyCode());
  await rememberDevice(phone,second);
  await forgetDevice(id);
  assert.equal((await deviceLogin(phone)).link,second);
  const other=await rememberDevice('01012345679',link);
  assert.equal((await deviceLogin(phone)).link,second);
  await forgetDevice(other);
  assert.equal(await deviceLogin('01012345679'),null);
  await clearDevices();
  assert.equal(await hasDevices(),false);
});
test('parents can use a remembered number or opt to enter a fresh code',()=>{
  const ui=familyViews({icon:()=>'',esc:String,btn:(s,a)=>'<button data-action="'+a+'">'+s+'</button>'});
  const fresh=ui.login({role:'parent'}), known=ui.login({role:'parent',parentSaved:true});
  assert.match(fresh,/name="code"/);
  assert.match(fresh,/name="remember"/);
  assert.match(known,/name="phone"/);
  assert.doesNotMatch(known,/name="code"/);
  assert.match(known,/parent-clear/);
  assert.match(ui.login({role:'parent',parentSaved:true,useCode:true}),/name="code"/);
});
test('parent tabs and deep links never render the teaching files',()=>{
  const ui=familyViews({icon:()=>'',esc:String,btn:()=>''});
  for (const tab of ['library','vault','attendance','feedback','report','loans','records','attachments']) {
    const html=ui.portal({tab,books:[{name:'private.pdf'}],profile:{studentName:'학생',loans:[],records:[]}});
    assert.equal((html.match(/role="tab"/g)||[]).length,5);
    assert.match(html,/data-id="attendance"/);
    assert.match(html,/피드백 · 첨삭/);
    assert.match(html,/data-id="report"/);
    assert.doesNotMatch(html,/교재|library|book-download|private\.pdf|파일 보관함|vault/);
  }
});
test('borrow projection publishes only current book titles, not counts, notes or locations',()=>{
  const books=defaultBooks();
  books[0].note='Private';books[1].location='Office';books[2].total=6;
  const list=borrowTitles(books);
  assert.equal(list.length,10);
  assert.deepEqual(list, books.map(b=>b.title));
  assert.equal(borrowTitles(books.slice(1)).length,9);
  assert.doesNotMatch(JSON.stringify(list),/Private|Office|note|location|total/);
  assert.throws(()=>borrowTitles([{...books[0],title:'A\nB'}]));
});
