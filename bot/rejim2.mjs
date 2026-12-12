// (dosya adı: bot/rejim2.mjs — bot/macro.mjs önemli veri günleri takvimidir, ayrı)
// 🧭 MAKRO REJİM VERİSİ (#86, digital-oracle / tradermonty fikirleri) — anahtarsız kaynaklar, araştırma + canlı AYNI kod:
//   HY OAS (FRED BAMLH0A0HYM2, kredi spreadi) · CFTC TFF kaldıraçlı fon net pozisyonu (E-mini S&P) · FOMC karar günleri (Fed takvimi) + NFP (ayın ilk Cuması ≈)
//   Kalshi: Fed kararı + resesyon olasılığı (yalnız ℹ bilgi satırı).
// İleriye bakma yok: OAS yalnız d'den ÖNCEKİ günler (FRED ertesi sabah yayınlar) · COT rapor (Salı) + 3 gün (Cuma yayını) sonra kullanılır.
export const MAC = { OAS_ID: "BAMLH0A0HYM2", OAS_W: 20, OAS_UP: 0.5, OAS_DN: -0.3, OAS_HI: 5, COT_CODE: "13874A", COT_LAG: 3, COT_N: 156, COT_LO: 0.1, COT_HI: 0.9 };
const UA = { "User-Agent": "Mozilla/5.0 (EagleEye research)" };
const get = async (u, j = false) => { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(25000) }); if (!r.ok) throw new Error(`${r.status} ${u.slice(0, 60)}`); return j ? r.json() : r.text(); };
import { fetchHistory } from "../data/yahoo.mjs";
import { hmmObs, hmmFit, hmmFilter } from "./quant.mjs";
// 🎲 HMM rejimi (#87): SPY [log getiri, log 10g oynaklık] · 3 durum · model YALNIZ 1994–2006'da öğrenilir (tüm ölçüm 2007+ → örneklem dışı) · ileri filtre
//   etiket gün d için d'den ÖNCEKİ son kapanışın olasılığı ≥ HMM_P
export const HMM = { FROM: "1993-02-01", FIT_TO: "2006-12-31", P: 0.6 };
export async function hmmSeries() {
  const r = (await fetchHistory("SPY", HMM.FROM).catch(() => [])).filter(b => b.close > 0); if (r.length < 3500) return [];
  const ds = r.map(b => new Date(b.ts).toISOString().slice(0, 10)), O = hmmObs(r.map(b => b.close)), od = ds.slice(11);   // hmmObs: 1 getiri + 10 pencere kaydırır
  const nFit = od.filter(d => d <= HMM.FIT_TO).length, M = hmmFit(O.slice(0, nFit)); if (!M) return [];
  return hmmFilter(M, O).map((p, i) => ({ d: od[i], ...p }));
}
const addD = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);

export const parseFredCsv = t => String(t || "").split("\n").slice(1).map(l => l.trim().split(",")).filter(([d, v]) => /^\d{4}-\d\d-\d\d$/.test(d) && Number.isFinite(+v) && v !== "").map(([d, v]) => ({ d, v: +v }));
export const fredSeries = async (id, from = "2006-01-01") => parseFredCsv(await get(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}&cosd=${from}`));
// CFTC TFF (vadeli): kaldıraçlı fon net = uzun − kısa · d = rapor günü (Salı)
export async function cotSeries(code = MAC.COT_CODE, from = "2010-01-01") {
  const q = `https://publicreporting.cftc.gov/resource/gpe5-46if.json?$select=report_date_as_yyyy_mm_dd,lev_money_positions_long,lev_money_positions_short&$where=cftc_contract_market_code='${code}' AND report_date_as_yyyy_mm_dd>='${from}T00:00:00'&$order=report_date_as_yyyy_mm_dd&$limit=5000`;
  return (await get(encodeURI(q), true)).map(r => ({ d: String(r.report_date_as_yyyy_mm_dd).slice(0, 10), v: +r.lev_money_positions_long - +r.lev_money_positions_short })).filter(x => Number.isFinite(x.v));
}
// Fed takvim sayfası metni → karar günleri (toplantının son günü) · "notation vote" hariç · "Apr/May 30-1" → May 1
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const fdate = (y, mon, a, b) => { const ms = mon.split("/"), mo = MON[ms[ms.length > 1 && b < a ? 1 : 0].trim().slice(0, 3).toLowerCase()];
  return mo && y ? `${y}-${String(mo).padStart(2, "0")}-${String(b).padStart(2, "0")}` : null; };
export function parseFomc(html) {
  const h = String(html || ""), out = new Set(); let y = null, mon = null, m;
  const re = /(\d{4}) FOMC Meetings|fomc-meeting__month[^>]*>\s*<strong>([^<]+)<\/strong>|fomc-meeting__date[^>]*>([^<]+)<|<h5[^>]*>\s*([A-Za-z/]+)\s+(\d{1,2})(?:-(\d{1,2}))?[^<]*?Meeting - (\d{4})/g;
  while ((m = re.exec(h))) {
    if (m[1]) { y = +m[1]; mon = null; } else if (m[2]) mon = m[2];
    else if (m[3] && mon) { const t = m[3].trim(), q = t.match(/^(\d{1,2})(?:-(\d{1,2}))?/); if (q && !/notation/i.test(t)) { const d = fdate(y, mon, +q[1], +(q[2] || q[1])); if (d) out.add(d); } mon = null; }
    else if (m[4]) { const d = fdate(+m[7], m[4], +m[5], +(m[6] || m[5])); if (d) out.add(d); }
  }
  return [...out].sort();
}
export async function fomcDates(fromY = 2008) {
  const all = new Set(parseFomc(await get("https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm").catch(() => "")));
  const nowY = new Date().getUTCFullYear();
  for (let y = fromY; y <= nowY - 5; y++) for (const d of parseFomc(await get(`https://www.federalreserve.gov/monetarypolicy/fomchistorical${y}.htm`).catch(() => ""))) all.add(d);
  return [...all].sort();
}
// NFP ≈ ayın ilk Cuması (BLS istisnaları seyrek; ölçümde gürültü, yanlılık değil)
export function nfpDates(from, to) { const out = []; let y = +from.slice(0, 4), m = +from.slice(5, 7);
  for (;;) { const d0 = new Date(Date.UTC(y, m - 1, 1)), f = new Date(Date.UTC(y, m - 1, 1 + ((5 - d0.getUTCDay() + 7) % 7))).toISOString().slice(0, 10);
    if (f > to) break; if (f >= from) out.push(f); if (++m > 12) { m = 1; y++; } }
  return out; }
