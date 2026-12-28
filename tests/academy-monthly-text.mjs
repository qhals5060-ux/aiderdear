import test from 'node:test';
import assert from 'node:assert/strict';
import { makeFeedback } from '../feedback-text.js';
import { monthlyText } from '../monthly-text.js';

const period = {
  studentName: '예시', courseTitle: '독서반', startWeek: 5, endWeek: 8,
};
const report = (...entries) => monthlyText({ ...period, entries });

test('monthly prose preserves qualifiers and changes, not unsent or adjacent weeks', () => {
  const text = report(
    {week:4, text:'앞 기간의 발표 내용입니다.'},
    {week:7, text:'이번 주에는 스스로 본문에서 근거를 찾았지만 설명은 아직 어려워했습니다. 다음 수업에서는 근거를 연결하는 연습을 하겠습니다.'},
    {week:6, text:'전달 전 발표 내용입니다.',feedbackSent:false},
    {week:5, text:'처음에는 발표에 참여하지 못했습니다. 다음 수업에서는 발표를 연습하겠습니다.'},
    {week:9, text:'뒤 기간의 어휘 내용입니다.'},
  );
  assert.doesNotMatch(text, /주차|안녕하세요|발표를 연습하겠습니다/);
  assert.match(text, /스스로 본문에서 근거를 찾았지만 설명은 아직 어려워했습니다/);
  assert.match(text, /근거를 연결하는 연습을 하겠습니다\.$/);
  assert.doesNotMatch(text, /전달 전|기간의|발표를 연습하겠습니다|이번 주|성장|향상/);
});

test('repeated sentences appear once, homework blocks and administrative notes are omitted', () => {
  const observation = '주장과 근거를 구분해 정확하게 설명했습니다.';
  const text = report(
    {week:5,text:'안녕하세요, 보호자님.\n\n' + observation + '\n[이번 주 과제]\n1. 고쳐 쓰기\n어휘 복습을 꼭 해 주세요.'},
    {week:6,text:'특히 ' + observation + '\n1. 고정 과제\n- 학습지 완성\n시험은 다음 주입니다.'},
    {week:7,text:'수업 관련 문의는 전화로 주세요.\n[안내]\n- CORE 문제풀이'},
  );
  assert.equal(text.split(observation).length, 2);
  assert.doesNotMatch(text, /학습지|고쳐 쓰기|전화|CORE|복습|시험|안내/);
  assert.doesNotMatch(text, /안녕하세요|주차|성장과 변화/);
});

test('growth connects initial difficulty, coaching, independent application and next goal', () => {
  const text = report(
    {week:5,text:'발표할 때 근거를 찾는 데 어려움이 있었습니다. 본문을 살펴보며 주장과 근거의 연결을 함께 연습했습니다.'},
    {week:8,text:'이제는 주장에 맞는 근거를 스스로 찾아 발표합니다. 아직 문단 사이의 연결이 어색한 경우가 있습니다.'},
  );
  assert.match(text,/\[지도 초점\].*어려움.*함께 연습했습니다.*\[성장과 변화\].*스스로 찾아 발표합니다.*\[보완점과 지도 방향\].*연결이 어색.*연결 문장/s);
  assert.doesNotMatch(text,/주차/);
});

test('no prose from empty, administrative or uninterpretable feedback', () => {
  for (const text of ['', null, '안녕하세요.\n[안내]\n- 과제 내용', 'Thank you!', '🎉', '오늘 수업은 휴강입니다. 학원으로 연락 주세요.']) {
    assert.equal(report({week:5,text}), '');
  }
});

test('generated weekly messages retain real observations without the template or handouts', () => {
  for (const format of ['list', 'message']) {
    const entries = [5,6,7,8].map(week=>({week,text:makeFeedback({
      format, name:'예시', teacher:'김예시', course:'독서반', variant:week,
      attitude:'조용하지만 집중', strengths:['주장·근거 명확','독해력'],
      improvements:['맞춤법·고쳐쓰기'], notices:{core:true,flare:true,other:'일정 변경'},
    })}));
    const text = report(...entries);
    assert.match(text, /주장|근거|독해|글의 내용/);
    assert.match(text, /맞춤법|고치|문장/);
    assert.doesNotMatch(text, /FLARE|CORE|일정 변경|김예시|문해와 사유|좋았던 점|피드백을/);
    assert.equal(text,report(...entries));
    assert.ok(text.length < 600);
  }
});
