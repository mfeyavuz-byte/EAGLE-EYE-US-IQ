import test from "node:test";
import assert from "node:assert/strict";
import { PMB, daysOf, pmBreak, gapRow } from "../research/pmbreak.mjs";

const bar = (ts, o, h, l, c, v = 100) => ({ ts, open: o, high: h, low: l, close: c, volume: v });
test("açılış öncesi kırılım ölçümü: gün bölme, ilk kırılım, boşluk satırı", () => {
  const t0 = Date.parse("2026-12-10T09:00:00Z");   // 04:00 NY
  const pre = Array.from({ length: 6 }, (_, i) => bar(t0 + i * 300e3, 100, 101, 99, 100));
  const s0 = Date.parse("2026-12-10T14:30:00Z");   // 09:30 NY
  const ses = Array.from({ length: 10 }, (_, i) => bar(s0 + i * 300e3, 100.5, 101.5, 100, i === 2 ? 101.4 : 100.5));
  const D = daysOf([...pre, ...ses]);
  assert.equal(D.length, 1); assert.equal(D[0].pre.length, 6); assert.equal(D[0].ses.length, 10);
  const b = pmBreak(pre, ses);
  assert.deepEqual([b.i, b.dir, b.E], [3, "C", 100.5]); assert.ok(Math.abs(b.R - 0.5) < 1e-9);   // stop = aralık ortası 100
  assert.equal(pmBreak(pre.slice(0, PMB.MIN_PRE - 1), ses), null);
  const g = gapRow(97, [bar(s0, 100, 101, 99, 100, 400), bar(s0 + 300e3, 100, 101, 99, 100), bar(s0 + 600e3, 100, 103, 99, 102)], 100);
  assert.ok(Math.abs(g.gap - (100 / 97 - 1)) < 1e-9); assert.equal(g.rv, 4); assert.ok(Math.abs(g.v - (0.02 - PMB.GCOST)) < 1e-9);
  assert.equal(gapRow(0, ses, 1), null);
});

import { extFbTxt } from "../bot/extpx.mjs";
test("yedek kaynak uyarısı: cd satırı yedeğin kullanılıp kullanılmadığını söyler", () => {
  const a = () => "3 dk";
  assert.match(extFbTxt({ k: "oncesi", a: "" }, a), /yedek hiç gerekmedi/);
  assert.match(extFbTxt({ k: "oncesi", a: "iex:3000/0 delayed_sip:3000/2100", fb: { ts: 1, k: "oncesi", a: "iex:3000/0 delayed_sip:3000/2100", src: "delayed_sip" } }, a), /⚠ şu an yedek delayed_sip/);
  assert.match(extFbTxt({ k: "oncesi", a: "", fb: { ts: 1, k: "oncesi", a: "iex:9/0 delayed_sip:9/0", src: null } }, a), /son yedek yetmedi/);
});
