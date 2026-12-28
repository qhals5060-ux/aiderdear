import { makeStaff } from './staff.js';
import { makePlannerNotes } from './planner-notes.js';
import { makeVault } from './vault.js';
import { handleReportEvent } from './report.js';
import { makeMonthlyUI } from './monthly-ui.js';
import { openAssessment } from './report-editor.js';
import { validateAssessment } from './assessments.js';
import { makeCatalog } from './catalog.js';
import { makeLessonView } from './lesson-view.js';
import { catalogSnapshot, outstanding, replaceBooks } from './shared-data.js';
import { inboxUI } from './inbox-ui.js';
import { attachmentDate, attendanceLabels, endOfClass, feedbackTarget, validDate } from './academy-domain.js';
import { lessonGroups } from './lesson-groups.js';
import { familyViews } from './family.js';
import { normalizeMobile, newFamilyCode, familyKey } from './family-data.js';
import { makeRecords } from './records.js';
import { store, previewOnly } from './academy-store.js';

const $ = (s, root = document) => root.querySelector(s);
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const uid = () => crypto.randomUUID();
const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
const dateKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parseDate = (d) => new Date(`${d}T12:00:00`);
const prettyDate = (d) =>
  d
    ? `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일 (${dayNames[parseDate(d).getDay()]})`
    : '날짜 미정';
