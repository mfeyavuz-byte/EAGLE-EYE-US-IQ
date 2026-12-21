// #106: vade günü satışı, kullanımla gelen lot, Hacim risk payı, cihaz düşme haberi
import test from "node:test"; import assert from "node:assert/strict";
import { vadeSat, occVade, hacimKalan, HACIM_PAY } from "../bot/optpaper.mjs";
import { kullanimLot, setRiskGate, freeOf } from "../bot/paper.mjs";
const op = (symbol, o = {}) => ({ symbol, qty: "1", asset_class: "us_option", ...o });

test("denetim-s #106: vade günü kapanışa 90 dk kala satılır, önce ve başka vadede satılmaz", async () => {
  assert.equal(occVade("GE261231C00325000"), "2026-12-31"); assert.equal(occVade("MSFT"), null);
  const P = [op("GE261231C00325000"), op("SNPS261231C00435000"), op("ORCL270115C00110000"), { symbol: "MSFT", qty: "100", asset_class: "us_equity" }], sat = [], close = async o => { sat.push(o); return { id: "1" }; };
  assert.deepEqual(await vadeSat(P, "2026-12-31", 91, { close }), []); assert.deepEqual(await vadeSat(P, "2026-12-31", 0, { close }), []); assert.deepEqual(await vadeSat(P, "2026-12-30", 60, { close }), []);
  assert.deepEqual(await vadeSat(P, "2026-12-31", 90, { close }), ["GE261231C00325000", "SNPS261231C00435000"]); assert.equal(sat.length, 2);
  assert.deepEqual(await vadeSat([op("GE261231C00325000", { qty_available: "0" })], "2026-12-31", 60, { close }), []);   // satış emri zaten açık
  assert.deepEqual(await vadeSat(P, "2026-12-31", 60, { close: async () => { throw new Error("403"); } }), []);          // red → sonraki tur
});

test("denetim-s #106: kullanımdan gelen sahipsiz hisse satılır, modellerin lotuna dokunulmaz", () => {
  const eq = (symbol, qty) => ({ symbol, qty: String(qty), asset_class: "us_equity" }), ex = (symbol, qty) => ({ activity_type: "OPEXC", symbol, qty });
  assert.deepEqual(kullanimLot([eq("MSFT", 100), eq("PANW", 5)], [ex("MSFT261218C00450000", "-1")]), [{ sym: "MSFT", qty: 100 }]);
  assert.deepEqual(kullanimLot([eq("MSFT", 107)], [ex("MSFT261218C00450000", 1)], { MSFT: 7 }), [{ sym: "MSFT", qty: 100 }]);
  assert.deepEqual(kullanimLot([eq("MSFT", 7)], [ex("MSFT261218C00450000", 1)], { MSFT: 7 }), []);                       // satıldıktan sonra model lotu kalır
  assert.deepEqual(kullanimLot([eq("MSFT", 250)], [ex("MSFT261218C00450000", 1)]), [{ sym: "MSFT", qty: 100 }]);         // en çok kullanılan adet
  assert.deepEqual(kullanimLot([eq("MSFT", 100)], [ex("MSFT261218P00450000", 1), { activity_type: "OPEXP", symbol: "MSFT261218C00450000", qty: 1 }]), []);
});

test("denetim-s #106: Hacim payı açık primlerle dolar, kapananla boşalır; nakit eksiyken yine alınmaz", () => {
  const b = [{ src: "Hacim", pq: 2, prem: 5 }, { src: "Hacim ⚡", pq: 1, prem: 4, res: "HEDEF" }, { src: "Trend", pq: 9, prem: 9 }];
  assert.equal(hacimKalan(b, 100000), 100000 * HACIM_PAY - 1000); assert.equal(hacimKalan([{ src: "Hacim", pq: 99, prem: 9 }], 1000), 0); assert.equal(hacimKalan([], null), 0);
  setRiskGate({ es: 0.09 }); assert.equal(freeOf({ equity: 87000, cash: -37000, long_market_value: 120000 }), 0); setRiskGate(null);
});

import { durumAt, yasTablo, esliKiyas, fmtEsli } from "../bot/esli.mjs"; import { cihazMetin } from "../bot/telegram.mjs";
test("denetim-s #106: canlı ↔ geçmiş aynı yaşta kıyaslanır, kapanışta sönen sinyal ayrı", async () => {
  const gun = i => Date.parse("2026-11-02T00:00:00Z") + i * 864e5, iso = i => new Date(gun(i)).toISOString().slice(0, 10), R = { A: [100, 101, 102, 103, 104].map((c, i) => ({ ts: gun(i), close: c })) };
  const t = { sym: "A", src: "Hisse AL", d: iso(0), entry: 100, res: null }, s = { ...t, res: "STOP", ret: -0.08, end: iso(2) };
  assert.ok(Math.abs(durumAt(t, R.A, 2).r - 0.02) < 1e-9); assert.equal(durumAt(s, R.A, 1).k, 0); assert.deepEqual(durumAt(s, R.A, 2), { k: 1, r: -0.08 }); assert.equal(durumAt(t, R.A, 9), null);
  const T = yasTablo([t, s], R, 5); assert.equal(T[2].kapali, 0.5); assert.equal(T[2].avg, -0.03); assert.equal(T[2].win, 0); assert.equal(T[5], undefined);
  const e = await esliKiyas([t, { ...s, src: "Kırılım" }, { ...t, res: "YOK" }], T, iso(4), async x => R[x], async () => "AL", { now: gun(5) });   // bugünün mumu sayılmaz → yaş 3
  assert.equal(e.n, 1); assert.equal(e.yas, 3); assert.equal(e.avg, 0.03); assert.equal(e.avgG, T[3].avg); assert.equal(e.kapAL.n, 1); assert.equal(e.kapYok.n, 0); assert.match(fmtEsli(e), /aynı yaşta/);
  assert.equal(await esliKiyas([], T, iso(4), async x => R[x]), null);
});
test("denetim-s #106: cihaz aboneliği bitince haber metni, geçici hatada yok", () => {
  assert.match(cihazMetin([{ status: 410 }, { status: 201 }]), /1 cihazda.*\nKalan cihaz: 1/); assert.equal(cihazMetin([{ status: 500 }, { status: 0 }]), null); assert.equal(cihazMetin(undefined), null);
});
