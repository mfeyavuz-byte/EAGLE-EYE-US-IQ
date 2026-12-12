// 🧱 KIRILIM → RETEST → DESTEK DÖNÜŞÜMÜ ÖLÇÜMÜ (salt ölçüm, canlıya dokunmaz): node research/brk.mjs
// Kullanıcı önerisi (12-11, madde 1–5). Günlük mum, Yahoo (anahtarsız), 2015+, her gün en likit BRK_NU hisse.
// Varyantlar (hepsi aynı kırılımlardan): A kırılım günü al · B retest+onay al · C konsolidasyon kırılımı al · D sahte kırılım → PUT
//   E TLB doğrudan ↔ F TLB + retest/onay · kaçan oranı (retest/konsol. gelmeyen kırılımlar) ve kaçanların A getirisi
//   kesişim skoru (B'de 1–3) · stop/hedef: 2R ↔ ölçülen hareket · 1:3 süzgeci kaç işlemi bırakıyor
// Kapı: 20 gün SPY-dışı fazla getiri (evren ortalamasına göre) ↔ rastgele gün kontrolü (plasebo) + 3 dönem + BH. Canlıya geçiş YOK.
// #95: D (sahte kırılım → PUT) sonucu haftalık gist abd_brk.json → canlı mesaj başlığı ✅ (geçti) / ℹ (geçmedi) — bot/run.mjs fmtFalseBr
import { fetchHistory } from "../data/yahoo.mjs";
import { loadUniverse } from "../spot/scan.mjs";
import { holdUniverse } from "../bot/hold.mjs";
import { prep, taSignals, taOutcome } from "../bot/ta.mjs";
import { breakoutAt, followUp, mmTarget, confluence, fibExt, BR, BRK_FILE } from "../bot/breakout.mjs";
import { gate, rng, bhKeys } from "../bot/gate.mjs";
import { saveFiles, gistEnabled } from "../bot/state.mjs";
import { TRAIN_FROM, SPLIT_FROM, warmFrom } from "./period.mjs";

const H = 20, NU = +(process.env.BRK_NU || 150), U = loadUniverse(), syms = holdUniverse(U, +(process.env.BRK_N || 600));
const day = ts => new Date(ts).toISOString().slice(0, 10);
const spy = await fetchHistory("SPY", "2010-01-01");
if (spy.length < 1500) { console.log("SONUÇ\nHata: SPY verisi yok"); process.exit(1); }
const dates = spy.map(r => day(r.ts)), di = new Map(dates.map((d, k) => [d, k])), START = dates.findIndex(d => d >= TRAIN_FROM);
const D = {};
for (let b = 0; b < syms.length; b += 6) await Promise.all(syms.slice(b, b + 6).map(async s => {
  const rows = (await fetchHistory(s, "2010-01-01").catch(() => [])).filter(r => r.close > 0 && r.high >= r.low);
  if (rows.length < 400) return;
  const dv = rows.map((_, j) => (j >= 59 ? rows.slice(j - 59, j + 1).reduce((a, r) => a + r.close * (r.volume || 0), 0) / 60 : 0));
  const at = rows.map(r => di.get(day(r.ts)) ?? -1);
  D[s] = { rows, dv, at, jOf: new Map(at.map((t, j) => [t, j])) };
}));
const top = new Map(), base = new Map();
for (let t = START; t < dates.length - H - 1; t++) {
  const arr = [];
  for (const [s, x] of Object.entries(D)) { const j = x.jOf.get(t); if (j != null && j >= 260 && x.dv[j] > 0 && x.rows[j + H]) arr.push([s, j, x.dv[j]]); }
  arr.sort((a, b) => b[2] - a[2]);
  const sel = arr.slice(0, NU), f = sel.map(([s, j]) => D[s].rows[j + H].close / D[s].rows[j].close - 1).filter(v => Math.abs(v) < 1);
  top.set(t, new Set(sel.map(x => x[0]))); base.set(t, f.length ? f.reduce((a, v) => a + v, 0) / f.length : 0);
}
const ema = (c, n) => { const o = new Array(c.length).fill(null), k = 2 / (n + 1); let e = null; for (let i = 0; i < c.length; i++) { e = e == null ? c[i] : e + k * (c[i] - e); if (i >= n - 1) o[i] = e; } return o; };
const sma = (c, n) => { const o = new Array(c.length).fill(null); let s = 0; for (let i = 0; i < c.length; i++) { s += c[i]; if (i >= n) s -= c[i - n]; if (i >= n - 1) o[i] = s / n; } return o; };