const icon = (name) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${
    {
      close: '<path d="m6 6 12 12M6 18 18 6"/>',
      prev: '<path d="m15 6-6 6 6 6"/>',
      next: '<path d="m9 6 6 6-6 6"/>',
      plus: '<path d="M12 5v14M5 12h14"/>',
      edit: '<path d="m4 16 12-12a2.8 2.8 0 0 1 4 4L8 20l-5 1 1-5Zm10-10 4 4M13 21h8"/>',
      case: '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12q9 4 18 0m-9 0v4"/>',
      shelf: '<path d="M3 4h4v16H3zM7 4h4v16H7zm6 1 4-1 4 15-4 1zM3 8h8m-8 9h8"/>',
      logic: '<circle cx="8.5" cy="10" r="6"/><circle cx="15.5" cy="14" r="6"/>',
      atom: '<ellipse cx="12" cy="12" rx="4" ry="11" transform="rotate(45 12 12)"/><ellipse cx="12" cy="12" rx="4" ry="11" transform="rotate(-45 12 12)"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
      pen: '<path d="M4 20 16 8M6 18c-1-6 3-12 8-14 3-1 5-1 7-1 0 3-1 5-2 7l-3 1 1 2c-2 3-6 5-11 5Z"/>',
      globe:
        '<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4" ry="9.5"/><path d="M3 9h18M3 15h18"/>',
      list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5"/>',
      calendar:
        '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18m-12 4h.01m5 0h.01"/>',
      book: '<path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1Zm0 0v15"/>',
      folder: '<path d="M3 7V5a1 1 0 0 1 1-1h6l2 3h8a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Zm0 3h18"/>',
      person: '<circle cx="12" cy="7.5" r="4"/><path d="M4.5 21v-1.5a7.5 5.5 0 0 1 15 0V21"/>',
      todo: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="m8 12 2.8 2.8L16.5 9"/>',
      memo: '<path d="M4 6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v9l-6 6H7a3 3 0 0 1-3-3zM14 21v-4a2 2 0 0 1 2-2h4M8 8h8M8 12h5"/>',
      users:
        '<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3m1-16a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 5"/>',
      notice: '<path d="m3 10 16-6v16L3 14v-4Zm4 6 2 6h4l-3-7M19 9l3-1m-3 8 3 1"/>',
      settings:
        '<circle cx="12" cy="12" r="3"/><path d="m9 3 6 0 1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1 1-3Z"/>',
      arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
      clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
      check: '<path d="m5 12 4 4L19 6"/>',
      file: '<path d="M14 3H5v18h14V8l-5-5Zm0 0v5h5M8 13h8m-8 4h5"/>',
    }[name] || ''
  }</svg>`;
document.querySelectorAll('[data-icon]').forEach((n) => (n.innerHTML = icon(n.dataset.icon)));

let snapshot = {
  data: { courses: [], students: [], records: [], loans: [], events: [], posts: [], attachments: [] },
  status: 'loading',
  mode: 'none',
  user: null,
};
let route = 'schedule',
  personalTab = 'todo',
  chosenCourse = '',
  chosenStudent = '',
  studentTab = 'learning',
  search = '',
  filterCourse = '',
  postKind = 'all';
let month = new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  selectedDate = dateKey(),
  recordDate = dateKey(),
  calendarMode = 'month',
  dialogSave;
const data = () => snapshot.data;
const course = (id) => data().courses.find((c) => c.id === id);
const student = (id) => data().students.find((s) => s.id === id);
const writable = () => snapshot.canWrite === true;
const toast = (message, isError = false) => {
  const tool = document.querySelector('dialog[open]:not(#editor):not(#installer)');
  if (tool) {
    const output = document.createElement('div');
    output.className = 'tool-toast';
    output.setAttribute('role', 'status');
    output.textContent = message;
    tool.append(output);
    setTimeout(() => output.remove(), 2600);
    return;
  }
  if (isError && $('#editor').open) {
    const el = $('#dialog-error');
    el.textContent = message;
    el.hidden = false;
    return;
  }
  const n = document.createElement('div');
  n.className = `toast ${isError ? 'error' : ''}`;
  n.textContent = message;
  $('#toasts').append(n);
  setTimeout(() => n.remove(), 2600);
};
const safe =
  (fn) =>
  async (...args) => {
    try {
      return await fn(...args);
    } catch (e) {
      toast(e.message || '작업을 완료하지 못했습니다. 다시 시도해 주세요.', true);
    }
  };
const persist = async (next) => {
  await store.save(next);
};
const change = async (key, item) => {
  const rows = data()[key],
    exists = rows.some((r) => r.id === item.id);
  await persist({
    ...data(),
    [key]: exists ? rows.map((r) => (r.id === item.id ? item : r)) : [...rows, item],
  });
};
const remove = async (key, id) => {
  await persist({ ...data(), [key]: data()[key].filter((r) => r.id !== id) });
};
const btn = (text, action, cls = 'secondary', attrs = '') =>
  `<button class="btn ${cls}" data-action="${action}" ${attrs}>${text}</button>`;
const empty = (title, body = '', action = '') =>
  `<div class="empty-state">${esc(title)}${body ? `<p>${esc(body)}</p>` : ''}${action}</div>`;
const courseTime = (c) =>
  c.days?.length && c.start
    ? `${c.days.map((d) => dayNames[d]).join('·')} ${c.start}–${endOfClass(c.start)}${endOfClass(c.start) <= c.start ? ' (+1일)' : ''}`
    : '시간 미정';
const courseOptions = (selected = '', all = '강좌 선택') =>
  `<option value="">${all}</option>${data()
    .courses.map(
      (c) => `<option value="${c.id}" ${selected === c.id ? 'selected' : ''}>${esc(c.title)}</option>`,
    )
    .join('')}`;
const studentsOptions = (selected = '') =>
  `<option value="">학생 선택 (선택 사항)</option>${data()
    .students.map(
      (s) => `<option value="${s.id}" ${selected === s.id ? 'selected' : ''}>${esc(s.name)}</option>`,
    )
    .join('')}`;
const header = (title, actions = '', meta = '') =>
  `<div class="page-header"><div class="title-group"><h1>${esc(title)}</h1>${meta}</div>${actions ? `<div class="header-actions">${actions}</div>` : ''}</div>`;
const needStorage = () => {
  if (writable()) return true;
  toast('Google 계정으로 로그인해 주세요.');
  return false;
};
const pages = {
  schedule: '일정',
  courses: '강좌',
  students: '학생 관리',
  notices: '공지사항',
  library: '도서관',
  personal: '내 공간',
  vault: '파일 보관함',
  work: '업무',
  settings: '설정',
};

let boardLive = false,
  sharedPosts = [],
  books = [],
  boardToken = 0,
  boardStatus = '',
  boardError = '';
const accountKey = (s) => s.user?.uid ? s.mode + ':' + s.user.uid : s.mode;
async function refreshBoard() {
  if (boardLive) return;
  if (route !== 'notices' || !schoolMode() || !snapshot.canWrite) return;
  const token = ++boardToken;
  boardStatus = 'loading';
  boardError = '';
  render();
  const library = postKind === 'library';
  try {
    const list = await store.getBoard(library ? 'academyLibrary' : 'academyNotices');
    if (token !== boardToken) return;
    if (library) books = list;
    else sharedPosts = list;
  } catch (e) {
    if (token === boardToken) boardError = e.message;
  } finally {
    if (token === boardToken) {
      boardStatus = '';
      render();
    }
  }
}
const standalone = () =>
  new URLSearchParams(location.search).get('app') === '1' ||
  window.matchMedia('(display-mode: standalone)').matches ||
  navigator.standalone === true ||
  document.referrer.startsWith('android-app://');
const installLink = () => (standalone() ? '' : btn('앱 설치', 'install-app', 'ghost install-link'));
let installOffer = null;
const installer = $('#installer');
function openInstaller() {
  if (standalone()) {
    toast('이미 앱으로 실행 중입니다.');
    return;
  }
  $('#direct-install').hidden = !installOffer;
  if (!installer.open) installer.showModal();
}
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installOffer = event;
  $('#direct-install').hidden = false;
});
$('#direct-install').addEventListener(
  'click',
  safe(async () => {
    const offer = installOffer;
    if (!offer) return;
    installOffer = null;
    $('#direct-install').hidden = true;
    await offer.prompt();
    const choice = await offer.userChoice;
    if (choice.outcome === 'accepted') installer.close();
  }),
);
window.addEventListener('appinstalled', () => {
  installOffer = null;
  installer.close();
  document.querySelectorAll('.install-link').forEach((el) => (el.hidden = true));
  toast('문해와 사유를 설치했습니다.');
});
$('#copy-widget').addEventListener('click', async (event) => {
  const button = event.currentTarget;
  try {
    const res = await fetch('/iphone-widget.txt');
    if (!res.ok) throw Error();
    const source = await res.text();
    if (!source.includes('Variables used by Scriptable')) throw Error();
    await navigator.clipboard.writeText(source);
    button.textContent = '복사 완료';
  } catch { button.textContent = '파일 다운로드를 이용해 주세요'; }
  setTimeout(()=>button.textContent='위젯 코드 복사',3000);
});
$('#go-home').addEventListener('click', () => installer.close());
installer.addEventListener('close', () => {
  if (location.hash === '#install') history.replaceState(null, '', '#schedule');
});

const mail = inboxUI({
  get: () => snapshot,
  store,
  esc,
  toast,
  render,
  boardUpdate: ({ posts, books: updated }) => {
    boardLive = true;
    boardToken++;
    boardStatus = '';
    boardError = '';
    sharedPosts = posts;
    books = updated;
    if (route === 'notices' && !document.querySelector('#main input:focus')) render();
  },
  openStudent: (id) => {
    if (route === 'students' && $('#student-pane')) {
      const row = [...document.querySelectorAll('[data-roster-id]')].find(el=>el.dataset.rosterId===id);
      showStudent(id,'learning',{ link:true,date:row?.dataset.latest,cid:row?.dataset.latestCid });
    } else {
      location.hash = '#students/' + encodeURIComponent(id) + '/learning';
      window.addEventListener('hashchange',()=>revealStudent(true),{once:true});
    }
  },
});
const schoolMode = () => ['cloud','staff'].includes(snapshot.mode);
const isStaff = () => snapshot.mode === 'staff';
let shelf = null, stopShelf, shelfKey = '', shelfError = '';
const schoolUI = { get:data, mode:()=>snapshot.mode, esc, icon, header, empty, openDialog,
  confirmDelete, toast, dateKey, prettyDate, render };
const office = makeStaff({ ...schoolUI, save:persist, sendTeacherContact:store.sendTeacherContact });
function personalHeader(tab, action) {
  const links = [['todo','할 일','#personal'], ['memo','메모','#personal/memo'], ['folder','파일 보관함','#vault']];
  return header('내 공간', action) +
    `<div class="personal-tabs" role="navigation" aria-label="내 공간 메뉴">${links.map(([key,label,href]) =>
      `<a href="${href}"${key === tab ? ' aria-current="page"' : ''}>${icon(key)}${label}</a>`
    ).join('')}</div>`;
}
const plannerNotes = makePlannerNotes({ ...schoolUI, data, btn, change, remove, personalHeader });
const vault = makeVault({ ...schoolUI, btn, store, personalHeader });
const reports = makeMonthlyUI({
  ...schoolUI, change,
  canEdit: id => writable() && !isStaff() && !mail.isParent() &&
    route === 'students' && studentTab === 'report' && chosenStudent === id,
  redraw: () => mail.isParent() ? selectFamilyTab('report') : changeStudentTab('report'),
});
for (const type of ['click','change']) document.addEventListener(type, safe((e) => {
  if (!e.target.closest('.lv-report')) return reports.handle(e);
}));
for (const type of ['click', 'keydown', 'change']) document.addEventListener(type, handleReportEvent);
const lessonView = makeLessonView({ ...schoolUI, watch:store.watchLessons, download:store.downloadLessonFile });
const catalog = makeCatalog({
  ...schoolUI, books:()=>shelf?.books || [],
  counts:()=>snapshot.mode === 'demo' ? outstanding(data().loans) : shelf?.counts || new Map(),
  saveBooks: async (next, previous) => {
    const key = shelfKey;
    if (!key || !shelf) throw Error('도서 목록을 다시 열어 주세요.');
    if (snapshot.mode === 'demo') shelf = replaceBooks({ ...shelf, counts:outstanding(data().loans) },previous,next);
    else {
      const changed = await store.saveBooks(next,previous);
      if (key !== shelfKey) return;
      if (changed.revision >= (shelf?.revision || 0)) shelf = changed;
    }
    render();
  },
  saveLoans: loans => persist({ ...data(), loans }),
});
function syncCatalog() {
  const key = snapshot.mode === 'demo' ? 'demo' : schoolMode() && (snapshot.canWrite || snapshot.status==='saving')
    ? snapshot.mode + '-' + snapshot.user?.uid : '';
  if (key === shelfKey) return;
  stopShelf?.();
  shelf = null;
  shelfKey = key;
  shelfError = '';
  office.reset();
  catalog.reset();
  lessonView.reset();
  if (!key) return;
  if (key === 'demo') { shelf = catalogSnapshot(null); return; }
  stopShelf = store.watchCatalog((current) => {
    if (key !== shelfKey || (shelf && current.revision < shelf.revision)) return;
    shelf = current;
    if (route === 'library') render();
  }, (e) => {
    if (key !== shelfKey) return;
    shelfError = e.message;
    if (route === 'library') render();
  });
}
function staffSettings() {
  return header('설정') + `<section class="panel"><div class="panel-header"><h2>실무자 계정</h2></div>
  <div class="panel-body"><dl class="info-list settings-summary">
  <dt>실무자 공용</dt><dd>일정 · 학생 · 업무</dd><dt>강사와 공유</dt><dd>공지사항 · 도서관</dd></dl>
  <div class="settings-actions">${btn('로그아웃','logout','secondary')}${installLink()}</div></div></section>`;
}
const family = familyViews({ esc, icon, btn, empty, prettyDate, reportPanel:reports.view });
let loginRole = location.hash === '#staff' ? 'staff' : location.hash === '#parent' ? 'parent' : location.hash === '#teacher' ? 'teacher' : '';
let familyTab = 'records',
  loginError = '';
let useParentCode = false;
function selectFamilyTab(id) {
  if (!mail.isParent() || !['records','loans','feedback','attachments','report','attendance'].includes(id)) return;
  steadyPanel();
  familyTab = id;
  render();
}
function showParentFields(phone, useCode, error = '') {
  useParentCode = useCode;
  snapshot.error = '';
  loginError = error;
  render();
  const form = $('#parent-login');
  if (!form) return;
  form.elements.phone.value = phone || '';
  (form.elements.code || form.elements.phone).focus();
}
function startIssue(id) {
  const s = student(id);
  if (!s || snapshot.mode !== 'cloud') return;
  if (!/^01[016789]\d{7,8}$/.test(normalizeMobile(s.parentPhone)))
    throw Error('학생 편집에서 학부모 휴대폰 번호를 확인해 주세요.');
  openDialog(
    '학부모 연결',
    `<p class="span-2"><strong>${esc(s.name)}</strong> · ${esc(s.parentPhone)}</p><p class="span-2">학부모가 이 번호와 연결 코드로 로그인하면 이 학생의 출결, 과제, 시험, 전달 완료 피드백, 첨삭, 도서 기록을 볼 수 있습니다.</p>${s.parentKey ? '<p class="span-2">이전 연결은 즉시 해제됩니다.</p>' : ''}`,
    async () => {
      const code = newFamilyCode();
      const parentKey = await familyKey(s.parentPhone, code);
      if (student(id)?.parentPhone !== s.parentPhone) throw Error('연락처가 바뀌었습니다. 다시 확인해 주세요.');
      await change('students', { ...s, parentKey });
      if (snapshot.mode !== 'cloud' || !$('#editor').open || student(id)?.parentKey !== parentKey) return;
      const message = `[문해와 사유] 학부모 로그인\n${location.origin}/#parent\n처음에는 등록된 휴대폰 번호와 아래 연결 코드를 입력해 주세요. 기기를 등록하면 다음부터는 번호만 입력하시면 됩니다.\n${code}`;
      $('#dialog-title').textContent = '연결 코드 발급 완료';
      $('#dialog-body').innerHTML =
        `<div class="form-grid"><label class="field span-2">학부모 전달용 안내문<textarea id="parent-invite-message" readonly rows="5">${esc(message)}</textarea></label><p class="span-2 muted-text">코드는 이 창에서만 확인할 수 있습니다. 해당 학부모에게만 전달해 주세요.</p><button type="button" class="btn secondary span-2" data-action="copy-invite">안내문 복사</button></div>`;
      $('#dialog-submit').textContent = '닫기';
      $('#editor .dialog-footer [data-action=close-dialog]').hidden = true;
      dialogSave = async () => ({ quiet: true });
      return { stayOpen: true };
    },
    s.parentKey ? '재발급' : '발급',
  );
}
function revokeFamily(id) {
  const s = student(id);
  if (!s?.parentKey || snapshot.mode !== 'cloud') return;
  openDialog(
    '학부모 연결 해제',
    `<p class="span-2">${esc(s.name)} 학생의 기존 코드와 학부모 접속을 해제합니다. 수업 기록은 유지됩니다.</p>`,
    async () => {
      const next = { ...s };
      delete next.parentKey;
      await change('students', next);
    },
    '연결 해제',
  );
}
document.addEventListener(
  'submit',
  safe(async (e) => {
    if (!['parent-login', 'staff-login'].includes(e.target.id)) return;
    e.preventDefault();
    const f = new FormData(e.target);
    loginError = '';
    try {
      if (e.target.id === 'staff-login') await store.loginStaff(f.get('entry'));
      else await store.loginParent(f.get('phone'), f.get('code'), f.has('remember'));
    } catch (err) {
      if (f.has('phone') && snapshot.mode === 'none') {
        showParentFields(f.get('phone'), err.needsCode || useParentCode, err.message);
      } else {
        loginError = err.message;
        render();
      }
    }
  }),
);

