import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as V from "../bot/video.mjs";
import { ixWeekly } from "../bot/terminal.mjs";

const D0 = Date.UTC(2025, 0, 1), day = i => D0 + i * 864e5;
const bars = (closes, vol = () => 1e6) => closes.map((c, i) => ({ ts: day(i), open: c, high: c * 1.01, low: c * 0.99, close: c, volume: vol(i) }));
const d = i => new Date(day(i)).toISOString().slice(0, 10);

test("🎬 uzama + gap down + RS sıralaması + swing profili", () => {
  const flat = bars([...Array(80)].map(() => 100));
  assert.ok(!V.extended(flat, 79));
  const up = bars([...Array(79)].map(() => 100).concat([130]));
  assert.ok(V.extended(up, 79));
  const g = bars([...Array(75)].map(() => 100)); g[68] = { ...g[68], open: 94, close: 94, low: 93 };
  assert.ok(V.gapDown(g, 69)); assert.ok(!V.gapDown(g, 72));
  assert.deepEqual(V.rsRank({ A: 0.1, B: 0.5, C: -0.2 }), { C: 1, A: 50, B: 99 });
  const tr = bars([...Array(260)].map((_, i) => 10 + i * 0.05), () => 8e5).map(b => ({ ...b, high: b.close * 1.02, low: b.close * 0.99 }));
  assert.ok(V.swingProfile(tr, 259, 1.2)); assert.ok(!V.swingProfile(tr, 259, 0.1)); assert.ok(!V.swingProfile(tr, 259, null));
  assert.ok(V.rsScore(tr, 259) > 0);
});

test("🎬 dağıtım günü + takip günü, HA + UT Bot, fincan-kulp, yeni siparişler", () => {
  const c = [...Array(40)].map(() => 100);
  for (let j = 20; j < 40; j += 3) c[j] = c[j - 1] * 0.99;
  const spy = bars(c, i => 1e6 + i * 1e4);
  const r = V.distRegime(spy, 39); assert.ok(r.dist >= 5); assert.equal(r.off, true);
  const up = bars([...Array(60)].map((_, i) => 100 + i));
  assert.ok(V.utBull(up, 59)); assert.ok(!V.utBull(bars([...Array(60)].map((_, i) => 200 - i)), 59));
  const cup = [...Array(60)].map(() => 100).concat([...Array(40)].map((_, i) => 100 - i * 0.6), [...Array(40)].map((_, i) => 76 + i * 0.6), [...Array(12)].map(() => 93), [99.5]);
  assert.ok(V.cupHandle(bars(cup), cup.length - 1));
  assert.ok(!V.cupHandle(bars([...Array(200)].map(() => 100)), 199));
  assert.equal(V.ordersDown([10, 10, 10, 9, 9, 9]), true); assert.equal(V.ordersDown([1, 2]), null);
  assert.deepEqual(V.parseFredCsv("observation_date,AMTMNO\n2026-01-01,5\n2026-02-01,6"), [5, 6]);
});

test("🎬 giriş etiketleri, mum etiketi ileriye bakmaz, kademeli kâr alma gölgesi", () => {
  const book = [{ sym: "X", res: "STOP", end: "2026-12-03", stop: 90 }];
  const t = V.vkEntryTags({ sym: "X", d: "2026-12-07", entry: 95 }, { book, earn: { X: "2026-12-08" }, rs: { X: [85, 1] }, ordersDown: true });
  assert.deepEqual(t.sort(), ["bilonce", "pmi", "rs80", "swing", "yenigiris"]);
  assert.deepEqual(V.vkEntryTags({ sym: "X", dir: "P", d: "2026-12-07", entry: 95 }, { book }), []);
  const r = bars([...Array(79)].map(() => 100).concat([130]));
  assert.ok(!V.vkBarTags({ sym: "X", d: d(78) }, r, r).includes("uzama"));    // giriş günü sonrası veri kullanılmaz
  assert.ok(V.vkBarTags({ sym: "X", d: d(79) }, r, r).includes("uzama"));
  const p = bars([100, 100, 104, 106, 106, 99]);
  const so = V.scaleOut({ sym: "X", d: d(1), end: d(5), entry: 100, stop: 98 }, p);
  assert.equal(so, +(0.25 * 0.02 + 0.25 * 0.04 + 0.5 * 0).toFixed(4));       // +1R, +2R, kalan başa baş stop
});

test("🎬 karne bölmesi → canlı kural: olumsuz kötüyse, olumlu iyiyse; not yalnız canlı kural", () => {
  const now = Date.parse("2026-12-06");
  const dd = i => new Date(now - (i * 3.5 + 1) * 864e5).toISOString().slice(0, 10);       // 175 güne yayılmış, dönüşümlü (aynı güne yığılmış örnek = kanıt yetersiz)
  const bk = [...Array(50)].map((_, i) => ((i * 7) % 11 < 5 ? { vt: ["uzama"], ret: -0.03, res: "STOP", d: dd(i) } : { vt: ["rs80"], ret: 0.04, res: "HEDEF", d: dd(i), ret3: 0.05 }));
  assert.ok(!V.vkLive(V.vkSplit(bk.map(t => ({ ...t, d: "2026-11-20" })), 180, now).split).size);   // hepsi aynı gün → plasebo ölçülemez → canlı yok
  const K = V.vkSplit(bk, 180, now), L = V.vkLive(K.split);
  assert.ok(L.has("uzama") && L.has("rs80") && !L.has("fincan"));
  assert.equal(K.so.n, bk.filter(t => t.ret3).length); assert.equal(K.so.alt, 0.05);
  assert.equal(V.vkNote(["uzama", "fincan"], L), "ℹ️ Uzama (50g ort. + 7 ATR)");
  assert.match(V.fmtVkKarne(K, L), /✅ RS ≥ 80/);
});

