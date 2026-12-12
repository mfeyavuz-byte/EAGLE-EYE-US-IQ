// 🧾 GERÇEK OPSİYON FİYATIYLA ÖLÇÜM (#79, salt ölçüm): dönüş CALL (canlı kural) ve sahte kırılım PUT — Alpaca günlük opsiyon mumları (Şubat 2024+).
// Canlıdaki gibi: sinyal kapanışta → ertesi gün opsiyon AÇILIŞINDAN alım · ATM · vade: dönüş ~18 gün (10–30), sahte kırılım ~30 gün (20–45)
// Çıkış: dayanak hedef/stop (günlük, o günün opsiyon kapanışı) ya da süre (dönüş 10 · sahte kırılım 20 işlem günü). Maliyet alış+satış %3.
// Kontrol: aynı hissenin rastgele günleri, aynı kontrat/çıkış kuralı → kapı (plasebo + 3 dönem). Dayanak getirisi de yan yana.
import { fetchHistory } from "../data/yahoo.mjs";
import { optionBars, alpacaEnabled } from "../data/alpaca.mjs";
import { occ } from "../options/backtest.mjs";
import { loadUniverse } from "../spot/scan.mjs";
import { holdUniverse } from "../bot/hold.mjs";
import { reboundSignal } from "../bot/rebound.mjs";
import { prep } from "../bot/ta.mjs";
import { breakoutAt, followUp } from "../bot/breakout.mjs";
import { gate, circOf, rng } from "../bot/gate.mjs";
import { candK } from "./aniopt.mjs";

export const OR = { FROM: "2024-02-15", COST: 0.03, REB: { lo: 10, hi: 30, t: 18, H: 10 }, FB: { lo: 20, hi: 45, t: 30, H: 20 }, CTL_P: 0.5 };
const day = ts => new Date(ts).toISOString().slice(0, 10), DAY = 864e5;
// hedef güne en yakın Cuma (aralık içinde); yoksa aralıktaki ilk Cuma
export function friNear(d, lo, hi, t) {
  const b = Date.parse(d + "T12:00:00Z"), F = [];
  for (let k = lo; k <= hi; k++) { const x = new Date(b + k * DAY); if (x.getUTCDay() === 5) F.push([Math.abs(k - t), day(x)]); }
  return F.sort((a, c) => a[0] - c[0]).map(x => x[1]);
}
export const optRet = (en, ex, cost = OR.COST) => (en > 0 && ex >= 0 ? (ex * (1 - cost / 2)) / (en * (1 + cost / 2)) - 1 : null);
// rows: dayanak günlük · j: sinyal günü · çıkış günü (dayanak kuralı)
export function exitDay(rows, j, dir, stop, target, H) {
  for (let k = j + 1; k <= Math.min(rows.length - 1, j + H); k++) { const b = rows[k];
    if (dir === "C" ? b.low <= stop : b.close >= stop) return k;
    if (target != null && (dir === "C" ? b.high >= target : b.low <= target)) return k; }
  return Math.min(rows.length - 1, j + H);
}
export async function trade(sym, rows, j, dir, stop, target, cfg) {
  const e = j + 1, x = exitDay(rows, j, dir, stop, target, cfg.H); if (e >= rows.length || x < e) return null;
  const S = rows[j].close, dE = day(rows[e].ts), dX = day(rows[x].ts);
  for (const ex of friNear(day(rows[j].ts), cfg.lo, cfg.hi, cfg.t).slice(0, 2)) {
    if (ex < dX) continue;
    const ks = candK(S).slice(0, 6), ob = await optionBars(ks.map(K => occ(sym, ex, dir, K)), dE, dX, "1Day").catch(() => null); if (!ob) continue;
    const K = ks.find(K => { const b = ob[occ(sym, ex, dir, K)] || []; return b.some(z => day(z.t) === dE) && b.some(z => day(z.t) === dX); });
    if (K == null) continue;
    const b = ob[occ(sym, ex, dir, K)], en = b.find(z => day(z.t) === dE).o, out = b.find(z => day(z.t) === dX).c;
    if (!(en >= 0.1)) return null;
    return { d: day(rows[j].ts), t: rows[j].ts, sym, v: optRet(en, out), u: (dir === "C" ? 1 : -1) * (rows[x].close / rows[e].open - 1), days: x - e };
  }
  return null;
}
const am = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0), md = a => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0), pc = x => (x >= 0 ? "+" : "−") + Math.abs(x * 100).toFixed(1) + "%";
const atr = (r, j) => { let s = 0; for (let k = j - 13; k <= j; k++) s += Math.max(r[k].high - r[k].low, Math.abs(r[k].high - r[k - 1].close), Math.abs(r[k].low - r[k - 1].close)); return s / 14; };

