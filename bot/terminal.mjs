// TERMİNAL VERİLERİ (site ana sayfa + Portföy 10X + Piyasa EMTİA + hisse temel verileri). Yalnız piyasa verisi; hesap/pozisyon YOK.
// · ixq: S&P 500 · NDX · Russell 2000 · VIX · altın · gümüş (Yahoo, 5 dk mum + 1 yıl günlük) — fast.mjs ~2 dk'da bir
// · home: S&P 500'ün piyasa değeri + hacim sıralamasında ilk 100 hissesi (evren dosyasından)
// · x10: kullanıcının "10x adayları" listesi — motor sinyali değişince Telegram + telefon (panel "x10")
// · emtia: emtiaya bağlı hisse/ETF'ler, emtia vekilinin yönü; yön dönünce "ℹ bilgi" mesajı (ölçülmedi → AL/SAT emri değil)
// · fund.json: ad, F/K, PD/DD, piyasa değeri, gün içi ve 52 hafta aralığı — günde bir (Yahoo toplu kotasyon)

export const IXQ = [["SPX", "^GSPC", "S&P 500"], ["NDX", "^NDX", "NASDAQ 100"], ["RUT", "^RUT", "RUSSELL 2000"], ["VIX", "^VIX", "VIX"],
  ["XAU", "GC=F", "XAUUSD"], ["XAG", "SI=F", "XAGUSD"]];

// Uzun geçmiş (ixh.json): haftalık kapanışlar [gün no, kapanış], son 15 yıl
// Son seans (gün içi 5 dk): ≥ 45 dk boşluk = seans arası (vadeli altın/gümüş 23 sa açık; Yahoo "1d" aralığı vadelide boş döner)
// → son seansın mumları, 5 dk adıma oturtulur, boşluk önceki kapanışla doldurulur (site t0 + i·step ile çizer)
export function lastSession(bars, step = 300e3) {
  const b = (bars || []).filter(x => x.close > 0); if (!b.length) return [];
  let s = b.length - 1; while (s > 0 && b[s].ts - b[s - 1].ts < 45 * 60e3) s--;
  const t0 = b[s].ts, n = Math.round((b.at(-1).ts - t0) / step) + 1, out = Array(n).fill(null);
  for (const x of b.slice(s)) { const i = Math.round((x.ts - t0) / step); if (i >= 0 && i < n) out[i] = x; }
  for (let i = 1; i < n; i++) if (!out[i]) out[i] = { ts: t0 + i * step, close: out[i - 1].close };
  return out.map((x, i) => ({ ts: t0 + i * step, close: x.close }));
}
export const ixWeekly = (bars, now = Date.now(), yrs = 15.3) => (bars || []).filter(b => b.close > 0 && b.ts >= now - yrs * 365.25 * 864e5).map(b => [Math.floor(b.ts / 864e5), +b.close.toFixed(2)]);

// Kullanıcının listesi (ekran görüntüleri, 2026-12-06)
export const X10 = ["DDD", "ASPI", "PATH", "HIMS", "MARA", "VOYG", "EOSE", "AAOI", "ASTS", "NOAH", "UUUU", "ADEA", "ACHR", "ILPT", "SSYS",
  "NEWT", "WVE", "OPRA", "GLAS", "ONDS", "NKE", "SOFI", "RDW", "STNE", "OUST", "TTD", "OTEX", "SHAZ", "AGLT", "FLY"];

// Emtia → vekil (likit ETF ya da kripto) + bağlı hisseler. "u": kullanıcının EMTIA SHORT/LONG listesinde
export const COMMOD = [
  // GOLD kodu artık Gold.com (değerli metal SATICISI, altın fiyatına bağlı değil) — Barrick 2025'ten beri "B"
  { k: "gold", lab: "Altın", px: "GLD", u: ["GLD", "SBSW"], s: ["NEM", "AEM", "B", "KGC", "AU", "GFI", "AGI", "HMY", "EQX", "RGLD", "WPM", "FNV"] },
  { k: "silver", lab: "Gümüş", px: "SLV", u: ["SLV", "USAS"], s: ["PAAS", "AG", "HL", "CDE", "EXK", "SVM"] },
  { k: "pgm", lab: "Platin / paladyum", px: "PPLT", u: ["SBSW"], s: ["PLG"] },
  { k: "copper", lab: "Bakır", px: "CPER", u: [], s: ["FCX", "SCCO", "TECK", "HBM"] },
  { k: "oil", lab: "Petrol", px: "USO", u: ["CRC"], s: ["XOM", "CVX", "OXY", "COP", "DVN", "EOG", "FANG", "APA", "CNQ"] },
  { k: "gas", lab: "Doğalgaz", px: "UNG", u: ["EXE"], s: ["EQT", "AR", "RRC", "CNX"] },
  { k: "uranium", lab: "Uranyum", px: "URA", u: [], s: ["CCJ", "UUUU", "NXE", "UEC", "DNN", "LEU"] },
  { k: "rare", lab: "Nadir toprak", px: "REMX", u: ["USAR"], s: ["MP"] },
  { k: "lithium", lab: "Lityum", px: "LIT", u: [], s: ["ALB", "SQM"] },
  { k: "steel", lab: "Çelik", px: "SLX", u: [], s: ["NUE", "STLD", "CLF"] },
  { k: "agri", lab: "Tarım ürünleri", px: "DBA", u: [], s: ["ADM", "BG", "NTR", "MOS"] },
  { k: "memory", lab: "Bellek çipi (DRAM/NAND · vekil: yarı iletken ETF)", px: "SOXX", u: ["MU", "SNDK", "KORU"], s: ["WDC", "STX"] },
  { k: "btc", lab: "Bitcoin", px: "IBIT", u: ["MSTR", "GME"], s: ["MARA", "RIOT", "CLSK", "COIN", "HUT"] },
  { k: "eth", lab: "Ethereum", px: "ETHA", u: ["SBET", "BMNR"], s: ["BTBT"] },
  { k: "sol", lab: "Solana", px: "SOL-USD", u: ["DFDV"], s: [] },
];
export const commodSyms = () => [...new Set(COMMOD.flatMap(c => [...c.u, ...c.s]))];