test("🎬 sayı denetçisi + uzun endeks geçmişi + site sözlüğü bot ile aynı, yalnız ALIM", () => {
  assert.deepEqual(V.numAudit({ market: { a: 1, b: { c: NaN } }, tape: [{ s: "A", p: 0 }, { s: "B", p: 5, c: 0.9 }, { s: "C", p: 5, c: 0.01 }] }), ["market.b.c", "bant A", "bant B değişim"]);
  assert.equal(ixWeekly([{ ts: Date.now() - 20 * 365 * 864e5, close: 1 }, { ts: Date.now(), close: 2 }]).length, 1);
  const html = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8");
  const vkl = Object.fromEntries([...html.match(/const VKL = \{([^}]+)\}/)[1].matchAll(/(\w+): "([^"]+)"/g)].map(m => [m[1], m[2]]));
  assert.deepEqual(vkl, V.VK_RULES);
  assert.match(html, /\["YTD", "ytd"\].*\["15Y", 5480\]/);
  const src = readFileSync(new URL("../bot/video.mjs", import.meta.url), "utf8").split("\n").filter(l => !l.trim().startsWith("//")).join("\n");
  assert.ok(!/\b(sell|short|naked|credit)\b|açığa sat|opsiyon sat/i.test(src), "yalnız ALIM");
});

test("🔔 canlıya alma: kanıtlanan kural bir kez sorulur, yalnız onayla canlı, /kural kapat düşürür, spread sabit", async () => {
  const K = await import("../bot/kural.mjs");
  const st = {};
  assert.deepEqual(K.freshLive(st, new Set(["spread", "vrp"]), new Set(["spread"])), ["vrp"]);
  assert.deepEqual(K.freshLive(st, new Set(["vrp"])), []);                     // ikinci kez sorulmaz
  assert.match(K.fmtRuleLive("uzama", { y: { n: 22, avg: -0.03 }, n: { n: 30, avg: 0.01 } }), /\/kural uzama kapat/);
  assert.equal(K.ruleCmd(st, "uzama kapat").changed, true);
  assert.deepEqual([...K.dropOff(new Set(["uzama", "rs80"]), K.ruleOff(st))], ["rs80"]);
  assert.match(K.ruleCmd(st, "", { vk: { live: ["rs80"] } }).msg, /⛔ uzama[\s\S]*✅ rs80/);
  assert.equal(K.ruleCmd(st, "uzama ac").changed, true); assert.equal(K.ruleOff(st).size, 0);
  assert.equal(K.ruleCmd(st, "spread kapat").changed, false);
  // onaylı: kanıt tek başına canlıya ALMAZ — onay (/kural KOD ac) gerekir; spread sabit
  const s2 = {}, raw = new Set(["spread", "vrp", "uzama"]);
  assert.deepEqual([...K.gateLive(raw, s2, new Set(["spread"]))], ["spread"]);
  assert.deepEqual(K.pending(raw, s2, new Set(["spread"])), ["vrp", "uzama"]);
  assert.match(K.fmtRuleLive("vrp", {}), /onayın bekleniyor[\s\S]*\/kural vrp ac/);
  K.ruleCmd(s2, "vrp ac"); K.ruleCmd(s2, "uzama kapat");
  assert.deepEqual([...K.gateLive(raw, s2, new Set(["spread"]))], ["spread", "vrp"]);
  assert.deepEqual(K.pending(raw, s2, new Set(["spread"])), []);
  assert.deepEqual([...K.gateLive(new Set(["spread"]), s2, new Set(["spread"]))], ["spread"]);   // kanıt düşerse onay tek başına canlı tutmaz
  assert.match(K.ruleCmd(s2, "", { vk: { pend: ["rs80"] } }).msg, /🔔 rs80/);
});

test("🔁 geriye dönük birleşim + vx + ATR iz süren stop + sektör RS + makro/ucuz IV etiketi", async () => {
  const Z = await import("../options/zerosum.mjs");
  const now = Date.parse("2026-12-06"), bk = [{ vt: ["rs80"], vx: ["bilonce"], ret: 0.02, res: "HEDEF", d: "2026-11-20" }, { vt: [], ret: -0.01, res: "STOP", d: "2026-11-21" }];
  const K = V.vkSplit(bk, 180, now);
  assert.equal(K.split.bilonce.n.n, 1); assert.equal(K.split.rs80.y.n, 1);
  assert.equal(V.vkSplit(bk, 180, now, "2026-11-20").split.rs80.n.n, 1);                 // geriye dönük dönemle çakışan canlı kayıt sayılmaz
  const M = V.vkMerge(K, { d: "2026-12-06", n: 3, from: "a", to: "b", split: { rs80: { y: { n: 3, avg: 0.04, win: 1 }, n: { n: 0 } } }, so: null, tr: { n: 2, base: 0.01, alt: 0.03 } });
  assert.deepEqual(M.split.rs80.y, { n: 4, avg: 0.035, win: 1 }); assert.equal(M.tr.alt, 0.03); assert.equal(M.bf.n, 3);
  const up = bars([...Array(30)].map(() => 100).concat([...Array(10)].map((_, i) => 101 + i * 2), [...Array(12)].map((_, i) => 118 - i * 2)));
  const tr = V.trailOut({ sym: "X", d: d(29), end: d(51), entry: 100, stop: 95 }, up);
  assert.ok(tr > 0 && tr < 0.2, "iz süren stop kârı korur: " + tr);
  assert.deepEqual([...V.secTop({ A: 1, B: 1, C: 1, D: 1, E: 1, F: -1, G: -1, H: -1, I: -1, J: -1 }, s => ("ABCDE".includes(s) ? "Tek" : "Çift"), 1)], ["Tek"]);
  const t0 = Date.parse("2026-12-09T13:30:00Z");
  assert.ok(Z.zsTags({ sym: "X", ts: t0 - 20 * 3600e3, ivr: 0.1 }, { macro: [t0] }).includes("makro"));
  assert.ok(Z.zsTags({ sym: "X", ts: t0 - 20 * 3600e3, ivr: 0.1 }, {}).includes("ucuziv"));
  const sp = { ucuziv: { y: { n: 25, avg: 0.2 }, n: { n: 25, avg: 0.05 }, pl: 0.05, t3: true, p: 0.0025 }, makro: { y: { n: 25, avg: -0.2 }, n: { n: 25, avg: 0.05 }, pl: 0.05, t3: true, p: 0.0025 } };
  const L = Z.zsLive(sp); assert.ok(L.has("ucuziv") && L.has("makro"));
  assert.equal(Z.zsLive({ ucuziv: { ...sp.ucuziv, t3: null } }).has("ucuziv"), false);   // 3 dönem ölçülemedi → kanıt yetersiz
  const x = Z.zsApply({ score: 0 }, ["ucuziv", "makro"], L); assert.deepEqual([x.info, x.good, x.score], [["makro"], ["ucuziv"], 0]);
});

