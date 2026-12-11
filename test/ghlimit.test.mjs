import test from "node:test";
import assert from "node:assert/strict";
import { unlinkSync } from "node:fs";
import { GHL, ghFail, ghBlocked, blockMs, isLimit } from "../bot/ghlimit.mjs";

const R = (status, h = {}, body = "") => ({ ok: status < 300, status, headers: { get: k => h[k] ?? null }, text: async () => body });
test("GitHub yazma sınırı: 403 teşhisi, geri çekilme süresi, önemsiz yazmalar bekler", async () => {
  try { unlinkSync(GHL.FILE); } catch {}
  const now = 1e12;
  assert.equal(blockMs(R(403, { "retry-after": "120" }), now), 120e3);
  assert.equal(blockMs(R(403, { "x-ratelimit-remaining": "0", "x-ratelimit-reset": String((now + 30 * 60e3) / 1e3) }), now), 30 * 60e3);
  assert.equal(blockMs(R(403), now), GHL.DEF_MS); assert.equal(blockMs(R(403, { "retry-after": "99999" }), now), GHL.MAX_MS);
  assert.ok(isLimit(R(429))); assert.ok(isLimit(R(403), "You have exceeded a secondary rate limit")); assert.ok(!isLimit(R(403), "Resource not accessible by personal access token"));
  const err = console.error; console.error = () => {};
  try {
    assert.equal(await ghFail("x", R(403, {}, "Bad credentials")), false); assert.equal(ghBlocked(), false);   // yetki hatası sınır değil → bekleme yok
    assert.equal(await ghFail("x", R(403, {}, "You have exceeded a secondary rate limit")), true); assert.equal(ghBlocked(), true);
    assert.equal(ghBlocked(Date.now() + GHL.DEF_MS + 1e3), false);
  } finally { console.error = err; try { unlinkSync(GHL.FILE); } catch {} }
});
