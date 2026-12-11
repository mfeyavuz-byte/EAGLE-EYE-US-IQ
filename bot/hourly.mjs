// ⏱ SAATLİK GRAFİK (#31, #35) — site 1H / 1A: her hisse için son 22 seansın saatlik kapanışları 05:00 … 20:00 NY (açılış öncesi + seans + kapanış sonrası).
// Alpaca 1 saatlik mumunun KAPANIŞI kullanılır: 04:00 mumu → 05:00 … 15:00 mumu → 16:00 kapanış … 19:00 mumu → 20:00. Kaynak SIP (konsolide, 15 dk gecikmeli; iex seans dışını yalnız 08:00–09:30 / 16:00–17:00 verir). Gece seansı (20:00–04:00) yok. Grafik Gist'ine ih_00..ih_31.json (bucketOf ile — site aynı parçayı indirir).
// Yerel önbellek (RUNNER_TEMP) + yeni makinede yayındaki dosyalardan geri yükleme → her gün yalnız yeni seans çekilir. Yalnız piyasa verisi.
import { ghFail } from "./ghlimit.mjs";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { intradayBars } from "../data/alpaca.mjs";
import { nyParts, nyTs } from "../data/market.mjs";
import { bucketOf, HIST_BUCKETS } from "./history.mjs";
import { histRef } from "./intraday.mjs";

export const HOURLY = { V: 3, SESS: 22, EVERY_MS: 30 * 60e3, FULL_DAYS: 34, FULL_CHUNK: 10, DAY_CHUNK: 300, BACKFILL: 500, GAP_MS: 350 };
const CACHE = join(process.env.RUNNER_TEMP || tmpdir(), "eagle_hourly.json");
const r = x => (x >= 1 ? Math.round(x * 100) / 100 : Math.round(x * 1e4) / 1e4);
const dOf = m => nyParts(new Date(m * 60e3)).date;

