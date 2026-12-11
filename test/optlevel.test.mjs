import { test } from "node:test";
import assert from "node:assert/strict";
import { optRet, fillExit, nextFri, strikesNear, OL, ideaEnd } from "../research/optlevel.mjs";
test("opsiyon düzeyinde ölçüm: maliyet, dolum penceresi, vade, strike", () => {
  assert.ok(Math.abs(optRet(1, 1) - ((1 - OL.SLIP - OL.FEE) / (1 + OL.SLIP + OL.FEE) - 1)) < 1e-12);
  assert.ok(optRet(1, 1) < 0); assert.equal(optRet(1, 1, 0) < 0, true); assert.equal(optRet(0, 1), null);
  const T = 1e12, B = [{ t: T + 5 * 60e3, o: 2, c: 2.1 }, { t: T + 10 * 60e3, o: 2.1, c: 2.6 }, { t: T + 40 * 60e3, o: 3, c: 3 }];
  assert.deepEqual(fillExit(B, T, T + 30 * 60e3), { en: 2, ex: 2.6 });
  assert.equal(fillExit(B, T - 20 * 60e3, T), null);                         // ilk işlem 10 dk'dan geç → dolmadı
  assert.equal(fillExit([{ t: T, o: 0.05, c: 0.1 }], T, T + 60e3), null);    // piyango fiyatı → sayılmaz
  assert.equal(nextFri("2026-12-10"), "2026-12-18"); assert.equal(nextFri("2026-12-07"), "2026-12-11");
  assert.deepEqual(strikesNear(101.2).slice(0, 2), [101, 102]); assert.equal(strikesNear(452)[0], 450);
  assert.equal(ideaEnd({ ts: T, tstop: 12 }), T + 12 * 60e3); assert.equal(ideaEnd({ ts: T, tstop: 90 }), T + 30 * 60e3); assert.equal(ideaEnd({ ts: T }), T + 30 * 60e3);   // tstop dakika
});