// Some mobile keyboards disable Korean composition for native password inputs.
document.addEventListener('focusin', event => {
  const field = event.target;
  if (field.matches('.office-entry') && CSS.supports('-webkit-text-security','disc')) {
    field.type = 'text';
    field.autocomplete = 'off';
    field.spellcheck = false;
  }
});
// Keep the selected tab under the pointer if its next panel is shorter.
// The extra room disappears as the reader scrolls back up.
let panelFloor = 0;
function steadyPanel() {
  if (!window.scrollY || !$('#main')) return;
  const main = $('#main');
  panelFloor = Math.ceil(innerHeight - main.getBoundingClientRect().top);
  main.style.minHeight = panelFloor + 'px';
}
function resetFloor() {
  if (panelFloor) $('#main').style.removeProperty('min-height');
  panelFloor = 0;
}
window.addEventListener('scroll', () => {
  if (!panelFloor) return;
  const floor = Math.ceil(innerHeight - $('#main').getBoundingClientRect().top);
  if (!window.scrollY) resetFloor();
  else if (floor < panelFloor) {
    panelFloor = floor;
    $('#main').style.minHeight = panelFloor + 'px';
  }
}, {passive:true});
window.addEventListener('resize', resetFloor);
function routeFromHash() {
  const [page, id, tab, cid, day] = location.hash.slice(1).split('/');
  if (snapshot.mode === 'none' && ['parent', 'teacher', 'staff'].includes(page)) loginRole = page;
  if (page === 'install') openInstaller();
  else if (installer.open) installer.close();
  const previous = route,
    previousKind = postKind;
  route = Object.hasOwn(pages, page) ? page : 'schedule';
  personalTab = route === 'personal' && id === 'memo' ? 'memo' : 'todo';
  chosenCourse = route === 'courses' ? id || '' : route === 'students' ? cid || '' : '';
  chosenStudent = route === 'students' ? id || '' : '';
  studentTab = tab === 'attachments' ? 'feedback' : ['feedback', 'loans', 'report'].includes(tab) ? tab : 'learning';
  if (chosenStudent) setStudentDay(tab, day);
  if (previous !== route) resetFloor();
  else if (['courses','notices'].includes(route)) steadyPanel();
  if (previous !== 'students' || route !== 'students') search = '';
  postKind = route === 'notices' && ['library', 'payment', 'notice', 'question'].includes(id) ? id : 'all';
  render();
  if (route === 'notices' && (previous !== route || (previousKind === 'library') !== (postKind === 'library')))
    refreshBoard();
  if (previous !== route) {
    window.scrollTo(0, 0);
    if (chosenStudent) revealStudent();
  }
}
window.addEventListener('hashchange', routeFromHash);
function render() {
  if ((isStaff() && ['courses','personal','vault'].includes(route)) || (!isStaff() && snapshot.mode !== 'none' && route === 'work')) route = 'schedule';
  const staff = isStaff();
  $('.personal-link').hidden = !['cloud','demo'].includes(snapshot.mode) || staff || mail.isParent();
  $('nav [data-route="courses"]').hidden = staff;
  $('nav [data-route="work"]').hidden = !staff;

  document.title = `${pages[route]} · 문해와 사유`;
  document.querySelectorAll('[data-route]').forEach((n) => {
    const active = n.dataset.route === (route === 'vault' ? 'personal' : route);
    n.classList.toggle('active', active);
    active ? n.setAttribute('aria-current', 'page') : n.removeAttribute('aria-current');
  });
  const labels = { loading: '불러오는 중', saving: '저장 중', error: '저장 확인 필요' };
  const status = $('#storage-status');
  const ready = snapshot.mode !== 'none';
  status.hidden = !ready && !labels[snapshot.status];
  status.dataset.state = snapshot.status;
  status.textContent = labels[snapshot.status] || (staff ? '실무자 공용' : snapshot.mode === 'cloud' ? '계정에 저장됨' : '기기 저장');
  const demo = snapshot.mode === 'demo';
  if (demo) status.hidden = true;
  $('.gear').hidden = demo;
  $('#demo-exit').hidden = !demo;
  $('.masthead').hidden = !ready || mail.isParent();
  $('#main').classList.toggle('gate', !ready);
  if (!ready) {
    document.title = '로그인 · 문해와 사유';
    $('#main').innerHTML = family.login({
      role: loginRole,
      parentSaved: snapshot.parentSaved,
      useCode: useParentCode,
      loading: snapshot.status === 'loading',
      error: loginError || snapshot.error,
      previewOnly,
      installAction: installLink(),
    });
    return;
  }
  if (mail.isParent()) {
    document.title = '학부모 · 문해와 사유';
    $('#main').innerHTML = family.portal({
      profile: mail.profile(),
      ...mail.familyProps(),
      tab: familyTab,
      error: snapshot.error || boardError,
      installAction: installLink(),
    });
    return;
  }
  const views = {
    schedule: staff ? () => office.page('schedule') : renderSchedule,
    work: () => office.page('work'),
    library: () => shelfError ? header('도서관') + empty(shelfError) :
      shelf ? catalog.page() : header('도서관') + empty('도서 목록을 불러오는 중입니다.'),
    courses: renderCourses,
    personal: () => plannerNotes.view(personalTab),
    vault: () => vault.page(),
    students: staff ? () => office.page('students') : () =>
      records.students({
        split: true,
        chosenStudent,
        chosenCourse,
        filterCourse,
        search,
        studentTab,
        recordDate,
        invite: snapshot.mode === 'cloud' ? family.invite : null,
      }),
    notices: () =>
      demo && postKind === 'library'
        ? header('학원 교재', '<a class="btn secondary" href="#notices">공지사항</a>') +
          '<section class="panel empty-state">교재는 강사 또는 실무자로 로그인하면 내려받을 수 있습니다.</section>'
        : records.posts({
            postKind,
            search,
            books,
            sharedPosts,
            staff,
            accountId: staff ? 'staff-shared' : snapshot.user?.uid,
            loading: boardStatus === 'loading',
            error: boardError,
          }),
    settings: () =>
      demo
        ? header('미리보기') + '<a href="/" class="btn primary">로그인 화면</a>'
        : staff ? staffSettings() : records.settings({ snapshot, installAction: installLink() +
          (snapshot.user?.staffManager ? btn('실무자 입력어 변경','staff-code','secondary') : '') }),
  };
  const rosterTop = $('.student-roster .table-scroll')?.scrollTop || 0;
  const checklist = $('.pn-checklist');
  const checklistTop = checklist?.dataset.date === selectedDate ? checklist.querySelector('ul')?.scrollTop : 0;
  const daysTop = $('.lesson-days')?.scrollTop || 0;
  const openSections = [...document.querySelectorAll('#student-pane details[open]')].map(n=>n.className);
  $('#main').innerHTML =
    (snapshot.error ? `<div class="callout error" role="alert">${esc(snapshot.error)}</div>` : '') +
    (demo ? mail.strip() : '') +
    views[route]();
  if (route === 'vault' && ['cloud','demo'].includes(snapshot.mode) && snapshot.status === 'ready') vault.enter();
  const tasks = $('.pn-checklist ul');
  if (tasks && checklistTop) tasks.scrollTop = checklistTop;
  const rosterScroll = $('.student-roster .table-scroll');
  if (rosterScroll) {
    rosterScroll.scrollTop = rosterTop;
    positionLessonList(daysTop);
    document.querySelectorAll('#student-pane details').forEach(n=>{n.open=openSections.includes(n.className);});
  }
  if (snapshot.status === 'saving')
    document.querySelectorAll('#main input,#main select,#main [data-action],#main label.btn').forEach((n) => {
      n.disabled = true;
      n.setAttribute('aria-disabled', 'true');
    });
}
function scheduledFor(d) {
  const day = parseDate(d).getDay();
  return [
    ...data()
      .courses.filter((c) => c.days?.includes(day) && c.start && (!c.startDate || d >= c.startDate))
      .map((c) => ({
        id: `course:${c.id}`,
        title: c.title,
        date: d,
        start: c.start,
        end: endOfClass(c.start),
        courseId: c.id,
        recurring: true,
      })),
    ...data().events.filter((e) => e.date === d && !['todo','memo'].includes(e.kind)),
  ].sort((a, b) => (a.start || '99').localeCompare(b.start || '99'));
}
const subjects = ['logic', 'book', 'atom', 'pen', 'globe'];
function courseColor(id) {
  const index = data().courses.findIndex((c) => c.id === id);
  return ['#365f99', '#267f92', '#6165a5', '#417f6a', '#456b86'][index] || '#bf662f';
}
function moveMonth(step) {
  month = new Date(month.getFullYear(), month.getMonth() + step, 1);
  const today = new Date();
  selectedDate =
    today.getFullYear() === month.getFullYear() && today.getMonth() === month.getMonth()
      ? dateKey(today)
      : dateKey(month);
  render();
}
function selectDate(d) {
  selectedDate = d;
  const target = parseDate(d);
  month = new Date(target.getFullYear(), target.getMonth(), 1);
  render();
}
function renderSchedule() {
  const year = month.getFullYear(),
    m = month.getMonth(),
    first = month.getDay();
  const weeks = Math.ceil((first + new Date(year, m + 1, 0).getDate()) / 7);
  const dates = Array.from({ length: weeks * 7 }, (_, i) => dateKey(new Date(year, m, i + 1 - first)));
  const today = dateKey(),
    agenda = scheduledFor(selectedDate);
  const switcher = `<div class="segment">${btn(icon('calendar') + '월간', 'calendar-month', calendarMode === 'month' ? 'active' : '', `aria-pressed="${calendarMode === 'month'}"`)}${btn(icon('list') + '목록', 'calendar-list', calendarMode === 'list' ? 'active' : '', `aria-pressed="${calendarMode === 'list'}"`)}</div>`;
  const tools = `<div class="page-header planner-head"><div class="title-group"><h1>${year}년 ${m + 1}월</h1><div class="month-controls">
    ${btn(icon('prev'), 'month-prev', 'ghost', 'aria-label="이전 달"')}${btn(icon('next'), 'month-next', 'ghost', 'aria-label="다음 달"')}
    ${btn('오늘', 'today', 'secondary small')}</div></div><div class="header-actions">${switcher}${btn(icon('plus') + '일정 등록', 'event-new', 'primary')}</div></div>`;
  const calendar =
    calendarMode === 'month'
      ? `<section class="panel calendar-panel" aria-label="월간 일정">
   <div class="weekdays">${dayNames.map((n) => `<span>${n}</span>`).join('')}</div>
   <div class="days" style="--weeks:${weeks}">${dates
     .map((d) => {
       const items = scheduledFor(d),
         day = parseDate(d);
       return `<button class="day ${day.getMonth() !== m ? 'outside' : ''} ${today === d ? 'today' : ''}" data-action="date-select" data-id="${d}" aria-pressed="${d === selectedDate}" aria-label="${prettyDate(d)}, 일정 ${items.length}건">
     <span class="date-num">${day.getDate()}</span><span class="chips">${items
       .slice(0, 2)
       .map((e) => `<span class="chip" style="--ink:${courseColor(e.courseId)}">${esc(e.title)}</span>`)
       .join('')}${items.length > 2 ? `<small>+${items.length - 2}</small>` : ''}</span></button>`;
     })
     .join('')}</div></section>`
      : monthlyList(dates, m);
  return (
    tools +
    `<div class="planner">${calendar}<aside class="agenda">
   <section class="panel"><div class="panel-header"><h2>${prettyDate(selectedDate)}</h2>${btn(icon('plus'), 'event-new', 'ghost', `data-id="${selectedDate}" aria-label="선택일 일정 추가"`)}</div>
     ${agenda.length ? agenda.map(agendaRow).join('') : empty('등록된 일정이 없습니다.')}</section>
    ${plannerNotes.checklist(selectedDate)}
   <section class="panel"><div class="panel-header"><h2>강좌 시간표</h2><a href="#courses" class="text-link" aria-label="강좌 보기">${icon('arrow')}</a></div><div class="timetable">
   ${data()
     .courses.map(
       (c) =>
         `<a href="#courses/${c.id}" style="--ink:${courseColor(c.id)}"><strong>${esc(c.title)}</strong><span>${esc(courseTime(c))}</span></a>`,
     )
     .join('')}
   </div></section></aside></div>`
  );
}
function monthlyList(dates, m) {
  const groups = dates
    .filter((d) => parseDate(d).getMonth() === m)
    .map((d) => ({ d, items: scheduledFor(d) }))
    .filter((group) => group.items.length);
  return `<section class="panel month-list" aria-label="월간 목록">${groups.length ? groups.map(({ d, items }) => `<div class="list-day"><button data-action="date-select" data-id="${d}" aria-pressed="${selectedDate === d}">${prettyDate(d)}</button><div>${items.map(agendaRow).join('')}</div></div>`).join('') : empty('이번 달 일정이 없습니다.')}</section>`;
}
function agendaRow(e) {
  const content = `<span class="event-time">${e.start ? esc(e.start) + (e.end ? '–' + esc(e.end) : '') : '종일'}</span><span class="event-name">${esc(e.title)}${e.notes ? `<small>${esc(e.notes)}</small>` : ''}</span>${icon(e.recurring ? 'next' : 'edit')}`;
  const attrs = `class="agenda-item" style="--ink:${courseColor(e.courseId)}"`;
  return e.recurring
    ? `<a ${attrs} href="#courses/${e.courseId}" data-action="class-day" data-id="${e.date}">${content}</a>`
    : `<button ${attrs} data-action="event-edit" data-id="${e.id}">${content}</button>`;
}