test("🥇 vadeli son seans (5 dk, boşluk doldurma) + endeks sinyali karnesi pasif tutuşa karşı", async () => {
  const { lastSession } = await import("../bot/terminal.mjs"), { ixAgg } = await import("../bot/ixsig.mjs");
  const t = Date.UTC(2026, 11, 3, 22), b = [{ ts: t - 3600e3, close: 1 }, { ts: t, close: 2 }, { ts: t + 300e3, close: 3 }, { ts: t + 900e3, close: 4 }];
  assert.deepEqual(lastSession(b).map(x => x.close), [2, 3, 3, 4]);                      // seans arası atlanır, eksik 5 dk önceki kapanışla dolar
  const T = [...Array(12)].map((_, i) => ({ d: i < 6 ? "2015-01-01" : "2021-01-01", ret: 0.02 })).concat([...Array(12)].map((_, i) => ({ d: i < 6 ? "2015-01-02" : "2021-01-02", ret: 0.01 })));
  const B = [...Array(60)].map((_, i) => ({ d: i < 30 ? "2015-01-01" : "2021-01-01", f: 0.01 }));
  assert.equal(ixAgg(T, B).pass, true); assert.equal(ixAgg(T, B.map(x => (x.d < "2020" ? { ...x, f: 0.05 } : x))).pass, false);
  assert.equal(ixAgg(T, B.slice(0, 2)).pass, false);                                     // plasebo ölçülemez → kanıt yetersiz
});

test("🦾 /endeks metni: trend yukarıda AL → trend filtreli karne, SAT bilgi; kısa sürüm haftalık özete", async () => {
  const { fmtIxSig, ixSide } = await import("../bot/ixsig.mjs");
  const b = { AL: { n: 10, avg: 0.01, te: { base: 0.02 } }, ALt: { n: 5, avg: 0.03, te: { base: 0.02 }, pass: true } };
  assert.equal(ixSide({ sig: "AL", htf: "YUKARI" }, b), b.ALt); assert.equal(ixSide({ sig: "AL", htf: "YAN" }, b), b.AL);
  const M = { ixsig: { s: { NDX: { sig: "AL", conf: 80, htf: "YUKARI", st: 1, tg: 2 } }, bt: { s: { NDX: b } } } };
  assert.match(fmtIxSig(M), /NASDAQ 100: AL.*CALL alımı yönü.*5 işlem.*✅/);
  assert.doesNotMatch(fmtIxSig(M, true), /CALL alımı/);
});

test("🎲 plasebo + 3 dönem kapısı: şans farkı canlı olmaz, gerçek ve tutarlı fark olur", async () => {
  const { gate, gateOk, sampleP95 } = await import("../bot/gate.mjs");
  const real = Array.from({ length: 120 }, (_, i) => ({ tag: i % 3 === 0, v: (i % 3 === 0 ? 0.05 : 0) + ((i * 7) % 11 - 5) / 1000 }));
  const g = gate(real, 1); assert.ok(g.pl > 0 && g.t3 === true && gateOk(g, 0.05));
  assert.equal(gateOk(g, g.pl / 2), false);                                   // plasebonun altında → kapı kapalı
  const flip = real.map((x, i) => ({ ...x, v: i < 80 ? x.v : x.tag ? -0.05 : x.v }));
  assert.equal(gate(flip, 1).t3, false);                                         // son dönemde ters yön → canlı olmaz
  assert.deepEqual(gate(real.slice(0, 8), 1), { pl: null, t3: null });
  assert.equal(sampleP95([1, 2], 5), null); assert.ok(sampleP95(Array.from({ length: 200 }, (_, i) => i / 1000), 10) > 0.099);
  const s = { y: { n: 30, avg: 0.02 }, n: { n: 30, avg: 0.0 }, pl: 0.05, t3: true, p: 0.002 };
  assert.equal(V.vkLive({ rs80: s }).has("rs80"), false); assert.equal(V.vkLive({ rs80: { ...s, pl: 0.01 } }).has("rs80"), true);
  assert.equal(V.vkLive({ rs80: { ...s, pl: 0.01, t3: false } }).has("rs80"), false);
  const m = V.vkMerge({ split: { rs80: { y: { n: 1, avg: 0 }, n: { n: 1, avg: 0 }, pl: 0.9, t3: null } } }, { split: { rs80: { y: { n: 30, avg: 0.02 }, n: { n: 30, avg: 0 }, pl: 0.01, t3: true } }, ew: { live: false } });
  assert.equal(m.split.rs80.pl, 0.01); assert.equal(m.split.rs80.t3, true); assert.equal(m.bf.ew.live, false);
});

