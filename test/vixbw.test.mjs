import { test } from "node:test";
import assert from "node:assert/strict";
import { vixBwDue, fmtVixBw, VIXBW } from "../bot/vixbw.mjs";
import { bwDecide, fwd } from "../research/etfdeep.mjs";

test("VIX ters yapı CALL (#85): yalnız ölçüm ok iken, ilk gün + en çok 7 günde bir", () => {
  const ok = { ok: true, v: VIXBW.V };
  assert.equal(vixBwDue(true, false, null, "2026-12-14", ok), true);
  assert.equal(vixBwDue(true, false, null, "2026-12-14", { ok: false, v: 1 }), false);
  assert.equal(vixBwDue(true, false, null, "2026-12-14", { ok: true, v: 0 }), false);
  assert.equal(vixBwDue(false, true, null, "2026-12-14", ok), false);
  assert.equal(vixBwDue(true, true, "2026-12-10", "2026-12-16", ok), false);
  assert.equal(vixBwDue(true, true, "2026-12-10", "2026-12-17", ok), true);
  assert.equal(vixBwDue(true, true, null, "2026-12-17", ok), true);
  const t = fmtVixBw(31.2, 28.4, [{ sym: "SPY", S: 600, stop: 580, contract: "16 Oca 600C ~$12" }], { spot: { her: { n: 500, y: 0.02, c: 0.006 } }, opt: { taban: { n: 174, y: 0.17, c: -0.025 } } });
  assert.match(t, /SPY CALL AL/); assert.match(t, /VIX 31\.20 ≥ VIX3M 28\.40/); assert.doesNotMatch(t, /SAT|yaz/i);
});
test("VIX ters yapı karar kuralı önceden yazılı: dayanak + opsiyon taban + vadelerin ≥ 2'si", () => {
  const r = (ok, y, c) => ({ ok, y, c });
  assert.equal(bwDecide({ her: r(true), olay: r(false) }, { kısa: r(0, 0.1, 0), taban: r(0, 0.1, -0.02), uzun: r(0, -0.1, 0) }).ok, true);
  assert.equal(bwDecide({ her: r(false), olay: r(false) }, { kısa: r(0, 0.1, 0), taban: r(0, 0.1, -0.02), uzun: r(0, 0.1, 0) }).ok, false);
  assert.equal(bwDecide({ her: r(true), olay: r(false) }, { kısa: r(0, 0.1, 0), taban: r(0, -0.01, -0.02), uzun: r(0, 0.1, 0) }).ok, false);
  assert.equal(bwDecide({ her: r(false), olay: r(true) }, { kısa: r(0, -0.1, 0), taban: r(0, 0.1, -0.02), uzun: null }).ok, false);
  const rows = [{ open: 10, close: 10 }, { open: 11, close: 11 }, { open: 12, close: 13.2 }];
  assert.ok(Math.abs(fwd(rows, 0, 2) - 0.2) < 1e-12); assert.equal(fwd(rows, 1, 2), null);
});
