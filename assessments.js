// The array order is also the order of writing scores saved on a lesson.
export const writingLabels = Object.freeze(['주제 이해', '논리 구성', '근거 활용', '어휘·표현', '맞춤법']);

const hasOnly = (value, keys) =>
  value && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).every((key) => keys.includes(key));

function assessmentError(value) {
  if (!hasOnly(value, ['shared', 'vocabulary', 'writing']) || typeof value.shared !== 'boolean')
    return '평가 항목과 공유 여부를 확인해 주세요.';
  if (!Object.hasOwn(value, 'vocabulary') && !Object.hasOwn(value, 'writing'))
    return '어휘 또는 작문 평가를 입력해 주세요.';
  if (Object.hasOwn(value, 'vocabulary')) {
    const v = value.vocabulary;
    if (!hasOnly(v, ['correct', 'total']) || !Number.isInteger(v.total) || v.total < 1 || v.total > 9999)
      return '어휘 전체 문항 수는 1~9,999 사이의 정수로 입력해 주세요.';
    if (!Number.isInteger(v.correct) || v.correct < 0 || v.correct > v.total)
      return '어휘 정답 수는 0부터 전체 문항 수까지 정수로 입력해 주세요.';
  }
  if (Object.hasOwn(value, 'writing')) {
    const scores = value.writing;
    if (!Array.isArray(scores) || scores.length !== writingLabels.length ||
        writingLabels.some((_, i) => !Number.isInteger(scores[i]) || scores[i] < 1 || scores[i] > 5))
      return '작문 평가 다섯 항목을 모두 1~5점 사이의 정수로 입력해 주세요.';
  }
  return '';
}

export function validateAssessment(value) {
  const error = assessmentError(value);
  if (error) throw Error(error);
  return value;
}

// Project only explicitly published scores. Never leak other lesson fields,
// and detach both the writing array and quiz counts from the teacher's copy.
export function sharedAssessment(value) {
  if (value?.shared !== true || assessmentError(value)) return undefined;
  const result = { shared: true };
  if (value.vocabulary) {
    const { correct, total } = value.vocabulary;
    result.vocabulary = { correct, total };
  }
  if (value.writing) result.writing = [...value.writing];
  return result;
}

// Callers scope records to one student and the desired courses/period.
// Weight vocabulary by question count and writing by assessed lesson count.
export function summarizeAssessments(records) {
  const vocabulary = [], writing = [];
  const sums = writingLabels.map(() => 0);
  let correctCount = 0, questionCount = 0;
  for (const { date, courseId, assessment } of records) {
    if (!assessment || assessmentError(assessment)) continue;
    if (assessment.vocabulary) {
      const { correct, total } = assessment.vocabulary;
      vocabulary.push({ date, courseId, correct, total, rate: (100 * correct) / total });
      correctCount += correct;
      questionCount += total;
    }
    if (assessment.writing) {
      const scores = [...assessment.writing];
      writing.push({ date, courseId, scores });
      scores.forEach((score, i) => { sums[i] += score; });
    }
  }
  const chronological = (a, b) => a.date.localeCompare(b.date) || a.courseId.localeCompare(b.courseId);
  return {
    vocabulary: vocabulary.sort(chronological),
    writing: writing.sort(chronological),
    rate: questionCount ? (100 * correctCount) / questionCount : null,
    averages: writing.length ? sums.map((sum) => sum / writing.length) : null,
  };
}