test("🗜️ TTM sıkışma çözülümü + ORB etiketi + erken uyarı genişliği", async () => {
  const { zsTags, ZS_POS } = await import("../options/zerosum.mjs");
  const c = [...Array.from({ length: 60 }, (_, i) => 100 + Math.sin(i) * 3), ...Array.from({ length: 30 }, (_, i) => 100 + (i % 2 ? 0.1 : -0.1)), 110];
  const r = c.map((x, i) => ({ ts: day(i), open: x, high: x + 1, low: x - 1, close: x, volume: 1e6 }));
  assert.equal(V.squeezeFire(r, r.length - 1), true); assert.equal(V.squeezeFire(r, r.length - 2), false);
  assert.ok(zsTags({ orb: true }).includes("orb") && ZS_POS.has("orb") && !zsTags({}).includes("orb"));
  const up = Array.from({ length: 300 }, (_, i) => ({ ts: day(i), open: 100 + i, high: 101 + i, low: 99 + i, close: 100 + i }));
  const dn = up.map((b, i) => ({ ...b, close: 400 - i, high: 401 - i }));
  const b = V.breadthAt([[up, 299], [dn, 299], [dn, 299]], up, 299);
  assert.equal(b.near, true); assert.equal(b.p, 0.333); assert.equal(b.ew, true);
  assert.equal(V.breadthAt([[up, 299]], up, 299).ew, false);
});

test("🎲 dairesel plasebo: kümelenmiş (örtüşen) günlerde şans eşiği yükselir", async () => {
  const { gate } = await import("../bot/gate.mjs");
  const rows = Array.from({ length: 300 }, (_, i) => ({ tag: Math.sin(i / 13) > 0.6, v: 0.03 * Math.sin(i / 9) + ((i * 7) % 11 - 5) / 2000 }));
  const a = gate(rows, 1), b = gate(rows, 1, 400, 7, 25);
  assert.ok(b.pl > a.pl);
  assert.deepEqual(gate(rows.slice(0, 60), 1, 400, 7, 25), { pl: null, t3: null });
});

test("🧭 4 kaynak: 2 kapanış · Yavaş Stokastik · yatay SMA200 · korku dönüşü · gölge çıkışlar · kalibrasyon · elenen", async () => {
  const mk = cs => cs.map((c, i) => ({ ts: day(i), open: c, high: c + 0.5, low: c - 0.5, close: c, volume: 1e6 }));
  const br = mk([...Array(40).fill(100), 99, 102, 103]);
  assert.equal(V.twoClose(br, br.length - 1), true); assert.equal(V.twoClose(br, br.length - 2), false);
  assert.equal(V.flat200(mk(Array(260).fill(50)), 259), true); assert.equal(V.flat200(mk(Array.from({ length: 260 }, (_, i) => 50 + i)), 259), false);
  const vx = mk([...Array(250).fill(15), 40, 38, 33]); assert.equal(V.fearTurn(vx, vx.length - 1), true); assert.equal(V.fearTurn(vx, vx.length - 3), false);
  const st = mk([...Array.from({ length: 60 }, () => 100), ...Array.from({ length: 12 }, (_, i) => 100 - i * 0.8), 91.2, 92.4, 99.5]);
  assert.equal(typeof V.stochTurn(st, st.length - 1), "boolean");
  const rows = mk(Array.from({ length: 80 }, (_, i) => (i < 40 ? 100 : 100 + (i - 40))));
  const sx = V.shadowExits({ d: new Date(day(40)).toISOString().slice(0, 10), entry: 100, stop: 95, target: 110 }, rows);
  assert.ok(sx && sx.r3 > 0.14 && sx.mh != null); assert.equal(V.shadowExits({ d: new Date(day(70)).toISOString().slice(0, 10), entry: 100, stop: 95 }, rows), null);
  const c = V.confCalib([{ conf: 65, ret: 0.02, res: "HEDEF" }, { conf: 85, ret: -0.01, res: "STOP" }]);
  assert.equal(c.find(x => x.lo === 60).n, 1); assert.equal(c.find(x => x.lo === 80).avg, -0.01);
  const e = V.elenSum([{ why: "spread", d: new Date().toISOString().slice(0, 10), res: "HEDEF", ret: 0.03 }, { why: "spread", res: null }]);
  assert.equal(e.by.spread.n, 1); assert.equal(e.open, 1);
});

test("🔻 PUT tarafı: ada dönüşü, düşen 200g direnci, açığa satış, korku dönüşü etiketleri (yalnız ALIM)", async () => {
  const { zsBars, zsTags, ZS_POS, ZS_RULES } = await import("../options/zerosum.mjs");
  const base = Array.from({ length: 230 }, (_, i) => 200 - i * 0.3);
  const r = base.map((c, i) => ({ ts: day(i), open: c, high: c + 0.3, low: c - 0.3, close: c }));
  r.push({ ts: day(230), open: 135, high: 135.5, low: 134.5, close: 135 }, { ts: day(231), open: 135, high: 135.6, low: 134.6, close: 135.2 }, { ts: day(232), open: 128, high: 129, low: 127, close: 128 });
  const b = zsBars(r); assert.equal(b.adaT, true);
  assert.ok(zsTags({ dir: "P", bars: b }).includes("ada") && !zsTags({ dir: "C", bars: b }).includes("ada"));
  assert.ok(zsTags({ dir: "P", si: 0.25 }).includes("sqzrisk") && zsTags({ dir: "C", si: 0.25 }).includes("yakit"));
  assert.ok(zsTags({ dir: "C" }, { fear: true }).includes("vixdon") && !zsTags({ dir: "P" }, { fear: true }).includes("vixdon"));
  assert.ok(!ZS_POS.has("sqzrisk") && ZS_POS.has("direnc200")); for (const k of ["ada", "direnc200", "sqzrisk", "yakit", "vixdon"]) assert.ok(ZS_RULES[k]);
  assert.equal(zsBars(r.slice(0, 100)), null);
});

