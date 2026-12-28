import { buildPushPayload } from '@block65/webcrypto-web-push';

const allowedKinds = new Set(['alert', 'request', 'result', 'post', 'book', 'contact', 'staffContact', 'parking', 'parkingDone']);
function endpointAllowed(value) {
  if (typeof value !== 'string' || value.length > 4096 || !/^https:\/\/[a-z0-9.-]+\/[^\s#\\]+$/.test(value))
    return false;
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash || url.pathname === '/')
    return false;
  const h = url.hostname;
  return (
    h === 'fcm.googleapis.com' ||
    h === 'web.push.apple.com' ||
    h === 'updates.push.services.mozilla.com' ||
    /^(?:[a-z0-9][a-z0-9-]{0,62}\.)+(?:notify|wns)\.windows\.com$/.test(h)
  );
}
function validKey(key, size) {
  if (typeof key !== 'string' || key.length > 90 || !/^[a-zA-Z0-9_-]+={0,2}$/.test(key)) return false;
  const raw = atob(key.replace(/-/g, '+').replace(/_/g, '/'));
  return raw.length === size && (size !== 65 || raw.charCodeAt(0) === 4);
}

export async function deliver(subscription, message, env) {
  let target;
  const { kind, id } = message ?? {};
  if (!allowedKinds.has(kind) || typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,190}$/.test(id))
    return { status: 400 };
  try {
    const { endpoint, keys } = subscription;
    if (!endpointAllowed(endpoint) || !validKey(keys?.auth, 16) || !validKey(keys?.p256dh, 65))
      return { status: 400 };
    target = { endpoint, keys: { auth: keys.auth, p256dh: keys.p256dh }, expirationTime: null };
  } catch {
    return { status: 400 };
  }
  let payload;
  try {
    const vapid = {
      publicKey: env.VAPID_PUBLIC_KEY,
      privateKey: env.VAPID_PRIVATE_KEY,
      subject: env.VAPID_SUBJECT,
    };
    payload = await buildPushPayload(
      { data: JSON.stringify({ kind, id }), options: { ttl: 1800 } },
      target,
      vapid,
    );
  } catch {
    return { status: 422 };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(target.endpoint, {
        ...payload,
        redirect: 'error',
        signal: controller.signal,
      });
      if (response.body) await response.body.cancel().catch(() => {});
      return { status: response.status };
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return { status: 503 };
  }
}
