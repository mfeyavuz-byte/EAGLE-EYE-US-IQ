import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { tgRoute, setTgSade, TG_KEEP } from "../bot/telegram.mjs";
import { PREF_KEYS, applyPrefCmd } from "../bot/prefs.mjs";
const rd = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("📵 telegram sade: yalnız çıkış/stop, ani, sabah, onay, komut cevabı Telegram'a; gerisi yalnız app · ayarla eski düzen", () => {
  setTgSade(null);                                                                     // varsayılan: sade
  for (const c of ["cikis", "ouyari", "sabah"]) assert.equal(tgRoute(c), true, c);
  for (const c of ["fikir", "emtia", "karne", "plan", "saatlik", "gunsonu", "tutus", "donus", "hisse", "opsiyon", "premarket", "duyuru", "kural"]) assert.equal(tgRoute(c), false, c);
  assert.equal(tgRoute(null), true); assert.equal(tgRoute("fikir", true), true);        // komut cevabı / arıza · istisna (ani, onay, duyuru)
  const { p } = applyPrefCmd(null, ["tgsade", "kapat"]); setTgSade(p); assert.equal(tgRoute("fikir"), true); assert.equal(tgRoute("karne"), true);
  setTgSade({ on: { tgsade: true } }); assert.equal(tgRoute("fikir"), false); assert.ok(PREF_KEYS.tgsade);
  assert.deepEqual([...TG_KEEP].sort(), ["cikis", "ouyari", "sabah"]);
  const fast = rd("bot/fast.mjs"), port = rd("bot/portfolio.mjs"), run = rd("bot/run.mjs"), tg = rd("bot/telegram.mjs");
  assert.match(fast, /sendTG\(text, \{ panel: "fikir", keep: tg \}\)\) \{   \/\/ ⚡ ani/); assert.match(fast, /const tg = !opts\.mute && tgLeft\(/);                                      // ani hareket
  assert.match(port, /fmtRuleLive\(k, s\), \{ panel: "kural", keep: true, buttons/);                                       // onay
  assert.ok(run.includes('{ panel: "duyuru", keep: true }') && (run.match(/setTgSade\(st\.prefs\)/g) || []).length === 2 && rd("bot/idx15.mjs").includes("setTgSade(prefs)") && fast.includes("setTgSade(prefs)"));
  assert.match(tg, /if \(app\) \{ panelRecord\(panel, text\); await pushPhone\(panel, text\); await pushFav\(panel, text\); return true; \}/);   // app'e aynen
  assert.match(JSON.parse(rd("requests/duyuru.json")).text, /\/ayarlar tgsade/);
});

test("📏 grafik ölçüm: eskiden yeniye % · süre · tüm grafikler tek çizici · fare 2 tık / iki parmak", () => {
  const html = rd("panel/index.html");
  const chMeas = eval(html.match(/const chMeas = (\(p, i, j\) => \{[\s\S]*?\}; \});/)[1]), spanTxt = eval(html.match(/const spanTxt = (\(ms, intra\) => \([\s\S]*?" gün"\));/)[1]);
  const p = [{ t: 0, c: 100 }, { t: 864e5, c: 110 }, { t: 5 * 864e5, c: 88 }];
  assert.deepEqual(chMeas(p, 0, 1), { i: 0, j: 1, a: 100, b: 110, ch: 0.10000000000000009, ms: 864e5 });
  assert.deepEqual(chMeas(p, 2, 1), chMeas(p, 1, 2)); assert.equal(+chMeas(p, 2, 1).ch.toFixed(2), -0.2);   // ikinci nokta solda olsa da eskiden yeniye
  assert.equal(spanTxt(5 * 864e5, false), "5 gün"); assert.equal(spanTxt(35 * 60e3, true), "35 dk"); assert.equal(spanTxt(150 * 60e3, true), "2.5 sa");
  assert.equal((html.match(/<svg class="chart"/g) || []).length, 1);                    // tüm grafikler drawChart'tan → ölçüm her yerde
  assert.ok(html.includes('if (e.pointerType === "mouse") { const i = ix(e.clientX); if (mA == null || mFix) { mOff(); mA = i; at(e); } else { mFix = true; meas(mA, i); } return; }'));
  assert.ok(html.includes("ptr.set(e.pointerId, e.clientX); if (ptr.size === 1) { mOff(); at(e); } else two();"));
  assert.match(html, /\.chart \{[^}]*touch-action: pan-y/);                             // tek parmakla sayfa kaydırma, tarayıcı yakınlaştırması yok
});

test("⏱ saatlik grafik: 05:00–20:00 saatlik kapanışlar (seans dışı dahil) · 22 seans · parça kodlama · site 1H/1A saatlik, diğerleri günlük", async () => {
  const H = await import("../bot/hourly.mjs"), { bucketOf } = await import("../bot/history.mjs"), { nyTs } = await import("../data/market.mjs");
  const days = ["2026-11-02", "2026-11-03", "2026-11-04"], bars = [];
  for (const d of [...days, "2026-11-07"]) for (let h = 4; h < 20; h++) bars.push({ ts: nyTs(d, h, 0), close: 100 + h });   // 04:00–19:00 başlangıçlı (açılış öncesi + sonrası dahil) · 07.11 cumartesi
  const s = H.sessHours(bars);
  assert.equal(s.length, 3 * 16);                                                             // gün başına 16: 04:00…19:00 başlangıçlı mumların kapanışı · cumartesi yok
  assert.deepEqual(s.slice(0, 3).map(x => x[1]), [104, 105, 106]);
  assert.equal(s[0][0] * 60e3, nyTs("2026-11-02", 5, 0)); assert.equal(s[11][0] * 60e3, nyTs("2026-11-02", 16, 0)); assert.equal(s[15][0] * 60e3, nyTs("2026-11-02", 20, 0));   // 05:00 · 16:00 kapanış · 20:00
  assert.equal(H.sessHours([{ ts: nyTs("2026-11-02", 3, 0), close: 1 }, { ts: nyTs("2026-11-02", 20, 0), close: 1 }]).length, 0);   // gece seansı dışarıda
  const m = H.mergeHours(s, [[s.at(-1)[0], 999]], 2);
  assert.equal(m.length, 32); assert.equal(m.at(-1)[1], 999);                                // son 2 seans · aynı dakika → yeni
  const f = H.encodeHours({ NVDA: s, SPY: s.slice(0, 10), ZZ: [s[0]] }), k = n => "ih_" + String(bucketOf(n)).padStart(2, "0") + ".json";
  const g = H.encodeHours({ NVDA: s, SPY: s }, { v: 0, u: { NVDA: 1 } });
  assert.deepEqual(g[k("NVDA")].u.filter(x => x === "NVDA"), ["NVDA"]); assert.equal(g[k("NVDA")].uv, H.HOURLY.V); assert.equal(g[k("NVDA")].v, 0); assert.equal(H.encodeHours({ NVDA: s }, { v: 2 })[k("NVDA")].u, undefined);   // geçiş durumu yayında
  assert.equal(Object.keys(f).length, 32); assert.equal(f[k("NVDA")].s.NVDA.length, f[k("NVDA")].ax.length); assert.equal(f[k("ZZ")].s.ZZ, undefined);
  const html = rd("panel/index.html"), ihPts = eval(html.match(/const ihPts = ([^\n]+);\n/)[1]);
  assert.deepEqual(ihPts(f[k("NVDA")], "NVDA").map(x => x.c), s.map(x => x[1])); assert.equal(ihPts(f[k("NVDA")], "NVDA")[0].t, s[0][0] * 60e3);
  assert.ok(html.includes("const HRB = {}, HR_RANGE = new Set([7, 31]);") && html.includes("{ hourly: true, spy:") && html.includes("(d === 7 || d === 31) && h1.length > 1"));
  const run = rd("bot/run.mjs"); assert.ok(run.includes("if (mins >= 605 || !st.ihTs) await ihStep(st);") && run.includes("await ihStep(st, true)") && run.includes('else if (["oncesi", "sonrasi"].includes(sessionOf().k)) await ihStep(st);'));
  const hs = rd("bot/hourly.mjs"); assert.ok(hs.includes("tried[x] !== today") && hs.includes("st.ihPart = syms.some(x => !has(x) && tried[x] !== today)") && hs.includes("tried[x] = today; if (gotB.has(x)) u[x] = 1;") && hs.includes("if (!bars._part || bars[x]?.length) done?.add(x);") && hs.includes("if (!bars && ch > 1) {") && rd("data/alpaca.mjs").includes('Object.defineProperty(out, "_part", { value: true })') && run.includes("(st.ihPart !== false && Date.now() - st.ihTs > 20 * 60e3)"));   // eksik geçmiş her turda tamamlanır
  assert.ok(rd("bot/fast.mjs").includes('fetchChart(y, "60m", "1mo")'));
});

test("🌙 seans dışı fiyat: seansa ait taze fiyat · son kapanışa göre · gece Alpaca yedeği · bot yalnız izlenen + eşik + bir kez · site bant/kart", async () => {
  const X = await import("../bot/extpx.mjs"), now = Date.parse("2026-12-10T03:00:00Z");
  const Y = { px: { NVDA: { p: 140, t: now - 60e3, k: "gece" }, AAPL: { p: 350, t: now - 60e3, k: "sonrasi" }, OLD: { p: 9, t: now - 5 * 3600e3, k: "gece" } }, ref: { NVDA: 132.82, AAPL: 352.27, OLD: 10, TSLA: 350 } };
  const E = X.buildExt(Y, { TSLA: { p: 357, t: now - 120e3 }, NVDA: { p: 1, t: now } }, "gece", now, "overnight");
  assert.deepEqual(Object.keys(E.s).sort(), ["NVDA", "TSLA"]);                                     // gece seansında sonrası fiyatı / eski fiyat yok · Yahoo önce
  assert.deepEqual(E.s.NVDA.slice(0, 2), [140, 0.0541]); assert.equal(E.s.TSLA[1], 0.02); assert.match(E.src, /Yahoo \+ Alpaca overnight \(gösterge/);
  assert.deepEqual(Object.keys(X.buildExt(Y, null, "sonrasi", now).s), ["AAPL"]);
  assert.deepEqual(X.buildExt({ px: {}, ref: {} }, { AMD: { p: 110, t: now, ref: 100 } }, "sonrasi", now, "iex").s.AMD.slice(0, 2), [110, 0.1]);   // Yahoo yoksa Alpaca fiyat + günlük kapanış
  const sent = {}, w = { NVDA: "⭐ listende", TSLA: "açık pozisyon" }, m = X.extAlerts(E, w, sent, "d:");
  assert.match(m, /🌙 Gece seansı — sert hareket\n🟢 NVDA \+%5\.4 → \$140 \(son kapanışa göre\) · ⭐ listende/); assert.ok(!m.includes("TSLA"));   // %2 < eşik
  assert.equal(X.extAlerts(E, w, sent, "d:"), null);                                               // aynı seans tekrar yok
  const run = rd("bot/run.mjs"); assert.ok(run.includes('publishPanel(E, "ext.json")') && run.includes("send: t => sendTG(t, { keep: true })") && !/extStep[\s\S]{0,400}panel: "/.test(run));
  const html = rd("panel/index.html"); let TICK = null; const extOf = eval("(" + html.match(/const extOf = (\(E, sym\) => \{[\s\S]*?\n  return [^\n]+\});\n/)[1] + ")");
  assert.deepEqual(extOf(E, "NVDA"), { p: 140, c: 0.0541, t: E.s.NVDA[2] * 60e3, k: "gece", src: E.src }); assert.equal(extOf(E, "ZZZ"), null);
  TICK = { ts: Date.now(), k: "gece", ext: { NVDA: [141, E.s.NVDA[2] + 5, 120], ZZZ: [10, E.s.NVDA[2], 9.5] } };   // ⚡ canlı IEX bant: daha yeni → aynı referansa göre
  assert.equal(extOf(E, "NVDA").p, 141); assert.equal(extOf(E, "NVDA").c, +(141 / (140 / 1.0541) - 1).toFixed(4)); assert.equal(extOf(E, "ZZZ").c, +(10 / 9.5 - 1).toFixed(4));
  TICK.ext.NVDA[1] = E.s.NVDA[2] - 5; assert.equal(extOf(E, "NVDA").p, 140);                                  // eski tick ext.json'u ezmez
  TICK = null;
  assert.ok(html.includes("const e = extOn() ? extOf(extFresh(), x.s) : null, P = e ? e.p : x.p") && html.includes('<div id="spExt"') && html.includes("${RAW}/ext.json"));
});


test("kart canlı fiyat: grafik son noktası liste/bant fiyatı (1G/1H/1A gecikmeli veri ezmez)", () => {
  const html = rd("panel/index.html"), liveTail = eval("(" + html.match(/function liveTail\(sym, pts, L = livePx\(sym\)\) \{[\s\S]*?\n\}/)[0].replace("L = livePx(sym)", "L") + ")");
  const t0 = Date.parse("2026-12-10T15:00:00Z"), pts = [{ t: t0 - 3600e3, c: 100 }, { t: t0, c: 101 }];
  assert.deepEqual(liveTail("X", pts, { p: 105, t: t0 + 20 * 60e3 }).at(-1), { t: t0 + 20 * 60e3, c: 105 });   // daha yeni → eklenir
  assert.deepEqual(liveTail("X", pts, { p: 105, t: t0 + 30e3 }).map(z => z.c), [100, 105]);                 // aynı dakika → güncellenir
  assert.equal(liveTail("X", pts, { p: 105, t: t0 - 2 * 3600e3 }), pts); assert.equal(liveTail("X", pts, null), pts);   // daha eski / yok → dokunma
  assert.ok(html.includes("liveTail(sym, it.pts)") && html.includes("liveTail(sym, hs)"));
});

test("1G seans dışı: öncesi/sonrası saatlik + gece fiyatı gölgeli bölgede", async () => {
  const { readFileSync } = await import("node:fs"), h = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8");
  assert.ok(h.includes("async function day1(sym, it)") && h.includes("xs: dy.xs") && h.includes('class="xs"'));
  assert.ok(h.includes("same && E.pre.length ? E.pre.filter(z => z.t < t0) : hp.filter(z => z.t < t0 && nyD(z.t) === it.d)") && h.includes(".filter(z => !(e && z.t >= e.t))"));
  assert.ok(h.includes("const xs = q.map(z => z.t < t0 || z.t > tE)"));                      // seans içi canlı son nokta gölgelenmez
});

test("1G 5 dk yenileme: bot ≤5 dk'da bir yazar, site 2 dk önbellek + açık grafik kendiliğinden (ölçüm bozulmaz)", async () => {
  const { readFileSync } = await import("node:fs"), rd = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), { INTRA } = await import("../bot/intraday.mjs");
  assert.ok(INTRA.EVERY_MS <= 300e3 && INTRA.STEP === 300e3);
  const y = rd(".github/workflows/scan.yml"), h = rd("panel/index.html"), r = rd("bot/run.mjs"), i5 = rd("bot/intra5.mjs");
  assert.ok(y.includes("if [ $(( now - last_intra )) -ge 300 ]; then") && y.includes("timeout 280 node bot/intra5.mjs || true"));
  assert.ok(r.includes("if (F?.d === today && F.ts > (st.intraTs || 0)) st.intraTs = F.ts;") && i5.includes("eagle_intra.json") && i5.includes("P.mins >= 575 && P.mins <= 965"));
  assert.ok(h.includes("Math.floor(Date.now() / 120e3)") && h.includes('setInterval(() => { if (location.hash.startsWith("#/h/")) SP_TICK?.(); }, 60e3);'));
  assert.ok(h.includes('if (ov.tick && (box.dataset.sig === sig || busy("#cx") || busy("#mb"))) return;') && h.includes("drawIx(true);"));
});

test("tick yenileme: bot 30 sn hafif fiyat dosyası, site 15 sn okur, panel yalnız damga değişince", async () => {
  const { TICK, PANEL, pxMap } = await import("../bot/panel.mjs"), { readFileSync } = await import("node:fs"), rd = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
  assert.equal(TICK.MS, 45e3); assert.equal(TICK.FILE, "tick.json"); assert.ok(PANEL.PUB_MS <= 180e3);
  assert.deepEqual(pxMap({ A: { price: 10.5 }, B: { price: 0 }, C: null }), { A: 10.5 });
  const f = rd("bot/fast.mjs"), h = rd("panel/index.html");
  assert.ok(f.includes("await tickStep(open)") && f.includes("if (await publishPanel(snap)) panelTs = snap.ts;"));
  assert.ok(h.includes("if (!T?.ts || Date.now() - T.ts > 300e3) tickNext = Date.now() + 120e3;") && h.includes("setInterval(tickGet, 15e3)") && h.includes("if (!tickFresh()) load();") && h.includes("if (T.pts && last && T.pts > last.ts) load();"));
  // liste fiyatı: değişim önceki kapanıştan yeniden hesaplanır
  const row = { s: "X", p: 110, c: 0.1 }, q = 121; row.c = +(q / (row.p / (1 + row.c)) - 1).toFixed(4); assert.equal(row.c, 0.21);
  assert.ok(h.includes("x.c = +(q / (x.p / (1 + x.c)) - 1).toFixed(4); x.p = q;") && h.includes("SCAN = sc; tickPx(PXD);") && h.includes("px.json?t=${T.pxTs}"));
});

test("seans dışı yedek tazelik: eski IEX fiyatı yeterli sayılmaz, SIP'e geçilir", async () => {
  const { buildExt, EXT } = await import("../bot/extpx.mjs"), { readFileSync } = await import("node:fs"), now = Date.parse("2026-12-11T12:17:00Z");   // 07:17 NY
  const old = Object.fromEntries(Array.from({ length: 80 }, (_, i) => ["S" + i, { p: 10, t: now - 11 * 3600e3, ref: 10 }]));        // dünkü 20:00 işlemi
  const sip = Object.fromEntries(Array.from({ length: 80 }, (_, i) => ["S" + i, { p: 10.2, t: now - 16 * 60e3, ref: 10 }]));       // 15 dk gecikmeli açılış öncesi
  assert.equal(buildExt({ px: {}, ref: {} }, old, "oncesi", now, "iex").n, 0);
  assert.ok(buildExt({ px: {}, ref: {} }, sip, "oncesi", now, "delayed_sip").n >= EXT.MIN_N);
  const src = readFileSync(new URL("../bot/extpx.mjs", import.meta.url), "utf8");
  assert.ok(src.includes("e = a ? buildExt(Y, a, S.k, now, f) : null") && src.includes("if (e?.n >= EXT.MIN_N) { A = a; srcA = f; break; }"));
});

test("1G açılış öncesi: 04:00'ten 5 dk ayrıntı, bugünün öncesi dünkü seansın yerine (09:30 boşluk yok)", async () => {
  const { extSlots, encodeExtIntra } = await import("../bot/intraday.mjs"), { readFileSync } = await import("node:fs");
  const t0 = Date.parse("2026-12-11T09:00:00Z"), b = i => ({ ts: t0 + i * 300e3, close: 100 + i });
  assert.deepEqual(extSlots([b(0), b(3)], t0, 66, t0 + 30 * 60e3), [100, 100, 100, 103]);                 // boş 5 dk = önceki kapanış, sondaki boşluk kırpılır
  assert.deepEqual(extSlots([b(2)], t0, 66, t0 + 30 * 60e3), [0, 0, 102]);                                   // ilk işlemden önce 0
  assert.deepEqual(extSlots([b(70)], t0, 66, t0 + 900 * 60e3), []);                                          // seans dışı pencere dışı atılır
  const f = encodeExtIntra({ AAPL: [b(0), b(1)], ZZ: [b(0)] }, {}, "2026-12-11", t0, t0 + 12 * 3600e3, t0 + 20 * 60e3);
  assert.equal(Object.keys(f).length, 32); const hit = Object.values(f).find(x => x.s.AAPL); assert.deepEqual(hit.s.AAPL, [[100, 101], [], [0, 0], []]); assert.ok(!Object.values(f).some(x => x.s.ZZ));
  const h = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8"), i5 = readFileSync(new URL("../bot/intra5.mjs", import.meta.url), "utf8");
  assert.ok(h.includes("if (ie?.d === today && it?.d !== today && E.pre.length >= 2)") && h.includes("const it = await intraOf(sym), dy = await day1(sym, it);"));
  assert.ok(i5.includes('preWin = S0.k === "oncesi" || (S0.k === "normal" && P.mins < 600)') && i5.includes("pullExt(syms, t1, t1 + 4 * 3600e3, now)"));
});

test("seans dışı bant: yalnız bu pencerenin taze IEX işlemi, referans öncesi=dünkü / sonrası=bugünkü kapanış", async () => {
  const { tickExt } = await import("../bot/fast.mjs"), now = Date.parse("2026-12-11T13:40:00Z"), w0 = Date.parse("2026-12-11T13:00:00Z");
  const q = { A: { price: 10, ts: now - 60e3, prev: 9, day: 9.5 }, B: { price: 5, ts: now - 11 * 3600e3, prev: 4 }, C: { price: 7, ts: w0 - 60e3, prev: 6 } };
  assert.deepEqual(tickExt(q, "oncesi", now, w0), { A: [10, Math.round((now - 60e3) / 60e3), 9] });      // B dünkü, C pencere öncesi → yok
  assert.equal(tickExt(q, "sonrasi", now, w0).A[2], 9.5);
});

test("ısınma ölçümü + açılış öncesi aralık: ısınmalı kural kapıdan geçmeden canlı değil, aralık bilgi satırı + fikre kayıt", async () => {
  const { pmRange, fmtPm } = await import("../bot/fast.mjs"), { splitDay, WARM } = await import("../research/warmup.mjs"), { readFileSync } = await import("node:fs");
  const B = (h, l) => ({ high: h, low: l, close: (h + l) / 2 });
  assert.equal(pmRange([B(2, 1)]), null);                                                                // < 5 mum → yok
  const pm = pmRange([B(10, 9), B(11, 9.5), B(10.5, 8.8), B(10, 9.2), B(10.2, 9.9)]); assert.deepEqual(pm, { lo: 8.8, hi: 11 });
  assert.match(fmtPm(pm, 11.5), /\$8\.80–\$11\.00 · fiyat aralığın üstünde/); assert.match(fmtPm(pm, 10), /aralık içinde/); assert.match(fmtPm(pm, 8), /aralığın altında/);
  const t = Date.parse("2026-12-10T14:00:00Z"), d = splitDay([{ ts: t - 60 * 60e3 }, { ts: t }, { ts: t + 7 * 3600e3 }]);   // 08:00 · 09:00 · 16:00 (kış, NY = UTC−5)
  assert.equal(d.pre.length, 2); assert.equal(d.ses.length, 0); assert.equal(WARM.WIN, 20);
  const f = readFileSync(new URL("../bot/fast.mjs", import.meta.url), "utf8");
  assert.ok(f.includes("const b = (bars[sym] || []).filter(x => x.ts >= sessStart);") && f.includes("...(pm ? { pmh: +pm.hi.toFixed(2), pml: +pm.lo.toFixed(2) } : {})"));   // dedektör yalnız seans mumu (kural aynı)
});
