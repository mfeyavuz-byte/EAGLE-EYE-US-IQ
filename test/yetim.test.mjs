import test from "node:test";
import assert from "node:assert/strict";
import { optOwners, closeOrphans } from "../bot/optpaper.mjs";
const P = s => ({ symbol: s, asset_class: "us_option", qty: "1" }), now = Date.UTC(2026, 11, 16, 18);
test("yetim: açık fikir izleniyor, biten satılacak, kaydı olmayan kayıtsız; hisse sayılmaz", () => {
  const o = optOwners([P("A"), P("B"), P("C"), P("D"), P("E"), P("F"), { symbol: "BTSG", asset_class: "us_equity", qty: "5" }], {
    karne: [{ occ: "A", pq: 1, res: null }, { occ: "B", pq: 1, res: "STOP", end: "2026-12-08", src: "Hacim" }, { occ: "F", pq: 1, res: "STOP", end: "2026-12-01" }, { occ: "F", pq: 1, res: null }, { occ: "D", res: "STOP" }],
    fast: [{ id: "x", occ: "C", paper: { qty: 1 }, ts: now - 5 * 864e5 }], exits: {}, earn: [{ occC: "E", occP: "Z", paper: true }] }, now);
  assert.deepEqual(o.map(z => z.durum), ["izleniyor", "bitti", "bitti", "kayitsiz", "izleniyor", "izleniyor"]); assert.equal(o[1].end, "2026-12-08");
});
test("yetim: seans dışı emir yok; günde bir dener; hata nedeni yazılır; kapanan listeden düşer", async () => {
  const ow = [{ occ: "B", durum: "bitti" }, { occ: "A", durum: "izleniyor" }, { occ: "D", durum: "kayitsiz" }], y = {}, cagri = [];
  const no = async s => (cagri.push(s), null), ok = async s => (cagri.push(s), { id: "1" });
  assert.deepEqual(await closeOrphans(ow, y, "g1", { acik: false, close: no }), []); assert.equal(cagri.length, 0);
  await closeOrphans(ow, y, "g1", { acik: true, close: no, hata: () => "422 no bid" }); await closeOrphans(ow, y, "g1", { acik: true, close: no });
  assert.deepEqual(cagri, ["B"]); assert.equal(y.B.err, "422 no bid");
  assert.deepEqual(await closeOrphans(ow, y, "g2", { acik: true, close: ok }), ["B"]); assert.equal(y.B.n, 2); assert.equal(y.B.err, null);
  await closeOrphans([], y, "g3", { acik: true, close: ok }); assert.deepEqual(y, {});
});
