// 🎓 TRADE MOTORU EĞİTİMİ KURALLARI (kaynak 2026-12-06: Çağkan Yapıcı–İlker yayını · Cuma Çevik · Bora Özkent) — yalnız hisse ALIMI (uzun), opsiyon satışı / açığa satış YOK.
// Hepsi ÖNCE ETİKET: her trade defteri fikrine (portfolio.mjs `tb`) etiket düşer, karne etiketli ↔ etiketsiz % getiriyi ayırır.
// Canlı (vkLive): ≥ 20 + 20 sonuç ve ≥ 0.5 puan fark. Olumsuz kural canlıysa sinyal "ℹ️ bilgi" notu alır, olumlu kural "✅" notu — fikir SİLİNMEZ.
// Saf fonksiyonlar; mumlar artan sırada { ts, open, high, low, close, volume }.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

export const VK = { EXT_ATR: 7, RELOCK_D: 5, GAP: -0.05, GAP_D: 3, EARN_BD: 2, DIST_W: 25, DIST_N: 5, DIST_MIN: -0.002, FTD: 0.0125,
  RS_MIN: 80, PX: 3, MCAP_B: 0.3, ADR: 0.02, VOL10: 5e5, LIVE_N: 20, LIVE_GAP: 0.005 };
export const VK_RULES = {
  uzama: "Uzama (50g ort. + 7 ATR)", yenigiris: "Stop sonrası yeniden giriş (5 gün)", gapdown: "Sert gap down sonrası 3 gün",
  bilonce: "Bilançoya ≤ 2 iş günü", dagitim: "Dağıtım günü rejimi (25 günde ≥ 5)", pmi: "Yeni siparişler düşüşte",
  rs80: "RS ≥ 80 (12 ay)", swing: "Swing profili", utha: "Heikin-Ashi + UT Bot + EMA 8/21", fincan: "Fincan-kulp",
};
export const VK_NEG = new Set(["uzama", "yenigiris", "gapdown", "bilonce", "dagitim", "pmi"]);   // kötü sonuç beklenen (uyarı) · gerisi olumlu (teyit)

const num = v => (typeof v === "number" && isFinite(v) ? v : null);
const dayOf = ts => new Date(ts).toISOString().slice(0, 10);
const sma = (r, n, i) => { if (i + 1 < n) return null; let s = 0; for (let k = i - n + 1; k <= i; k++) s += r[k].close; return s / n; };
const emaArr = (xs, n) => { const k = 2 / (n + 1), o = []; let e = null; for (const x of xs) { e = e == null ? x : x * k + e * (1 - k); o.push(e); } return o; };
const atrArr = (r, n) => { const o = []; let a = null; r.forEach((b, i) => { const pc = i ? r[i - 1].close : b.close, tr = Math.max(b.high - b.low, Math.abs(b.high - pc), Math.abs(b.low - pc)); a = a == null ? tr : (a * (n - 1) + tr) / n; o.push(a); }); return o; };
export const upTo = (rows, d) => { let i = -1; for (let k = 0; k < (rows || []).length; k++) if (dayOf(rows[k].ts) <= d) i = k; return i; };

