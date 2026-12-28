import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createInitialData, validateData } from '../academy-domain.js';
import { sharedAssessment, summarizeAssessments, validateAssessment, writingLabels } from '../assessments.js';
import { familyChanges, familyProjection } from '../family-data.js';
import { lessonForStaff } from '../staff-lessons.js';

const quiz = { correct: 0, total: 10 };
const scores = [1, 2, 3, 4, 5];
const both = { vocabulary: quiz, writing: scores, shared: true };
function fixture() {
  const d = createInitialData(['예시 강좌']);
  d.students.push({ id: 's1', name: '예시 학생', courseIds: ['course-1'], parentKey: 'a'.repeat(64) });
  d.records.push({
    id: 'r1', studentId: 's1', courseId: 'course-1', date: '2026-12-05',
    attendance: 'unmarked', homework: 'unmarked', exam: 'unmarked', examScore: '',
    feedback: '강사 초안', feedbackSent: false,
  });
  return d;
}

test('legacy lessons and independent quiz, writing and combined assessments round-trip', () => {
  const d = fixture();
  assert.deepEqual(validateData(d), d);
  assert.equal(writingLabels.length, 5);
  for (const assessment of [
    both, { shared: false, writing: scores }, { shared: false, vocabulary: quiz },
    { shared: true, vocabulary: { correct: 9999, total: 9999 } },
  ]) {
    d.records[0].assessment = assessment;
    assert.deepEqual(validateData(d), d);
  }
});

test('invalid, incomplete or extended values cannot be stored or shared', () => {
  const d = fixture();
  const invalid = [
    null, {}, { shared: true }, { shared: 1, writing: scores }, { vocabulary: quiz },
    { ...both, notes: '비공개' },
    ...[null, new Array(5), [], [1, 2, 3, 4], [...scores, 1], [1, 2, 0, 4, 5], [1, 2, 3, 4, 6],
      [1, 2, 3, 4.5, 5], [1, '2', 3, 4, 5]].map((writing) => ({ ...both, writing })),
    ...[null, {}, { ...quiz, notes: '비공개' }, { ...quiz, total: 0 }, { ...quiz, total: 10000 },
      { ...quiz, total: 1.5 }, { ...quiz, correct: -1 }, { ...quiz, correct: 11 },
      { ...quiz, correct: '0' }, { ...quiz, correct: 0.5 }].map((vocabulary) => ({ ...both, vocabulary })),
  ];
  for (const assessment of invalid) {
    d.records[0].assessment = assessment;
    assert.throws(() => validateAssessment(assessment), /평가|어휘/);
    assert.throws(() => validateData(d), /평가|어휘/);
    assert.equal(sharedAssessment(assessment), undefined);
  }
});

test('missing scores are not zero and an actual zero is retained', () => {
  const r = fixture().records[0];
  const blank = { vocabulary: [], writing: [], rate: null, averages: null };
  assert.deepEqual(summarizeAssessments([]), blank);
  assert.deepEqual(summarizeAssessments([{ ...r, examScore: '95', feedback: '어휘 15/20' }]), blank);
  const result = summarizeAssessments([{ ...r, assessment: { shared: false, vocabulary: quiz } }]);
  assert.equal(result.vocabulary[0].rate, 0);
  assert.equal(result.rate, 0);
  assert.equal(result.averages, null);
});

test('summaries weight every question equally, average each writing axis and sort without mutating records', () => {
  const r = fixture().records[0];
  const rows = [
    { ...r, date: '2026-12-26', assessment: { shared: false, writing: [5, 4, 2, 1, 1] } },
    { ...r, date: '2026-12-19', assessment: { shared: true, vocabulary: { correct: 1, total: 3 } } },
    { ...r, assessment: both },
  ];
  const before = structuredClone(rows);
  const { vocabulary, writing, rate, averages } = summarizeAssessments(rows);
  assert.deepEqual(vocabulary.map((v) => v.rate), [0, 100 / 3]);
  assert.deepEqual(vocabulary[0], { date: r.date, courseId: r.courseId, ...quiz, rate: 0 });
  assert.equal(rate, 100 / 13);
  assert.deepEqual(writing.map((w) => w.date), ['2026-12-05', '2026-12-26']);
  assert.deepEqual(averages, [3, 3, 2.5, 2.5, 3]);
  writing[0].scores[0] = 4;
  assert.deepEqual(rows, before);
});

test('a shared assessment alone creates a family record, and revoking it removes that record', () => {
  const d = fixture();
  const before = structuredClone(d);
  d.records.push({ ...d.records[0], id: 'r2', studentId: 'other', assessment: both });
  d.records[0].assessment = { ...both, shared: false };
  assert.deepEqual(familyChanges('t', before, d), []);
  d.records[0].assessment.shared = true;
  const [{ profile }] = familyChanges('t', before, d);
  assert.equal(profile.records.length, 1);
  assert.deepEqual(profile.records[0].assessment, both);
  assert.equal(profile.records[0].feedback, '');
  const after = structuredClone(d);
  after.records[0].assessment.shared = false;
  assert.deepEqual(familyChanges('t', d, after)[0].profile.records, []);
  after.records[0].attendance = 'present';
  assert(!('assessment' in familyProjection('t', after.students[0], after).records[0]));
});

test('staff snapshot and family projection detach scores and omit private assessments', () => {
  const d = fixture();
  const lesson = () => lessonForStaff(d, { uid: 't' }, {
    kind: 'alert', ownerId: 't', studentId: 's1', lessonDate: d.records[0].date, week: 1,
  }, { courseId: 'course-1' }).records[0];
  assert(!('assessment' in lesson()));
  d.records[0].assessment = structuredClone(both);
  const sent = lesson();
  const family = familyProjection('t', d.students[0], d);
  d.records[0].assessment.vocabulary.correct = 9;
  d.records[0].assessment.writing[0] = 5;
  d.records[0].assessment.shared = false;
  assert.deepEqual(sent.assessment, both);
  assert.deepEqual(family.records[0].assessment, both);
  assert(!('assessment' in lesson()));
});

test('staff rules keep assessments optional and restrict shared fields, score bounds and alert linkage', async () => {
  const rules = await readFile(new URL('../firestore.rules', import.meta.url), 'utf8');
  const staff = rules.slice(rules.indexOf('match /staffLessons/'), rules.indexOf('function selectedFile('));
  assert.ok(staff.includes("!('assessment' in r) || validAssessment(r.assessment)"));
  assert.ok(staff.includes("a.keys().hasOnly(['shared','vocabulary','writing'])"));
  assert.ok(staff.includes("a.shared == true && a.keys().hasAny(['vocabulary','writing'])"));
  assert.ok(staff.includes('v.correct >= 0 && v.correct <= v.total'));
  assert.ok(staff.includes('w.size() == 5'));
  for (let i = 0; i < 5; i++) assert.ok(staff.includes('validWritingScore(w[' + i + '])'));
  assert.ok(staff.includes('&& linkedAlert(request.resource.data)'));
});
