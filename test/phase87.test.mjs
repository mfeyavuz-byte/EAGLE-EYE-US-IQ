import { test } from "node:test";
import assert from "node:assert/strict";
import { garch11, garchVol, lwCorr, eigSym, effBets, fmtBets, varEs, hmmFit, hmmFilter, hmmObs, winPost, kellyLo, luck, portRisk } from "../bot/quant.mjs";
import { KON, CELLS, BASE, kTarget, evOf, evPick, ivRule, distQ, konDecide, konChoose } from "../bot/kontrat.mjs";
import { cbShadow } from "../bot/metalabel.mjs";
import { macroTags } from "../bot/rejim2.mjs";
import { lkTxt } from "../bot/kanit.mjs";

let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647), g = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
test("#87 GARCH gerçek parametreyi bulur, uç değerler güvenli", () => {
  const r = []; let h = 1e-4; for (let i = 0; i < 2000; i++) { const e = Math.sqrt(h) * g(); r.push(e); h = 1e-6 + 0.1 * e * e + 0.85 * h; }
  const G = garch11(r); assert.ok(G.a >= 0.04 && G.a <= 0.16 && G.b >= 0.78 && G.b <= 0.92, JSON.stringify(G));
  assert.ok(Math.abs(garchVol(G, 500) - Math.sqrt(G.lr * 252)) < 0.02);
  assert.equal(garch11(r.slice(0, 50)), null); assert.equal(garch11(Array(300).fill(0)), null); assert.equal(garchVol(null, 5), null);
});
test("#87 Ledoit-Wolf + özdeğer + etkin bahis; tekil/boş veride çökmez", () => {
  assert.deepEqual(eigSym([[2, 1], [1, 2]]).map(v => +v.toFixed(6)), [3, 1]);
  const c = { A: [100], B: [100], C: [100], D: [100] }; for (let i = 0; i < 80; i++) { const m = g() * 0.01; for (const k of ["A", "B", "C"]) c[k].push(c[k].at(-1) * Math.exp(m + g() * 0.001)); c.D.push(c.D.at(-1) * Math.exp(g() * 0.01)); }
  const b = effBets(c); assert.ok(b.eff > 1.5 && b.eff < 2.5 && b.pc1 >= 0.7, JSON.stringify(b)); assert.match(fmtBets(b), /bağımsız bahis · ⚠ tek risk/);
  const opp = effBets({ A: c.A, B: c.B, C: c.C }, { A: 1, B: -1, C: 1 }); assert.ok(opp.eff < 1.3);   // ters yön de aynı tek risk
  assert.equal(effBets({ A: c.A }), null); assert.equal(lwCorr([[1, 1], [1, 1]]), null); assert.equal(effBets({ A: Array(90).fill(5), B: c.B, C: c.C }), null);
  assert.equal(fmtBets({ n: 2, eff: 1, pc1: 1 }), null);
});
test("#87 VaR/ES, portföy kuyruk riski: ITM CALL kaldıraçlı, bütçe aşımı işaretlenir", () => {
  assert.deepEqual(varEs(Array.from({ length: 100 }, (_, i) => i - 50)), { var: 46, es: 48, n: 100 }); assert.equal(varEs([1, 2]), null);
  const spyR = Array.from({ length: 1500 }, () => g() * 0.012), st = portRisk([{ qty: 100, px: 100, beta: 1 }], spyR, 100000);
  const op = portRisk([{ qty: 30, px: 100, beta: 1.2, opt: { dir: "C", K: 100, Ty: 0.1, iv: 0.3 } }], spyR, 100000);
  assert.ok(st.es > 0 && st.es < 0.005 && st.s3 < 0 && op.es > st.es && op.over, JSON.stringify({ st, op }));
  const put = portRisk([{ qty: 10, px: 100, beta: 1, opt: { dir: "P", K: 100, Ty: 0.1, iv: 0.3 } }], spyR, 100000); assert.ok(put.s3 > 0);
  assert.equal(portRisk([], spyR, 1e5), null); assert.equal(portRisk([{ qty: 1, px: 1, beta: 1 }], spyR.slice(0, 10), 1e5), null);
});
test("#87 HMM: yalnız eğitimde öğrenir, ileri filtre stres dönemini yakalar; makro etiket d'den önceki gün", () => {
  const cl = [100]; for (let i = 0; i < 700; i++) { const z = i > 300 && i < 380; cl.push(cl.at(-1) * Math.exp((z ? -0.003 : 0.0008) + g() * (z ? 0.03 : 0.007))); }
  const O = hmmObs(cl), M = hmmFit(O.slice(0, 600)), F = hmmFilter(M, O); assert.ok(F[340].bear > 0.8 && F[150].bear < 0.2, JSON.stringify([F[340], F[150]]));
  const F2 = hmmFilter(M, O.slice(0, 341)); assert.deepEqual(F2[340], F[340]);   // ileri filtre: gelecek gözlem geçmiş olasılığı değiştirmez
  const hmm = [{ d: "2026-01-05", bear: 0.9, chop: 0.1, bull: 0 }, { d: "2026-01-06", bear: 0, chop: 0, bull: 1 }];
  assert.ok(macroTags({ hmm }, "2026-01-06").includes("hmmayi")); assert.ok(macroTags({ hmm }, "2026-01-07").includes("hmmboga")); assert.deepEqual(macroTags({ hmm }, "2026-01-05"), []);
  assert.equal(hmmFit(O.slice(0, 50)), null);
});
test("#87 Bayes kazanma + Kelly alt sınırı + şans eşiği", () => {
  const p = winPost(12, 30); assert.ok(p.lo < p.m && p.m < 0.42); assert.equal(winPost(0, 0), null);
  assert.equal(kellyLo(winPost(3, 30), 1, -1), 0); assert.ok(kellyLo(winPost(25, 30), 2, -1) <= 0.05); assert.equal(kellyLo(null, 1, -1), null);
  const L = luck(Array.from({ length: 200 }, () => 0.2 + g() * 0.5), 30), N = luck(Array.from({ length: 60 }, () => g() * 0.5), 30);
  assert.equal(L.ok, true); assert.equal(N.ok, false); assert.equal(luck([1, 2], 30), null); assert.equal(N.fw, 0.79);
  assert.match(lkTxt({ lk: L, wp: winPost(120, 200) }), /şans eşiği ✓ aşıldı.*kazanma %60/);
});
test("#87 kontrat: hedef strike, EV sürüklenmeyi fiyatlar, karar BH + 3 dönem, canlı seçim", () => {
  assert.equal(CELLS.length, 9); assert.ok(CELLS.includes(BASE));
  const S = 100, sa = 0.3, T = 30 / 365; assert.ok(kTarget(S, "C", "ITM", sa, T) < S && kTarget(S, "C", "OTM", sa, T) > S && kTarget(S, "P", "ITM", sa, T) > S); assert.equal(kTarget(S, "C", "ATM", sa, T), S);
  const up = Array.from({ length: 41 }, (_, i) => [1 + (i - 20) * 0.05, 10]), flat = up.map(([z, d]) => [z - 1, d]);
  const c = { K: 100, Ty: 30 / 365, iv: 0.3, prem: 3.5 }, cl = { K: 100, Ty: 60 / 365, iv: 0.3, prem: 5 };
  assert.ok(evOf(c, "C", 100, up, 0.02) > evOf(c, "C", 100, flat, 0.02)); assert.ok(evOf(c, "C", 100, flat, 0.02) < 0);   // sürüklenme yok → maliyet + theta
  assert.equal(evOf({ ...c, prem: 0 }, "C", 100, up, 0.02), null);
  assert.equal(evPick([{ cell: "a", ...c }, { cell: "b", ...cl }], "C", 100, flat, 0.02).cell, "b");   // sıfır sürüklenmede uzun vade theta kaybı daha az
  assert.equal(ivRule(1.3), "cift·ITM"); assert.equal(ivRule(1.0), BASE); assert.equal(distQ([[1, 2], [0, 3]]).length, 2); assert.equal(distQ(Array.from({ length: 500 }, (_, i) => [i, 5])).length, 41);
  const mk = (n, f) => Array.from({ length: n }, (_, i) => ({ d: new Date(Date.UTC(2024, 2, 1) + i * 3 * 864e5).toISOString().slice(0, 10), a: f(i), b: 0 }));
  const D = konDecide({ ev: mk(150, i => 0.05 + (i % 7 - 3) * 0.01), iv: mk(150, i => (i % 7 - 3) * 0.01), hucre: mk(40, () => 0.2) });
  assert.equal(D.use, "ev"); assert.equal(D.R.hucre.ok, false); assert.equal(D.R.iv.ok, false);
  assert.equal(konChoose({ use: "iv", v: KON.V }, { ivg: 1.4 }), "cift·ITM"); assert.equal(konChoose({ use: "hucre", cell: "cift·ATM", v: KON.V }, {}), "cift·ATM");
  assert.equal(konChoose({ use: "ev", v: 0 }, {}), null); assert.equal(konChoose(null, {}), null);
  const ch = konChoose({ use: "ev", v: KON.V, dist: { all: flat } }, { dir: "C", S: 100, sigD: 0.02, cands: [{ cell: BASE, K: 100, exp: "2027-01-15", iv: 0.3, prem: 3.5 }, { cell: "cift·ATM", K: 100, exp: "2027-02-19", iv: 0.3, prem: 5 }], src: "all", today: "2026-12-14", r: 0.04 });
  assert.equal(ch, "cift·ATM");
});
test("#87 devre kesici gölgesi: bileşik hesap, düşüş −%100'ü aşamaz, ileriye bakmaz", () => {
  const T = []; for (let i = 0; i < 300; i++) { const d = new Date(Date.UTC(2021, 0, 1) + i * 864e5).toISOString().slice(0, 10), e = new Date(Date.UTC(2021, 0, 1) + (i + 2) * 864e5).toISOString().slice(0, 10); for (let k = 0; k < 20; k++) T.push({ d, end: e, ret: i % 40 < 8 ? -0.3 : 0.05 }); }
  const C = cbShadow(T); assert.ok(C.base.dd >= -1 && C.cb.dd >= -1 && C.cb.dd > C.base.dd, JSON.stringify(C)); assert.ok(C.cb.skip > 0);
  const one = cbShadow([{ d: "2021-01-01", end: "2021-01-05", ret: -0.5 }, { d: "2021-01-02", end: "2021-01-03", ret: -0.5 }]); assert.equal(one.cb.skip, 0);
});
