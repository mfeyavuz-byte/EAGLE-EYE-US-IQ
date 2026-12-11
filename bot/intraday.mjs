// 📈 GÜN İÇİ GRAFİK (site "1G") — bugünün 5 dakikalık mumları (kapanış) her hisse için grafik Gist'ine (h_*.json ile aynı yer)
// 32 parça hâlinde yazılır: ii_00..ii_31.json. Site yalnız açılan hissenin parçasını indirir. Seans içinde ~5 dk'da bir (bot/intra5.mjs),
// kapanıştan sonra son kez. Yalnız piyasa verisi. Parça seçimi bot/history.mjs bucketOf ile birebir aynı (site de aynısını kullanır).
import { intradayBars } from "../data/alpaca.mjs";
import { bucketOf, HIST_BUCKETS } from "./history.mjs";

export const INTRA = { STEP: 300e3, EVERY_MS: 270e3, CHUNK: 150 };   // seansta ≤5 dk'da bir (bot/intra5.mjs + run.mjs ortak damga)
const r = x => (x >= 1 ? Math.round(x * 100) / 100 : Math.round(x * 1e4) / 1e4);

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
    ((files[k] ||= { d, t0, step: INTRA.STEP, s: {} }).s)[sym] = { pc: pcOf(sym), c: c.slice(0, lastIx + 1) };
  }
  for (let b = 0; b < HIST_BUCKETS; b++) { const k = "ii_" + String(b).padStart(2, "0") + ".json"; files[k] ||= { d, t0, step: INTRA.STEP, s: {} }; }
  return files;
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
  const ok = await fetch(`https://api.github.com/gists/${hr.id}`, { method: "PATCH", headers: H, body }).then(x => x.ok).catch(() => false);
  if (ok) st.intraTs = Date.now();
  console.log(`[1G] ${Object.keys(bars).length} hisse · ${ok ? "yazıldı" : "YAZILAMADI"}`);
  return ok;
}
