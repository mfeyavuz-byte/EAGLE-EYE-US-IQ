import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fmtFalseBr, vixKRec, vixKOk, vixGate } from "../bot/run.mjs";
import { brPut, BRK_FILE, BRK_SEED } from "../bot/breakout.mjs";
import { fmtVixBw, vixHalf, VIXBW } from "../bot/vixbw.mjs";
const L = [{ sym: "X", p: 10, lo: 9, hi: 10 }];
test("#95 sahte kırılım başlığı haftalık ölçüme bağlı: geçti ✅ · geçmedi ℹ · kapalı ℹ · dosya yokken yerel ölçüm etiketli", () => {
  assert.match(fmtFalseBr(L, brPut({ d: "2026-12-20", put: { ok: true, m: 0.012, c: 0.001, p: 0.02, d3: [true, true, true] } })), /PUT AL \(✅ ölçümle kanıtlı · 2026-12-20: 20g fazla \+%1\.2 ↔ rastgele \+%0\.1 · p 0\.02 · dönem ✓✓✓\)/);
  assert.match(fmtFalseBr(L, brPut({ d: "2026-12-20", put: { ok: false } })), /^🧱 SAHTE KIRILIM · ℹ bilgi \(son ölçüm 2026-12-20: kapıyı geçmedi\)/);
  assert.match(fmtFalseBr(L, brPut(null), false), /ℹ bilgi \(\/kural ile kapalı\)/);
  assert.match(fmtFalseBr(L, brPut({})), /2026-12-12 yerel/); assert.equal(BRK_SEED.put.ok, true); assert.equal(BRK_FILE, "abd_brk.json");
  const brk = readFileSync("research/brk.mjs", "utf8"); assert.ok(brk.includes("saveFiles({ [BRK_FILE]") && brk.includes("process.exit(1)") && !/^export /m.test(brk));
  const wf = readFileSync(".github/workflows/brk-research.yml", "utf8"); assert.match(wf, /cron: "0 11 \* \* 0"/); assert.match(wf, /node research\/brk\.mjs/); assert.doesNotMatch(wf, /TG_TOKEN/);
});
test("#95 VIX kısa vade süreklilik: son ≤ 3 ölçümün hepsi geçmeli · ✗ → 3 art arda geçişe kadar kapalı", () => {
  const st = {}, r = (d, ok) => ({ d, ok: false, v: VIXBW.V, opt: { "kısa": { ok, n: 30, y: 0.2, c: 0.05, p: 0.04 } } });
  vixKRec(st, r("w1", true)); vixKRec(st, r("w1", true)); assert.equal(st.vixK.length, 1); assert.equal(vixKOk(st.vixK), true);
  assert.equal(vixHalf(vixGate(r("w1", true), st)), true); assert.match(fmtVixBw(30, 28, [], vixGate(r("w1", true), st)), /son 1 haftalık ölçümün hepsinde/);
  vixKRec(st, r("w2", false)); assert.equal(vixKOk(st.vixK), false); assert.equal(vixHalf(vixGate(r("w2", true), st)), false);
  vixKRec(st, r("w3", true)); vixKRec(st, r("w4", true)); assert.equal(vixKOk(st.vixK), false);
  vixKRec(st, r("w5", true)); assert.equal(vixKOk(st.vixK), true);
  for (let i = 6; i < 20; i++) vixKRec(st, r("w" + i, true)); assert.equal(st.vixK.length, 8);
});
