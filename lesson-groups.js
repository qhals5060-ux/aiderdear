import { attachmentDate, feedbackItems } from './academy-domain.js';

// Callers provide one student's records, or the parent's existing projection.
// Include a day even when it has only a correction or only a prior message.
export function lessonGroups(records, attachments) {
  const days = new Map();
  function group(date) {
    if (!days.has(date)) days.set(date, { date, feedback: [], files: [] });
    return days.get(date);
  }
  for (const message of feedbackItems(records)) group(message.date).feedback.push(message);
  for (const file of attachments) group(attachmentDate(file)).files.push(file);
  for (const { files } of days.values())
    files.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  return [...days.values()].sort((a, b) => b.date.localeCompare(a.date));
}
