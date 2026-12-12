// 🧱 KIRILIM → GERİ TEST → DESTEK DÖNÜŞÜMÜ durum makinesi (saf, günlük mum, ileriye bakmaz; araştırma ve canlı AYNI kod)
// Yatay direnç = teyitli zigzag tepelerinin ATR toleranslı kümesi (≥ 2 dokunuş). Durumlar:
//   KIRILIM  kapanış bölgenin üstünde 2 gün üst üste YA DA tek günde ≥ %1.5 taşma + kırılım hacmi ≥ 1.5× 20 gün ort
//   RETEST   10 gün içinde düşük hacimle bölge üst bandına (± 0.5 ATR) geri çekilme
//   ONAY     retestten sonra yeşil mum + önceki mumun tepesi aşıldı + kapanış bölgenin üstünde → giriş (CALL / AL)
//   KONSOL.  retest yok, ilk 5 gün bölgenin üstünde ≤ 1.5 ATR dar bant → bant tepesi kırılınca giriş
//   İPTAL    bölgenin ALTINA 2 kapanış (sahte kırılım) → ölçümde PUT fikri
// Stop ATR ile (sabit % değil: 5$'lık ve 500$'lık hisse aynı kural) · hedef: ölçülen hareket (taban yüksekliği) ve 2R
export const BR = { LOOK: 250, TOL: 0.5, MIN_TOUCH: 2, MIN_AGE: 5, OVER: 0.015, RVOL: 1.5, W: 10, RT: 0.5, CONS_N: 5, CONS_ATR: 1.5, STOP_ATR: 0.5, FIB_ATR: 0.5, MA_ATR: 1 };
export const FIBS = [0.382, 0.5, 0.618, 0.786], FIB_EXT = [1.272, 1.618];
// #90 Fib uzatma hedefleri: taban dibi (bölgenin ilk dokunuşundan kırılıma) → kırılım sonrası en yüksek tepe (k'ye kadar) bacağının 1.272 / 1.618 katı
export function fibExt(rows, br, k) { let L = Infinity, H = -Infinity; for (let j = br.z.i0; j <= br.b; j++) L = Math.min(L, rows[j].low);
  for (let j = br.b; j <= Math.min(k, rows.length - 1); j++) H = Math.max(H, rows[j].high); return H > L ? FIB_EXT.map(f => +(L + f * (H - L)).toFixed(2)) : null; }
// R:R = (ölçülen hareket hedefi − giriş) / (giriş − stop) · yalnız girişi olan olaylarda (onay / konsolidasyon)
// #95 sahte kırılım → PUT haftalık ölçümü (research/brk.mjs → gist) · dosya yokken son bilinen YEREL ölçüm (12-12) gösterilir, açıkça etiketli
export const BRK_FILE = "abd_brk.json", BRK_SEED = { ok: true, d: "2026-12-12 yerel", put: { ok: true, m: 0.0134, p: 0.015, d3: [true, true, true] } };
export const brPut = f => { const r = f?.put ? f : BRK_SEED; return { ok: !!r.put?.ok, d: r.d, m: r.put?.m ?? null, c: r.put?.c ?? null, p: r.put?.p ?? null, d3: r.put?.d3 || [] }; };
export const brRR = (entry, stop, tg) => (entry > stop && tg > entry ? +((tg - entry) / (entry - stop)).toFixed(1) : null);

