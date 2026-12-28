export const choices = {
  attitude: [
    '차분·성실',
    '조용하지만 집중',
    '흐트러짐 없는 집중',
    '적극 참여',
    '밝고 활발',
    '초반 조용→몰입',
    '질문하며 파고듦',
    '경청',
    '지난번보다 성장',
  ],
  strengths: {
    공통: [
      '질문·배우려는 열의',
      '핵심 쟁점 파악',
      '묵묵한 소화력',
      '질문에 망설임 없이 답함',
      '다양한 관점',
      '독해력',
      '과제 성실',
    ],
    '토론·발표': ['적절할 때 의견 제시', '논리적으로 풀어냄', '주장·근거 명확', '반론 제시'],
    글쓰기: ['근거를 찾으려 애씀', '핵심·근거 끌어오는 감각', '끝까지 완성하는 끈기', '글의 짜임', '어휘·표현'],
  },
  improvements: {
    공통: ['생각 더 깊이', '자신 있게 발언', '집중 유지'],
    '토론·발표': ['주장과 근거 연결', '말이 꼬임', '정제된 표현', '친구 의견 이어받기'],
    글쓰기: ['글의 호흡이 급함', '어조가 단정적', '문단 배치·구체 사례', '끝까지 완성', '맞춤법·고쳐쓰기'],
  },
};

const attitudeText = {
  '차분·성실': [
    '차분하고 성실한 태도로 수업에 임했습니다.',
    '차분하게 수업의 흐름을 따라오며 성실히 참여했습니다.',
    '안정된 태도로 수업에 집중하며 성실한 모습을 보여주었습니다.',
  ],
  '조용하지만 집중': [
    '조용히 집중하며 수업의 내용을 차분하게 따라왔습니다.',
    '차분히 귀를 기울이며 학습에 집중하는 모습을 보였습니다.',
    '조용하게 수업에 몰입하며 내용을 살펴보았습니다.',
  ],
  '흐트러짐 없는 집중': [
    '수업 내내 집중의 흐름을 안정적으로 유지했습니다.',
    '배움의 흐름을 놓치지 않고 꾸준히 집중했습니다.',
    '활동이 이어지는 동안 집중력을 차분히 유지했습니다.',
  ],
  '적극 참여': [
    '수업 활동에 적극적으로 참여했습니다.',
    '배우는 과정에 의욕을 보이며 적극적으로 함께했습니다.',
    '학습 활동에 스스로 참여하려는 모습을 보여주었습니다.',
  ],
  '밝고 활발': [
    '밝고 활기 있게 수업에 참여했습니다.',
    '밝은 모습으로 활동에 참여하며 수업에 활기를 더했습니다.',
    '활발하게 참여하며 긍정적인 에너지를 보여주었습니다.',
  ],
  '초반 조용→몰입': [
    '초반에는 차분히 살펴보다가 활동이 진행되면서 자연스럽게 몰입했습니다.',
    '수업을 차분히 시작한 뒤 점차 활동에 깊이 집중했습니다.',
    '처음에는 조용히 흐름을 익히고, 이어지는 활동에 몰입하는 모습을 보였습니다.',
  ],
  '질문하며 파고듦': [
    '궁금한 점을 질문하며 내용을 깊이 이해하려 했습니다.',
    '질문을 통해 이해를 넓히고 내용을 더 살펴보려는 모습을 보였습니다.',
    '궁금한 내용을 그냥 지나치지 않고 질문하며 탐구했습니다.',
  ],
  경청: [
    '설명과 친구들의 의견에 귀를 기울이며 경청했습니다.',
    '다른 사람의 이야기를 차분히 듣는 태도를 보여주었습니다.',
    '수업 중 오가는 이야기를 주의 깊게 들었습니다.',
  ],
  '지난번보다 성장': [
    '지난번보다 한 걸음 성장한 모습으로 수업에 참여했습니다.',
    '이전 수업에 비해 발전한 모습을 보여주었습니다.',
    '지난 수업에서의 배움을 바탕으로 성장한 모습을 보였습니다.',
  ],
};

