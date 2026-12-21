import { test } from "node:test";
import assert from "node:assert/strict";
import { hacimPaperOk, HACIM_PAPER, uzOf, cashWhy } from "../bot/portfolio.mjs";
import { RISKG, setRiskGate, riskBlocked, freeCash } from "../bot/paper.mjs";
import { fmtRisk } from "../bot/quant.mjs";

const T = "2026-12-21";
const hc = (i, o = {}) => ({ src: "Hacim", sym: "S" + i, dir: "C", d: T, occ: "OCC" + i, ...o });

test("denetim-p #104: Hacim fikri paper'a girer, Piyango (gölge) girmez, günlük sınır ve aynı kontrat", () => {
  const e = hc(1); assert.equal(hacimPaperOk([e], e, T), true);
  const p = { src: "Piyango (uzak, ucuz, ≤1 gün)", occ: "X", shadow: true }; assert.equal(hacimPaperOk([p], p, T), false);
  const dolu = Array.from({ length: HACIM_PAPER }, (_, i) => hc(i + 10, { pq: 1 })), y = hc(99);
  assert.equal(hacimPaperOk([...dolu, y], y, T), false);                              // günde en çok 3
  assert.equal(hacimPaperOk([...dolu.map(o => ({ ...o, d: "2026-12-18" })), y], y, T), true);   // dünküler sayılmaz
  const ayni = hc(5, { pq: 1 }), z = hc(6, { occ: "OCC5" });
  assert.equal(hacimPaperOk([ayni, z], z, T), false);                                 // aynı kontrat açıkken yok
  assert.equal(hacimPaperOk([], { src: "Hacim" }, T), false);                         // OCC yoksa yok
});

test("denetim-p #104: risk tavanı ES > %5 iken yeni alım yok (freeCash 0), sınırda açık", async () => {
  assert.equal(RISKG.ES_MAX, 0.05);
  setRiskGate({ es: 0.0747 }); assert.equal(riskBlocked(), true); assert.equal(await freeCash(), 0);
  setRiskGate({ es: 0.05 }); assert.equal(riskBlocked(), false);
  setRiskGate(null); assert.equal(riskBlocked(), false);
  assert.match(fmtRisk({ n: 23, es: 0.0747, s3: -0.09, over: true }), /yeni paper alımı yok/);
  assert.doesNotMatch(fmtRisk({ n: 3, es: 0.02, s3: -0.01, over: false }), /yeni paper/);
});

test("denetim-p #104: eksi nakit kökü ve karne↔paper tablosu", () => {
  assert.equal(cashWhy({ cash: 100, equity: 1000 }).kok, null);
  assert.equal(cashWhy({ cash: -5, equity: 1000, long_market_value: 1200 }, [{ activity_type: "OPEXC", symbol: "A" }]).kok, "opsiyon kullanımı/ataması → hisse");
  assert.match(cashWhy({ cash: -5, equity: 1000, multiplier: "2" }).kok, /marjinli/);
  assert.equal(cashWhy({ cash: -5, equity: 1000, long_market_value: 1500 }).lev, 1.5);
  const u = uzOf([{ src: "Hacim", res: "TP", rret: 1 }, { src: "Hacim ⚡", res: "SL", rret: -0.5 }, { src: "Dönüş · OTM", res: "SL", rret: -1, shadow: true },
    { src: "Dönüş", res: "SL", rret: -0.6, pq: 1 }, { src: "Piyango (uzak, ucuz, ≤1 gün)", res: "SL", rret: -1, shadow: true }]);
  const g = Object.fromEntries(u.map(x => [x.src, x]));
  assert.equal(g["Hacim"].paper, "≤3/gün"); assert.equal(g["Dönüş"].n, 1); assert.equal(g["Dönüş"].pavg, -0.6); assert.equal(g["Dönüş"].paper, "yalnız kayıt");   // #107: kanıtsız kaynak paper almaz
  assert.equal(g["Piyango (uzak, ucuz, ≤1 gün)"].paper, "gölge");
});
