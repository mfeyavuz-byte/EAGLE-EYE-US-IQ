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

import { ghCount, ghUsage, ghSoft } from "../bot/ghlimit.mjs";
import { TICK } from "../bot/panel.mjs";
test("yazma bütçesi sayacı: dakika kovaları, 60 dk pencere, %80'de seyrelme, tick 45 sn", () => {
  try { unlinkSync(GHL.CNT); } catch {}
  const t = 1e12;
  for (let i = 0; i < 3; i++) ghCount("PATCH", t); ghCount("GET", t); ghCount("POST", t - 30 * 60e3); ghCount("PATCH", t - 61 * 60e3);
  assert.deepEqual(ghUsage(t), { w: 4, r: 1 });                      // 61 dk önceki sayılmaz
  assert.equal(ghSoft(t), false);
  for (let i = 0; i < GHL.SOFT; i++) ghCount("PATCH", t);
  assert.equal(ghSoft(t), true); assert.equal(ghSoft(t + 61 * 60e3), false);
  assert.equal(TICK.MS, 45e3);
  try { unlinkSync(GHL.CNT); } catch {}
});

import { tgLeft, FAST } from "../bot/fast.mjs";
test("ani hareket Telegram günlük tavanı: bugünkü tg kayıtları sayılır, dün ve gölge sayılmaz", () => {
  const now = Date.parse("2026-12-11T16:00:00Z"), y = now - 864e5;
  const ideas = [...Array(4)].map(() => ({ src: "fast", tg: 1, ts: now - 60e3 })).concat({ src: "fast", tg: 1, ts: y }, { src: "fast", ts: now }, { src: "idx", tg: 1, ts: now });
  assert.equal(FAST.TG_DAY, 5); assert.equal(tgLeft(ideas, now), 1); assert.equal(tgLeft([...ideas, { src: "fast", tg: 1, ts: now }], now), 0); assert.equal(tgLeft(null, now), 5);
});
