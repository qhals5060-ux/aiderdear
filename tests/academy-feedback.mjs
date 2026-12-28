import test from 'node:test';
import assert from 'node:assert/strict';
import { choices, makeFeedback, feedbackPreferences } from '../feedback-text.js';

test('style and length are the only saved preferences, with a safe default of 400', () => {
  assert.deepEqual(feedbackPreferences(), { style: 'warm', targetLength: 400 });
  assert.deepEqual(feedbackPreferences({ style: 'unknown', targetLength: 'oops' }), feedbackPreferences());
  assert.deepEqual(
    feedbackPreferences({ style: 'concise', targetLength: '250', extra: 'never store', notice: 'private' }),
    { style: 'concise', targetLength: 250 },
  );
});
test('feedback styles and target lengths change the editable message, with notices counted', () => {
  const input = {
    format: 'message',
    name: '김윤환',
    course: '예비초6 논리반',
    topic: '동물농장',
    attitude: '차분·성실',
    strengths: ['핵심 쟁점 파악', '질문·배우려는 열의'],
    improvements: ['생각 더 깊이'],
    encourage: true,
    notices: { core: true, flare: true, other: '교재 준비' },
  };
  const styles = ['warm', 'formal', 'concise', 'detailed'];
  assert.equal(new Set(styles.map((style) => makeFeedback({ ...input, style }))).size, 4);
  assert.equal(makeFeedback(input), makeFeedback({ ...input, style: 'warm', targetLength: 400 }));
  for (const style of styles)
    for (const n of [250, 400, 600]) {
      const value = makeFeedback({ ...input, style, targetLength: n });
      assert.ok(Math.abs(n - value.length) < 45);
      assert.ok(value.endsWith('\n\n[안내]\n- CORE 문제풀이\n- FLARE 고쳐쓰기\n- 교재 준비'));
      assert.doesNotMatch(value, /undefined|null/);
    }
});
test('notices are independently optional and drafting never truncates manual text', () => {
  const long = '직접 작성한 문장을 유지합니다. '.repeat(30).trim();
  const input = { format: 'message', extra: long, targetLength: 250 };
  assert.ok(makeFeedback(input).includes(long));
  assert.doesNotMatch(makeFeedback({ ...input, notices: { other: ' ' } }), /\[안내\]/);
  assert.ok(makeFeedback({ ...input, notices: { core: true } }).endsWith('[안내]\n- CORE 문제풀이'));
  assert.ok(makeFeedback({ ...input, notices: { flare: true } }).endsWith('[안내]\n- FLARE 고쳐쓰기'));
  assert.ok(makeFeedback({ ...input, notices: { other: '기타 공지' } }).endsWith('[안내]\n- 기타 공지'));
});

test('choice labels match the supplied Korean checklist and remain grouped', () => {
  assert.deepEqual(choices.attitude, [
    '차분·성실',
    '조용하지만 집중',
    '흐트러짐 없는 집중',
    '적극 참여',
    '밝고 활발',
    '초반 조용→몰입',
    '질문하며 파고듦',
    '경청',
    '지난번보다 성장',
  ]);
  assert.deepEqual(Object.keys(choices.strengths), ['공통', '토론·발표', '글쓰기']);
  assert.deepEqual(Object.keys(choices.improvements), ['공통', '토론·발표', '글쓰기']);
  assert.equal(Object.values(choices.strengths).flat().length, 16);
  assert.equal(Object.values(choices.improvements).flat().length, 12);
});

test('greeting omits empty teacher and branch without placeholders', () => {
  const plain = makeFeedback({ name: '가상민서', attitude: '차분·성실' });
  assert.ok(plain.startsWith('안녕하세요, 문해와 사유입니다.'));
  assert.doesNotMatch(plain, /undefined|null|담당 강사|지점명|\[이름\]/);
  const signed = makeFeedback({ branch: '가상점', teacher: '테스트강사' });
  assert.ok(signed.startsWith('안녕하세요, 문해와 사유 가상점 테스트강사입니다.'));
});