const strengthText = {
  '질문·배우려는 열의': [
    '궁금한 부분을 그냥 지나치지 않고 스스로 질문한 점이 인상 깊었습니다.',
    '더 알고 싶은 내용을 질문하는 모습에서 배우려는 열의가 느껴졌습니다.',
    '질문을 통해 스스로 이해의 폭을 넓혀 갔습니다.',
  ],
  '핵심 쟁점 파악': [
    '여러 내용 속에서 핵심 쟁점을 잘 짚어냈습니다.',
    '여러 생각이 오가는 가운데서도 무엇이 핵심인지 정확히 짚어냈습니다.',
    '이야기에서 가장 중요한 쟁점이 무엇인지 잘 파악했습니다.',
  ],
  '묵묵한 소화력': [
    '배운 내용을 차분히 받아들이고 자기 것으로 소화했습니다.',
    '자신의 속도로 내용을 묵묵히 이해해 가는 모습이 좋았습니다.',
    '꾸준히 내용을 따라가며 배움을 차곡차곡 쌓았습니다.',
  ],
  '질문에 망설임 없이 답함': [
    '질문에 망설임 없이 답하며 자신의 생각을 표현했습니다.',
    '질문을 받았을 때 주저하지 않고 생각을 전했습니다.',
    '물음에 적극적으로 응답하는 모습이 돋보였습니다.',
  ],
  '다양한 관점': [
    '하나의 내용을 여러 관점에서 바라보았습니다.',
    '다양한 시각을 떠올리며 생각의 폭을 넓혔습니다.',
    '다른 관점에서도 내용을 살펴보는 힘을 보여주었습니다.',
  ],
  독해력: [
    '글의 내용을 읽고 이해하는 힘을 보여주었습니다.',
    '문장을 바탕으로 글의 의미를 잘 파악했습니다.',
    '글을 읽으며 내용을 이해해 가는 모습이 돋보였습니다.',
  ],
  '과제 성실': [
    '과제를 성실하게 수행하는 태도가 좋았습니다.',
    '주어진 과제를 꾸준히 해내는 모습을 보여주었습니다.',
    '과제를 책임감 있게 수행하며 배움을 이어갔습니다.',
  ],
  '적절할 때 의견 제시': [
    '이야기의 흐름에 맞는 때에 자신의 의견을 보탰습니다.',
    '적절한 순간에 생각을 전하며 대화에 참여했습니다.',
    '논의의 흐름을 살피며 의견을 제시하는 모습이 좋았습니다.',
  ],
  '논리적으로 풀어냄': [
    '생각을 논리적인 순서로 풀어냈습니다.',
    '자신의 생각을 차근차근 연결해 설명했습니다.',
    '내용을 논리적으로 정리해 전하는 힘을 보여주었습니다.',
  ],
  '주장·근거 명확': [
    '주장과 이를 뒷받침하는 근거를 분명하게 제시했습니다.',
    '자신의 주장과 근거를 명확히 구분해 전했습니다.',
    '생각을 뒷받침하는 이유가 분명하게 드러났습니다.',
  ],
  '반론 제시': [
    '다른 주장에 대해 생각하며 반론을 제시했습니다.',
    '논의 중 다른 가능성을 짚으며 반론을 보탰습니다.',
    '주장을 살펴보고 다른 시각에서 반론을 전했습니다.',
  ],
  '근거를 찾으려 애씀': [
    '생각을 뒷받침할 근거를 찾으려 꾸준히 노력했습니다.',
    '자신의 생각에 맞는 근거를 찾아보는 태도가 좋았습니다.',
    '글에 필요한 근거를 찾으려는 노력이 돋보였습니다.',
  ],
  '핵심·근거 끌어오는 감각': [
    '핵심 내용과 근거를 글에 가져오는 감각을 보여주었습니다.',
    '필요한 핵심과 근거를 골라 글에 담았습니다.',
    '글을 뒷받침할 중요한 내용과 근거를 잘 끌어왔습니다.',
  ],
  '끝까지 완성하는 끈기': [
    '글을 끝까지 완성하려는 끈기를 보여주었습니다.',
    '마무리까지 이어 쓰며 꾸준히 노력했습니다.',
    '자신의 글을 끝까지 완성해 내는 힘이 돋보였습니다.',
  ],
  '글의 짜임': [
    '내용의 순서를 살려 글을 짜임새 있게 구성했습니다.',
    '글의 흐름과 구성을 잘 정리했습니다.',
    '내용을 연결하며 글의 짜임을 갖추는 모습을 보였습니다.',
  ],
  '어휘·표현': [
    '생각을 담아내는 어휘와 표현이 좋았습니다.',
    '전하려는 뜻에 어울리는 말과 표현을 사용했습니다.',
    '글에 필요한 어휘를 골라 생각을 표현하는 힘을 보여주었습니다.',
  ],
};

