import { hasDevices, deviceLogin, rememberDevice, forgetDevice, clearDevices, saveParkingPlate } from './family-device.js';
import { borrowTitles as publicTitles, staffData, validateStaff, loanDelta, catalogSnapshot, catalogFields, changeCounts, replaceBooks } from './shared-data.js';
import { lessonForStaff, publishLesson } from './staff-lessons.js';
import { privateVault } from './vault-store.js';
import { disablePush } from './push.js';
import { demoData, starterSnapshot } from './academy-demo.js';
import { entryProof, newGate } from './staff-key.js';
import { familyKey, familyChanges } from './family-data.js';
import { readStaffPublication, staffReportChanges } from './monthly-data.js';
import { parkingRequest } from './inbox-data.js';
import { buildMessage, checkBookRequest, resolveInbox, validInboxId, teacherContact, staffContact } from './communication.js';
import {
  MAX_FILE_SIZE,
  CHUNK_SIZE,
  clone,
  createInitialData,
  validateData,
  attachmentType,
  assertAttachmentSignature,
  isTeacher,
  uid,
} from './academy-domain.js';

// Spark Firestore only. No billable Storage, Functions, payment, email/SMS,
// AI, polling, or subscription integrations are used by this application.
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyALzfkvB9MscSFBxz6I4mtHtCmx1G5bdaw',
  authDomain: 'aiderdear-1bbca.firebaseapp.com',
  projectId: 'aiderdear-1bbca',
  messagingSenderId: '272602158936',
  appId: '1:272602158936:web:4b516691f374849a52772d',
};
const DB_NAME = 'munhae-sayu-academy-v1';
const listeners = new Set();
const demoFiles = new Map();
const previewVault = new Map();
let state = { data: createInitialData(), status: 'signed-out', user: null, error: '', mode: 'none' };
let sdkPromise,
  firebase,
  auth,
  cloud,
  localDB,
  revision = 0,
  localRevision = 0,
  generation = 0;
let operations = Promise.resolve(),
  queued = 0,
  authSubscription,
  loaded = false,
  loginPending = false;
export const previewOnly =
  !globalThis.location || ['localhost', '127.0.0.1'].includes(globalThis.location.hostname);