// d günü (Hisse AL fikri o günün kapanışından) makro etiketleri — yalnız d'den önce bilinen veri
export function macroTags(mac, d) {
  const out = [];
  const oas = (mac?.oas || []).filter(x => x.d < d);
  if (oas.length > MAC.OAS_W) { const a = oas.at(-1).v, b = oas.at(-1 - MAC.OAS_W).v;
    if (a - b >= MAC.OAS_UP) out.push("hyw"); if (a - b <= MAC.OAS_DN) out.push("hydus"); if (a >= MAC.OAS_HI) out.push("hyyuk"); }
  const cot = (mac?.cot || []).filter(x => addD(x.d, MAC.COT_LAG) < d).slice(-MAC.COT_N);
  if (cot.length >= 52) { const v = cot.at(-1).v, r = cot.filter(x => x.v < v).length / (cot.length - 1);
    if (r <= MAC.COT_LO) out.push("cotkisa"); if (r >= MAC.COT_HI) out.push("cotuzun"); }
  if (mac?.ev?.has?.(d)) out.push("veri");
  const hm = mac?.hmm?.length ? (() => { let lo = 0, hi = mac.hmm.length - 1, k = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (mac.hmm[m].d < d) { k = m; lo = m + 1; } else hi = m - 1; } return k >= 0 ? mac.hmm[k] : null; })() : null;
  if (hm) { if (hm.bear >= HMM.P) out.push("hmmayi"); else if (hm.chop >= HMM.P) out.push("hmmyatay"); else if (hm.bull >= HMM.P) out.push("hmmboga"); }
  return out;
}
// Araştırma + canlı yükleyici (kaynak düşerse o alan boş, etiket üretmez)
export async function loadMacro(from = "2007-01-01", to = new Date().toISOString().slice(0, 10)) {
  const [oas, cot, fomc, hmm] = await Promise.all([fredSeries(MAC.OAS_ID, from).catch(() => []), cotSeries(MAC.COT_CODE, from).catch(() => []), fomcDates(+from.slice(0, 4)).catch(() => []), hmmSeries().catch(() => [])]);
  return { oas, cot, fomc, hmm, ev: new Set([...fomc, ...nfpDates(from, to)]), st: { oas: oas.length, cot: cot.length, fomc: fomc.length, hmm: hmm.length } };
}
// Kalshi ℹ satırı: en yakın Fed kararı (tutma/indirim/artırım olasılıkları) + resesyon
const pr = m => { const v = m?.last_price_dollars != null ? +m.last_price_dollars * 100 : m?.last_price ?? (m?.yes_bid != null && m?.yes_ask != null ? (m.yes_bid + m.yes_ask) / 2 : null); return Number.isFinite(v) ? Math.round(v) : null; };
export function fmtKalshi(fed, rec) {
  const ev = (fed?.events || []).filter(e => e.markets?.length).sort((a, b) => String(a.markets[0].close_time).localeCompare(String(b.markets[0].close_time)))[0];
  const ms = (ev?.markets || []).map(m => [m.yes_sub_title || m.subtitle || m.ticker, pr(m)]).filter(([, p]) => p != null && p >= 3).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const r = (rec?.markets || []).map(m => [m.title || m.ticker, pr(m), m.close_time]).filter(([, p]) => p != null).sort((a, b) => String(a[2]).localeCompare(String(b[2])))[0];
  if (!ms.length && !r) return null;
  return `🗓 Kalshi (ℹ bilgi, piyasa fiyatı): ${ms.length ? `Fed ${String(ev.markets[0].close_time).slice(0, 10)} → ${ms.map(([k, p]) => `${k} %${p}`).join(" · ")}` : ""}${r ? `${ms.length ? " · " : ""}resesyon %${r[1]}` : ""}`;
}
export async function kalshiLine() {
  const K = "https://api.elections.kalshi.com/trade-api/v2";
  const [fed, rec] = await Promise.all([get(`${K}/events?series_ticker=KXFEDDECISION&status=open&with_nested_markets=true&limit=4`, true).catch(() => null), get(`${K}/markets?series_ticker=KXRECSSNBER&status=open&limit=10`, true).catch(() => null)]);
  return fmtKalshi(fed, rec);
}
// Canlı: son 4 yıl (COT yüzdeliği 156 hafta ister) · süreç içinde günde bir yükle
let LIVE = null;
export async function macroLive() {
  const d = new Date().toISOString().slice(0, 10);
  if (LIVE?.d !== d) LIVE = { d, m: await loadMacro(addD(d, -4 * 366), d).catch(() => null) };
  return LIVE.m;
}
