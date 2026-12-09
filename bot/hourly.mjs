// ⏱ SAATLİK GRAFİK (#31) — site 1H / 1A: her hisse için son 22 seansın seans saatlik kapanışları (10:00, 11:00 … 15:00, 16:00 NY).
// Alpaca 1 saatlik mumunun KAPANIŞI kullanılır: 09:00 mumu kapanışı = 10:00 seans fiyatı … 15:00 mumu kapanışı = 16:00 kapanış (açılış öncesi
// yalnız 09:00 mumunun açılış/yüksek/düşüğünü etkiler, kapanışı etkilemez). Grafik Gist'ine ih_00..ih_31.json (bucketOf ile — site aynı parçayı indirir).
// Yerel önbellek (RUNNER_TEMP) + yeni makinede yayındaki dosyalardan geri yükleme → her gün yalnız yeni seans çekilir. Yalnız piyasa verisi.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { intradayBars } from "../data/alpaca.mjs";
import { nyParts, nyTs } from "../data/market.mjs";
import { bucketOf, HIST_BUCKETS } from "./history.mjs";
import { histRef } from "./intraday.mjs";

export const HOURLY = { SESS: 22, EVERY_MS: 30 * 60e3, FULL_DAYS: 34, FULL_CHUNK: 10, DAY_CHUNK: 300, BACKFILL: 500, GAP_MS: 350 };
const CACHE = join(process.env.RUNNER_TEMP || tmpdir(), "eagle_hourly.json");
const r = x => (x >= 1 ? Math.round(x * 100) / 100 : Math.round(x * 1e4) / 1e4);
const dOf = m => nyParts(new Date(m * 60e3)).date;

// Alpaca 1 saatlik mumlar [{ ts (başlangıç), close }] → [[kapanış dakikası (epoch dk), kapanış]] yalnız hafta içi 09:00–15:00 başlangıçlı
export function sessHours(bars) {
  const out = [];
  for (const b of bars || []) {
    if (!(b?.close > 0)) continue; const P = nyParts(new Date(b.ts));
    if (P.wd === "Sat" || P.wd === "Sun" || P.mins % 60 || P.mins < 540 || P.mins > 900) continue;
    out.push([Math.round(b.ts / 60e3) + 60, r(b.close)]);
  }
  return out;
}
// eski + yeni (aynı dakika → yeni kazanır) · hisse başına son SESS seans
export function mergeHours(a, b, sess = HOURLY.SESS) {
  const m = new Map((a || []).map(x => [x[0], x])); for (const x of b || []) m.set(x[0], x);
  const s = [...m.values()].sort((x, y) => x[0] - y[0]), days = [...new Set(s.map(x => dOf(x[0])))].slice(-sess);
  return s.filter(x => days.includes(dOf(x[0])));
}
// önbellek { SYM: [[m, c]] } → { "ih_07.json": { ax: [m…], s: { SYM: [c…] } } } (parça içinde ortak zaman ekseni; boşluk = önceki kapanış, baştaki boşluk 0)
export function encodeHours(cache) {
  const files = {};
  for (let b = 0; b < HIST_BUCKETS; b++) files["ih_" + String(b).padStart(2, "0") + ".json"] = { ax: [], s: {} };
  const by = {};
  for (const [sym, a] of Object.entries(cache || {})) if (a?.length > 1) (by["ih_" + String(bucketOf(sym)).padStart(2, "0") + ".json"] ||= []).push([sym, a]);
  for (const [k, list] of Object.entries(by)) {
    const ax = [...new Set(list.flatMap(([, a]) => a.map(x => x[0])))].sort((x, y) => x - y), ix = new Map(ax.map((m, i) => [m, i]));
    files[k].ax = ax;
    for (const [sym, a] of list) { const c = new Array(ax.length).fill(0); for (const [m, v] of a) c[ix.get(m)] = v; for (let i = 1; i < c.length; i++) if (!c[i] && c[i - 1]) c[i] = c[i - 1]; files[k].s[sym] = c; }
  }
  return files;
}
const decode = f => Object.fromEntries(Object.entries(f?.s || {}).map(([s, c]) => [s, c.map((v, i) => [f.ax[i], v]).filter(x => x[1] > 0)]));
const readCache = () => { try { return JSON.parse(readFileSync(CACHE, "utf8")); } catch { return null; } };