// Alpaca 1 saatlik mumlar [{ ts (başlangıç), close }] → [[kapanış dakikası (epoch dk), kapanış]] yalnız hafta içi 04:00–19:00 başlangıçlı
export function sessHours(bars) {
  const out = [];
  for (const b of bars || []) {
    if (!(b?.close > 0)) continue; const P = nyParts(new Date(b.ts));
    if (P.wd === "Sat" || P.wd === "Sun" || P.mins % 60 || P.mins < 240 || P.mins > 1140) continue;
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
// meta: { v (veri sürümü), u (geçiş sürerken yeniden çekilmiş hisseler) } → yeni makine geçişe kaldığı yerden devam eder
export function encodeHours(cache, meta = {}) {
  const files = {};
  for (let b = 0; b < HIST_BUCKETS; b++) files["ih_" + String(b).padStart(2, "0") + ".json"] = { ax: [], s: {}, v: meta.v || 0 };
  const by = {};
  for (const [sym, a] of Object.entries(cache || {})) if (a?.length > 1) (by["ih_" + String(bucketOf(sym)).padStart(2, "0") + ".json"] ||= []).push([sym, a]);
  for (const [k, list] of Object.entries(by)) {
    const ax = [...new Set(list.flatMap(([, a]) => a.map(x => x[0])))].sort((x, y) => x - y), ix = new Map(ax.map((m, i) => [m, i]));
    files[k].ax = ax; if (!meta.v && meta.u) { files[k].u = list.map(([x]) => x).filter(x => meta.u[x]); files[k].uv = HOURLY.V; }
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
    const s = Object.assign({}, ...parts.map(decode));
    if (Object.keys(s).length > 50) C = { s, v: parts.every(p => p?.v === HOURLY.V) ? HOURLY.V : 0, u: Object.fromEntries(parts.flatMap(p => (p?.uv === HOURLY.V && p.u) || []).map(x => [x, 1])) };
  }
  // güncel hisseler: yalnız son kayıtlı günden bugüne (ucuz) · geçmişi eksik / eski sürüm (seans dışı yok) olanlar: tam ay, turda en çok BACKFILL hisse, günde bir deneme
  const s = { ...(C?.s || {}) }, tried = C?.uv === HOURLY.V ? { ...(C?.tried || {}) } : {}, u = C?.uv === HOURLY.V ? { ...(C?.u || {}) } : {}, today = nyParts(new Date(now)).date;
  const last = Math.max(0, ...Object.values(s).map(a => a?.at(-1)?.[0] || 0)) || null;   // en son veri (SPY'ye bağlı değil)
  let v = C?.v === HOURLY.V ? HOURLY.V : 0;
  const cur = x => s[x]?.length >= 7 && now - s[x].at(-1)[0] * 60e3 < 6 * 864e5, has = x => cur(x) && (v || u[x]);
  const fullStart = new Date(nyTs(new Date(now - HOURLY.FULL_DAYS * 864e5).toISOString().slice(0, 10), 4, 0)).toISOString();
  const dayStart = last && now - last * 60e3 < 6 * 864e5 ? new Date(nyTs(dOf(last), 4, 0)).toISOString() : fullStart;
  const back = syms.filter(x => !has(x) && tried[x] !== today).slice(0, HOURLY.BACKFILL), bs = new Set(back), upd = syms.filter(x => cur(x) && !bs.has(x));
  let got = 0, fail = 0; const okB = new Set(), gotB = new Set(), bad = [], raw = {};
  const pull = async (list, start, ch, done, gotS) => { for (let i = 0; i < list.length; i += ch) {
    let bars = await intradayBars(list.slice(i, i + ch), start, "1Hour", { feed: "sip", maxPages: 10 }).catch(() => null);
    if (!bars) { await new Promise(r => setTimeout(r, 2000)); bars = await intradayBars(list.slice(i, i + ch), start, "1Hour", { feed: "sip", maxPages: 10 }).catch(() => null); }
    if (!bars && ch > 1) {                                                     // tek bozuk sembol (geçersiz/kalkmış) tüm isteği düşürür → tek tek dene
      bars = {}; for (const x of list.slice(i, i + ch)) { const one = await intradayBars([x], start, "1Hour", { feed: "sip", maxPages: 10 }).catch(() => null); if (one) Object.assign(bars, one); else bad.push(x); await new Promise(r => setTimeout(r, HOURLY.GAP_MS)); }
      if (!Object.keys(bars).length) bars = null; }
    if (!bars) { fail++; continue; }                                         // başarısız parça "denendi" sayılmaz → sonraki turda yeniden
    for (const x of list.slice(i, i + ch)) if (!bars._part || bars[x]?.length) done?.add(x);   // yarım yanıtta verisi gelmeyen "denendi" sayılmaz
    for (const [sym, arr] of Object.entries(bars)) { raw[sym] = [arr?.length || 0, arr?.[0]?.ts]; const h = sessHours(arr); if (h.length) { s[sym] = mergeHours(s[sym], h); got++; gotS?.add(sym); } }
    await new Promise(r => setTimeout(r, HOURLY.GAP_MS)); } };
  await pull(upd, dayStart, HOURLY.DAY_CHUNK);
  await pull(back, fullStart, HOURLY.FULL_CHUNK, okB, gotB); for (const x of okB) { tried[x] = today; if (gotB.has(x)) u[x] = 1; }
  if (!v && syms.every(x => u[x] || tried[x] === today)) { v = HOURLY.V; for (const k of Object.keys(u)) delete u[k]; }   // geçiş bitti
  if (!got) { console.log(`[1S] saatlik veri gelmedi (hata ${fail})`); return false; }
  try { writeFileSync(CACHE, JSON.stringify({ s, tried, u, v, uv: HOURLY.V })); } catch {}
  const files = encodeHours(s, { v, u });
  // seans dışı saatlerle veri ~2 katı → iki yazımda (her biri bugünkü tek yazım boyutunda)
  const E = Object.entries(files), half = Math.ceil(E.length / 2); let ok = true, size = 0;
  for (const part of [E.slice(0, half), E.slice(half)]) {
    const body = JSON.stringify({ files: Object.fromEntries(part.map(([k, v]) => [k, { content: JSON.stringify(v) }])) }); size += body.length;
    ok = (await fetch(`https://api.github.com/gists/${hr.id}`, { method: "PATCH", headers: H, body }).then(async x => (x.ok || await ghFail("1S", x), x.ok)).catch(() => false)) && ok; }
  if (ok) { st.ihTs = now; st.ihD = today; st.ihPart = syms.some(x => !has(x) && tried[x] !== today); }
  if (bad.length) console.log(`[1S] Alpaca reddetti: ${bad.slice(0, 20).join(" ")}`);
  { const nd = back.filter(x => !gotB.has(x)).slice(0, 12); const nds = nd.map(x => `${x}(ham ${raw[x]?.[0] ?? "yok"}${raw[x]?.[1] ? " · ilk " + new Date(raw[x][1]).toISOString().slice(0, 16) : ""})`).join(" ");
    if (nd.length) console.log(`[1S] verisi gelmeyen: ${nds}`);
    st.ihDiag = { ts: now, n: Object.keys(s).length, of: syms.length, v, back: back.length, fail, bad: bad.slice(0, 10), nd: nds.slice(0, 400), spy: s.SPY?.length || 0 }; }   // canlı teşhis (market.ihDiag)
  console.log(`[1S] SPY ${s.SPY?.length || 0} nokta · ${bs.has("SPY") ? (okB.has("SPY") ? "çekildi" : "parça hatası") : has("SPY") ? "güncel" : "bugün denendi"}`);   // teşhis: SPY yayında yoktu (12-11)   // ihPart: eksik geçmiş sürüyor → seans dışında da devam
  console.log(`[1S] saatlik ${got} güncellendi · ${okB.size}/${back.length} tamamlandı${v ? "" : ` · seans dışı geçişi ${Object.keys(u).length}`} · toplam ${Object.keys(s).length}/${syms.length} · hata ${fail} · ${(size / 1e6).toFixed(1)} MB · ${ok ? "yazıldı" : "YAZILAMADI"}`);
  return ok;
}
