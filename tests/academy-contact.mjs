import test from 'node:test';
import assert from 'node:assert/strict';
import { teacherContact } from '../communication.js';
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
test('contacts only appear in teacher received and staff sent feeds',()=>{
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
    uiState.mode='parent';uiState.profile={studentId:'x'};
    ui.sync();
    stale([contact]);
    await click('open');
    assert.doesNotMatch(doms[0].innerHTML,/실무자 연락|다음 수업/);
    assert.doesNotMatch(ui.bellView(),/읽지 않음/);
  } finally {
    for (const [k,v] of Object.entries(before)) if (v===undefined) delete globalThis[k];else globalThis[k]=v;
  }
});
