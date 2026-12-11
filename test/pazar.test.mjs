import { test } from "node:test";
import assert from "node:assert/strict";
import { themeTable, rotationPick, fmtThemes, movers, unusualLegs, topFlow, fmtFlow, parseClusterBuys, insiderFilter, fmtInsiders, settleInsider, insiderStat, fmtCalendar } from "../bot/pazar.mjs";

const D = 864e5, ser = (n, f) => Array.from({ length: n }, (_, k) => ({ ts: Date.parse("2026-01-02T20:00:00Z") + k * D, close: f(k) }));

test("temalar: getiriler doğru, 1 aya göre sıralı, rotasyon 3 aya göre; mesaj sade", () => {
  const t = themeTable({ SMH: ser(300, k => 100 + k), URA: ser(300, k => 200 - k * 0.2), XBI: ser(10, () => 1) });
  assert.deepEqual(t.map(x => x.etf), ["SMH", "URA"]);                     // verisi az olan (XBI) atlanır
  assert.ok(Math.abs(t[0].d1 - (399 / 398 - 1)) < 1e-12);
  assert.equal(rotationPick(t, 1)[0].etf, "SMH");
  assert.match(fmtThemes(t, null), /^🔥 Temalar \(1 ay\): Yarı iletken \+%/);
  assert.match(fmtThemes(t, { use: true, ex: 0.01 }), /⭐ Rotasyon/);
});

test("hareketliler: likit ve ≥ $5; en çok yükselen/düşen, olağandışı hacim", () => {
  const rows = { A: [{ close: 100 }, { close: 110 }], B: [{ close: 50 }, { close: 45 }], C: [{ close: 3 }, { close: 4 }] };
  const m = movers([{ sym: "A", price: 110, dollarVol: 5e7, volPace: 3 }, { sym: "B", price: 45, dollarVol: 5e7, volPace: 1 }, { sym: "C", price: 4, dollarVol: 5e7 }], s => rows[s]);
  assert.deepEqual([m.up[0].sym, m.dn[0].sym, m.vol.map(x => x.sym).join()], ["A", "B", "A"]);
  assert.deepEqual([m.up.length, m.dn.length], [1, 1]);                  // yükselen düşenlerde, düşen yükselenlerde görünmez
});

test("olağandışı opsiyon: hacim ≥ 3× açık poz., ≥ 1000, prim ≥ $300K", () => {
  const u = unusualLegs("NVDA", 180, [{ strike: 190, bid: 2, ask: 2.2, oi: 500, vol: 5000 }, { strike: 200, bid: 1, ask: 1.1, oi: 4000, vol: 5000 }, { strike: 210, bid: 0.1, ask: 0.12, oi: 0, vol: 3000 }], "C", "2026-12-04");
  assert.deepEqual(u.map(x => x.K), [190]);
  assert.match(fmtFlow(u), /🟢 NVDA 190C 04\.12 · 5,000 kontrat \(açık poz\. 500\) · prim \$1\.1M/);
  assert.equal(fmtFlow([]), null);
  const many = [1, 2, 3].map(k => ({ sym: "SPY", prem: 10 - k })).concat([{ sym: "MU", prem: 1 }]);
  assert.deepEqual(topFlow(many).map(x => x.sym), ["SPY", "SPY", "MU"]);
});

test("içeriden alımlar: tablo ayrıştırma (araç ipuçlu hücre), süzme, canlı karne", () => {
  const row = (sym, n, val) => `<tr style="background:#e6ffe6"><td>M</td><td><div><a href="/${sym}">2026-11-25 18:36:35</a></div></td><td><div>2026-11-23</div></td><td><b> <a href="/${sym}" onmouseover="Tip('<img src=\\'x\\'>', DELAY, 1)">${sym}</a></b></td><td><a>Co ${sym}</a></td><td>Ind</td><td>${n}</td><td>P - Purchase</td><td>$20.50</td><td>+1,000</td><td>5,000</td><td>+25%</td><td>+$${val}</td></tr>`;
  const r = parseClusterBuys(row("ABC", 3, "1,200,000") + row("XYZ", 1, "900,000"));
  assert.deepEqual(r.map(x => [x.sym, x.n, x.val]), [["ABC", 3, 1200000], ["XYZ", 1, 900000]]);
  assert.deepEqual(insiderFilter(r, "2026-11-26").map(x => x.sym), ["ABC"]);          // tek yönetici elenir
  assert.equal(insiderFilter(r, "2026-12-10").length, 0);                            // 4 günden eski
  assert.equal(insiderFilter(r, "2026-11-29").length, 1);                            // hafta sonu: 4 gün içinde
  assert.match(fmtInsiders(insiderFilter(r, "2026-11-26")), /^🧑‍💼 İÇERİDEN TOPLU ALIMLAR \(bilgi\)\nABC ~\$20\.50 · 3 yönetici · \$1\.2M alım/);
  const rows = ser(80, k => 100 + k), spy = ser(80, () => 100), rec = { sym: "ABC", d: "2026-01-02", px: 100, res: null };
  assert.ok(settleInsider(rec, rows, spy)); assert.equal(rec.res, 0.6);
  assert.deepEqual(insiderStat([rec]), { n: 1, ex60: 0.6, use: false });
});

test("takvim: makro + bilanço; boşsa null", () => {
  const t = fmtCalendar([{ ts: Date.parse("2026-12-10T19:00:00Z"), title: "FOMC faiz kararı" }], { "2026-12-09": [{ sym: "ORCL", time: "amc" }] }, Date.parse("2026-12-07T12:00:00Z"));
  assert.match(t, /🏛️ .* FOMC faiz kararı/); assert.match(t, /💼 .* bilanço: ORCL↓/);
  assert.equal(fmtCalendar([], {}), null);
});

test("içeriden kaynak hatası + içeriden yedek (3 deneme): boş/hatalı sayfa gün işareti koymaz, listeyi ezmez; site tam liste", async () => {
  const { parseClusterBuys } = await import("../bot/pazar.mjs"), { readFileSync } = await import("node:fs");
  assert.deepEqual(parseClusterBuys("<html>ERROR: Unable to select tables for main.</html>"), []);   // openinsider aralıklı hata sayfası
  const run = readFileSync(new URL("../bot/run.mjs", import.meta.url), "utf8");
  assert.ok(run.includes("for (let k = 0; k < 3 && !rows.length; k++)") && run.includes("now - (st.insTry || 0) > 3600e3") && run.includes("if (rows.length) { st.insDay = today; writeMarket({ ins: fresh, insTs: now }); }"));
  assert.ok(!/st\.insDay = today;\n\s+const book/.test(run));                                  // işaret çekişten ÖNCE konmaz
});

test("ani hareket fade (tersi) ölçümü: walkR stop/hedef/süre, kötümser aynı mum", async () => {
  const { walkR, flip } = await import("../research/burstfade.mjs"), B = (o, h, l, c) => ({ open: o, high: h, low: l, close: c });
  assert.equal(walkR([B(10, 10.5, 9.8, 10)], 0, "C", 10, 0.5, 1), 1);               // hedef 10.5
  assert.equal(walkR([B(10, 10.6, 9.4, 10)], 0, "C", 10, 0.5, 1), -1);              // aynı mumda ikisi → stop
  assert.equal(walkR([B(10, 10.1, 9.9, 9.75)], 0, "P", 10, 0.5, 2), 0.5);           // süre sonu (P: 10 → 9.75 = +0.5R)
  assert.equal(flip("C"), "P"); assert.equal(walkR([], 0, "C", 10, 0.5, 1), null);
});