test("🪜 paper: ölçekleme merdiveni, performans metrikleri, mekanik uyum", async () => {
  const { scaleTier, perfMetrics, mechOk } = await import("../bot/paper.mjs");
  assert.equal(scaleTier([0.1, 0.2]).mult, 1); assert.equal(scaleTier(Array(40).fill(0.02)).tier, 2); assert.equal(scaleTier(Array(40).fill(-0.01)).mult, 0.5);
  assert.equal(scaleTier([...Array(20).fill(0.05), ...Array(20).fill(-0.3)]).tier, 0);
  const m = perfMetrics(Array.from({ length: 60 }, (_, i) => 100000 * (1 + 0.001 * i + (i % 3 === 0 ? -0.002 : 0))), 0.04, 50000);
  assert.ok(m.n === 59 && m.ex != null && m.sharpe > 0 && m.mdd <= 0 && m.roc > 0); assert.equal(perfMetrics([1, 2]), null);
  assert.equal(mechOk(100, 100.8), true); assert.equal(mechOk(100, 102), false);
});

test("🔁 geriye dönük ölçüm yüklemesi: başarısız gün işareti yeniden denemeyi engellemez (saatte bir), yüklüyse günde bir", async () => {
  const { vkBfDue, VKBF_V } = await import("../bot/video.mjs");
  const now = Date.parse("2026-12-07T00:00:00Z");
  assert.equal(vkBfDue({ vkBfD: "2026-12-06" }, "2026-12-06", now), true);                          // eski kök: işaret var, dosya yüklenmemiş → dene
  assert.equal(vkBfDue({ vkBfD: "2026-12-06", vkBfTry: now - 600e3 }, "2026-12-06", now), false);   // saatte bir
  assert.equal(vkBfDue({ vkBfD: "2026-12-06", vkBf: { split: {}, v: VKBF_V } }, "2026-12-06", now), false);   // bugün yüklü
  assert.equal(vkBfDue({ vkBfD: "2026-12-06", vkBf: { split: {}, v: 1 } }, "2026-12-06", now), true);    // eski biçim (pl/t3 yok) → yenisini bekle
  assert.equal(vkBfDue({ vkBfD: "2026-12-05", vkBf: { split: {} } }, "2026-12-06", now), true);     // yeni gün → tazele
});

test("↩️ canlı kural geri alma: onaydan sonra son 20 etiketli ters dönerse düşer; az örnek / onay öncesi sayılmaz; uyarı kuralı ters yön", async () => {
  const { ruleDecay, ruleBack, fmtRuleBack, ruleCmd } = await import("../bot/kural.mjs");
  const mk = (k, v, n, d0 = 10) => Array.from({ length: n }, (_, i) => ({ tags: k ? [k] : [], v, d: `2026-12-${String(d0 + (i % 15)).padStart(2, "0")}` }));
  const it = [...mk("rs80", -0.02, 20), ...mk(null, 0.01, 25)];
  assert.equal(ruleDecay(it, "rs80", "2026-12-01", true).bad, true);                    // olumlu kural etiketli −%2 ↔ etiketsiz +%1
  assert.equal(ruleDecay(it.slice(1), "rs80", "2026-12-01", true), null);               // 19 etiketli → karar yok
  assert.equal(ruleDecay(it, "rs80", "2026-12-30", true), null);                        // onaydan önceki sonuçlar sayılmaz
  assert.equal(ruleDecay(it, "rs80", "2026-12-01", false).bad, false);                  // uyarı kuralı: etiketli kötü = beklenen
  const st = { ruleOn: ["rs80", "fincan"], ruleOnAt: { rs80: "2026-12-01" } };
  const out = ruleBack(st, [it], "2026-12-31");
  assert.deepEqual(out.map(r => r.k), ["rs80"]); assert.deepEqual(st.ruleOn, ["fincan"]); assert.ok(st.ruleOff.includes("rs80"));
  assert.equal(st.ruleOnAt.fincan, "2026-12-31");                                       // tarihsiz onay → ölçüm bugünden
  assert.match(fmtRuleBack(out[0]), /geri alındı .* son 20 etiketli ort −0\.02 ↔ etiketsiz \+0\.01/);
  const s2 = {}; ruleCmd(s2, "fincan ac"); assert.ok(s2.ruleOnAt.fincan);
});

test("🔁 eşli bootstrap + BIST etiketleri: aday hep iyiyse anlamlı, gürültüde şans payında · R:R ve Kaufman ER", async () => {
  const { pairBoot, pbTxt } = await import("../bot/gate.mjs");
  const { rrOf, effRatio, vkEntryTags } = await import("../bot/video.mjs");
  const d = i => new Date(Date.parse("2026-01-05") + i * 3 * 864e5).toISOString().slice(0, 10);
  const good = Array.from({ length: 40 }, (_, i) => ({ d: d(i), a: 0.02 + ((i * 7) % 5) / 1000, b: 0.01 }));
  const pg = pairBoot(good); assert.ok(pg.lo > 0); assert.equal(pg.p, 0);
  const noise = Array.from({ length: 40 }, (_, i) => ({ d: d(i), a: ((i * 7) % 11 < 5 ? 0.03 : -0.03), b: 0 }));
  const pn = pairBoot(noise); assert.ok(pn.lo < 0 && pn.hi > 0);
  assert.equal(pairBoot(good.slice(0, 5)), null);                                       // az örnek → karar yok
  assert.match(pbTxt(pg, v => v.toFixed(3)), /✅ anlamlı/); assert.match(pbTxt(pn, v => v.toFixed(3)), /şans payında/);
  assert.equal(rrOf({ entry: 100, stop: 95, target: 115 }), 3); assert.equal(rrOf({ entry: 100, stop: 101, target: 115 }), null);
  assert.ok(vkEntryTags({ d: "2026-12-01", sym: "A", entry: 100, stop: 95, target: 116 }).includes("rr3"));
  assert.ok(!vkEntryTags({ d: "2026-12-01", sym: "A", entry: 100, stop: 95, target: 110 }).includes("rr3"));
  const up = Array.from({ length: 30 }, (_, i) => ({ close: 100 + i })), zz = Array.from({ length: 30 }, (_, i) => ({ close: 100 + (i % 2) }));
  assert.equal(effRatio(up, 29), 1); assert.ok(effRatio(zz, 29) < 0.1); assert.equal(effRatio(up, 5), null);
});