const improvementText = {
  '생각 더 깊이': [
    '처음 떠오른 생각에서 한 걸음 더 나아가, 왜 그렇게 생각했는지 함께 짚어 보겠습니다.',
    '생각의 이유와 다른 가능성까지 차근차근 살펴보는 연습을 이어가겠습니다.',
    '첫 생각에서 한 걸음 더 나아가 이유를 탐색하도록 돕겠습니다.',
  ],
  '자신 있게 발언': [
    '짧은 한 문장부터 편안하게 말하며 자신감을 쌓도록 돕겠습니다.',
    '부담 없이 자신의 생각을 말할 수 있도록 짧게라도 자주 의견을 물어보겠습니다.',
    '한 문장씩 또박또박 말하는 연습을 통해 자신감을 키울 수 있도록 돕겠습니다.',
  ],
  '집중 유지': [
    '과제를 짧은 단위로 나누어 점검하며 집중의 흐름을 이어가겠습니다.',
    '활동의 목표를 하나씩 확인하며 집중을 유지하는 연습을 돕겠습니다.',
    '중간중간 학습 내용을 짚으며 집중의 리듬을 차근차근 만들어가겠습니다.',
  ],
  '주장과 근거 연결': [
    '주장 뒤에 ‘왜냐하면’을 붙여 근거와 연결하는 연습을 하겠습니다.',
    '주장과 그 이유를 한 쌍으로 정리하며 설명의 연결을 다듬겠습니다.',
    '근거가 자신의 주장을 어떻게 뒷받침하는지 함께 살펴보겠습니다.',
  ],
  '말이 꼬임': [
    '말하기 전에 핵심을 짧게 정리해 생각을 편안하게 전하는 연습을 하겠습니다.',
    '생각을 한 문장씩 나누어 말하며 표현의 흐름을 다듬겠습니다.',
    '전할 내용을 짧은 순서로 정리한 뒤 차분히 말해보도록 돕겠습니다.',
  ],
  '정제된 표현': [
    '전하려는 뜻에 알맞은 말을 골라 표현을 다듬어가겠습니다.',
    '같은 뜻을 더 분명하고 차분하게 전하는 표현을 함께 익히겠습니다.',
    '상황과 의도에 어울리는 표현을 고르며 말하기를 다듬겠습니다.',
  ],
  '친구 의견 이어받기': [
    '친구 의견에서 공감한 점을 짚고 자신의 생각을 덧붙이는 연습을 하겠습니다.',
    '친구의 이야기를 짧게 정리한 뒤 생각을 이어보도록 돕겠습니다.',
    '앞서 나온 의견과 자신의 생각을 연결하며 대화를 이어가겠습니다.',
  ],
  '글의 호흡이 급함': [
    '문장을 나누어 읽어보며 글의 속도와 흐름을 차분히 다듬겠습니다.',
    '생각 사이에 설명을 조금씩 더하며 글의 호흡을 조절하겠습니다.',
    '한 문장씩 소리 내어 읽으며 독자가 따라오기 좋은 흐름을 만들어가겠습니다.',
  ],
  '어조가 단정적': [
    '다른 가능성도 담아낼 수 있는 표현을 익혀 글의 설득력을 넓혀가겠습니다.',
    '‘~일 수 있다’처럼 생각의 여지를 남기는 표현도 함께 연습하겠습니다.',
    '상황에 맞게 어조를 조절하며 생각을 유연하게 전하는 연습을 하겠습니다.',
  ],
  '문단 배치·구체 사례': [
    '생각의 순서에 맞게 문단을 나누고 구체적인 사례를 보태겠습니다.',
    '문단마다 중심 생각을 정한 뒤 이를 보여주는 사례를 함께 찾아보겠습니다.',
    '내용을 문단별로 정리하고 예를 덧붙여 글의 전달력을 높이겠습니다.',
  ],
  '끝까지 완성': [
    '짧은 개요를 세우고 마무리까지 이어 쓰는 경험을 차근차근 쌓겠습니다.',
    '글의 시작과 끝을 함께 계획하며 완성하는 연습을 이어가겠습니다.',
    '쓸 내용을 작은 단계로 나누어 끝까지 마치는 경험을 늘려가겠습니다.',
  ],
  '맞춤법·고쳐쓰기': [
    '글을 다시 읽으며 맞춤법을 확인하고 스스로 고쳐보는 연습을 하겠습니다.',
    '완성한 글을 한 번 더 살피며 맞춤법과 문장을 다듬겠습니다.',
    '다시 읽고 고치는 과정을 통해 글을 더 정확하게 표현하도록 돕겠습니다.',
  ],
};

const text = (value) => (value == null ? '' : String(value).trim());
const allowedStrengths = new Set(Object.values(choices.strengths).flat());
const allowedImprovements = new Set(Object.values(choices.improvements).flat());
const lessonTypes = new Set(['토론', '독해', '글쓰기', '문법', '종합', '통합 수업', '토론·발표', '모의UN']);
const compoundSurnames = ['남궁', '황보', '제갈', '사공', '서문', '선우', '독고', '동방', '어금', '망절'];

function nameForms(value) {
  const raw = text(value);
  const compact = raw.replace(/\s+/g, '');
  if (!compact) return { subject: '학생은', possessive: '', together: '' };
  if (!/^[가-힣]{2,5}$/.test(compact)) {
    return { subject: `${raw} 학생은`, possessive: `${raw} 학생의 `, together: `${raw} 학생과 함께 ` };
  }
  let given = compact;
  if (compact.length >= 3) {
    const surnameLength = compoundSurnames.some((surname) => compact.startsWith(surname)) ? 2 : 1;
    given = compact.slice(surnameLength);
  }
  const final = given.charCodeAt(given.length - 1);
  const batchim = (final - 0xac00) % 28 !== 0;
  return {
    subject: `${given}${batchim ? '이는' : '는'}`,
    possessive: `${given}${batchim ? '이의' : '의'} `,
    together: `${given}${batchim ? '이와' : '와'} 함께 `,
  };
}

