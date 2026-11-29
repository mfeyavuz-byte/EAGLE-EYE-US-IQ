import { test } from "node:test";
import assert from "node:assert/strict";
import { aimCandidates, quantPick, validatePick, aimPerf, fmtAim, AIM } from "../bot/aimodel.mjs";
import { addTrade, settleTrade, tradeSummary, fmtTrades } from "../bot/tradebook.mjs";
import { optBest, fmtOptBest } from "../bot/optbest.mjs";

const row = (sym, o = {}) => ({ sym, sec: "Tech", price: 100, mom12: 0.3, a200: 0.1, fpe: 25, epsF: 6, epsCY: 5, ...o });

test("model 10: kârsız / momentumsuz / pahalı / küçülen elenir; büyüme bu yıl tahmininden; aşırı büyüme %60'ta kesilir", () => {
  const c = aimCandidates([row("A"), row("LOSS", { epsF: -1 }), row("DOWN", { mom12: -0.1 }), row("EXP", { fpe: 120 }), row("SHR", { epsF: 4 }),
    row("BIG", { epsF: 30, epsCY: 5 }), row("NOCY", { epsCY: null })]);
  assert.deepEqual(c.map(x => x.sym).sort(), ["A", "BIG"]);
  const big = c.find(x => x.sym === "BIG");
  assert.equal(big.gr, 5); assert.equal(big.grS, AIM.GR_CAP);
  assert.match(fmtAim({ by: "quant", picks: [{ sym: "BIG", px0: 100, fpe: 25, gr: 5 }] }), /büyüme \+%60\+/);
});

test("model 10: sektör başına en çok 3; yapay zekâ seçimi yalnız havuzdan ve tam 10", () => {
  const rows = Array.from({ length: 30 }, (_, i) => row("S" + i, { sec: "X" + (i % 6), mom12: 0.1 + i / 100 }));
  const c = aimCandidates(rows), q = quantPick(c);
  assert.equal(q.length, 10);
  const per = {}; for (const x of q) per[x.sec] = (per[x.sec] || 0) + 1;
  assert.ok(Object.values(per).every(n => n <= 3));
  const pool = c.slice(0, 25);
  assert.equal(validatePick(pool.slice(0, 9).map(x => ({ sym: x.sym })), pool), null);                       // 9 → geçersiz
  assert.equal(validatePick([...pool.slice(0, 9), { sym: "ZZZ" }].map(x => ({ sym: x.sym })), pool), null);   // havuz dışı
  assert.equal(validatePick(pool.slice(0, 12).map(x => ({ sym: x.sym })), pool).length, 10);
  const perf = aimPerf({ spy0: 100, picks: [{ sym: "A", px0: 10 }, { sym: "B", px0: 20 }] }, s => ({ A: 11, B: 18 })[s], 102);
  assert.equal(+perf.ret.toFixed(4), 0); assert.equal(+perf.spy.toFixed(4), 0.02);
});

const D = d => Date.parse(d + "T20:00:00Z");
const bars = [["2026-11-02", 100, 101, 99], ["2026-11-03", 101, 103, 100], ["2026-11-04", 103, 106, 102], ["2026-11-05", 104, 105, 97]]
  .map(([d, c, h, l]) => ({ ts: D(d), close: c, high: h, low: l }));

test("trade portföyü: aynı vadede tekrar yok; hedef / stop / süre; gün içi aynı gün kapanır", () => {
  const b = [];
  assert.ok(addTrade(b, { hz: "w", sym: "A", d: "2026-11-02", entry: 100, target: 105, stop: 96 }));
  assert.ok(!addTrade(b, { hz: "w", sym: "A", d: "2026-11-03", entry: 101 }));
  assert.ok(addTrade(b, { hz: "d3", sym: "A", d: "2026-11-02", entry: 100, stop: 98 }));
  assert.ok(!addTrade(b, { hz: "xx", sym: "B", d: "2026-11-02", entry: 1 }));
  settleTrade(b[0], bars, "2026-11-30"); assert.equal(b[0].res, "HEDEF"); assert.equal(b[0].end, "2026-11-04"); assert.equal(b[0].ret, 0.05);
  settleTrade(b[1], bars, "2026-11-30"); assert.equal(b[1].res, "STOP"); assert.equal(b[1].ret, -0.02);
  const i = { hz: "intra", sym: "A", d: "2026-11-03", entry: 101, res: null };
  settleTrade(i, bars, "2026-11-30"); assert.equal(i.res, "SÜRE"); assert.equal(i.end, "2026-11-03");
  const p = { hz: "d3", dir: "P", sym: "A", d: "2026-11-02", entry: 100, target: 98, res: null };
  settleTrade(p, bars, "2026-11-30"); assert.equal(p.res, "HEDEF"); assert.equal(p.ret, 0.02);              // düşüş yönü kazanç
  const fresh = { hz: "m", sym: "A", d: "2026-11-05", entry: 104, res: null };
  assert.equal(settleTrade(fresh, bars, "2026-11-05"), false);                                               // bugünün mumu sayılmaz
  const s = tradeSummary(b, () => 110, D("2026-11-10"));
  assert.equal(s.w.n, 1); assert.equal(s.d3.win, 0); assert.match(fmtTrades(s), /Haftalık: açık 0 · kapanan 1/);
});

