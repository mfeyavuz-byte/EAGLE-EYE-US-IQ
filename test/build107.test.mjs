import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync, mkdtempSync, writeFileSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
import { kaynakOk, hisseFren, uzOf } from "../bot/portfolio.mjs"; import { hizliCikis, izlenecek, izleYaz, cikisIsle, gecti } from "../bot/optcikis.mjs"; import { watchIdeas } from "../bot/optwatch.mjs"; import { optBest } from "../bot/optbest.mjs";
import { ucTest, fmtUc } from "../bot/uctest.mjs"; import { yol, stopKalite, fmtStopK } from "../bot/stopk.mjs"; import { abdHafta, bistHafta, fmtHakem, bakim, BAKIM, paraNerede } from "../bot/hakem.mjs"; import { optRecon } from "../bot/optpaper.mjs";
const G = i => new Date(Date.parse("2026-11-02T14:30:00Z") + i * 864e5), g = i => G(i).toISOString().slice(0, 10);
test("son build #107: Hacim hep girer, diğer kaynak ≥10 sonuç ve artı ortalama ister", () => {
  const b = (src, n, r) => Array.from({ length: n }, () => ({ src, res: "SÜRE", rret: r }));
  assert.equal(kaynakOk([], "Hacim ⚡"), true); assert.equal(kaynakOk(b("Dönüş", 9, 1), "Dönüş"), false); assert.equal(kaynakOk(b("Dönüş · OTM", 10, 0.1), "Dönüş"), true); assert.equal(kaynakOk(b("Dönüş", 12, -0.1), "Dönüş"), false);
  assert.equal(uzOf(b("Dönüş", 3, 1))[0].paper, "yalnız kayıt");
});
test("son build #107: Hisse AL freni yalnız anlamlı kötü farkta", () => { assert.equal(hisseFren({ n: 25, fark: -0.04, t: -2.4 }), true); assert.equal(hisseFren({ n: 25, fark: -0.04, t: -1.5 }), false); assert.equal(hisseFren({ n: 12, fark: -0.04, t: -4 }), false); assert.equal(hisseFren(null), false); });
test("son build #107: hızlı çıkış iki okumada satar, bir kez, sonuç fikre işlenir", async () => {
  const d = mkdtempSync(join(tmpdir(), "oc-")), liste = join(d, "l.json"), sonuc = join(d, "s.json"), book = [{ occ: "AAA270115C00010000", sym: "AAA", dir: "C", stop: 9, target: 12, pq: 1, d: "2026-01-02" }, { occ: "BBB270115P00010000", sym: "BBB", dir: "P", stop: 11, target: 8, pq: 1, d: "2026-01-02" }, { occ: "CCC", sym: "CCC", dir: "C", stop: 1, res: "STOP", pq: 1 }];
  assert.equal(izlenecek(book).length, 2); izleYaz(book, liste); const satis = [], st = {}; let px = { AAA: { price: 8.9 }, BBB: { price: 10 } };
  const deps = { live: async () => px, taze: q => q?.price ?? null, close: async o => (satis.push(o), { id: "1" }) }, o = { liste, sonuc };
  await hizliCikis(st, deps, o); assert.equal(satis.length, 0); px = { AAA: { price: 9.5 } }; await hizliCikis(st, deps, o); px = { AAA: { price: 8.9 } }; await hizliCikis(st, deps, o); assert.equal(satis.length, 0);
  await hizliCikis(st, deps, o); assert.deepEqual(satis, ["AAA270115C00010000"]); await hizliCikis(st, deps, o); assert.equal(satis.length, 1);
  assert.equal(cikisIsle(book, sonuc), 1); assert.equal(book[0].pc, 1); assert.equal(book[0].hc.S, 8.9); assert.equal(cikisIsle(book, sonuc), 0);
  assert.equal(gecti({ dir: "P", stop: 11, target: 8 }, 7.9), "HEDEF"); assert.equal(gecti({ dir: "P", stop: 11 }, 11), "STOP"); assert.equal(gecti({ dir: "C", stop: 9 }, null), null);
});
test("son build #107: satılan fikir ikinci kez satılmaz; süre çıkışı son 45 dk'da aynı seansta", async () => {
  const ch = { calls: [{ sym: "X", strike: 10, bid: 1, ask: 1.1 }], puts: [], quote: { price: 10 } }, mk = o => ({ occ: "X", sym: "X", dir: "C", K: 10, prem: 1, exp: "2027-01-15", hz: "short", d: "2026-12-14", pq: 1, stop: 9, target: 15, ...o }); let sat = 0;
  const dep = o => ({ chain: async () => ch, live: async () => ({ X: 10 }), paperClose: async () => (sat++, { id: "1" }), seansNo: () => 5, ...o });
  const a = mk({ pc: 1, hc: { S: 8.8 } }); await watchIdeas([a], "2026-12-16", dep({ sonDk: 200 })); assert.equal(a.res, "STOP"); assert.equal(sat, 0);
  const b = mk(); await watchIdeas([b], "2026-12-21", dep({ sonDk: 120 })); assert.equal(b.res, undefined); await watchIdeas([b], "2026-12-21", dep({ sonDk: 30 })); assert.equal(b.res, "SÜRE"); assert.equal(sat, 1); assert.ok(b.rret != null);
  const c = mk(); await watchIdeas([c], "2026-12-18", dep({ sonDk: 30, seansNo: () => 4 })); assert.equal(c.res, undefined);
});
test("son build #107: yönü, zamanı boş ya da vadesi geçmiş gün içi kayıt gösterilmez", () => {
  const n = Date.parse("2026-12-21T16:00:00Z"), f = o => ({ id: "a", sym: "AAA", dir: "C", K: 97, exp: "2027-01-15", prem: 4, S: 97, ts: n - 6e5, ...o }), k = o => optBest({ fast: [f(o)] }, n, "2026-12-21").intra.length;
  assert.equal(k({}), 1); assert.equal(k({ dir: undefined }), 0); assert.equal(k({ ts: undefined }), 0); assert.equal(k({ exp: "2026-12-18" }), 0);
});
test("son build #107: uç testi büyük tek kazancı yakalar, dengeli kârı geçirir", () => {
  const b = f => Array.from({ length: 40 }, (_, i) => ({ src: "Hacim", res: "SÜRE", d: g(i >> 1), rret: f(i) }));
  const a = ucTest(b(i => (i === 5 ? 30 : -0.3))), c = ucTest(b(i => (i % 2 ? 0.8 : -0.3))); assert.equal(a.ok, false); assert.ok(a.avg > 0 && a.avg3 < 0); assert.equal(c.ok, true); assert.equal(c.pay.length, 3); assert.match(fmtUc(c), /bağlı değil/); assert.equal(ucTest(b(() => 1).slice(0, 5)).az, 1);
});
test("son build #107: stop kalitesi MAE/MFE, erken stop, geri dönüş", () => {
  const r = (i, h, l) => ({ ts: +G(i), high: h, low: l }), rows = [r(0, 120, 80), r(1, 106, 99), r(2, 101, 94), ...Array.from({ length: 10 }, (_, i) => r(3 + i, i === 6 ? 101 : 97, 93))], t = { d: g(0), end: g(2), entry: 100, stop: 95, k: "stop" }, y = yol(t, rows);
  assert.equal(y.mae, -0.06); assert.equal(y.mfe, 0.06); assert.equal(y.erken, true); assert.equal(y.kar1, true); assert.equal(y.geri, true); assert.equal(yol(t, rows.slice(0, 6)).geri, null);
  const k = stopKalite(Array(5).fill(y)); assert.equal(k.stop, 5); assert.equal(k.geri, 1); assert.match(fmtStopK(k), /girişe dönen %100/); assert.equal(stopKalite([y]).az, 1); assert.equal(stopKalite([]), null);
});
test("son build #107: hakem iki botu yazar, BIST okunamazsa sayı uydurmaz", () => {
  const a = abdHafta({ tradeBook: [{ res: "STOP", ret: -0.05, end: "2026-12-18", src: "Hisse AL" }], optKarne: [{ res: "SÜRE", rret: 0.5, end: "2026-12-17", src: "Hacim" }, { res: "SÜRE", rret: 9, end: "2026-11-17", src: "Eski" }] }, "2026-12-21"); assert.equal(a.iyi.k, "Hacim (opsiyon)"); assert.equal(a.kotu.k, "Hisse AL");
  const b = bistHafta({ equityLog: [{ d: "2026-12-14", eq: 100 }, { d: "2026-12-21", eq: 102 }], intEarned: 900, trades: [{ close: "2026-12-16", pnl: -815, setup: "dip" }, { close: "2026-12-18", pnl: 500, fut: "F_X", setup: "viop" }] }, { faiz: 700 }, "2026-12-21");
  assert.equal(+b.getiri.toFixed(4), 0.02); assert.equal(b.pl, -315); assert.equal(b.faiz, 200); assert.equal(b.iyi.k, "VİOP");
  assert.match(fmtHakem({ a, b, spy: 0.01 }), /Eagle Trader: hafta \+%2,?\.?0/); assert.match(fmtHakem({ a, b: null }), /okunamadı/); assert.equal(bistHafta(null), null);
});
test("son build #107: bakım yalnız eskimede konuşur, takvim siteyle aynı", () => {
  const env = { PANEL_KEY: "x", FINNHUB_KEY: "x" }; assert.deepEqual(bakim({ vkBf: { d: "2026-12-20" } }, "2026-12-21", { env }), []); assert.equal(bakim({ vkBf: { d: "2026-12-01" } }, "2026-12-21", { env: {} }).length, 2); assert.match(bakim({}, "2027-12-01", { env })[0], /tatil/);
  const h = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8").match(/NYSE_OFF = new Set\(\[([^\]]+)/)[1].match(/\d{4}-\d{2}-\d{2}/g); assert.equal(h.sort().at(-1), BAKIM.TAKVIM_SON);
});
test("son build #107: Param Nerede dağılım, Hacim payı ve yakın vade", () => {
  const q = paraNerede([{ symbol: "AAPL", asset_class: "us_equity", market_value: "500", unrealized_pl: "20" }, { symbol: "FCX261231C00053000", asset_class: "us_option", market_value: "100", unrealized_pl: "-50" }, { symbol: "FCX270219C00050000", asset_class: "us_option", market_value: "50", unrealized_pl: "5" }], 1000, 350, 20, 0.03, "2026-12-21");
  assert.deepEqual([q.hisse, q.ops, q.vade.length, q.kotu.v, q.hacim], [500, 150, 1, -50, [10, 30]]);
  const r = optRecon([{ sym: "A", ret: -0.5, buy: 1, sell: 0.5, pnl: -50, t: "2026-12-02" }, { sym: "B", ret: 0.2, buy: 1, sell: 1.2, pnl: 20, t: "2026-12-02" }], [{ pq: 1, occ: "A", d: "2026-12-01", prem: 1, rret: -0.4, end: "2026-12-02" }, { pq: 1, occ: "B", d: "2026-12-01", prem: 1, ret: 0.1 }]); assert.equal(r.prk, -0.5); assert.equal(r.kr, -0.4); assert.equal(r.pr, -0.15);
});