test('Korean names receive natural first-name particles including compound surnames', () => {
  assert.match(makeFeedback({ name: '김태준', attitude: '경청' }), /태준이는/);
  assert.doesNotMatch(makeFeedback({ name: '김태준', attitude: '경청' }), /김태준이는|태준는/);
  assert.match(makeFeedback({ name: '최지우', attitude: '경청' }), /지우는/);
  assert.doesNotMatch(makeFeedback({ name: '최지우', attitude: '경청' }), /지우이는/);
  assert.match(makeFeedback({ name: '남궁민수', attitude: '경청' }), /민수는/);
  assert.match(makeFeedback({ name: '민서', attitude: '경청' }), /민서는/);
  assert.match(makeFeedback({ name: 'Alex', attitude: '경청' }), /Alex 학생은/);
});

test('selection caps are applied after validation and deduplication', () => {
  const result = makeFeedback({
    strengths: ['없는 항목', '독해력', '독해력', '어휘·표현', '과제 성실'],
    improvements: ['생각 더 깊이', '생각 더 깊이', '말이 꼬임', '끝까지 완성', '집중 유지'],
  });
  const strengthSection = result.split('좋았던 점\n')[1].split('\n\n')[0];
  const nextSection = result.split('함께 연습할 점\n')[1].split('\n\n')[0];
  assert.equal(strengthSection.split('\n').length, 2);
  assert.equal(nextSection.split('\n').length, 3);
  assert.doesNotMatch(result, /없는 항목|과제를 성실|집중의 흐름을 이어가겠습니다/);
});

test('summary and extra preserve supplied literal text without invented observations', () => {
  const summary = '교사가 직접 적은 수업 설명입니다.\n두 번째 줄도 그대로 둡니다.';
  const extra = '준비물: 교재 2권, 색연필';
  const result = makeFeedback({ course: '가상 독해반', topic: '동물농장', lessonType: '독해', summary, extra });
  assert.ok(result.includes(summary));
  assert.ok(result.includes(extra));
  assert.match(result, /수업 주제: 동물농장/);
  assert.doesNotMatch(result, /독해 독해|좋았던 점|함께 연습할 점|차분하고 성실/);
  const deduplicated = makeFeedback({ summary: extra, extra });
  assert.equal(deduplicated.split(extra).length - 1, 1);
});

test('UI lesson aliases remain natural and do not duplicate the word lesson', () => {
  for (const lessonType of ['토론', '독해', '글쓰기', '문법', '종합', '', '통합 수업', '토론·발표', '모의UN']) {
    const result = makeFeedback({ lessonType });
    assert.doesNotMatch(result, /수업 수업|undefined|null/);
  }
  assert.match(makeFeedback({ lessonType: '통합 수업' }), /통합 수업/);
  assert.match(makeFeedback({ lessonType: '토론·발표' }), /토론·발표 수업/);
  assert.doesNotMatch(makeFeedback({ course: '모의UN', lessonType: '모의UN' }), /모의UN 모의UN/);
});

test('all supplied labels produce constructive text; empty or unknown options add no claims', () => {
  for (const attitude of choices.attitude) {
    assert.match(makeFeedback({ name: '김태준', attitude }), /태준이는/);
  }
  for (const label of Object.values(choices.strengths).flat()) {
    const result = makeFeedback({ strengths: [label] });
    assert.match(result, /좋았던 점\n• /);
    assert.doesNotMatch(result, /undefined/);
  }
  for (const label of Object.values(choices.improvements).flat()) {
    const result = makeFeedback({ improvements: [label] });
    assert.match(result, /함께 연습할 점\n• /);
    assert.doesNotMatch(result, /말이 꼬임|어조가 단정적|못합니다|문제 학생|부족합니다|undefined/);
  }
  assert.doesNotMatch(
    makeFeedback({ attitude: '없는 태도', strengths: null, improvements: ['없는 보완'] }),
    /없는 태도|없는 보완|좋았던 점|함께 연습할 점/,
  );
});

test('variants are deterministic, change wording, and never mutate selections', () => {
  const input = {
    name: '최지우',
    lessonType: '글쓰기',
    attitude: '차분·성실',
    strengths: ['글의 짜임'],
    improvements: ['맞춤법·고쳐쓰기'],
    encourage: true,
  };
  const original = JSON.stringify(input);
  const outputs = Array.from({ length: 32 }, (_, variant) => makeFeedback({ ...input, variant }));
  assert.equal(new Set(outputs).size, 32);
  assert.equal(makeFeedback({ ...input, variant: 14 }), outputs[14]);
  assert.notEqual(outputs[0], outputs[1]);
  assert.equal(JSON.stringify(input), original);
  assert.equal(makeFeedback({ variant: Number.NaN }), makeFeedback({ variant: 0 }));
});