// i. gün bilinen yatay direnç bölgeleri: [{ lo, hi, n, i0, i1 }] (yalnız teyitli tepeler, henüz yukarı kapanılmamış)
export function zonesAt(rows, P, i) {
  const a = P.atr[i]; if (!(a > 0)) return [];
  const hs = P.piv.filter(p => p.t === "H" && p.c <= i && p.i >= i - BR.LOOK && p.i <= i - BR.MIN_AGE).sort((x, y) => x.p - y.p), out = [];
  let cur = [];
  const close = () => { if (cur.length >= BR.MIN_TOUCH) out.push({ lo: Math.min(...cur.map(p => p.p)), hi: Math.max(...cur.map(p => p.p)), n: cur.length, i0: Math.min(...cur.map(p => p.i)), i1: Math.max(...cur.map(p => p.i)) }); cur = []; };
  for (const p of hs) { if (cur.length && p.p - cur[0].p > BR.TOL * a) close(); cur.push(p); }
  close();
  return out.filter(z => { for (let k = z.i0 + 1; k <= i - 2; k++) if (rows[k].close > z.hi) return false; return true; });   // arada üstünde kapanış yok (taze)
}
// i. gün kırılım mı? → { z, b: i, a, rv } | null (birden çok bölgede fiyatın altındaki en yüksek)
export function breakoutAt(rows, P, i) {
  if (i < 3 || !(P.vol20[i] > 0)) return null;
  const c = k => rows[k].close, zs = zonesAt(rows, P, i).filter(z => c(i) > z.hi).sort((x, y) => y.hi - x.hi);
  for (const z of zs) {
    const two = c(i - 1) > z.hi && c(i - 2) <= z.hi, one = c(i) >= z.hi * (1 + BR.OVER) && c(i - 1) <= z.hi;
    if (!two && !one) continue;
    const rv = Math.max(rows[i].volume || 0, two ? rows[i - 1].volume || 0 : 0) / P.vol20[i];
    if (rv >= BR.RVOL) return { z, b: i, a: P.atr[i], rv: +rv.toFixed(2) };
  }
  return null;
}
// kırılımdan sonra durum makinesi (en çok W gün) → { ev: "ONAY"|"KONSOL"|"IPTAL"|"KACTI"|"BEKLE", k, entry, stop, rtLow, consHi }
// upTo: bilinen son gün (canlıda son mum) — ileriye bakma yok
export function followUp(rows, P, br, upTo = rows.length - 1) {
  const { z, b, a } = br, end = Math.min(upTo, b + BR.W); let rt = false, rtLow = Infinity, consHi = null;
  for (let k = b + 1; k <= end; k++) {
    const x = rows[k], pv = rows[k - 1];
    if (k >= b + 2 && x.close < z.lo && pv.close < z.lo) return { ev: "IPTAL", k, entry: x.close, stop: +(z.hi + BR.STOP_ATR * a).toFixed(2) };
    if (!rt && x.low <= z.hi + BR.RT * a && P.vol20[k] > 0 && (x.volume || 0) < P.vol20[k]) rt = true;
    if (rt) { rtLow = Math.min(rtLow, x.low);
      if (x.close > pv.high && x.close > x.open && x.close > z.hi) return { ev: "ONAY", k, entry: x.close, stop: +(rtLow - BR.STOP_ATR * a).toFixed(2), rtLow }; continue; }
    if (k === b + BR.CONS_N) { const w = rows.slice(b + 1, k + 1), lo = Math.min(...w.map(q => q.low)), hi = Math.max(...w.map(q => q.high));
      if (lo > z.hi && hi - lo <= BR.CONS_ATR * a) consHi = { hi, lo }; }
    if (consHi && k > b + BR.CONS_N && x.close > consHi.hi) return { ev: "KONSOL", k, entry: x.close, stop: +(consHi.lo - BR.STOP_ATR * a).toFixed(2), consHi: consHi.hi };
  }
  return { ev: end >= b + BR.W ? "KACTI" : "BEKLE", k: end, rt };
}
// hedefler: ölçülen hareket = bölge üstü + (bölge üstü − taban dibi) · taban dibi = bölgenin ilk dokunuşundan kırılıma en düşük dip
export function mmTarget(rows, br) { let lo = Infinity; for (let k = br.z.i0; k <= br.b; k++) lo = Math.min(lo, rows[k].low); return +(br.z.hi + (br.z.hi - lo)).toFixed(2); }
// kesişim skoru (1–3): yatay bölge (1) + retest dibi bir Fibonacci geri çekilmesinde (son dipten kırılım sonrası tepeye) + EMA50/EMA200/200 hafta (~1000 gün) yakınında
export function confluence(rows, P, br, fu, ma = {}) {
  if (fu?.ev !== "ONAY") return null;
  const a = br.a, L = P.piv.filter(p => p.t === "L" && p.c <= br.b && p.i < br.b).at(-1); let H = -Infinity;
  for (let k = br.b; k <= fu.k; k++) H = Math.max(H, rows[k].high);
  const fib = !!L && H > L.p && FIBS.some(f => Math.abs(H - f * (H - L.p) - fu.rtLow) <= BR.FIB_ATR * a);
  const mav = [ma.e50?.[fu.k], ma.e200?.[fu.k], ma.w200?.[fu.k]].filter(v => v > 0), near = mav.some(v => Math.abs(v - fu.rtLow) <= BR.MA_ATR * a);
  return 1 + (fib ? 1 : 0) + (near ? 1 : 0);
}
// kesişim için ortalamalar: EMA50 (prep) · EMA200 · 200 hafta ≈ 1000 gün SMA
export function brMA(rows, P) {
  const c = rows.map(q => q.close), k = 2 / 201, e200 = new Array(c.length).fill(null), w200 = new Array(c.length).fill(null); let e = null, s = 0;
  for (let i = 0; i < c.length; i++) { e = e == null ? c[i] : e + k * (c[i] - e); if (i >= 199) e200[i] = e; s += c[i]; if (i >= 1000) s -= c[i - 1000]; if (i >= 999) w200[i] = s / 1000; }
  return { e50: P.ema50, e200, w200 };
}
// 📦 tarama satırı / site / karne için kısa biçim (son mumda geçerliyse) · e: K kırıldı (retest bekleniyor) · R retest sürüyor · O onay · C konsolidasyon kırılımı · X iptal (sahte)
export const BR_LABEL = { K: "kırıldı, geri test bekleniyor", R: "geri test sürüyor", O: "geri test + destek dönüşümü onaylandı", C: "kırılım sonrası dar bant yukarı kırıldı", X: "sahte kırılım (bölgenin altına 2 kapanış)" };
export function brCompact(rows, P, ma = {}) {
  const s = brState(rows, P), n = rows.length - 1; if (!s || s.ev === "KACTI") return null;
  const e = s.ev === "ONAY" ? "O" : s.ev === "KONSOL" ? "C" : s.ev === "IPTAL" ? "X" : s.rt ? "R" : "K";
  if (["O", "C", "X"].includes(e) && s.k < n) return null;                       // olay yalnız gerçekleştiği gün (bayat sinyal yok)
  const r2 = v => (v == null ? null : +v.toFixed(2)), cf = e === "O" ? confluence(rows, P, s, s, ma) : null;
  const rr = ["O", "C"].includes(e) ? brRR(s.entry, s.stop, s.fx?.[0] ?? s.tgt) : null;   // hedef Fib 1.272 (ölçüm: +0.25R ↔ ölçülen hareket +0.18R)
  return { e, lo: r2(s.z.lo), hi: r2(s.z.hi), n: s.z.n, tg: r2(s.tgt), st: r2(s.stop ?? null), d: n - s.b, ...(cf ? { cf } : {}), rv: s.rv, ...(e !== "X" && s.fx ? { fx: s.fx } : {}), ...(rr != null ? { rr } : {}) };
}
export const fmtBr = b => (!b ? null : `🧱 Kırılım yapısı: direnç $${b.lo}–$${b.hi} (${b.n} dokunuş) · ${BR_LABEL[b.e]}${b.e !== "X" && b.fx ? ` · hedef (Fib 1.272) $${b.fx[0]} · 1.618 $${b.fx[1]}` : ""}${b.e !== "X" && b.tg ? ` · ölçülen hareket $${b.tg}` : ""}${b.st ? ` · stop $${b.st}` : ""}${b.cf ? ` · kesişim ${b.cf}/3` : ""}${b.rr != null ? ` · R:R ${b.rr}${b.rr >= 3 ? " ✓" : " (< 3)"}` : ""}`);
// canlı: son mumda durum (BEKLE/ONAY/…) — en yakın kırılım son W gün içindeyse
export function brState(rows, P) {
  const n = rows.length - 1;
  for (let b = n; b >= Math.max(3, n - BR.W); b--) { const br = breakoutAt(rows, P, b); if (br) { const fu = followUp(rows, P, br, n); return { ...br, ...fu, tgt: mmTarget(rows, br), fx: fibExt(rows, br, fu.k ?? n) }; } }
  return null;
}
