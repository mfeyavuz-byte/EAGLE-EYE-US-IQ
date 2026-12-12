import { test } from "node:test";
import assert from "node:assert/strict";
import { stat, verdict, kanitRows, fmtKanit, kanitTag, KANIT } from "../bot/kanit.mjs";

test("kanıt karnesi: istatistik, karar eşiği, uç değerler", () => {
  assert.deepEqual(stat([]), { n: 0, m: null, se: null });
  const s = stat([0.01, 0.03]); assert.equal(s.n, 2); assert.ok(Math.abs(s.m - 0.02) < 1e-12);
  const few = { n: 29, m: -1, se: 0.01 }, many = n => ({ n, m: -0.02, se: 0.005 });
  assert.equal(verdict(few, 0.01), "⏳"); assert.equal(verdict(many(30), 0.0114), "⚠"); assert.equal(verdict(many(30), null), "·");
  assert.equal(verdict({ n: 40, m: 0.012, se: 0.01 }, 0.0114), "✓"); assert.equal(verdict({ n: 40, m: 0.05, se: 0.01 }, 0.0114), "▲");
  assert.equal(verdict({ n: 30, m: 0.0114 - 1.96 * 0.01 - 1e-9, se: 0.01 }, 0.0114), "⚠");   // sınırın hemen altı
});
test("kanıt karnesi: canlı kayıtlardan satırlar, SPY'a göre fazla getiri, ani hareket farkı, başlık düşürme", () => {
  const tb = Array.from({ length: 30 }, (_, i) => ({ src: "Dönüş", res: "STOP", ret: -0.03 + (i % 2) * 0.001, d: "2026-01-02", end: "2026-01-05" }))
    .concat([{ src: "Tutuş (1–2 ay)", res: "SÜRE", ret: 0.05, d: "2026-01-02", end: "2026-02-02" }, { src: "Dönüş", res: "YOK", ret: null }]);
  const spy = new Map([["2026-01-02", 100], ["2026-02-02", 102]]);
  const fast = [{ res: "HEDEF", r: 2, volX: 3 }, { res: "STOP", r: -1, volX: 1.1 }, { res: "geçersiz", r: 0, volX: 5 }];
  const R = kanitRows({ tradeBook: tb, optKarne: [{ src: "Dönüş", res: "HEDEF", rret: 0.4 }] }, fast, spy), by = Object.fromEntries(R.map(r => [r.k, r]));
  assert.equal(by.donus.n, 30); assert.equal(by.donus.v, "⚠");   // −%3 ↔ beklenti +%0.39
  assert.ok(Math.abs(by.tutus.m - 0.03) < 1e-9); assert.equal(by.tutus.v, "⏳");
  assert.deepEqual(by.ani.nn, [1, 1]); assert.equal(by.ani.m, 3); assert.equal(by.donusO.n, 1);
  const txt = fmtKanit(R); assert.match(txt, /^✅ KANIT KARNESİ/); assert.match(txt, /⚠ 🔄 Dönüş CALL · hisse \(≤ 10 gün\): canlı −%2\.95 \(30 sonuç\)/); assert.match(txt, /1 hacimli \/ 1 gölge/);
  const st = { kanit: { rows: R } }, t = "🔄 DÖNÜŞ ADAYLARI (≤ 10 gün) · ℹ geniş evrende kanıtsız (o gün S&P üyeleriyle rastgeleden farksız)\nAAPL";
  assert.equal(kanitTag(t, st, "donus"), "🔄 DÖNÜŞ ADAYLARI (≤ 10 gün) · ⚠ canlıda zayıflıyor (kanıt karnesi)\nAAPL");
  assert.equal(kanitTag(t, st, "tutus"), t); assert.equal(kanitTag(null, st, "donus"), null);
  assert.equal(KANIT.ROWS.length, 5);
});

import { rebOk, measTag } from "../bot/kanit.mjs";
test("kanıt karnesi haftalık yeniden ölçüm: dönüş geçmezse başlık ℹ, sonuç yoksa dokunma, beklenti güncellenir", () => {
  const t = "🔄 DÖNÜŞ ADAYLARI (≤ 10 gün) · ℹ geniş evrende kanıtsız (o gün S&P üyeleriyle rastgeleden farksız)";
  assert.equal(rebOk(null), null); assert.equal(rebOk({ C: { base: { p: 0.003, t3: true } } }), true);
  assert.equal(rebOk({ C: { base: { p: 0.2, t3: true } } }), false); assert.equal(rebOk({ C: { base: { p: 0.01, t3: false } } }), false);
  assert.equal(measTag(t, null), t); assert.equal(measTag(t, true), t);
  assert.equal(measTag(t, false), "🔄 DÖNÜŞ ADAYLARI (≤ 10 gün) · ℹ haftalık yeniden ölçümde geçmedi");
  const r = kanitRows({}, [], null, { donus: 0.02 }).find(x => x.k === "donus"); assert.equal(r.E, 0.02); assert.match(r.from, /haftalık/);
});

import { insertNote } from "../bot/istek.mjs";
test("kanıt karnesi defter notu: İstek geçmişi bölümüne, kalıp bölümüne değil", () => {
  const md = "# D\n## İstek geçmişi\n- a\n\n## Tekrarlayan şikâyet kalıpları\n- \"x\"\n";
  const o = insertNote(md, "yeni iş", "2026-12-12", true).split("\n");
  assert.equal(o[3], "- ✅ ~~2026-12-12 yeni iş~~"); assert.equal(o.indexOf("## Tekrarlayan şikâyet kalıpları"), 5);
  assert.match(insertNote("# D\n## İstek geçmişi\n- a", "b", "2026-12-12"), /- a\n- 2026-12-12 b$/);
  assert.match(insertNote("# D", "b", "2026-12-12"), /## İstek geçmişi\n- 2026-12-12 b$/);
});

import { paperOkSrc } from "../bot/portfolio.mjs";
test("kanıt karnesi paper: tüm karne kaynakları sanal hesaba alır (kullanıcı kararı #81)", () => {
  for (const s of ["Dönüş", "Tutuş", "Formasyon EW2", "Hisse AL", "Sahte kırılım"]) assert.equal(paperOkSrc(s), true);
});

test("kanıt karnesi sürümü: beklenti değişince aynı gün yeniden hesaplanır", () => { assert.equal(KANIT.V, 3); assert.equal(KANIT.ROWS.find(r => r.k === "donus").E, 0.0039); });