// syms: tüm evren · force: süreyi bekleme (kapanış sonrası son yazım / hiç yazılmadıysa)
export async function hourlyStep(st, syms, { force = false, now = Date.now() } = {}) {
  const TOKEN = process.env.GH_GIST_TOKEN || "", PID = process.env.PANEL_GIST_ID || "";
  if (!TOKEN || !PID || (!force && st.ihTs && now - st.ihTs < HOURLY.EVERY_MS)) return false;
  const H = { Authorization: "Bearer " + TOKEN, Accept: "application/vnd.github+json", "User-Agent": "eagle-eye-hourly", "content-type": "application/json" };
  const hr = await histRef(H, PID); if (!hr?.id) return false;
  let C = readCache();
  if (!C && hr.owner) {                                                       // yeni makine → yayındaki dosyalardan geri yükle
    const parts = await Promise.all(Array.from({ length: HIST_BUCKETS }, (_, b) => fetch(`https://gist.githubusercontent.com/${hr.owner}/${hr.id}/raw/ih_${String(b).padStart(2, "0")}.json?t=${now}`).then(x => (x.ok ? x.json() : null)).catch(() => null)));
    const s = Object.assign({}, ...parts.map(decode)); if (Object.keys(s).length > 50) C = { s };
  }
  // geçmişi olan hisseler: yalnız son kayıtlı günden bugüne (ucuz) · geçmişi eksik olanlar: tam ay, turda en çok BACKFILL hisse, günde bir deneme
  const s = { ...(C?.s || {}) }, tried = { ...(C?.tried || {}) }, today = nyParts(new Date(now)).date, last = s.SPY?.at(-1)?.[0];
  const has = x => s[x]?.length >= 7 && now - s[x].at(-1)[0] * 60e3 < 6 * 864e5;
  const fullStart = new Date(nyTs(new Date(now - HOURLY.FULL_DAYS * 864e5).toISOString().slice(0, 10), 4, 0)).toISOString();
  const dayStart = last && has("SPY") ? new Date(nyTs(dOf(last), 4, 0)).toISOString() : fullStart;
  const back = syms.filter(x => !has(x) && tried[x] !== today).slice(0, HOURLY.BACKFILL), upd = syms.filter(has);
  let got = 0, fail = 0;
  const pull = async (list, start, ch) => { for (let i = 0; i < list.length; i += ch) {
    let bars = await intradayBars(list.slice(i, i + ch), start, "1Hour").catch(() => null);
    if (!bars) { await new Promise(r => setTimeout(r, 2000)); bars = await intradayBars(list.slice(i, i + ch), start, "1Hour").catch(() => null); }
    if (!bars) { fail++; continue; }
    for (const [sym, arr] of Object.entries(bars)) { const h = sessHours(arr); if (h.length) { s[sym] = mergeHours(s[sym], h); got++; } }
    await new Promise(r => setTimeout(r, HOURLY.GAP_MS)); } };
  await pull(upd, dayStart, HOURLY.DAY_CHUNK);
  await pull(back, fullStart, HOURLY.FULL_CHUNK); for (const x of back) tried[x] = today;
  if (!got) { console.log(`[1S] saatlik veri gelmedi (hata ${fail})`); return false; }
  try { writeFileSync(CACHE, JSON.stringify({ s, tried })); } catch {}
  const files = encodeHours(s);
  const body = JSON.stringify({ files: Object.fromEntries(Object.entries(files).map(([k, v]) => [k, { content: JSON.stringify(v) }])) });
  const ok = await fetch(`https://api.github.com/gists/${hr.id}`, { method: "PATCH", headers: H, body }).then(x => x.ok).catch(() => false);
  if (ok) { st.ihTs = now; st.ihD = today; st.ihPart = back.length > 0; }   // ihPart: eksik geçmiş sürüyor → seans dışında da devam
  console.log(`[1S] saatlik ${got} güncellendi · ${back.length} tamamlandı · toplam ${Object.keys(s).length}/${syms.length} · hata ${fail} · ${(body.length / 1e6).toFixed(1)} MB · ${ok ? "yazıldı" : "YAZILAMADI"}`);
  return ok;
}
