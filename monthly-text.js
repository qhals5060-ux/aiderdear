// Keep the original qualifications and negations in evidence sentences. Match
// instruction and later observations by skill, not by their place in a message.
const section = /^(?:\[|【|〈|<)?\s*(?:\d+[.)]\s*)?(?:(?:이번\s*주(?:차)?|추가|고정|공통|다음\s*주)\s*(?:과제|숙제|안내)|과제\s*안내|숙제\s*안내|공지사항|안내(?:사항)?|(?:시험|독서|연락|피드백 및 첨삭|한자 및 어휘 시험)\s*안내)(?:\s*[\]】〉>:：]|$)/;
const intro = /^(?:안녕하|문해와\s*사유|좋았던 점$|함께 연습할 점$|수업 주제|(?:그동안 |항상 )?감사합니다|가족분들|가정에서|집에서|따뜻한 격려|꾸준한 격려)|(?:피드백을 전해|학습 모습을 안내|배움을 함께 나누고자|에 관한 학습 피드백|학습 과정을 함께 살펴|소식을 알려|수업 (?:요약|소식)입니다|전해\s*드립니다|안내드립니다|말씀드리겠습니다|부탁드립니다|강사입니다)/;
const logistics = /(?:휴강|보강|수업\s*일정|배부|결제|수강료|방문 예정|전화|연락처|학원으로 연락|도서 대여|반납|http[s]?:|01[016789][-\s]?\d{3,4}[-\s]?\d{4}|문제 풀어 오기|고쳐 쓰기$|(?:CORE|FLARE)\s*(?:문제|고쳐))/i;
const generic = /(?:좋은 방법|방법이|방법도|도움이 됩니다|권합니다|해 보세요|보셔도|보면 좋습니다|복습은 짧게|자신의 설명을 다시|한두 문장으로 충분|알 수 있습니다|확인하기 좋습니다|없어도 괜찮|생각을 표현하는 경험|배움의 과정에서 자신감|스스로 생각하고 표현하는 힘|배움을 이어갈 수 있도록|함께 응원|격려해 주세요)/;
const goals = /(?:겠습니다|하려(?:고)? 합니다|(?:고자|려) 합니다|예정입니다|계획입니다)/;
const advice = /(?:보면|두면|읽으면|살피면|적으면|고르면|하면|나누면|붙이면|짚으면).*(?:좋습니다|됩니다|집니다|줄어듭니다|있습니다)[.!]?$|(?:좋겠습니다|충분합니다|설명하지 않아도 괜찮습니다|다시 읽어 봅니다|살펴보고 싶은 부분)/;
const topics = [
  /글쓰|글을|글의|표현|문장|문단|작문|첨삭|고쳐|맞춤법|띄어쓰기|원고지|글씨/,
  /어휘|단어|낱말|한자|문맥|유의어|퀴즈/,
  /독해|읽|본문|배경지식|요지|파악|추론|중심 내용|핵심어|요약|비문학|원인과 결과|인물|구분/,
  /발표|논리|주장|근거|토론|의견|설명|사례|반론|질문/,
  /숙제|과제|시험|오답|정답|복습|채점/,
  /참여|적극|집중|태도|경청|성실|적응/,
];
const transition = /^(?:(?:특히|그중에서도|한편|또한|그리고|또|이와 함께|이번\s*주(?:차)?|오늘|이번)(?:에도|에는|은|는)?[,\s]+)+/;
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();

function* sentences(text) {
  // The weekly homework/notice block can span many paragraphs.
  let practice = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = clean(raw).replace(/^[•·*-]\s*/, '');
    if (section.test(line)) break;
    if (line === '함께 연습할 점') { practice = true; continue; }
    if (line === '좋았던 점') { practice = false; continue; }
    for (let s of line.split(/(?<=[.!?。！？])\s+|(?<=[다요][.!?。！？])(?=[가-힣])/u)) {
      s = s.replace(transition, '');
      if (s.length < 3 || s.length > 195 || !/[가-힣]/.test(s)) continue;
      if (intro.test(s) || logistics.test(s) || generic.test(s) || advice.test(s) || /^\d+[.)]\s/.test(s)) continue;
      if (/^(?:이러한 |이처럼 |이는 |덕분에 |그동안 |그런 점에서 |그렇게 |이 부분|이를 |이때 |그 모습|그 마음)/.test(s)) continue;
      // Do not turn a question, suggestion, or context-free heading into a fact.
      if (/[?？]$/.test(s) || /^[\[【]/.test(s)) continue;
      const topic = topics.findIndex((t) => t.test(s));
      if (topic < 0 && !/(?:학생|친구|수업|모습|스스로|성장|잘했|노력|향상|발전|발언|습관|이해|학습|자신감|해결|시도|도전|참가|조리 있게)/.test(s)) continue;
      s = s.replace(/했음$/, '했습니다').replace(/좋음$/, '좋았습니다').replace(/함$/, '했습니다')
        .replace(/^어휘 퀴즈에서는 /,'어휘 퀴즈에서 ');
      if (!/[.!?。！？]$/.test(s)) s += '.';
      const score = (topic >= 0 ? 2 : 0) + (topic >= 0 && topic <= 3 ? 1 : 0)
        + (/스스로|직접|구체적|적용|정확|돋보|인상적|꾸준|성실|능력/.test(s) ? 2 : 0)
        + (/이전|전보다|한층|처음에는|늘었|향상|성장|변화|나아졌|아직|어려워|필요|다소|다만/.test(s) ? 3 : 0)
        + (s.length >= 22 && s.length <= 110 ? 1 : 0)
        - (/^어휘 퀴즈에서 |^시험 점수는/.test(s) ? 3 : 0);
      yield { s, score, key:s.replace(/[\s.,!?]/g, ''), goal: practice || goals.test(s) };
    }
  }
}

