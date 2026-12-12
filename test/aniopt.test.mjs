import { test } from "node:test";
import assert from "node:assert/strict";
import { aoRet, expsOf, candK, pickK, fill, AO } from "../research/aniopt.mjs";
test("ani hareket varyant ölçümü: maliyet, vade, strike seçimi, dolum", () => {
  assert.equal(aoRet(1, 1, false), 0);
  assert.ok(Math.abs(aoRet(0.4, 0.4) - ((0.4 - 0.03 - AO.FEE) / (0.4 + 0.03 + AO.FEE) - 1)) < 1e-12);   // ucuz kontrat: yarı fark 3 sent
  assert.ok(aoRet(10, 10) > aoRet(0.4, 0.4));                                                          // pahalıda oran küçük
  assert.deepEqual(expsOf("2026-12-09", true), { yakin: "2026-12-09", hafta: "2026-12-18", ay: "2027-01-08" });
  assert.equal(expsOf("2026-12-09", false).yakin, "2026-12-11"); assert.equal(expsOf("2026-12-11", false).yakin, "2026-12-11");
  assert.equal(candK(101.3)[0], 101); assert.ok(candK(101.3).every(K => Math.abs(K / 101.3 - 1) <= 0.05));
  const has = K => [100, 102.5, 105, 97.5].includes(K);
  assert.deepEqual(pickK(101.3, "C", has), { atm: 102.5, itm: 97.5 }); assert.deepEqual(pickK(101.3, "P", has), { atm: 102.5, itm: 105 });
  const T = 1e12, B = [{ t: T + 60e3, o: 2, c: 2.2 }, { t: T + 20 * 60e3, o: 2.4, c: 2.5 }, { t: T + 31 * 60e3, o: 3, c: 3 }];
  assert.deepEqual(fill(B, T, T + 30 * 60e3), { en: 2, ex: 2.5 }); assert.equal(fill(B, T - 15 * 60e3, T), null);
});

import { readFileSync } from "node:fs";
import { secWarn } from "../bot/run.mjs";
import { FAST } from "../bot/fast.mjs";
test("ani hareket yakın vade + kamu hizmetleri uyarısı (kullanıcı kararları 12-11/12)", () => {
  const F = readFileSync(new URL("../bot/fast.mjs", import.meta.url), "utf8"), I = readFileSync(new URL("../bot/idx15.mjs", import.meta.url), "utf8");
  assert.equal(FAST.MIN_DTE, 0); assert.match(F, /const allow0 = ETFS\.has\(sym\) && \(toCloseMin \?\? 960 - mins\) > 90/); assert.match(F, /minDte: FAST\.MIN_DTE/);
  assert.match(I, /const ex = minD \? exps\.find\(x => x\.d >= minD\)/);
  assert.match(secWarn({ signal: "AL" }, "Utilities"), /ℹ bilgi/); assert.match(secWarn({ signal: "AL" }, "Information Technology"), /✅ Bilgi Teknolojisi/);   // 2017 uygulama (#78) assert.equal(secWarn({ signal: "SAT" }, "Utilities"), null); assert.match(secWarn({ signal: "AL" }, "Energy"), /ℹ bilgi/); assert.equal(secWarn({ signal: "AL" }, null), null);
});

import { exitsOf } from "../research/aniprof.mjs";
test("ani hareket büyük kazanç profili: çıkış kuralları yol üzerinde", () => {
  const t0 = 1e12, cl = t0 + 300 * 60e3, P = (m, h, c) => ({ t: t0 + m * 60e3, h, c, o: c });
  const path = [P(0, 1, 1), P(10, 1.6, 1.55), P(20, 2.1, 2), P(31, 1.4, 1.4), P(50, 1.3, 1.2), P(100, 3, 3), P(294, 2.5, 2.5)];
  const e = exitsOf(path, 1, t0, cl), ap = x => Math.round(x * 100);
  assert.equal(ap(e.mfe60), 110); assert.ok(e.tp50 > 0.4 && e.tp50 < 0.5); assert.ok(e.tp100 > 0.8);
  assert.ok(e.h30 > 0.8 && e.h60 < 0.2 && e.eod > 1.3);
  assert.ok(e.trail60 > 0.3 && e.trail60 < 0.45);                                  // tepe 2.0 → 1.4 ≤ 1.5 → çıkış 1.4
  const dn = exitsOf([P(0, 1, 1), P(5, 1, 0.45), P(20, 2, 2)], 1, t0, cl); assert.ok(dn.trailEod < -0.5);   // −%50 stop
});

import { filtGate } from "../research/aniprof.mjs";
test("ani hareket hacim süzgeci kapı: eşik eğitimden, gerçek ayrımı yakalar, rastgelede geçmez", () => {
  const mk = (n, f, seed = 1) => { let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); return Array.from({ length: n }, (_, i) => { const vx = 1 + r() * 4; return { d: `2025-${String(1 + Math.floor(i / n * 12)).padStart(2, "0")}-10`, t: 1e12 + i * 864e5, volX: vx, h30: f(vx, r) }; }); };
  const S = mk(300, (vx, r) => (vx > 2.3 ? 0.3 : -0.2) + (r() - 0.5) * 0.4), C = mk(200, (vx, r) => (r() - 0.5) * 0.4, 9), cut = "2025-08-01";
  const g = filtGate(S, C, "volX", 1 / 3, cut, 200);
  assert.ok(g.th > 1.5 && g.th < 2.7); assert.ok(g.dA > 0.3 && g.A.pl < g.dA && g.A.p < 0.05 && g.A.t3 === true); assert.ok(g.dB > 0);
  const N = filtGate(mk(300, (vx, r) => (r() - 0.5) * 0.4, 3), C, "volX", 1 / 3, cut, 200);
  assert.ok(!(N.A.pl < N.dA && N.A.t3 === true && N.A.p < 0.01));
  assert.deepEqual(filtGate(S.slice(0, 20), C, "volX", 1 / 3, cut), {});
});

test("ani hareket hacim süzgeci canlı: düşük hacim gölge, yüksek hacim mesaj + ✅ hacimli", () => {
  const F = readFileSync(new URL("../bot/fast.mjs", import.meta.url), "utf8");
  assert.equal(FAST.VOL_Q, 2.26);
  assert.match(F, /hv = sig\.volX >= FAST\.VOL_Q, mute = opts\.mute \|\| !hv/);
  assert.match(F, /if \(mute \? \(console\.log/); assert.match(F, /if \(!mute\) pushOpenLocal/); assert.match(F, /PAPER_SRC\.gunici && !mute/);
  assert.match(F, /\.\.\.\(mute \? \{ muted: true \} : \{\}\)/);
});

test("ani hareket güçlü hacim katmanı ≥ 3.08 + hareket kaydı", () => {
  const F = readFileSync(new URL("../bot/fast.mjs", import.meta.url), "utf8");
  assert.equal(FAST.VOL_Q2, 3.08); assert.match(F, /sig\.volX >= FAST\.VOL_Q2 \? ` · ✅✅ güçlü hacim/); assert.match(F, /mv: \+Math\.abs\(sig\.move\)/);
});
