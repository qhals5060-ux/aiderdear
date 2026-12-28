import { uid, validDate } from './academy-domain.js';

const labels = { todo: '할 일', memo: '메모' };
const supported = (row) => row.kind === 'todo' || row.kind === 'memo';

export function makePlannerNotes({ data, esc, btn, icon, openDialog, confirmDelete, change, remove, dateKey, prettyDate, personalHeader, empty }) {
  const dates = { todo: '', memo: '' };
  function filter(kind, day) {
    if (Object.hasOwn(labels, kind)) dates[kind] = validDate(day) ? day : '';
  }
  function reset() {
    dates.todo = dates.memo = '';
  }
  const rowsFor = (date) => data().events.filter((e) => e.date === date && supported(e));
  const find = (date, id) => {
    const row = rowsFor(date).find((r) => r.id === id);
    if (!row) throw Error('항목이 변경되었습니다. 날짜와 내용을 다시 확인해 주세요.');
    return row;
  };

  function item(row) {
    const todo = row.kind === 'todo';
    const label = labels[row.kind];
    const value = todo ? row.title : row.notes;
    const short = esc(value.slice(0, 50));
    const ref = `type="button" data-id="${esc(row.id)}" data-date="${esc(row.date)}"`;
    const toggle = todo
      ? btn(`<span>${row.done ? icon('check') : ''}</span>`, 'planner-toggle', 'pn-check',
        `${ref} role="checkbox" aria-checked="${!!row.done}" aria-label="${short} 완료"`)
      : '';
    return `<li class="pn-item">${toggle}
      <button ${ref} class="pn-text" data-action="planner-edit" aria-label="${label} 편집 ${short}"${todo ? ` title="${esc(value)}"` : ''}>
        <span>${esc(value)}</span>${icon('edit')}
      </button>
      ${btn(icon('close'), 'planner-delete', 'pn-delete', `${ref} aria-label="${label} 삭제 ${short}"`)}
    </li>`;
  }
  function checklist(date) {
    const tasks = rowsFor(date).filter(r => r.kind === 'todo');
    const count = tasks.length ? ` <span class="count">${tasks.filter(r => r.done).length}/${tasks.length} 완료</span>` : '';
    const add = btn(icon('plus'), 'planner-todo', 'ghost', `type="button" data-date="${esc(date)}" aria-label="할 일 추가"`);
    return `<section class="panel planner-notes pn-checklist" data-date="${esc(date)}" aria-label="${prettyDate(date)} 할 일">
      <div class="panel-header"><h2>할 일${count}</h2>${add}</div>
      ${tasks.length ? `<ul>${tasks.map(item).join('')}</ul>` : '<p class="pn-none">등록된 할 일이 없습니다.</p>'}
    </section>`;
  }

  function view(kind) {
    const label = labels[kind], today = dateKey();
    const rows = data().events.filter((r) => r.kind === kind);
    const days = [...new Set([today, ...rows.map((row) => row.date)])].sort().reverse();
    if (!days.includes(dates[kind])) dates[kind] = '';
    const date = dates[kind];
    const groups = new Map();
    for (const row of rows) {
      if (date && row.date !== date) continue;
      if (!groups.has(row.date)) groups.set(row.date, []);
      groups.get(row.date).push(row);
    }
    const visible = date ? groups.get(date) || [] : rows;
    const count = kind === 'todo'
      ? `${visible.filter((r) => r.done).length}/${visible.length} 완료` : `${visible.length}개`;
    const add = btn(icon('plus') + label + ' 추가', 'planner-' + kind, 'primary',
      `type="button" data-date="${date || today}"`);
    const dateLabel = (d) => (d.slice(0,4) === today.slice(0,4) ? '' : d.slice(0,4) + '년 ') + prettyDate(d);
    return personalHeader(kind, add) +
      `<section class="panel planner-notes" aria-label="${label}">
        <div class="panel-header"><h2>${label} <span class="count">${count}</span></h2>
          <select id="personal-date" aria-label="${label} 날짜">
            <option value="">전체 날짜</option>
            ${days.map(d => `<option value="${d}" ${date === d ? 'selected' : ''}>${d === today ? '오늘' : dateLabel(d)}</option>`).join('')}
          </select>
        </div>
        ${groups.size ? days.filter(d => groups.has(d)).map(d =>
          `<div class="pn-day"><h3><time datetime="${d}">${dateLabel(d)}</time>${d === today ? '<span>오늘</span>' : ''}</h3>
            <ul>${groups.get(d).map(item).join('')}</ul></div>`
        ).join('') : empty(`${date ? '이 날짜에 ' : ''}등록된 ${kind === 'todo' ? '할 일이' : '메모가'} 없습니다.`)}
      </section>`;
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
        if (dates[kind]) filter(kind, date);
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
  return { view, checklist, filter, reset, actions };
}