// A skill needs concrete evidence from the feedback. The practice prompts
// are suggestions, never statements about what a child has already achieved.
const skills = [
  [/지시어|대명사|지칭|이것.*저것/, '지시어가 가리키는 대상', '‘이것’, ‘저것’을 동작이나 대상의 이름으로 바꿔 읽어 보는 연습을 권합니다.'],
  [/맞춤법|띄어쓰기|오탈자|철자/, '맞춤법과 띄어쓰기', '글을 다 쓴 뒤 자주 틀리는 표현 한 가지를 정해 스스로 표시하고 고쳐 보는 연습이 필요합니다.'],
  [/글씨|가독성|필체/, '글씨의 가독성', '분량을 늘리기 전에 한 문단을 천천히 쓰고 다른 사람이 읽기 어려운 글자를 골라 다시 써 보면 좋겠습니다.'],
  [/시간\s*배분|제한된?\s*시간|촉박|작문 속도|시간 안에/, '글을 완성하기 위한 시간 배분', '글을 쓰기 전에 구상과 작성, 검토에 쓸 시간을 나눠 두고 마지막 문단까지 완성하는 연습을 권합니다.'],
  [/호응|문장 사이|문장 연결|연결 문장|문단|글의 (?:흐름|구조|짜임|구성)|논리적.*연결/, '문장과 문단의 연결', '문단마다 핵심 문장을 한 줄씩 뽑아 읽고, 앞뒤 생각이 이어지지 않는 곳에 연결 문장을 덧붙여 보면 좋겠습니다.'],
  [/근거|뒷받침|주장|설득|본문.*찾|책의 내용|사례를/, '주장과 근거의 연결', '하나의 주장에 어울리는 대목을 고른 뒤, 그 대목이 왜 근거가 되는지 한 문장으로 설명하는 연습을 권합니다.'],
  [/질문.{0,14}(?:요지|요구|의도|취지|핵심)|발문|논점|묻는|물음/, '질문의 핵심 파악', '답을 쓰기 전 질문이 요구하는 내용을 자기 말로 바꾸고, 마지막에 답이 그 물음에 맞는지 확인해 보면 좋겠습니다.'],
  [/어휘|단어|낱말|문맥|유의어|한자/, '어휘의 의미와 쓰임', '뜻이 비슷한 단어 두 개를 문장에 번갈아 넣고, 문맥에 더 잘 맞는 단어를 고른 이유까지 설명해 보면 좋겠습니다.'],
  [/요약|핵심어|독해|비문학|자료|추론|인물|읽은|중심 내용|본문|글의 (의미|내용)|글을 읽/, '글을 읽고 핵심을 파악하는 힘', '한 문단을 읽고 중심 내용을 한 문장으로 줄인 뒤, 세부 내용과 구분해 보는 연습을 권합니다.'],
  [/토론|발표|발언|반론|친구.{0,6}의견|자신감|의견을/, '의견을 정리해 말하는 힘', '발표 전에 결론과 그 이유를 한 줄씩 적어 두고, 두 문장으로 생각을 전하는 것부터 시작해 보면 좋겠습니다.'],
  [/글을|작문|글쓰기|글로|고쳐|표현|문장|원고지/, '생각을 글로 옮기는 과정', '말로 설명한 내용을 먼저 적고 글과 대조해 보며, 글에서 빠진 설명을 한 문장씩 채워 가면 좋겠습니다.'],
  [/오답|정답|숙제|과제|채점|복습|검토/, '학습 내용을 스스로 점검하는 습관', '틀린 문제의 답을 고치기 전에 어떤 단서를 놓쳤는지 먼저 표시해 두면 스스로 점검하는 데 도움이 됩니다.'],
  [/집중|태도|경청|참여|적응|성실/, '수업에 참여하는 태도', '활동을 시작할 때 해야 할 일을 한 가지씩 확인하고, 마친 뒤 스스로 점검하는 습관을 들이면 좋겠습니다.'],
];
const changeWords = /(?:이전|지난|처음|예전|평소|전)(?:에는|에 비해|보다|과 달리|과 비교|만 해도)|달라졌|향상|늘었|늘어났|나아졌|눈에 띄게|이제는|한층|부쩍|변화|성장|개선되었|줄었습니다|처음에.*(?:지만|으나|뒤|후)|(?:설명|지도|짚어|유도).*(?:하니|주니|주었더니|뒤에|금세)/;
const difficulty = /(?:어려워|어려움|어렵|어려웠|다소|아직|다만|흔들|놓치|버거|모호|부족|아쉽|아쉬운|미흡|서툴|서툰|단조|망설|맞지 않|잦|오답|실수가|촉박|종종|급하게|더 연습|연습이 필요|틀리|반복되|부담|지 못|되지 않|필요해|필요합|헷갈|그쳤|벗어|빠져|빠뜨|분명하지|어색)/;
const instruction = /(?:피드백을 주|피드백해|지도했|지도하였|설명해 주|설명해주|짚어 주|짚어주|유도하|요청하|하도록 하|하도록 했|함께 (?:살펴|찾|정리)|연습했|연습을 (?:진행|함께|했|시작)|중점|초점을 두|집중적으로|다시 .*보도록)/;
const progress = /(?:스스로|직접|적극|정확|찾아|끝까지|잘 |고쳐|정리했|설명했|설명하였|구분했|제시했|파악했|들려주|활용했|돋보|좋았|인상|습득|대견|성장|향상|늘었|나아졌|개선|부쩍|해냈|완성했|보완하|금세)/;
const expectation = /(?:기대|바랍|보입니다만|있을 것|수 있을|좋겠습니다|한다면|바람이|지도해 ?주시면|예정이었|걱정하였|염려스럽|궁금한 점)/;
const classOnly = /^(?:제 수업|저희 반|우리 ?반|학원에서|아이들|학생들|수업을 마치고|개인적으로|제가 미처|다른 학생)|(?:친구들(?:에게|이|은) |분위기|쉬는 시간|크리스마스|연말연시|기분이 좋|첫인상|모니터|선물|말씀드렸|사진에서|자료를 제공|수업 방식|수업 진행|다른 학원|교재 외|인터넷 강의|특강|수업에 참여하지 못한|수업 진도|점수를 주었습니다)/;
const linkWords = /^(?:다만|한편|하지만|그러나|그리고|또한|특히|그래서인지|무엇보다|이에|그런데|그럼에도|이제는|요즘|최근에는|이번에는|지난주에는|이때|이후|먼저|아직|처음)/;

