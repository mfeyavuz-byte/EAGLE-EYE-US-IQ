// PİYASA PANOSU (The New Money'den esinlenen 5 özellik) — saf hesap + biçim; ağ çağrıları çağıranda.
//  1) TEMALAR: 24 tema ETF'inin 1G/1H/1A/3A/yıl başı/1Y getirisi + sıralama. Rotasyon (3A momentumu en güçlü 3 tema) research/themes.mjs ile ölçülür.
//  2) HAREKETLİLER: taramadaki likit hisselerden günün en çok yükselen/düşen ve olağandışı hacimli olanları.
//  3) TAKVİM: makro (FOMC/CPI/istihdam) + önümüzdeki 5 işlem gününün büyük şirket bilançoları.
//  4) OLAĞANDIŞI OPSİYON HACMİ (bilgi; ücretsiz geçmiş zincir yok → ölçülemez): hacim ≥ 3 × açık pozisyon, ≥ 1.000 kontrat, prim ≥ $300 bin.
//  5) İÇERİDEN TOPLU ALIMLAR (OpenInsider "cluster buys"): ≥ 2 yönetici, açık piyasa alımı (P). research/insider.mjs ölçer.
// Yerel dosya (RUNNER_TEMP/eagle_market.json): tarama süreci yazar, panel yayıncısı okur → siteye.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

export const THEMES = [
  ["AIQ", "Yapay zekâ"], ["SMH", "Yarı iletken"], ["CIBR", "Siber güvenlik"], ["SKYY", "Bulut"], ["BOTZ", "Robotik"], ["QTUM", "Kuantum"],
  ["UFO", "Uzay"], ["URA", "Nükleer & uranyum"], ["ICLN", "Temiz enerji"], ["TAN", "Güneş"], ["LIT", "Lityum & batarya"], ["XBI", "Biyoteknoloji"],
  ["ITA", "Savunma"], ["GDX", "Altın madencileri"], ["SIL", "Gümüş madencileri"], ["COPX", "Bakır"], ["XOP", "Petrol arama"], ["KRE", "Bölgesel bankalar"],
  ["FINX", "Fintek"], ["BLOK", "Blokzincir"], ["IBIT", "Bitcoin"], ["XHB", "Konut inşaat"], ["PAVE", "Altyapı"], ["IHI", "Tıbbi cihaz"],
];
export const MARKET_FILE = join(process.env.RUNNER_TEMP || tmpdir(), "eagle_market.json");
export const THEME_FILE = "abd_themes.json";
export const readMarket = () => { try { return JSON.parse(readFileSync(MARKET_FILE, "utf8")); } catch { return {}; } };
// Yeni makinede (zincir yeniden başlayınca) yerel dosya boştur → yayındaki son panelden EKSİK alanlar doldurulur (site boşalmaz)
export const seedMarket = m => { try { const cur = readMarket(), add = Object.fromEntries(Object.entries(m || {}).filter(([k]) => !(k in cur)));
  if (Object.keys(add).length) writeFileSync(MARKET_FILE, JSON.stringify({ ...add, ...cur })); } catch {} };
export const writeMarket = patch => { try { writeFileSync(MARKET_FILE, JSON.stringify({ ...readMarket(), ...patch })); } catch {} };

// 1) Temalar — rows: { ETF: [günlük mum] } (tamamlanmış + canlı son mum olabilir) → sıralı liste
const back = (r, n) => (r.length > n && r[r.length - 1 - n].close > 0 ? r.at(-1).close / r[r.length - 1 - n].close - 1 : null);
export function themeTable(rows) {
  const out = [];
  for (const [etf, lab] of THEMES) {
    const r = rows[etf]; if (!r || r.length < 30) continue;
    const y = new Date(r.at(-1).ts).getUTCFullYear(), y0 = r.find(b => new Date(b.ts).getUTCFullYear() === y);
    out.push({ etf, lab, px: r.at(-1).close, d1: back(r, 1), w1: back(r, 5), m1: back(r, 21), m3: back(r, 63), ytd: y0?.close > 0 ? r.at(-1).close / y0.close - 1 : null, y1: back(r, 252) });
  }
  return out.sort((a, b) => (b.m1 ?? -9) - (a.m1 ?? -9));
}
// Rotasyon seçimi (araştırma ile aynı kural): 3 aylık getirisi en yüksek 3 tema
export const rotationPick = (tbl, n = 3) => [...tbl].filter(t => t.m3 != null).sort((a, b) => b.m3 - a.m3).slice(0, n);
const P = x => (x == null ? "—" : `${x >= 0 ? "+" : "−"}%${Math.abs(x * 100).toFixed(1)}`);
export function fmtThemes(tbl, rot = null) {
  if (!tbl?.length) return null;
  const top = tbl.slice(0, 3), bot = tbl.slice(-2), r = rotationPick(tbl);
  return `🔥 Temalar (1 ay): ${top.map(t => `${t.lab} ${P(t.m1)}`).join(" · ")} · zayıf: ${bot.map(t => `${t.lab} ${P(t.m1)}`).join(" · ")}` +
    (rot?.use ? `\n   ⭐ Rotasyon (3 ay en güçlü 3 tema; test: ayda ${P(rot.ex)} fazla): ${r.map(t => `${t.lab} (${t.etf})`).join(", ")}` : "");
}

