import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { genVapid, encrypt, vapidAuth, parseSubCode } from "../bot/webpush.mjs";

const b64u = b => Buffer.from(b).toString("base64url"), unb64u = s => Buffer.from(s, "base64url");
const hkdf = (salt, ikm, info, len) => Buffer.from(crypto.hkdfSync("sha256", ikm, salt, info, len));

test("web push şifreleme (RFC 8291): tarayıcı tarafı çözünce aynı yük çıkar", () => {
  const ua = crypto.createECDH("prime256v1"); ua.generateKeys();
  const auth = crypto.randomBytes(16), msg = JSON.stringify({ title: "🎯 SPY CALL AL", body: "Giriş 600 · Hedef 602 · Stop 599" });
  const body = encrypt(msg, b64u(ua.getPublicKey()), b64u(auth));
  // alıcı (tarayıcı) tarafı: başlığı ayrıştır, anahtarı türet, çöz
  const salt = body.subarray(0, 16), rs = body.readUInt32BE(16), idlen = body[20], asPub = body.subarray(21, 21 + idlen), ct = body.subarray(21 + idlen);
  assert.equal(rs, 4096); assert.equal(idlen, 65);
  const shared = ua.computeSecret(asPub), ikm = hkdf(auth, shared, Buffer.concat([Buffer.from("WebPush: info\0"), ua.getPublicKey(), asPub]), 32);
  const cek = hkdf(salt, ikm, Buffer.from("Content-Encoding: aes128gcm\0"), 16), nonce = hkdf(salt, ikm, Buffer.from("Content-Encoding: nonce\0"), 12);
  const d = crypto.createDecipheriv("aes-128-gcm", cek, nonce); d.setAuthTag(ct.subarray(-16));
  const pt = Buffer.concat([d.update(ct.subarray(0, -16)), d.final()]);
  assert.equal(pt.at(-1), 2);                                                // son kayıt ayıracı
  assert.equal(pt.subarray(0, -1).toString(), msg);
});

test("VAPID: ES256 imzası açık anahtarla doğrulanır; aud uç noktanın kökü", () => {
  const v = genVapid(), h = vapidAuth("https://web.push.apple.com/abc/def", v);
  const [, t, k] = h.match(/^vapid t=([^,]+), k=(.+)$/);
  assert.equal(k, v.pub); assert.equal(unb64u(v.pub).length, 65);
  const [hd, bd, sg] = t.split("."), claims = JSON.parse(unb64u(bd));
  assert.equal(claims.aud, "https://web.push.apple.com"); assert.ok(claims.exp > Date.now() / 1000);
  const pub = crypto.createPublicKey({ key: { kty: "EC", crv: "P-256", x: v.jwk.x, y: v.jwk.y }, format: "jwk" });
  assert.ok(crypto.verify("sha256", Buffer.from(`${hd}.${bd}`), { key: pub, dsaEncoding: "ieee-p1363" }, unb64u(sg)));
});

test("site kodu: geçerli abonelik ayrıştırılır, bozuk/https olmayan reddedilir", () => {
  const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/x", keys: { p256dh: "AA", auth: "BB" } };
  assert.deepEqual(parseSubCode(b64u(JSON.stringify(sub))), sub);
  assert.equal(parseSubCode(b64u(JSON.stringify({ ...sub, endpoint: "http://x" }))), null);
  assert.equal(parseSubCode("çöp"), null);
});

test("yük ≤ 3000 bayt (emoji/Türkçe dahil), teşhis korunur, durum uç nokta sızdırmaz", async () => {
  const { pushPayload, pushStatus, subHash, pushResTxt } = await import("../bot/webpush.mjs");
  const p = pushPayload("🎯 ".repeat(80), "🚀ğüş".repeat(400), "fikir");
  assert.ok(Buffer.byteLength(p) <= 3000); assert.equal(JSON.parse(p).tag, "fikir");
  const st = pushStatus({ subs: [{ endpoint: "https://web.push.apple.com/XYZ", keys: {} }], last: { ts: 1, res: [{ h: "a", st: 403, why: "BadJwtToken" }] } });
  assert.equal(st.n, 1); assert.deepEqual(st.h, [subHash("https://web.push.apple.com/XYZ")]); assert.ok(!JSON.stringify(st).includes("XYZ"));
  assert.equal(pushResTxt([{ status: 201 }, { status: 403, why: "BadJwtToken" }]), "✅ ⚠️ 403 BadJwtToken");
});