// 1 · uzama: kapanış 50 günlük ortalamanın ≥ 7 ATR üstünde
export function extended(r, i) { const m = sma(r, 50, i), a = atrArr(r.slice(0, i + 1), 14).at(-1); return m != null && a > 0 && (r[i].close - m) / a >= VK.EXT_ATR; }
// 3 · son 3 seansta ≥ %5 aşağı açılış boşluğu
export function gapDown(r, i) { for (let j = Math.max(1, i - VK.GAP_D + 1); j <= i; j++) if (r[j].open / r[j - 1].close - 1 <= VK.GAP) return true; return false; }
// 5 · dağıtım günü (SPY ≥ %0.2 düşüş + hacim artışı, son 25 gün) ve takip günü (dipten 4.+ gün, ≥ %1.25 artış + hacim artışı)
export function distRegime(spy, i) {
  if (!spy || i < VK.DIST_W) return null;
  let dist = 0, lastDist = -1;
  for (let j = i - VK.DIST_W + 1; j <= i; j++) { const ch = spy[j].close / spy[j - 1].close - 1; if (ch <= VK.DIST_MIN && spy[j].volume > spy[j - 1].volume) { dist++; lastDist = j; } }
  let lo = i - VK.DIST_W + 1; for (let j = lo; j <= i; j++) if (spy[j].close < spy[lo].close) lo = j;
  let ftd = false; for (let j = lo + 4; j <= i; j++) { const ch = spy[j].close / spy[j - 1].close - 1; if (ch >= VK.FTD && spy[j].volume > spy[j - 1].volume && j > lastDist) ftd = true; }
  return { dist, ftd, off: dist >= VK.DIST_N && !ftd };
}
// 6 · RS puanı (IBD tarzı: son 3 ay ×2 + 6 · 9 · 12 ay) → evrende yüzdelik 1–99
export function rsScore(r, i) { const b = n => (i - n >= 0 && r[i - n].close > 0 ? r[i].close / r[i - n].close - 1 : null), q = [b(63), b(126), b(189), b(252)]; return q.every(v => v != null) ? 0.4 * q[0] + 0.2 * q[1] + 0.2 * q[2] + 0.2 * q[3] : null; }
export function rsRank(scores) {
  const e = Object.entries(scores).filter(([, v]) => num(v) != null).sort((a, b) => a[1] - b[1]), n = e.length;
  return Object.fromEntries(e.map(([k], j) => [k, n > 1 ? Math.max(1, Math.min(99, Math.round(1 + (98 * j) / (n - 1)))) : 50]));
}
// 7 · swing profili: fiyat ≥ $3 · günlük > %0.01 · piyasa değeri ≥ 300M · 20g ADR > %2 · 10g hacim > 500 bin · EMA 21 ve 50 üstü (float verisi yok → yok sayılır)
export function swingProfile(r, i, mcapB = null) {
  if (i < 50 || !(r[i].close >= VK.PX) || !(r[i].close / r[i - 1].close - 1 > 0.0001) || !(mcapB >= VK.MCAP_B)) return false;
  let adr = 0, v = 0; for (let j = i - 19; j <= i; j++) adr += r[j].high / r[j].low - 1; for (let j = i - 9; j <= i; j++) v += r[j].volume || 0;
  const c = r.slice(0, i + 1).map(b => b.close), e21 = emaArr(c, 21).at(-1), e50 = emaArr(c, 50).at(-1);
  return adr / 20 > VK.ADR && v / 10 > VK.VOL10 && r[i].close > e21 && r[i].close > e50;
}
// 9 · Heikin-Ashi + UT Bot (anahtar 1, ATR 10, kaynak HA kapanış) + EMA 8 > 21 — giriş/stop yine GERÇEK fiyattan
export function heikin(r) { const o = []; r.forEach((b, i) => { const c = (b.open + b.high + b.low + b.close) / 4, op = i ? (o[i - 1].open + o[i - 1].close) / 2 : (b.open + b.close) / 2; o.push({ open: op, close: c }); }); return o; }
export function utBull(r, i, key = 1, n = 10) {
  if (i < n + 2) return false;
  const s = r.slice(0, i + 1), ha = heikin(s).map(x => x.close), at = atrArr(s, n); let st = ha[0];
  for (let j = 1; j < ha.length; j++) { const L = key * at[j], x = ha[j], p = ha[j - 1];
    st = x > st && p > st ? Math.max(st, x - L) : x < st && p < st ? Math.min(st, x + L) : x > st ? x - L : x + L; }
  const h = heikin(s).at(-1), c = s.map(b => b.close);
  return ha.at(-1) > st && h.close > h.open && emaArr(c, 8).at(-1) > emaArr(c, 21).at(-1);
}
// 11 · fincan-kulp: sol dudak → %12–35 derin fincan (≥ 35 gün) → sağ dudak sol dudağın %5 yakınında → 5–25 günlük kulp (≤ %12 geri çekilme, fincanın üst yarısında) → fiyat kulp tepesine %3 yakın
export function cupHandle(r, i) {
  if (i < 120) return false;
  const c = j => r[j].close, a = Math.max(0, i - 260);
  let L = a; for (let j = a; j <= i - 40; j++) if (c(j) > c(L)) L = j;
  let R = -1; for (let j = i - 25; j <= i - 5; j++) if (j > L && (R < 0 || c(j) > c(R))) R = j;
  if (R < 0 || R - L < 35 || c(R) < c(L) * 0.95) return false;
  let B = L; for (let j = L; j <= R; j++) if (c(j) < c(B)) B = j;
  const depth = 1 - c(B) / c(L); if (depth < 0.12 || depth > 0.35) return false;
  let hl = Infinity; for (let j = R; j <= i; j++) hl = Math.min(hl, c(j));
  return hl >= c(R) * 0.88 && hl >= c(B) + 0.5 * (c(L) - c(B)) && c(i) >= c(R) * 0.97;
}
// 12 · yeni siparişler (Census AMTMNO, FRED): son 3 ay ortalaması önceki 3 aydan düşükse "düşüşte"
export function ordersDown(vals) { const v = (vals || []).filter(x => num(x) != null); if (v.length < 6) return null; const a = v.slice(-3), b = v.slice(-6, -3), m = x => x.reduce((s, y) => s + y, 0) / x.length; return m(a) < m(b); }
export function parseFredCsv(txt) { return String(txt || "").trim().split("\n").slice(1).map(l => +l.split(",")[1]).filter(x => isFinite(x)); }