// 2) Hareketliler — all: tarama sonuçları ({ sym, price, dollarVol, volPace }), rowsOf(sym) → günlük mumlar
export function movers(all, rowsOf, n = 8) {
  const xs = [];
  for (const a of all || []) {
    if (!(a?.price >= 5) || !(a.dollarVol >= 20e6)) continue;
    const r = rowsOf(a.sym); if (!r || r.length < 2 || !(r.at(-2).close > 0)) continue;
    xs.push({ sym: a.sym, px: a.price, chg: a.price / r.at(-2).close - 1, vp: a.volPace ?? null });
  }
  return { up: xs.filter(x => x.chg > 0).sort((a, b) => b.chg - a.chg).slice(0, n), dn: xs.filter(x => x.chg < 0).sort((a, b) => a.chg - b.chg).slice(0, n),
    vol: xs.filter(x => x.vp >= 2.5).sort((a, b) => b.vp - a.vp).slice(0, n) };
}

// 4) Olağandışı opsiyon hacmi — legs: zincir bacakları { strike, bid, ask, last, oi, vol }, tip C/P, vade
export function unusualLegs(sym, S, legs, type, exp) {
  const out = [];
  for (const o of legs || []) {
    const px = o.bid > 0 && o.ask > 0 ? (o.bid + o.ask) / 2 : o.last;
    if (!(o.vol >= 1000) || !(px > 0) || o.vol < 3 * Math.max(o.oi || 0, 1)) continue;
    const prem = o.vol * px * 100;
    if (prem >= 300e3) out.push({ sym, type, K: o.strike, exp, vol: o.vol, oi: o.oi || 0, prem, otm: S > 0 ? (type === "C" ? o.strike / S - 1 : 1 - o.strike / S) : null });
  }
  return out;
}
const M = x => (x >= 1e6 ? `$${(x / 1e6).toFixed(1)}M` : `$${Math.round(x / 1e3)}K`);
// Çeşitlilik: prime göre sıralı, sembol başına en çok 2 satır (yoksa SPY/QQQ listeyi doldurur)
export function topFlow(legs, n = 10, perSym = 2) {
  const out = [], c = {};
  for (const x of [...legs].sort((a, b) => b.prem - a.prem)) { if ((c[x.sym] || 0) >= perSym) continue; c[x.sym] = (c[x.sym] || 0) + 1; out.push(x); if (out.length >= n) break; }
  return out;
}
export function fmtFlow(list) {
  if (!list?.length) return null;
  return ["🐋 OLAĞANDIŞI OPSİYON HACMİ (bilgi — ölçülemez)", ...list.map(x =>
    `${x.type === "C" ? "🟢" : "🔴"} ${x.sym} ${x.K}${x.type} ${x.exp.slice(8, 10)}.${x.exp.slice(5, 7)} · ${x.vol.toLocaleString("en-US")} kontrat (açık poz. ${x.oi.toLocaleString("en-US")}) · prim ${M(x.prem)}`)].join("\n");
}

