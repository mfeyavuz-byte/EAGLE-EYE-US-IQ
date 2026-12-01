import { test } from "node:test";
import assert from "node:assert/strict";
import { tapeSymsOf as tapeSyms, buildTape, TAPE_ETF, tapeSyms as fixedTape } from "../bot/tape.mjs";

test("kayan şerit: SPY QQQ GLD SLV önde, sonra en hacimli 100 hisse; günlük % dünkü kapanışa göre", () => {
  const meta = Object.fromEntries(Array.from({ length: 150 }, (_, i) => ["S" + i, { dv: 1000 - i }]));
  meta.SPY = { dv: 1e9 };                                                    // evrende olsa da tekrar etmez
  const syms = tapeSyms({ meta });
  assert.equal(syms.length, 104); assert.deepEqual(syms.slice(0, 4), TAPE_ETF); assert.equal(syms[4], "S0"); assert.equal(syms.at(-1), "S99");
  assert.equal(new Set(syms).size, 104);
  const t = buildTape(["SPY", "GLD", "X"], { SPY: { price: 690, prev: 680 }, GLD: { price: 380, prev: null } });
  assert.deepEqual(t, [{ s: "SPY", p: 690, c: 0.0147 }, { s: "GLD", p: 380, c: null }]);
});

test("kayan şerit sabit listeden gelir (evren değişse de aynı kalır)", () => {
  const t = fixedTape({ meta: { ZZZ: { dv: 1e12 } } });
  assert.equal(t.length, 104); assert.deepEqual(t.slice(0, 4), TAPE_ETF); assert.ok(!t.includes("ZZZ"));
});
