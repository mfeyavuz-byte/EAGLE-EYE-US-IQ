// 📈 GÜN İÇİ GRAFİK (site "1G") — bugünün 5 dakikalık mumları (kapanış) her hisse için grafik Gist'ine (h_*.json ile aynı yer)
// 32 parça hâlinde yazılır: ii_00..ii_31.json. Site yalnız açılan hissenin parçasını indirir. Seans içinde ~5 dk'da bir (bot/intra5.mjs),
// kapanıştan sonra son kez. Yalnız piyasa verisi. Parça seçimi bot/history.mjs bucketOf ile birebir aynı (site de aynısını kullanır).
import { ghBlocked, ghFail } from "./ghlimit.mjs";
import { intradayBars } from "../data/alpaca.mjs";
import { nyParts, nyTs } from "../data/market.mjs";
import { bucketOf, HIST_BUCKETS } from "./history.mjs";

export const INTRA = { STEP: 300e3, EVERY_MS: 270e3, CHUNK: 150 };   // seansta ≤5 dk'da bir (bot/intra5.mjs + run.mjs ortak damga)
const r = x => (x >= 1 ? Math.round(x * 100) / 100 : Math.round(x * 1e4) / 1e4);
// 📊 5 dk hacim: 100 hisse birimi, 2 anlamlı basamak (dosya küçük kalır; grafik yalnız oran gösterir)
export const vr = v => { const u = Math.round((v || 0) / 100); if (u < 100) return u; const p = 10 ** (Math.floor(Math.log10(u)) - 1); return Math.round(u / p) * p; };
export function volSlots(arr, base, n) { const v = new Array(Math.max(0, n)).fill(0); for (const b of arr || []) { const i = Math.round((b.ts - base) / INTRA.STEP); if (i >= 0 && i < n) v[i] = vr(b.volume); } return v; }

// bars: { SYM: [{ ts, close }] } → parça dosyaları { "ii_07.json": { d, t0, step, s: { SYM: { pc, c: [..] } } } }
export function encodeIntra(bars, t0, d, pcOf = () => null, now = Date.now()) {
  const n = Math.max(0, Math.min(78, Math.floor((now - t0) / INTRA.STEP))), files = {};
  for (const [sym, arr] of Object.entries(bars || {})) {
    if (!arr?.length || !n) continue;
    const c = new Array(n).fill(null);
    for (const b of arr) { const i = Math.round((b.ts - t0) / INTRA.STEP); if (i >= 0 && i < n && b.close > 0) c[i] = r(b.close); }
    let lastIx = -1; for (let i = 0; i < n; i++) if (c[i] != null) lastIx = i;
    if (lastIx < 1) continue;
    for (let i = 1; i <= lastIx; i++) if (c[i] == null) c[i] = c[i - 1];               // işlem olmayan 5 dk: önceki kapanış
    const k = "ii_" + String(bucketOf(sym)).padStart(2, "0") + ".json";
    ((files[k] ||= { d, t0, step: INTRA.STEP, s: {} }).s)[sym] = { pc: pcOf(sym), c: c.slice(0, lastIx + 1), v: volSlots(arr, t0, lastIx + 1) };
  }
  for (let b = 0; b < HIST_BUCKETS; b++) { const k = "ii_" + String(b).padStart(2, "0") + ".json"; files[k] ||= { d, t0, step: INTRA.STEP, s: {} }; }
  return files;
}

