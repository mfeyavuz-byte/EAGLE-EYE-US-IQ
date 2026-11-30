import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("yeniden başlarken site verisi boşalmaz: yayındaki panelden yalnız EKSİK alanlar doldurulur", async () => {
  process.env.RUNNER_TEMP = mkdtempSync(join(tmpdir(), "seed-"));
  const { readMarket, writeMarket, seedMarket } = await import("../bot/pazar.mjs?seed");
  writeMarket({ vapid: "yeni", themes: [1] });
  seedMarket({ vapid: "eski", aim: { d: "2026-11-30" }, trades: { w: {} }, themes: [0] });
  const m = readMarket();
  assert.equal(m.vapid, "yeni"); assert.deepEqual(m.themes, [1]);          // yerelde olan korunur
  assert.equal(m.aim.d, "2026-11-30"); assert.ok(m.trades);                  // eksikler yayından
  seedMarket(null); assert.equal(readMarket().aim.d, "2026-11-30");
});
