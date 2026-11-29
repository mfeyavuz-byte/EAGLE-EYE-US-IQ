import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { encodeHist, decodeHist, bucketOf, HIST_BUCKETS } from "../bot/history.mjs";

test("grafik geçmişi: eski aylık, son 5 yıl haftalık, son 6 ay günlük; geri çözülür", () => {
  const now = Date.parse("2026-11-27T21:00:00Z"), rows = [];
  for (let t = Date.parse("2010-01-04T21:00:00Z"); t <= now; t += 864e5) { const w = new Date(t).getUTCDay(); if (w && w < 6) rows.push({ ts: t, close: 10 + (t - rows.length) / 1e12 + rows.length * 0.01 }); }
  const e = encodeHist(rows, now), d = decodeHist(e);
  assert.ok(e.c.length < rows.length / 3);                                     // sıkıştırılmış
  assert.equal(d.at(-1).t, Math.floor(rows.at(-1).ts / 864e5) * 864e5);       // son gün korunur
  const last6m = d.filter(p => p.t >= now - 180 * 864e5).length, wk = d.filter(p => p.t < now - 200 * 864e5 && p.t >= now - 4 * 365 * 864e5);
  assert.ok(last6m > 100);                                                      // günlük
  assert.ok(wk.every((p, i) => !i || p.t - wk[i - 1].t >= 5 * 864e5));         // haftalık aralık
  for (let i = 1; i < d.length; i++) assert.ok(d[i].t > d[i - 1].t);
});

test("parça seçimi site ile birebir aynı", () => {
  const html = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8");
  const src = html.match(/const bucketOf = sym => \{[^\n]*\};/)[0];
  const siteBucket = new Function(src + "; return bucketOf;")();
  for (const s of ["AAPL", "NVDA", "BRK.B", "SPY", "Z", "GOOGL"]) { assert.equal(siteBucket(s), bucketOf(s)); assert.ok(bucketOf(s) < HIST_BUCKETS); }
});