test('encouragement is optional and only enabled explicitly', () => {
  assert.doesNotMatch(makeFeedback({ encourage: false }), /가정에서도|따뜻한 격려/);
  assert.doesNotMatch(makeFeedback({ encourage: 'true' }), /가정에서도|따뜻한 격려/);
  assert.match(makeFeedback({ encourage: true }), /가정에서도 따뜻한 격려/);
});

test('message format flows as parent-facing paragraphs with a professional optional signature', () => {
  const result = makeFeedback({
    format: 'message',
    name: '김도윤',
    teacher: '테스트 강사',
    branch: '가상점',
    topic: '동물농장',
    lessonType: '토론',
    summary: '등장인물의 선택을 근거와 함께 살펴보았습니다.',
    attitude: '차분·성실',
    strengths: ['핵심 쟁점 파악', '주장·근거 명확'],
    improvements: ['주장과 근거 연결'],
    extra: '다음 시간에는 교재를 준비해 주세요.',
    encourage: true,
  });
  assert.ok(result.startsWith('안녕하세요, 문해와 사유 가상점 테스트 강사입니다.'));
  assert.doesNotMatch(result, /강사 강사|좋았던 점|함께 연습할 점|수업 주제:|•|:/);
  assert.match(result, /오늘은 도윤이와 함께 ‘동물농장’을 주제로 토론 수업을 진행했습니다\./);
  assert.match(result, /도윤이는 차분하고 성실한 태도로/);
  assert.match(result, /등장인물의 선택을 근거와 함께 살펴보았습니다\./);
  assert.match(result, /다음 시간에는 교재를 준비해 주세요\./);
  assert.match(result, /가정에서도 따뜻한 격려/);
  assert.equal(result.split('\n\n').length, 5);
  assert.ok(makeFeedback({ format: 'message' }).startsWith('안녕하세요, 문해와 사유입니다.'));
  assert.ok(
    makeFeedback({ format: 'message', teacher: '테스트강사님' }).startsWith(
      '안녕하세요, 문해와 사유 테스트 강사입니다.',
    ),
  );
});

test('message topic particles handle Korean endings while name particles remain natural', () => {
  assert.match(
    makeFeedback({ format: 'message', name: '이지아', topic: '민주주의', attitude: '경청' }),
    /지아와 함께 ‘민주주의’를 주제로/,
  );
  assert.match(
    makeFeedback({ format: 'message', name: '이지아', topic: '민주주의', attitude: '경청' }),
    /지아는/,
  );
  assert.match(makeFeedback({ format: 'message', topic: 'AI' }), /‘AI’를 주제로/);
  assert.match(makeFeedback({ format: 'message', topic: 'UN' }), /‘UN’을 주제로/);
  assert.doesNotMatch(makeFeedback({ format: 'message', lessonType: '통합 수업' }), /수업 수업/);
});

test('message regeneration changes consecutive wording deterministically without altering input', () => {
  const input = {
    format: 'message',
    name: '이지아',
    topic: '과학 이야기',
    lessonType: '독해',
    attitude: '경청',
    strengths: ['독해력', '과제 성실'],
    improvements: ['생각 더 깊이'],
  };
  const original = JSON.stringify(input);
  const outputs = Array.from({ length: 32 }, (_, variant) => makeFeedback({ ...input, variant }));
  assert.equal(new Set(outputs).size, 32);
  assert.equal(outputs[21], makeFeedback({ ...input, variant: 21 }));
  assert.equal(JSON.stringify(input), original);
  for (let variant = 1; variant < 32; variant++) {
    assert.notEqual(outputs[variant], outputs[variant - 1]);
    assert.notEqual(
      makeFeedback({ format: 'message', variant }),
      makeFeedback({ format: 'message', variant: variant - 1 }),
    );
  }
  assert.equal(makeFeedback({ name: '이지아' }), makeFeedback({ name: '이지아', format: 'list' }));
});
