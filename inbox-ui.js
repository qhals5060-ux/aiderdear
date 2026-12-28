import { demoData, exampleStudent } from './academy-demo.js';
import { forLesson } from './staff-lessons.js';
import { attachmentDate } from './academy-domain.js';
import { classWeek, sampleInbox, entries, typeNames, messageText, parkingEntry, parkingRequest } from './inbox-data.js';
import { borrowChoices, buildMessage, resolveInbox, checkBookRequest, koreaDate } from './communication.js';
import { normalizeTitle } from './catalog.js';
import { familyProjection } from './family-data.js';
import { readParkingPlate, saveParkingPlate } from './family-device.js';
import { queuePush, togglePush, pushState, disablePush } from './push.js';

const bell =
  '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 6-2.5 6.5-2.5 8h17C20.5 15.5 18 15 18 9Z"/><path d="M10 20q2 3 4 0M12 2V1"/></svg>';
const car = '<button type="button" data-inbox="parking" class="mail-bell mail-car" title="주차 요청" aria-label="주차 요청"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10 6 5.5A2 2 0 0 1 8 4h8a2 2 0 0 1 2 1.5l2 4.5m-16 0h16l1.5 2.5v5H2.5v-5zM3 17.5V20h3v-2.5m12 0V20h3v-2.5M6 14h1m10 0h1M2 8.5l2 1.5m16 0 2-1.5"/></svg></button>';
const button = (label, action, attrs = '', cls = 'secondary') =>
  `<button type="button" class="btn small ${cls}" data-inbox="${action}" ${attrs}>${label}</button>`;
const fmt = (stamp) =>
  new Intl.DateTimeFormat('ko-KR', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(stamp));
