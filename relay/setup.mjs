import { existsSync, lstatSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { createECDH, randomUUID } from 'node:crypto';
async function generateVAPIDKeys() {
  try {
    const { default: webpush } = await import('web-push');
    return webpush.generateVAPIDKeys();
  } catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND' && error.code !== 'MODULE_NOT_FOUND') throw error;
    const key = createECDH('prime256v1');
    key.generateKeys();
    return {
      publicKey: key.getPublicKey().toString('base64url'),
      privateKey: key.getPrivateKey().toString('base64url'),
    };
  }
}

const folder = fileURLToPath(new URL('./private', import.meta.url));
const registration = join(folder, 'registration.json');
const secrets = join(folder, 'secrets.json');
const firebaseKey = 'AIzaSyALzfkvB9MscSFBxz6I4mtHtCmx1G5bdaw';
function check() {
  const { uid, publicKey } = JSON.parse(readFileSync(registration, 'utf8'));
  const vars = JSON.parse(readFileSync(secrets, 'utf8'));
  const key = createECDH('prime256v1');
  key.setPrivateKey(Buffer.from(vars.VAPID_PRIVATE_KEY, 'base64url'));
  if (
    !uid ||
    !publicKey ||
    !vars.REFRESH_TOKEN ||
    !vars.VAPID_SUBJECT ||
    publicKey !== vars.VAPID_PUBLIC_KEY ||
    key.getPublicKey().toString('base64url') !== publicKey
  )
    throw Error();
}
function store(filename, object) {
  const tmp = join(folder, randomUUID() + '.tmp');
  writeFileSync(tmp, JSON.stringify(object) + '\n', { flag: 'wx', mode: 0o600 });
  if (existsSync(filename)) throw Error();
  renameSync(tmp, filename);
}
async function configure() {
  if (!['--setup', '--check'].includes(process.argv[2]) || process.argv.length !== 3) throw Error();
  const stat = lstatSync(folder);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw Error();
  if (process.argv[2] === '--setup' && !existsSync(secrets) && !existsSync(registration)) {
    const { privateKey, publicKey } = await generateVAPIDKeys();
    const response = await fetch(
      'https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + firebaseKey,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ returnSecureToken: true }),
        redirect: 'error',
        signal: AbortSignal.timeout(30000),
      },
    );
    if (!response.ok) throw Error();
    const { localId, refreshToken } = await response.json();
    if (!localId || !refreshToken) throw Error();
    store(secrets, {
      VAPID_PRIVATE_KEY: privateKey,
      VAPID_PUBLIC_KEY: publicKey,
      VAPID_SUBJECT: process.env.VAPID_SUBJECT || 'https://aiderdear-1bbca.web.app/',
      REFRESH_TOKEN: refreshToken,
    });
    store(registration, { uid: localId, publicKey });
  }
  check();
  console.log('Relay registration verified.');
}
configure().catch(() => {
  console.error('Setup unavailable. Check --setup, private folder permissions, credentials and network.');
  process.exitCode = 1;
});