function selected(values, allowed, max) {
  if (!Array.isArray(values)) return [];
  return [...new Set(values.filter((value) => typeof value === 'string' && allowed.has(value)))].slice(0, max);
}

function topicObject(value) {
  const last = String(value).match(/([가-힣A-Za-z0-9])[^가-힣A-Za-z0-9]*$/)?.[1] || '';
  const code = last.charCodeAt(0);
  const batchim = /^[가-힣]$/.test(last) ? (code - 0xac00) % 28 !== 0 : /[013678lmnr]$/i.test(last);
  return `‘${value}’${batchim ? '을' : '를'}`;
}

export const feedbackStyles = Object.freeze({
  warm: '따뜻하게',
  formal: '차분하고 정중하게',
  concise: '간결하게',
  detailed: '구체적으로',
});
export const feedbackLengths = Object.freeze([250, 400, 600]);
export function feedbackPreferences(value) {
  const style = value?.style;
  const n = Number(value?.targetLength);
  return {
    style: typeof style === 'string' && Object.hasOwn(feedbackStyles, style) ? style : 'warm',
    targetLength: feedbackLengths.includes(n) ? n : 400,
  };
}
function noticeBlock(notices) {
  const items = [];
  if (notices?.core === true) items.push('CORE 문제풀이');
  if (notices?.flare === true) items.push('FLARE 고쳐쓰기');
  if (typeof notices?.other === 'string' && notices.other.trim()) items.push(notices.other.trim());
  return items.length ? '[안내]\n' + [...new Set(items)].map((line) => '- ' + line).join('\n') : '';
}

