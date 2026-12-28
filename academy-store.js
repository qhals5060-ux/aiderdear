import {OWNER_EMAIL, MAX_FILE_SIZE, CHUNK_SIZE, clone, createInitialData, validateData, attachmentType, assertAttachmentSignature, isOwner, uid} from './academy-domain.js';

// Spark Firestore only. No billable Storage, Functions, payment, email/SMS,
// AI, polling, or subscription integrations are used by this application.
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyALzfkvB9MscSFBxz6I4mtHtCmx1G5bdaw',
  authDomain: 'aiderdear-1bbca.firebaseapp.com', projectId: 'aiderdear-1bbca',
  messagingSenderId: '272602158936', appId: '1:272602158936:web:4b516691f374849a52772d',
};
const DB_NAME = 'munhae-sayu-academy-v1';
const listeners = new Set();
let state = {data: createInitialData(), status: 'signed-out', user: null, error: '', mode: 'none'};
let sdkPromise, firebase, auth, cloud, localDB, revision = 0, localRevision = 0, generation = 0;
let operations = Promise.resolve(), queued = 0, authSubscription, loaded = false, loginPending = false;
let selectedLocal = sessionStorage.getItem('munhae-sayu-local') === 'yes';
const emit = () => { for (const listener of listeners) listener({...state, canWrite: loaded && ['ready', 'error'].includes(state.status), data: clone(state.data)}); };
const set = patch => { state = {...state, ...patch}; emit(); };
const assertSession = token => { if (token !== generation) throw new Error('사용 모드가 변경되었습니다. 다시 시도해 주세요.'); };
function message(error) {
  const code = error?.code || '';
  if (code.includes('permission-denied')) return '접근 권한이 없습니다. 원장 계정과 학원용 Firestore 규칙이 배포되었는지 확인해 주세요.';
  if (code.includes('resource-exhausted')) return '무료 사용량 한도에 도달했습니다. 자동 결제되지 않습니다. 사용량이 초기화된 뒤 다시 저장해 주세요.';
  if (code.includes('unavailable') || code.includes('network-request-failed')) return '네트워크에 연결할 수 없습니다. 저장되지 않은 변경은 다시 입력해 주세요.';
  if (code.includes('popup-closed-by-user') || code.includes('cancelled-popup-request')) return '로그인이 취소되었습니다.';
  if (code.includes('popup-blocked')) return '로그인 팝업이 차단되었습니다. 브라우저에서 팝업을 허용한 뒤 다시 시도해 주세요.';
  return error?.message || '저장하지 못했습니다. 다시 시도해 주세요.';
}
function serialize(task) {
  queued++;
  const result = operations.catch(() => {}).then(task);
  operations = result.finally(() => { queued--; }); operations.catch(() => {});
  return result;
}
async function db() {
  if (localDB) return localDB;
  localDB = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => { request.result.createObjectStore('workspace'); request.result.createObjectStore('files'); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('이 브라우저에서 로컬 저장소를 열 수 없습니다.'));
  });
  return localDB;
}
async function localRead(storeName, key) {
  const database = await db();
  return new Promise((resolve, reject) => {
    const request = database.transaction(storeName).objectStore(storeName).get(key);
    request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
  });
}
async function localWrite(data, fileChanges = []) {
  const database = await db();
  await new Promise((resolve, reject) => {
    const transaction = database.transaction(['workspace', 'files'], 'readwrite');
    let conflict;
    const workspace = transaction.objectStore('workspace'), request = workspace.get('main');
    request.onsuccess = () => {
      const persisted = request.result;
      const persistedRevision = persisted?.revision || 0;
      if (persistedRevision !== localRevision) {
        conflict = new Error('다른 창에서 이 기기의 기록이 변경되었습니다. 새로고침한 뒤 다시 입력해 주세요.');
        transaction.abort(); return;
      }
      workspace.put({revision: localRevision + 1, data}, 'main');
      for (const change of fileChanges) { const files = transaction.objectStore('files'); if (change.remove) files.delete(change.id); else files.put(change.blob, change.id); }
    };
    transaction.oncomplete = () => { localRevision++; resolve(); }; transaction.onerror = () => reject(transaction.error); transaction.onabort = () => reject(conflict || transaction.error || new Error('로컬 저장이 취소되었습니다.'));
  });
}
async function loadSDK() {
  if (!sdkPromise) sdkPromise = Promise.all([
    import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js'),
    import('https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js'),
  ]).then(([appSDK, authSDK, fireSDK]) => {
    const app = appSDK.getApps().length ? appSDK.getApp() : appSDK.initializeApp(FIREBASE_CONFIG);
    firebase = {...authSDK, ...fireSDK}; auth = authSDK.getAuth(app); auth.languageCode = 'ko'; cloud = fireSDK.getFirestore(app);
    return firebase;
  }).catch(error => { sdkPromise = undefined; throw error; });
  return sdkPromise;
}
const workspaceRef = owner => firebase.doc(cloud, 'academyOwners', owner, 'workspace', 'main');
const fileRef = (owner, id) => firebase.doc(cloud, 'academyOwners', owner, 'files', id);
const chunkRef = (owner, id, index) => firebase.doc(cloud, 'academyOwners', owner, 'files', id, 'chunks', String(index).padStart(3, '0'));
function cloudOwner() {
  if (!isOwner(auth?.currentUser) || state.mode !== 'cloud') throw new Error('확인된 원장 계정으로 로그인해 주세요.');
  return auth.currentUser.uid;
}
async function readCloud(user) {
  const token = ++generation;
  loaded = false;
  set({status: 'loading', mode: 'cloud', user: {uid: user.uid, email: user.email, name: user.displayName || '원장'}, error: '', data: createInitialData()});
  try {
    const snapshot = await firebase.getDoc(workspaceRef(user.uid)); assertSession(token);
    revision = snapshot.exists() ? snapshot.data().revision : 0;
    const data = snapshot.exists() ? validateData(snapshot.data().data) : createInitialData();
    loaded = true; set({data, status: 'ready', error: ''});
  } catch (error) { if (token === generation) set({status: 'error', error: message(error)}); throw error; }
}
async function writeCloud(data, fileChanges = [], token) {
  const owner = cloudOwner(), expectedRevision = revision;
  await firebase.runTransaction(cloud, async transaction => {
    const ref = workspaceRef(owner), snapshot = await transaction.get(ref); assertSession(token);
    const currentRevision = snapshot.exists() ? snapshot.data().revision : 0;
    if (currentRevision !== expectedRevision) throw new Error('다른 창에서 기록이 변경되었습니다. 이 창을 새로고침한 뒤 다시 입력해 주세요.');
    transaction.set(ref, {version: 1, revision: currentRevision + 1, updatedAt: firebase.serverTimestamp(), data});
    for (const change of fileChanges) {
      if (change.remove) { transaction.delete(fileRef(owner, change.id)); for (let i = 0; i < change.chunkCount; i++) transaction.delete(chunkRef(owner, change.id, i)); }
      else {
        transaction.set(fileRef(owner, change.metadata.id), {...change.metadata, chunkCount: change.chunks.length});
        change.chunks.forEach((chunk, index) => transaction.set(chunkRef(owner, change.metadata.id, index), {index, data: firebase.Bytes.fromUint8Array(chunk)}));
      }
    }
  });
  assertSession(token); revision = expectedRevision + 1;
}
async function commit(data, fileChanges = []) {
  if (!loaded || !['local', 'cloud'].includes(state.mode) || !['ready', 'error'].includes(state.status)) throw new Error('먼저 기록을 정상적으로 불러와 주세요. 로그인하거나 이 기기에서 시작할 수 있습니다.');
  const next = validateData(data), previous = clone(state.data), token = generation;
  set({data: next, status: 'saving', error: ''});
  try {
    if (state.mode === 'local') await localWrite(next, fileChanges.map(change => change.remove ? change : ({id: change.metadata.id, blob: new Blob(change.chunks, {type: change.metadata.type})})));
    else await writeCloud(next, fileChanges, token);
    assertSession(token); set({status: 'ready', error: ''}); return clone(next);
  } catch (error) {
    if (token === generation) set({data: previous, status: 'error', error: message(error)});
    throw new Error(message(error));
  }
}
async function readAttachment(metadata) {
  if (state.mode === 'local') { const blob = await localRead('files', metadata.id); if (!blob) throw new Error('이 기기에서 원본 파일을 찾을 수 없습니다.'); return blob; }
  const owner = cloudOwner(), count = Math.ceil(metadata.size / CHUNK_SIZE), chunks = [];
  for (let i = 0; i < count; i++) { const snapshot = await firebase.getDoc(chunkRef(owner, metadata.id, i)); if (!snapshot.exists()) throw new Error('원본 파일의 일부를 찾을 수 없습니다.'); chunks.push(snapshot.data().data.toUint8Array()); }
  const blob = new Blob(chunks, {type: metadata.type});
  if (blob.size !== metadata.size) throw new Error('원본 파일 크기가 일치하지 않습니다. 백업 파일을 확인해 주세요.');
  return blob;
}
function download(blob, filename) {
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url; link.download = filename; document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
}
export const store = {
  get snapshot() { return {...state, canWrite: loaded && ['ready', 'error'].includes(state.status), data: clone(state.data)}; },
  subscribe(listener) { listeners.add(listener); listener(store.snapshot); return () => listeners.delete(listener); },
  async init() {
    if (selectedLocal) return store.useLocal(); set({status: 'loading', error: ''});
    try {
      await loadSDK(); if (authSubscription) authSubscription();
      return await new Promise(resolve => {
        let first = true;
        authSubscription = firebase.onAuthStateChanged(auth, async user => {
          if (selectedLocal || loginPending) { if (first) { first = false; resolve(); } return; }
          try {
            if (user && isOwner(user)) await readCloud(user);
            else {
              generation++; revision = 0; loaded = false;
              set({data: createInitialData(), mode: 'none', user: null, status: 'signed-out', error: user ? `원장 계정(${OWNER_EMAIL})만 사용할 수 있습니다.` : ''});
              if (user) await firebase.signOut(auth);
            }
          } catch {} finally { if (first) { first = false; resolve(); } }
        });
      });
    } catch (error) { if (!selectedLocal) set({status: 'signed-out', error: '로그인 서비스를 불러오지 못했습니다. 네트워크를 확인하거나 이 기기에서 시작해 주세요.'}); }
  },
  async login() {
    if (queued) throw new Error('저장이 끝난 뒤 로그인해 주세요.'); await loadSDK();
    const provider = new firebase.GoogleAuthProvider(); provider.setCustomParameters({login_hint: OWNER_EMAIL, prompt: 'select_account'});
    loginPending = true;
    try {
      const result = await firebase.signInWithPopup(auth, provider);
      if (!isOwner(result.user)) { await firebase.signOut(auth); throw new Error(`원장 계정(${OWNER_EMAIL})만 사용할 수 있습니다.`); }
      selectedLocal = false; sessionStorage.removeItem('munhae-sayu-local'); await readCloud(result.user);
    } catch (error) { set({error: message(error)}); throw new Error(message(error)); }
    finally { loginPending = false; }
  },
  async logout() {
    if (queued) throw new Error('저장이 끝난 뒤 로그아웃해 주세요.'); if (auth && auth.currentUser) await firebase.signOut(auth);
    generation++; revision = 0; loaded = false; selectedLocal = false; sessionStorage.removeItem('munhae-sayu-local');
    set({data: createInitialData(), user: null, mode: 'none', status: 'signed-out', error: ''});
  },
  async useLocal() {
    if (queued) throw new Error('저장이 끝난 뒤 사용 모드를 바꿔 주세요.'); const token = ++generation;
    loaded = false;
    selectedLocal = true; sessionStorage.setItem('munhae-sayu-local', 'yes'); set({status: 'loading', mode: 'local', user: null, data: createInitialData(), error: ''});
    try {
      const saved = await localRead('workspace', 'main'); assertSession(token);
      const data = saved?.data || saved;
      localRevision = saved?.revision || 0;
      const checked = data ? validateData(data) : createInitialData();
      loaded = true; set({data: checked, status: 'ready'});
    }
    catch (error) { if (token === generation) set({status: 'error', error: message(error)}); throw error; }
  },
  save(data) {
    if (queued) return Promise.reject(new Error('저장 중입니다. 완료된 뒤 다시 변경해 주세요.'));
    const next = clone(data); return serialize(() => commit(next));
  },
  attach(file, studentId) {
    return serialize(async () => {
      const type = attachmentType(file), bytes = new Uint8Array(await file.arrayBuffer()); assertAttachmentSignature(type, bytes);
      const metadata = {id: uid(), studentId, name: file.name, type, size: file.size, createdAt: new Date().toISOString()};
      const chunks = []; for (let i = 0; i < bytes.length; i += CHUNK_SIZE) chunks.push(bytes.slice(i, i + CHUNK_SIZE));
      const data = clone(state.data); data.attachments.push(metadata); await commit(data, [{metadata, chunks}]); return metadata;
    });
  },
  async openAttachment(id) {
    const metadata = state.data.attachments.find(file => file.id === id); if (!metadata) throw new Error('파일을 찾을 수 없습니다.');
    const blob = await readAttachment(metadata); download(blob, metadata.name); return blob;
  },
  removeAttachment(id) {
    return serialize(async () => {
      const metadata = state.data.attachments.find(file => file.id === id); if (!metadata) throw new Error('파일을 찾을 수 없습니다.');
      const data = clone(state.data); data.attachments = data.attachments.filter(file => file.id !== id);
      await commit(data, [{id, remove: true, chunkCount: Math.ceil(metadata.size / CHUNK_SIZE)}]);
    });
  },
  async exportBackup() {
    await operations.catch(() => {}); if (!['local', 'cloud'].includes(state.mode)) throw new Error('먼저 기록을 열어 주세요.');
    const token = generation, data = clone(state.data), files = [];
    for (const metadata of data.attachments) {
      const blob = await readAttachment(metadata), bytes = new Uint8Array(await blob.arrayBuffer()); assertSession(token);
      let binary = ''; for (let offset = 0; offset < bytes.length; offset += 32768) binary += String.fromCharCode(...bytes.subarray(offset, offset + 32768));
      files.push({id: metadata.id, base64: btoa(binary)});
    }
    const backup = {format: 'munhae-sayu-backup', version: 1, exportedAt: new Date().toISOString(), data, files};
    download(new Blob([JSON.stringify(backup)], {type: 'application/json'}), `문해와사유-백업-${new Date().toISOString().slice(0, 10)}.json`); return backup;
  },
  importBackup(file) {
    return serialize(async () => {
      if (file.size > 115 * 1024 * 1024) throw new Error('백업 파일이 너무 큽니다.'); const backup = JSON.parse(await file.text());
      if (backup.format !== 'munhae-sayu-backup' || backup.version !== 1 || !Array.isArray(backup.files)) throw new Error('문해와 사유 백업 파일을 선택해 주세요.');
      const data = validateData(backup.data), fileMap = new Map(backup.files.map(item => [item.id, item]));
      if (backup.files.length !== data.attachments.length || fileMap.size !== backup.files.length) throw new Error('백업의 첨부 파일 목록이 올바르지 않습니다.');
      if (state.mode !== 'local') throw new Error('백업 복원은 이 기기 모드에서 가능합니다. 먼저 이 기기에서 시작을 눌러 주세요.');
      const changes = []; for (const old of state.data.attachments) changes.push({id: old.id, remove: true});
      for (const metadata of data.attachments) {
        const encoded = fileMap.get(metadata.id)?.base64; if (typeof encoded !== 'string' || encoded.length > MAX_FILE_SIZE * 1.34 + 8) throw new Error('백업 파일 원본이 올바르지 않습니다.');
        const binary = atob(encoded), bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
        if (bytes.length !== metadata.size) throw new Error('백업 파일 크기가 일치하지 않습니다.'); assertAttachmentSignature(metadata.type, bytes);
        const chunks = []; for (let i = 0; i < bytes.length; i += CHUNK_SIZE) chunks.push(bytes.slice(i, i + CHUNK_SIZE)); changes.push({metadata, chunks});
      }
      return commit(data, changes);
    });
  },
};
