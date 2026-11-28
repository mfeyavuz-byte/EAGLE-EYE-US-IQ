import { test } from "node:test";
import assert from "node:assert/strict";

process.env.ALPACA_KEY_ID = "test"; process.env.ALPACA_SECRET_KEY = "test";
const now = Date.now(), today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(now));
const yest = new Date(Date.parse(today + "T12:00:00Z") - 864e5).toISOString().slice(0, 10);
globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({
  PRE: { latestTrade: { p: 110, t: new Date(now - 5 * 60e3).toISOString() }, dailyBar: { c: 100, t: yest + "T05:00:00Z" }, prevDailyBar: { c: 80, t: "2020-01-01T05:00:00Z" } },
  RTH: { latestTrade: { p: 105, t: new Date(now - 60e3).toISOString() }, dailyBar: { c: 105, t: today + "T05:00:00Z" }, prevDailyBar: { c: 100, t: yest + "T05:00:00Z" } },
}) , text: async () => "" });
const { liveQuotes } = await import("../data/alpaca.mjs");
const { pmMovers } = await import("../bot/daily.mjs");

test("açılış öncesi: dünkü kapanış = son günlük mum (önceki günün öncesi DEĞİL); seans içinde prevDailyBar", async () => {
  const q = await liveQuotes(["PRE", "RTH"]);
  assert.equal(q.PRE.prev, 100);                                           // eskiden 80 alınıyordu → boşluk %37.5 sanılırdı
  assert.equal(q.RTH.prev, 100);
  const m = pmMovers(q, now, 8);
  assert.deepEqual(m.map(x => x.sym), ["PRE", "RTH"]);
  assert.ok(Math.abs(m[0].gap - 0.10) < 1e-9);
});