// Follow-up suggestions describe possible practice, never unobserved student behaviour.
const practice = {
  '생각 더 깊이': '한 가지 답이 떠오르면 “다른 입장에서는 어떻게 보일까?”라고 물어보는 것도 좋습니다.',
  '자신 있게 발언': '발표 전에 가장 전하고 싶은 한 문장을 먼저 적어 두면 첫마디를 꺼내기가 한결 편해집니다.',
  '집중 유지': '긴 과제는 한 번에 할 분량을 작게 정하고, 끝낼 때마다 스스로 표시해 보는 방법이 좋습니다.',
  '주장과 근거 연결':
    '주장을 적은 뒤 근거만 따로 읽어 보면, 그 근거가 주장을 충분히 설명하는지 확인하기 좋습니다.',
  '말이 꼬임': '말하고 싶은 내용을 핵심 낱말 두세 개로 먼저 정리하면 한 문장씩 천천히 풀어내기가 수월합니다.',
  '정제된 표현': '비슷한 뜻의 말 두 개를 같은 문장에 넣어 비교하면 상황에 알맞은 표현을 찾는 데 도움이 됩니다.',
  '친구 의견 이어받기':
    '“네 말을 듣고 이런 생각이 들었어”로 시작해 보면 상대의 의견과 자신의 생각을 자연스럽게 연결할 수 있습니다.',
  '글의 호흡이 급함':
    '쓴 글을 소리 내어 읽어 보며 한 문장에서 생각이 바뀌는 지점에 표시하고 문장을 나누어 보면 좋습니다.',
  '어조가 단정적': '‘반드시’나 ‘모두’라는 표현을 쓸 때 예외가 있을지 먼저 떠올려 보는 방법이 도움이 됩니다.',
  '문단 배치·구체 사례':
    '문단마다 제목을 붙인 뒤 그 제목과 가장 잘 어울리는 사례가 같은 문단에 있는지 살펴보면 좋습니다.',
  '끝까지 완성':
    '글을 시작하기 전 끝맺을 말을 한 줄로 미리 적어 두면 마지막까지 방향을 잃지 않는 데 도움이 됩니다.',
  '맞춤법·고쳐쓰기':
    '처음에는 내용의 흐름을, 두 번째에는 맞춤법과 띄어쓰기를 살피면 한 번에 모든 것을 확인하는 부담이 줄어듭니다.',
  '질문·배우려는 열의':
    '스스로 만든 질문을 기록해 두고 공부를 마친 뒤 다시 답해 보면 무엇을 새롭게 알게 되었는지 선명해집니다.',
  '핵심 쟁점 파악':
    '서로 다른 의견이 어디서 갈리는지 짚을 줄 알면 긴 글에서도 중요한 내용을 놓치지 않을 수 있습니다.',
  '묵묵한 소화력':
    '배운 내용을 잠시 뒤 자신의 말로 설명해 보는 과정은 차분히 익힌 지식을 오래 기억하는 데 도움이 됩니다.',
  '질문에 망설임 없이 답함':
    '떠오른 답에 이유를 한 가지씩 덧붙여 보면 생각을 한층 설득력 있게 전할 수 있습니다.',
  '다양한 관점':
    '한 가지 사건을 두 인물의 입장에서 번갈아 설명해 보면 관점에 따라 판단이 달라지는 이유를 더 깊이 이해할 수 있습니다.',
  독해력:
    '글에서 가장 중요하다고 생각한 대목을 한 문장으로 바꾸어 보면 이해한 내용을 자신의 언어로 정리할 수 있습니다.',
  '과제 성실':
    '과제를 마친 뒤 가장 많이 고민한 문제를 골라 그 이유를 되짚어 보면 꾸준한 연습의 효과가 더 커집니다.',
  '적절할 때 의견 제시':
    '친구의 의견에서 의미 있는 부분을 짚고 생각을 보태는 일은 서로의 이해를 넓히는 데 큰 도움이 됩니다.',
  '논리적으로 풀어냄':
    '생각의 순서를 듣는 사람의 입장에서 다시 점검해 보는 것도 논리를 다지는 좋은 연습입니다.',
  '주장·근거 명확':
    '근거를 여러 개 떠올린 뒤 가장 설득력 있는 하나를 고르고 그 이유까지 말해 보는 것도 좋겠습니다.',
  '반론 제시':
    '반대편에서 다시 나올 수 있는 질문까지 떠올려 보면 자신의 주장을 더욱 탄탄하게 다듬을 수 있습니다.',
  '근거를 찾으려 애씀':
    '자료에서 근거를 찾을 때마다 옆에 자신의 주장과 연결되는 이유를 짧게 적어 두면 글의 방향이 또렷해집니다.',
  '핵심·근거 끌어오는 감각':
    '인용한 부분에 자신의 해석을 한 문장 더하면 글을 처음 읽는 사람도 근거의 의미를 이해하기 쉽습니다.',
  '끝까지 완성하는 끈기':
    '글을 끝까지 쓴 뒤 처음과 마지막 문장을 이어 읽으면 전하고 싶은 뜻이 잘 드러나는지 확인할 수 있습니다.',
  '글의 짜임': '글을 한 문단씩 짧게 요약해 보면 문단 사이의 관계가 분명한지 스스로 확인할 수 있습니다.',
  '어휘·표현': '마음에 드는 표현을 따로 모아 두고 다른 상황을 설명할 때 다시 써 보는 것도 좋은 연습입니다.',
  경청: '들은 이야기를 자신의 말로 짧게 되짚는 연습을 더하면 상대의 뜻을 정확히 이해하는 데 도움이 됩니다.',
  '질문하며 파고듦': '한 가지 질문에 답해 본 뒤 새로 생긴 궁금증도 함께 적어 두면 탐구를 이어가기 좋습니다.',
  '지난번보다 성장':
    '이전과 달라진 점을 스스로 짚고 어떤 방법이 도움이 되었는지 떠올리면 다음 목표를 정하기가 수월합니다.',
  '적극 참여': '자신의 의견을 말한 뒤 다른 의견과 비교해 보면 처음 생각을 더 넓혀 갈 수 있습니다.',
  '밝고 활발': '다양한 생각을 편안하게 주고받는 경험은 자신의 의견을 분명하게 표현하는 힘으로 이어집니다.',
  '초반 조용→몰입':
    '스스로 생각을 정리할 시간을 충분히 가진 뒤 의견을 말하면 한결 편안하게 대화에 참여할 수 있습니다.',
  '차분·성실':
    '차분히 배운 내용을 스스로 한 번 더 정리하는 습관은 긴 글의 흐름을 파악하고 자기 생각을 풀어내는 데 좋은 바탕이 됩니다.',
  '조용하지만 집중':
    '집중해서 들은 내용 가운데 가장 기억에 남는 부분을 한 문장으로 말해 보는 것부터 시작해도 좋습니다.',
  '흐트러짐 없는 집중':
    '집중해서 살핀 내용을 수업이 끝난 뒤 짧게 정리해 두면 배운 내용을 오래 기억하는 데 도움이 됩니다.',
};
const shortPlans = {
  '생각 더 깊이': '생각을 뒷받침할 이유 찾기',
  '자신 있게 발언': '자신 있게 의견 말하기',
  '집중 유지': '집중을 유지하며 과제 마치기',
  '주장과 근거 연결': '주장과 근거 연결하기',
  '말이 꼬임': '생각을 정리한 뒤 말하기',
  '정제된 표현': '상황에 맞는 말 고르기',
  '친구 의견 이어받기': '친구의 말에 의견 보태기',
  '글의 호흡이 급함': '문장 호흡 조절하기',
  '어조가 단정적': '다른 가능성을 열어 두고 쓰기',
  '문단 배치·구체 사례': '문단에 어울리는 사례 넣기',
  '끝까지 완성': '글을 끝까지 완성하기',
  '맞춤법·고쳐쓰기': '맞춤법을 살피며 고쳐 쓰기',
};
function expandMessage(parts, additions, goal) {
  const render = () => parts.filter(Boolean).join('\n\n');
  const count = () => Array.from(render()).length;
  for (const [key, phrase] of additions) {
    const remaining = goal - count();
    if (remaining < 16) break;
    if (!phrase || render().includes(phrase)) continue;
    const size = Array.from(phrase).length + (parts[key] ? 1 : 2);
    if (size <= remaining + Math.min(18, remaining - 1))
      parts[key] = [parts[key], phrase].filter(Boolean).join(' ');
  }
  return render();
}