test("⏸ iki ölçüm tutarlılığı: yön değiştiren geriye dönük kanıt canlıya girmez; aynı yön → geçer; geriye dönük yoksa uygulanmaz", async () => {
  const { vkStable, bfDir, bfKey, fmtVkKarne } = await import("../bot/video.mjs");
  const bf = (y, n, d = "2026-12-07") => ({ d, n: 100, v: 3, split: { gapdown: { y: { avg: y }, n: { avg: n } } } });
  const v2 = bf(0.0277, 0.0075, "2026-12-06"), v3 = bf(-0.0192, 0.005);
  assert.deepEqual([...vkStable(new Set(["gapdown"]), v3, { dir: bfDir(v2) })], []);                 // ters yön → bekler
  assert.deepEqual([...vkStable(new Set(["gapdown"]), v3, { dir: bfDir(bf(-0.01, 0.004)) })], ["gapdown"]);
  assert.deepEqual([...vkStable(new Set(["gapdown"]), v3, null)], []);                               // önceki koşu yok → bekler
  assert.deepEqual([...vkStable(new Set(["gapdown"]), null, null)], ["gapdown"]);                    // yalnız canlı veri
  assert.notEqual(bfKey(v2), bfKey(v3));
  assert.match(fmtVkKarne({ split: {}, wait: ["gapdown"] }), /⏸ Kararlılık: kanıt art arda iki ölçümde aynı yönde değil .*Sert gap down/);
});

test("dönem detayı + ↕ beklenenin tersi: gate d döner, ters yön işaretlenir, canlıya girmez", async () => {
  const { gate } = await import("../bot/gate.mjs");
  const { vkRev, perTxt, vkLive, fmtVkKarne } = await import("../bot/video.mjs");
  const rows = Array.from({ length: 60 }, (_, i) => ({ tag: i % 2 === 0, v: i % 2 === 0 ? (i < 40 ? 0.02 : -0.02) : 0 }));
  const g = gate(rows, 1); assert.deepEqual(g.d, [true, true, false]); assert.equal(g.t3, false);
  assert.equal(perTxt(g.d), " · dönem ✓✓✗"); assert.equal(perTxt(undefined), "");
  const sp = { onay2: { y: { n: 30, avg: -0.01 }, n: { n: 300, avg: 0.01 }, pl: 0.001, t3: true, d: [true, true, true] }, gapdown: { y: { n: 30, avg: -0.02 }, n: { n: 300, avg: 0.01 } } };
  assert.deepEqual(vkRev(sp), ["onay2"]); assert.ok(!vkLive(sp).has("onay2"));
  assert.match(fmtVkKarne({ split: sp, rev: ["onay2"] }), /Kırılım 2 kapanışla onaylı.*dönem ✓✓✓ · ↕ beklenenin tersi/);
});

