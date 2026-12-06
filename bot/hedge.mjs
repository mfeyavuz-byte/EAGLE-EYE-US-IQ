// 🛡️ UCUZ KORUMA (yalnız ALIM: SPY put) — "satıcının en sinsi dönemi, alıcının en ucuz koruma dönemi".
// Ölçüm (1993'ten bugüne, SPY + VIX günlük): her 5 işlem gününde bir, 45 gün vadeli, fiyatın %5 altındaki put alınmış sayılır
// (fiyat Black-Scholes, oynaklık = VIX + 3 puan put çarpıklığı payı); 21 işlem günü sonra o günkü VIX ile değerlenir.
// Sakin dönem (VIX < 14) alımlarının ortalama getirisi TÜM günlerinkinden iyiyse VE bu, geçmişin ÜÇ ayrı döneminin HER BİRİNDE
// tutuyorsa (ileriye dönük sağlamlık; tek dönemin şansı sayılmaz) "zamanlama işe yarıyor" → uyarı açılır. Değilse yalnız bilgi.
// Korumalar ortalamada para kaybettirir (sigorta primi); bu ölçüm yalnız "ne zaman daha ucuz/etkili" sorusunu cevaplar.
import { bs } from "../options/bs.mjs";

export const HG = { OTM: 0.05, DTE: 45, HOLD: 21, STEP: 5, CALM: 14, SKEW: 0.03, R: 0.03 };
const dayOf = ts => new Date(ts).toISOString().slice(0, 10);

export function hedgeStudy(spy, vix, parts = 3) {
  const one = hedgeOne(spy, vix);
  if (!one.all || !spy?.length) return { ...one, periods: [], pass: false };
  const n = spy.length, periods = [];
  for (let k = 0; k < parts; k++) { const h = hedgeOne(spy.slice(Math.floor(k * n / parts), Math.floor((k + 1) * n / parts)), vix);
    periods.push({ from: h.from, n: h.calm?.n ?? 0, calm: h.calm?.avg ?? null, all: h.all?.avg ?? null, ok: h.pass }); }
  return { ...one, periods, pass: one.pass && periods.every(p => p.ok) };
}
function hedgeOne(spy, vix) {
  const vm = new Map((vix || []).map(r => [dayOf(r.ts), r.close])), rows = (spy || []).map(r => ({ d: dayOf(r.ts), c: r.close, v: vm.get(dayOf(r.ts)) })).filter(r => r.c > 0 && r.v > 0);
  const all = [], calm = [];
  for (let i = 0; i + HG.HOLD < rows.length; i += HG.STEP) {
    const a = rows[i], b = rows[i + HG.HOLD], K = a.c * (1 - HG.OTM);
    const p0 = bs("P", a.c, K, HG.DTE / 365, HG.R, 0, a.v / 100 + HG.SKEW).price, p1 = bs("P", b.c, K, (HG.DTE - HG.HOLD * 7 / 5) / 365, HG.R, 0, b.v / 100 + HG.SKEW).price;
    if (!(p0 > 0)) continue;
    const r = p1 / p0 - 1, x = { d: a.d, r, spy: b.c / a.c - 1 };
    all.push(x); if (a.v < HG.CALM) calm.push(x);
  }
  const agg = xs => (xs.length ? { n: xs.length, avg: +(xs.reduce((s, x) => s + x.r, 0) / xs.length).toFixed(4), hit: +(xs.filter(x => x.r > 0).length / xs.length).toFixed(3),
    big: +(xs.filter(x => x.r >= 1).length / xs.length).toFixed(3), cost: +(xs.reduce((s, x) => s + Math.min(0, x.r), 0) / xs.length).toFixed(4) } : null);
  const A = agg(all), C = agg(calm);
  return { all: A, calm: C, pass: !!(A && C && C.n >= 30 && C.avg > A.avg), from: rows[0]?.d ?? null };
}
const P = x => `${x >= 0 ? "+" : "−"}%${Math.abs(Math.round(x * 100))}`;
export function fmtHedge(h, vixNow, contract) {
  if (!h?.calm) return null;
  return [`🛡️ UCUZ KORUMA DÖNEMİ · VIX ${vixNow.toFixed(1)} (< ${HG.CALM})`,
    `SPY PUT AL${contract ? ` — ${contract}` : ` — ~${HG.DTE} gün vade, fiyatın ~%${HG.OTM * 100} altı`} (portföy sigortası, yalnız alım)`,
    `Ölçüm ${h.from?.slice(0, 4)}–bugün: sakin dönemde alınan koruma 1 ayda ort ${P(h.calm.avg)} (tüm günler ${P(h.all.avg)}) · %${Math.round(h.calm.hit * 100)} kârda · %${Math.round(h.calm.big * 100)} en az 2 katı`,
    "Koruma çoğu zaman sigorta primi gibi erir; amaç ani düşüşte portföyü korumak. Küçük tut."].join("\n");
}
