import { normalizeMobile } from './family-data.js';

// One local enrollment for each mobile number. Never store contact numbers,
// invitation codes, profile data or an unwrapped Firestore link in this database.
const encoder = new TextEncoder();
const validLink = /^[0-9a-f]{64}$/;
const phoneData = (phone) => {
  const number = normalizeMobile(phone);
  if (!/^01[016789]\d{7,8}$/.test(number)) throw Error('등록된 휴대폰 번호를 확인해 주세요.');
  return encoder.encode('family-device-v1:' + number);
};

function access(mode, operation, dbName = 'munsayu-family-devices', storeName = 'bindings') {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(dbName, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(storeName, {keyPath:'id'});
    open.onerror = () => reject(open.error);
    open.onblocked = () => reject(Error('기기 저장 공간을 확인해 주세요.'));
    open.onsuccess = () => {
      const db = open.result;
      try {
        const tx = db.transaction(storeName, mode);
        const request = operation(tx.objectStore(storeName));
        tx.oncomplete = () => { db.close(); resolve(request.result); };
        tx.onabort = () => { db.close(); reject(tx.error); };
      } catch (error) { db.close(); reject(error); }
    };
  });
}

export async function hasDevices() {
  try { return await access('readonly', s=>s.count()) > 0; }
  catch { return false; }
}
export async function deviceLogin(phone) {
  const additionalData = phoneData(phone);
  const rows = await access('readonly', s=>s.getAll()).catch(()=>[]);
  for (const {id, key, iv, sealed} of rows) {
    try {
      const bytes = await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData},key,sealed);
      const link = new TextDecoder().decode(bytes);
      if (validLink.test(link)) return {id,link};
    } catch { /* A different phone number cannot open this enrollment. */ }
  }
  return null;
}

export async function rememberDevice(phone,link) {
  if (!validLink.test(link)) throw Error('연결 상태를 확인해 주세요.');
  const additionalData = phoneData(phone);
  const previous = await deviceLogin(phone);
  if (previous?.link === link) return previous.id;
  const key = await crypto.subtle.generateKey({name:'AES-GCM',length:256}, false, ['encrypt','decrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData},key,encoder.encode(link));
  const id = crypto.randomUUID();
  await access('readwrite', s=>{
    if (previous) s.delete(previous.id);
    return s.put({id,key,iv,sealed});
  });
  return id;
}

export const forgetDevice = id => access('readwrite',s=>s.delete(id));

// Parking preferences do not enroll this browser for login. Only an authenticated
// family link can locate and open its record. Neither derived key nor link is stored.
const plates = (mode, operation) => access(mode, operation, 'munsayu-family-parking', 'plates');
const validPlate = /^(?:[가-힣]{2})?[0-9]{2,3}[가-힣][0-9]{4}$/;
async function plateDigest(familyKey, purpose) {
  if (typeof familyKey !== 'string' || !validLink.test(familyKey)) throw Error('연결 상태를 확인해 주세요.');
  return crypto.subtle.digest('SHA-256', encoder.encode('munsayu-parking-v1:' + purpose + ':' + familyKey));
}
async function plateKey(familyKey) {
  return crypto.subtle.importKey('raw', await plateDigest(familyKey, 'key'), 'AES-GCM', false, ['encrypt','decrypt']);
}

// A later revocation or device reset must also remove an in-flight save.
let pendingPlateWrite = Promise.resolve();
function updatePlates(operation) {
  const write = pendingPlateWrite.then(operation);
  pendingPlateWrite = write.catch(() => {});
  return write;
}

export async function readParkingPlate(familyKey) {
  try {
    await pendingPlateWrite;
    const id = await plateDigest(familyKey, 'id');
    const row = await plates('readonly', s => s.get(id));
    if (!row) return '';
    const bytes = await crypto.subtle.decrypt({name:'AES-GCM', iv:row.iv}, await plateKey(familyKey), row.sealed);
    const plate = new TextDecoder().decode(bytes);
    return validPlate.test(plate) ? plate : '';
  } catch { return ''; }
}

export async function saveParkingPlate(familyKey, plate) {
  if (typeof plate !== 'string' || (plate !== '' && !validPlate.test(plate))) throw Error('차량번호를 확인해 주세요.');
  return updatePlates(async () => {
    const id = await plateDigest(familyKey, 'id');
    if (plate === '') return plates('readwrite', s => s.delete(id));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const sealed = await crypto.subtle.encrypt({name:'AES-GCM', iv}, await plateKey(familyKey), encoder.encode(plate));
    await plates('readwrite', s => s.put({id, iv, sealed}));
  });
}

export async function clearDevices() {
  await Promise.all([
    access('readwrite', s => s.clear()),
    updatePlates(() => plates('readwrite', s => s.clear())),
  ]);
}