// S&P 500 · piyasa değeri sırası + hacim sırası toplamı → ilk 100 (eşitlikte piyasa değeri)
export function homeList(meta, n = 100) {
  const sp = Object.entries(meta || {}).filter(([, m]) => m?.idx === "SP500" && m.mcapB > 0);
  const rk = key => new Map([...sp].sort((a, b) => (b[1][key] || 0) - (a[1][key] || 0)).map(([s], i) => [s, i]));
  const rm = rk("mcapB"), rv = rk("dv");
  return sp.map(([s, m]) => ({ s, sc: rm.get(s) + rv.get(s), mc: m.mcapB })).sort((a, b) => a.sc - b.sc || b.mc - a.mc).slice(0, n).map(x => x.s);
}

// Emtia yönü: vekil 20 g ortalamanın üstünde ve 5 g getirisi > 0 → "up"; altında ve < 0 → "dn"; değilse "flat"
// Emtia→hisse kuralı ölçüm sonucu (research/emtia.mjs, haftalık) — özel durum gist dosyası
export const EMTIA_FILE = "abd_emtia.json";
// BAĞ DENETİMİ: hissenin son 60 günlük günlük getirisi emtia vekiliyle ne kadar birlikte hareket ediyor (Pearson, tarih eşleşmeli).
// Listede olup vekille ilişkisi zayıf (< EM_CORR) hisse emtia hissesi sayılmaz (kullanıcı listesi hariç — o yalnız etiketlenir).
export const EM_CORR = 0.3;
const dayKey = r => (r.date ? String(r.date).slice(0, 10) : r.ts ? new Date(r.ts).toISOString().slice(0, 10) : String(r.t ?? ""));
export function commodCorr(a, b, n = 60) {
  const m = new Map((b || []).filter(r => r?.close > 0).map(r => [dayKey(r), r.close]));
  const pr = (a || []).filter(r => r?.close > 0 && m.has(dayKey(r))).slice(-(n + 1));
  if (pr.length < 30) return null;
  const x = [], y = [];
  for (let i = 1; i < pr.length; i++) { const k0 = dayKey(pr[i - 1]), k1 = dayKey(pr[i]);
    x.push(pr[i].close / pr[i - 1].close - 1); y.push(m.get(k1) / m.get(k0) - 1); }
  const mx = x.reduce((s, v) => s + v, 0) / x.length, my = y.reduce((s, v) => s + v, 0) / y.length;
  let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
  return sxx > 0 && syy > 0 ? +(sxy / Math.sqrt(sxx * syy)).toFixed(2) : null;
}
export function commodTrend(rows) {
  const c = (rows || []).map(r => r.close).filter(v => v > 0);
  if (c.length < 25) return null;
  const last = c.at(-1), ma20 = c.slice(-20).reduce((a, b) => a + b, 0) / 20, r = k => +(last / c[c.length - 1 - k] - 1).toFixed(4);
  const w1 = r(5), dir = last > ma20 && w1 > 0 ? "up" : last < ma20 && w1 < 0 ? "dn" : "flat";
  return { p: +last.toFixed(2), d1: r(1), w1, m1: r(21), ma20: +ma20.toFixed(2), dir };
}

// Sinyal anahtarı (tarama satırından): AL/SAT + seviyeler değişince "değişti" sayılır
export const sigKey = row => (row?.sig ? String(row.sig) : "—");
export function sigChanges(prev, rows, syms) {
  const by = new Map((rows || []).map(r => [r.s, r])), out = [], next = {};
  for (const s of syms) {
    const r = by.get(s); if (!r) continue;
    next[s] = sigKey(r);
    if (prev && prev[s] !== undefined && prev[s] !== next[s]) out.push({ s, from: prev[s], to: next[s], r });
  }
  return { next, out };
}

// fund.json satırı: [ad, F/K, PD/DD, piyasa değeri (milyar $), 52h dip, 52h tepe, gün dip, gün tepe, ileri F/K]
const r2 = v => (v == null || !isFinite(v) ? null : +(+v).toFixed(2));
export const fundRow = q => [q.name || null, r2(q.pe), r2(q.pb), q.mcap > 0 ? +(q.mcap / 1e9).toFixed(1) : null, r2(q.lo52), r2(q.hi52), r2(q.dlo), r2(q.dhi), r2(q.fpe)];