function renderCourses() {
  const current = course(chosenCourse) || data().courses[0];
  if (!current)
    return (
      header('강좌', btn(icon('plus') + '강좌 등록', 'course-new', 'primary')) +
      '<section class="panel">' +
      empty('등록된 강좌가 없습니다.') +
      '</section>'
    );
  const enrolled = (c) => data().students.filter((s) => s.courseIds.includes(c.id));
  const classList = enrolled(current);
  const roster = classList.filter((s) => s.name.toLowerCase().includes(search.trim().toLowerCase()));
  const remaining = classList.some(
    (s) => (recordFor(s.id, current.id)?.attendance || 'unmarked') === 'unmarked',
  );
  const actions =
    (records.starterCourseButton?.(current.id) || '') +
    (data().courses.length < 20 ? btn(icon('plus') + '강좌', 'course-new', 'secondary') : '') +
    btn(icon('edit') + '시간표 편집', 'course-edit', 'secondary', `data-id="${current.id}"`) +
    btn(icon('plus') + '학생 등록', 'student-new', 'primary', `data-course="${current.id}"`);
  return (
    header('강좌', actions) +
    `<div class="courses" role="group" aria-label="강좌 선택">
   ${data()
     .courses.map(
       (c, i) => `<a class="course" href="#courses/${c.id}" ${current.id === c.id ? 'aria-current="true"' : ''}>
      <span class="subject">${icon(subjects[i % subjects.length])}</span>
      <span class="enrolled">${enrolled(c).length}명</span>
      <strong>${esc(c.title)}</strong><span class="course-time">${esc(courseTime(c))}</span>
    </a>`,
     )
     .join('')}</div>
   <section class="panel roster">
     <div class="panel-header"><h2>${esc(current.title)} <span class="count">${classList.length}명</span></h2>
       <div class="record-filters">
       <input type="search" id="search" class="search" value="${esc(search)}" placeholder="학생 검색" aria-label="학생 이름 검색"${classList.length ? '' : ' disabled'}>
       <label class="inline-field">수업일 <input id="record-date" type="date" aria-label="수업일" value="${recordDate}"></label>
       ${btn('남은 학생 출석 처리', 'attendance-all', 'secondary small', `data-id="${current.id}"${remaining ? '' : ' disabled'}`)}
       ${btn('피드백 자동 완성', 'compose-class', 'primary small', `data-id="${current.id}"${classList.length ? '' : ' disabled'}`)}</div>
     </div>
     ${current.description ? `<p class="course-description">${esc(current.description)}</p>` : ''}
     ${
       roster.length
         ? `<div class="table-scroll"><table class="data-table"><thead><tr><th>학생</th><th>출석</th><th>과제</th><th>시험</th><th>학습 기록</th></tr></thead><tbody>${roster
             .map((s) => {
               const r = recordFor(s.id, current.id) || {};
               const link = (tab) => `#students/${s.id}/${tab}/${current.id}/${recordDate}`;
               return `<tr><td><div class="mail-roster-user"><a class="student-cell" href="${link('learning')}"><span class="avatar">${esc(s.name[0])}</span><span><strong>${esc(s.name)}</strong>${s.grade ? `<small>${esc(s.grade)}</small>` : ''}</span></a>${mail.weekButton(s, current.id, recordDate)}</div></td>
        <td>${recordSelect(s.id, current.id, 'attendance', r.attendance || 'unmarked', attendanceLabels)}</td>
        <td>${recordSelect(s.id, current.id, 'homework', r.homework || 'unmarked', taskLabels)}</td>
        <td>${recordSelect(s.id, current.id, 'exam', r.exam || 'unmarked', taskLabels)}</td>
        <td><div class="quick-links"><a href="${link('feedback')}">피드백 · 첨삭</a><a href="${link('loans')}">도서</a></div></td></tr>`;
             })
             .join('')}</tbody></table></div>`
         : empty(search ? '검색 결과가 없습니다.' : '등록된 학생이 없습니다.')
     }
   </section>`
  );
}
function recordFor(studentId, courseId, date = recordDate) {
  return data().records.find((r) => r.studentId === studentId && r.courseId === courseId && r.date === date);
}
const taskLabels = { unmarked: '미확인', done: '완료', missing: '미완료' };
function recordSelect(sid, cid, field, value, options) {
  if (field === 'attendance') {
    return `<div role="group" class="attendance-pick" aria-label="${esc(student(sid)?.name)} 출석">${Object.entries(attendanceLabels).map(([status, label]) =>
      `<button type="button" data-action="mark-attendance" data-id="${esc(sid)}" data-course="${esc(cid)}" data-status="${status}" aria-pressed="${value === status}"${value === status ? ' title="다시 눌러 선택 취소"' : ''}>${label}</button>`
    ).join('')}</div>`;
  }
  return `<select class="record-select ${value}" data-record-student="${sid}" data-record-course="${cid}" data-record-field="${field}" aria-label="${esc(student(sid)?.name)} ${field === 'homework' ? '과제' : '시험'}">${Object.entries(
    options,
  )
    .map(([v, n]) => `<option value="${v}" ${value === v ? 'selected' : ''}>${n}</option>`)
    .join('')}</select>`;
}
const records = makeRecords({
  reportPanel: reports.view,
  split: true,
  weekButton: mail.weekButton,
  esc,
  icon,
  btn,
  empty,
  data,
  course,
  student,
  courseOptions,
  recordFor,
  recordSelect,
  prettyDate,
  dateKey,
  attendanceLabels,
  taskLabels,
  header,
});
// A roster shortcut opens the newest relevant day. An explicit day chosen
// in the register, history or class always wins over the shortcut default.
function setStudentDay(tab, date, fallback = dateKey()) {
  const s = student(chosenStudent);
  if (!s) return;
  if (!s.courseIds.includes(chosenCourse)) chosenCourse = s.courseIds[0] || '';
  const rows = data().records.filter((r) => r.studentId === s.id);
  if (!validDate(date) && (tab === 'feedback' || tab === 'attachments')) {
    const groups = lessonGroups(rows, data().attachments.filter((a) => a.studentId === s.id));
    const preferred = tab === 'attachments'
      ? groups.find((g) => g.files.length)
      : groups.find((g) => g.feedback.some((message) => !message.feedbackSent)) ||
        groups.find((g) => g.feedback.length);
    date = preferred?.date || groups[0]?.date;
  }
  recordDate = validDate(date) ? date : fallback;
  const lessons = rows.filter((r) => r.date === recordDate && s.courseIds.includes(r.courseId));
  if (lessons.length && !lessons.some((r) => r.courseId === chosenCourse)) chosenCourse = lessons[0].courseId;
}
function updateStudentHash() {
  const path = [chosenStudent, studentTab, chosenCourse, recordDate].map(encodeURIComponent).join('/');
  history.replaceState(null, '', chosenStudent ? '#students/' + path : '#students');
}
function positionLessonList(scrollTop = 0) {
  const list = $('.lesson-days'), selected = list?.querySelector('[aria-current="date"]');
  if (!selected || !list.clientHeight) return;
  list.scrollTop = scrollTop;
  const offset = selected.getBoundingClientRect().top - list.getBoundingClientRect().top;
  if (offset < 0) list.scrollTop += offset;
  else if (offset + selected.offsetHeight > list.clientHeight)
    list.scrollTop += offset + selected.offsetHeight - list.clientHeight;
}
function showStudent(id, tab='learning', { date, cid, link=false }={}) {
  const pane = $('#student-pane'), s = student(id);
  if (!pane || (id && !s)) return;
  const previousRow = $('.student-roster .selected-row');
  chosenStudent = id;
  studentTab = tab === 'attachments' ? 'feedback' : tab;
  chosenCourse = cid || s?.courseIds[0] || '';
  if (s) setStudentDay(tab, '', date || dateKey());
  updateStudentHash();
  document.querySelectorAll('[data-roster-id]').forEach((tr) =>
    tr.classList.toggle('selected-row',tr.dataset.rosterId === id));
  if (!s) {
    pane.replaceChildren();
    resetFloor();
    previousRow?.scrollIntoView({ block:'center' });
    previousRow?.querySelector('a.student-cell')?.focus({ preventScroll:true });
    return;
  }
  pane.innerHTML = records.studentDetail(s,{ chosenCourse, studentTab, recordDate,
    invite:snapshot.mode === 'cloud' ? family.invite : null });
  positionLessonList();
  revealStudent(link);
}
function revealStudent(link=false) {
  const pane = $('#student-pane');
  if (!pane || !pane.childElementCount) return;
  // The expanded register becomes a shorter list when the detail pane opens.
  const list = $('.student-roster .table-scroll'), selected = list?.querySelector('.selected-row');
  if (selected && list.scrollHeight > list.clientHeight) {
    const offset = selected.getBoundingClientRect().top - list.getBoundingClientRect().top;
    const head = list.querySelector('thead')?.offsetHeight || 0;
    if (offset < head || offset + selected.offsetHeight > list.clientHeight)
      list.scrollTop += offset - Math.max(head, (list.clientHeight + head - selected.offsetHeight) / 2);
  }
  const top = pane.getBoundingClientRect().top;
  if (link) {
    const invite = $('.student-link',pane);
    if (invite) { invite.open = true; invite.scrollIntoView({block:'nearest'}); }
  } else if (top < 64 || top > innerHeight - 210) {
    pane.scrollIntoView({ block:'start' });
  }
}
function changeStudentTab(tab) {
  const s = student(chosenStudent), panel = $('#student-tab-panel');
  if (!s || !panel) return;
  steadyPanel();
  const daysTop = $('.lesson-days')?.scrollTop || 0;
  studentTab = tab;
  updateStudentHash();
  document.querySelectorAll('#student-pane [data-action="student-tab"]').forEach((b) => {
    const selected = b.dataset.id === tab;
    b.classList.toggle('active',selected);
    b.setAttribute('aria-selected',String(selected));
  });
  panel.innerHTML = records.studentPanel(s,chosenCourse || s.courseIds[0],tab,recordDate);
  positionLessonList(daysTop);
}
function selectLesson(date, cid) {
  const s = student(chosenStudent);
  if (!s || !validDate(date)) return;
  if (s.courseIds.includes(cid)) chosenCourse = cid;
  setStudentDay('feedback', date);
  changeStudentTab('feedback');
  // A history row may be several screens below the student tabs.
  const tabs = $('#student-pane .detail-tabs');
  if (tabs && tabs.getBoundingClientRect().top < 0) tabs.scrollIntoView({ block: 'start' });
}
function pickLessonDate() {
  openDialog('수업일 선택', field('수업일', 'date', recordDate, 'date', 'required'), (form) => {
    selectLesson(form.get('date'));
    return { quiet: true };
  }, '보기');
}
document.addEventListener('click',(event) => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const anchor = event.target.closest('[data-roster-id] a[href^="#students/"]');
  if (!anchor) return;
  event.preventDefault();
  const row = anchor.closest('[data-roster-id]');
  const tab = anchor.hash.split('/')[2] || 'learning';
  if (row.dataset.rosterId === chosenStudent && $('#student-tab-panel')) {
    if (['feedback','attachments'].includes(tab)) setStudentDay(tab, '', row.dataset.latest);
    changeStudentTab(tab === 'attachments' ? 'feedback' : tab);
    revealStudent();
  } else showStudent(row.dataset.rosterId, tab, { date:row.dataset.latest, cid:row.dataset.latestCid });
});
function field(label, name, value = '', type = 'text', attrs = '') {
  return `<label class="field">${label}<input name="${name}" type="${type}" value="${esc(value)}" ${attrs}></label>`;
}
function area(label, name, value = '', attrs = '') {
  return `<label class="field span-2">${label}<textarea name="${name}" rows="4" ${attrs}>${esc(value)}</textarea></label>`;
}
function openDialog(title, body, onSave, submit = '저장') {
  if (!needStorage()) return;
  $('#dialog-error').hidden = true;
  $('#dialog-title').textContent = title;
  $('#dialog-body').innerHTML = `<div class="form-grid">${body}</div>`;
  $('#dialog-submit').textContent = submit;
  dialogSave = onSave;
  $('#editor').showModal();
}
$('#editor').addEventListener('close', () => {
  if ($('#editor').open) return;
  $('#dialog-body').replaceChildren();
  $('#editor .dialog-footer [data-action=close-dialog]').hidden = false;
  dialogSave = null;
});
function closeDialog() {
  $('#editor').close();
  dialogSave = null;
}
function editCourse(id) {
  const c = course(id) || { id: uid(), days: [], title: '', color: '#28558e' };
  openDialog(
    id ? '시간표 편집' : '강좌 등록',
    field('강좌명 *', 'title', c.title, 'text', 'required maxlength="100"') +
      field('개강일', 'startDate', c.startDate || '', 'date') +
      `<fieldset class="field span-2"><legend>수업 요일</legend><div class="checkbox-group">${dayNames.map((n, i) => `<label><input type="checkbox" name="days" value="${i}" ${c.days?.includes(i) ? 'checked' : ''}>${n}</label>`).join('')}</div></fieldset>` +
      field('시작 시간', 'start', c.start, 'time') +
      field('종료 시간 · 3시간 수업', 'end', endOfClass(c.start), 'time', 'readonly id="class-end"') +
      area('수업 메모', 'description', c.description, 'maxlength="600"') +
      '<p class="muted-text span-2">요일과 시간을 모두 비우면 미정으로 바뀝니다.</p>',
    async (f) => {
      const days = f.getAll('days').map(Number),
        start = f.get('start'),
        end = endOfClass(start);
      if (days.length || start || end) {
        if (!days.length || !start) throw new Error('수업 요일과 시작 시간을 함께 설정해 주세요.');
      }
      const title = f.get('title').trim();
      if (!title) throw Error('강좌명을 입력해 주세요.');
      await change('courses', {
        ...c,
        title,
        startDate: f.get('startDate'),
        days,
        start,
        end,
        description: f.get('description').trim(),
      });
      if (!id) location.hash = `#courses/${c.id}`;
    },
  );
}
function editStudent(id = '', cid = '') {
  if (!data().courses.length) return editCourse();
  const s = student(id) || {
    id: uid(),
    name: '',
    grade: '',
    parentName: '',
    parentPhone: '',
    courseIds: cid ? [cid] : [],
    notes: '',
  };
  openDialog(
    id ? '학생 정보 편집' : '새 학생 등록',
    (s.parentKey ? '<p class="muted-text span-2">연락처를 바꾸면 기존 학부모 연결이 해제됩니다.</p>' : '') +
      field('학생 이름 *', 'name', s.name, 'text', 'required maxlength="60"') +
      field('학년', 'grade', s.grade, 'text', 'placeholder="예: 예비초5" maxlength="40"') +
      field('학부모 성함', 'parentName', s.parentName, 'text', 'maxlength="60"') +
      field('연락처', 'parentPhone', s.parentPhone, 'tel', 'maxlength="30"') +
      `<fieldset class="field span-2"><legend>수강 강좌 *</legend><div class="checkbox-group vertical">${data()
        .courses.map(
          (c) =>
            `<label><input name="courseIds" type="checkbox" value="${c.id}" ${s.courseIds.includes(c.id) ? 'checked' : ''}>${esc(c.title)}</label>`,
        )
        .join('')}</div></fieldset>` +
      area('학생 메모', 'notes', s.notes, 'maxlength="2000"'),
    async (f) => {
      const courseIds = f.getAll('courseIds');
      if (!courseIds.length) throw new Error('수강 강좌를 하나 이상 선택해 주세요.');
      const name = f.get('name').trim();
      if (!name) throw new Error('학생 이름을 입력해 주세요.');
      await change('students', {
        ...s,
        name,
        grade: f.get('grade').trim(),
        parentName: f.get('parentName').trim(),
        parentPhone: f.get('parentPhone').trim(),
        ...(s.parentKey && normalizeMobile(s.parentPhone) !== normalizeMobile(f.get('parentPhone'))
          ? { parentKey: '' }
          : {}),
        courseIds,
        notes: f.get('notes').trim(),
      });
    },
  );
}
function editEvent(id = '', date = '') {
  const e = data().events.find((x) => x.id === id) || {
    id: uid(),
    title: '',
    date: date || selectedDate,
    start: '',
    end: '',
    courseId: '',
    notes: '',
  };
  openDialog(
    id ? '일정 편집' : '새 일정 등록',
    field('일정 제목 *', 'title', e.title, 'text', 'required maxlength="120"') +
      field('날짜 *', 'date', e.date, 'date', 'required') +
      field('시작 시간', 'start', e.start, 'time') +
      field('종료 시간', 'end', e.end, 'time') +
      `<label class="field span-2">연결 강좌<select name="courseId">${courseOptions(e.courseId, '학원 전체 일정')}</select></label>` +
      area('메모', 'notes', e.notes, 'maxlength="2000"') +
      (id
        ? `<div class="span-2">${btn('일정 삭제', 'event-delete', 'danger small', `data-id="${id}" type="button"`)}</div>`
        : ''),
    async (f) => {
      if (f.get('end') && f.get('end') <= f.get('start')) throw new Error('종료 시간을 확인해 주세요.');
      const title = f.get('title').trim();
      if (!title) throw new Error('제목을 입력해 주세요.');
      await change('events', { ...e, ...Object.fromEntries(f), title });
    },
  );
}
async function composeFeedback(studentId = '', courseId = '') {
  if (!needStorage()) return;
  const account = accountKey(snapshot);
  const { openFeedbackTool } = await import('./feedback-ui.js');
  if (account !== accountKey(snapshot) || !writable() || document.querySelector('dialog[open]')) return;
  const selected = student(studentId);
  const cid = courseId || (selected?.courseIds.includes(chosenCourse) ? chosenCourse : selected?.courseIds[0]);
  openFeedbackTool({
    students: data().students,
    courses: data().courses,
    initialCourseId: cid,
    initialStudentId: studentId,
    date: recordDate,
    preferenceKey: snapshot.mode === 'cloud' ? snapshot.user?.uid : '',
    teacherName: snapshot.user?.name === '강사' ? '' : snapshot.user?.name || '',
    existing: (sid, cid, date) => recordFor(sid, cid, date),
    save: async ({ studentId, courseId, date, feedback, vocabulary }) => {
      if (!writable() || account !== accountKey(snapshot) || !student(studentId)?.courseIds.includes(courseId))
        throw Error('계정 또는 수강 정보가 변경되었습니다. 다시 열어 주세요.');
      const original = recordFor(studentId, courseId, date);
      if (!feedback?.trim()) throw Error('피드백을 입력해 주세요.');
      const textChanged = original?.feedback !== feedback.trim();
      const quiz = original?.assessment?.vocabulary;
      const resultChanged = vocabulary === null ? !!quiz :
        vocabulary && ['correct','total','basic','advanced'].some(k=>quiz?.[k] !== vocabulary[k]);
      if (!textChanged && !resultChanged) return;
      const base = original || {
        id: uid(),
        studentId,
        courseId,
        date,
        attendance: 'unmarked',
        homework: 'unmarked',
        exam: 'unmarked',
        examScore: '',
      };
      const next = { ...base };
      if (textChanged) {
        Object.assign(next,{feedback:feedback.trim(),feedbackSent:false});
        delete next.feedbackChatDate;
        delete next.feedbackSentDate;
      }
      if (resultChanged) {
        if (vocabulary) next.assessment = validateAssessment({ ...base.assessment, vocabulary, shared:false });
        else if (base.assessment?.writing) next.assessment = {writing:base.assessment.writing,shared:false};
        else delete next.assessment;
      }
      await change('records', next);
      if (route === 'students' && chosenStudent === studentId) selectLesson(date, courseId);
    },
    toast,
  });
}

