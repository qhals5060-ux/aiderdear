import test from 'node:test';
import assert from 'node:assert/strict';
import { feedbackItems, feedbackTarget, validateData } from '../academy-domain.js';
import { demoData } from '../academy-demo.js';

test('editing or hiding one of two messages leaves the other intact and keeps one class record', () => {
  const data = demoData();
  const row = data.records[0];
  row.feedback = 'Second message';
  row.feedbackSent = true;
  row.feedbackSentDate = '2026-12-21';
  row.priorFeedback = [{ feedback: 'First message', feedbackSent: true }];
  const messages = feedbackItems(data.records);
  assert.equal(messages.length, 2);
  const first = feedbackTarget(data.records, messages[1].id);
  assert.equal(first.entry.feedback, 'First message');
  data.records[0] = first.withChanges({ feedback: 'Edited message', feedbackSent: false });
  assert.equal(data.records[0].feedback, row.feedback);
  assert.equal(data.records[0].feedbackSent, true);
  assert.equal(data.records[0].attendance, row.attendance);
  assert.equal(validateData(data).records.length, 1);
  assert.equal(feedbackItems(data.records)[1].feedback, 'Edited message');
  assert.throws(() => feedbackTarget(data.records, row.id + ':9'));
  data.records[0].priorFeedback[0].feedbackSentDate = '2026-13-40';
  assert.throws(() => validateData(data));
});