function observations(entries, start, end) {
  const result = [], seen = new Set();
  for (const {week,date,text,feedbackSent} of entries) {
    if (feedbackSent === false || typeof text !== 'string' || !Number.isInteger(week) || week<start || week>end) continue;
    for (const item of sentences(text)) {
      const s = item.s;
      if ((!item.goal && seen.has(item.key)) || classOnly.test(s) || /^(어휘 퀴즈에서|시험 점수는) \d/.test(s)) continue;
      const ids = skills.flatMap(([pattern],i)=>pattern.test(s) ? [i] : []);
      if (!ids.length && !progress.test(s) && !difficulty.test(s)) continue;
      seen.add(item.key);
      const check = s.replace(/(?:어려움|망설임|부담|어려워하는 모습) 없이|(?:놓치|어려워하|벗어나|흔들리|망설이)지 않|(?:어려움|부담)이 없|실수가 줄어/g,'');
      const need = difficulty.test(check);
      const growth = changeWords.test(s) && !expectation.test(s);
      const focus = instruction.test(s) && !item.goal && !expectation.test(s);
      const observed = !item.goal && !expectation.test(s);
      const positive = observed && (progress.test(s) || /분명하게|뛰어|책임감|차분히|자신감이|높은|침착|적절하게/.test(s)) && (!need || /(?:지만|으나|는데|더니|하니).*(?:찾|정리|고쳐|성장|보완|제시|완성|답변|해결|설명)|못했지만.*이제/.test(s));
      const rank = item.score + (positive ? 3 : 0) + (growth ? 4 : 0) + (focus ? 2 : 0);
      result.push({ ...item, ids, need, growth, focus, observed, positive, rank, week, date });
    }
  }
  return result.sort((a,b)=>a.week-b.week || (a.date||'').localeCompare(b.date||''));
}
const sameSkill = (a,b) => a.ids.some(id=>b.ids.includes(id));
const best = (list, score = a=>a.rank) => list.reduce((winner,item)=>
  !winner || score(item)>score(winner) ? item : winner,null);

