import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { vixHalf, vixBwDue, fmtVixBw, VIXBW } from "../bot/vixbw.mjs";
import { fmtFalseBr } from "../bot/run.mjs";
const v = VIXBW.V, half = { ok: false, v, opt: { "kısa": { ok: true, n: 40, y: 0.3, c: 0.05, p: 0.045 } } };
test("#92 VIX yarım boyut: yalnız dayanak ✗ + kısa vade ✓ iken", () => {
  assert.equal(vixHalf(half), true); assert.equal(vixHalf({ ...half, ok: true }), false);
  assert.equal(vixHalf({ ok: false, v, opt: { "kısa": { ok: false } } }), false); assert.equal(vixHalf({ ...half, v: v - 1 }), false);
  assert.equal(vixBwDue(true, false, null, "2026-12-14", half), true); assert.equal(vixBwDue(true, false, null, "2026-12-14", { ok: false, v }), false);
  const t = fmtVixBw(30, 28, [{ sym: "SPY", S: 600, stop: 580 }], half); assert.match(t, /YARIM BOYUT/); assert.match(t, /≤ 5 gün/); assert.match(t, /dayanak kapısı sınırda/);
  assert.doesNotMatch(fmtVixBw(30, 28, [{ sym: "SPY", S: 600, stop: 580 }], { ok: true, v }), /YARIM/);
});
test("#92 sahte kırılım PUT kanıtlı başlık · Fib 1.272 hedef tradebook'ta", () => {
  assert.match(fmtFalseBr([{ sym: "X", p: 10, lo: 9, hi: 10 }]), /PUT AL \(✅ ölçümle kanıtlı/);
  assert.ok(readFileSync("bot/run.mjs", "utf8").includes("target: up ? (b.fx?.[0] ?? b.tg)"));
});
