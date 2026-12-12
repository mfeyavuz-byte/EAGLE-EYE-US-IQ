import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { staleLines } from "../bot/liveaudit.mjs";
import { histDue } from "../bot/history.mjs";

test("#94 veri bekçisi: taze → tek satır ✓ · eski → ⚠ · günlük denetime bağlı", () => {
  const now = Date.parse("2026-12-16T18:00:00Z"), ok = { histD: histDue(now), ixhD: "2026-12-15", bfD: "2026-12-12", scanTs: now - 5 * 60e3, open: true };
  assert.equal(staleLines(ok, now).filter(l => l.startsWith("⚠️")).length, 0);
  const bad = staleLines({ histD: "2026-12-01", ixhD: "2026-12-01", bfD: "2026-11-20", scanTs: now - 90 * 60e3, open: true }, now);
  assert.equal(bad.filter(l => l.startsWith("⚠️")).length, 4); assert.ok(bad.includes("🩺 Veri tazeliği"));
  assert.equal(staleLines({ ...ok, scanTs: now - 90 * 60e3, open: false }, now).filter(l => l.startsWith("⚠️")).length, 0);   // seans kapalı: tarama yaşı sorun değil
  assert.equal(staleLines({}, now).filter(l => l.startsWith("⚠️")).length, 3);   // veri yok = ⚠ (sessiz geçmez)
  assert.ok(readFileSync("bot/liveaudit.mjs", "utf8").includes("lines.push(...staleLines("));
});
