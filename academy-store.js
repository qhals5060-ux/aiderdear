import { demoData } from './academy-demo.js';
import { familyKey, familyChanges } from './family-data.js';
import { buildMessage, checkBookRequest, resolveInbox, validInboxId } from './communication.js';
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
function stopParent() {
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
  generation++;
  revision = 0;
  loaded = false;
  set({ status: 'signed-out', mode: 'none', error, user: null, data: createInitialData(), profile: null });
}
function checkLibraryAccess() {
  if (
    state.mode === 'parent' &&
    state.profile &&
    auth?.currentUser?.isAnonymous &&
    state.user?.uid === auth.currentUser.uid
  )
    return;
  cloudOwner();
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
async function readFamily(user, key) {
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
  linkedFamilyKey = key;
  set({ user: { uid: user.uid }, mode: 'parent', status: 'ready', profile: first.data(), error: '' });
  const lostAccess = async () => {
    if (token !== generation) return;
    signedOut('학부모 연결이 해제되었습니다. 새 연결 코드를 발급받아 주세요.');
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
async function startTeacher(user) {
  stopParent();
  loaded = false;
  const token = ++generation;
  set({ status: 'loading', mode: 'none', user: null, data: createInitialData(), error: '', profile: null });
  if (!isTeacher(user)) throw Error('Google 이메일로 로그인해 주세요.');
  const allowed = await firebase.getDocFromServer(firebase.doc(cloud, 'teacherAccess', user.email));
  assertSession(token);
  if (!allowed.exists()) throw Error('등록된 강사 이메일만 사용할 수 있습니다.');
  await readCloud(user);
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
  if (state.mode === 'cloud' && loaded && isTeacher(auth.currentUser))
    return { firebase, cloud, auth, ownerId: cloudOwner(), familyKey: '' };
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
    if (token === generation && ownerId === auth?.currentUser?.uid)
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
function watchBoard(callback, onError) {
  if (state.mode !== 'cloud' || !notificationContext()) return () => {};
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
    await firebase.setDoc(ref, { ...item, createdAt: firebase.serverTimestamp() });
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
    if (key || !validInboxId(id)) throw Error('강사 계정에서 요청을 확인해 주세요.');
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
async function readCloud(user) {
  const token = ++generation;
  loaded = false;
  set({
    status: 'loading',
    mode: 'cloud',
    user: { uid: user.uid, email: user.email, name: user.displayName || '강사' },
    error: '',
    data: createInitialData(),
  });
  try {
    const snapshot = await firebase.getDocFromServer(workspaceRef(user.uid));
    assertSession(token);
    revision = snapshot.exists() ? snapshot.data().revision : 0;
    const data = snapshot.exists() ? validateData(snapshot.data().data) : createInitialData();
    loaded = true;
    set({ data, status: 'ready', error: '' });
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
    for (const change of familyChanges(owner, previous, data)) {
      if (change.remove) transaction.delete(familyDoc(change.key));
      else transaction.set(familyDoc(change.key), change.profile);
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
        transaction.set(fileRef(owner, change.metadata.id), {
          ...change.metadata,
          chunkCount: change.chunks.length,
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
export const store = {
  notificationContext,
  watchMessages,
  watchBoard,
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
  async init() {
    if (globalThis.location && new URLSearchParams(globalThis.location.search).get('preview') === '1') {
      stopParent();
      generation++;
      loaded = true;
      demoFiles.clear();
      set({ mode: 'demo', status: 'ready', user: null, profile: null, data: demoData(), error: '' });
      return;
    }
    if (selectedLocal) return store.useLocal();
    set({ status: 'loading', error: '' });
    try {
      await loadSDK();
      if (authSubscription) authSubscription();
      authSubscription = firebase.onAuthStateChanged(auth, async (user) => {
        if (loginPending || selectedLocal) return;
        if (!user) {
          signedOut(state.error);
          return;
        }
        if (state.user?.uid === user.uid && state.status === 'ready') return;
        try {
          if (user.isAnonymous) await readFamily(user);
          else await startTeacher(user);
        } catch (e) {
          if (auth.currentUser?.uid === user.uid) await rejectLogin(e, user.uid);
        }
      });
    } catch (e) {
      if (!selectedLocal) signedOut('로그인 서비스를 불러오지 못했습니다. 네트워크를 확인해 주세요.');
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
      await startTeacher(user);
    } catch (e) {
      if (auth) await rejectLogin(e, auth.currentUser?.uid);
      else signedOut(message(e));
    } finally {
      loginPending = false;
    }
  },
  async loginParent(phone, code) {
    if (queued || loginPending) return;
    const key = await familyKey(phone, code);
    if (loginPending) return;
    loginPending = true;
    try {
      set({ status: 'loading', error: '' });
      await loadSDK();
      if (auth.currentUser && !auth.currentUser.isAnonymous)
        throw Error('먼저 강사 계정에서 로그아웃해 주세요.');
      const { user } = await firebase.signInAnonymously(auth);
      await firebase.setDoc(sessionDoc(user.uid), { key });
      await readFamily(user, key);
    } catch (e) {
      if (auth) await rejectLogin(e, auth.currentUser?.uid);
      else signedOut(message(e));
    } finally {
      loginPending = false;
    }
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
      cleanup.push(firebase.deleteDoc(sessionDoc(user.uid)));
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
      next = clone(data);
    return serialize(() => {
      assertSession(token);
      return commit(next);
    });
  },
  attach(file, studentId) {
    const token = generation;
    return serialize(async () => {
      const type = attachmentType(file),
        bytes = new Uint8Array(await file.arrayBuffer());
      assertAttachmentSignature(type, bytes);
      assertSession(token);
      const metadata = {
        id: uid(),
        studentId,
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
    if (collectionName === 'academyLibrary') checkLibraryAccess();
    else cloudOwner();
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
      ownerId = cloudOwner();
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
    if (post.ownerId !== cloudOwner()) throw Error('작성자만 삭제할 수 있습니다.');
    await firebase.deleteDoc(firebase.doc(cloud, 'academyNotices', post.id));
  },
  async shareBook(file) {
    const token = generation,
      ownerId = cloudOwner(),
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
    if (book.ownerId !== cloudOwner()) throw Error('등록한 사람만 삭제할 수 있습니다.');
    const batch = firebase.writeBatch(cloud);
    for (let i = 0; i < book.chunkCount; i++) batch.delete(bookChunk(book.id, i));
    batch.delete(firebase.doc(cloud, 'academyLibrary', book.id));
    await batch.commit();
  },
  async downloadBook(book) {
    const token = generation;
    checkLibraryAccess();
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
