import { pushPublicKey } from './push-config.js';

export async function queuePush({ firebase, cloud }, kind, refId, ownerId, familyKey = '') {
  const { doc, setDoc, serverTimestamp } = firebase;
  await setDoc(doc(cloud, 'pushJobs', kind + '_' + refId), {
    kind,
    refId,
    ownerId,
    familyKey,
    createdAt: serverTimestamp(),
    status: 'pending',
  });
}
const slot = 'munsayu-device-v1';
const current = () => {
  try {
    return JSON.parse(localStorage.getItem(slot) || 'null');
  } catch {
    return null;
  }
};
const available = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const installedIOS = () =>
  (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) &&
  !(navigator.standalone || matchMedia('(display-mode: standalone)').matches);
const belongs = (ctx, device) => !!device && !!ctx && device.uid === ctx.auth.currentUser?.uid;
export function pushState(ctx) {
  if (installedIOS()) return '홈 화면 설치 안내';
  if (!available()) return '지원 안내';
  if (Notification.permission === 'denied') return '차단 해제 안내';
  return Notification.permission === 'granted' && belongs(ctx, current()) ? '알림 끄기' : '알림 켜기';
}
async function subscription(reg) {
  return reg?.pushManager ? reg.pushManager.getSubscription() : null;
}
export async function disablePush(ctx) {
  const device = current();
  if (!belongs(ctx, device)) return;
  const { firebase, cloud } = ctx;
  localStorage.removeItem(slot);
  // Unsubscribe locally even if Firestore is offline. A later sign-in may
  // already have registered a different subscription on this browser.
  const server = firebase.deleteDoc(firebase.doc(cloud, 'pushDevices', device.id));
  const browser = (async () => {
    const reg = await navigator.serviceWorker?.getRegistration();
    const sub = await subscription(reg);
    if (sub && !current()) await sub.unsubscribe();
  })();
  await Promise.all([server, browser]);
}
export async function togglePush(ctx) {
  if (!ctx) throw Error('로그인을 확인해 주세요.');
  if (installedIOS()) return 'Safari에서 공유 → 홈 화면에 추가 후 앱을 열어 주세요.';
  if (!available()) return '홈 화면 앱 또는 알림을 지원하는 브라우저에서 켜 주세요.';
  if (Notification.permission === 'denied') return '기기 또는 브라우저의 사이트 설정에서 알림을 허용해 주세요.';
  const old = current();
  if (belongs(ctx, old) && Notification.permission === 'granted') {
    await disablePush(ctx);
    return '이 기기에서 알림을 껐습니다.';
  }
  if ((await Notification.requestPermission()) !== 'granted') return '알림 권한이 허용되지 않았습니다.';
  const uid = ctx.auth.currentUser?.uid;
  const reg = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise((_, reject) => setTimeout(() => reject(Error('앱이 준비되면 다시 시도해 주세요.')), 12000)),
  ]);
  const previous = await subscription(reg);
  if (previous) await previous.unsubscribe();
  const applicationServerKey = Uint8Array.from(
    atob(pushPublicKey.replaceAll('-', '+').replaceAll('_', '/')),
    (c) => c.charCodeAt(0),
  );
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
  const id = crypto.randomUUID();
  const { firebase, cloud } = ctx;
  try {
    if (!uid || uid !== ctx.auth.currentUser?.uid) throw Error('로그인을 확인해 주세요.');
    const { endpoint, keys } = sub.toJSON();
    localStorage.setItem(slot, JSON.stringify({ uid, id }));
    await firebase.setDoc(firebase.doc(cloud, 'pushDevices', id), {
      userId: uid,
      ownerId: ctx.ownerId,
      role: ctx.familyKey ? 'parent' : 'teacher',
      ...(ctx.familyKey || ctx.staff ? {} : { teacherEmail: ctx.auth.currentUser.email }),
      familyKey: ctx.familyKey,
      subscription: { endpoint, keys },
      createdAt: firebase.serverTimestamp(),
    });
  } catch {
    localStorage.removeItem(slot);
    await sub.unsubscribe().catch(() => {});
    throw Error('알림을 등록하지 못했습니다. 로그인과 권한을 확인해 주세요.');
  }
  return '이 기기에서 알림을 켰습니다.';
}