const R = {}, add = (k, o) => (R[k] ||= []).push(o), rnd = rng(17), CTL = [];
let nBr = 0; const evN = {}, kacA = [];
for (const [s, x] of Object.entries(D)) {
  const r = x.rows, P = prep(r), c = r.map(q => q.close), MA = { e50: P.ema50, e200: ema(c, 200), w200: sma(c, 1000) };
  // kayıt: k = giriş günü · dir ±1 · stop · mm hedef
  const rec = (key, k, dir, S, stop, mm, extra = {}) => {
    const t = x.at[k]; if (t < START || !(k + H < r.length) || !base.has(t)) return;
    const Rk = Math.abs(S - stop); if (!(Rk > 0) || dir * (S - stop) <= 0) return;
    const ex = dir * (r[k + H].close / S - 1 - base.get(t)), r2 = taOutcome(r, k, { S, stop, target: S + dir * 2 * Rk, dir: dir > 0 ? "C" : "P" }, H);
    const rmm = mm != null && dir * (mm - S) > 0 ? taOutcome(r, k, { S, stop, target: mm, dir: dir > 0 ? "C" : "P" }, H) : null, rr = mm != null ? dir * (mm - S) / Rk : null;
    const fxR = extra.fx ? extra.fx.map(T => (dir * (T - S) > 0 ? taOutcome(r, k, { S, stop, target: T, dir: dir > 0 ? "C" : "P" }, H) : null)) : null;   // #90 Fib uzatma hedefiyle sonuç
    add(key, { t: Date.parse(dates[t]), d: dates[t], v: ex, r2, rmm, rr, ...extra, fxR });
  };
  let skip = -1;
  for (let j = 262; j < r.length - H - 1; j++) {
    const t = x.at[j]; if (t < START || !top.get(t)?.has(s)) continue;
    if (rnd() < 0.015) CTL.push({ t: Date.parse(dates[t]), up: r[j + H].close / r[j].close - 1 - base.get(t) });   // plasebo: rastgele gün
    // TLB doğrudan ↔ TLB + retest/onay (çizgi değeri yerine kırılım mumunun dibi: geri dönüş = o dibe değme)
    for (const sg of taSignals(r, P, j).filter(q => q.name === "TLB" && q.dir === "C")) {
      rec("E TLB doğrudan", j, 1, sg.S, sg.stop, null);
      let lo = Infinity;
      for (let k = j + 1; k <= Math.min(j + BR.W, r.length - H - 2); k++) { lo = Math.min(lo, r[k].low);
        if (lo <= r[j].low && r[k].close > r[k - 1].high && r[k].close > r[k].open) { rec("F TLB + retest/onay", k, 1, r[k].close, lo - BR.STOP_ATR * P.atr[k], null); break; } }
    }
    if (j <= skip) continue;
    const br = breakoutAt(r, P, j); if (!br) continue;
    nBr++; skip = j + BR.W;
    const fu = followUp(r, P, br), mm = mmTarget(r, br); evN[fu.ev] = (evN[fu.ev] || 0) + 1;
    rec("A kırılım günü al", j, 1, r[j].close, br.z.lo - BR.STOP_ATR * br.a, mm, { ev: fu.ev });
    if (fu.ev === "ONAY") rec("B retest + onay al", fu.k, 1, fu.entry, fu.stop, mm, { cf: confluence(r, P, br, fu, MA), fx: fibExt(r, br, fu.k) });
    if (fu.ev === "KONSOL") rec("C konsolidasyon kırılımı al", fu.k, 1, fu.entry, fu.stop, mm, { fx: fibExt(r, br, fu.k) });
    if (fu.ev === "IPTAL") rec("D sahte kırılım → PUT", fu.k, -1, fu.entry, fu.stop, null);
  }
}
const am = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0), pc = v => `${v >= 0 ? "+" : "−"}%${Math.abs(v * 100).toFixed(2)}`, rf = v => `${v >= 0 ? "+" : ""}${v.toFixed(2)}R`;
const ctl = dir => CTL.map(q => ({ t: q.t, tag: 0, v: dir * q.up }));
console.log(`SONUÇ\n🧱 Kırılım → retest → destek dönüşümü (2015+, ${Object.keys(D).length} hisse, günlük en likit ${NU}, ${H} gün) · ${nBr} kırılım`);
const tot = Object.values(evN).reduce((a, b) => a + b, 0) || 1;
console.log(`Kırılım sonrası: onay %${Math.round((evN.ONAY || 0) / tot * 100)} · konsolidasyon %${Math.round((evN.KONSOL || 0) / tot * 100)} · sahte (iptal) %${Math.round((evN.IPTAL || 0) / tot * 100)} · kaçtı (geri gelmedi) %${Math.round((evN.KACTI || 0) / tot * 100)}`);
const res = [];
for (const [k, xs] of Object.entries(R)) {
  const dir = k.startsWith("D ") ? -1 : 1, rows = [...xs.map(q => ({ t: q.t, tag: 1, v: q.v })), ...ctl(dir)].sort((a, b) => a.t - b.t), g = gate(rows, 1, undefined, 7, 20);
  res.push({ k, xs, g, m: am(xs.map(q => q.v)), c: am(ctl(dir).map(q => q.v)) });
}
const bh = bhKeys(res.map(q => [q.k, q.g.p]));
console.log("SONUÇ");
for (const q of res.sort((a, b) => a.k.localeCompare(b.k))) {
  const dn = (q.g.d || []).map(v => (v == null ? "·" : v ? "✓" : "✗")).join(""), ok = q.g.t3 === true && q.g.pl != null && q.m - q.c > q.g.pl && q.m > 0 && bh.has(q.k);
  const r2 = q.xs.map(z => z.r2), mmv = q.xs.filter(z => z.rmm != null).map(z => z.rmm);
  console.log(`${ok ? "✅" : q.m > 0 ? "◐" : "·"} ${q.k}: ${q.xs.length} işlem · 20g fazla ${pc(q.m)} (rastgele ${pc(q.c)}, plasebo ${q.g.pl != null ? pc(q.g.pl) : "—"}, p ${q.g.p ?? "—"}, dönem ${dn}) · 2R hedef ${rf(am(r2))} isabet %${Math.round(r2.filter(v => v > 0).length / Math.max(1, r2.length) * 100)}${mmv.length ? ` · ölçülen hareket ${rf(am(mmv))}` : ""}`);
}
// kaçanların bedeli: geri gelmeyen kırılımları kırılım günü almak ne getirirdi
const A = R["A kırılım günü al"] || [], kac = A.filter(q => q.ev === "KACTI"), gel = A.filter(q => q.ev !== "KACTI");
console.log(`Kaçanların bedeli: geri gelmeyen ${kac.length} kırılım kırılım günü alınsa 20g fazla ${pc(am(kac.map(q => q.v)))} · geri gelenler ${pc(am(gel.map(q => q.v)))}`);
// kesişim skoru: B'de skor 1/2/3 · dönem başına (3 dönem aynı sırada artıyor mu)
const B = R["B retest + onay al"] || [];
if (B.length) { const ds = B.map(q => q.d).sort(), t1 = ds[Math.floor(ds.length / 3)], t2 = ds[Math.floor(ds.length * 2 / 3)], per = q => (q.d < t1 ? 0 : q.d < t2 ? 1 : 2);
  const row = sc => { const a = B.filter(q => q.cf === sc); return `${sc}: ${a.length} · ${pc(am(a.map(q => q.v)))} [${[0, 1, 2].map(p => { const b = a.filter(q => per(q) === p); return b.length >= 10 ? pc(am(b.map(q => q.v))) : "·"; }).join(" ")}]`; };
  console.log(`Kesişim skoru (B, 20g fazla · dönemler): ${[1, 2, 3].map(row).join(" · ")}`); }
