import { test } from "node:test";
import assert from "node:assert/strict";
import { vixConds, vixCall, fmtVix } from "../bot/vix.mjs";

const flat = n => Array.from({ length: n }, (_, k) => 18 + Math.sin(k) * 0.4);

test("VIX koşulları: sıçrama, vade yapısı, düşük seviye; veri azsa yok", () => {
  const c = [...flat(60), 30], i = c.length - 1;
  assert.ok(vixConds(c, null, i).includes("SPIKE"));
  assert.ok(vixConds(c, c.map(x => x * 0.9), i).includes("BACKWARD"));
  const low = Array.from({ length: 60 }, () => 12.5);
  assert.ok(vixConds(low, null, 59).includes("LOWLEVEL"));
  assert.deepEqual(vixConds([20, 21], null, 1), []);
});

test("VIX yönü: yalnız testi geçen koşullar; çelişkide yön yok; mesaj sade", () => {
  const st = { SPIKE: { use: true, hit: 0.66 }, LOWLEVEL: { use: true, hit: 0.69 }, CALM: { use: false, hit: 0.5 } };
  assert.equal(vixCall(["SPIKE"], st).dir, -1);
  assert.equal(vixCall(["CALM"], st).dir, 0);                              // test geçmedi
  assert.equal(vixCall(["SPIKE", "LOWLEVEL"], st).dir, 0);                 // çelişki
  assert.match(fmtVix(30.2, vixCall(["SPIKE"], st)), /^🌡️ VIX 30\.2 · 2–3 gün olası yön: ↓ düşüş \(hisseler için olumlu, CALL lehine\)\n   Neden: sıçrama sonrası .* %66 tuttu$/);
  assert.match(fmtVix(19, vixCall([], st)), /→ belirgin yön yok/);
});
