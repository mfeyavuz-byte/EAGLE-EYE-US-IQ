import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as Z from "../options/zerosum.mjs";

test("♟ 1-2 pahalı oynaklık + spread kesintisi + kayma", () => {
  assert.equal(Z.vrp(0.42, 0.28), 1.5); assert.ok(Z.vrpHigh(Z.vrp(42, 28))); assert.ok(!Z.vrpHigh(Z.vrp(0.3, 0.28))); assert.equal(Z.vrp(0.3, 0), null);
  assert.deepEqual(Z.spreadOf(1.0, 1.1), { sp: 0.095, ok: false, lim: 1.05 }); assert.equal(Z.spreadOf(2.0, 2.1).ok, true); assert.equal(Z.spreadOf(2, 1), null);
  assert.equal(Z.slippage(1.1, 1.0), 0.1);
});

test("♟ 3 stop avı: bariz seviyeye yakın stop seviyenin 1 ATR ötesine, uzaksa dokunulmaz", () => {
  const a = Z.huntStop({ dir: "C", stop: 100.1, atr: 0.4, pdl: 100 });
  assert.equal(a.near, 100); assert.equal(a.stop, 99.6);
  const b = Z.huntStop({ dir: "P", stop: 249.9, atr: 0.5 });                 // yuvarlak 250
  assert.equal(b.near, 250); assert.equal(b.stop, 250.5);
  assert.deepEqual(Z.huntStop({ dir: "C", stop: 97.3, atr: 0.2, pdl: 99 }), { stop: 97.3, near: null });
  assert.equal(Z.roundLevel(512), 510); assert.equal(Z.roundLevel(33.4), 33);
});

test("♟ 4-7 gamma rejimi, bilanço medyanı, hacim türü, kalabalık + zincir istatistiği", () => {
  assert.equal(Z.gexRegime(-5), "neg"); assert.equal(Z.gexRegime(3), "pos"); assert.equal(Z.gexRegime(null), null);
  const e = Z.straddleEdge(0.05, [0.02, 0.03, 0.12]);                       // ortalama 0.057 "ucuz" derdi, medyan 0.03 → pahalı
  assert.equal(e.med, 0.03); assert.equal(e.ok, false); assert.equal(Z.straddleEdge(0.02, [0.03, 0.04]).ok, true); assert.equal(Z.straddleEdge(0.02, [0.03]), null);
  assert.equal(Z.flowKind({ dte: 45, K: 101, S: 100, vol: 2000 }), "bilinçli"); assert.equal(Z.flowKind({ dte: 2, K: 115, S: 100, vol: 9000 }), "kumar"); assert.equal(Z.flowKind({ dte: 14, K: 100, S: 100 }), null);
  assert.equal(Z.crowdSide({ pc: 0.4 }), "C"); assert.equal(Z.crowdSide({ pc: 2.2 }), "P"); assert.equal(Z.crowdSide({ skew: -0.03 }), "C"); assert.equal(Z.crowdSide({ pc: 0.9, skew: 0.04 }), null);
  const ch = { exp: (Date.UTC(2026, 11, 9) / 1e3), calls: [{ strike: 105, yIV: 0.18, oi: 100 }, { strike: 100, yIV: 0.2, oi: 9000 }], puts: [{ strike: 95, yIV: 0.26, oi: 300 }, { strike: 100, yIV: 0.21, oi: 500 }] };
  const cs = Z.chainStats(ch, 100, Date.UTC(2026, 11, 7));
  assert.equal(cs.skew, 0.08); assert.equal(cs.pinK, 100); assert.equal(cs.pinDte, 2);
});