export function inboxUI({ get, store, esc, render, toast, boardUpdate, openStudent }) {
  let key = '',
    stop = [],
    messages = [],
    contacts = [],
    parking = [],
    posts = [],
    books = [],
    parentDemo = false,
    seen = new Set(),
    filter = 'in',
    initial = false,
    error = '',
    accountSeq = 0;
  const demo = () => get().mode === 'demo',
    parent = () => get().mode === 'parent' || (demo() && parentDemo);
  const student = (id) => get().data.students.find((s) => s.id === id);
  function contactTeacher(email) {
    const matches = (get().data.teachers || []).filter(t => t.email?.trim().toLowerCase() === email);
    return matches.length === 1 ? matches[0] : null;
  }
  const profile = () =>
    parentDemo && demo() ? familyProjection('demo', student('sample-student'), get().data) : get().profile;
  let practice, examples = [];
  const withExamples = () => get().mode === 'cloud' && exampleStudent(student('sample-student'));
  const starter = () => withExamples() && !student('sample-student').parentKey;
  const list = () => entries(withExamples() ? [...messages, ...examples] : messages, posts, books, parent(), contacts)
    .concat(parent() || get().mode === 'staff' ? parking.map(r=>parkingEntry(r,parent())) : [])
    .sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const unread = () => list().filter((m) => m.inbound && !seen.has(m.key));
  const dialog = document.createElement('dialog');
  dialog.className = 'mailbox';
  dialog.setAttribute('aria-labelledby', 'mail-title');
  const details = document.createElement('dialog');
  details.className = 'mailbox mail-edit';
  details.setAttribute('aria-labelledby', 'mail-edit-title');
  document.body.append(dialog, details);
  function header(title, detail = false) {
    const compose = !detail && get().mode === 'cloud'
      ? button('실무자에게 연락', 'staff-contact', '', 'secondary mail-compose')
      : '';
    return `<div class="dialog-header"><h2 id="${detail ? 'mail-edit-title' : 'mail-title'}">${title}</h2>${compose}${button('×', detail ? 'back' : 'close', 'aria-label="닫기"', 'ghost mail-x')}</div>`;
  }
  function remember() {
    if (!demo() && key)
      try {
        localStorage.setItem('ms-read-v1:' + key, JSON.stringify([...seen].slice(-700)));
      } catch {}
  }
  function mark(items) {
    for (const m of items) seen.add(m.key);
    remember();
    refresh();
  }
  function bellView() {
    const n = unread().length;
    return `<button type="button" data-inbox="open" aria-label="알림${n ? ' · 읽지 않음 ' + n + '건' : ''}" title="알림" class="mail-bell">${bell}${n ? `<b>${Math.min(n, 99)}</b>` : ''}</button>`;
  }
  function refresh() {
    for (const el of document.querySelectorAll('[data-bell-slot]')) el.innerHTML = key ? bellView() : '';
    if (dialog.open) draw();
    document.querySelectorAll('[data-pending-count]').forEach((n) => {
      const count = messages.filter((m) => m.kind !== 'alert' && m.status === 'pending').length;
      n.textContent = count + '건';
    });
  }
  function feed(rows, board = false) {
    const prev = new Set(list().map((row) => row.key)),
      ready = board ? initial : messagesReady;
    if (board) {
      posts = rows.posts;
      books = rows.books;
      if (!initial && !hasReadState) {
        for (const m of list().filter((m) => m.kind === 'book')) seen.add(m.key);
        remember();
      }
      initial = true;
    } else {
      messages = rows;
      messagesReady = true;
    }
    if (ready) {
      const next = unread().find((m) => !prev.has(m.key));
      if (next)
        toast(
          next.kind === 'alert'
            ? '새 수업 알림이 도착했습니다.'
            : parent()
              ? '강사가 요청을 처리했습니다.'
              : next.kind === 'book' || next.kind === 'post'
                ? '공지사항에 새 글이 등록되었습니다.'
                : '학부모 요청이 도착했습니다.',
        );
    }
    refresh();
  }
  let messagesReady = false,
    hasReadState = false;
  function sync() {
    const s = get(),
      ctx = store.notificationContext();
    const scope = demo()
      ? 'demo'
      : ctx
        ? s.mode + '-' + s.user.uid + (s.mode === 'parent' ? '-' + s.profile.studentId : '')
        : '';
    if (scope === key) {
      if (scope && ['cloud','staff'].includes(get().mode)) refresh();
      return;
    }
    const token = ++accountSeq;
    stop.forEach((off) => off());
    stop = [];
    key = scope;
    dialog.close();
    details.close();
    details.replaceChildren();
    dialog.replaceChildren();
    messages = [];
    contacts = [];
    parking = [];
    practice = withExamples() ? demoData() : null;
    examples = practice ? sampleInbox().map(row=>({...row, example:true})) : [];
    books = [];
    posts = [];
    parentDemo = false;
    seen = new Set();
    initial = false;
    messagesReady = false;
    hasReadState = false;
    error = '';
    if (!scope) {
      refresh();
      return;
    }
    if (demo()) {
      messages = sampleInbox();
      refresh();
      return;
    }
    try {
      const value = localStorage.getItem('ms-read-v1:' + key);
      hasReadState = value !== null;
      seen = new Set(JSON.parse(value || '[]'));
    } catch {}
    const fail = () => {
      if (token === accountSeq) {
        error = '알림을 불러오지 못했습니다. 연결을 확인하고 새로고침해 주세요.';
        refresh();
      }
    };
    stop.push(
      store.watchMessages((rows) => {
        if (token === accountSeq) feed(rows);
      }, fail),
    );
    if (s.mode === 'parent' || s.mode === 'staff') {
      let received = false;
      stop.push(store.watchParking(rows => {
        if (token !== accountSeq) return;
        const known = new Set(parking.map(p=>p.id+'~'+p.status));
        parking = rows;
        if (received && rows.some(p => !known.has(p.id+'~'+p.status) && (parent() ? p.status === 'done' : p.status === 'pending')))
          toast(parent() ? '주차 요청이 처리되었습니다.' : '학부모 주차 요청이 도착했습니다.');
        received = true;
        refresh();
      },fail));
    }
    if (s.mode === 'cloud' || s.mode === 'staff') {
      let ready = false;
      stop.push(store.watchContacts((rows) => {
        if (token !== accountSeq) return;
        const known = new Set(contacts.map((c) => c.id));
        contacts = rows;
        if (ready && rows.some((c) => !c.outgoing && !known.has(c.id) && !seen.has('contact_' + c.id)))
          toast(s.mode === 'staff' ? '강사에게서 새 연락이 왔습니다.' : '실무자에게서 새 연락이 왔습니다.');
        ready = true;
        refresh();
      }, fail));
    }
    if (!parent())
      stop.push(
        store.watchBoard((rows) => {
          if (token === accountSeq) {
            feed(rows, true);
            boardUpdate(rows);
          }
        }, fail),
      );
    refresh();
    if (location.hash === '#inbox')
      queueMicrotask(() => {
        if (key === scope) open();
      });
  }
  function weekButton(s, cid, date) {
    if (!cid || (!demo() && get().mode !== 'cloud')) return '';
    const w = classWeek(get().data, cid, date, s.id);
    return `<span class="mail-week"><span>${w}주차</span>${button('알림 보내기', 'alert', `data-sid="${esc(s.id)}" data-week="${w}" data-cid="${esc(cid)}" data-date="${esc(date)}"`, 'ghost mail-send')}</span>`;
  }
  function strip() {
    const n = messages.filter((m) => m.kind !== 'alert' && m.status === 'pending').length;
    return `<div class="sample-note preview-mail"><span>강사 미리보기</span>${button('학부모 요청 <b data-pending-count>' + n + '건</b>', 'open')}${button('학부모 화면', 'switch')}<a href="/?preview=1#courses">초기화</a></div>`;
  }
  function familyProps() {
    return {
      bell: `${car}<span data-bell-slot>${bellView()}</span>`,
      preview: demo(),
      tools: `<div class="mail-family-tools">${button('강사에게 요청 보내기', 'request', '', 'primary')}${button('도서 대출 신청', 'borrow')}${button('반납 신청', 'return')}${button('신청 내역', 'out', '', 'ghost')}</div>`,
    };
  }
  function contactCard(m, byId, answered) {
    const staff = get().mode === 'staff';
    const teacher = staff ? contactTeacher(m.teacherEmail) : null;
    const who = staff ? `<div class="mail-from">${m.outgoing ? '받는 강사' : '보낸 강사'} · ${esc(teacher?.name || m.teacherEmail)}</div>` : '';
    const source = byId.get(m.replyTo);
    const quote = source && source.teacherEmail === m.teacherEmail && source.outgoing !== m.outgoing
      ? `<blockquote class="mail-original"><b>원문 · ${fmt(source.createdAt)}</b><p>${esc(source.body)}</p></blockquote>` : '';
    const fresh = m.inbound && !seen.has(m.key);
    const attrs = `data-key="${esc(m.key)}"`;
    const canReply = m.inbound && (staff ? teacher && teacher.status !== '퇴직' : get().mode === 'cloud');
    return `<article class="mail-card mail-contact ${fresh ? 'is-new' : ''}">
      <div class="mail-line"><strong>${staff ? '강사 연락' : '실무자 연락'}</strong>${m.replyTo ? '<span>답장</span>' : ''}<time>${fmt(m.date)}</time></div>
      ${who}${quote}<p>${esc(m.body)}</p>
      <div class="mail-actions">${m.inbound && answered.has(m.id) ? '<small>답장함</small>' : ''}${fresh ? button('읽음', 'read', attrs, 'ghost') : ''}${canReply ? button('답장', 'contact-reply', attrs, 'primary') : ''}</div>
    </article>`;
  }
  function card(m) {
    if (m.kind === 'parking') {
      const pending = m.status === 'pending', staff = get().mode === 'staff';
      const fresh = m.inbound && !seen.has(m.key);
      const attrs = `data-key="${esc(m.key)}"`;
      return `<article class="mail-card mail-parking ${fresh?'is-new':''}">
        <div class="mail-line"><strong>주차 요청</strong><span>${pending?'접수':'처리 완료'}</span><time>${fmt(m.date)}</time></div>
        <div class="mail-from">${esc(m.studentName)} 학생</div><b class="mail-title">${esc(m.body)}</b>
        <div class="mail-actions">${fresh?button('읽음','read',attrs,'ghost'):''}
          ${staff && pending?button('처리 완료','parking-done',attrs,'primary'):''}</div>
      </article>`;
    }
    const s = student(m.studentId),
      from = parent()
        ? ''
        : s
          ? esc(s.name) + ' · ' + (s.parentName ? esc(s.parentName) + ' 보호자' : '보호자')
          : '';
    const notice = ['post', 'book'].includes(m.kind),
      alert = m.kind === 'alert',
      todo = !notice && !alert && m.status === 'pending';
    const category = m.kind === 'request' && parent() ? '문의' : typeNames[m.kind];
    const status = notice || alert ? '' : todo ? '대기 중' : m.status === 'done' ? '처리 완료' : '보류';
    const attrs = `data-key="${esc(m.key)}"`;
    const badge = alert ? `${m.week ? m.week + '주차 · ' : ''}${esc(m.lessonDate || '')}` : status;
    const action = notice
      ? button('게시판 보기', 'post', attrs)
      : !parent() && todo
        ? button(
            m.kind === 'request' ? '답변하기' : m.kind === 'borrow' ? '대출 처리' : '반납 처리',
            'resolve',
            attrs,
            'primary',
          )
        : '';
    const link =
      !parent() && s
        ? `<a data-inbox="student" href="#students/${esc(s.id)}/${m.kind === 'request' || alert ? 'learning' : 'loans'}">학생 기록</a>`
        : '';
    const fresh = m.inbound && !seen.has(m.key);
    return `<article class="mail-card ${fresh ? 'is-new' : ''}"><div class="mail-line"><strong>${m.example ? '예시 · ' : ''}${category}</strong>${badge ? `<span>${badge}</span>` : ''}<time>${fmt(m.date)}</time></div>
    ${from ? `<div class="mail-from">${from}</div>` : ''}${m.book ? `<b class="mail-title">${esc(m.book)}</b>` : ''}${m.body ? `<p>${esc(messageText(m))}</p>` : ''}
    ${m.reply ? `<p class="mail-reply"><b>강사 답변</b> ${esc(m.reply)}</p>` : ''}
    <div class="mail-actions">${link}${fresh ? button('읽음', 'read', attrs, 'ghost') : ''}${action}</div></article>`;
  }
  function draw() {
    const byId = new Map(contacts.map(c => [c.id, c]));
    const answered = new Set(contacts.filter(c => c.outgoing && c.replyTo).map(c => c.replyTo));
    const renderCard = m => m.kind === 'contact' ? contactCard(m, byId, answered) : card(m);
    const items = list().filter((m) =>
      filter === 'in' ? m.inbound : parent() ? m.kind !== 'alert' : !m.inbound,
    );
    const pos = dialog.querySelector('.mail-feed')?.scrollTop || 0;
    dialog.innerHTML =
      header('알림') +
      `<div class="mail-nav">${button('받은 알림' + (unread().length ? ' ' + unread().length : ''), 'open', 'aria-pressed="' + (filter === 'in') + '"', 'ghost')}${button(parent() ? '신청 내역' : '보낸 알림', 'out', 'aria-pressed="' + (filter === 'out') + '"', 'ghost')}${filter === 'in' && unread().length ? button('모두 읽음', 'all', '', 'ghost') : ''}</div>
  <div class="mail-feed">${error ? `<p class="callout error">${esc(error)}</p>` : ''}${items.map(renderCard).join('') || '<div class="empty-state">아직 내역이 없습니다.</div>'}</div>
  ${demo() ? `<div class="mail-bottom">${button(parent() ? '강사 화면 보기' : '학부모 화면 보기', 'switch')}</div>` : `<div class="mail-bottom"><span>이 기기에서 알림 받기</span>${button(pushState(store.notificationContext()), 'push')}</div>`}`;
    dialog.querySelector('.mail-feed').scrollTop = pos;
  }
  function open(tab = 'in') {
    if (!key) return;
    filter = tab;
    draw();
    dialog.querySelector('.mail-feed').scrollTop = 0;
    if (!dialog.open) dialog.showModal();
  }
  function form(title, html, submit, action) {
    const token = accountSeq;
    details.innerHTML =
      header(title, true) +
      `<form class="mail-form">${html}<div class="mail-error" aria-live="polite"></div><div class="mail-actions">${button('취소', 'back')}<button type="submit" class="btn primary">${submit}</button></div></form>`;
    const f = details.querySelector('form');
    f.onsubmit = async (event) => {
      event.preventDefault();
      if (f.dataset.busy) return;
      const submit = f.querySelector('[type=submit]');
      if (submit.disabled || token !== accountSeq) return;
      submit.disabled = true;
      f.dataset.busy = '1';
      try {
        const params = new FormData(f);
        const result = await action({ ...Object.fromEntries(params), fileIds: params.getAll('fileIds') });
        if (token !== accountSeq) return;
        details.close();
        refresh();
        toast(result);
      } catch (e) {
        if (token === accountSeq)
          f.querySelector('.mail-error').textContent = e.message || '저장하지 못했습니다.';
      } finally {
        delete f.dataset.busy;
        submit.disabled = false;
      }
    };
    details.showModal();
    return f;
  }
  details.addEventListener('cancel', (e) => {
    if (details.querySelector('form')?.dataset.busy) e.preventDefault();
  });
  details.addEventListener('close', () => {
    if (!details.open) details.replaceChildren();
  });
  dialog.addEventListener('close', () => {
    if (location.hash === '#inbox')
      history.replaceState(null, '', location.pathname + location.search + '#schedule');
  });

  async function notify(m, kind, ctx) {
    if (!ctx) return true;
    const familyKey = ctx.familyKey || student(m.studentId)?.parentKey;
    try {
      await queuePush(ctx, kind, m.id, ctx.ownerId, familyKey);
      return true;
    } catch {
      return false;
    }
  }
  async function send(input) {
    if (input.studentId === 'sample-student' && starter()) {
      const sample = buildMessage(input, {id:crypto.randomUUID(), studentId:input.studentId, ownerId:'demo'});
      examples = [{...sample,example:true}, ...examples];
      return '연습을 마쳤습니다. 실제 알림은 보내지 않았습니다.';
    }
    const ctx = store.notificationContext();
    if (input.kind === 'borrow' || input.kind === 'return') {
      const same = messages.some(
        (m) =>
          m.status === 'pending' &&
          m.kind === input.kind &&
          (input.kind === 'borrow'
            ? normalizeTitle(m.book) === normalizeTitle(input.book)
            : m.loanId === input.loanId),
      );
      if (same) throw Error('이미 신청한 도서입니다. 신청 내역을 확인해 주세요.');
    }
    const msg = demo()
      ? buildMessage(input, {
          id: crypto.randomUUID(),
          studentId: input.studentId || 'sample-student',
          ownerId: 'demo',
        })
      : await store.sendMessage(input);
    if (demo()) {
      if (parent()) checkBookRequest(profile().loans, msg);
      messages = [msg, ...messages];
      refresh();
    }
    const pushed = await notify(msg, input.kind === 'alert' ? 'alert' : 'request', ctx);
    const text = input.kind === 'alert' ? '학부모에게 알림을 보냈습니다.' : '강사에게 신청을 보냈습니다.';
    return demo()
      ? '미리보기에서만 반영했습니다.'
      : pushed
        ? text
        : '사이트에 전달했습니다. 기기 알림은 예약하지 못했습니다.';
  }
  function loadBorrowTitles(f, allowed) {
    const token = accountSeq;
    const select = f.querySelector('[name="book"]');
    const submit = f.querySelector('[type=submit]');
    const status = f.querySelector('[data-borrow-status]');
    const retry = f.querySelector('[data-borrow-retry]');
    const current = () => token === accountSeq && details.open && details.querySelector('form') === f && parent();
    async function load() {
      retry.hidden = true;
      select.disabled = submit.disabled = true;
      status.textContent = '도서관 목록을 불러오는 중입니다.';
      try {
        const titles = await store.borrowTitles();
        if (!current()) return;
        const choices = borrowChoices(titles, profile().loans, messages);
        if (!choices.length) {
          status.textContent = titles.length
            ? '대출 중이거나 이미 신청한 도서를 제외하면 신청 가능한 책이 없습니다.'
            : '현재 도서관에 대출 가능한 도서가 없습니다.';
          retry.hidden = false;
          return;
        }
        for (const title of choices) allowed.add(title);
        select.innerHTML = '<option value="">도서를 선택하세요</option>' +
          choices.map((title) => `<option value="${esc(title)}">${esc(title)}</option>`).join('');
        select.disabled = submit.disabled = false;
        status.textContent = '';
      } catch {
        if (!current()) return;
        status.textContent = '도서 목록을 불러오지 못했습니다. 연결을 확인해 주세요.';
        retry.hidden = false;
      }
    }
    retry.onclick = load;
    load();
  }
  function compose(kind, el) {
    const alert = kind === 'alert',
      s = student(el.dataset.sid);
    if (alert) {
      if (!s) return;
      if (!s.parentKey && !demo() && !(starter() && s.id === 'sample-student')) {
        dialog.close();
        openStudent(s.id);
        toast('학부모 연결 코드를 먼저 발급해 주세요.');
        return;
      }
      if (demo() && s.id !== 'sample-student') throw Error('김윤환 학생에게 연습용 알림을 보내 보세요.');
    }
    const openLoans = parent() ? profile().loans.filter((l) => !l.returnedAt && l.id) : [];
    if (kind === 'return' && !openLoans.length) {
      toast('반납할 도서가 없습니다.');
      return;
    }
    const course = get().data.courses.find((c) => c.id === el.dataset.cid);
    const sampleAlert = alert && starter() && s.id === 'sample-student';
    const files = alert && !sampleAlert ? get().data.attachments.filter((a) => a.studentId === s.id) : [];
    function fileChoices(day) {
      if (!files.length) return '';
      const current = [], others = [];
      for (const file of files) (forLesson(file, day) ? current : others).push(file);
      const choice = (a, checked, prefix = '') =>
        `<label><input type="checkbox" name="fileIds" value="${esc(a.id)}" ${checked ? 'checked' : ''}>${esc(prefix + a.name)}</label>`;
      return `<fieldset class="alert-files"><legend>실무자와 공유할 첨삭 · 최대 4개</legend>
        ${current.map((a, i) => choice(a, i < 4)).join('') || '<p class="alert-hint">이 수업일에 등록한 첨삭이 없습니다.</p>'}
        ${others.length ? `<details><summary>다른 수업일 첨삭 (${others.length})</summary>${others.map((a) => choice(a, false, attachmentDate(a) + ' · ')).join('')}</details>` : ''}
        </fieldset>`;
    }
    const who = alert
      ? `<p class="mail-context">${esc(s.name)} · ${esc(course?.title)} · ${s.parentName ? esc(s.parentName) + ' 보호자님' : '학부모님'}</p><div class="mail-pair"><label>수업 주차<input type="number" name="week" min="1" max="999" value="${Number(el.dataset.week)}" required></label><label>수업일<input name="lessonDate" type="date" value="${esc(el.dataset.date)}" required></label></div>`
      : '';
    const allowed = new Set();
    const book =
      kind === 'borrow'
        ? '<label>대출 도서<select name="book" required disabled><option value="">도서를 선택하세요</option></select></label><div class="mail-borrow"><span role="status" data-borrow-status></span><button class="btn small secondary" type="button" data-borrow-retry hidden>다시 불러오기</button></div>'
        : kind === 'return'
          ? `<label>반납 도서<select name="loanId" required>${openLoans.map((l) => `<option value="${esc(l.id)}" ${l.id === el.dataset.id ? 'selected' : ''}>${esc(l.title)} · ${esc(l.borrowedAt)}</option>`).join('')}</select></label>`
          : '';
    const text = alert ? '이번 수업의 학습 기록을 확인해 주세요.' : '';
    const title = alert ? '알림 보내기' : kind === 'request' ? '강사에게 요청 보내기' : typeNames[kind];
    const f = form(
      title,
      who +
        (sampleAlert ? '<p class="alert-hint">예시 학생입니다. 학부모와 실무자에게 실제로 전달되지 않습니다.</p>' : alert ? `<p class="alert-hint">실무자에게 알림 원문과 이 수업의 출결·과제·시험, 공개한 평가와 전달 완료한 피드백이 공유됩니다.</p><div data-alert-files>${fileChoices(el.dataset.date)}</div>` : '') +
        book +
        (book
          ? `<label>방문 예정일<input type="date" name="body" min="${koreaDate()}" required></label>`
          : `<label>${alert ? '알림 내용' : '요청 내용'}<textarea name="body" rows="4" maxlength="1200" required placeholder="${alert ? '학부모에게 전할 내용' : '강사에게 남길 내용을 입력하세요.'}">${text}</textarea></label>`),
      demo() || sampleAlert ? '연습 전송' : alert ? '알림 보내기' : book ? '신청하기' : '요청 보내기',
      async (f) => {
        if (kind === 'borrow' && !allowed.has(f.book)) throw Error('도서관 목록에서 도서를 선택해 주세요.');
        if (kind === 'return') f.book = openLoans.find((l) => l.id === f.loanId)?.title;
        if (alert) {
          f.week = Number(f.week);
          f.studentId = s.id;
          f.courseId = el.dataset.cid;
        }
        return send({ ...f, kind });
      },
    );
    if (kind === 'borrow') loadBorrowTitles(f, allowed);
    if (alert) {
      const day = details.querySelector('[name="lessonDate"]');
      day.addEventListener('change', () => {
        details.querySelector('[name="week"]').value = classWeek(get().data, el.dataset.cid, day.value, s.id);
        const choices = details.querySelector('[data-alert-files]');
        if (choices) choices.innerHTML = fileChoices(day.value);
      });
    }
  }
  async function composeParking() {
    const token = accountSeq;
    const key = !demo() && store.notificationContext()?.familyKey;
    const saved = key ? await readParkingPlate(key) : '';
    if (token !== accountSeq || details.open || !parent()) return;
    const remember = key ? `<div class="parking-preference">
      <label><input type="checkbox" name="rememberPlate" checked>이 기기에 차량번호 저장</label>
      ${saved ? '<button type="button" class="btn small ghost" data-forget-plate>저장 번호 삭제</button>' : ''}
    </div>` : '';
    const f = form('주차 요청', `<div class="mail-context">${esc(profile().studentName)} 학생</div>
      <label>차량번호<input type="text" name="plate" value="${esc(saved)}" autocomplete="off" maxlength="16" required placeholder="예) 123가4567"></label>
      ${remember}
      <p class="parking-note">처리 후 실무자 화면에서 번호가 삭제됩니다.</p>`,
      '주차 요청 보내기', async ({plate, rememberPlate}) => {
        const item = parkingRequest(profile(), plate, crypto.randomUUID());
        if (parking.some(row => row.status === 'pending' && row.plate === item.plate))
          throw Error('이미 접수된 차량번호입니다.');
        if (demo()) {
          parking.unshift({...item, createdAt:new Date().toISOString()});
          return '예시 주차 요청을 저장했습니다. 실제로 전송되지 않습니다.';
        }
        await store.requestParking(item.plate);
        if (key && token === accountSeq && (rememberPlate || saved)) {
          try {
            await saveParkingPlate(key, rememberPlate ? item.plate : '');
          } catch {
            return '주차 요청을 보냈지만 이 기기의 저장 번호를 변경하지 못했습니다.';
          }
        }
        return '실무자에게 주차 요청을 보냈습니다.';
      });
    const forget = f.querySelector('[data-forget-plate]');
    if (forget) forget.onclick = async () => {
      if (f.dataset.busy || token !== accountSeq) return;
      const submit = f.querySelector('[type=submit]');
      forget.disabled = submit.disabled = true;
      try {
        await saveParkingPlate(key, '');
        if (token !== accountSeq || !f.isConnected) return;
        if (f.elements.plate.value === saved) f.elements.plate.value = '';
        f.elements.rememberPlate.checked = false;
        forget.remove();
        f.querySelector('.mail-error').textContent = '';
        f.elements.plate.focus();
        toast('이 기기에서 저장한 차량번호를 삭제했습니다.');
      } catch {
        f.querySelector('.mail-error').textContent = '저장 번호를 삭제하지 못했습니다. 다시 시도해 주세요.';
      } finally {
        forget.disabled = submit.disabled = false;
      }
    };
  }
  function composeContact(original) {
    const staff = get().mode === 'staff';
    if (!staff && get().mode !== 'cloud') return;
    if (original && (original.kind !== 'contact' || !original.inbound)) return;
    const teacher = staff && original && contactTeacher(original.teacherEmail);
    if (staff && (!teacher || teacher.status === '퇴직')) throw Error('받는 강사의 등록 정보를 확인해 주세요.');
    const name = staff ? teacher.name + ' 강사' : '실무자';
    const token = accountSeq;
    form(
      original ? '답장하기' : '실무자에게 연락',
      `<div class="mail-context">받는 사람 · ${esc(name)}${original ? `<p class="mail-quoted">${esc(original.body)}</p>` : ''}</div>
       <label>${original ? '답장 내용' : '연락 내용'}<textarea name="body" rows="5" maxlength="1200" required autofocus placeholder="${original ? '답장을' : '실무자에게 전달할 내용을'} 입력해 주세요."></textarea></label>`,
      original ? '답장 보내기' : '보내기',
      async ({body}) => {
        if (!body.trim()) throw Error('내용을 입력해 주세요.');
        if (staff) await store.sendTeacherContact(teacher.id, body.trim(), original.teacherEmail, original.id);
        else await store.sendStaffContact(body.trim(), original?.id || '');
        if (token === accountSeq && original) mark([original]);
        return `${name}에게 ${original ? '답장을' : '연락을'} 보냈습니다.`;
      },
    );
  }
  function resolve(m) {
    const label = m.kind === 'request' ? '답변 및 처리' : m.kind === 'borrow' ? '대출 처리' : '반납 처리';
    form(
      label,
      `<div class="mail-context">${esc(student(m.studentId)?.name || '학생')} · ${typeNames[m.kind]}<p>${esc([m.book, messageText(m)].filter(Boolean).join('\n'))}</p></div><label>처리 결과<select name="status"><option value="done">${m.kind === 'request' ? '처리 완료' : m.kind === 'borrow' ? '대출 승인 · 대출 기록 추가' : '반납 확인 · 반납 기록 저장'}</option><option value="declined">보류</option></select></label><label>학부모에게 남길 답변<textarea rows="3" name="reply" maxlength="600" ${m.kind === 'request' ? 'required' : ''}></textarea></label>`,
      demo() || m.example ? '연습 처리' : '처리 결과 보내기',
      async (f) => {
        if (m.example) {
          const result = resolveInbox(practice, m, f);
          practice = result.data;
          examples = examples.map(row=>row.id === m.id ? {...result.message,example:true} : row);
          mark([m]);
          return '연습을 마쳤습니다. 실제 도서 현황과 학부모 알림에는 반영되지 않습니다.';
        }
        const ctx = store.notificationContext();
        if (demo()) {
          const result = resolveInbox(get().data, m, f);
          await store.save(result.data);
          messages = messages.map((x) => (x.id === m.id ? result.message : x));
        } else await store.resolveMessage(m.id, f);
        mark([m]);
        const pushed = await notify(m, 'result', ctx);
        return demo()
          ? '미리보기에서 처리했습니다.'
          : pushed
            ? '처리 결과를 전달했습니다.'
            : '처리했습니다. 기기 알림은 예약하지 못했습니다.';
      },
    );
  }
  document.addEventListener('click', async (event) => {
    const el = event.target.closest('[data-inbox]');
    if (!el || !key) return;
    const name = el.dataset.inbox,
      m = list().find((m) => m.key === el.dataset.key);
    try {
      if (name === 'switch' && demo()) {
        dialog.close();
        parentDemo = !parentDemo;
        render();
        refresh();
      } else if (name === 'open' || name === 'out') open(name === 'open' ? 'in' : 'out');
      else if (name === 'all') mark(unread());
      else if (name === 'read' && m) mark([m]);
      else if (name === 'close' || name === 'student') dialog.close();
      else if (name === 'back' && !details.querySelector('form')?.dataset.busy) details.close();
      else if (name === 'staff-contact' && get().mode === 'cloud') composeContact();
      else if (name === 'contact-reply' && m?.kind === 'contact' && m.inbound) composeContact(m);
      else if (name === 'parking' && parent()) await composeParking();
      else if (name === 'parking-done' && m?.kind === 'parking' && get().mode === 'staff' && m.status === 'pending') {
        const token = accountSeq;
        el.disabled = true;
        try {
          await store.finishParking(m.id);
          if (token === accountSeq) { mark([m]); toast('학부모 알림함에 주차 처리 완료를 알렸습니다.'); }
        } finally { el.disabled = false; }
      }
      else if (name === 'post' && m) {
        mark([m]);
        dialog.close();
        location.hash = m.kind === 'book' ? '#notices/library' : '#notices';
      } else if (name === 'resolve' && m && !parent()) resolve(m);
      else if (name === 'push' && !demo()) {
        el.disabled = true;
        let result;
        try {
          result = await togglePush(store.notificationContext());
        } finally {
          el.disabled = false;
          refresh();
        }
        toast(result);
      } else if (
        (parent() && ['request', 'borrow', 'return'].includes(name)) ||
        (!parent() && name === 'alert')
      )
        compose(name, el);
    } catch (e) {
      toast(e.message || '다시 시도해 주세요.', true);
    }
  });
  window.addEventListener('hashchange', () => {
    if (key && location.hash === '#inbox') open();
  });
  navigator.serviceWorker?.addEventListener('message', (event) => {
    if (event.data?.type === 'open-inbox' && key) open();
  });
  return {
    sync,
    refresh,
    weekButton,
    strip,
    profile,
    familyProps,
    bellView,
    isParent: parent,
    logout: () => disablePush(store.notificationContext()).catch(() => {}),
  };
}