function editFeedback(id = '', sid = '') {
  const target = id ? feedbackTarget(data().records, id) : null;
  const old = target?.row;
  if (old?.priorFeedback?.length) {
    const { entry, withChanges } = target;
    return openDialog(
      '학부모 피드백',
      `<p class="field full">${esc(course(old.courseId)?.title)} · ${esc(old.date)}</p>` +
        area('피드백 *', 'feedback', entry.feedback, 'required maxlength="20000"'),
      async (f) => {
        const feedback = f.get('feedback').trim();
        if (!feedback) throw Error('피드백 내용을 입력해 주세요.');
        if (feedback !== entry.feedback)
          await change(
            'records',
            withChanges({ feedback, feedbackSent: false, feedbackSentDate: '', feedbackChatDate: '' }),
          );
      },
    );
  }
  const s = student(old?.studentId || sid);
  const r = old || {
    id: uid(),
    studentId: s.id,
    courseId: s.courseIds.includes(chosenCourse) ? chosenCourse : s.courseIds[0],
    date: recordDate,
    attendance: 'unmarked',
    homework: 'unmarked',
    exam: 'unmarked',
    examScore: '',
    feedback: '',
    feedbackSent: false,
  };
  openDialog(
    '학부모 피드백',
    field('수업일 *', 'date', r.date, 'date', 'required') +
      `<label class="field">강좌<select name="courseId" required>${s.courseIds.map((cid) => `<option value="${cid}" ${r.courseId === cid ? 'selected' : ''}>${esc(course(cid)?.title)}</option>`).join('')}</select></label>` +
      area(
        '피드백 *',
        'feedback',
        r.feedback,
        'required maxlength="10000" placeholder="잘한 점, 보완할 점, 다음 학습 방향"',
      ),
    async (f) => {
      const existing = recordFor(s.id, f.get('courseId'), f.get('date'));
      if (old && existing && existing.id !== old.id)
        throw new Error('해당 날짜와 강좌에 기록이 있습니다. 기존 기록을 편집해 주세요.');
      if (!old && existing?.feedback)
        throw new Error('같은 수업일에 작성한 피드백이 있습니다. 해당 글에서 수정을 눌러 주세요.');
      const base = existing || r;
      const feedback = f.get('feedback').trim();
      if (!feedback) throw new Error('피드백 내용을 입력해 주세요.');
      if (old && existing?.id === old.id && old.feedback === feedback) return;
      await change('records', {
        ...base,
        date: f.get('date'),
        courseId: f.get('courseId'),
        feedback,
        feedbackSent: false,
        feedbackSentDate: '',
        feedbackChatDate: '',
      });
      if (chosenStudent === s.id) selectLesson(f.get('date'), f.get('courseId'));
    },
  );
}
function editCorrection(file, id, sid, day) {
  const original = id && data().attachments.find((a) => a.id === id && a.studentId === sid);
  const s = student(sid);
  if (!s || chosenStudent !== sid || (id && !original)) throw Error('학생과 첨삭 파일을 다시 확인해 주세요.');
  const selectedDate = original ? attachmentDate(original) : day;
  openDialog(original ? '첨삭 수업일 변경' : '첨삭 파일 추가',
    `<p class="span-2 lesson-upload-name"><strong>${esc(s.name)}</strong> · ${esc((original || file).name)}</p>` +
    field('수업일', 'date', selectedDate, 'date', 'required'), async (form) => {
      const date = form.get('date');
      if (!validDate(date)) throw Error('수업일을 확인해 주세요.');
      if (original) {
        const item = data().attachments.find((a) => a.id === id && a.studentId === sid);
        if (!item || attachmentDate(item) !== selectedDate) throw Error('파일 정보가 바뀌었습니다. 다시 열어 주세요.');
        await change('attachments', { ...item, lessonDate: date });
      } else {
        await store.attach(file, sid, date);
      }
      if (chosenStudent === sid) selectLesson(date);
    }, original ? '변경' : '등록');
}
function editLoan(id = '', sid = '') {
  const l = data().loans.find((x) => x.id === id) || {
    id: uid(),
    studentId: sid,
    title: '',
    borrowedAt: dateKey(),
    dueAt: '',
    returnedAt: '',
  };
  openDialog(
    id ? '도서 대여 편집' : '도서 대여 등록',
    field('도서명 *', 'title', l.title, 'text', 'required maxlength="300" list="catalog-titles"') +
      `<datalist id="catalog-titles">${(shelf?.books||[]).map(b=>`<option value="${esc(b.title)}"></option>`).join('')}</datalist>` +
      field('대여일 *', 'borrowedAt', l.borrowedAt, 'date', 'required') +
      field('반납 예정일', 'dueAt', l.dueAt, 'date') +
      field('반납일', 'returnedAt', l.returnedAt, 'date'),
    async (f) => {
      if (f.get('dueAt') && f.get('dueAt') < f.get('borrowedAt'))
        throw new Error('반납 예정일은 대여일 이후여야 합니다.');
      if (f.get('returnedAt') && f.get('returnedAt') < f.get('borrowedAt'))
        throw new Error('반납일은 대여일 이후여야 합니다.');
      const title = f.get('title').trim();
      if (!title) throw new Error('도서명을 입력해 주세요.');
      await change('loans', { ...l, ...Object.fromEntries(f), title });
    },
  );
}
function editPost(old) {
  const p = old || {
    id: uid(),
    kind: postKind === 'all' ? 'notice' : postKind,
    title: '',
    body: '',
    courseId: '',
    studentId: '',
    dueDate: '',
    amount: 0,
    status: 'open',
    pinned: false,
    createdAt: new Date().toISOString(),
  };
  const cloud = schoolMode();
  const isShared = cloud && (old ? Boolean(p.ownerId) : p.kind === 'notice');
  const scope = cloud
    ? `<label class="field span-2">공개 범위<select name="scope" id="post-scope" ${old ? 'disabled' : ''}><option value="public" ${isShared ? 'selected' : ''}>강사 · 실무자 전체</option><option value="private" ${isShared ? '' : 'selected'}>${isStaff() ? '실무자 공용' : '나만 보기'}</option></select></label>`
    : '';
  const links = `<div class="form-grid span-2" id="private-links" ${isShared ? 'hidden' : ''}><label class="field">강좌<select name="courseId">${courseOptions(p.courseId, '전체 강좌')}</select></label><label class="field">학생<select name="studentId">${studentsOptions(p.studentId)}</select></label></div>`;
  openDialog(
    old ? '게시글 편집' : '새 글 작성',
    scope +
      `<label class="field span-2">글 유형<select name="kind" id="post-kind">${Object.entries({
        notice: '학원 공지',
        payment: '결제 요청',
        question: '질문',
      })
        .map(([k, v]) => `<option value="${k}" ${p.kind === k ? 'selected' : ''}>${v}</option>`)
        .join('')}</select></label>` +
      links +
      `<label class="field span-2">제목 *<input name="title" value="${esc(p.title)}" required maxlength="200"></label>` +
      `<div class="form-grid span-2" id="payment-fields" ${p.kind !== 'payment' ? 'hidden' : ''}>${field('요청 금액 (원) *', 'amount', p.amount || '', 'number', 'min="0" max="100000000" step="1"')}${field('납부 기한', 'dueDate', p.dueDate, 'date')}</div>` +
      area('내용 *', 'body', p.body, 'required maxlength="20000"') +
      `<label class="checkbox-group span-2"><input name="pinned" type="checkbox" ${p.pinned ? 'checked' : ''}>상단에 고정</label>`,
    async (f) => {
      const kind = f.get('kind'),
        amount = kind === 'payment' ? Number(f.get('amount')) : 0;
      if (kind === 'payment' && (!Number.isSafeInteger(amount) || amount <= 0))
        throw Error('결제 요청 금액을 입력해 주세요.');
      const title = f.get('title').trim(),
        body = f.get('body').trim();
      if (!title || !body) throw Error('제목과 내용을 입력해 주세요.');
      const next = {
        id: p.id,
        kind,
        title,
        body,
        pinned: f.has('pinned'),
        amount,
        dueDate: kind === 'payment' ? f.get('dueDate') : '',
        status: p.status,
        createdAt: p.createdAt,
      };
      const share = cloud && (old ? isShared : f.get('scope') === 'public');
      if (share) {
        await store.savePost(next, { created: !old });
        await refreshBoard();
      } else await change('posts', { ...next, studentId: f.get('studentId'), courseId: f.get('courseId') });
    },
    isShared ? '전체 게시' : '저장',
  );
}
function confirmDelete(title, action) {
  openDialog(
    '삭제 확인',
    `<p class="span-2">${esc(title)} 삭제하시겠어요? 삭제 전에 필요한 내용은 백업해 주세요.</p>`,
    action,
    '삭제하기',
  );
}
function editAssessment(cid, day) {
  const s = student(chosenStudent), account = accountKey(snapshot);
  if (!s || isStaff() || mail.isParent()) return;
  openAssessment({
    s, courses:s.courseIds.map(course).filter(Boolean), cid:cid || chosenCourse,
    date:day || recordDate, esc, openDialog,
    find:(id,d)=>recordFor(s.id,id,d)?.assessment,
    save:async (id,d,value)=>{
      if (!writable() || accountKey(snapshot) !== account || !student(s.id)?.courseIds.includes(id) || !validDate(d))
        throw Error('수강 정보와 수업일을 확인해 주세요.');
      const old=recordFor(s.id,id,d);
      const row=old ? {...old} : {
        id:uid(), studentId:s.id, courseId:id, date:d, attendance:'unmarked',
        homework:'unmarked', exam:'unmarked', examScore:'', feedback:'', feedbackSent:false,
      };
      if (value) row.assessment = value;
      else delete row.assessment;
      if (!value && !row.feedback && !row.priorFeedback?.length && !row.examScore &&
          [row.attendance,row.homework,row.exam].every(v=>v==='unmarked')) await remove('records',row.id);
      else await change('records',row);
      if (route==='students' && chosenStudent===s.id && accountKey(snapshot)===account) {
        chosenCourse=id;
        recordDate=d;
        changeStudentTab(studentTab);
      }
    },
  });
}
async function updateRecord(sid, cid, field, value) {
  if (!needStorage()) {
    render();
    return;
  }
  const r = recordFor(sid, cid) || {
    id: uid(),
    studentId: sid,
    courseId: cid,
    date: recordDate,
    attendance: 'unmarked',
    homework: 'unmarked',
    exam: 'unmarked',
    examScore: '',
    feedback: '',
    feedbackSent: false,
  };
  await change('records', { ...r, [field]: value });
}
const copy = async (text) => {
  await navigator.clipboard.writeText(text);
  toast('복사했습니다. 학부모에게 직접 전달해 주세요.');
};

