import { test } from "node:test";
import assert from "node:assert/strict";
import { embargo, psr, dsr, pbo, rng } from "../bot/gate.mjs";

test("ölçüm sağlığı (#86): embargo sınırdan sonraki H günü atar", () => {
  const rows = ["2020-12-30", "2021-01-02", "2021-01-12", "2021-01-20", "2021-02-10"].map(d => ({ d }));
  assert.deepEqual(embargo(rows, "2021-01-01", 10).map(r => r.d), ["2020-12-30", "2021-01-20", "2021-02-10"]);
  assert.equal(embargo(rows, "2021-01-01", 0).length, 5);
});
test("ölçüm sağlığı: PSR/DSR — çok deneme eşiği yükseltir, kısa örnek null", () => {
  const r = rng(5), xs = Array.from({ length: 300 }, () => 0.002 + (r() - 0.5) * 0.04);
  const p1 = psr(xs), d1 = dsr(xs, 1, 0.01), d100 = dsr(xs, 100, 0.01);
  assert.ok(p1 > 0.5 && p1 <= 1); assert.ok(Math.abs(d1 - p1) < 1e-9); assert.ok(d100 < d1, `${d100} < ${d1}`);
  assert.equal(psr([0.1, 0.2]), null); assert.equal(dsr(xs, 0, 0.01), null);
  const flat = Array(50).fill(0.01); assert.equal(psr(flat), null);
});
test("ölçüm sağlığı: PBO — gürültü ≈ 0.5, gerçek üstün strateji ≈ 0", () => {
  const mk = sd => { const r = rng(sd); return Array.from({ length: 160 }, () => Array.from({ length: 6 }, () => r() - 0.5)); }, noise = mk(9);
  const avg = Array.from({ length: 12 }, (_, k) => pbo(mk(100 + k))).reduce((s, x) => s + x, 0) / 12; assert.ok(avg > 0.3 && avg < 0.7, String(avg));
  const real = noise.map(row => row.map((v, j) => (j === 2 ? v + 0.5 : v))); assert.ok(pbo(real) < 0.05);
  assert.equal(pbo([[1, 2]]), null); assert.equal(pbo(noise.map(x => [x[0]])), null);
});