test("📉 dağıtım günü eşiği: kural canlı değilse 'temkin' yazılmaz (ℹ)", async () => {
  const { fmtVkKarne } = await import("../bot/video.mjs");
  const K = { split: {}, reg: { dist: 8, off: true } };
  assert.match(fmtVkKarne(K), /eşik üstü \(ℹ ölçümde kenar yok/); assert.doesNotMatch(fmtVkKarne(K), /· temkin/);
  assert.match(fmtVkKarne(K, new Set(["dagitim"])), /· temkin/);
});

test("📒 çoklu deneme düzeltmesi: gate p-değeri + Benjamini-Hochberg; p yoksa canlı yok (kapalı başarısızlık)", async () => {
  const { gate, bhKeys, bhSet, trialNote } = await import("../bot/gate.mjs");
  const V = await import("../bot/video.mjs"), Z = await import("../options/zerosum.mjs");
  const real = Array.from({ length: 120 }, (_, i) => ({ tag: i % 3 === 0, v: i % 3 === 0 ? 0.03 + (i % 7) * 0.001 : (i % 5) * 0.002 - 0.004 }));
  const g = gate(real, 1); assert.ok(g.p > 0 && g.p <= 0.0025, String(g.p));                     // gerçek fark → en küçük p
  const noise = real.map((x, i) => ({ ...x, v: ((i * 7919) % 13) / 1000 - 0.006 })); assert.ok(gate(noise, 1).p > 0.05);
  // BH (q = %10, m = 5): eşikler 0.02 0.04 0.06 0.08 0.10 → 0.001 0.03 0.039 geçer, 0.2 0.9 geçmez; tek tek %5 sınaması 0.03/0.039'u da geçirirdi ama BH sırayla bakar
  assert.deepEqual([...bhKeys([["a", 0.001], ["b", 0.03], ["c", 0.039], ["d", 0.2], ["e", 0.9]])].sort(), ["a", "b", "c"]);
  assert.deepEqual([...bhKeys([["a", 0.025], ["b", 0.5], ["c", 0.6], ["d", 0.7], ["e", 0.9]])], []);       // tek başına %5 i geçen 0.025, 5 denemede yetmez (eşik 0.02)
  assert.equal(bhKeys([["a", null]]).size, 0);
  const s = { y: { n: 30, avg: 0.06 }, n: { n: 30, avg: 0.0 }, pl: 0.01, t3: true };
  assert.equal(V.vkLive({ rs80: s }).has("rs80"), false);                                                  // p yok → geçmez
  assert.equal(V.vkLive({ rs80: { ...s, p: 0.0025 } }).has("rs80"), true);
  const fam = Object.fromEntries(["rs80", "swing", "onay2", "squeeze", "stoch20"].map((k, i) => [k, { ...s, p: [0.04, 0.5, 0.6, 0.7, 0.8][i] }]));
  assert.equal(V.vkLive(fam).has("rs80"), false);                                                          // ailede yalnız p 0.04 → BH 0.02 eşiğini geçmez
  assert.equal(Z.zsLive({ ucuziv: { y: { n: 25, avg: 0.2 }, n: { n: 25, avg: 0.05 }, pl: 0.05, t3: true } }).has("ucuziv"), false);
  assert.match(trialNote(fam), /5 p-değerinden 0 kural geçiyor/); assert.match(trialNote({ a: s }), /p-değeri henüz yok → hiçbir kural geçmez/);
  assert.equal(bhSet({ a: { p: 0.001 }, b: { p: 0.9 } }).has("a"), true);
  const M = V.vkMerge({ split: { rs80: { y: { n: 5 }, n: { n: 5 }, p: 0.001 } } }, { split: { rs80: { y: { n: 100 }, n: { n: 100 }, pl: 0.01, t3: true } } });
  assert.equal(M.split.rs80.p, null);                                                                       // eski geriye dönük dosyada p yok → canlı örnekten alınmaz (karışık örnek yok)
});

test("🧩 güven bileşenleri: bileşen ve güven grubu kapıda (p + BH) · kalibrasyon etiketi · Telegram/site aynı liste", async () => {
  const V = await import("../bot/video.mjs");
  const ideas = Array.from({ length: 240 }, (_, i) => ({ d: `2026-${String(1 + (i % 10)).padStart(2, "0")}-${String(1 + (i % 27)).padStart(2, "0")}`, conf: i % 4 === 0 ? 85 : 50,
    comp: { STR: i % 2 ? "AL" : "SAT", MA: i % 3 ? "AL" : "NÖTR" }, ret: (i % 2 ? 0.03 : -0.01) + ((i * 37) % 11) / 1000 - 0.005 }));
  const C = V.compSplit(ideas);
  assert.deepEqual(Object.keys(C), Object.keys(V.COMP));
  assert.ok(C.STR.y.avg > C.STR.n.avg && C.STR.p < 0.05, String(C.STR.p));                         // gerçek katkı → küçük p (tarih bloğu plasebosu)
  assert.equal(C.guven80.y.n, 60); assert.ok(Number.isFinite(C.MA.p));
  assert.deepEqual(V.compTags({ comp: { STR: "AL", RSI: "SAT" }, conf: 72 }), ["STR", "guven70"]);
  const cal = [{ lo: 0, hi: 60, n: 4147, win: 0.436, avg: 0.0072 }, { lo: 60, hi: 70, n: 204, win: 0.412, avg: -0.0001 }, { lo: 70, hi: 80, n: 543, win: 0.405, avg: -0.0066 }, { lo: 80, hi: 101, n: 1549, win: 0.414, avg: 0.02 }];
  assert.match(V.confNote(75, cal), /ℹ kalibre değil \(bu grup geçmişte ort −%0\.7, isabet %41\)/);
  assert.match(V.confNote(90, cal), /✓ ölçüldü \(bu grup ort \+%2\.0\)/);
  assert.match(V.confNote(40, cal), /ℹ kalibre değil/); assert.equal(V.confNote(65, [{ lo: 0, hi: 60, n: 10, avg: 0 }, { lo: 60, hi: 70, n: 20, avg: 0.1 }]), "");
  const t = V.fmtVkKarne({ split: {}, comp: C });
  assert.match(t, /🧩 Güven skoru bileşenleri/); assert.match(t, /✓ Supertrend: \d+ /);
  const { readFileSync } = await import("node:fs"); const html = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8");
  for (const lab of Object.values(V.COMP)) assert.ok(html.includes(`"${lab}"`), `site bileşen etiketi yok: ${lab}`);
});

test("🧮 yeni güven skoru: ağırlık yalnız eğitimde, sınama yalnız son testte (plasebo + 3 dönem) · canlı değişmez · site ikizi aynı metin", async () => {
  const V = await import("../bot/video.mjs");
  const h = i => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };   // düzensiz (periyodik değil) test verisi
  const mk = (n, good) => Array.from({ length: n }, (_, i) => { const al = h(i) < 0.4, al2 = h(i + 7) < 0.5;
    return { d: `2026-${String(1 + Math.floor(i / n * 11)).padStart(2, "0")}-${String(1 + (i % 27)).padStart(2, "0")}`, conf: h(i + 3) < 0.3 ? 80 : 50,
      comp: { SRSI: al ? "AL" : "SAT", MA: al2 ? "AL" : "NÖTR" }, ret: (good && al ? 0.02 : 0) + (h(i + 11) - 0.5) * 0.04 }; });
  const C = V.compScore(mk(2400, true));
  assert.ok(C.w.SRSI > 0.01 && Math.abs(C.w.MA) < 0.01, JSON.stringify(C.w)); assert.equal(C.ok, true); assert.ok(C.yeni.y.avg > C.yeni.n.avg && C.yeni.p <= 0.05);
  assert.ok(C.te < C.tr && C.te >= 600);                                                     // son test ayrı (≈ 1/3)
  assert.equal(V.compScore(mk(2400, false)).ok, false); assert.equal(V.compScore(mk(40, true)), null);
  const dense = mk(2400, true).map((x, i) => (i % 3 ? { ...x, d: `2026-${String(7 + (i % 5)).padStart(2, "0")}-${String(1 + (i % 27)).padStart(2, "0")}` } : x));   // son aylar sık (canlıdaki gibi)
  const D = V.compScore(dense); assert.ok(Number.isFinite(D.yeni.p) && D.yeni.t3 != null, JSON.stringify(D.yeni)); assert.ok(D.yeni.wk >= 20);                                          // plasebo hafta bazında (fikir yoğunluğundan bağımsız)
  const L = V.fmtCs(C); assert.match(L[0], /🧮 Yeni güven skoru .*sınama yalnız son test .*✓ son testte kanıtlı — canlı skor onayınla değişir/); assert.match(L[1], /Ağırlıklar \(eğitim\): Stokastik RSI \+/);
  assert.match(V.fmtVkKarne({ split: {}, cs: C }), /🧮 Yeni güven skoru/);
  const { readFileSync } = await import("node:fs"); const html = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8");
  const src = html.match(/const csTxt = (C => \{[\s\S]*?\.join\(" · "\)\}`\]; \});/)?.[1]; assert.ok(src, "site csTxt yok");
  const csTxt = eval(src); for (const x of [C, V.compScore(mk(2400, false)), null]) assert.deepEqual(csTxt(x), V.fmtCs(x));
  const live = readFileSync(new URL("../bot/portfolio.mjs", import.meta.url), "utf8"); assert.ok(!live.includes("compScore"));   // canlı skor değişmedi
});

test("📅 aylık karne + piyasa ortamı: ay başına sonuç + SPY · ortam farkı haftalık eşli sınama · fazla getiri · site ikizi aynı metin", async () => {
  const V = await import("../bot/video.mjs");
  const h = i => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };
  const ideas = Array.from({ length: 1500 }, (_, i) => { const day = Math.floor(i / 1500 * 400), d = new Date(Date.parse("2025-11-01") + day * 864e5).toISOString().slice(0, 10), up = Math.floor(day / 60) % 2 === 0;
    return { d, ret: (up ? 0.02 : -0.03) + (h(i) - 0.5) * 0.04, spyR: (up ? 0.01 : -0.01), up200: up, vt: h(i + 5) < 0.3 ? ["dagitim"] : [] }; });
  const M = V.moSplit(ideas);
  assert.ok(M.mo.length >= 13 && M.mo[0].m === "2025-11" && M.mo[0].spy != null);
  assert.ok(M.up200.y.avg > M.up200.n.avg && M.up200.ok === true, JSON.stringify(M.up200));   // ortam etkisi → kanıtlı
  assert.equal(M.dag.ok, false);                                                                                  // rastgele etiket → kanıt yok
  assert.equal(V.moSplit(ideas.slice(0, 30)), null);
  const L = V.fmtMo(M); assert.match(L[0], /📅 Hisse AL aylık/); assert.equal(L.length, 1 + 8 + 2);
  assert.match(L.at(-2), /SPY 200G üstü \+%\d.* ↔ altı −%.* ✓ kanıtlı/); assert.match(L.at(-1), /yalnız ölçüm, canlı sinyal değişmez/);
  assert.match(V.fmtVkKarne({ split: {}, mo: M }), /🌡 Piyasa ortamı/);
  const { readFileSync } = await import("node:fs"); const html = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8");
  const src = html.match(/const moTxt = (M => \{[\s\S]*?canlı sinyal değişmez`\]; \});/)?.[1]; assert.ok(src, "site moTxt yok");
  const moTxt = eval(src); for (const x of [M, V.moSplit(ideas.map(x => ({ ...x, spyR: null, up200: null })) ), null]) assert.deepEqual(moTxt(x), V.fmtMo(x));
});