function flowingMessage({
  style,
  targetLength,
  notices,
  forms,
  branch,
  teacher,
  lesson,
  topic,
  summary,
  attitude,
  good,
  next,
  extra,
  encourage,
  seed,
  pick,
}) {
  const teacherName = text(teacher)
    .replace(/(?:\s*(?:강사(?:님)?|선생님)(?:입니다[.!]?)?)+$/u, '')
    .trim();
  const signature = [text(branch), teacherName ? `${teacherName} 강사` : ''].filter(Boolean).join(' ');
  const greeting = `안녕하세요, 문해와 사유${signature ? ` ${signature}` : ''}입니다.`;
  const subject = text(topic).replace(/\s+/g, ' ');
  const object = topicObject(subject);
  const together = forms.together;
  const openings = subject
    ? [
        `오늘은 ${together}${object} 주제로 ${lesson}을 진행했습니다.`,
        `이번 ${lesson}에서는 ${together}${object} 중심으로 내용을 살펴보았습니다.`,
        `오늘은 ${together}${lesson}에서 ‘${subject}’에 관해 배웠습니다.`,
        `${together}${object} 바탕으로 ${lesson}을 진행했습니다.`,
        `이번에는 ${together}‘${subject}’ 관련 내용을 ${lesson}에서 다루었습니다.`,
        `오늘 ${lesson}에서는 ${together}‘${subject}’에 초점을 맞추어 학습했습니다.`,
        `${together}이번 ${lesson}에서 ‘${subject}’의 내용을 살펴보았습니다.`,
        `오늘 ${together}${lesson} 주제인 ${object} 살펴보았습니다.`,
      ]
    : [
        `${forms.possessive}${lesson} 피드백을 전해드립니다.`,
        `${forms.possessive}이번 ${lesson}의 학습 모습을 안내드립니다.`,
        `${forms.possessive}${lesson}에서의 배움을 함께 나누고자 합니다.`,
        `${forms.possessive}${lesson}에서 살펴본 내용을 전해드립니다.`,
        `${forms.possessive}이번 ${lesson} 소식을 알려드립니다.`,
        `${forms.possessive}${lesson}에 관한 학습 피드백입니다.`,
        `${forms.possessive}${lesson}의 학습 과정을 함께 살펴보겠습니다.`,
        `${forms.possessive}이번 ${lesson}의 학습 내용을 정리해 전해드립니다.`,
      ];
  const sentence = (value) => {
    const content = text(value);
    return content && !/[.!?。！？]$/.test(content) ? `${content}.` : content;
  };
  const join = (values) => [...new Set(values.map(text).filter(Boolean))].join(' ');
  const formal = style === 'formal',
    brief = style === 'concise',
    detailed = style === 'detailed';
  const customTopic = subject ? ` ‘${subject}’` : '';
  const intro = formal
    ? `${forms.possessive}${lesson}${customTopic}에 관한 ${seed % 2 ? '학습 경과를 안내드립니다.' : '수업 기록을 전해 드립니다.'}`
    : brief
      ? `${forms.possessive}${lesson}${customTopic} ${seed % 2 ? '소식입니다.' : '요약입니다.'}`
      : detailed
        ? `이번 ${lesson}${customTopic}에서 ${seed % 2 ? '살펴본 내용을 구체적으로 전해 드립니다.' : '어떤 점에 주목했는지 말씀드리겠습니다.'}`
        : openings[seed % openings.length];
  const sections = [
    formal ? greeting.replace('안녕하세요,', '안녕하십니까.') : greeting,
    join([detailed ? forms.possessive + intro : intro, sentence(summary)]),
  ];
  const goodSentences = [];
  if (Object.hasOwn(attitudeText, attitude))
    goodSentences.push(`${forms.subject} ${pick(attitudeText[attitude], 8, formal ? 1 : detailed ? 2 : 0)}`);
  good.forEach((label, i) => {
    const start =
      i === 0
        ? goodSentences.length
          ? ['특히', '그중에서도', '배움의 과정에서'][Math.floor(seed / 8) % 3] + ' '
          : `${forms.subject} `
        : ['또 ', '', '그리고 '][(seed + i) % 3];
    goodSentences.push(
      `${brief && goodSentences.length ? '' : start}${pick(strengthText[label], 24, i + (formal ? 1 : detailed ? 2 : 0))}`,
    );
  });
  sections.push(join(goodSentences));
  const nextSentences = next.map((label, i) => {
    const start =
      i === 0
        ? ['앞으로는 ', '다음 수업에서는 ', '앞으로 '][seed % 3]
        : ['또 ', '', '이와 함께 '][(seed + i) % 3];
    return `${formal && i === 0 ? '향후 지도 시 ' : start}${pick(improvementText[label], 72, i + (formal ? 1 : detailed ? 2 : 0))}`;
  });
  sections.push(join(nextSentences));
  const custom = text(extra) !== text(summary) ? sentence(extra) : '';
  const notice = noticeBlock(notices);
  if (encourage === true)
    sections.push(
      pick(
        [
          '스스로 생각하고 표현하는 힘을 차근차근 키워가도록 함께 돕겠습니다. 가정에서도 따뜻한 격려 부탁드립니다.',
          '작은 시도 하나하나가 자신감으로 이어질 수 있도록 가정에서도 따뜻한 응원 부탁드립니다.',
          '배움의 과정에서 자신감을 쌓아갈 수 있도록 함께하겠습니다. 가정에서도 편안한 격려를 보내주세요.',
          '생각을 표현하는 경험을 하나씩 쌓아가도록 돕겠습니다. 꾸준히 도전할 수 있도록 함께 응원해 주세요.',
        ],
        216,
      ),
    );
  if (encourage === true) {
    if (formal)
      sections[4] = '앞으로도 학습 과정을 세심히 살피겠습니다. 가정에서도 꾸준한 격려를 부탁드립니다.';
    if (brief) sections[4] = '작은 발전에도 따뜻한 응원 부탁드립니다.';
    if (detailed)
      sections[4] = '가정에서도 결과와 함께 시도한 방법을 구체적으로 칭찬해 주시면 큰 힘이 되겠습니다.';
  }
  sections[5] = notice;
  const needed = () => Array.from(sections.filter(Boolean).join('\n\n') + custom).length;
  if (next.length && (brief || needed() > targetLength + 18)) {
    sections[3] = `앞으로는 ${next.map((v) => `‘${shortPlans[v]}’`).join(', ')}를 연습하겠습니다.`;
  }
  if (needed() > targetLength + 18)
    sections[1] = join([`${forms.possessive}${lesson}${customTopic} 소식입니다.`, sentence(summary)]);
  if (needed() > targetLength + 18 && encourage === true) sections[4] = '따뜻한 격려 부탁드립니다.';
  // Preserve the original observations, manual note, closing and notices.
  // Optional next steps can expand the body before the closing.
  const closing = sections[4];
  sections.length = 4;
  sections.push('', '', closing, notice);
  const noteSection = sections[3] ? 3 : 2;
  const suggestions = [];
  const add = (i, phrase) => suggestions.push([i, phrase]);
  const forStrength = () => {
    for (const label of good) add(2, practice[label]);
  };
  const forPlan = () => {
    for (const label of next) add(3, practice[label]);
  };
  if (detailed) {
    forPlan();
    forStrength();
  } else {
    forStrength();
    forPlan();
  }
  if (Object.hasOwn(practice, attitude)) add(2, practice[attitude]);
  const pool =
    style === 'formal'
      ? [
          '복습할 때에는 수업에서 다룬 내용을 스스로 요약한 뒤, 그 근거를 찾아 설명하는 순서로 진행해 보시기를 권합니다.',
          '처음부터 완성된 답변을 요구하기보다 생각을 정리할 시간을 충분히 주시면 좋겠습니다.',
          '이후에는 스스로 정리한 내용과 원래의 자료를 대조하여 빠진 부분을 확인하는 방법이 효과적입니다.',
        ]
      : brief
        ? [
            '복습은 짧게 시작해도 좋습니다. 오늘 배운 내용을 한 문장으로 말해 보는 방법을 권합니다.',
            '생각을 뒷받침할 예를 하나 골라 봅니다. 예를 고른 이유는 한두 문장으로 충분합니다.',
            '자신의 설명을 다시 읽어 봅니다. 처음 듣는 사람도 이해할 수 있는지가 기준입니다.',
          ]
        : detailed
          ? [
              '집에서는 “오늘 배운 내용을 처음 듣는 친구에게 어떻게 설명할래?”라고 물어보셔도 좋겠습니다.',
              '복습할 때 가장 중요한 낱말 세 개를 골라 봅니다. 그 낱말을 모두 넣어 짧은 글을 써 보는 방법도 있습니다.',
              '말로 설명해 본 뒤 글로 옮겨 두 가지를 비교하면 어떤 설명을 더하거나 줄여야 할지 찾기가 수월해집니다.',
            ]
          : [
              '집에서도 “오늘 수업에서 어떤 부분이 가장 기억에 남았어?” 하고 가볍게 이야기를 나눠 보셔도 좋겠습니다.',
              '무엇이 재미있었는지, 어떤 점이 궁금했는지 들려줄 때 잠시 기다려 주시면 자신의 말로 생각을 풀어내는 데 도움이 됩니다.',
              '처음부터 정리된 말로 설명하지 않아도 괜찮습니다. 대화를 나누다 보면 스스로 더 하고 싶은 이야기를 찾아가기도 합니다.',
            ];
  if (
    good.length ||
    next.length ||
    Object.hasOwn(attitudeText, attitude) ||
    subject ||
    text(summary) ||
    custom
  ) {
    for (const line of pool) add(4, line);
    if (targetLength === 600) {
      add(5, '조금 더 시간을 낼 수 있다면 일주일 뒤 같은 내용을 다시 설명해 보는 방법도 있습니다.');
      add(
        5,
        '쉽게 떠오르는 부분과 다시 살펴보고 싶은 부분을 구분해 보면 다음에 어디에 힘을 쏟아야 할지 알 수 있습니다.',
      );
      add(5, '새로 떠오른 질문은 짧게 메모해 두었다가 다음 수업에서 함께 살펴보면 좋겠습니다.');
    }
    add(4, '중요한 단어를 한두 개 적어 두는 것만으로도 복습할 때 도움이 됩니다.');
    add(4, '답을 고른 과정을 말로 풀어 봐도 좋겠습니다.');
  }
  expandMessage(sections, suggestions, targetLength - Array.from(custom).length);
  if (custom) sections[noteSection] = join([sections[noteSection], custom]);
  return sections.filter(Boolean).join('\n\n');
}

