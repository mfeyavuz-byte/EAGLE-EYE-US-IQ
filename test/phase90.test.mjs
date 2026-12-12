import { test } from "node:test";
import assert from "node:assert/strict";
import * as Q from "../bot/quant.mjs";
import { fibExt, brRR, fmtBr, FIB_EXT } from "../bot/breakout.mjs";
import { rsiDiv, rsiDivNeg, maStack, shadowExits, SX, VK_RULES, VK_NEG, VKBF_V } from "../bot/video.mjs";
import { readFileSync } from "node:fs";

const bar = (d, o, h, l, c, v = 1e6) => ({ ts: Date.parse(d), d, open: o, high: h, low: l, close: c, volume: v });
const days = n => Array.from({ length: n }, (_, i) => new Date(Date.UTC(2024, 0, 1) + i * 864e5).toISOString().slice(0, 10));
test("#90 ölü kod: kellyLo yok, Kelly tek kaynak (kellyFrac)", () => {
  assert.equal(Q.kellyLo, undefined);
  assert.match(readFileSync("options/zerosum.mjs", "utf8"), /export function kellyFrac/);
});
test("#90 kırılım Fib uzatma 1.272/1.618 + R:R", () => {
  const rows = [10, 9, 8, 9, 10, 11, 12, 13, 12.5, 14].map((c, i) => ({ low: c - 0.5, high: c + 0.5, close: c }));
  const fx = fibExt(rows, { z: { i0: 0 }, b: 5 }, 9), L = 7.5, H = 14.5;
  assert.deepEqual(FIB_EXT, [1.272, 1.618]); assert.deepEqual(fx, [+(L + 1.272 * (H - L)).toFixed(2), +(L + 1.618 * (H - L)).toFixed(2)]);
  assert.equal(fibExt(rows.map(r => ({ ...r, high: 1 })), { z: { i0: 0 }, b: 5 }, 9), null);
  assert.equal(brRR(10, 9, 13), 3); assert.equal(brRR(10, 9, 9.5), null); assert.equal(brRR(10, 10, 13), null);
  const t = fmtBr({ e: "O", lo: 9, hi: 10, n: 3, tg: 13, st: 9, fx: [12.4, 13.5], rr: 3 }); assert.match(t, /hedef \(Fib 1\.272\) \$12\.4 · 1\.618 \$13\.5 · ölçülen hareket \$13/); assert.match(t, /R:R 3 ✓/);
  assert.match(fmtBr({ e: "O", lo: 9, hi: 10, n: 3, tg: 11, st: 9, rr: 1.2 }), /R:R 1\.2 \(< 3\)/); assert.doesNotMatch(fmtBr({ e: "X", lo: 9, hi: 10, n: 3 }), /Fib/);
  const site = readFileSync("panel/index.html", "utf8"); assert.ok(site.includes("hedef (Fib 1.272) $${x.br.fx[0]} · 1.618 $${x.br.fx[1]}") && site.includes('" (< 3)"'));
});
test("#90 EMA 9 tam dizilim + RSI negatif uyumsuzluk (aynası), etiketler site = bot", () => {
  const d = days(400);
  const up = d.map((x, i) => { const c = 50 + i * 0.2; return bar(x, c, c + 0.3, c - 0.3, c); });
  assert.equal(maStack(up, 399).full, true); assert.equal(maStack(up.map(b => ({ ...b, close: 200 - b.close })), 399).full, false);
  // tepe: önceki bölgede sert yükseliş (RSI yüksek), son 5 mumda yavaş, biraz daha yüksek tepe (RSI düşük)
  const r = []; let c = 100; for (let i = 0; i < 120; i++) { c += i < 70 ? 0 : i < 80 ? 2.5 : i < 112 ? -0.6 : 0.9; r.push(bar(d[i], c, c + 0.2, c - 0.2, c)); }
  const j = r.length - 1; r[j] = { ...r[j], high: Math.max(...r.slice(60, 115).map(b => b.high)) + 0.5, close: r[j].close };
  assert.equal(typeof rsiDivNeg(r, j), "boolean"); assert.equal(rsiDivNeg(r, 30), false);
  // ayna simetrisi: fiyatı ters çevirince pozitif uyumsuzluk ↔ negatif uyumsuzluk aynı sonucu verir
  const inv = r.map(b => ({ ...b, open: 400 - b.open, high: 400 - b.low, low: 400 - b.high, close: 400 - b.close }));
  for (let i = 70; i < r.length; i++) assert.equal(rsiDivNeg(r, i), rsiDiv(inv, i), `gün ${i}`);
  assert.ok(VK_RULES.rsineg && VK_RULES.ema9 && VK_NEG.has("rsineg") && !VK_NEG.has("ema9") && VKBF_V >= 14);
  const site = readFileSync("panel/index.html", "utf8"); for (const k of ["rsineg", "ema9"]) assert.ok(site.includes(`${k}: "${VK_RULES[k]}"`), k);
});
test("#90 swing gölge stop min(giriş dibi, önceki gün dibi)", () => {
  const d = days(80), rows = d.map((x, i) => { const c = 100 + Math.sin(i / 3); return bar(x, c, c + 1, c - 1, c); });
  const i0 = 40, t = { sym: "X", d: d[i0], entry: rows[i0].close, stop: rows[i0].close - 5, target: rows[i0].close + 10 };
  const s = shadowExits(t, rows); assert.ok(SX.KEYS.includes("ls") && "ls" in s);
  const lo2 = Math.min(rows[i0].low, rows[i0 - 1].low), hit = rows.slice(i0 + 1, i0 + SX.H + 1).find(b => b.low <= lo2);
  assert.equal(s.ls, +((Math.min(hit.open, lo2) / t.entry) - 1).toFixed(4));
  assert.ok(readFileSync("panel/index.html", "utf8").includes('["ls", "Giriş/önceki gün dibi stop"]'));
});
test("#90 etkin bahis: koşul sayısı ve bozuk veri koruması", () => {
  let s = 9; const g = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5);
  const mk = f => { let p = 100; return Array.from({ length: 90 }, () => (p *= 1 + f())); };
  const A = mk(() => 0.02 * g()), B = mk(() => 0.02 * g()), C = mk(() => 0.02 * g());
  const ok = Q.effBets({ A, B, C }); assert.ok(ok.cond >= 1 && ok.cond < Q.RISK.COND && ok.eff > 2);
  assert.ok(Q.effBets({ A, B: B.map((v, i) => (i === 50 ? 0 : v)), C })?.n === 3);       // sıfır fiyat: logRets atlar, çökme yok
  assert.equal(Q.effBets({ A, B: B.map(() => 100), C }), null);                           // sabit seri (varyans 0) → satır yok
  assert.equal(Q.effBets({ A, B, C }, {}).n, 3); assert.ok(Q.RISK.COND === 1e6);
});
import { cbShadow } from "../bot/metalabel.mjs";
test("#90 devre kesici gölgesi kaldıraçsız: aynı anda 300 açık işlem hesabı 300 kez katlamaz", () => {
  const T = Array.from({ length: 300 }, () => ({ d: "2024-01-02", end: "2024-01-30", ret: 0.5 }));
  const C = cbShadow(T); assert.ok(Math.abs(C.base.tot - 0.5) < 1e-6, JSON.stringify(C.base)); assert.ok(C.base.cagr > 0 && C.base.yrs > 0);
  const one = cbShadow([{ d: "2024-01-02", end: "2024-01-30", ret: 0.5 }]); assert.ok(Math.abs(one.base.tot - 0.05) < 1e-6);   // tek işlem: hesabın %10'u
});
