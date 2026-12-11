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
export const readPushLocal = () => { try { return JSON.parse(readFileSync(PUSH_FILE, "utf8")); } catch { return null; } };
// son gönderim sonucu (last) korunur: süreçler dosyayı yeniden yazınca teşhis kaybolmasın
export const writePushLocal = (vapid, subs, dead = [], last = undefined, log = undefined) => {
  try { const P0 = last === undefined || log === undefined ? readPushLocal() : null, prev = last === undefined ? P0?.last : last, lg = log === undefined ? P0?.log : log;
    writeFileSync(PUSH_FILE, JSON.stringify({ vapid, subs, dead: dead.slice(-20), ...(prev ? { last: prev } : {}), ...(lg?.length ? { log: lg } : {}) })); } catch {}
};
// cihaz kimliği: uç noktanın kısa özeti (uç noktanın kendisi yayınlanmaz) — site kendi aboneliğini bununla tanır
export const subHash = endpoint => crypto.createHash("sha256").update(String(endpoint)).digest("base64url").slice(0, 10);
// siteye/duruma: kaç cihaz, hangileri, son gönderim nasıl gitti (anahtar/uç nokta YOK)
export function pushStatus(P = readPushLocal()) {
  if (!P) return null;
  return { n: P.subs?.length || 0, h: (P.subs || []).map(s => subHash(s.endpoint)), ...(P.last ? { last: P.last } : {}), ...(P.log?.length ? { log: P.log } : {}) };
}
// 📶 TESLİM ÖLÇÜMÜ (#28): her gönderim kimlikli kaydedilir { p: kimlik, t: zaman, c: tür, r: [[cihaz özeti, durum]] } → panel → telefondaki uygulama
// kendi aldıklarıyla karşılaştırır (bot yalnız "push servisi kabul etti"yi bilir, "telefona ulaştı"yı uygulama bilir). Son 14 gün, en çok 300.
export const PLOG = { DAYS: 14, MAX: 300 };
// 📶 haftalık teslim özeti (Telegram'ı bırakma kararı #28): son 7 gün gönderim · cihaz başına teslim (2xx) oranı
export function pushWeek(log, now = Date.now()) {
  const L = (log || []).filter(x => now - x.t < 7 * 864e5), r = L.flatMap(x => x.r || []);
  if (!L.length) return null;
  const ok = r.filter(([, s]) => s >= 200 && s < 300).length;
  return `📶 Telefon bildirimi (7 gün): ${L.length} gönderim · ${r.length ? `teslim %${Math.round(ok / r.length * 100)} (${ok}/${r.length})` : "cihaz yok"}${r.length && ok === r.length ? " · Telegram'sız da ulaşıyor" : ""}`;
}
export const mergePushLog = (a, b, now = Date.now()) => { const m = new Map();
  for (const x of [...(a || []), ...(b || [])]) if (x?.p && now - x.t < PLOG.DAYS * 864e5) m.set(x.p, x);
  return [...m.values()].sort((x, y) => x.t - y.t).slice(-PLOG.MAX); };
export const pushId = (ts = Date.now()) => ts.toString(36) + crypto.randomBytes(3).toString("hex");
const okSt = s => s >= 200 && s < 300;
export const pushResTxt = r => r.map(x => (okSt(x.status) ? "✅" : `⚠️ ${x.status || "ağ"}${x.why ? " " + x.why : ""}`)).join(" ");
// yük sınırı: push servisleri ~4 KB üstünü reddeder (413) → gövde bayt olarak kırpılır
export function pushPayload(title, body, tag, ts = Date.now(), pid = undefined) {
  let b = String(body || "").slice(0, 900), p;
  while ((p = JSON.stringify({ title: String(title || "").slice(0, 120), body: b, tag, ts, ...(pid ? { pid } : {}) })) && Buffer.byteLength(p) > 3000) b = b.slice(0, Math.floor(b.length * 0.8));
  return p;
}

// Gönder: tüm aboneliklere; dönüş: [{ endpoint, status }] (404/410 = abonelik bitmiş)
export async function sendPush(title, body, { tag = "eagle", urgent = false } = {}) {
  const P = readPushLocal();
  if (!P?.vapid?.jwk || !P.subs?.length) return [];
  const ts = Date.now(), pid = pushId(ts), payload = pushPayload(title, body, tag, ts, pid);
  const out = [];
  for (const s of P.subs) {
    try {
      const r = await fetch(s.endpoint, { method: "POST", body: encrypt(payload, s.keys.p256dh, s.keys.auth), signal: AbortSignal.timeout(15e3),
        headers: { "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400", Urgency: urgent ? "high" : "normal", Authorization: vapidAuth(s.endpoint, P.vapid) } });
      let why = "";
      if (!okSt(r.status)) { try { const t = await r.text(); why = (t.match(/"reason"\s*:\s*"([^"]+)"/)?.[1] || t).replace(/\s+/g, " ").slice(0, 60); } catch {} }
      out.push({ endpoint: s.endpoint, status: r.status, ...(why ? { why } : {}) });
    } catch (e) { out.push({ endpoint: s.endpoint, status: 0, why: String(e?.message || e).slice(0, 60) }); }
  }
  const dead = out.filter(x => x.status === 404 || x.status === 410).map(x => x.endpoint);
  const last = { ts: Date.now(), tag, res: out.map(x => ({ h: subHash(x.endpoint), st: x.status, ...(x.why ? { why: x.why } : {}) })) };
  if (!out.some(x => okSt(x.status))) console.error("[push] gönderilemedi:", pushResTxt(out));
  const log = mergePushLog(readPushLocal()?.log ?? P.log, [{ p: pid, t: ts, c: tag, r: out.map(x => [subHash(x.endpoint), x.status]) }]);   // dosya yeniden okunur: eşzamanlı gönderim kaydı silmesin
  writePushLocal(P.vapid, P.subs.filter(s => !dead.includes(s.endpoint)), [...(P.dead || []), ...dead], last, log);
  return out;
}
