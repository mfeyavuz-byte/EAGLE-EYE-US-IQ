// WEB PUSH (telefona kurulan site → doğrudan bildirim) — bağımlılıksız: RFC 8291 (aes128gcm şifreleme) + RFC 8292 (VAPID).
// Anahtarlar botun ÖZEL durum dosyasında (st.vapid); açık anahtar siteye yayınlanır. Abonelikler /bildirim <kod> ile eklenir.
// Aynı makinedeki süreçler (ani hareket, 15 dk) göndermek için yerel dosyayı okur (RUNNER_TEMP/eagle_push.json — herkese açık DEĞİL).
import crypto from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

export const PUSH_FILE = join(process.env.RUNNER_TEMP || tmpdir(), "eagle_push.json");
const b64u = b => Buffer.from(b).toString("base64url"), unb64u = s => Buffer.from(String(s), "base64url");

export function genVapid() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const j = privateKey.export({ format: "jwk" });
  return { jwk: { kty: "EC", crv: "P-256", x: j.x, y: j.y, d: j.d }, pub: b64u(Buffer.concat([Buffer.from([4]), unb64u(j.x), unb64u(j.y)])) };
}
const hkdf = (salt, ikm, info, len) => Buffer.from(crypto.hkdfSync("sha256", ikm, salt, info, len));

// RFC 8291: yük şifreleme → gövde (salt | rs | idlen | as_pub | şifreli metin)
export function encrypt(payload, p256dh, auth, { asKeys = null, salt = null } = {}) {
  const uaPub = unb64u(p256dh), authSec = unb64u(auth), ecdh = crypto.createECDH("prime256v1");
  if (asKeys) ecdh.setPrivateKey(asKeys); else ecdh.generateKeys();
  const asPub = ecdh.getPublicKey(), shared = ecdh.computeSecret(uaPub);
  const ikm = hkdf(authSec, shared, Buffer.concat([Buffer.from("WebPush: info\0"), uaPub, asPub]), 32);
  const s = salt || crypto.randomBytes(16);
  const cek = hkdf(s, ikm, Buffer.from("Content-Encoding: aes128gcm\0"), 16), nonce = hkdf(s, ikm, Buffer.from("Content-Encoding: nonce\0"), 12);
  const c = crypto.createCipheriv("aes-128-gcm", cek, nonce), ct = Buffer.concat([c.update(Buffer.concat([Buffer.from(payload), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const rs = Buffer.alloc(4); rs.writeUInt32BE(4096);
  return Buffer.concat([s, rs, Buffer.from([65]), asPub, ct]);
}
// RFC 8292: VAPID başlığı (ES256 JWT)
export function vapidAuth(endpoint, vapid, now = Date.now()) {
  const aud = new URL(endpoint).origin, head = b64u(JSON.stringify({ typ: "JWT", alg: "ES256" }));
  const body = b64u(JSON.stringify({ aud, exp: Math.floor(now / 1000) + 12 * 3600, sub: "https://github.com/" }));
  const key = crypto.createPrivateKey({ key: vapid.jwk, format: "jwk" });
  const sig = crypto.sign("sha256", Buffer.from(`${head}.${body}`), { key, dsaEncoding: "ieee-p1363" });
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${vapid.pub}`;
}
// Site kodu (base64url JSON) → abonelik { endpoint, keys:{p256dh, auth} } | null
export function parseSubCode(code) {
  try {
    const s = JSON.parse(unb64u(String(code).trim()).toString("utf8"));
    if (!/^https:\/\//.test(s?.endpoint) || !s.keys?.p256dh || !s.keys?.auth) return null;
    return { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } };
  } catch { return null; }
}
export const writePushLocal = (vapid, subs, dead = []) => { try { writeFileSync(PUSH_FILE, JSON.stringify({ vapid, subs, dead })); } catch {} };
export const readPushLocal = () => { try { return JSON.parse(readFileSync(PUSH_FILE, "utf8")); } catch { return null; } };

// Gönder: tüm aboneliklere; dönüş: [{ endpoint, status }] (404/410 = abonelik bitmiş)
export async function sendPush(title, body, { tag = "eagle", urgent = false } = {}) {
  const P = readPushLocal();
  if (!P?.vapid?.jwk || !P.subs?.length) return [];
  const payload = JSON.stringify({ title: title.slice(0, 120), body: String(body || "").slice(0, 900), tag, ts: Date.now() });
  const out = [];
  for (const s of P.subs) {
    try {
      const r = await fetch(s.endpoint, { method: "POST", body: encrypt(payload, s.keys.p256dh, s.keys.auth),
        headers: { "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400", Urgency: urgent ? "high" : "normal", Authorization: vapidAuth(s.endpoint, P.vapid) } });
      out.push({ endpoint: s.endpoint, status: r.status });
    } catch (e) { out.push({ endpoint: s.endpoint, status: 0, err: e?.message }); }
  }
  const dead = out.filter(x => x.status === 404 || x.status === 410).map(x => x.endpoint);
  if (dead.length) writePushLocal(P.vapid, P.subs.filter(s => !dead.includes(s.endpoint)), [...(P.dead || []), ...dead]);
  return out;
}
