// 🎯 STOP KALİTESİ (ABD #107 + BIST #343, iki depoda aynı dosya): kapanan her AL'de fiyat çıkıştan önce ne kadar ters (MAE) ve ne kadar lehte (MFE) gitti, stoptan sonra geri döndü mü.
// Stop mu dar (stop sonrası 10 seansta girişe döndü) · giriş mi erken (ilk 2 seansta stop) · kâr mı geri verildi (önce ≥ 1R kârdaydı). Yalnız ölçüm: karar değiştirmez.
// t: { sym, d, end, entry, stop?, k: "stop"|"diger" } · rows: günlük mumlar { ts, high, low }. Giriş gününün mumu girişten önceyi de içerir → ertesi günden sayılır.
export const SK = { SONRA: 10, ERKEN: 2, MIN: 5 };
const med = a => { const b = [...a].sort((x, y) => x - y), n = b.length; return n ? +((b[(n - 1) >> 1] + b[n >> 1]) / 2).toFixed(4) : null; };
export function yol(t, rows, gunOf = ts => new Date(ts).toISOString().slice(0, 10)) {
  const i = (rows || []).findIndex(r => gunOf(r.ts) >= t.d); if (i < 0 || !(t.entry > 0) || !t.end) return null;
  let lo = t.entry, hi = t.entry, n = 0, k = i + 1;
  for (; k < rows.length && gunOf(rows[k].ts) <= t.end; k++) { n++; lo = Math.min(lo, rows[k].low); hi = Math.max(hi, rows[k].high); }
  const son = rows.slice(k, k + SK.SONRA), R = t.stop > 0 && t.stop < t.entry ? t.entry - t.stop : t.entry * 0.05;
  return { stop: t.k === "stop", n, mae: +(lo / t.entry - 1).toFixed(4), mfe: +(hi / t.entry - 1).toFixed(4), kar1: hi - t.entry >= R, erken: n <= SK.ERKEN, geri: son.length >= SK.SONRA ? son.some(b => b.high >= t.entry) : null };
}
export function stopKalite(list) {
  const xs = (list || []).filter(Boolean), s = xs.filter(x => x.stop), g = s.filter(x => x.geri != null), pay = (a, f) => (a.length ? +(a.filter(f).length / a.length).toFixed(3) : null);
  if (xs.length < SK.MIN) return xs.length ? { n: xs.length, az: 1 } : null;
  return { n: xs.length, mae: med(xs.map(x => x.mae)), mfe: med(xs.map(x => x.mfe)), stop: s.length, erken: pay(s, x => x.erken), kar1: pay(s, x => x.kar1), geriN: g.length, geri: pay(g, x => x.geri) };
}
const P = v => (v == null ? "—" : `${v >= 0 ? "+" : "−"}%${Math.abs(v * 100).toFixed(1)}`), W = v => (v == null ? "—" : `%${Math.round(v * 100)}`);
export const fmtStopK = k => (!k ? "" : k.az ? `🎯 Stop kalitesi: ${k.n} kapanan işlem, en az ${SK.MIN} gerek` : `🎯 Stop kalitesi (${k.n} işlem): çıkıştan önce ortanca en kötü ${P(k.mae)}, en iyi ${P(k.mfe)}${k.stop ? ` · stopla kapanan ${k.stop}: ilk 2 seansta ${W(k.erken)}, önce 1R kârda ${W(k.kar1)}${k.geriN ? `, sonra girişe dönen ${W(k.geri)} (${k.geriN} işlem)` : ""}` : ""}`);