// 5) İçeriden toplu alımlar — OpenInsider HTML tablosu → [{ fd, td, sym, co, n, price, val }]
const strip = s => s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").trim();
// #93 sayfa sağlığı: sonuç tablosu (class="tinytable") var ve hata metni yok → 0 satır GERÇEK boş gün (yeniden deneme gereksiz); değilse hata sayfası (HTTP 200 olsa da)
export const insPageOk = html => /class="tinytable"/.test(String(html || "")) && !/Unable to select/i.test(String(html || ""));
export function parseClusterBuys(html) {
  const out = [];
  for (const m of String(html || "").matchAll(/<tr style="background[^"]*">([\s\S]*?)<\/tr>/g)) {
    const raw = [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(x => x[1]), td = raw.map(strip);
    if (td.length < 13 || !/^P/.test(td[7] || "")) continue;
    const sym = (raw[3].match(/href="\/([A-Z][A-Z.\-]{0,6})"/) || [])[1];      // hücrede araç ipucu var → koddan al
    if (!sym) continue;
    const num = s => +String(s).replace(/[$,+]/g, "");
    out.push({ fd: td[1].slice(0, 10), td: td[2], sym, co: td[4], n: +td[6] || 0, price: num(td[8]), val: num(td[12]) });
  }
  return out;
}
export function fmtInsiders(list, stat = null) {
  if (!list?.length) return null;
  return [`🧑‍💼 İÇERİDEN TOPLU ALIMLAR${stat?.n ? ` (geçmiş: 60 günde SPY'dan ${P(stat.ex60)} fazla, ${stat.n} olay${stat.use ? "" : " → zayıf, bilgi"})` : " (bilgi)"}`,
    ...list.map(x => `${x.sym} ~$${x.price.toFixed(2)} · ${x.n} yönetici · ${M(x.val)} alım · ${x.co.slice(0, 28)}`)].join("\n");
}
export const insiderFilter = (rows, today, minVal = 250e3) => rows.filter(r => r.n >= 2 && r.price >= 5 && r.val >= minVal && (Date.parse(today) - Date.parse(r.fd)) / 864e5 <= 4)   // hafta sonunu kapsar; tekrarı kayıt engeller
  .sort((a, b) => b.val - a.val).slice(0, 8);

// 3) Takvim — ev: makro olaylar [{ ts, title }], earn: { "YYYY-MM-DD": [{ sym, time }] }
export function fmtCalendar(ev, earn, fromTs = Date.now()) {
  const L = ["📅 TAKVİM (bu hafta)"], d = ts => new Date(ts).toLocaleDateString("tr-TR", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "America/New_York" });
  const mac = (ev || []).filter(e => e.ts >= fromTs - 864e5 && e.ts <= fromTs + 7 * 864e5);
  if (mac.length) L.push(...mac.map(e => `🏛️ ${d(e.ts)} ${e.title}`));
  for (const [day, list] of Object.entries(earn || {})) if (list?.length) L.push(`💼 ${d(Date.parse(day + "T15:00:00Z"))} bilanço: ${list.slice(0, 10).map(x => x.sym + (x.time === "bmo" ? "↑" : x.time === "amc" ? "↓" : "")).join(" ")}`);
  return L.length > 1 ? L.join("\n") + "\n(↑ açılış öncesi · ↓ kapanış sonrası)" : null;
}

// İçeriden alım canlı karnesi (geçmiş veri ücretsiz değil → canlıda ölçülür): kayıt { sym, d, px, spy } → 60 işlem günü sonra SPY'a göre
export function settleInsider(rec, rows, spyRows) {
  if (rec.res != null) return false;
  const i = rows.findIndex(r => new Date(r.ts).toISOString().slice(0, 10) >= rec.d), j = spyRows.findIndex(r => new Date(r.ts).toISOString().slice(0, 10) >= rec.d);
  if (i < 0 || j < 0 || rows.length - 1 - i < 60 || spyRows.length - 1 - j < 60) return false;
  rec.res = +((rows[i + 60].close / rows[i].close) - (spyRows[j + 60].close / spyRows[j].close)).toFixed(4);
  return true;
}
export function insiderStat(book) {
  const d = (book || []).filter(r => r.res != null), n = d.length;
  return n ? { n, ex60: d.reduce((a, r) => a + r.res, 0) / n, use: n >= 15 && d.reduce((a, r) => a + r.res, 0) / n > 0 } : null;
}

// 5b) İçeriden toplu alım YEDEĞİ — Finnhub (openinsider boş/hatalıyken; FINNHUB_KEY secret varsa). Ücretsiz plan 60 istek/dk → en likit N hisse.
// Finnhub piyasa geneli liste vermez: hisse başına son 5 gün işlemleri → açık piyasa alımı (P), ≥ 2 farklı içeriden → openinsider satırı biçimi
export const FH = { N: 150, GAP_MS: 1100, DAYS: 5 };
export function fhCluster(sym, data) {
  const buys = (data || []).filter(t => t.transactionCode === "P" && t.change > 0 && t.transactionPrice > 0);
  const names = new Set(buys.map(t => t.name)); if (names.size < 2) return null;
  const val = buys.reduce((s, t) => s + t.change * t.transactionPrice, 0), sh = buys.reduce((s, t) => s + t.change, 0);
  const fd = buys.map(t => t.filingDate).sort().at(-1), td = buys.map(t => t.transactionDate).sort().at(-1);
  return { fd, td, sym, co: sym, n: names.size, price: +(val / sh).toFixed(2), val: Math.round(val), src: "finnhub" };
}
export async function fhInsiders(syms, today, key = process.env.FINNHUB_KEY) {
  if (!key) return [];
  const from = new Date(Date.parse(today) - FH.DAYS * 864e5).toISOString().slice(0, 10), out = [];
  for (const s of syms.slice(0, FH.N)) {
    const j = await fetch(`https://finnhub.io/api/v1/stock/insider-transactions?symbol=${encodeURIComponent(s)}&from=${from}&to=${today}&token=${key}`, { signal: AbortSignal.timeout(15e3) }).then(r => (r.ok ? r.json() : null)).catch(() => null);
    const r = fhCluster(s, j?.data); if (r) out.push(r);
    await new Promise(r => setTimeout(r, FH.GAP_MS));
  }
  return out;
}