if (import.meta.url === `file://${process.argv[1]}`) {
  if (!alpacaEnabled()) { console.log("Alpaca anahtarı yok"); process.exit(1); }
  const syms = holdUniverse(loadUniverse(), +(process.env.OR_N || 150)), rnd = rng(23), A = { reb: [], fb: [] }, C = { reb: [], fb: [] }, last = day(Date.now() - 3 * DAY);
  for (const sym of syms) {
    const rows = (await fetchHistory(sym, "2022-06-01").catch(() => [])).filter(b => b.close > 0 && b.high >= b.low); if (rows.length < 400) continue;
    const P = prep(rows), seen = new Set(); let cool = -1;
    for (let j = 260; j < rows.length - 2; j++) { const d = day(rows[j].ts); if (d < OR.FROM || d > last) continue;
      const g = j > cool ? reboundSignal(rows.slice(0, j + 1), { deep: 2 }) : null;
      if (g) { cool = j + OR.REB.H; const t = await trade(sym, rows, j, "C", g.stop, g.target, OR.REB); if (t) A.reb.push(t); }
      // sahte kırılım: aynı iptal günü bir kez (ardışık kırılım günleri aynı olayı ikiliyordu — #79 en iyi 5'te çift değerler)
      const br = breakoutAt(rows, P, j);
      if (br) { const fu = followUp(rows, P, br); if (fu.ev === "IPTAL" && fu.k < rows.length - 2 && day(rows[fu.k].ts) <= last && !seen.has(fu.k)) { seen.add(fu.k); const t = await trade(sym, rows, fu.k, "P", fu.stop, null, OR.FB); if (t) A.fb.push(t); } }
      if (rnd() < OR.CTL_P * 0.02) { const a = atr(rows, j), S = rows[j].close;
        const c1 = await trade(sym, rows, j, "C", +(S - 2 * a).toFixed(2), +(S * 1.01).toFixed(2), OR.REB); if (c1) C.reb.push(c1);
        const c2 = await trade(sym, rows, j, "P", +(S + 1.5 * a).toFixed(2), null, OR.FB); if (c2) C.fb.push(c2); } }
  }
  const L = ["SONUÇ", `🧾 Gerçek opsiyon fiyatıyla ölçüm (Alpaca günlük, ${OR.FROM}+, ${syms.length} likit hisse, alış+satış %3 maliyet)`];
  for (const [k, lab] of [["reb", "🔄 Dönüş CALL (canlı kural, ATM ~18 gün, ≤ 10 gün tut)"], ["fb", "🧱 Sahte kırılım PUT (ATM ~30 gün, ≤ 20 gün tut)"]]) {
    const a = A[k], c = C[k], v = a.map(x => x.v), rows = [...a.map(x => ({ ...x, tag: 1 })), ...c.map(x => ({ ...x, tag: 0 }))].sort((x, y) => x.t - y.t);
    if (a.length < 10) { L.push(`${lab}: ${a.length} işlem — yetersiz`); continue; }
    const g = gate(rows.map(x => ({ tag: x.tag, v: x.v, t: x.t })), 1, 400, 7, circOf(rows.map(x => x.t), 2)), diff = am(v) - am(c.map(x => x.v));
    const yr = [...new Set(a.map(x => x.d.slice(0, 4)))].map(y => `${y} ${pc(am(a.filter(x => x.d.startsWith(y)).map(x => x.v)))} (${a.filter(x => x.d.startsWith(y)).length})`).join(" · ");
    L.push(`${g.pl != null && diff > g.pl && g.t3 ? "✅" : "·"} ${lab}: ${a.length} işlem · opsiyon ort ${pc(am(v))} · medyan ${pc(md(v))} · kazanan %${Math.round(v.filter(x => x > 0).length / v.length * 100)} · dayanak ort ${pc(am(a.map(x => x.u)))} · ${am(a.map(x => x.days)).toFixed(1)} gün`,
      `   rastgele gün (aynı kontrat/çıkış): ${c.length} · ort ${pc(am(c.map(x => x.v)))} · fark ${pc(diff)} · plasebo ${pc(g.pl ?? 0)} · p ${g.p} · 3 dönem ${(g.d || []).map(x => (x == null ? "?" : x ? "✓" : "✗")).join("")}`,
      `   yıllar: ${yr} · en iyi 5: ${[...v].sort((x, y) => y - x).slice(0, 5).map(pc).join(" ")}`);
  }
  console.log(L.join("\n") + "\n(yalnız rapor · canlıya geçiş YOK)");
}
