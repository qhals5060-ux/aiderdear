import { vocabularyLevels } from './assessments.js';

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
    '스스로 준비',
    '친구 의견 존중',
    '메모하며 참여',
    '끝까지 도전',
    '실수 후 다시 시도',
    '새 환경에 적응',
    '필요할 때 도움 요청',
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
      '배경지식 연결',
      '스스로 오류 수정',
    ],
    '토론·발표': ['적절할 때 의견 제시', '논리적으로 풀어냄', '주장·근거 명확', '반론 제시', '상대 의견 요약', '사례로 설득'],
    글쓰기: ['근거를 찾으려 애씀', '핵심·근거 끌어오는 감각', '끝까지 완성하는 끈기', '글의 짜임', '어휘·표현', '글의 마무리', '첨삭 반영'],
    '어휘·독해': ['문맥으로 낱말 뜻 찾기', '유의어 구분', '숨은 의미 추론', '중심 문장 찾기'],
    '과제·시험': ['꾸준한 복습', '오답 이유 설명', '시간 안배'],
  },
  improvements: {
    공통: ['생각 더 깊이', '자신 있게 발언', '집중 유지', '질문 의도 확인', '배운 내용 정리'],
    '토론·발표': ['주장과 근거 연결', '말이 꼬임', '정제된 표현', '친구 의견 이어받기', '결론 먼저 말하기', '반론에 답하기'],
    글쓰기: ['글의 호흡이 급함', '어조가 단정적', '문단 배치·구체 사례', '끝까지 완성', '맞춤법·고쳐쓰기', '지시어 구체화', '문장 호응', '글씨 가독성'],
    '어휘·독해': ['낯선 어휘 복습', '핵심과 예시 구별', '본문 근거 찾기'],
    '과제·시험': ['제출 전 점검', '오답 다시 풀기', '시간 배분'],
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
  '스스로 준비': [
    '수업에 필요한 것들을 스스로 챙겨 활동을 준비했습니다.',
    '수업을 시작하기 전에 필요한 준비를 스스로 마쳤습니다.',
    '활동에 필요한 것을 직접 살피고 챙기는 모습이 돋보였습니다.',
  ],
  '친구 의견 존중': [
    '자신과 다른 생각도 존중하며 친구들의 이야기를 들었습니다.',
    '의견이 다른 친구의 말에도 귀를 기울였습니다.',
    '서로 다른 의견을 존중하는 태도가 인상적이었습니다.',
  ],
  '메모하며 참여': [
    '수업을 들으며 기억해 둘 내용을 따로 메모했습니다.',
    '중요한 내용을 놓치지 않으려고 메모하며 참여했습니다.',
    '설명을 들으면서 필요한 부분을 직접 적어 두었습니다.',
  ],
  '끝까지 도전': [
    '쉽게 풀리지 않는 부분도 끝까지 고민했습니다.',
    '어려운 대목에서도 포기하지 않고 방법을 찾았습니다.',
    '과정이 쉽지 않아도 끝까지 해 보려는 태도가 돋보였습니다.',
  ],
  '실수 후 다시 시도': [
    '실수한 부분을 짚어 본 뒤 다시 시도했습니다.',
    '처음에 뜻대로 되지 않아도 다시 도전하는 모습을 보였습니다.',
    '한 번 틀린 뒤에도 차분히 다시 해 보았습니다.',
  ],
  '새 환경에 적응': [
    '새로운 수업 분위기에 조금씩 익숙해지는 모습을 보였습니다.',
    '낯선 환경에서도 차근차근 수업의 흐름을 익혀 갔습니다.',
    '새로운 수업 방식에 적응해 가며 활동에 참여했습니다.',
  ],
  '필요할 때 도움 요청': [
    '혼자 해결하기 어려운 부분이 있을 때 도움을 요청했습니다.',
    '도움이 필요한 순간에 스스로 손을 내밀어 주었습니다.',
    '막히는 대목에서 필요한 도움을 구하는 모습이 반가웠습니다.',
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
  '배경지식 연결': [
    '이미 알고 있던 내용을 이번에 배운 것과 연결해 설명했습니다.',
    '새로운 내용을 이해하는 데 배경지식을 잘 활용했습니다.',
    '전에 배운 내용을 떠올려 이번 수업의 주제와 연결했습니다.',
  ],
  '스스로 오류 수정': [
    '스스로 잘못된 부분을 찾아 고쳤습니다.',
    '처음의 답을 다시 살피며 오류를 바로잡았습니다.',
    '자신의 답을 검토하면서 잘못된 점을 직접 수정했습니다.',
  ],
  '상대 의견 요약': [
    '친구가 말한 내용의 요점을 짧고 정확하게 정리했습니다.',
    '상대방의 의견을 듣고 핵심만 골라 설명했습니다.',
    '친구의 생각을 자신의 말로 간결하게 옮겼습니다.',
  ],
  '사례로 설득': [
    '알맞은 사례를 들어 자신의 의견에 설득력을 더했습니다.',
    '듣는 사람이 이해하기 쉬운 예를 들어 설명했습니다.',
    '주장을 뒷받침할 구체적인 사례를 잘 골랐습니다.',
  ],
  '글의 마무리': [
    '글의 마지막에 전하고 싶은 생각을 또렷하게 담았습니다.',
    '앞에서 풀어낸 생각을 결론에서 잘 정리했습니다.',
    '글의 흐름에 어울리는 문장으로 자연스럽게 마무리했습니다.',
  ],
  '첨삭 반영': [
    '첨삭에서 짚어 준 내용을 자신의 글에 잘 반영했습니다.',
    '첨삭한 부분을 꼼꼼히 살피며 글을 다듬었습니다.',
    '앞서 함께 살펴본 부분을 고쳐 쓴 글에서 확인할 수 있었습니다.',
  ],
  '문맥으로 낱말 뜻 찾기': [
    '앞뒤 문장을 단서로 낱말의 뜻을 잘 짚어냈습니다.',
    '문맥에 맞게 낱말의 의미를 해석했습니다.',
    '주변 문장의 내용을 살펴 낱말이 어떤 뜻으로 쓰였는지 알아냈습니다.',
  ],
  '유의어 구분': [
    '뜻이 비슷한 낱말들의 미묘한 차이를 잘 짚었습니다.',
    '비슷한 뜻을 가진 단어가 어떻게 다른지 잘 구별했습니다.',
    '서로 비슷해 보이는 표현의 의미 차이를 정확히 파악했습니다.',
  ],
  '숨은 의미 추론': [
    '글 속 단서를 연결해 직접 드러나지 않은 의미까지 짚어냈습니다.',
    '글에 제시된 정보를 바탕으로 숨은 뜻을 추론했습니다.',
    '문장 사이의 관계를 살펴 글에 생략된 내용까지 생각해 냈습니다.',
  ],
  '중심 문장 찾기': [
    '문단에서 중심 생각을 가장 잘 담은 문장을 찾아냈습니다.',
    '글의 요지를 보여 주는 문장을 정확히 골랐습니다.',
    '여러 문장 가운데 글쓴이의 생각이 잘 드러나는 대목을 짚었습니다.',
  ],
  '꾸준한 복습': [
    '수업에서 배운 내용을 꾸준히 복습해 왔습니다.',
    '배운 것을 다시 살피는 습관을 잘 이어 가고 있습니다.',
    '이전 수업의 내용을 꾸준히 되짚어 보는 점이 좋았습니다.',
  ],
  '오답 이유 설명': [
    '어떤 부분에서 답을 잘못 골랐는지 스스로 설명했습니다.',
    '문제를 푸는 과정에서 실수한 이유를 정확히 짚었습니다.',
    '처음에 왜 틀렸는지 자신의 말로 풀어 설명했습니다.',
  ],
  '시간 안배': [
    '주어진 시간을 적절히 나누어 활용했습니다.',
    '남은 시간을 살피며 풀이 속도를 잘 조절했습니다.',
    '문제를 푸는 데 필요한 시간을 알맞게 배분했습니다.',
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
  '질문 의도 확인': [
    '답하기 전에 질문에서 무엇을 묻는지 먼저 짚어 보겠습니다.',
    '문제에서 설명해야 할 부분을 찾아 표시하는 연습을 하겠습니다.',
    '질문의 뜻을 자신의 말로 바꿔 본 뒤 답하도록 돕겠습니다.',
  ],
  '배운 내용 정리': [
    '활동을 마칠 때 배운 내용을 한 문장으로 정리해 보겠습니다.',
    '수업을 마무리하며 기억할 핵심을 직접 골라 보도록 하겠습니다.',
    '배운 내용을 짧게 설명해 보는 시간을 갖겠습니다.',
  ],
  '결론 먼저 말하기': [
    '가장 전하고 싶은 생각을 먼저 말하고 이유를 덧붙이도록 돕겠습니다.',
    '발표 첫 문장에 결론을 담는 연습을 하겠습니다.',
    '답부터 간단히 전한 뒤 설명을 이어 가도록 지도하겠습니다.',
  ],
  '반론에 답하기': [
    '상대가 의문을 제기한 부분에 맞춰 답하는 연습을 하겠습니다.',
    '반론의 핵심을 짚고 그에 맞는 근거를 찾아보겠습니다.',
    '친구의 반론을 듣고 어떤 부분을 더 설명하면 좋을지 함께 살펴보겠습니다.',
  ],
  '지시어 구체화': [
    '‘이것’이나 ‘그것’이 가리키는 대상을 구체적으로 써 보겠습니다.',
    '글을 처음 읽는 사람도 지시어의 뜻을 알 수 있도록 표현을 다듬겠습니다.',
    '대상이 모호한 표현을 구체적인 이름으로 바꾸는 연습을 하겠습니다.',
  ],
  '문장 호응': [
    '긴 문장에서도 주어와 서술어가 자연스럽게 이어지는지 살펴보겠습니다.',
    '문장의 앞뒤가 잘 맞도록 주어와 서술어를 짝지어 보겠습니다.',
    '문장의 핵심 성분만 남겨 읽어 보며 호응을 점검하겠습니다.',
  ],
  '글씨 가독성': [
    '글자의 크기와 간격을 고르게 맞춰 쓰는 연습을 하겠습니다.',
    '글을 쓴 뒤 읽기 어려운 글자를 함께 찾아 또박또박 써 보겠습니다.',
    '비슷하게 보이는 글자를 구별하기 쉽게 쓰도록 돕겠습니다.',
  ],
  '낯선 어휘 복습': [
    '새롭게 배운 낱말을 다른 문장에도 넣어 보며 익히겠습니다.',
    '낯선 낱말의 뜻을 떠올리고 예문을 만들어 보겠습니다.',
    '새로 익힌 표현을 다시 써 보면서 의미를 정확히 짚어 보겠습니다.',
  ],
  '핵심과 예시 구별': [
    '문단에서 중심 생각과 이를 설명하는 예시를 구분해 보겠습니다.',
    '예시가 어떤 생각을 뒷받침하는지 함께 살펴보겠습니다.',
    '구체적인 사례를 읽고 글쓴이가 전하려는 핵심을 찾도록 돕겠습니다.',
  ],
  '본문 근거 찾기': [
    '답이 되는 이유를 본문에서 찾아 표시하도록 돕겠습니다.',
    '생각을 뒷받침하는 구절을 글에서 찾는 연습을 하겠습니다.',
    '선택한 답과 관련된 문장을 찾아 함께 읽어 보겠습니다.',
  ],
  '제출 전 점검': [
    '과제를 제출하기 전에 빠진 부분을 스스로 확인하도록 돕겠습니다.',
    '제출 전에 문제와 답을 한 번 더 대조하는 습관을 들이겠습니다.',
    '과제를 마치면 지시 사항을 다시 읽고 확인하도록 지도하겠습니다.',
  ],
  '오답 다시 풀기': [
    '틀린 문제는 해설을 덮고 다시 풀어 보도록 하겠습니다.',
    '처음에 놓친 부분을 짚고 스스로 다시 답을 찾도록 돕겠습니다.',
    '오답을 다시 풀면서 풀이 과정이 어떻게 달라졌는지 확인하겠습니다.',
  ],
  '시간 배분': [
    '문제 풀이와 검토에 쓸 시간을 미리 나누어 보겠습니다.',
    '남은 문제 수와 시간을 살피며 풀이 속도를 조절하도록 돕겠습니다.',
    '풀이 중간에 진행 상황을 점검하며 시간을 안배하는 연습을 하겠습니다.',
  ],
};

const text = (value) => (value == null ? '' : String(value).trim());
const allowedAttitudes = new Set(choices.attitude);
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

function selected(values, allowed) {
  if (!Array.isArray(values)) return [];
  return [...new Set(values.filter((value) => allowed.has(value)))];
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
const allowedStyles = new Set(Object.keys(feedbackStyles));
export function feedbackPreferences(value) {
  const requested = value?.style;
  const style = Array.isArray(requested)
    ? selected(requested, allowedStyles)
    : allowedStyles.has(requested) ? requested : 'warm';
  const n = Number(value?.targetLength);
  return {
    style: style.length ? style : ['warm'],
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

function sentence(value) {
  const content = text(value);
  return content && !/[.!?。！？]$/.test(content) ? `${content}.` : content;
}

// Empty fields are distinct from an observed score of zero.
export function validateQuiz(quizCorrect, quizTotal) {
  const correct = text(quizCorrect);
  const total = text(quizTotal);
  const integer = (value) => /^\d+$/.test(value) && Number.isSafeInteger(Number(value));
  if (total && (!integer(total) || !Number(total)))
    throw Error('퀴즈 전체 문항 수는 1 이상의 정수로 입력해 주세요.');
  if (correct && !integer(correct))
    throw Error('퀴즈 정답 수는 0 이상의 정수로 입력해 주세요.');
  if (total && correct && Number(correct) > Number(total))
    throw Error('퀴즈 정답 수가 전체 문항 수보다 많습니다.');
}

function quizResult(correct, total, basic, advanced) {
  const scores = vocabularyLevels(basic, advanced);
  if (scores) {
    const results = [];
    if (scores.basic != null) results.push(`기본 10문항 중 ${scores.basic}개`);
    if (scores.advanced != null) results.push(`심화 10문항 중 ${scores.advanced}개`);
    return `어휘 시험에서는 ${results.join(', ')}를 맞혔습니다.`;
  }
  // Older results do not identify which level was taken.
  validateQuiz(correct, total);
  if (!text(correct)) return '';
  const scope = text(total) ? `${Number(total)}문제 중 ` : '';
  return Number(correct) === 0
    ? `이번 어휘 퀴즈에서 맞힌 문제는 ${scope}0개였습니다.`
    : `어휘 퀴즈에서는 ${scope}${Number(correct)}문제를 맞혔습니다.`;
}

function homeworkSentence(raw) {
  const task = raw.replace(/^(과제|숙제)(를|는)?\s+/, '');
  const percent = task.match(/^(\d+(?:\.\d+)?)\s*%(?:\s*완료)?$/);
  if (percent) return `이번 과제의 완료율은 ${percent[1]}%입니다.`;
  if (/^미\s*제출$/.test(task)) return '이번 과제는 아직 제출하지 않았습니다.';
  if (/^미\s*완료$/.test(task)) return '이번 과제는 아직 다 마치지 못했습니다.';
  if (/^(?:안\s*해\s*(?:옴|왔음)|해\s*오지\s*않음)$/.test(task)) return '이번 과제는 해 오지 않았습니다.';
  if (task === '없음') return '이번에는 별도 과제가 없습니다.';
  if (/^(?:성실히|성실하게|꼼꼼히|꼼꼼하게|빠짐없이|잘)$/.test(task))
    return `과제를 ${task} 해 왔습니다.`;
  if (task === '성실') return '과제를 성실하게 수행했습니다.';
  if (task === '꼼꼼') return '과제를 꼼꼼히 해 왔습니다.';
  if (/(?:해\s*(?:옴|왔음))$/.test(task))
    return `과제를 ${task.replace(/해\s*(?:옴|왔음)$/, '해 왔습니다')}.`;
  if (/(?:정리|복습|수정|확인)(?:\s*완료)?$/.test(task))
    return `${task.replace(/\s*완료$/, '')}했습니다.`;
  const done = task.match(/^(?:(.+?)\s+)?(완료|제출)$/);
  if (done && !/미$/.test(done[1] || '')) {
    const verb = done[2] === '제출' ? '제출했습니다' : '마쳤습니다';
    return `과제를 ${[done[1], verb].filter(Boolean).join(' ')}.`;
  }
  return '';
}

function studyNote(label, value) {
  const note = text(value);
  if (!note) return '';
  const homework = label === '과제';
  const raw = note.replace(/[.。]$/, '').trim();
  if (homework) {
    const clauses = raw.split(/\s*[,，]\s*/).map(homeworkSentence);
    if (clauses.every(Boolean)) return clauses.join(' ');
  } else {
    const points = raw.match(/^(\d+(?:\.\d+)?)\s*점?(?:\s*\/\s*(\d+(?:\.\d+)?)\s*점?)?$/);
    if (points) return `시험 점수는 ${points[2] ? points[2] + '점 만점에 ' : ''}${points[1]}점입니다.`;
    if (raw === '미응시') return '이번 시험에는 응시하지 않았습니다.';
    if (raw === '없음') return '이번에는 별도 시험이 없습니다.';
    if (raw === '만점') return '이번 시험에서 만점을 받았습니다.';
  }
  // Keep a teacher's own sentence intact. Expand familiar shorthand only.
  if (/(?:다|요)[.!?。！？]?$/.test(note) || /[!?。！？]$/.test(note)) return sentence(note);
  const polite = raw
    .replace(/함$/, '했습니다')
    .replace(/있음$/, '있습니다')
    .replace(/없음$/, '없습니다')
    .replace(/했음$/, '했습니다')
    .replace(/좋음$/, '좋았습니다')
    .replace(/다 맞음$/, '다 맞혔습니다')
    .replace(/예정$/, '예정입니다');
  if (polite !== raw) {
    const prefix = /^(?:과제|숙제|시험)/.test(raw) ? '' : homework ? '과제는 ' : '시험에서는 ';
    return `${prefix}${polite}.`;
  }
  return `${homework ? '과제 수행' : '시험 결과'} — ${note}`;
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
  '스스로 준비': '다음 수업 준비물을 직접 적고 챙긴 뒤 확인하면 스스로 준비하는 습관을 이어 가기 좋습니다.',
  '친구 의견 존중': '서로 다른 의견에서 공통점도 하나 찾아보면 상대의 생각을 한층 깊이 이해할 수 있습니다.',
  '메모하며 참여': '메모에서 중요한 단어 한두 개를 골라 그날 배운 내용을 떠올려 보는 방법도 좋습니다.',
  '끝까지 도전': '어려울 때 시도해 본 방법을 한 가지씩 돌아보면 다음 도전의 실마리가 됩니다.',
  '실수 후 다시 시도': '처음과 두 번째 시도에서 무엇이 달라졌는지 이야기해 보면 실수에서 배울 점을 찾을 수 있습니다.',
  '새 환경에 적응': '수업에서 익숙해진 활동을 한 가지씩 이야기하며 자신감을 쌓아 가도 좋겠습니다.',
  '필요할 때 도움 요청': '어디까지 이해했고 어느 부분이 어려운지 나누어 말하면 더 구체적인 도움을 받을 수 있습니다.',
  '배경지식 연결': '글에서 읽은 내용과 본래 알고 있던 내용을 구분해 보면 새롭게 알게 된 점이 선명해집니다.',
  '스스로 오류 수정': '고치기 전과 후의 답을 비교하며 무엇이 달라졌는지 한마디로 설명해 보는 것도 좋습니다.',
  '상대 의견 요약': '상대의 요점을 정리한 뒤 자신의 생각과 나란히 놓아 보면 차이가 더 잘 보입니다.',
  '사례로 설득': '같은 주장을 뒷받침하는 다른 예도 찾아 두 사례의 공통점을 생각해 보면 좋겠습니다.',
  '글의 마무리': '마지막 문장만 읽고도 글쓴이의 뜻을 알 수 있는지 점검해 보는 것도 좋은 방법입니다.',
  '첨삭 반영': '고쳐 쓴 문장 중 마음에 드는 한 문장을 골라 어떤 점이 달라졌는지 생각해 보면 좋겠습니다.',
  '문맥으로 낱말 뜻 찾기': '문맥에서 짐작한 뜻을 사전의 풀이와 비교해 보면 낱말의 쓰임을 더 정확히 알 수 있습니다.',
  '유의어 구분': '두 낱말을 바꿔 쓸 수 있는 상황과 그렇지 않은 상황을 하나씩 떠올려 보면 좋습니다.',
  '숨은 의미 추론': '추론의 단서가 된 문장에 밑줄을 그어 두면 자신의 해석을 설명할 때 도움이 됩니다.',
  '중심 문장 찾기': '문단마다 고른 중심 문장을 이어 읽으면 글 전체의 흐름을 파악할 수 있습니다.',
  '꾸준한 복습': '교재를 펴기 전에 기억나는 것을 먼저 말해 보면 더 살펴볼 부분이 분명해집니다.',
  '오답 이유 설명': '같은 실수를 피하려면 무엇을 먼저 확인할지 한 줄로 적어 두는 것도 좋은 방법입니다.',
  '시간 안배': '문제마다 걸린 시간을 돌아보면 다음에 시간을 더 들일 부분을 정하기가 한결 쉽습니다.',
  '질문 의도 확인': '‘이유를 쓰시오’와 ‘결과를 쓰시오’에서 달라진 말에 동그라미를 치면 답의 방향이 보입니다.',
  '배운 내용 정리': '기억에 남는 낱말 세 개를 골라 짧은 설명으로 연결해 보는 방법도 있습니다.',
  '결론 먼저 말하기': '“제 생각은 이렇습니다”로 시작해 첫 문장을 완성한 뒤 이유를 한 가지씩 보태면 좋습니다.',
  '반론에 답하기': '상대의 질문을 먼저 짧게 되짚으면 어떤 근거를 들어 답할지 정하기가 수월합니다.',
  '지시어 구체화': '앞 문장을 가리고 읽었을 때 ‘그것’이 무엇인지 모호하다면 이름을 직접 적어 보면 좋습니다.',
  '문장 호응': '긴 문장에서 꾸미는 말을 잠시 빼고 읽으면 어색한 부분을 쉽게 찾을 수 있습니다.',
  '글씨 가독성': '직접 쓴 글을 잠시 뒤 다시 읽어 보면 어느 글자를 더 분명히 써야 할지 알 수 있습니다.',
  '낯선 어휘 복습': '새 낱말을 넣어 오늘 있었던 일을 한 문장으로 표현해 보는 것도 좋습니다.',
  '핵심과 예시 구별': '예시를 잠시 가리고 문단을 읽어 보면 글쓴이의 중심 생각을 찾는 데 도움이 됩니다.',
  '본문 근거 찾기': '답 옆에 근거가 나오는 문단의 번호를 적어 두면 검토할 때도 편리합니다.',
  '제출 전 점검': '여러 가지를 묻는 문제에서는 답해야 할 항목마다 표시를 하며 확인해 보세요.',
  '오답 다시 풀기': '시간을 두고 같은 문제를 다시 풀어 보면 혼자서도 해결할 수 있는지 확인하기 좋습니다.',
  '시간 배분': '오래 걸리는 문제는 표시해 두었다가 다른 문제를 푼 뒤 돌아오는 방법도 있습니다.',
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
  '질문 의도 확인': '문제에서 묻는 내용 짚기',
  '배운 내용 정리': '배운 내용을 한 문장으로 정리하기',
  '결론 먼저 말하기': '결론부터 말하고 이유 덧붙이기',
  '반론에 답하기': '반론의 요점에 맞춰 답하기',
  '지시어 구체화': '지시어를 구체적인 이름으로 바꾸기',
  '문장 호응': '주어와 서술어의 호응 확인하기',
  '글씨 가독성': '읽기 편하게 또박또박 쓰기',
  '낯선 어휘 복습': '새 낱말을 예문에 넣어 복습하기',
  '핵심과 예시 구별': '중심 생각과 예시 구별하기',
  '본문 근거 찾기': '본문에서 답의 근거 찾기',
  '제출 전 점검': '제출 전에 빠진 답 확인하기',
  '오답 다시 풀기': '틀린 문제 다시 풀기',
  '시간 배분': '풀이와 검토 시간 나누기',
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
  results,
  attitudes,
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
  const join = (values) => [...new Set(values.map(text).filter(Boolean))].join(' ');
  const styles = new Set(Array.isArray(style) ? style : [style]);
  const formal = styles.has('formal'),
    brief = styles.has('concise'),
    detailed = styles.has('detailed'),
    warm = styles.has('warm');
  const customTopic = subject ? ` ‘${subject}’` : '';
  const lessonName = `${forms.possessive}${lesson}${customTopic}`;
  const briefIntro = `${lessonName} ${seed % 2 ? '소식입니다.' : '요약입니다.'}`;
  const intro = brief
    ? briefIntro
    : detailed
      ? `${lessonName}에서 ${seed % 2 ? '살펴본 내용을 구체적으로 전해 드립니다.' : '어떤 점에 주목했는지 말씀드리겠습니다.'}`
      : formal
        ? `${lessonName}에 관한 ${seed % 2 ? '학습 경과를 안내드립니다.' : '기록을 전해 드립니다.'}`
        : openings[seed % openings.length];
  const facts = join([sentence(summary), ...results]);
  const sections = [
    formal ? greeting.replace('안녕하세요,', '안녕하십니까.') : greeting,
    join([intro, facts]),
  ];
  const tone = warm ? 0 : formal ? 1 : detailed ? 2 : 0;
  const goodSentences = attitudes.map((label, i) =>
    `${i === 0 ? forms.subject + ' ' : ''}${pick(attitudeText[label], 8, tone + i)}`,
  );
  good.forEach((label, i) => {
    const start =
      i === 0
        ? goodSentences.length
          ? ['특히', '그중에서도', '배움의 과정에서'][Math.floor(seed / 8) % 3] + ' '
          : `${forms.subject} `
        : ['또 ', '', '그리고 '][(seed + i) % 3];
    goodSentences.push(
      `${brief && goodSentences.length ? '' : start}${pick(strengthText[label], 24, i + tone)}`,
    );
  });
  // Keep long selections readable, without capping observations or cutting sentences.
  const paragraphs = (lines) => {
    const chunks = [];
    for (let i = 0; i < lines.length; i += 3) chunks.push(join(lines.slice(i, i + 3)));
    return chunks.join('\n\n');
  };
  sections.push(paragraphs(goodSentences));
  const nextSentences = next.map((label, i) => {
    const start =
      i === 0
        ? ['앞으로는 ', '다음 수업에서는 ', '앞으로 '][seed % 3]
        : ['또 ', '', '이와 함께 '][(seed + i) % 3];
    return `${formal && i === 0 ? '다음 수업에서는 ' : start}${pick(improvementText[label], 72, i + (detailed ? 2 : tone))}`;
  });
  sections.push(paragraphs(nextSentences));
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
    if (formal && !warm)
      sections[4] = '앞으로도 학습 과정을 세심히 살피겠습니다. 가정에서도 꾸준한 격려를 부탁드립니다.';
    if (detailed)
      sections[4] = warm
        ? '가정에서도 어떤 방법으로 답을 찾았는지 물어봐 주세요. 애쓴 과정을 알아주시는 한마디가 큰 힘이 됩니다.'
        : '가정에서도 결과와 함께 시도한 방법을 구체적으로 칭찬해 주시면 큰 힘이 되겠습니다.';
    if (brief) sections[4] = warm ? '작은 시도에도 따뜻한 응원 부탁드립니다.' : '꾸준한 격려 부탁드립니다.';
  }
  sections[5] = notice;
  const needed = () => Array.from(sections.filter(Boolean).join('\n\n') + custom).length;
  if (next.length && ((brief && !detailed) || needed() > targetLength + 18)) {
    const plans = [];
    for (let i = 0; i < next.length; i += 3) {
      const goals = next.slice(i, i + 3).map((v) => `‘${shortPlans[v]}’`).join(', ');
      plans.push(`${i === 0 ? '앞으로는 ' : ''}${goals}를 연습하겠습니다.`);
    }
    sections[3] = paragraphs(plans);
  }
  if (needed() > targetLength + 18) sections[1] = join([briefIntro, facts]);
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
  for (const attitude of attitudes) add(2, practice[attitude]);
  const pool =
    formal && !warm && !detailed
      ? [
          '복습할 때에는 수업에서 다룬 내용을 스스로 요약한 뒤, 그 근거를 찾아 설명하는 순서로 진행해 보시기를 권합니다.',
          '처음부터 완성된 답변을 요구하기보다 생각을 정리할 시간을 충분히 주시면 좋겠습니다.',
          '이후에는 스스로 정리한 내용과 원래의 자료를 대조하여 빠진 부분을 확인하는 방법이 효과적입니다.',
        ]
      : brief && !detailed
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
    attitudes.length ||
    results.length ||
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
  quizCorrect = '',
  quizTotal = '',
  quizBasic = '',
  quizAdvanced = '',
  homework = '',
  exam = '',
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
  const attitudes = selected(Array.isArray(attitude) ? attitude : [attitude], allowedAttitudes);
  const good = selected(strengths, allowedStrengths);
  const next = selected(improvements, allowedImprovements);
  const results = [
    quizResult(quizCorrect, quizTotal, quizBasic, quizAdvanced),
    studyNote('과제', homework),
    studyNote('시험', exam),
  ].filter(Boolean);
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
      results,
      attitudes,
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
  append(results.join(' '));
  if (attitudes.length)
    append(`${forms.subject} ${attitudes.map((label, i) => pick(attitudeText[label], 8, i)).join(' ')}`);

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
