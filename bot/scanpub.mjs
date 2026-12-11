// SİTE "TARA" SEKMESİ — botun 10 dk'lık taramasının kompakt özeti (yalnız piyasa verisi). Panel Gist'ine ayrı dosya: scan.json.
// Her hisse: fiyat, günlük/1A/3A getiri, RSI, ADX, 200g ortalamaya uzaklık, 52h zirveye oran, 12 ay momentum, hacim temposu,
// botun GÖNDERECEĞİ sinyal (filtreyi geçtiyse) + seviyeler, sektör, bayraklar ve son 22 günün kapanışları (küçük grafik).
// Bayraklar: M momentum lideri · O aşırı satılmış dönüş adayı · V olağandışı hacim · E bu hafta bilanço · Y 200g ortalamaya yakın · L lider sektör
export const SCAN_FILE = "scan.json";
const r4 = x => (x == null || !isFinite(x) ? null : +x.toFixed(4)), r2 = x => (x == null || !isFinite(x) ? null : +x.toFixed(2));
const back = (rows, n) => (rows.length > n && rows[rows.length - 1 - n].close > 0 ? rows.at(-1).close / rows[rows.length - 1 - n].close - 1 : null);

// all: tarama sonuçları · rowsOf(sym) → günlük mumlar · ctx: { exch(sym) → "Q"|"N", sec(sym), earn:Set, lead:{ETF:true}, etfOf(sec), momOf(sym,rows), revOf(rows), taOf(sym,rows) }
export function buildScanRows(all, rowsOf, ctx = {}) {
  const out = [];
  for (const a of all || []) {
    const rows = rowsOf(a.sym);
    if (!rows || rows.length < 30 || !(a.price > 0)) continue;
    const sec = ctx.sec?.(a.sym) || null, f = [];
    if (ctx.momOf?.(a.sym, rows)) f.push("M");
    if (ctx.revOf?.(rows)) f.push("O");
    if (a.volPace >= 2.5) f.push("V");
    if (ctx.earn?.has(a.sym)) f.push("E");
    if (a.a200 != null && Math.abs(a.a200) <= 0.02) f.push("Y");
    if (sec && ctx.lead?.[ctx.etfOf?.(sec)]) f.push("L");
    const ta = ctx.taOf?.(a.sym, rows) || [], br = ctx.brOf?.(a.sym, rows) || null;   // 🧱 kırılım durum makinesi
    out.push({
      s: a.sym, x: ctx.exch?.(a.sym) || null, p: r2(a.price), c: r4(rows.length > 1 && rows.at(-2).close > 0 ? a.price / rows.at(-2).close - 1 : null), m1: r4(back(rows, 21)), m3: r4(back(rows, 63)),
      r: a.rsi ?? null, a: a.adx ?? null, d2: r4(a.a200), h52: r4(a.hi52), m12: r4(a.mom12), v: r2(a.volPace), sec,
      sig: a.passed ? a.signal : null, st: a.passed ? r2(a.stopLoss) : null, tg: a.passed ? r2(a.target1) : null,
      f: f.join(""), ta, ...(br ? { br } : {}), sp: rows.slice(-22).map(b => r2(b.close)),
    });
  }
  return out;
}