// 🌅🌆 1G SEANS DIŞI AYRINTI: açılış öncesi (04:00–09:30) + kapanış sonrası (16:00–20:00) 5 dk kapanışları → ie_XX.json
// { d, t0: 04:00, t1: 16:00, step, s: { SYM: [öncesi[], sonrası[]] } } · boş 5 dk = önceki kapanış (ilk işlemden önce 0) · yalnız seans dışı işlemi olan hisseler
export const IEXT = { PRE_N: 66, POST_N: 48 };
export function extSlots(arr, base, N, now) {
  const n = Math.max(0, Math.min(N, Math.floor((now - base) / INTRA.STEP))), c = new Array(n).fill(0);
  let any = false;
  for (const b of arr || []) { const i = Math.round((b.ts - base) / INTRA.STEP); if (i >= 0 && i < n && b.close > 0) { c[i] = r(b.close); any = true; } }
  if (!any) return [];
  let last = n - 1; while (last > 0 && !c[last]) last--;                            // sondaki boşluk (henüz veri yok) kırpılır
  for (let i = 1; i <= last; i++) if (!c[i] && c[i - 1]) c[i] = c[i - 1];
  return c.slice(0, last + 1);
}
export function encodeExtIntra(pre, post, d, t0, t1, now = Date.now()) {
  const files = {}, F = k => (files[k] ||= { d, t0, t1, step: INTRA.STEP, s: {} });
  for (const sym of new Set([...Object.keys(pre || {}), ...Object.keys(post || {})])) {
    const P = extSlots(pre?.[sym], t0, IEXT.PRE_N, now), Q = extSlots(post?.[sym], t1, IEXT.POST_N, now);
    if (P.length < 2 && Q.length < 2) continue;
    F("ie_" + String(bucketOf(sym)).padStart(2, "0") + ".json").s[sym] = [P, Q, volSlots(pre?.[sym], t0, P.length), volSlots(post?.[sym], t1, Q.length)];   // [öncesi, sonrası, öncesi hacim, sonrası hacim]
  }
  for (let b = 0; b < HIST_BUCKETS; b++) F("ie_" + String(b).padStart(2, "0") + ".json");
  return files;
}
// 🌙 GECE SEANSI (20:00–04:00 NY, 23/5): Alpaca overnight anlık fiyatı 5 dk'da bir biriktirilir (geçmiş mum yok) → in_XX.json
// { dn: gecenin bittiği gün, tn: 20:00 başlangıcı, step, s: { SYM: [kapanışlar] } } · boş 5 dk = önceki fiyat (ilk işlemden önce 0)
export const INGT = { N: 108 };                                                   // 8 saat; kışa geçiş gecesi 9 saat (20:00 EDT → 04:00 EST) → 108 dilim
// içinde bulunulan (ya da son) gecenin başlangıcı (20:00 NY) ve bittiği gün (04:00'ün tarihi) · 00:00–04:00 arası önceki akşama bağlanır
export function nightWin(now = Date.now()) {
  const P = nyParts(new Date(now)), d = P.date;
  const tn = P.mins >= 1200 ? nyTs(d, 20, 0) : nyTs(nyParts(new Date(nyTs(d, 4, 0) - 12 * 3600e3)).date, 20, 0);
  return { tn, dn: nyParts(new Date(tn + 9 * 3600e3)).date };
}
export function nightAdd(C, snap) { for (const [s, x] of Object.entries(snap || {})) { const i = Math.floor((x.t - C.tn) / INTRA.STEP); if (x.p > 0 && i >= 0 && i < INGT.N) (C.s[s] ||= [])[i] = r(x.p); } return C; }
export function encodeNight(C, now = Date.now()) {
  const files = {}, F = k => (files[k] ||= { dn: C.dn, tn: C.tn, step: INTRA.STEP, s: {} }), n = Math.max(0, Math.min(INGT.N, Math.floor((now - C.tn) / INTRA.STEP) + 1));
  for (const [sym, a] of Object.entries(C.s || {})) {
    const c = Array.from({ length: n }, (_, i) => a[i] || 0); let last = n - 1; while (last > 0 && !c[last]) last--;
    for (let i = 1; i <= last; i++) if (!c[i] && c[i - 1]) c[i] = c[i - 1];
    if (c.slice(0, last + 1).filter(Boolean).length >= 2) F("in_" + String(bucketOf(sym)).padStart(2, "0") + ".json").s[sym] = c.slice(0, last + 1);
  }
  for (let b = 0; b < HIST_BUCKETS; b++) F("in_" + String(b).padStart(2, "0") + ".json");
  return files;
}
// seans dışı 5 dk mumlar: SIP (15 dk gecikmeli, 04:00'ten tam) + IEX (son 20 dk, canlı; IEX seans dışı 08–09:30 / 16–17) → [from, to)
export async function pullExt(syms, from, to, now = Date.now()) {
  const out = {}, add = (b, live) => { for (const [s, arr] of Object.entries(b || {})) { const m = new Map((out[s] || []).map(x => [x.ts, x]));
    for (const x of arr) if (x.ts >= from && x.ts < to && (live || !m.has(x.ts))) m.set(x.ts, x); out[s] = [...m.values()].sort((a, c) => a.ts - c.ts); } };
  for (let i = 0; i < syms.length; i += INTRA.CHUNK) {
    const ch = syms.slice(i, i + INTRA.CHUNK);
    add(await intradayBars(ch, new Date(from).toISOString(), "5Min", { feed: "sip", maxPages: 10 }).catch(() => null), false);
    if (now - 20 * 60e3 < to) add(await intradayBars(ch, new Date(Math.max(from, now - 20 * 60e3)).toISOString(), "5Min").catch(() => null), true);
  }
  for (const s of Object.keys(out)) if (!out[s].length) delete out[s];
  return out;
}
export async function extIntraWrite(files) {
  if (ghBlocked()) return false;                                               // 🚦 GitHub sınırında grafik yazımı bekler
  const TOKEN = process.env.GH_GIST_TOKEN || "", PID = process.env.PANEL_GIST_ID || "";
  if (!TOKEN || !PID) return false;
  const H = { Authorization: "Bearer " + TOKEN, Accept: "application/vnd.github+json", "User-Agent": "eagle-eye-intra", "content-type": "application/json" };
  const hr = await histRef(H, PID); if (!hr?.id) return false;
  const body = JSON.stringify({ files: Object.fromEntries(Object.entries(files).map(([k, v]) => [k, { content: JSON.stringify(v) }])) });
  return fetch(`https://api.github.com/gists/${hr.id}`, { method: "PATCH", headers: H, body }).then(async x => (x.ok || await ghFail("1G seans dışı", x), x.ok)).catch(() => false);
}