test("🩺 sinyal sağlığı: yalnız çıkışı geçmiş fikirlerle (ileriye bakma yok) · plasebo + 3 dönem + son test · uygulansaydı · site ikizi aynı", async () => {
  const V = await import("../bot/video.mjs");
  const h = i => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };
  const D = i => new Date(Date.parse("2023-10-01") + i * 864e5).toISOString().slice(0, 10), cuts = [];
  for (let x = 0, k = 0; x < 1500; k++) { x += 150 + Math.floor(h(k + 100) * 200); cuts.push(x); }                  // düzensiz uzun dönemler (periyodik veri dairesel plaseboyu bozar)
  const mk = eff => Array.from({ length: 3000 }, (_, i) => { const day = Math.floor(i / 3000 * 1300), bad = cuts.findIndex(c => day < c) % 2 === 1;
    return { d: D(day), end: D(day + 20), ret: (eff ? (bad ? -0.03 : 0.01) : 0) + (h(i) - 0.5) * 0.04, spyR: 0 }; });
  const S = V.healthSplit(mk(true));
  assert.ok(S.y.avg < S.n.avg && S.ok === true, JSON.stringify({ y: S.y, n: S.n, p: S.p, d: S.d, son: S.son }));
  assert.ok(S.cut.keep > S.cut.all && S.cut.n > 0);
  assert.equal(V.healthSplit(mk(false)).ok, false);
  const fut = mk(true).map(x => ({ ...x, end: x.d }));                                     // çıkış = giriş günü → yalnız ÖNCEKİ günler sayılır (strict <)
  const ids = V.healthSplit(fut); assert.ok(ids && Number.isFinite(ids.y.n));
  const L = V.fmtSh(S); assert.match(L[0], /🩺 Sinyal sağlığı .*zayıf dönemde \d+ fikir −%.* son test/); assert.match(L[1], /✓ kanıtlı — .*canlı değişiklik onayınla/);
  assert.match(V.fmtVkKarne({ split: {}, sh: S }), /🩺 Sinyal sağlığı/);
  const { readFileSync } = await import("node:fs"); const html = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8");
  const src = html.match(/const shTxt = (S => \{[\s\S]*?canlı sinyal değişmez"\}`\]; \});/)?.[1]; assert.ok(src, "site shTxt yok");
  const shTxt = eval(src); for (const x of [S, V.healthSplit(mk(false)), null]) assert.deepEqual(shTxt(x), V.fmtSh(x));
});
