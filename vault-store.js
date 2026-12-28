import { CHUNK_SIZE, MAX_FILE_SIZE, uid } from './academy-domain.js';

export const MAX_VAULT_BYTES = 80 * 1024 * 1024;
export const MAX_VAULT_FILES = 500;
export const VAULT_ACCEPT = '.pdf,.png,.jpg,.jpeg,.heic,.heif,.webp,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.hwp,.hwpx,.txt,.csv,.zip';
const extensions = new Set(VAULT_ACCEPT.split(','));
const validId = (id) => typeof id === 'string' && /^[0-9a-f-]{36}$/.test(id);
const corrupted = () => Error('보관 파일을 확인할 수 없습니다. 목록을 새로 불러와 주세요.');

function extension(name) {
  if (typeof name !== 'string' || !name.trim() || name.length > 255 ||
      /[\\/\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(name))
    throw Error('파일명을 확인해 주세요. 최대 255자까지 사용할 수 있습니다.');
  const suffix = name.slice(name.lastIndexOf('.')).toLowerCase();
  if (!extensions.has(suffix)) throw Error('지원하지 않는 파일 형식입니다.');
  return suffix;
}

// Reject mismatched file headers. Downloads remain opaque binary attachments.
function checkContents(name, bytes) {
  const starts = (...prefix) => prefix.every((n, i) => bytes[i] === n);
  const tag = (i) => String.fromCharCode(...bytes.subarray(i, i + 4));
  switch (extension(name)) {
    case '.pdf': return tag(0) === '%PDF' && bytes[4] === 45;
    case '.jpg': case '.jpeg': return starts(255, 216, 255);
    case '.png': return starts(137, 80, 78, 71, 13, 10, 26, 10);
    case '.heic': case '.heif': return tag(4) === 'ftyp' && /^(heic|heix|hevc|hevx|mif1|msf1)$/.test(tag(8));
    case '.webp': return tag(0) === 'RIFF' && tag(8) === 'WEBP';
    case '.doc': case '.xls': case '.ppt': case '.hwp':
      return starts(208, 207, 17, 224, 161, 177, 26, 225);
    case '.txt': case '.csv':
      return starts(255, 254) || starts(254, 255) || !bytes.includes(0);
    default: return starts(80, 75, 3, 4) || starts(80, 75, 5, 6);
  }
}

function checkCapacity(count, size) {
  if (count > MAX_VAULT_FILES) throw Error('개인 보관함에는 최대 500개까지 저장할 수 있습니다.');
  if (size > MAX_VAULT_BYTES) throw Error('개인 보관함의 총 용량은 80MB까지입니다.');
}

// One private index read lists all files, without reading any file contents.
function indexFrom(snapshot) {
  if (!snapshot.exists()) return { files: {}, bytes: 0 };
  const { files, bytes } = snapshot.data();
  let sum = 0;
  for (const [key, file] of Object.entries(files)) {
    if (!validId(key) || file.id !== key || !Number.isInteger(file.size) || file.size < 1 ||
        file.size > MAX_FILE_SIZE || !Number.isFinite(Date.parse(file.createdAt))) throw corrupted();
    extension(file.name);
    sum += file.size;
  }
  if (sum !== bytes) throw corrupted();
  return { files, bytes };
}

export function privateVault({ firebase, cloud, owner, preview, check }) {
  const doc = (...parts) => firebase.doc(cloud, 'academyOwners', owner, 'vault', 'main', ...parts);
  const part = (id, i) => doc('files', id, 'chunks', String(i));
  const read = async () => {
    if (preview) return Object.fromEntries([...preview].map(([id, item]) => [id, { ...item.file }]));
    const snapshot = await firebase.getDocFromServer(doc());
    check();
    return indexFrom(snapshot).files;
  };

  async function change(id, add, bytes) {
    if (!validId(id)) throw corrupted();
    check();
    if (preview) {
      if (!add) {
        if (!preview.delete(id)) throw corrupted();
        return;
      }
      const used = [...preview.values()].reduce((sum, row) => sum + row.file.size, 0);
      checkCapacity(preview.size + 1, used + add.size);
      preview.set(id, { file: { ...add }, bytes });
      return;
    }
    // A concurrent tab causes a retry against the latest total. Metadata and
    // all chunks are committed or removed atomically in the same transaction.
    await firebase.runTransaction(cloud, async (tx) => {
      const index = indexFrom(await tx.get(doc()));
      check();
      const old = index.files[id];
      if (Boolean(old) === Boolean(add)) throw corrupted();
      if (add) {
        index.files[id] = add;
        index.bytes += add.size;
        checkCapacity(Object.keys(index.files).length, index.bytes);
      } else {
        delete index.files[id];
        index.bytes -= old.size;
      }
      tx.set(doc(), { ...index, changed: id, updatedAt: firebase.serverTimestamp() });
      for (let i = 0; i * CHUNK_SIZE < (add || old).size; i++) {
        if (add) tx.set(part(id, i), {
          data: firebase.Bytes.fromUint8Array(bytes.subarray(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE)),
        });
        else tx.delete(part(id, i));
      }
    });
    check();
  }
  return {
    async list() {
      return Object.values(await read()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async add(file) {
      extension(file?.name);
      if (!Number.isInteger(file.size) || file.size < 1 || file.size > MAX_FILE_SIZE)
        throw Error('비어 있지 않은 5MB 이하 파일을 선택해 주세요.');
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (bytes.length !== file.size || !checkContents(file.name, bytes))
        throw Error('파일 내용이 확장자와 일치하지 않습니다.');
      const metadata = { id: uid(), name: file.name, size: file.size, createdAt: new Date().toISOString() };
      await change(metadata.id, metadata, bytes);
      return metadata;
    },
    remove: (id) => change(id),
    async download(id) {
      if (!validId(id)) throw corrupted();
      const file = (await read())[id];
      if (!file) throw corrupted();
      const count = Math.ceil(file.size / CHUNK_SIZE);
      const chunks = preview ? [preview.get(id).bytes] : await Promise.all(Array.from({ length: count }, async (_, i) => {
        const snapshot = await firebase.getDocFromServer(part(id, i));
        if (!snapshot.exists()) throw corrupted();
        const bytes = snapshot.data().data.toUint8Array();
        if (bytes.length !== Math.min(CHUNK_SIZE, file.size - i * CHUNK_SIZE)) throw corrupted();
        return bytes;
      }));
      check();
      const blob = new Blob(chunks, { type: 'application/octet-stream' });
      if (blob.size !== file.size || !checkContents(file.name, chunks[0])) throw corrupted();
      return { blob, name: file.name };
    },
  };
}