export function makeFeedback({
  name = '',
  teacher = '',
  branch = '',
  course = '',
  topic = '',
  lessonType = '',
  summary = '',
  attitude = '',
  strengths = [],
  improvements = [],
  extra = '',
  encourage = false,
  variant = 0,
  format = 'list',
  style = 'warm',
  targetLength = 400,
  notices,
} = {}) {
  const number = Number(variant);
  const seed = Number.isFinite(number) ? Math.max(0, Math.trunc(number)) : 0;
  const forms = nameForms(name);
  const credit = [text(branch), text(teacher)].filter(Boolean).join(' ');
  const greeting = `안녕하세요, 문해와 사유${credit ? ` ${credit}` : ''}입니다.`;
  const className = text(course);
  const selectedType = lessonTypes.has(lessonType) ? lessonType.replace(/\s*수업$/, '') : '';
  const type =
    selectedType && !className.replace(/\s/g, '').includes(selectedType.replace(/\s/g, '')) ? selectedType : '';
  const context = [className, type].filter(Boolean).join(' ');
  const lesson = context ? `${context}${/수업$/.test(context) ? '' : ' 수업'}` : '수업';
  const intros = [
    `${forms.possessive}${lesson} 피드백을 전해드립니다.`,
    `${forms.possessive}이번 ${lesson} 학습 모습을 안내드립니다.`,
    `${forms.possessive}${lesson}에서의 배움을 함께 나누고자 합니다.`,
    `${forms.possessive}${lesson}에서 살펴본 내용을 전해드립니다.`,
    `${forms.possessive}이번 ${lesson} 소식을 알려드립니다.`,
    `${forms.possessive}${lesson}에 관한 학습 피드백입니다.`,
    `${forms.possessive}${lesson}의 학습 과정을 함께 살펴보겠습니다.`,
    `${forms.possessive}이번 ${lesson}의 학습 내용을 정리해 전해드립니다.`,
  ];
  const pick = (sentences, divisor, offset = 0) =>
    sentences[(Math.floor(seed / divisor) + (format === 'message' ? seed : 0) + offset) % sentences.length];
  const good = selected(strengths, allowedStrengths, 2);
  const next = selected(improvements, allowedImprovements, 3);
  if (format === 'message')
    return flowingMessage({
      ...feedbackPreferences({ style, targetLength }),
      notices,
      forms,
      branch,
      teacher,
      lesson,
      topic,
      summary,
      attitude,
      good,
      next,
      extra,
      encourage,
      seed,
      pick,
    });
  const paragraphs = [greeting, intros[seed % intros.length]];
  const append = (value) => {
    const content = text(value);
    if (content && !paragraphs.includes(content)) paragraphs.push(content);
  };

  if (text(topic)) append(`수업 주제: ${text(topic)}`);
  append(summary);
  if (Object.hasOwn(attitudeText, attitude)) append(`${forms.subject} ${pick(attitudeText[attitude], 8)}`);

  if (good.length)
    append(`좋았던 점\n${good.map((label, i) => `• ${pick(strengthText[label], 24, i)}`).join('\n')}`);

  if (next.length)
    append(`함께 연습할 점\n${next.map((label, i) => `• ${pick(improvementText[label], 72, i)}`).join('\n')}`);

  append(extra);
  if (encourage === true)
    append(
      pick(
        [
          '스스로 생각하고 표현하는 힘을 차근차근 키워가도록 함께 돕겠습니다. 가정에서도 따뜻한 격려 부탁드립니다.',
          '앞으로도 자신의 속도로 배움을 이어갈 수 있도록 곁에서 돕겠습니다. 작은 시도에도 따뜻한 응원 부탁드립니다.',
          '배움의 과정에서 자신감을 쌓아갈 수 있도록 함께하겠습니다. 가정에서도 편안한 격려를 보내주세요.',
          '생각을 표현하는 경험을 하나씩 쌓아가도록 돕겠습니다. 꾸준히 도전할 수 있도록 함께 응원해 주세요.',
        ],
        216,
      ),
    );
  append(noticeBlock(notices));
  return paragraphs.join('\n\n');
}