// Find a thread with independent observations over time. A score increase
// alone is never used to infer an instructional method or a causal effect.
function thread(evidence) {
  let pair, highest = -Infinity;
  const early = new Map();
  for (const later of evidence) {
    if (later.positive || later.growth) {
      for (const id of later.ids) {
        const first = early.get(id);
        if (!first || first.week === later.week) continue;
        const score = first.rank + later.rank + (first.need ? 9 : 0) +
          (first.focus ? 5 : 0) + (later.positive ? 4 : 0) + (id<10 ? 5 : id===12 ? -6 : 0) + (later.week-first.week);
        if (score>highest) { highest=score; pair={first,later,id}; }
      }
    }
    for (const id of later.ids) {
      const previous=early.get(id);
      const weight = a=>a.rank + (a.need ? 13 : a.focus ? 7 : 0);
      if (!previous || weight(later)>weight(previous)) early.set(id,later);
    }
  }
  return pair;
}

export function monthlyText({studentName, startWeek, endWeek, entries = []}) {
  const items = observations(entries,startWeek,endWeek);
  if (!items.length) return '';
  const evidence = items.filter(item=>item.observed);
  const pair = thread(evidence);
  const recent = items.at(-1).week;
  const plan = best(items.filter(a=>a.goal && a.week===recent),
    a=>a.rank + (a.ids.length ? 5:0) + (/맞춤법|연습|중점|문단|연결/.test(a.s) ? 5 : 0));
  const later = pair?.later || best(evidence.filter(a=>a.growth || a.positive), a=>a.rank+a.week-recent);
  const first = pair?.first;
  const focus = best(evidence.filter(a=>a.focus && a!==later && a!==first),
    a=>a.rank+(later && sameSkill(a,later)?6:0));
  const distinct = a=>a!==first && a!==later && a!==focus;
  // A difficulty in an early lesson is not evidence that it still persists.
  const need = best(evidence.filter(a=>a.need && !a.positive && distinct(a) && a.week===recent),
    a=>a.rank+(plan && sameSkill(a,plan)?5:0));
  const observed = later || best(evidence.filter(a=>distinct(a) && a!==need && !a.need));
  const name = clean(studentName);
  const given = /^[가-힣]{3,4}$/.test(name) ? name.slice(1) : name;
  const subjects = [name, given, name+' 학생'].filter(Boolean)
    .flatMap(n=>['이는 ', '는 ', '은 '].map(p=>n+p));
  const strip = s=>s.slice((subjects.find(p=>s.startsWith(p)) || '').length);
  const sections = [];
  function add(title,parts) {
    const paragraph = parts.filter(Boolean).join(' ');
    if (paragraph) sections.push('['+title+']\n'+paragraph);
  }

  const context = first || focus || observed;
  const axis = pair?.id ?? context?.ids[0];
  if (focus || pair) {
    const lead = pair && !focus && !first.focus && !later.focus
      ? `${name ? name+' 학생과 ' : ''}이번 기간에 중점적으로 살펴본 부분은 ${skills[axis][1]}입니다.`
      : '';
    const beginning = !first ? '' : linkWords.test(first.s) || first.growth ? first.s :
      '수업 초반에는 ' + strip(first.s);
    add('지도 초점',[lead, beginning, focus?.s]);
  }
  if (observed) {
    const change = observed.growth || (first && first.need && observed.positive);
    const sentence = first && !linkWords.test(observed.s)
      ? '이후에는 '+strip(observed.s) : observed.s;
    const extra = best(evidence.filter(a=>distinct(a) && a!==observed && a.positive && !a.need
      && (!first || a.week>=first.week) && a.s.length+sentence.length<=200 &&
      (sameSkill(a,observed) || (a.ids[0]!==observed.ids[0] && a.rank>=6))),
      a=>a.rank+(a.ids.includes(5)?3:0)+(a.week===observed.week?1:0));
    const evidenceText = extra && extra.week<observed.week
      ? [extra.s,sentence] : [sentence,extra && strip(extra.s)];
    add(change ? '성장과 변화' : observed.positive && !observed.need ? '관찰된 강점' : '학습 과정', evidenceText);
  }
  const remaining = need || (!sections.length ? best(evidence.filter(a=>a.need)) : null);
  const skill = remaining?.ids[0];
  const next = plan?.s || (skill!==undefined && !remaining.growth && remaining.week===recent
    && !/필요|연습할|못했지만|반면|그러나|어려움 없이/.test(remaining.s) ? skills[skill][2] : '');
  if (remaining || next) {
    add(remaining && next ? '보완점과 지도 방향' : remaining ? '보완할 부분' : '다음 지도 방향',
      [remaining?.s.replace(/^(다만|하지만|그러나)\s+/,''), next]);
  }
  return sections.join('\n\n');
}