let lockOnLaunch = false;
let selectedLocal = previewOnly && sessionStorage.getItem('munhae-sayu-local') === 'yes';
const emit = () => {
  for (const listener of listeners)
    listener({
      ...state,
      canWrite: loaded && ['ready', 'error'].includes(state.status),
      data: clone(state.data),
    });
};
const set = (patch) => {
  state = { ...state, ...patch };
  emit();
};
const assertSession = (token) => {
  if (token !== generation) throw new Error('사용 모드가 변경되었습니다. 다시 시도해 주세요.');
};
function message(error) {
  const code = error?.code || '';
  if (code.includes('permission-denied')) return '접근 권한이 없습니다. 로그인 계정을 확인해 주세요.';
  if (code.includes('resource-exhausted'))
    return '무료 사용량 한도에 도달했습니다. 자동 결제되지 않습니다. 사용량이 초기화된 뒤 다시 저장해 주세요.';
  if (code.includes('unavailable') || code.includes('network-request-failed'))
    return '네트워크에 연결할 수 없습니다. 저장되지 않은 변경은 다시 입력해 주세요.';
  if (code.includes('popup-closed-by-user') || code.includes('cancelled-popup-request'))
    return '로그인이 취소되었습니다.';
  if (code.includes('popup-blocked'))
    return '로그인 팝업이 차단되었습니다. 브라우저에서 팝업을 허용한 뒤 다시 시도해 주세요.';
  return error?.message || '저장하지 못했습니다. 다시 시도해 주세요.';
}
function serialize(task) {
  queued++;
  const result = operations.catch(() => {}).then(task);
  operations = result.finally(() => {
    queued--;
  });
  operations.catch(() => {});
  return result;
}
async function db() {
  if (localDB) return localDB;
  localDB = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('workspace');
      request.result.createObjectStore('files');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('이 브라우저에서 로컬 저장소를 열 수 없습니다.'));
  });
  return localDB;
}
async function localRead(storeName, key) {
  const database = await db();
  return new Promise((resolve, reject) => {
    const request = database.transaction(storeName).objectStore(storeName).get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function localWrite(data, fileChanges = []) {
  const database = await db();
  await new Promise((resolve, reject) => {
    const transaction = database.transaction(['workspace', 'files'], 'readwrite');
    let conflict;
    const workspace = transaction.objectStore('workspace'),
      request = workspace.get('main');
    request.onsuccess = () => {
      const persisted = request.result;
      const persistedRevision = persisted?.revision || 0;
      if (persistedRevision !== localRevision) {
        conflict = new Error('다른 창에서 이 기기의 기록이 변경되었습니다. 새로고침한 뒤 다시 입력해 주세요.');
        transaction.abort();
        return;
      }
      workspace.put({ revision: localRevision + 1, data }, 'main');
      for (const change of fileChanges) {
        const files = transaction.objectStore('files');
        if (change.remove) files.delete(change.id);
        else files.put(change.blob, change.id);
      }
    };
    transaction.oncomplete = () => {
      localRevision++;
      resolve();
    };
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () =>
      reject(conflict || transaction.error || new Error('로컬 저장이 취소되었습니다.'));
  });
}
async function loadSDK() {
  if (!sdkPromise)
    sdkPromise = Promise.all([
      import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js'),
      import('https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js'),
    ])
      .then(([appSDK, authSDK, fireSDK]) => {
        const app = appSDK.getApps().length ? appSDK.getApp() : appSDK.initializeApp(FIREBASE_CONFIG);
        firebase = { ...authSDK, ...fireSDK };
        auth = authSDK.getAuth(app);
        auth.languageCode = 'ko';
        cloud = fireSDK.getFirestore(app);
        return firebase;
      })
      .catch((error) => {
        sdkPromise = undefined;
        throw error;
      });
  return sdkPromise;
}
const workspaceRef = (owner) => firebase.doc(cloud, 'academyOwners', owner, 'workspace', 'main');
const fileRef = (owner, id) => firebase.doc(cloud, 'academyOwners', owner, 'files', id);
const chunkRef = (owner, id, index) =>
  firebase.doc(cloud, 'academyOwners', owner, 'files', id, 'chunks', String(index).padStart(3, '0'));
const bookChunk = (id, i) => firebase.doc(cloud, 'academyLibrary', id, 'chunks', String(i).padStart(3, '0'));
let stopParentWatch = null;
let linkedFamilyKey = '';
const activeFeeds = new Set();
let staffTimeout;
const staffSession = id => firebase.doc(cloud, 'staffSessions', id);
function stopParent() {
  clearTimeout(staffTimeout);
  for (const stop of activeFeeds) stop();
  linkedFamilyKey = '';
  if (stopParentWatch) stopParentWatch();
  stopParentWatch = null;
  state = { ...state, profile: null };
}
const familyDoc = (key) => firebase.doc(cloud, 'familyViews', key);
const sessionDoc = (id) => firebase.doc(cloud, 'familySessions', id);
function signedOut(error = '') {
  stopParent();
  previewVault.clear();
  generation++;
  revision = 0;
  loaded = false;
  set({ status: 'signed-out', mode: 'none', error, user: null, data: createInitialData(), profile: null });
}

const invalidParent = '휴대폰 번호와 연결 코드를 확인해 주세요. 재발급된 코드는 이전 코드를 대신합니다.';
async function finishCleanup(task) {
  let timer;
  try {
    await Promise.race([
      task.catch(() => {}),
      new Promise((resolve) => { timer = setTimeout(resolve, 1800); }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
async function prepareRole(role) {
  const user = auth.currentUser;
  if (!user) return;
  if (user.isAnonymous) {
    const prior = await firebase.getDocFromServer(staffSession(user.uid));
    if ((role === 'staff') === prior.exists()) return;
  }
  await finishCleanup(disablePush({auth,firebase,cloud}));
  if (user.isAnonymous) {
    await finishCleanup(Promise.allSettled([sessionDoc(user.uid), staffSession(user.uid)].map(ref=>firebase.deleteDoc(ref))));
    await finishCleanup(firebase.deleteUser(user));
  }
  if (auth.currentUser?.uid === user.uid) await firebase.signOut(auth);
}
async function readFamily(user, key, enrollment = null) {
  stopParent();
  const token = ++generation;
  loaded = false;
  set({ status: 'loading', mode: 'none', user: null, data: createInitialData(), profile: null, error: '' });
  if (!key) {
    const session = await firebase.getDocFromServer(sessionDoc(user.uid));
    assertSession(token);
    key = session.data()?.key;
  }
  if (!key) throw Error(invalidParent);
  const doc = familyDoc(key);
  const first = await firebase.getDocFromServer(doc);
  assertSession(token);
  if (!first.exists()) throw Error(invalidParent);
  let rememberedId = enrollment?.id;
  let warning = '';
  if (enrollment?.phone) {
    try {
      if (enrollment.remember) rememberedId = await rememberDevice(enrollment.phone, key);
      else {
        const previous = await deviceLogin(enrollment.phone);
        if (previous) await forgetDevice(previous.id);
      }
    } catch {
      warning = '기기에 연결 정보를 저장하지 못했습니다. 다음 로그인 때는 연결 코드가 필요합니다.';
    }
  }
  const parentSaved = await hasDevices();
  assertSession(token);
  linkedFamilyKey = key;
  set({ user:{uid:user.uid}, mode:'parent', status:'ready', profile:first.data(), error:warning, parentSaved });
  const lostAccess = async () => {
    if (token !== generation) return;
    signedOut('학부모 연결이 해제되었습니다. 새 연결 코드를 발급받아 주세요.');
    await saveParkingPlate(key, '').catch(()=>{});
    if (rememberedId) {
      await forgetDevice(rememberedId).catch(()=>{});
      set({parentSaved:await hasDevices()});
    }
    if (auth?.currentUser?.uid === user.uid) {
      await finishCleanup(firebase.deleteDoc(sessionDoc(user.uid)));
      if (auth.currentUser?.uid === user.uid) await firebase.signOut(auth);
    }
  };
  // Only this child's projected document is observed, never a teacher workspace.
  stopParentWatch = firebase.onSnapshot(
    doc,
    (snap) => {
      if (token !== generation || snap.metadata.fromCache) return;
      if (!snap.exists()) {
        lostAccess();
        return;
      }
      set({ profile: snap.data() });
    },
    () => lostAccess(),
  );
}
const staffRef = () => firebase.doc(cloud, 'staffWorkspace', 'main');
const catalogRef = () => firebase.doc(cloud, 'academyCatalog', 'main');
const titlesRef = () => firebase.doc(cloud, 'academyBorrow', 'main');
const schoolMode = () => ['cloud', 'staff'].includes(state.mode);

function schoolUser() {
  const user = auth?.currentUser;
  if (!loaded || !schoolMode() || !user || user.uid !== state.user?.uid ||
      (state.mode === 'staff' ? !user.isAnonymous : !isTeacher(user)))
    throw Error('강사 또는 실무자 로그인이 필요합니다.');
  return state.mode === 'staff' ? 'staff-shared' : user.uid;
}
function watchCatalog(receive, onError) {
  schoolUser();
  return watchFeeds({catalog: catalogRef()}, (_, doc) => {
    try { receive(catalogSnapshot(doc.data())); }
    catch (error) { onError(error); }
  }, onError);
}

async function changeCatalog(transaction, token, update) {
  const ref = catalogRef();
  const snapshot = await transaction.get(ref);
  assertSession(token);
  const current = catalogSnapshot(snapshot.data());
  const next = update(current);
  const fields = catalogFields(next);
  transaction.set(ref, { ...fields, updatedAt: firebase.serverTimestamp() });
  const titles = publicTitles(next.books);
  if (!snapshot.exists() || JSON.stringify(titles) !== JSON.stringify(publicTitles(current.books)))
    transaction.set(titlesRef(), {titles,updatedAt:firebase.serverTimestamp()});
  return { ...next, revision: fields.revision };
}
function saveBooks(next, previous) {
  schoolUser();
  const token = generation;
  return serialize(async () => {
    assertSession(token);
    try {
      const result = await firebase.runTransaction(cloud, (tx) =>
        changeCatalog(tx, token, (current) => replaceBooks(current, previous, next)));
      assertSession(token);
      return result;
    } catch (e) { throw Error(message(e)); }
  });
}
async function adjustLoans(tx, token, before, after) {
  const delta = loanDelta(before.loans, after.loans);
  if (delta.size) await changeCatalog(tx, token, (current) => changeCounts(current, delta));
}

async function readStaff(user, token, issuedAt) {
  const remaining = issuedAt + 12 * 3600000 - Date.now();
  if (!(remaining > 0)) throw Error('실무자 입력어로 다시 로그인해 주세요.');
  const ref = staffRef();
  const doc = await firebase.getDocFromServer(ref);
  assertSession(token);
  const first = doc.data();
  const data = first ? validateStaff(first.data) : staffData();
  revision = first?.revision || 0;
  loaded = true;
  set({ mode: 'staff', status: 'ready', data, error: '',
    user: { uid: user.uid, name: '실무자' } });
  staffTimeout = setTimeout(() => {
    if (token === generation) signedOut('실무자 입력어로 다시 로그인해 주세요.');
  }, remaining);
  watchFeeds({ office: ref }, (_, snap) => {
    const info = snap.data();
    if (!info || info.revision <= revision) return;
    try {
      const data = validateStaff(info.data);
      revision = info.revision;
      set({ data, status: 'ready', error: '' });
    } catch (e) { set({ status: 'error', error: message(e) }); }
  }, () => {
    if (token === generation) signedOut('실무자 접근 권한을 확인하고 다시 로그인해 주세요.');
  });
}
async function commitStaff(next, token, expected) {
  if (state.mode !== 'staff') throw Error('실무자 계정으로 로그인해 주세요.');
  schoolUser();
  validateStaff(next);
  const ref = staffRef();
  set({ status: 'saving', error: '' });
  try {
    await firebase.runTransaction(cloud, async (tx) => {
      const snap = await tx.get(ref);
      assertSession(token);
      const info = snap.data();
      if ((info?.revision || 0) !== expected)
        throw Error('다른 실무자가 자료를 변경했습니다. 최신 내용을 확인하고 다시 저장해 주세요.');
      await adjustLoans(tx, token, info?.data || staffData(), next);
      tx.set(ref, { version: 1, revision: expected + 1, data: next, updatedAt: firebase.serverTimestamp() });
    });
    assertSession(token);
    if (revision <= expected) {
      revision = expected + 1;
      set({ data: next, status: 'ready', error: '' });
    } else set({ status: 'ready', error: '' });
    return clone(state.data);
  } catch (e) {
    if (generation === token) set({ status: 'error', error: message(e) });
    throw Error(message(e));
  }
}

async function startSchool(user) {
  stopParent();
  loaded = false;
  const token = ++generation;
  set({ status: 'loading', mode: 'none', user: null, data: createInitialData(), error: '', profile: null });
  if (!isTeacher(user)) throw Error('Google 이메일로 로그인해 주세요.');
  const allowed = await firebase.getDocFromServer(firebase.doc(cloud,'teacherAccess',user.email));
  assertSession(token);
  if (!allowed.exists()) throw Error('등록된 강사 이메일만 사용할 수 있습니다.');
  const registeredName = allowed.get('name');
  const name = typeof registeredName === 'string' ? registeredName.trim() : '';
  return readCloud(user, name || user.displayName?.trim() || '강사');
}
async function rejectLogin(err, uid) {
  if (uid && auth.currentUser && auth.currentUser.uid !== uid) return;
  const anon = auth.currentUser?.isAnonymous;
  const error = anon && err?.code?.includes('permission-denied') ? invalidParent : message(err);
  signedOut(error);
  if (auth.currentUser && auth.currentUser.uid === uid) {
    if (anon) await firebase.deleteUser(auth.currentUser).catch(() => {});
    if (auth.currentUser?.uid === uid) await firebase.signOut(auth);
  }
  set({ error });
}

function cloudOwner() {
  if (!isTeacher(auth?.currentUser) || auth.currentUser.uid !== state.user?.uid || state.mode !== 'cloud')
    throw new Error('Google 계정으로 로그인해 주세요.');
  return auth.currentUser.uid;
}
function notificationContext() {
  if (!auth?.currentUser || state.user?.uid !== auth.currentUser.uid) return null;
  if (schoolMode() && loaded) {
    schoolUser();
    return { firebase, cloud, auth, ownerId: auth.currentUser.uid, familyKey: '', staff:state.mode === 'staff' };
  }
  if (
    state.mode === 'parent' && auth.currentUser.isAnonymous && state.profile &&
    /^[a-f0-9]{64}$/.test(linkedFamilyKey) && validInboxId(state.profile.ownerId)
  )
    return { firebase, cloud, auth, ownerId: state.profile.ownerId, familyKey: linkedFamilyKey };
  return null;
}
const inbox = (owner) => firebase.collection(cloud, 'academyOwners', owner, 'inbox');
const publicMessage = ({ familyKey: _key, ...item }) => item;
function fromInbox(doc, owner, key) {
  const item = doc.data();
  if (!item || !validInboxId(doc.id) || item.id !== doc.id || item.ownerId !== owner ||
      (key && (item.familyKey !== key || item.studentId !== state.profile?.studentId))) return null;
  return {
    ...item,
    createdAt: item.createdAt.toDate().toISOString(),
    resolvedAt: item.resolvedAt?.toDate().toISOString() ?? null,
  };
}
function boardRows(snapshot) {
  return snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id }))
    .filter((row) => row.ownerId && validInboxId(row.id));
}
function notifySharedCreation(kind, id, ownerId, token) {
  void import('./push.js').then(({ queuePush }) => {
    if (token === generation && schoolMode() && ownerId === schoolUser())
      return queuePush({ firebase, cloud }, kind, id, ownerId);
  }).catch(() => {});
}

// Publish only confirmed server snapshots. A cached query may have been filled by a
// different account in this tab. Metadata events cover unchanged cache -> server reads.
function watchFeeds(sources, receive, onError) {
  const token = generation, listenerUid = state.user?.uid;
  const stops = [];
  let active = true;
  const stop = () => {
    active = false;
    activeFeeds.delete(stop);
    for (const cancel of stops) cancel();
  };
  const current = () => active && token === generation && listenerUid === auth?.currentUser?.uid;
  const fail = (error) => {
    if (!current()) return;
    stop();
    onError?.(Error(message(error)));
  };
  activeFeeds.add(stop);
  try {
    for (const [name, source] of Object.entries(sources)) {
      stops.push(firebase.onSnapshot(source, { includeMetadataChanges: true }, (snapshot) => {
        if (!current() || snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return;
        receive(name, snapshot);
      }, fail));
    }
  } catch (e) {
    fail(e);
  }
  return stop;
}
function watchMessages(callback, onError) {
  if (state.mode === 'staff') return () => {};
  const context = notificationContext();
  if (!context) return () => {};
  const { ownerId, familyKey: key } = context;
  const path = inbox(ownerId);
  const feed = key ? firebase.query(path, firebase.where('familyKey', '==', key)) : path;
  return watchFeeds({ feed }, (_, snapshot) => {
    const rows = snapshot.docs.map((doc) => fromInbox(doc, ownerId, key))
      .filter(Boolean).map(publicMessage)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
    callback(rows);
  }, onError);
}
function watchParking(callback,onError) {
  const ctx = notificationContext();
  if (!ctx || !(ctx.staff || ctx.familyKey)) return () => {};
  const requests = firebase.collection(cloud,'parkingRequests');
  const source = ctx.staff ? requests : firebase.query(requests,
    firebase.where('scope','==',ctx.ownerId+'~'+state.profile.studentId));
  return watchFeeds({parking:source},(_,snap)=>{
    callback(snap.docs.map(doc => {
      const row=doc.data();
      return {id:doc.id,studentName:row.studentName,plate:row.plate,status:row.status,
        createdAt:row.createdAt.toDate().toISOString(),resolvedAt:row.resolvedAt?.toDate().toISOString()};
    }));
  },onError);
}

function requestParking(plate) {
  return withInboxSession(async ({ownerId,familyKey})=>{
    if (!familyKey || state.mode !== 'parent') throw Error('학부모 계정에서 요청해 주세요.');
    const item = parkingRequest(state.profile,plate,uid());
    const batch = firebase.writeBatch(cloud);
    const createdAt = firebase.serverTimestamp();
    batch.set(firebase.doc(cloud,'parkingRequests',item.id),{...item,createdAt});
    // Only the relay can read the return address. Staff see the request without the family key.
    batch.set(firebase.doc(cloud,'pushJobs','parking_'+item.id),{
      refId:item.id,ownerId:'staff-shared',kind:'parking',familyKey:'',status:'pending',createdAt,
      recipient:{ownerId,familyKey},
    });
    await batch.commit();
    return {id:item.id};
  });
}

function finishParking(id) {
  return withInboxSession(async ({staff})=>{
    if (!staff || !validInboxId(id)) throw Error('실무자 계정에서 요청을 확인해 주세요.');
    const batch = firebase.writeBatch(cloud);
    const resolvedAt = firebase.serverTimestamp();
    batch.update(firebase.doc(cloud,'parkingRequests',id),{
      status:'done',plate:'',resolvedAt,
    });
    batch.set(firebase.doc(cloud,'pushJobs','parkingDone_'+id),{
      refId:id,ownerId:'staff-shared',kind:'parkingDone',familyKey:'',status:'pending',createdAt:resolvedAt,
    });
    await batch.commit();
    return {id};
  });
}

function watchContacts(callback, onError) {
  if (!schoolMode() || !notificationContext()) return () => {};
  const staff = state.mode === 'staff';
  const email = state.user.email;
  const ref = firebase.collection(cloud, 'academyContacts');
  const source = staff ? ref : firebase.query(ref, firebase.where('teacherEmail', '==', email));
  return watchFeeds({ contacts: source }, (_, snapshot) => {
    callback(snapshot.docs.flatMap((doc) => {
      const item = doc.data();
      if (item.id !== doc.id || (!staff && item.teacherEmail !== email)) return [];
      return [{ id: doc.id, body: item.body, teacherEmail: item.teacherEmail, replyTo: item.replyTo || '',
        createdAt: item.createdAt.toDate().toISOString(), outgoing: staff !== (item.sender === 'teacher') }];
    }));
  }, onError);
}
function writeContact(batch, {contact, job}) {
  batch.set(firebase.doc(cloud, 'academyContacts', contact.id), contact);
  batch.set(firebase.doc(cloud, 'pushJobs', job.kind + '_' + contact.id), job);
}
function sendStaffContact(body, replyTo = '') {
  return withInboxSession(async () => {
    const user = {uid: cloudOwner(), email: auth.currentUser.email};
    const id = crypto.randomUUID();
    const batch = firebase.writeBatch(cloud);
    writeContact(batch, staffContact(user, body, id, firebase.serverTimestamp(), replyTo));
    await batch.commit();
    return {id};
  });
}
function sendTeacherContact(teacherId, body, expectedEmail, replyTo = '') {
  return withInboxSession(async ({staff}, token) => {
    if (!staff || state.mode !== 'staff') throw Error('실무자 로그인이 필요합니다.');
    const id = crypto.randomUUID();
    try {
      await firebase.runTransaction(cloud, async (tx) => {
        const directory = await tx.get(staffRef());
        assertSession(token);
        writeContact(tx, teacherContact(directory.data()?.data?.teachers || [],
          teacherId, body, expectedEmail, id, firebase.serverTimestamp(), replyTo));
      });
    } catch (error) {
      if (error.code?.includes('permission-denied'))
        throw Error('연락을 보내지 못했습니다. 선택한 강사의 계정이 학원에 등록되어 있는지 확인해 주세요.');
      throw error;
    }
    return {id};
  });
}
function watchBoard(callback, onError) {
  if (!schoolMode() || !notificationContext()) return () => {};
  const latest = {};
  return watchFeeds({
    posts: firebase.collection(cloud, 'academyNotices'),
    books: firebase.collection(cloud, 'academyLibrary'),
  }, (name, snapshot) => {
    latest[name] = boardRows(snapshot);
    if (latest.posts && latest.books) callback({ ...latest });
  }, onError);
}
function withInboxSession(task) {
  const token = generation;
  return serialize(async () => {
    assertSession(token);
    const ctx = notificationContext();
    if (!ctx) throw Error('로그인 후 이용해 주세요.');
    try {
      const result = await task(ctx, token);
      assertSession(token);
      return publicMessage(result);
    } catch (e) {
      throw Error(message(e));
    }
  });
}
function sendMessage(input) {
  return withInboxSession(async ({ ownerId, familyKey: key }, token) => {
    if (state.mode === 'staff') throw Error('실무자 계정으로 수업 알림을 전송할 수 없습니다.');
    const isParent = Boolean(key);
    if ((input.kind === 'alert') === isParent)
      throw Error('이 계정에서 보낼 수 없는 요청입니다.');
    const studentId = isParent ? state.profile.studentId : input.studentId;
    if (isParent && input.studentId && input.studentId !== studentId)
      throw Error('연결된 학생에게만 요청을 보낼 수 있습니다.');
    const link = key || state.data.students.find((s) => s.id === studentId)?.parentKey;
    if (!/^[a-f0-9]{64}$/.test(link)) throw Error('학생의 학부모 연결을 확인해 주세요.');
    const item = buildMessage(input, { id: uid(), ownerId, familyKey: link, studentId });
    if (isParent) checkBookRequest(state.profile.loans, item);
    const ref = firebase.doc(inbox(ownerId), item.id);
    if (isParent) await firebase.setDoc(ref, { ...item, createdAt: firebase.serverTimestamp() });
    else {
      const lesson = lessonForStaff(state.data, state.user, item, input);
      const batch = firebase.writeBatch(cloud);
      publishLesson(batch, { firebase, cloud }, ref, item, lesson);
      await batch.commit();
    }
    assertSession(token);
    // Prefer the acknowledged timestamp without charging another read. The real-time
    // feed also supplies the server timestamp if the local cache is unavailable.
    const saved = await firebase.getDocFromCache(ref).catch(() => null);
    assertSession(token);
    return saved?.exists() && !saved.metadata.hasPendingWrites ? fromInbox(saved, ownerId, key) || item : item;
  });
}
function resolveMessage(id, decision) {
  return withInboxSession(async ({ ownerId, familyKey: key }, token) => {
    if (state.mode !== 'cloud' || key || !validInboxId(id)) throw Error('강사 계정에서 요청을 확인해 주세요.');
    const ref = firebase.doc(inbox(ownerId), id), workspace = workspaceRef(ownerId);
    const expectedRevision = revision;
    const result = await firebase.runTransaction(cloud, async (tx) => {
      const request = await tx.get(ref);
      assertSession(token);
      const item = fromInbox(request, ownerId);
      if (!item) throw Error('요청을 찾을 수 없습니다.');
      const snapshot = await tx.get(workspace);
      assertSession(token);
      if (!snapshot.exists() || snapshot.data().revision !== expectedRevision)
        throw Error('다른 창에서 기록이 변경되었습니다. 새로고침한 뒤 다시 처리해 주세요.');
      const previous = snapshot.data().data;
      const student = previous.students.find((s) => s.id === item.studentId);
      if (!student?.parentKey || student.parentKey !== item.familyKey)
        throw Error('학부모 연결이 변경되어 이전 요청을 처리할 수 없습니다.');
      const { data, message: updated } = resolveInbox(previous, item, decision);
      const changed = data !== previous;
      if (changed) {
        await adjustLoans(tx, token, previous, data);
        for (const change of familyChanges(ownerId, previous, data))
          tx.set(familyDoc(change.key), change.profile);
        tx.set(workspace, {
          version: 1, revision: expectedRevision + 1, updatedAt: firebase.serverTimestamp(), data,
        });
      }
      tx.update(ref, { status: updated.status, reply: updated.reply, resolvedAt: firebase.serverTimestamp() });
      return { changed, data, updated };
    });
    assertSession(token);
    if (result.changed) {
      revision = expectedRevision + 1;
      set({ data: result.data, status: 'ready', error: '' });
    }
    return result.updated;
  });
}
async function readCloud(user, name) {
  const token = ++generation;
  loaded = false;
  set({
    status: 'loading',
    mode: 'cloud',
    user: { uid: user.uid, email: user.email, name },
    error: '',
    data: createInitialData(),
  });
  try {
    const [snapshot, manager] = await Promise.all([
      starterSnapshot(firebase, cloud, user.uid),
      firebase.getDocFromServer(firebase.doc(cloud, 'staffManagers', user.uid)),
    ]);
    assertSession(token);
    revision = snapshot.exists() ? snapshot.data().revision : 0;
    const data = snapshot.exists() ? validateData(snapshot.data().data) : createInitialData();
    loaded = true;
    set({ data, status: 'ready', error: '', user: { ...state.user, staffManager:manager.exists() } });
  } catch (error) {
    if (token === generation) set({ status: 'error', error: message(error) });
    throw error;
  }
}
async function writeCloud(data, fileChanges = [], token) {
  const owner = cloudOwner(),
    expectedRevision = revision;
  await firebase.runTransaction(cloud, async (transaction) => {
    const ref = workspaceRef(owner),
      snapshot = await transaction.get(ref);
    assertSession(token);
    const currentRevision = snapshot.exists() ? snapshot.data().revision : 0;
    if (currentRevision !== expectedRevision)
      throw new Error('다른 창에서 기록이 변경되었습니다. 이 창을 새로고침한 뒤 다시 입력해 주세요.');
    const previous = snapshot.exists() ? snapshot.data().data : createInitialData();
    await adjustLoans(transaction, token, previous, data);
    for (const change of familyChanges(owner, previous, data)) {
      if (change.remove) transaction.delete(familyDoc(change.key));
      else transaction.set(familyDoc(change.key), change.profile);
    }
    for (const change of staffReportChanges(state.user, previous, data)) {
      const report = firebase.doc(cloud,'staffReports',change.key);
      if (change.remove) transaction.delete(report);
      else transaction.set(report,change.value);
    }
    transaction.set(ref, {
      version: 1,
      revision: currentRevision + 1,
      updatedAt: firebase.serverTimestamp(),
      data,
    });
    for (const change of fileChanges) {
      if (change.remove) {
        transaction.delete(fileRef(owner, change.id));
        for (let i = 0; i < change.chunkCount; i++) transaction.delete(chunkRef(owner, change.id, i));
      } else {
        // The mutable lesson date lives on the workspace attachment. File
        // documents have a separate, fixed schema for download permissions.
        const { id, studentId, name, type, size, createdAt } = change.metadata;
        transaction.set(fileRef(owner, id), {
          id, studentId, name, type, size, createdAt, chunkCount: change.chunks.length,
        });
        change.chunks.forEach((chunk, index) =>
          transaction.set(chunkRef(owner, change.metadata.id, index), {
            index,
            data: firebase.Bytes.fromUint8Array(chunk),
          }),
        );
      }
    }
  });
  assertSession(token);
  revision = expectedRevision + 1;
}
async function commit(data, fileChanges = []) {
  if (!loaded || !['local', 'cloud', 'demo'].includes(state.mode) || !['ready', 'error'].includes(state.status))
    throw new Error('먼저 기록을 정상적으로 불러와 주세요. 로그인하거나 이 기기에서 시작할 수 있습니다.');
  const next = validateData(data),
    previous = clone(state.data),
    token = generation;
  set({ data: next, status: 'saving', error: '' });
  try {
    if (state.mode === 'demo') {
      for (const edit of fileChanges) {
        if (edit.remove) demoFiles.delete(edit.id);
        else demoFiles.set(edit.metadata.id, new Blob(edit.chunks, { type: edit.metadata.type }));
      }
    } else if (state.mode === 'local')
      await localWrite(
        next,
        fileChanges.map((change) =>
          change.remove
            ? change
            : { id: change.metadata.id, blob: new Blob(change.chunks, { type: change.metadata.type }) },
        ),
      );
    else await writeCloud(next, fileChanges, token);
    assertSession(token);
    set({ status: 'ready', error: '' });
    return clone(next);
  } catch (error) {
    if (token === generation) set({ data: previous, status: 'error', error: message(error) });
    throw new Error(message(error));
  }
}
async function readAttachment(metadata, familyOwner) {
  if (state.mode === 'demo') {
    const file = demoFiles.get(metadata.id);
    if (!file) throw Error('미리보기 파일이 없습니다.');
    return file;
  }
  if (state.mode === 'local') {
    const blob = await localRead('files', metadata.id);
    if (!blob) throw new Error('이 기기에서 원본 파일을 찾을 수 없습니다.');
    return blob;
  }
  const owner = familyOwner || cloudOwner(),
    count = Math.ceil(metadata.size / CHUNK_SIZE),
    chunks = [];
  for (let i = 0; i < count; i++) {
    const snapshot = await firebase.getDocFromServer(chunkRef(owner, metadata.id, i));
    if (!snapshot.exists()) throw new Error('원본 파일의 일부를 찾을 수 없습니다.');
    chunks.push(snapshot.data().data.toUint8Array());
  }
  const blob = new Blob(chunks, { type: metadata.type });
  if (blob.size !== metadata.size)
    throw new Error('원본 파일 크기가 일치하지 않습니다. 백업 파일을 확인해 주세요.');
  return blob;
}
function download(blob, filename) {
  const url = URL.createObjectURL(blob),
    link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function withVault(action, write = false) {
  if (!loaded) throw Error('강사 로그인이 필요합니다.');
  const token = generation;
  const preview = previewOnly && ['demo', 'local'].includes(state.mode) ? previewVault : null;
  const owner = preview ? null : cloudOwner();
  const check = () => {
    assertSession(token);
    if (!preview && cloudOwner() !== owner) throw Error('강사 계정이 변경되었습니다.');
  };
  const run = async () => {
    check();
    const result = await action(privateVault({ firebase, cloud, owner, preview, check }), check);
    check();
    return result;
  };
  try {
    return await (write ? serialize(run) : run());
  } catch (error) {
    throw Error(message(error));
  }
}
export const store = {
  listVault: () => withVault((vault) => vault.list()),
  addVaultFile: (file) => withVault((vault) => vault.add(file), true),
  removeVaultFile: (id) => withVault((vault) => vault.remove(id), true),
  downloadVaultFile: (id) => withVault(async (vault, check) => {
    const { blob, name } = await vault.download(id);
    check();
    download(blob, name);
    return blob;
  }),
  notificationContext,
  watchMessages,
  watchParking,
  requestParking,
  finishParking,
  watchContacts,
  sendTeacherContact,
  sendStaffContact,
  watchBoard,
  watchCatalog,
  saveBooks,
  watchLessons(callback, onError) {
    schoolUser();
    if (state.mode !== 'staff') throw Error('실무자 로그인이 필요합니다.');
    let lessons, published;
    return watchFeeds({
      lessons:firebase.collection(cloud, 'staffLessons'),
      published:firebase.collection(cloud, 'staffReports'),
    }, (source, snap) => {
      if (source === 'published') published = snap.docs.flatMap(readStaffPublication);
      else lessons = snap.docs.map((doc) => {
        const row = doc.data();
        return { ...row, id:doc.id, createdAt:row.createdAt.toDate().toISOString() };
      });
      if (lessons && published) callback(lessons,published);
    }, onError);
  },
  async downloadLessonFile(row, file, preview = false) {
    schoolUser();
    const token = generation;
    if (state.mode !== 'staff' || !row.attachments.some((item)=>item.id === file.id))
      throw Error('이 수업에 공유된 첨삭을 선택해 주세요.');
    try {
      const blob = await readAttachment(file, row.ownerId);
      assertSession(token);
      if (preview) return blob;
      download(blob, file.name);
    } catch { throw Error('첨삭을 열 수 없습니다. 원본과 공유 상태를 확인해 주세요.'); }
  },
  sendMessage,
  resolveMessage,
  get snapshot() {
    return { ...state, canWrite: loaded && ['ready', 'error'].includes(state.status), data: clone(state.data) };
  },
  subscribe(listener) {
    listeners.add(listener);
    listener(store.snapshot);
    return () => listeners.delete(listener);
  },
  async init({ loginFirst = false } = {}) {
    lockOnLaunch = loginFirst;
    if (previewOnly && globalThis.location && new URLSearchParams(globalThis.location.search).get('preview') === '1') {
      stopParent();
      generation++;
      loaded = true;
      demoFiles.clear();
      previewVault.clear();
      set({ mode: 'demo', status: 'ready', user: null, profile: null, data: demoData(), error: '' });
      return;
    }
    if (selectedLocal) return store.useLocal();
    set({ status: 'loading', error: '' });
    try {
      const [,parentSaved] = await Promise.all([loadSDK(),hasDevices()]);
      state = {...state,parentSaved};
      if (authSubscription) authSubscription();
      authSubscription = firebase.onAuthStateChanged(auth, async (user) => {
        if (loginPending || selectedLocal) return;
        if (lockOnLaunch) {
          signedOut();
          return;
        }
        if (!user) {
          signedOut(state.error);
          return;
        }
        if (state.user?.uid === user.uid && state.status === 'ready') return;
        try {
          if (user.isAnonymous) {
            const grant = await firebase.getDocFromServer(staffSession(user.uid));
            if (auth.currentUser?.uid !== user.uid || loginPending) return;
            if (grant.exists()) {
              stopParent();
              await readStaff(user, ++generation, grant.data().issuedAt.toMillis());
            } else await readFamily(user);
          } else await startSchool(user);
        } catch (e) {
          if (auth.currentUser?.uid === user.uid) await rejectLogin(e, user.uid);
        }
      });
    } catch (e) {
      if (!selectedLocal) signedOut('로그인 서비스를 불러오지 못했습니다. 네트워크를 확인해 주세요.');
    }
  },
  async replaceEntry(value) {
    cloudOwner();
    if (!state.user.staffManager) throw Error('입력어를 변경할 수 없습니다.');
    const token = generation;
    const config = await newGate(value);
    assertSession(token);
    await firebase.updateDoc(firebase.doc(cloud, 'staffGate', 'main'),
      {...config, changedAt: firebase.serverTimestamp()});
  },
  async loginStaff(value) {
    if (queued || loginPending || state.mode !== 'none') return;
    loginPending = true;
    signedOut();
    const token = generation;
    set({status:'loading'});
    let uid;
    try {
      const proof = await entryProof(value);
      await loadSDK();
      await prepareRole('staff');
      const {user} = await firebase.signInAnonymously(auth);
      uid = user.uid;
      const idToken = await user.getIdToken();
      const response = await fetch('https://munsayu-office.munsayu-academy.workers.dev/entry', {
        method:'POST', headers:{'Content-Type':'application/json'}, cache:'no-store', credentials:'omit',
        redirect:'error', referrerPolicy:'no-referrer', body:JSON.stringify({proof,idToken}),
        signal:AbortSignal.timeout(20000),
      });
      if (response.status === 429) throw Error('잠시 후 다시 입력해 주세요.');
      if (response.status === 403) throw Error('실무자 입력어를 확인해 주세요.');
      if (!response.ok) throw Error('입력어를 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.');
      const grant = await firebase.getDocFromServer(staffSession(uid));
      assertSession(token);
      await readStaff(user, token, grant.data()?.issuedAt?.toMillis());
      lockOnLaunch = false;
    } catch (e) {
      if (token !== generation) return;
      if (uid && auth.currentUser?.uid === uid) {
        await finishCleanup(firebase.deleteDoc(staffSession(uid)));
        await finishCleanup(firebase.deleteUser(auth.currentUser));
        if (auth.currentUser?.uid === uid) await firebase.signOut(auth);
      }
      signedOut(e.code || e.name !== 'Error' ? '실무자 로그인에 실패했습니다. 연결을 확인해 주세요.' : e.message);
    } finally {
      loginPending = false;
    }
  },
  async login() {
    if (queued || loginPending) return;
    loginPending = true;
    try {
      await loadSDK();
      const provider = new firebase.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const { user } = await firebase.signInWithPopup(auth, provider);
      selectedLocal = false;
      sessionStorage.removeItem('munhae-sayu-local');
      await startSchool(user);
      lockOnLaunch = false;
    } catch (e) {
      if (auth) await rejectLogin(e, auth.currentUser?.uid);
      else signedOut(message(e));
    } finally {
      loginPending = false;
    }
  },
  async loginParent(phone, code, remember = true) {
    if (queued || loginPending || state.mode !== 'none') return;
    const saved = code == null ? await deviceLogin(phone) : null;
    if (code == null && !saved) {
      throw Object.assign(Error('이 기기에 등록되지 않은 번호입니다. 처음 한 번 연결 코드를 입력해 주세요.'),{needsCode:true});
    }
    const key = saved ? saved.link : await familyKey(phone, code);
    if (queued || loginPending || state.mode !== 'none') return;
    loginPending = true;
    try {
      set({status:'loading', error:''});
      await loadSDK();
      await prepareRole('parent');
      const {user} = await firebase.signInAnonymously(auth);
      if (!saved && !remember) await firebase.setPersistence(auth, firebase.browserSessionPersistence);
      else await firebase.setPersistence(auth, firebase.browserLocalPersistence);
      await firebase.setDoc(sessionDoc(user.uid), {key});
      await readFamily(user, key, saved ? {id:saved.id} : {phone,remember});
      lockOnLaunch = false;
    } catch (e) {
      const revoked = saved && (e.code?.includes('permission-denied') || e.message === invalidParent);
      if (revoked) {
        await saveParkingPlate(saved.link, '').catch(()=>{});
        await forgetDevice(saved.id).catch(()=>{});
        state = {...state,parentSaved:await hasDevices()};
      }
      if (auth) await rejectLogin(e, auth.currentUser?.uid);
      else signedOut(message(e));
      if (revoked) throw Object.assign(Error('이전 연결이 만료되었습니다. 새 연결 코드를 입력해 주세요.'),{needsCode:true});
    } finally {
      loginPending = false;
    }
  },
  async clearParentDevices() {
    if (loginPending || state.mode !== 'none') return;
    await clearDevices();
    set({parentSaved:false, error:''});
    const user = auth?.currentUser;
    if (!user?.isAnonymous) return;
    const session = await firebase.getDocFromServer(sessionDoc(user.uid));
    if (session.exists() && auth.currentUser?.uid === user.uid) {
      await store.logout(()=>disablePush({auth,cloud,firebase}));
    }
  },
  async borrowTitles() {
    if (state.mode === 'demo') return publicTitles(catalogSnapshot(null).books);
    const token = generation;
    if (state.mode !== 'parent' || !notificationContext()?.familyKey) throw Error('학부모 로그인이 필요합니다.');
    const snap = await firebase.getDocFromServer(titlesRef());
    assertSession(token);
    const titles = snap.data()?.titles;
    if (!Array.isArray(titles) || titles.some(t=>typeof t !== 'string' || !t.trim() || t.length>300))
      throw Error('도서 목록을 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.');
    return titles.map(t=>t.trim());
  },
  async logout(disconnect) {
    if (queued) throw Error('저장이 끝난 뒤 로그아웃해 주세요.');
    const user = auth?.currentUser;
    selectedLocal = false;
    sessionStorage.removeItem('munhae-sayu-local');
    const cleanup = [];
    if (disconnect) cleanup.push(disconnect());
    // Clear the private view immediately, even on a disconnected device.
    signedOut();
    if (user?.isAnonymous) {
      cleanup.push(firebase.deleteDoc(sessionDoc(user.uid)), firebase.deleteDoc(staffSession(user.uid)));
    }
    if (cleanup.length) await finishCleanup(Promise.allSettled(cleanup));
    if (user?.isAnonymous && auth.currentUser?.uid === user.uid)
      await finishCleanup(firebase.deleteUser(user));
    if (user && auth.currentUser?.uid === user.uid) await firebase.signOut(auth);
  },
  async familyAttachment(id) {
    const token = generation,
      profile = state.profile;
    if (state.mode !== 'parent' || !profile || !auth?.currentUser?.isAnonymous)
      throw Error('학부모 로그인이 필요합니다.');
    const metadata = profile.attachments.find((file) => file.id === id);
    if (!metadata || metadata.size > MAX_FILE_SIZE) throw Error('첨삭 파일을 확인해 주세요.');
    const blob = await readAttachment(metadata, profile.ownerId);
    assertSession(token);
    download(blob, metadata.name);
  },
  async useLocal() {
    if (!previewOnly) throw Error('본인 Google 계정으로 로그인해 주세요.');
    if (queued) throw new Error('저장이 끝난 뒤 사용 모드를 바꿔 주세요.');
    stopParent();
    const token = ++generation;
    loaded = false;
    selectedLocal = true;
    sessionStorage.setItem('munhae-sayu-local', 'yes');
    set({ status: 'loading', mode: 'local', user: null, data: createInitialData(), error: '' });
    try {
      const saved = await localRead('workspace', 'main');
      assertSession(token);
      const data = saved?.data || saved;
      localRevision = saved?.revision || 0;
      const checked = data ? validateData(data) : createInitialData();
      loaded = true;
      set({ data: checked, status: 'ready' });
    } catch (error) {
      if (token === generation) set({ status: 'error', error: message(error) });
      throw error;
    }
  },
  save(data) {
    if (queued) return Promise.reject(new Error('저장 중입니다. 완료된 뒤 다시 변경해 주세요.'));
    const token = generation,
      next = clone(data),
      expected = revision;
    return serialize(() => {
      assertSession(token);
      if (state.mode === 'staff') return commitStaff(next, token, expected);
      return commit(next);
    });
  },
  attach(file, studentId, lessonDate) {
    const token = generation;
    return serialize(async () => {
      const type = attachmentType(file),
        bytes = new Uint8Array(await file.arrayBuffer());
      assertAttachmentSignature(type, bytes);
      assertSession(token);
      const metadata = {
        id: uid(),
        studentId,
        ...(lessonDate !== undefined ? { lessonDate } : {}),
        name: file.name,
        type,
        size: file.size,
        createdAt: new Date().toISOString(),
      };
      const chunks = [];
      for (let i = 0; i < bytes.length; i += CHUNK_SIZE) chunks.push(bytes.slice(i, i + CHUNK_SIZE));
      const data = clone(state.data);
      data.attachments.push(metadata);
      await commit(data, [{ metadata, chunks }]);
      return metadata;
    });
  },
  async openAttachment(id) {
    const token = generation;
    const metadata = state.data.attachments.find((file) => file.id === id);
    if (!metadata) throw new Error('파일을 찾을 수 없습니다.');
    const blob = await readAttachment(metadata);
    assertSession(token);
    download(blob, metadata.name);
    return blob;
  },
  removeAttachment(id) {
    return serialize(async () => {
      const metadata = state.data.attachments.find((file) => file.id === id);
      if (!metadata) throw new Error('파일을 찾을 수 없습니다.');
      const data = clone(state.data);
      data.attachments = data.attachments.filter((file) => file.id !== id);
      await commit(data, [{ id, remove: true, chunkCount: Math.ceil(metadata.size / CHUNK_SIZE) }]);
    });
  },
  async getBoard(collectionName) {
    if (!['academyLibrary', 'academyNotices'].includes(collectionName)) throw Error('잘못된 게시판입니다.');
    const token = generation;
    schoolUser();
    try {
      const results = await firebase.getDocsFromServer(firebase.collection(cloud, collectionName));
      assertSession(token);
      return boardRows(results);
    } catch (e) {
      throw Error(message(e));
    }
  },
  async savePost(p, { created = false } = {}) {
    const token = generation,
      ownerId = schoolUser();
    if (p.ownerId && p.ownerId !== ownerId) throw Error('작성자만 수정할 수 있습니다.');
    const { id, title, body, kind, amount, status, pinned, dueDate, createdAt } = p;
    try {
      await firebase.setDoc(firebase.doc(cloud, 'academyNotices', id), {
        id,
        ownerId,
        title,
        body,
        kind,
        amount,
        status,
        pinned,
        dueDate,
        createdAt,
      });
      assertSession(token);
      if (created) notifySharedCreation('post', id, ownerId, token);
    } catch (e) {
      throw Error(message(e));
    }
  },
  async deletePost(post) {
    if (post.ownerId !== schoolUser()) throw Error('작성자만 삭제할 수 있습니다.');
    await firebase.deleteDoc(firebase.doc(cloud, 'academyNotices', post.id));
  },
  async shareBook(file) {
    const token = generation,
      ownerId = schoolUser(),
      type = attachmentType(file);
    if (type !== 'application/pdf') throw Error('PDF만 등록할 수 있습니다.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    assertSession(token);
    assertAttachmentSignature(type, bytes);
    const id = uid(),
      size = file.size,
      chunkCount = Math.ceil(size / CHUNK_SIZE);
    const batch = firebase.writeBatch(cloud);
    batch.set(firebase.doc(cloud, 'academyLibrary', id), {
      ownerId,
      id,
      name: file.name,
      size,
      type,
      createdAt: new Date().toISOString(),
      chunkCount,
    });
    for (let index = 0; index < chunkCount; index++) {
      batch.set(bookChunk(id, index), {
        index,
        data: firebase.Bytes.fromUint8Array(bytes.slice(index * CHUNK_SIZE, (index + 1) * CHUNK_SIZE)),
      });
    }
    try {
      await batch.commit();
      assertSession(token);
      notifySharedCreation('book', id, ownerId, token);
    } catch (e) {
      throw Error(message(e));
    }
  },
  async removeBook(book) {
    if (book.ownerId !== schoolUser()) throw Error('등록한 사람만 삭제할 수 있습니다.');
    const batch = firebase.writeBatch(cloud);
    for (let i = 0; i < book.chunkCount; i++) batch.delete(bookChunk(book.id, i));
    batch.delete(firebase.doc(cloud, 'academyLibrary', book.id));
    await batch.commit();
  },
  async downloadBook(book) {
    const token = generation;
    schoolUser();
    if (
      !book ||
      book.type !== 'application/pdf' ||
      book.size > MAX_FILE_SIZE ||
      book.chunkCount !== Math.ceil(book.size / CHUNK_SIZE)
    )
      throw Error('잘못된 파일 정보입니다.');
    const parts = await Promise.all(
      Array.from({ length: book.chunkCount }, async (_, i) => {
        const doc = await firebase.getDocFromServer(bookChunk(book.id, i));
        assertSession(token);
        if (!doc.exists() || doc.data().index !== i) throw Error('파일이 완전하지 않습니다.');
        return doc.data().data.toUint8Array();
      }),
    );
    const blob = new Blob(parts, { type: 'application/pdf' });
    if (blob.size !== book.size) throw Error('교재 크기가 일치하지 않습니다.');
    assertAttachmentSignature(book.type, new Uint8Array(await blob.slice(0, 32).arrayBuffer()));
    assertSession(token);
    download(blob, book.name);
  },
  async exportBackup() {
    await operations.catch(() => {});
    if (!['local', 'cloud'].includes(state.mode)) throw new Error('먼저 기록을 열어 주세요.');
    const token = generation,
      data = clone(state.data),
      files = [];
    for (const metadata of data.attachments) {
      const blob = await readAttachment(metadata),
        bytes = new Uint8Array(await blob.arrayBuffer());
      assertSession(token);
      let binary = '';
      for (let offset = 0; offset < bytes.length; offset += 32768)
        binary += String.fromCharCode(...bytes.subarray(offset, offset + 32768));
      files.push({ id: metadata.id, base64: btoa(binary) });
    }
    const backup = {
      format: 'munhae-sayu-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      data,
      files,
    };
    download(
      new Blob([JSON.stringify(backup)], { type: 'application/json' }),
      `문해와사유-백업-${new Date().toISOString().slice(0, 10)}.json`,
    );
    return backup;
  },
  importBackup(file) {
    return serialize(async () => {
      if (file.size > 115 * 1024 * 1024) throw new Error('백업 파일이 너무 큽니다.');
      const backup = JSON.parse(await file.text());
      if (backup.format !== 'munhae-sayu-backup' || backup.version !== 1 || !Array.isArray(backup.files))
        throw new Error('문해와 사유 백업 파일을 선택해 주세요.');
      const data = validateData(backup.data),
        fileMap = new Map(backup.files.map((item) => [item.id, item]));
      if (backup.files.length !== data.attachments.length || fileMap.size !== backup.files.length)
        throw new Error('백업의 첨부 파일 목록이 올바르지 않습니다.');
      if (state.mode !== 'local')
        throw new Error('백업 복원은 이 기기 모드에서 가능합니다. 먼저 이 기기에서 시작을 눌러 주세요.');
      const changes = [];
      for (const old of state.data.attachments) changes.push({ id: old.id, remove: true });
      for (const metadata of data.attachments) {
        const encoded = fileMap.get(metadata.id)?.base64;
        if (typeof encoded !== 'string' || encoded.length > MAX_FILE_SIZE * 1.34 + 8)
          throw new Error('백업 파일 원본이 올바르지 않습니다.');
        const binary = atob(encoded),
          bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
        if (bytes.length !== metadata.size) throw new Error('백업 파일 크기가 일치하지 않습니다.');
        assertAttachmentSignature(metadata.type, bytes);
        const chunks = [];
        for (let i = 0; i < bytes.length; i += CHUNK_SIZE) chunks.push(bytes.slice(i, i + CHUNK_SIZE));
        changes.push({ metadata, chunks });
      }
      return commit(data, changes);
    });
  },
};