// 1:3 süzgeci (ölçülen hareket ≥ 3R)
for (const k of ["A kırılım günü al", "B retest + onay al", "C konsolidasyon kırılımı al"]) { const a = (R[k] || []).filter(q => q.rr != null), f = a.filter(q => q.rr >= 3);
  if (a.length) console.log(`1:3 süzgeci ${k.slice(0, 1)}: ${f.length}/${a.length} kalır (%${Math.round(f.length / a.length * 100)}) · 20g fazla ${pc(am(f.map(q => q.v)))} ↔ tümü ${pc(am(a.map(q => q.v)))} · ölçülen hareket ${rf(am(f.filter(q => q.rmm != null).map(q => q.rmm)))}`); }
// #90 hedef karşılaştırması (aynı işlemler): 2R · ölçülen hareket · Fib 1.272 · Fib 1.618 — ortalama R ve hedefe ulaşma
for (const k of ["B retest + onay al", "C konsolidasyon kırılımı al"]) { const a = (R[k] || []).filter(q => q.fxR?.[0] != null && q.fxR?.[1] != null && q.rmm != null); if (!a.length) continue;
  const hr = xs => Math.round(xs.filter(v => v > 0).length / xs.length * 100), col = f => { const xs = a.map(f); return `${rf(am(xs))} (kazanan %${hr(xs)})`; };
  console.log(`Hedef seçimi ${k.slice(0, 1)} (${a.length} işlem, ${H} gün): 2R ${col(q => q.r2)} · ölçülen hareket ${col(q => q.rmm)} · Fib 1.272 ${col(q => q.fxR[0])} · Fib 1.618 ${col(q => q.fxR[1])}`); }
console.log(`(${res.length} varyant, BH %10 · ✅ = kapı geçti · canlı etkisi yalnız D: sahte kırılım mesaj başlığı)`);
{ const q = res.find(x => x.k.startsWith("D ")), ok = !!q && q.g.t3 === true && q.g.pl != null && q.m - q.c > q.g.pl && q.m > 0 && bh.has(q.k);
  const put = q ? { ok, n: q.xs.length, m: +q.m.toFixed(4), c: +q.c.toFixed(4), p: q.g.p ?? null, d3: q.g.d || [] } : { ok: false, n: 0 };
  console.log(`Sahte kırılım → PUT: ${ok ? "✅ geçti" : "✗ geçmedi"} → canlı başlık ${ok ? "PUT AL ✅" : "ℹ bilgi"}`);
  if (nBr && gistEnabled()) { const w = await saveFiles({ [BRK_FILE]: { v: 1, d: new Date().toISOString().slice(0, 10), put } }); console.log(w ? "Gist'e yazıldı." : "❌ Gist'e yazılamadı."); if (!w) process.exit(1); } }
process.exit(nBr ? 0 : 1);