document.addEventListener(
  'click',
  safe(async (e) => {
    const b = e.target.closest('[data-action]');
    if (!b) return;
    const { action, id, course: cid } = b.dataset;
    const shared = b.dataset.shared === 'true';
    const post = () => (shared ? sharedPosts : data().posts).find((p) => p.id === id);
    const book = () => books.find((row) => row.id === id);
    const actions = {
      ...(['personal','schedule'].includes(route) && !isStaff() && !mail.isParent() && snapshot.mode !== 'none'
        ? plannerNotes.actions(route === 'schedule' ? selectedDate : b.dataset.date, id) : {}),
      'assess': () => editAssessment(cid,b.dataset.date),
      'parent-switch': () => showParentFields($('#parent-login').elements.phone.value, !useParentCode),
      'parent-clear': async () => {
        if (!confirm('이 기기에 등록한 학부모 연결과 저장된 차량번호를 모두 지울까요? 다음 로그인에는 연결 코드가 필요합니다.')) return;
        useParentCode = false;
        await store.clearParentDevices();
        showParentFields('', false);
        toast('기기 등록을 해제했습니다.');
      },
      'role-parent': () => {
        useParentCode = false;
        loginRole = 'parent';
        loginError = '';
        snapshot.error = '';
        render();
      },
      'role-staff': () => {
        loginRole = 'staff';
        loginError = '';
        snapshot.error = '';
        render();
      },
      'role-teacher': () => {
        loginRole = 'teacher';
        loginError = '';
        snapshot.error = '';
        render();
      },
      'parent-issue': () => startIssue(id),
      'parent-revoke': () => revokeFamily(id),
      'copy-invite': async () => {
        const text = $('#parent-invite-message');
        text.select();
        try {
          await navigator.clipboard.writeText(text.value);
          b.textContent = '복사 완료';
        } catch {
          b.textContent = '선택된 안내문을 직접 복사해 주세요.';
        }
      },
      'family-tab': () => selectFamilyTab(id),
      'family-download': async () => {
        b.disabled = true;
        try {
          await store.familyAttachment(id);
        } finally {
          b.disabled = false;
        }
      },
      'course-new': () => editCourse(),
      'book-download': async () => {
        b.disabled = true;
        try {
          await store.downloadBook(book());
        } finally {
          b.disabled = false;
        }
      },
      'book-delete': () => {
        const target = book();
        confirmDelete('모두에게 공유된 이 교재를', async () => {
          await store.removeBook(target);
          await refreshBoard();
        });
      },
      'install-app': openInstaller,
      login: () => store.login(),
      'staff-code': () => openDialog('실무자 입력어 변경',
        `<label class="field span-2">새 입력어<input class="office-entry" name="entry" type="password" maxlength="128" required autocomplete="new-password"></label>
        <label class="field span-2">한 번 더 입력<input class="office-entry" name="repeat" type="password" maxlength="128" required autocomplete="new-password"></label>
        <p class="span-2 muted-text">변경하면 실무자는 새 입력어로 다시 로그인해야 합니다.</p>`,
        async f => {
          if (f.get('entry') !== f.get('repeat')) throw Error('두 입력어가 다릅니다.');
          await store.replaceEntry(f.get('entry'));
        }, '변경'),
      local: () => store.useLocal(),
      logout: async () => {
        loginRole = '';
        loginError = '';
        history.replaceState(null, '', '#schedule');
        route = 'schedule';
        return store.logout(mail.logout);
      },
      account: () => {
        location.hash = '#settings';
      },
      settings: () => {
        location.hash = '#settings';
      },
      'close-dialog': closeDialog,
      'courses-go': () => {
        location.hash = '#courses';
      },
      'course-open': () => {
        location.hash = `#courses/${id}`;
      },
      'course-edit': () => editCourse(id),
      'student-new': () => editStudent('', cid),
      'starter-delete': () => {
        const before = data();
        const { title, next } = records.starterRemoval(id);
        confirmDelete(title, async () => {
          if (before !== data()) throw Error('자료가 바뀌었습니다. 다시 확인해 주세요.');
          await persist(next);
          if (!course(filterCourse)) filterCourse = '';
          if (route === 'students') {
            if (id === 'sample-student') showStudent('');
            render();
          } else if (route === 'courses') location.hash = '#courses';
        });
      },
      'student-edit': () => editStudent(id),
      'student-tab': () => changeStudentTab(id),
      'lesson-day': () => {
        selectLesson(id, cid);
        const focusTarget = $('.lesson-jump')?.clientHeight
          ? $('#lesson-select') : $('.lesson-days [aria-current="date"]');
        focusTarget?.focus({ preventScroll: true });
      },
      'lesson-pick': pickLessonDate,
      'pane-close': () => showStudent(''),
      'month-prev': () => moveMonth(-1),
      'month-next': () => moveMonth(1),
      today: () => selectDate(dateKey()),
      'calendar-month': () => {
        calendarMode = 'month';
        render();
      },
      'calendar-list': () => {
        calendarMode = 'list';
        render();
      },
      'date-select': () => selectDate(id),
      'class-day': () => {
        recordDate = id;
      },
      'event-new': () => editEvent('', id),
      'event-edit': () => editEvent(id),
      'event-delete': () => {
        closeDialog();
        confirmDelete('이 일정을', () => remove('events', id));
      },
      'mark-attendance': async () => {
        const status = b.dataset.status;
        if (!Object.hasOwn(attendanceLabels, status) || !student(id)?.courseIds.includes(cid)) return;
        const selected = recordFor(id, cid)?.attendance === status;
        await updateRecord(id, cid, 'attendance', selected ? 'unmarked' : status);
      },
      'attendance-all': async () => {
        if (!needStorage()) return;
        const records = [...data().records];
        data()
          .students.filter((s) => s.courseIds.includes(id))
          .forEach((s) => {
            let i = records.findIndex(
              (r) => r.studentId === s.id && r.courseId === id && r.date === recordDate,
            );
            const r =
              i >= 0
                ? records[i]
                : {
                    id: uid(),
                    studentId: s.id,
                    courseId: id,
                    date: recordDate,
                    homework: 'unmarked',
                    exam: 'unmarked',
                    examScore: '',
                    feedback: '',
                    feedbackSent: false,
                  };
            if (r.attendance && r.attendance !== 'unmarked') return;
            const next = { ...r, attendance: 'present' };
            if (i >= 0) records[i] = next;
            else records.push(next);
          });
        await persist({ ...data(), records });
        toast('해당 수업일의 출석을 기록했습니다.');
      },
      'compose-class': () => composeFeedback('', id),
      'compose-feedback': () => composeFeedback(id),
      'feedback-new': () => editFeedback('', id),
      'feedback-edit': () => editFeedback(id),
      'feedback-copy': () => {
        const { row: r, entry } = feedbackTarget(data().records, id);
        return copy(
          `[문해와 사유] ${student(r.studentId)?.name} 학생\n${r.date} · ${course(r.courseId)?.title}\n\n${entry.feedback}`,
        );
      },
      'feedback-sent': async () => {
        const { entry, withChanges } = feedbackTarget(data().records, id);
        await change('records', withChanges({ feedbackSent: !entry.feedbackSent }));
      },
      'attachment-add': () => $('#attachment-input').click(),
      'attachment-date': () => editCorrection(null, id, chosenStudent),
      'attachment-open': () => store.openAttachment(id),
      'attachment-delete': () => confirmDelete('이 첨삭 파일을', () => store.removeAttachment(id)),
      'loan-new': () => editLoan('', id),
      'loan-edit': () => editLoan(id),
      'loan-return': async () => {
        const l = data().loans.find((x) => x.id === id);
        if (!l.returnedAt && dateKey() < l.borrowedAt)
          throw new Error('미래 대여일의 도서는 아직 반납할 수 없습니다.');
        await change('loans', { ...l, returnedAt: l.returnedAt ? '' : dateKey() });
      },
      'post-new': () => editPost(),
      'post-edit': () => editPost(post()),
      'post-filter': () => {
        location.hash = id === 'all' ? '#notices' : `#notices/${id}`;
      },
      'post-done': async () => {
        const p = post(),
          next = { ...p, status: p.status === 'done' ? 'open' : 'done' };
        if (shared) {
          await store.savePost(next);
          await refreshBoard();
        } else await change('posts', next);
      },
      'post-copy': () => {
        const p = post();
        return copy(
          `[문해와 사유] ${p.title}\n\n${p.body}${p.kind === 'payment' ? `\n\n요청 금액: ${Number(p.amount).toLocaleString()}원${p.dueDate ? '\n납부 기한: ' + p.dueDate : ''}` : ''}`,
        );
      },
      'post-delete': () =>
        confirmDelete('이 게시글을', async () => {
          if (shared) {
            await store.deletePost(post());
            await refreshBoard();
          } else await remove('posts', id);
        }),
      backup: async () => {
        if (needStorage()) await store.exportBackup();
      },
    };
    await actions[action]?.();
  }),
);
document.addEventListener(
  'change',
  safe(async (e) => {
    const t = e.target;
    if (t.dataset.familyAttendance && mail.isParent()) return family.filterAttendance(t, mail.profile());
    if (t.id === 'personal-date' && route === 'personal') {
      plannerNotes.filter(personalTab, t.value);
      render();
      $('#personal-date')?.focus({ preventScroll:true });
    } else if (t.dataset.recordField)
      await updateRecord(t.dataset.recordStudent, t.dataset.recordCourse, t.dataset.recordField, t.value);
    else if (t.dataset.scoreStudent)
      await updateRecord(t.dataset.scoreStudent, t.dataset.scoreCourse, 'examScore', t.value);
    else if (t.id === 'record-date') {
      recordDate = t.value || dateKey();
      if (route === 'students' && $('#student-tab-panel')) changeStudentTab(studentTab);
      else render();
    } else if (t.id === 'lesson-select') {
      selectLesson(t.value);
      $('#lesson-select')?.focus({ preventScroll: true });
    } else if (t.id === 'record-course') {
      chosenCourse = t.value;
      changeStudentTab(studentTab);
    } else if (t.id === 'course-filter') {
      filterCourse = t.value;
      render();
    } else if (t.id === 'post-kind') {
      $('#payment-fields').hidden = t.value !== 'payment';
      const scope = $('#post-scope');
      if (scope && !scope.disabled && t.value !== 'notice') {
        scope.value = 'private';
        togglePostScope(scope);
      }
    } else if (t.id === 'post-scope') {
      togglePostScope(t);
    } else if (t.id === 'book-input' && t.files[0]) {
      const file = t.files[0];
      t.value = '';
      openDialog(
        '학원 교재 등록',
        `<p class="span-2">${esc(file.name)}</p><p class="span-2">로그인한 모든 사용자가 내려받을 수 있습니다. 학생 개인 자료는 학생 관리에서 첨삭으로 등록해 주세요.</p>`,
        async () => {
          await store.shareBook(file);
          await refreshBoard();
        },
        '전체 공유',
      );
    } else if (t.id === 'attachment-input') {
      if (needStorage() && t.files[0]) {
        const file = t.files[0];
        t.value = '';
        editCorrection(file, '', t.dataset.student, t.dataset.date);
      }
    } else if (t.id === 'import-input' && t.files[0]) {
      const file = t.files[0];
      openDialog(
        '백업 복원 확인',
        '<p class="span-2">백업 파일의 자료로 현재 학원 기록을 교체합니다. 먼저 현재 자료를 백업해 주세요.</p>',
        async () => {
          await store.importBackup(file);
          toast('자료를 복원했습니다.');
        },
        '복원하기',
      );
    }
  }),
);
document.addEventListener('input', (e) => {
  if (e.target.name === 'start' && $('#class-end')) $('#class-end').value = endOfClass(e.target.value);
  if (e.isComposing || e.target.id !== 'search') return;
  const pos = e.target.selectionStart;
  search = e.target.value;
  render();
  const input = $('#search');
  if (!input) return;
  input.focus({ preventScroll: true });
  try {
    input.setSelectionRange(pos, pos);
  } catch {}
});
$('#editor-form').addEventListener(
  'submit',
  safe(async (e) => {
    e.preventDefault();
    const submit = $('#dialog-submit');
    $('#dialog-error').hidden = true;
    submit.disabled = true;
    try {
      const outcome = await dialogSave?.(new FormData(e.currentTarget));
      if (outcome?.stayOpen) return;
      closeDialog();
      if (!outcome?.quiet) toast('저장했습니다.');
    } finally {
      submit.disabled = false;
    }
  }),
);
function togglePostScope(scope) {
  const shared = scope.value === 'public';
  $('#private-links').hidden = shared;
  $('#dialog-submit').textContent = shared ? '전체 게시' : '저장';
}
store.subscribe((s) => {
  const switched = accountKey(s) !== accountKey(snapshot);
  const enter = s.status === 'ready' && snapshot.status === 'loading';
  if (switched) {
    reports.reset();
    vault.reset();
    plannerNotes.reset();
    resetFloor();
    boardToken++;
    loginError = '';
    familyTab = 'records';
    useParentCode = false;
    books = [];
    sharedPosts = [];
    boardLive = false;
    boardStatus = '';
    boardError = '';
    search = '';
    filterCourse = '';
    recordDate = dateKey();
    if ($('#editor').open) closeDialog();
    document.querySelectorAll('dialog[open]:not(#installer):not(#editor):not(.mailbox)').forEach((el) => {
      el.close();
      el.remove();
    });
    $('#dialog-body').replaceChildren();
    $('#toasts').replaceChildren();
    if (snapshot.user && route === 'students') {
      chosenStudent = '';
      chosenCourse = '';
      history.replaceState(null, '', '#students');
    }
  }
  snapshot = s;
  if (chosenStudent && route === 'students' && (enter || switched) && !isStaff()) {
    const [, , tab, , day] = location.hash.slice(1).split('/');
    setStudentDay(tab, day);
  }
  syncCatalog();
  mail.sync();
  render();
  if (enter || switched) refreshBoard();
});
const initialUrl = new URL(location.href);
const widgetPage = initialUrl.searchParams.get('open');
if (initialUrl.searchParams.get('app') === '1' && ['schedule','students','notifications'].includes(widgetPage)) {
  initialUrl.searchParams.delete('open');
  initialUrl.hash = widgetPage === 'notifications' ? 'inbox' : widgetPage;
  history.replaceState(null, '', initialUrl.href);
}
if (!previewOnly && initialUrl.searchParams.has('preview')) {
  initialUrl.searchParams.delete('preview');
  initialUrl.hash = 'teacher';
  history.replaceState(null, '', initialUrl.href);
}
routeFromHash();
store.init({ loginFirst: standalone() || ['#staff','#parent','#teacher'].includes(location.hash) }).catch((e) => toast(e.message, true));
if ('serviceWorker' in navigator)
  navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {});