test("opsiyon motoru: vadeye göre ayrılır, çıkışı gelen / eski fikir düşer, ölçülmüş olan önce", () => {
  const now = Date.parse("2026-11-30T17:00:00Z");
  const b = optBest({
    fast: [{ id: 1, ts: now - 3600e3, sym: "NVDA", dir: "C", K: 190, exp: "2026-12-05", src: "setup", setup: "ORB" },
      { id: 2, ts: now - 600e3, sym: "AMD", dir: "C", kind: "burst" },
      { id: 3, ts: now - 900e3, sym: "SPY", dir: "P", kind: "burst" },
      { id: 4, ts: now - 7 * 3600e3, sym: "OLD", dir: "C" }, { id: 5, ts: now - 60e3, sym: "EXT", dir: "C" }],
    exits: { 5: now }, morning: [{ d: "2026-11-30", sym: "QQQ", K: 600, exp: "2026-12-01" }],
    ideas: [{ hz: "swing", sym: "AAPL", d: "2026-11-28", score: 1.4 }, { hz: "swing", sym: "OLDS", d: "2026-11-20" }, { hz: "long", sym: "MSFT", d: "2026-11-25" }],
  }, now, "2026-11-30");
  assert.deepEqual(b.intra.map(x => x.sym), ["NVDA", "AMD"]);
  assert.deepEqual(b.idx.map(x => x.sym), ["QQQ", "SPY"]);
  assert.deepEqual(b.swing.map(x => x.sym), ["AAPL"]); assert.deepEqual(b.long.map(x => x.sym), ["MSFT"]);
  assert.match(fmtOptBest(b), /NVDA CALL · 05\.12 190C/);
  assert.ok(!/SAT|short/i.test(fmtOptBest(b)));                                                              // yalnız alım
});

test("trade portföyü: tetik fiyatı görülmeyen açılış öncesi planı işlem sayılmaz", () => {
  const t = { hz: "intra", sym: "A", dir: "C", d: "2026-11-03", entry: 104, target: 108, stop: 101, trig: true, res: null };
  settleTrade(t, bars, "2026-11-30"); assert.equal(t.res, "YOK");                                           // gün yükseği 103 < 104
  const u = { hz: "intra", sym: "A", dir: "C", d: "2026-11-04", entry: 104, target: 108, stop: 101, trig: true, res: null };
  settleTrade(u, bars, "2026-11-30"); assert.equal(u.res, "SÜRE");                                          // tetiklendi, gün sonu kapanış
  const s = tradeSummary([t, u], () => null, D("2026-11-10"));
  assert.equal(s.intra.n, 1);                                                                               // "YOK" istatistiğe girmez
  const today = { hz: "intra", sym: "A", dir: "C", d: "2026-11-05", entry: 200, trig: true, res: null };
  assert.equal(settleTrade(today, bars, "2026-11-05"), false);                                               // gün bitmeden karar yok
});

test("opsiyon motoru: kontratı bulunamayan sabah çağrısı da görünür (ATM)", () => {
  const b = optBest({ morning: [{ d: "2026-11-30", sym: "SPY", estOpen: 684.4, K: null }] }, Date.parse("2026-11-30T15:00:00Z"), "2026-11-30");
  assert.equal(b.idx[0].contract, "ATM 684C");
});
