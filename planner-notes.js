import { uid, validDate } from './academy-domain.js';

const labels = { todo: '할 일', memo: '메모' };
const supported = (row) => row.kind === 'todo' || row.kind === 'memo';

export function makePlannerNotes({ data, esc, btn, icon, openDialog, confirmDelete, change, remove, dateKey }) {
  const rowsFor = (date) => data().events.filter((e) => e.date === date && supported(e));
  const find = (date, id) => {
    const row = rowsFor(date).find((r) => r.id === id);
    if (!row) throw Error('항목이 변경되었습니다. 날짜와 내용을 다시 확인해 주세요.');
    return row;
  };

  function mark(date) {
    const rows = rowsFor(date);
    if (!rows.length) return '';
    const count = rows.filter((r) => r.kind === 'todo').length;
    const label = [count && `할 일 ${count}개`, rows.length > count && `메모 ${rows.length - count}개`].filter(Boolean).join(', ');
    return `<span class="pn-mark" title="${label}">${label}</span>`;
  }
  function item(row) {
    const todo = row.kind === 'todo';
    const label = labels[row.kind];
    const value = todo ? row.title : row.notes;
    const short = esc(value.slice(0, 50));
    const ref = `type="button" data-id="${esc(row.id)}"`;
    const toggle = todo
      ? btn(`<span>${row.done ? icon('check') : ''}</span>`, 'planner-toggle', 'pn-check',
        `${ref} role="checkbox" aria-checked="${!!row.done}" aria-label="${short} 완료"`)
      : '';
    return `<li class="pn-item">${toggle}
      <button ${ref} class="pn-text" data-action="planner-edit" aria-label="${label} 편집 ${short}">
        <span>${esc(value)}</span>${icon('edit')}
      </button>
      ${btn(icon('close'), 'planner-delete', 'pn-delete', `${ref} aria-label="${label} 삭제 ${short}"`)}
    </li>`;
  }
  function view(date) {
    const rows = rowsFor(date);
    return Object.entries(labels).map(([kind, label]) => {
      const list = rows.filter((r) => r.kind === kind);
      const count = kind === 'todo'
        ? `${list.filter((r) => r.done).length}/${list.length} 완료`
        : `${list.length}개`;
      return `<section class="panel planner-notes" aria-label="${label}">
        <div class="panel-header">
          <h2>${label}${list.length ? ` <span class="count">${count}</span>` : ''}</h2>
          ${btn(icon('plus'), 'planner-' + kind, 'ghost', `type="button" aria-label="${label} 추가"`)}
        </div>
        ${list.length ? `<ul>${list.map(item).join('')}</ul>` : ''}
      </section>`;
    }).join('');
  }

  function edit(kind, day, previous) {
    const todo = kind === 'todo';
    const label = labels[kind];
    const control = todo
      ? `<input type="text" name="title" value="${esc(previous?.title || '')}" maxlength="120" required>`
      : `<textarea name="notes" rows="5" maxlength="2000" required>${esc(previous?.notes || '')}</textarea>`;
    openDialog(`${label} ${previous ? '편집' : '추가'}`,
      `<label class="field span-2">날짜<input type="date" name="date" value="${esc(day || dateKey())}" required></label>
      <label class="field span-2">${label}${control}</label>`,
      async (form) => {
        const date = form.get('date');
        const value = String(form.get(todo ? 'title' : 'notes') || '').trim();
        if (!validDate(date)) throw Error('날짜를 확인해 주세요.');
        if (!value) throw Error(todo ? '할 일을 입력해 주세요.' : '메모 내용을 입력해 주세요.');
        if (value.length > (todo ? 120 : 2000)) throw Error(todo ? '할 일은 최대 120자입니다.' : '메모는 최대 2,000자입니다.');
        const current = previous && find(day, previous.id);
        if (current && (current.kind !== kind || current.title !== previous.title || current.notes !== previous.notes))
          throw Error('내용이 변경되었습니다. 항목을 다시 열어 주세요.');
        await change('events', {
          id: current?.id || uid(), kind, date, start: '', end: '', courseId: '',
          title: todo ? value : '메모', notes: todo ? '' : value,
          ...(todo ? { done: !!current?.done } : {}),
        });
      });
  }

  function actions(date, id) {
    return {
      'planner-todo': () => edit('todo', date),
      'planner-memo': () => edit('memo', date),
      'planner-edit': () => {
        const row = find(date, id);
        edit(row.kind, date, row);
      },
      'planner-toggle': () => {
        const row = find(date, id);
        if (row.kind !== 'todo') throw Error('할 일을 선택해 주세요.');
        return change('events', { ...row, done: !row.done });
      },
      'planner-delete': () => {
        const row = find(date, id);
        confirmDelete(row.kind === 'todo' ? '이 할 일을' : '이 메모를', () => remove('events', find(date, id).id));
      },
    };
  }
  return { view, mark, actions };
}
