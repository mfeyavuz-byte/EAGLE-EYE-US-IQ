import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { series, sigAt, simTrade, rebStudy, fmtReb, VARS, RB } from "../bot/rebstudy.mjs";
import { reboundSignal } from "../bot/rebound.mjs";

const h = i => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };
const mkRows = n => { let p = 100; return Array.from({ length: n }, (_, i) => { p *= 1 + (h(i) - 0.48) * 0.05; const o = p * (1 + (h(i + 1) - 0.5) * 0.01);
  return { ts: Date.parse("2015-01-02") + i * 864e5, open: o, high: Math.max(o, p) * (1 + h(i + 2) * 0.01), low: Math.min(o, p) * (1 - h(i + 3) * 0.01), close: p }; }); };

test("🔄 dönüş ölçümü: sinyal canlı kuralla birebir · işlem stop/hedef/süre · seçenek ailesi + son test · site ikizi aynı metin", () => {
  const rows = mkRows(900), S = series(rows); let hit = 0;
  for (let i = 210; i < rows.length; i++) { const a = sigAt(S, i, "C"), b = !!reboundSignal(rows.slice(0, i + 1), { deep: 2 }); assert.equal(a, b, `sinyal farkı i=${i}`); hit += a; }
  assert.ok(hit > 0, "örnek veride sinyal yok");
  // işlem: stop önce (temkinli) · hedef · süre
  const R = [{ ts: 0, open: 100, high: 101, low: 99, close: 100 }, { ts: 1, open: 100, high: 103, low: 90, close: 95 }];
  const S2 = { c: [100, 95], atr: () => 2, sma: () => 102 };
  assert.deepEqual(simTrade(R, S2, 0, "C"), { r: -0.04, days: 1, j: 1, px: 96, why: "stop" });
  assert.equal(simTrade(R, { ...S2, atr: () => 10 }, 0, "C").why, "hedef");
  assert.equal(simTrade(R.slice(0, 1), S2, 0, "C"), null);                                         // veri bitti → açık, sayılmaz
  // çalışma: CALL kenarlı, PUT kenarsız sentetik
  const tr = [], rnd = [];
  for (let i = 0; i < 1600; i++) { const y = 2015 + Math.floor(i / 160), d = `${y}-${String(1 + (i % 12)).padStart(2, "0")}-${String(1 + (i % 27)).padStart(2, "0")}`;
    const r = 0.01 + (h(i) - 0.5) * 0.04;
    tr.push({ d, dir: "C", r, days: 4, opt: r * 8, rsi: h(i + 9) * 5, deep: 2 + h(i + 4) * 2, vix: 10 + h(i + 5) * 25, spy200: h(i + 6) > 0.3, h200: true, mom: h(i + 7) > 0.5,
      alt: { st3: r + 0.002 + (h(i + 8) - 0.5) * 0.002, st4: r, s5: r - 0.001, t3: r } });
    tr.push({ d, dir: "P", r: (h(i + 11) - 0.5) * 0.04, days: 4, opt: null, rsi: 97, deep: 2.5, vix: 15, spy200: true, h200: h(i) > 0.5, mom: false, alt: {} });
    rnd.push({ d, dir: "C", r: (h(i + 13) - 0.5) * 0.04 }, { d, dir: "P", r: (h(i + 14) - 0.5) * 0.04 }); }
  const out = { ...rebStudy(tr, rnd, "2026-12-10"), n100: 100 };
  assert.ok(out.C.base.avg > out.C.base.rnd.avg && out.C.base.p <= 0.05, JSON.stringify(out.C.base));
  assert.equal(out.C.vars.st3.ok, true, JSON.stringify(out.C.vars.st3));                         // gerçek iyileşme → aday
  assert.equal(out.C.vars.s5.ok, false); assert.equal(out.C.vars.h200, undefined); assert.ok(out.P.vars.h200);
  assert.deepEqual(Object.keys(out.C.vars).sort(), Object.keys(VARS).filter(k => k !== "h200").sort());
  assert.ok(out.C.vars.vix.tr.ny > 0 && out.C.vars.vix.te.ny > 0 && RB.TRAIN_END === "2022-12-31");
  const L = fmtReb(out);
  assert.match(L[0], /🔄 DÖNÜŞ ÖLÇÜMÜ \(hacimli ilk 100 · 2015/); assert.match(L.join("\n"), /✓ Stop 3 ATR: .* → aday/); assert.match(L.at(-1), /canlı kural yalnız onayınla değişir · stopsuz işlem ölçülmez/);
  const html = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8");
  const src = html.match(/const rebTxt = (R => \{[\s\S]*?return L; \});/)?.[1]; assert.ok(src, "site rebTxt yok");
  const rebTxt = eval(src); for (const x of [out, { ...out, P: null }, null]) assert.deepEqual(rebTxt(x), fmtReb(x));
  const run = readFileSync(new URL("../bot/run.mjs", import.meta.url), "utf8"), ck = readFileSync(new URL("../bot/checksetups.mjs", import.meta.url), "utf8"), wf = readFileSync(new URL("../.github/workflows/hold-research.yml", import.meta.url), "utf8");
  assert.ok(run.includes("reb: f[REB_FILE]?.d ? f[REB_FILE] : null") && ck.includes("!(f[REB_FILE]?.v >= REB_V)") && wf.includes("node research/rebound.mjs | tee reb.txt"));
  assert.ok(!readFileSync(new URL("../bot/rebound.mjs", import.meta.url), "utf8").includes("rebstudy"));   // canlı kural değişmedi
});
