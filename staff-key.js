const utf8 = new TextEncoder();
const hex = bytes => Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join('');
export async function entryProof(value) {
  const code = String(value || '').trim().normalize('NFC');
  if (!code || code.length > 128) throw Error('실무자 입력어를 확인해 주세요.');
  const key = await crypto.subtle.importKey('raw', utf8.encode(code), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({
    name: 'PBKDF2', hash: 'SHA-256', iterations: 600000,
    salt: utf8.encode('munhaesayu-office-entry-v1'),
  }, key, 256));
}
export const entryDigest = async (proof, salt) =>
  hex(await crypto.subtle.digest('SHA-256', utf8.encode(salt + ':' + proof)));
export async function newGate(value) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  return {salt, digest: await entryDigest(await entryProof(value), salt)};
}
