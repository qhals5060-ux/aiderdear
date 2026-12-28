import test from 'node:test';
import assert from 'node:assert/strict';
import { choices, makeFeedback, feedbackPreferences, validateQuiz } from '../feedback-text.js';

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

test('original observations remain available alongside expanded classroom and assessment choices', () => {
  assert.deepEqual(choices.attitude.slice(0, 9), [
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
  assert.ok(new Set(choices.attitude).size >= 15);
  const groups = ['공통', '토론·발표', '글쓰기', '어휘·독해', '과제·시험'];
  assert.deepEqual(Object.keys(choices.strengths), groups);
  assert.deepEqual(Object.keys(choices.improvements), groups);
  assert.ok(new Set(Object.values(choices.strengths).flat()).size >= 26);
  assert.ok(new Set(Object.values(choices.improvements).flat()).size >= 22);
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

test('all valid observations survive deduplication, including multiple attitudes', () => {
  const result = makeFeedback({
    attitude: ['적극 참여', '적극 참여', '없는 항목', '경청'],
    strengths: ['없는 항목', '독해력', '독해력', '어휘·표현', '과제 성실'],
    improvements: ['생각 더 깊이', '생각 더 깊이', '말이 꼬임', '끝까지 완성', '집중 유지'],
  });
  const strengthSection = result.split('좋았던 점\n')[1].split('\n\n')[0];
  const nextSection = result.split('함께 연습할 점\n')[1].split('\n\n')[0];
  assert.equal(strengthSection.split('\n').length, 3);
  assert.equal(nextSection.split('\n').length, 4);
  assert.equal(result.match(/적극적으로 참여했습니다/g)?.length, 1);
  assert.match(result, /다른 사람의 이야기를/);
  assert.doesNotMatch(result, /없는 항목/);
});

test('multiple styles are sanitized, remembered without observations and combined in messages', () => {
  const style = ['formal', 'warm', 'invalid', null, 'detailed', 'warm'];
  assert.deepEqual(feedbackPreferences({ style, targetLength: '600', quizCorrect: 3 }), {
    style: ['formal', 'warm', 'detailed'], targetLength: 600,
  });
  assert.deepEqual(feedbackPreferences({ style: ['unknown', '__proto__'] }), {
    style: ['warm'], targetLength: 400,
  });
  const input = { format: 'message', name: '김지우', teacher: '박선미', encourage: true, attitude: ['경청'] };
  const mixed = makeFeedback({ ...input, style });
  assert.match(mixed, /^안녕하십니까\. 문해와 사유 박선미 강사입니다\./);
  assert.match(mixed, /주목했는지/);
  assert.match(mixed, /애쓴 과정/);
  for (const key of ['formal', 'warm', 'detailed', 'concise']) {
    assert.notEqual(mixed, makeFeedback({ ...input, style: key }));
    assert.equal(makeFeedback({ ...input, style: [key] }), makeFeedback({ ...input, style: key }));
  }
});

test('vocabulary quiz fields never invent a result and validate counts even when one is blank', () => {
  for (const format of ['message', 'list']) {
    const quiz = (quizCorrect, quizTotal) => makeFeedback({ format, quizCorrect, quizTotal });
    assert.equal(quiz('', 20), quiz('', ''));
    assert.match(quiz('18', '20'), /어휘 퀴즈에서는 20문제 중 18문제를 맞혔습니다\./);
    assert.match(quiz(0, '20'), /어휘 퀴즈.*20문제 중 0개/);
    assert.match(quiz('0', ''), /어휘 퀴즈.*0개/);
    assert.match(quiz('5', ' '), /어휘 퀴즈에서는 5문제를/);
    assert.throws(() => quiz('11', '10'), /정답 수가 전체 문항 수보다/);
  }
  for (const value of ['-1', '.5', 'x', '1e2', 'Infinity', '1/2', '9007199254740992']) {
    assert.throws(() => validateQuiz(value, ''), /퀴즈 정답 수/);
    assert.throws(() => validateQuiz('', value), /퀴즈 전체 문항 수/);
  }
  assert.throws(() => validateQuiz('', 0), /1 이상/);
  assert.doesNotThrow(() => validateQuiz('5', 5));
});

test('feedback distinguishes basic and advanced vocabulary scores, unanswered quizzes and a real zero', () => {
  for (const format of ['message', 'list']) {
    const quiz = (quizBasic, quizAdvanced) => makeFeedback({ format, quizBasic, quizAdvanced });
    assert.equal(quiz('', ' '), makeFeedback({ format }));
    assert.match(quiz(0, ''), /어휘 시험에서는 기본 10문항 중 0개를 맞혔습니다\./);
    assert.doesNotMatch(quiz(0, ''), /심화/);
    assert.match(quiz('', 10), /어휘 시험에서는 심화 10문항 중 10개를 맞혔습니다\./);
    assert.doesNotMatch(quiz('', 10), /기본/);
    assert.match(quiz('8', '0'), /기본 10문항 중 8개, 심화 10문항 중 0개를 맞혔습니다\./);
    assert.throws(() => quiz(11, 0), /기본/);
    assert.throws(() => quiz(10, -1), /심화/);
    const scores = makeFeedback({ format, quizBasic: 9, quizAdvanced: 6, quizCorrect: 15, quizTotal: 20 });
    assert.match(scores, /기본 10문항 중 9개, 심화 10문항 중 6개/);
    assert.doesNotMatch(scores, /20문제 중|어휘 퀴즈/);
  }
});

test('homework and exam inputs become polite sentences without changing numeric facts', () => {
  const note = (homework, exam) => makeFeedback({ format: 'message', homework, exam });
  assert.match(note('빠짐없이 해 옴', '90/100'), /과제를 빠짐없이 해 왔습니다\. 시험 점수는 100점 만점에 90점입니다\./);
  assert.match(note('꼼꼼하게 완료', 0), /과제를 꼼꼼하게 마쳤습니다\. 시험 점수는 0점입니다\./);
  assert.match(note('빠짐없이 해 옴, 오답까지 꼼꼼히 정리'), /과제를 빠짐없이 해 왔습니다\. 오답까지 꼼꼼히 정리했습니다\./);
  assert.match(note('꼼꼼하게 해 옴'), /과제를 꼼꼼하게 해 왔습니다\./);
  assert.match(note('잘 해왔음'), /과제를 잘 해 왔습니다\./);
  for (const adverb of ['성실히', '성실하게']) assert.ok(note(adverb).includes('과제를 ' + adverb + ' 해 왔습니다.'));
  assert.match(note('과제 미제출'), /아직 제출하지 않았습니다/);
  assert.doesNotMatch(note('한 문제 미완료', '서술형 확인'), /마쳤습니다|라고 메모/);
  assert.match(note('80%', '75.5점'), /완료율은 80%입니다\. 시험 점수는 75.5점입니다\./);
  assert.match(note('0%', '미응시'), /완료율은 0%입니다\. 이번 시험에는 응시하지 않았습니다\./);
  const sentence = '문제를 꼼꼼하게 읽었습니다.';
  const result = note(sentence, '주관식 2번 확인');
  assert.ok(result.includes(sentence));
  assert.ok(result.includes('주관식 2번 확인'));
  assert.doesNotMatch(result, /100점|미제출|어휘 퀴즈/);
});

test('regeneration keeps individual facts, free text and every plan when they exceed the target', () => {
  const input = {
    format: 'message', style: ['concise', 'formal', 'detailed'], targetLength: 250,
    teacher: '이선생', name: '박수아', summary: '다음 주에는 3단원 시험이 있습니다.',
    attitude: choices.attitude, strengths: Object.values(choices.strengths).flat(),
    improvements: Object.values(choices.improvements).flat(), quizCorrect: 0, quizTotal: '20',
    homework: '80%', exam: '0/30', extra: '글을 함께 읽어 보세요.', notices: { other: '필기구 준비' },
  };
  const original = structuredClone(input);
  for (let variant = 0; variant < 12; variant++) {
    const result = makeFeedback({ ...input, variant });
    assert.ok(result.length > input.targetLength);
    assert.ok(result.includes(input.summary) && result.includes(input.extra));
    assert.match(result, /이선생 강사입니다/);
    assert.match(result, /20문제 중 0개/);
    assert.match(result, /80%/);
    assert.match(result, /30점 만점에 0점/);
    assert.ok(result.endsWith('[안내]\n- 필기구 준비'));
    assert.equal(result.match(/‘[^’]+기’/g)?.length, input.improvements.length);
    assert.doesNotMatch(result, /undefined|null/);
  }
  assert.deepEqual(input, original);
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
