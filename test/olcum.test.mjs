import test from "node:test";
import assert from "node:assert/strict";
import { hazirla, islem, portfoy, blokP, kiyas, kapi, dusus, OLC } from "../research/olcum.mjs";
const gun = k => new Date(Date.UTC(2020, 0, 1) + k * 864e5).toISOString().slice(0, 10);
const mum = (o, h, l, c) => ({ open: o, high: h, low: l, close: c, volume: 1e6 });
const x = rows => hazirla(rows, rows.map((_, k) => gun(k)));
test("olcum: giriş ertesi açılış; stop boşlukta kötü fiyattan; stop+hedef aynı gün → stop", () => {
  const a = islem(x([mum(10, 10, 10, 10), mum(10, 10.5, 9.8, 10), mum(8, 8.5, 7.9, 8)]), 0, { stop: 9, hedef: 12 });
  assert.equal(a.gp, 10); assert.equal(a.cp, 8); assert.ok(a.R < -2);
  assert.equal(islem(x([mum(10, 10, 10, 10), mum(10, 13, 8, 11)]), 0, { stop: 9, hedef: 12 }).cp, 9);
  assert.equal(islem(x([mum(10, 10, 10, 10), mum(8.5, 9, 8, 9)]), 0, { stop: 9, hedef: 12 }), null);
});
test("olcum: süre 21 gün · başabaş stop ertesi günden itibaren · son gün sinyali giriş vermez", () => {
  const r = Array.from({ length: 40 }, () => mum(10, 10.2, 9.9, 10)), t = islem(x(r), 0, { stop: 9, hedef: 12 });
  assert.equal(t.j - t.g + 1, OLC.GUN); assert.ok(t.r < 0, "maliyet düşülür");
  const b = [mum(10, 10, 10, 10), mum(10, 11.2, 9.5, 11), mum(11, 11, 9.4, 9.5)];
  assert.equal(islem(x(b), 0, { stop: 9, hedef: 13, be: 1 }).cp, 10); assert.equal(islem(x(r), 39, { stop: 9, hedef: 12 }), null);
});
test("olcum: gösterge geleceğe bakmaz (gelecek mumlar değişince aynı)", () => {
  const r = Array.from({ length: 320 }, (_, k) => { const p = 50 + k * 0.1 + Math.sin(k) * 2; return mum(p, p + 1, p - 1, p + 0.2); }), A = x(r), B = x(r.map((m, k) => (k > 290 ? mum(1, 2, 0.5, 1) : m)));
  for (const f of ["dv", "mom", "hi52", "sok", "er", "st2"]) assert.equal(A[f](290), B[f](290), f); assert.equal(A.atr[290], B.atr[290]);
});
test("olcum: portföy nakdi aşmaz, günlük ve sektör tavanı, risk ve pozisyon boyutu canlı gibi", () => {
  const D = {}, n = 60; for (let k = 0; k < 14; k++) D["S" + k] = x(Array.from({ length: n }, () => mum(100, 101, 99, 100)));
  const g = Array.from({ length: n }, (_, k) => gun(k)), ad = d => (d === gun(5) ? Object.keys(D).map((s, k) => ({ sym: s, i: 5, fiyat: 100, atr: 2, mom: k, sek: k < 5 ? "T" : "X" + k })) : []);
  const P = portfoy(g, ad, D); assert.ok(P.isl.length <= 10 && P.isl.reduce((s, z) => s + z.w, 0) <= 0.901); assert.ok(P.isl.every(z => z.w <= 0.1001));
  assert.ok(portfoy(g, ad, D, { pos: 0.05 }).isl.every(z => z.w <= 0.0501));
  const I = portfoy(g, ad, D, { isi: 0.01 }); assert.ok(I.isl.reduce((s, z) => s + z.w * 0.05, 0) <= 0.0101, "açık risk tavanı");
});
test("olcum: kıyas — aynı seri geçmez; değişen işlem sayılır; kapı ölçülemeyeni geçirmez", () => {
  const g = Array.from({ length: 600 }, (_, k) => gun(k)), ret = g.map((_, k) => Math.sin(k * 1.7) / 100), eq = []; ret.reduce((e, r) => (eq.push(e * (1 + r)), e * (1 + r)), 1);
  const T = { ret, eq, isl: [{ sym: "A", d: "2020-01-05", r: 0.1, w: 0.1 }] }, k = kiyas(g, T, T, "sinyal");
  assert.equal(k.p, 1); assert.equal(k.degisen, 0); assert.ok(Object.values(kapi("sinyal", k, T, T, false)).some(z => !z));
  const iyi = { ret: ret.map(r => r + 0.002), eq, isl: [{ sym: "B", d: "2020-01-05", r: 0.2, w: 0.1 }] }, q = kiyas(g, T, iyi, "sinyal"); assert.ok(q.p < 0.01); assert.equal(q.degisen, 2); assert.equal(q.iyi, q.yil);
  assert.equal(blokP(ret.slice(0, 50), ret.slice(0, 50)), null); assert.ok(Math.abs(dusus([1, 1.2, 0.9]) + 0.25) < 1e-9);
});