// İş günü farkı (hafta sonu hariç)
const bdays = (a, b) => { let n = 0; const d = new Date(a + "T12:00:00Z"), e = new Date(b + "T12:00:00Z"); while (d < e) { d.setUTCDate(d.getUTCDate() + 1); if (d.getUTCDay() % 6) n++; } return n; };
// Giriş anı etiketleri (tb): ctx = { book, earn: { SYM: "YYYY-MM-DD" }, rs: { SYM: [rs, swing] }, ordersDown }
export function vkEntryTags(t, ctx = {}) {
  if (t.dir === "P") return [];
  const out = [], e = ctx.earn?.[t.sym];
  if (e && e >= t.d && bdays(t.d, e) <= VK.EARN_BD) out.push("bilonce");
  const lim = new Date(Date.parse(t.d + "T12:00:00Z") - VK.RELOCK_D * 864e5).toISOString().slice(0, 10);
  if ((ctx.book || []).some(b => b !== t && b.sym === t.sym && b.res === "STOP" && b.end >= lim && b.stop > 0 && t.entry > b.stop)) out.push("yenigiris");
  const rs = ctx.rs?.[t.sym]; if (rs?.[0] >= VK.RS_MIN) out.push("rs80"); if (rs?.[1]) out.push("swing");
  if (ctx.ordersDown) out.push("pmi");
  return out;
}
// Mum etiketleri (girişin kapanışına kadar olan veriyle — ileriye bakmaz)
export function vkBarTags(t, rows, spy) {
  if (t.dir === "P") return [];
  const i = upTo(rows, t.d); if (i < 60) return [];
  const out = [];
  if (extended(rows, i)) out.push("uzama");
  if (gapDown(rows, i)) out.push("gapdown");
  if (distRegime(spy, upTo(spy, t.d))?.off) out.push("dagitim");
  if (utBull(rows, i)) out.push("utha");
  if (cupHandle(rows, i)) out.push("fincan");
  return out;
}
// 8 · kademeli kâr alma (GÖLGE): %25 +1R'de (stop başa baş) · %25 +2R'de · kalan EMA21 altı kapanışta ya da trade bitiminde
export function scaleOut(t, rows) {
  if (t.dir === "P" || !(t.entry > 0) || !(t.stop > 0) || t.stop >= t.entry || !t.end) return null;
  const R = t.entry - t.stop, j0 = rows.findIndex(b => dayOf(b.ts) > t.d), j1 = upTo(rows, t.end); if (j0 < 0 || j1 < j0) return null;
  const e21 = emaArr(rows.map(b => b.close), 21); let left = 1, got = 0, st = t.stop, stage = 0;
  for (let j = j0; j <= j1 && left > 0; j++) { const b = rows[j];
    if (b.low <= st) { got += left * (st / t.entry - 1); left = 0; break; }
    if (stage === 0 && b.high >= t.entry + R) { got += 0.25 * (R / t.entry); left -= 0.25; st = t.entry; stage = 1; }
    if (stage === 1 && b.high >= t.entry + 2 * R) { got += 0.25 * (2 * R / t.entry); left -= 0.25; stage = 2; }
    if (stage >= 1 && b.close < e21[j]) { got += left * (b.close / t.entry - 1); left = 0; } }
  if (left > 0) got += left * (rows[j1].close / t.entry - 1);
  return +got.toFixed(4);
}
// Karne: etiketli ↔ etiketsiz (% getiri) + kademeli çıkış gölgesi
export function vkSplit(book, D = 180, now = Date.now()) {
  const ok = (book || []).filter(t => t.vt && t.dir !== "P" && num(t.ret) != null && t.res && t.res !== "YOK" && Date.parse(t.d) >= now - D * 864e5);
  const agg = xs => (xs.length ? { n: xs.length, avg: +(xs.reduce((s, x) => s + x, 0) / xs.length).toFixed(4), win: +(xs.filter(x => x > 0).length / xs.length).toFixed(3) } : { n: 0, avg: null, win: null });
  const split = Object.fromEntries(Object.keys(VK_RULES).map(k => [k, { y: agg(ok.filter(t => t.vt.includes(k)).map(t => t.ret)), n: agg(ok.filter(t => !t.vt.includes(k)).map(t => t.ret)) }]));
  const so = ok.filter(t => num(t.ret2) != null);
  return { split, so: so.length ? { n: so.length, base: agg(so.map(t => t.ret)).avg, alt: agg(so.map(t => t.ret2)).avg } : null };
}
export function vkLive(split) {
  const L = new Set();
  for (const [k, s] of Object.entries(split || {})) if (s?.y?.n >= VK.LIVE_N && s?.n?.n >= VK.LIVE_N && (VK_NEG.has(k) ? s.y.avg < s.n.avg - VK.LIVE_GAP : s.y.avg > s.n.avg + VK.LIVE_GAP)) L.add(k);
  return L;
}
// Canlı kural notu (sinyal mesajına): ℹ️ uyarı / ✅ teyit — yalnız karnede kanıtlanmış kurallar
export const vkNote = (tags, live) => tags.filter(k => live.has(k)).map(k => `${VK_NEG.has(k) ? "ℹ️" : "✅"} ${VK_RULES[k]}`).join(" · ");
export function fmtVkKarne(K, live = new Set()) {
  const p = v => (v == null ? "—" : `${v >= 0 ? "+" : "−"}%${Math.abs(v * 100).toFixed(1)}`);
  return ["🎓 TRADE MOTORU EĞİTİMİ KURALLARI (hisse fikirleri · etiketli ↔ etiketsiz)", ...Object.entries(VK_RULES).map(([k, lab]) => {
    const s = K?.split?.[k] || { y: { n: 0 }, n: { n: 0 } };
    return `${live.has(k) ? "✅" : "ℹ️"} ${lab}: ${s.y.n} fikir ${p(s.y.avg)} ↔ ${s.n.n} fikir ${p(s.n.avg)}`;
  }), K?.so ? `📐 Kademeli kâr alma (gölge): ${K.so.n} fikir · mevcut çıkış ${p(K.so.base)} ↔ kademeli ${p(K.so.alt)}` : "📐 Kademeli kâr alma (gölge): sonuç bekleniyor",
  K?.reg ? `📉 SPY dağıtım günü (25 gün): ${K.reg.dist}${K.reg.ftd ? " · takip günü geldi" : ""}${K.reg.off ? " · temkin" : ""}` : null,
  "✅ canlı (not düşer, fikir silinmez) · ℹ️ ölçülüyor (≥ 20 + 20 sonuç, ≥ 0.5 puan fark) · yalnız ALIM"].filter(Boolean).join("\n");
}
// RS + swing haritası süreçler arası (RUNNER_TEMP) — tarama yazar, tb okur
const RS_FILE = join(process.env.RUNNER_TEMP || tmpdir(), "eagle_rs.json");
export const writeRS = m => { try { writeFileSync(RS_FILE, JSON.stringify(m)); } catch {} };
export const readRS = () => { try { return JSON.parse(readFileSync(RS_FILE, "utf8")); } catch { return {}; } };

// 10 · SAYI DENETÇİSİ (yayın öncesi, ara denetçi): NaN/sonsuz değer · bantta sıfır/eksi fiyat · günlük değişim > %80 · endeks fiyatı bozuk
export function numAudit(snap) {
  const bad = [], walk = (o, p, d) => {
    if (o == null || d > 7) return;
    if (typeof o === "number") { if (!isFinite(o)) bad.push(p); return; }
    if (Array.isArray(o)) { for (const v of o.slice(0, 500)) walk(v, p, d + 1); return; }
    if (typeof o === "object") for (const [k, v] of Object.entries(o)) walk(v, p ? `${p}.${k}` : k, d + 1);
  };
  walk(snap?.market, "market", 0);
  for (const x of snap?.tape || []) { if (!(x.p > 0)) bad.push(`bant ${x.s}`); else if (Math.abs(x.c || 0) > 0.8) bad.push(`bant ${x.s} değişim`); }
  for (const x of snap?.market?.ixq || []) if (x.p != null && !(x.p > 0)) bad.push(`endeks ${x.k}`);
  return [...new Set(bad)].slice(0, 20);
}