// Grafik Gist'inin kimliği panel Gist'indeki histref.json'dan (araştırma işi yazar)
let ref = null;
export async function histRef(H, PID) {
  if (ref) return ref;
  const j = await fetch(`https://api.github.com/gists/${PID}`, { headers: H }).then(x => (x.ok ? x.json() : null)).catch(() => null);
  try { ref = JSON.parse(j?.files?.["histref.json"]?.content || "null"); } catch {}
  return ref;
}

// syms: tüm evren · t0: bugünün 09:30 NY (ms) · pcOf: dünkü kapanış
export async function intraPublish(st, syms, t0, d, pcOf, { force = false } = {}) {
  if (ghBlocked()) return false;                                               // 🚦 GitHub sınırında grafik yazımı bekler
  const TOKEN = process.env.GH_GIST_TOKEN || "", PID = process.env.PANEL_GIST_ID || "";
  if (!TOKEN || !PID || (!force && st.intraTs && Date.now() - st.intraTs < INTRA.EVERY_MS)) return false;
  const H = { Authorization: "Bearer " + TOKEN, Accept: "application/vnd.github+json", "User-Agent": "eagle-eye-intra", "content-type": "application/json" };
  const hr = await histRef(H, PID);
  if (!hr?.id) return false;
  const bars = {};
  for (let i = 0; i < syms.length; i += INTRA.CHUNK) Object.assign(bars, (await intradayBars(syms.slice(i, i + INTRA.CHUNK), new Date(t0).toISOString(), "5Min").catch(() => null)) || {});
  if (!Object.keys(bars).length) return false;
  const files = encodeIntra(bars, t0, d, pcOf);
  const body = JSON.stringify({ files: Object.fromEntries(Object.entries(files).map(([k, v]) => [k, { content: JSON.stringify(v) }])) });
  const ok = await fetch(`https://api.github.com/gists/${hr.id}`, { method: "PATCH", headers: H, body }).then(async x => (x.ok || await ghFail("1G", x), x.ok)).catch(() => false);
  if (ok) st.intraTs = Date.now();
  console.log(`[1G] ${Object.keys(bars).length} hisse · ${ok ? "yazıldı" : "YAZILAMADI"}`);
  return ok;
}
