// 🔒 YAYIN ŞİFRESİ — açık gist'e giden panel/tarama/temel veri dosyaları kullanıcının anahtarıyla (GitHub secret PANEL_KEY) şifrelenir.
// Biçim (site WebCrypto ile birebir çözer): JSON → gzip → AES-256-GCM (12 bayt iv, şifre metni + 16 bayt etiket) → base64.
// Anahtar: PBKDF2-SHA256(PANEL_KEY, sabit tuz, 310.000 tur). PANEL_KEY yoksa veri eskisi gibi düz yayınlanır (geçiş kırılmaz).
// Anahtar ASLA depoya/gist'e/panele yazılmaz; site yalnız türetilmiş anahtarı cihazda tutar.
import { gzipSync, gunzipSync } from "node:zlib";
import { pbkdf2Sync, randomBytes, createCipheriv, createDecipheriv } from "node:crypto";

export const SEAL = { SALT: "eagle-eye-us-iq/panel/v1", ITER: 310000, FILES: new Set(["panel.json", "scan.json", "fund.json"]) };
let K = null, KP = null;
const keyOf = pass => (KP === pass && K ? K : ((KP = pass), (K = pbkdf2Sync(pass, SEAL.SALT, SEAL.ITER, 32, "sha256"))));
export const sealOn = (pass = process.env.PANEL_KEY) => typeof pass === "string" && pass.length >= 8;

export function seal(obj, pass = process.env.PANEL_KEY) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", keyOf(pass), iv);
  const ct = Buffer.concat([c.update(gzipSync(Buffer.from(JSON.stringify(obj)))), c.final(), c.getAuthTag()]);
  return { enc: 1, iv: iv.toString("base64"), ct: ct.toString("base64") };
}
// Düz veri olduğu gibi döner; şifreliyse çözer; anahtar yanlış/yoksa null
export function unseal(o, pass = process.env.PANEL_KEY) {
  if (!o?.enc) return o ?? null;
  if (!sealOn(pass)) return null;
  try {
    const b = Buffer.from(o.ct, "base64"), d = createDecipheriv("aes-256-gcm", keyOf(pass), Buffer.from(o.iv, "base64"));
    d.setAuthTag(b.subarray(-16));
    return JSON.parse(gunzipSync(Buffer.concat([d.update(b.subarray(0, -16)), d.final()])).toString());
  } catch { return null; }
}
// Şifre açıkken yayınlanan kısa, düz durum dosyası (fikir/pozisyon YOK): canlı denetim araçları anahtarsız çalışsın
export const statusOf = p => ({ v: 1, enc: 1, ts: p?.ts ?? null, health: p?.health ?? null, ver: p?.market?.ver ?? null,
  push: p?.push ? { n: p.push.n, last: p.push.last ? { ts: p.push.last.ts, ok: (p.push.last.res || []).every(x => x.st >= 200 && x.st < 300) } : null } : null });
