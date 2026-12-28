import test from 'node:test';
import assert from 'node:assert/strict';
import { staffContact, teacherContact } from '../communication.js';
import { entries } from '../inbox-data.js';
import { inboxUI } from '../inbox-ui.js';

const id = 'df9c8b09-6a59-43de-a645-488be0ce01af';
const now = '2026-12-28T03:00:00Z';
const email = 'test@example.invalid';
const teachers = [{id:'t',name:'강사',status:'재직',email:'Test@Example.invalid'}];
const {contact,job} = teacherContact(teachers,'t','  다음 수업 <확인>  ',email,id,now);

test('teacher contact pairs exactly one recipient with a content-free push',()=>{
  assert.deepEqual(contact,{id,teacherEmail:email,body:'다음 수업 <확인>',createdAt:now});
  assert.deepEqual(job,{kind:'contact',refId:id,teacherEmail:email,ownerId:'staff-shared',familyKey:'',
    createdAt:now,status:'pending'});
  for(const [who,body,expect] of [['t',' ',email],['t','X'.repeat(1201),email],['none','hi',email],
    ['t','hi','changed@example.invalid']]) assert.throws(()=>teacherContact(teachers,who,body,expect,id,now));
  for(const changed of [{email:''},{email:'a/b@test.invalid'},{status:'퇴직'}])
    assert.throws(()=>teacherContact([{...teachers[0],...changed}],'t','hi',email,id,now));
});
test('teacher messages and replies preserve direction and omit private content from push jobs',()=>{
  const who={uid:'teacher01',email:teachers[0].email};
  const reply='5eb67f97-74b5-4bc6-94c9-c87db21dc34d';
  const sent=staffContact(who,'  확인했습니다.  ',reply,now,id);
  assert.deepEqual(sent.contact,{id:reply,teacherEmail:email,sender:'teacher',replyTo:id,createdAt:now,body:'확인했습니다.'});
  assert.deepEqual(sent.job,{kind:'staffContact',refId:reply,teacherEmail:email,ownerId:who.uid,
    familyKey:'',createdAt:now,status:'pending'});
  assert.ok(!('replyTo' in staffContact(who,'수업 문의',reply,now).contact));
  assert.deepEqual(teacherContact(teachers,'t',contact.body,email,id,now,reply).contact,{...contact,replyTo:reply});
  for(const invalid of [null,{...who,uid:'staff-shared'},{...who,email:'bad'}])
    assert.throws(()=>staffContact(invalid,'문의',id,now));
  for(const [body,ref] of [[' ',id],['x'.repeat(1201),id],['답장',reply],['답장','bad/path']])
    assert.throws(()=>staffContact(who,body,reply,now,ref));
});
test('contacts respect delivery direction and never appear in family feeds',()=>{
  const rows = entries([],[],[],false,[contact]);
  assert.equal(rows[0].key,'contact_'+id);
  assert.equal(rows[0].inbound,true);
  assert.equal(entries([],[],[],false,[{...contact,outgoing:true}])[0].inbound,false);
  assert.deepEqual(entries([],[],[],true,[contact]),[]);
});
test('contact arrival updates teacher badge, read state and escaped body, switching roles clears it',async()=>{
  const uiState={ mode:'cloud',user:{uid:'t'},data:{students:[]} };
  const doms=[], toasts=[];
  let arrival, event;
  const before = Object.fromEntries(['document','location','window'].map(k=>[k,globalThis[k]]));
  try {
    globalThis.document={
      createElement(){
        const el={ addEventListener(){},setAttribute(){},close(){this.open=false},showModal(){this.open=true},
          replaceChildren(){this.innerHTML=''}, querySelector(){return {scrollTop:0}} };
        doms.push(el);return el;
      },
      body:{append(){}},addEventListener(key,listener){if(key==='click')event=listener},
      querySelectorAll:()=>[]
    };
    globalThis.window={addEventListener(){}};
    globalThis.location={hash:''};
    const store={ notificationContext:()=>({}),watchContacts(callback){arrival=callback;return ()=>{}},
      watchMessages:()=>()=>{},watchBoard:()=>()=>{},watchParking:()=>()=>{} };
    const ui=inboxUI({get:()=>uiState,store,esc:x=>x.replaceAll('<','&lt;'),toast:text=>toasts.push(text)});
    const click=(inbox,key)=>event({target:{closest:()=>({dataset:{inbox,key}})}});
    ui.sync();
    arrival([]);
    arrival([contact]);
    assert.match(ui.bellView(),/읽지 않음 1건/);
    assert.equal(toasts.length,1);
    assert.match(toasts[0],/실무자/);
    await click('open');
    assert.match(doms[0].innerHTML,/실무자 연락/);
    assert.match(doms[0].innerHTML,/data-inbox="staff-contact"/);
    assert.match(doms[0].innerHTML,/data-inbox="contact-reply"/);
    assert.match(doms[0].innerHTML,/&lt;확인/);
    assert.doesNotMatch(doms[0].innerHTML,/보류|대기 중|답변하기|대출 처리|반납 처리|학생 기록/);
    await click('read','contact_'+id);
    assert.doesNotMatch(ui.bellView(),/읽지 않음/);
    const stale=arrival;
    uiState.mode='staff';uiState.user.uid='office';
    ui.sync();arrival([{...contact,outgoing:true}]);await click('out');
    assert.match(doms[0].innerHTML,/받는 강사 · test@example.invalid/);
    uiState.data.teachers = [{ ...teachers[0], name: '예시강사' }];
    await click('out');
    assert.match(doms[0].innerHTML,/받는 강사 · 예시강사/);
    assert.doesNotMatch(doms[0].innerHTML, /test@example.invalid/);
    arrival([{...contact,outgoing:true},{id:'r',teacherEmail:email,replyTo:id,createdAt:now,body:'답변입니다',outgoing:false}]);
    await click('open');
    assert.match(doms[0].innerHTML,/보낸 강사 · 예시강사/);
    assert.match(doms[0].innerHTML,/원문[\s\S]*&lt;확인[\s\S]*답변입니다/);
    assert.match(doms[0].innerHTML,/data-inbox="contact-reply"/);
    assert.doesNotMatch(doms[0].innerHTML,/data-inbox="staff-contact"/);
    assert.match(ui.bellView(),/읽지 않음 1건/);
    uiState.mode='parent';uiState.profile={studentId:'x'};
    ui.sync();
    stale([contact]);
    await click('open');
    assert.doesNotMatch(doms[0].innerHTML,/실무자 연락|다음 수업|답변입니다|contact-reply|staff-contact/);
    assert.doesNotMatch(ui.bellView(),/읽지 않음/);
  } finally {
    for (const [k,v] of Object.entries(before)) if (v===undefined) delete globalThis[k];else globalThis[k]=v;
  }
});
