import { test } from "node:test";
import assert from "node:assert/strict";
import { mktGate, lodFar, volDry, volPop, shadowExits, vkBarTags, VK_RULES, VK_NEG, SX, VK } from "../bot/video.mjs";

const D0 = Date.UTC(2024, 0, 1), day = k => D0 + k * 864e5, iso = k => new Date(day(k)).toISOString().slice(0, 10);
const bars = (cl, o = {}) => cl.map((c, k) => ({ ts: day(k), open: c, high: c * (1 + (o.h ?? 0.005)), low: c * (1 - (o.l ?? 0.005)), close: c, volume: o.v ? o.v(k) : 1e6 }));

test("swing zirve: QQQ piyasa kapısı boğa / ayı / testere", () => {
  const up = bars(Array.from({ length: 120 }, (_, k) => 100 + k)), dn = bars(Array.from({ length: 120 }, (_, k) => 220 - k));
  assert.equal(mktGate(up, 119), "bull"); assert.equal(mktGate(dn, 119), "bear"); assert.equal(mktGate(up, 30), null);
  const ch = bars(Array.from({ length: 120 }, (_, k) => (k < 100 ? 100 + k * 0.01 : 101 + (k % 2 ? 3 : -3))));
  assert.equal(mktGate(ch, 119), "chop");
});
test("swing zirve: gün dibine uzaklık, hacim kuruması ve patlaması", () => {
  const r = bars(Array.from({ length: 80 }, () => 100), { h: 0.01, l: 0.001 });
  r[79] = { ...r[79], low: 98, close: 101, high: 101.2 };                  // ATR ≈ 2 · kapanış dipten 3 → ≥ 0,5 ATR
  assert.equal(lodFar(r, 79), true); assert.equal(lodFar(r, 70), false);
  const v = bars(Array.from({ length: 80 }, (_, k) => (k < 70 ? 100 + k * 0.2 : 113 - (k - 70) * 0.3)), { v: k => (k >= 74 && k < 79 ? 3e5 : 1e6) });
  assert.equal(volDry(v, 79), true); assert.equal(volDry(v, 60), false);
  const p = bars(Array.from({ length: 80 }, (_, k) => (k < 79 ? 100 : 104)), { v: k => (k === 79 ? 3e6 : 1e6) });
  assert.equal(volPop(p, 79), true);
  p[79].volume = 1.2e6; assert.equal(volPop(p, 79), false);              // dünün 1,5 katı değil
  const t = vkBarTags({ d: iso(79), dir: "C" }, p.map((b, k) => (k === 79 ? { ...b, volume: 3e6 } : b)), p, null, bars(Array.from({ length: 80 }, (_, k) => 100 + k)));
  assert.ok(t.includes("patlama") && t.includes("qqqbull"));
  for (const k of ["qqqbull", "qqqayi", "qqqchop", "lodx", "kuruma", "patlama"]) assert.ok(VK_RULES[k]);
  assert.ok(VK_NEG.has("qqqayi") && VK_NEG.has("lodx") && !VK_NEG.has("patlama"));
});
test("swing zirve: %25 + %25 başabaş + EMA8/EMA21 izi (gölge çıkış)", () => {
  assert.ok(SX.KEYS.includes("sw8") && SX.KEYS.includes("sw21")); assert.equal(VK.SW_T1, 0.05); assert.equal(VK.SW_T2, 0.11);
  // giriş 100 (gün 40), +%12'ye çıkıp kalır → %25×5 + %25×11 + %50×(kapanış/100−1)
  const cl = Array.from({ length: 80 }, (_, k) => (k <= 40 ? 100 : k <= 45 ? 100 + (k - 40) * 2.4 : 112));
  const r = bars(cl, { h: 0.001, l: 0.001 }), x = shadowExits({ d: iso(40), entry: 100, stop: 95, target: 110 }, r);
  assert.ok(Math.abs(x.sw21 - (0.25 * 0.05 + 0.25 * 0.11 + 0.5 * (112 / 100 - 1))) < 0.003, String(x.sw21));
  // +%5 sonrası boşlukla 99'a düşüş → kalan %75 başabaş stopunda açılıştan (99) dolar: 0.0125 − 0.0075 = +%0.5 (boşluk kayması gerçekçi)
  const c2 = Array.from({ length: 80 }, (_, k) => (k <= 40 ? 100 : k === 41 ? 105.5 : 99));
  const y = shadowExits({ d: iso(40), entry: 100, stop: 95, target: 110 }, bars(c2, { h: 0.001, l: 0.001 }));
  assert.ok(Math.abs(y.sw8 - 0.005) < 0.001, String(y.sw8));
});
test("geç giriş otomatik canlı (#84): kapıyı geçince onaysız canlı, /kural kapat düşürür", async () => {
  const { VK_AUTO, VK_NEG } = await import("../bot/video.mjs"), { gateLive, pending } = await import("../bot/kural.mjs");
  assert.ok(VK_AUTO.has("lodx") && VK_NEG.has("lodx"));
  const raw = new Set(["lodx", "kuruma"]), auto = off => new Set([...VK_AUTO].filter(k => !off.includes(k)));
  assert.deepEqual([...gateLive(raw, {}, auto([]))], ["lodx"]); assert.deepEqual(pending(raw, {}, auto([])), ["kuruma"]);
  assert.deepEqual([...gateLive(raw, { ruleOff: ["lodx"] }, auto(["lodx"]))], []);
});
