import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { eslesik, wilderKars } from "../research/atrwilder.mjs";
import { wilder } from "../tools/atr-olc.mjs";

test("atr-wilder #105: Wilder ATR ilk değer basit ortalama, sonra RMA", () => {
  const r = Array.from({ length: 20 }, (_, i) => ({ high: 11 + (i % 3), low: 9, close: 10 }));
  const w = wilder(r, 14); assert.equal(w[13], null); assert.ok(w[14] > 0);
  const tr = i => Math.max(r[i].high - r[i].low, Math.abs(r[i].high - r[i - 1].close), Math.abs(r[i].low - r[i - 1].close));
  const s = Array.from({ length: 14 }, (_, k) => tr(k + 1)).reduce((a, b) => a + b, 0) / 14; assert.equal(w[14], s);
  assert.equal(w[15], (s * 13 + tr(15)) / 14);
});
test("atr-wilder #105: eşli karar kuralı (✓ / ≈ / ✗) ve yetersiz örnek", () => {
  const mk = f => Array.from({ length: 120 }, (_, i) => { const d = new Date(Date.UTC(2020, 0, 1) + i * 7 * 864e5).toISOString().slice(0, 10); return { d, m: 0.01, w: 0.01 + f(i) }; });
  assert.equal(eslesik(mk(() => 0.01)).karar, "✓");
  assert.equal(eslesik(mk(() => -0.01)).karar, "✗");
  assert.equal(eslesik(mk(i => (i % 2 ? 0.02 : -0.02))).karar, "≈");
  assert.equal(eslesik(mk(() => 0.01).slice(0, 10)), null);
  const R = { A: Array.from({ length: 60 }, (_, i) => ({ ts: Date.UTC(2020, 0, 1) + i * 864e5, high: 11, low: 9, close: 10 })) };
  assert.match(wilderKars([{ sym: "A", d: "2020-02-15", entry: 10, stop: 7.5, ret: 0.01 }], R, "2020-03-01", t => { t.res = "SÜRE"; t.ret = 0; return true; }, (r, d) => r.findIndex(b => new Date(b.ts).toISOString().slice(0, 10) === d)), /yetersiz eş/);
});
test("atr-wilder #105: wilder modunda vkbf gist'e yazmadan çıkar, iş akışı elle seçenek", () => {
  const v = readFileSync(new URL("../research/vkbf.mjs", import.meta.url), "utf8"), i = v.indexOf('ATR_TANIM === "wilder"');
  assert.ok(i > 0 && /process\.exit\(0\)/.test(v.slice(i, i + 200)) && i < v.indexOf("saveFiles("));
  const y = readFileSync(new URL("../.github/workflows/hold-research.yml", import.meta.url), "utf8");
  assert.match(y, /options: \[motor, wilder\]/); assert.match(y, /ATR_TANIM: \$\{\{ inputs\.atr \|\| 'motor' \}\}/); assert.match(y, /cron: "30 8 \* \* 0"/);
});