test("♟ 8-12 Kelly, pin, aşınma, açılış penceresi, haber kovalamaca", () => {
  assert.equal(Z.kellyFrac({ n: 30, win: 0.55, aw: 0.6, al: -0.4 }), 0.044);  // #87 Bayes alt çeyrek p 0.506 → f 0.177 → ¼ = 0.044 (ham p ile 0.0625 → tavan %5 idi)
  assert.equal(Z.kellyFrac({ n: 30, win: 0.3, aw: 0.5, al: -0.5 }), 0); assert.equal(Z.kellyFrac({ n: 5, win: 0.9, aw: 1, al: -1 }), null);
  assert.ok(Z.pinRisk({ S: 600.5, pinK: 600, pinDte: 1 })); assert.ok(!Z.pinRisk({ S: 600.5, pinK: 600, pinDte: 5 })); assert.ok(!Z.pinRisk({ S: 620, pinK: 600, pinDte: 0 }));
  const res = [...Array(10)].map((_, i) => ({ ts: i, v: 0.3 })).concat([...Array(10)].map((_, i) => ({ ts: 10 + i, v: 0.05 })));
  assert.equal(Z.decayW(res), 0.5); assert.equal(Z.decayW(res.slice(0, 12)), 1);
  assert.ok(Z.earlyEntry(575)); assert.ok(!Z.earlyEntry(590)); assert.ok(!Z.earlyEntry(500));
  const now = Date.UTC(2026, 11, 7, 15), heads = [{ t: "NVDA beats", sy: ["NVDA"], ts: now - 5 * 60e3 }, { t: "AMD old", sy: ["AMD"], ts: now - 90 * 60e3 }];
  assert.equal(Z.newsChase("NVDA", heads, now).ago, 5); assert.equal(Z.newsChase("AMD", heads, now), null);
});

test("♟ etiket → karne bölmesi → canlı kural: önce ölç sonra aç, canlı kural silmez (bilgi), spread eler", () => {
  const ctx = { gex: { SPY: "pos" }, pc: 0.4, pin: { SPY: { S: 600.2, pinK: 600, pinDte: 1 } }, nyMin: 575, heads: [], decay: { X: 0.5 } };
  const t = Z.zsTags({ sym: "SPY", dir: "C", kind: "burst", hz: "idx", src: "X", ivhv: 1.6, sp: 0.1, ts: Date.now() }, ctx);
  for (const k of ["vrp", "spread", "gex", "kalaba", "pin", "asinma", "acilis"]) assert.ok(t.includes(k), k);
  const items = [...Array(50)].map((_, i) => ({ zs: (i * 7) % 11 < 5 ? ["vrp"] : [], v: (i * 7) % 11 < 5 ? -0.2 : 0.1, t: Date.parse("2026-01-01") + i * 4 * 864e5 }));
  const sp = Z.zsSplit(items); assert.equal(sp.vrp.y.n, items.filter(x => x.zs.length).length); assert.equal(sp.vrp.n.avg, 0.1);
  const live = Z.zsLive(sp); assert.ok(live.has("vrp") && live.has("spread") && !live.has("gex"));
  assert.ok(!Z.zsLive(Z.zsSplit(items.slice(0, 30))).has("vrp"));         // az örnek → ölçülüyor
  assert.ok(!Z.zsLive(Z.zsSplit(items.map(x => ({ ...x, t: Date.parse("2026-01-01") })))).has("vrp"));   // aynı güne yığılmış (piyasa geneli) → tarih bloğu plasebosu ölçemez → canlı yok
  const y = Z.zsApply({ sym: "A", score: 2 }, ["vrp", "gex"], live);
  assert.deepEqual(y.info, ["vrp"]); assert.equal(y.score, 1);               // silinmez, geri itilir
  assert.equal(Z.zsApply({ sym: "A" }, ["spread"], live), null);
  assert.match(Z.fmtZsKarne(sp, live), /✅ Pahalı oynaklık/);
});

test("♟ site kural sözlüğü bot ile aynı; hiçbir kural opsiyon SATIŞI önermez", () => {
  const html = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8");
  const zsl = Object.fromEntries([...html.match(/const ZSL = \{([^}]+)\}/)[1].matchAll(/(\w+): "([^"]+)"/g)].map(m => [m[1], m[2]]));
  assert.deepEqual(zsl, Z.ZS_RULES);
  const src = readFileSync(new URL("../options/zerosum.mjs", import.meta.url), "utf8").split("\n").filter(l => !l.trim().startsWith("//")).join("\n");
  assert.ok(!/\b(sell|write|naked|credit)\b|opsiyon sat|yaz(ar|ma)k/i.test(src), "yalnız ALIM");
});
