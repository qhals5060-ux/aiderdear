import {entryDigest} from '../staff-key.js';

// This identity can only read the verifier and grant short-lived office sessions.
// No access to the workspace, grades, attachments, teacher records or push relay.
const key = 'AIzaSyALzfkvB9MscSFBxz6I4mtHtCmx1G5bdaw';
const root = 'projects/aiderdear-1bbca/databases/(default)/documents';
const api = 'https://firestore.googleapis.com/v1/' + root;
const origins = new Set(['https://aiderdear-1bbca.web.app', 'https://aiderdear-1bbca.firebaseapp.com']);
let service;
async function issuer(env) {
  if (service?.expire > Date.now()) return service.token;
  const response = await fetch('https://securetoken.googleapis.com/v1/token?key=' + key, {
    method:'POST', redirect:'error',
    headers: {'Content-Type':'application/x-www-form-urlencoded'},
    body: new URLSearchParams({grant_type:'refresh_token', refresh_token:env.ISSUER_TOKEN}).toString(),
  });
  if (!response.ok) throw Error();
  const {id_token, expires_in} = await response.json();
  if (!id_token) throw Error();
  service = {token:id_token, expire:Date.now() + (Number(expires_in)-300)*1000};
  return id_token;
}
const hex = /^[a-f0-9]{64}$/;
export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin');
    if (!origins.has(origin)) return new Response(null,{status:403});
    const headers = {
      'Access-Control-Allow-Origin':origin, 'Vary':'Origin', 'Cache-Control':'no-store',
      'Access-Control-Allow-Methods':'POST', 'Access-Control-Allow-Headers':'Content-Type',
    };
    const result = status => new Response(null, {status, headers});
    if (new URL(req.url).pathname !== '/entry') return result(404);
    if (req.method === 'OPTIONS') return result(204);
    if (req.method !== 'POST' || req.headers.get('content-type') !== 'application/json' ||
      Number(req.headers.get('content-length')) > 4096) return result(400);
    try {
      const limit = await env.ENTRY_LIMIT.limit({key:req.headers.get('CF-Connecting-IP') || 'unknown'});
      if (!limit.success) return result(429);
      const {proof, idToken} = await req.json().catch(()=>({})) || {};
      if (typeof proof !== 'string' || !hex.test(proof) || typeof idToken !== 'string' ||
          idToken.length < 100 || idToken.length > 3500) return result(400);
      const auth = {Authorization:'Bearer ' + await issuer(env), 'Content-Type':'application/json'};
      const gate = await fetch(api + '/staffGate/main', {headers:auth,redirect:'error',cache:'no-store'});
      if (!gate.ok) {service=null;return result(503);}
      const {fields,updateTime} = await gate.json();
      const salt = fields.salt.stringValue, digest = fields.digest.stringValue;
      if (!hex.test(digest) || !salt || !updateTime) return result(503);
      const enc = new TextEncoder();
      if (!crypto.subtle.timingSafeEqual(enc.encode(await entryDigest(proof,salt)), enc.encode(digest)))
        return result(403);
      const account = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + key, {
        method:'POST', redirect:'error', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({idToken}),
      });
      if (!account.ok) return result(403);
      const [u] = (await account.json()).users || [];
      if (!u || u.email || u.phoneNumber || u.providerUserInfo?.length || u.disabled ||
          !/^[a-zA-Z0-9_-]{10,128}$/.test(u.localId)) return result(403);
      // If the code was replaced during lookup, do not issue a session under the old code.
      const grant = await fetch(api + ':commit', {
        method:'POST', headers:auth, redirect:'error',
        body:JSON.stringify({writes:[{verify:root+'/staffGate/main',currentDocument:{updateTime}},
          {update:{name:root+'/staffSessions/'+u.localId,fields:{}},
          updateTransforms:[{fieldPath:'issuedAt',setToServerValue:'REQUEST_TIME'}]}]}),
      });
      return result(grant.ok ? 204 : 503);
    } catch { return result(503); }
  }
};
