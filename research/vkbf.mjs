#!/usr/bin/env node
// 🔁 TRADE MOTORU EĞİTİMİ KURALLARI — GERİYE DÖNÜK DOLDURMA (haftalık, tutuş testi iş akışında)
// Son ~1 yılda motorun "Hisse AL" seçimini haftalık adımlarla yeniden üretir (aynı analyze + momentum sırası), canlıdaki
// gibi aylık vadeyle (2.5 ATR stop · 5 ATR hedef · 25 gün) sonuçlandırır ve 11 kuralı İLERİYE BAKMADAN etiketler.
// Ölçülemeyen: bilanço tarihi (geçmiş yok → "bilonce" vx). Sonuç: abd_vkbf.json (etiketli ↔ etiketsiz) → canlı karneyle birleşir.
import { fetchHistory } from "../data/yahoo.mjs";
import { loadUniverse, analyze, setMomCuts, CFG } from "../spot/scan.mjs";
import { settleTrade } from "../bot/tradebook.mjs";
import { gate, gateOk, pairBoot, bhKeys } from "../bot/gate.mjs";
import { edgeMap, distAlt } from "../bot/almap.mjs";
import { confCalib, compSplit, compScore, moSplit, healthSplit, breadthAt, EW, VK, shadowExits, distRegime, VK_RULES, VKBF_FILE, VKBF_V, vkEntryTags, vkBarTags, vkSplit, scaleOut, haTrail, trailOut, rsScore, rsRank, secTop, swingProfile, ordersDown, upTo } from "../bot/video.mjs";
import { saveFiles, gistEnabled } from "../bot/state.mjs";
import { TRAIN_FROM, SPLIT_FROM, warmFrom } from "./period.mjs";
import { loadMacro } from "../bot/rejim2.mjs";
import { metaSplit, cbShadow } from "../bot/metalabel.mjs";
import { dsr } from "../bot/gate.mjs";
import { logTrials } from "./trials.mjs";
import { wilderKars } from "./atrwilder.mjs";
import { yasTablo } from "../bot/esli.mjs";

const DAY = 864e5, iso = ts => new Date(ts).toISOString().slice(0, 10), today = iso(Date.now());
const U = loadUniverse(), syms = process.env.VKBF_SYMS ? process.env.VKBF_SYMS.split(",") : U.symbols, from = warmFrom(450);   // 📅 2017+ eğitim (period.mjs) · 450 gün ısınma (12 ay momentum + 260 mum)
const R = {}, COV = { nofetch: 0, short: 0 };
for (let i = 0; i < syms.length; i += 8) await Promise.all(syms.slice(i, i + 8).map(async s => {
  const r = (await fetchHistory(s, from).catch(() => [])).filter(b => b.close > 0 && b.high > 0 && b.low > 0);
  if (r.length >= 300) R[s] = r; else COV[r.length ? "short" : "nofetch"]++;   // kapsam: veri gelmedi ↔ kısa geçmiş (yeni hisse)
}));
const spy = (await fetchHistory("SPY", from).catch(() => [])).filter(b => b.close > 0), vix = (await fetchHistory("^VIX", from).catch(() => [])).filter(b => b.close > 0), qqq = (await fetchHistory("QQQ", from).catch(() => [])).filter(b => b.close > 0);   // QQQ: #80 piyasa kapısı
const MACRO = await loadMacro("2007-01-01"); console.log(`makro veri: HY OAS ${MACRO.st.oas} gün · COT ${MACRO.st.cot} hafta · FOMC ${MACRO.st.fomc} karar`);   // #86
if (spy.length < 300) { console.error(`❌ SPY verisi yok (${spy.length} gün) — ölçüm yazılmadı`); process.exit(gistEnabled() ? 1 : 0); }   // sessiz geçme: iş kırmızı
// Yeni siparişler (FRED AMTMNO, tarihli) — yayın gecikmesi ~35 gün: o gün bilinen veriyle
const fred = (await fetch("https://fred.stlouisfed.org/graph/fredgraph.csv?id=AMTMNO", { signal: AbortSignal.timeout(20000) }).then(r => (r.ok ? r.text() : "")).catch(() => ""))
  .trim().split("\n").slice(1).map(l => l.split(",")).map(([d, v]) => [d, +v]).filter(([d, v]) => d && isFinite(v));
const ordersOn = d => { const lim = iso(Date.parse(d) - 35 * DAY), v = fred.filter(([x]) => x <= lim).map(([, y]) => y); return v.length >= 6 ? ordersDown(v) : null; };

const secOf = s => U.meta?.[s]?.sec || null, mcapOf = s => U.meta?.[s]?.mcapB ?? null;
const dates = spy.map(b => iso(b.ts)).filter((d, k) => k >= 260 && d >= TRAIN_FROM && d < today), step = dates.filter((_, k) => k % 5 === 0);   // haftalık adım
const book = [];
for (const d of step) {
  const idx = {}, mom = [], sc = {};
  for (const [s, r] of Object.entries(R)) { const i = upTo(r, d); if (i < 260 || iso(r[i].ts) !== d) continue; idx[s] = i;
    const n = i + 1, av = r.slice(i - 20, i).reduce((a, b) => a + (b.volume || 0), 0) / 20;
    if (av * r[i].close >= CFG.MIN_DVOL && r[n - 253]?.close > 0) mom.push([s, r[n - 22].close / r[n - 253].close - 1]);
    sc[s] = rsScore(r, i); }
  if (mom.length < 20) continue;
  mom.sort((a, b) => a[1] - b[1]); const at = p => mom[Math.min(mom.length - 1, Math.round(p * (mom.length - 1)))][1];
  setMomCuts({ top: at(CFG.MOM_TOP), low: at(CFG.MOM_SAT_MAX) });                 // canlıdaki rankAndClassify eşikleri
  const RS = rsRank(sc), ST = secTop(sc, secOf), od = ordersOn(d), closed = book.filter(b => b.end && b.end <= d);
  for (const [s] of mom.filter(([, m]) => m >= at(CFG.MOM_TOP))) {
    const r = R[s], i = idx[s], a = await analyze(s, { daily: r.slice(Math.max(0, i - 299), i + 1) }).catch(() => null);
    if (a?.pick !== "AL" || !(a.stopLoss > 0)) continue;
    const t = { hz: "m", src: "Hisse AL", sym: s, d, entry: a.price, target: a.target1, stop: a.stopLoss, conf: a.confidence ?? null, comp: a.comp || null };
    if (book.some(b => b.sym === s && !b.res)) continue;                         // canlıdaki gibi: aynı vadede açık olan tekrar girmez (600 sınırı yok)
    const x = { dir: "C", ...t, res: null }; book.push(x);
    x.vt = [...new Set([...vkEntryTags(x, { book: closed, rs: { [s]: [RS[s] ?? null, swingProfile(r, i, mcapOf(s)) ? 1 : 0, ST.has(secOf(s)) ? 1 : 0] }, ordersDown: od }), ...vkBarTags(x, r, spy, vix, qqq, MACRO)])];
    x.vx = ["bilonce", ...(od == null ? ["pmi"] : [])]; x.dr = distRegime(spy, upTo(spy, d));
  }
  for (const x of book.filter(b => !b.res)) if (settleTrade(x, R[x.sym], today) && x.res) { x.ret3 = scaleOut(x, R[x.sym]); x.ret4 = trailOut(x, R[x.sym]); x.ret5 = haTrail(x, R[x.sym]); }
}
for (const x of book.filter(b => !b.res)) if (settleTrade(x, R[x.sym], today) && x.res) { x.ret3 = scaleOut(x, R[x.sym]); x.ret4 = trailOut(x, R[x.sym]); x.ret5 = haTrail(x, R[x.sym]); }
const done = book.filter(x => x.res && x.res !== "YOK" && x.ret != null);
// 📐 #105 ATR_TANIM=wilder (iş akışı elle seçeneği): aynı seçimler Wilder ATR stop/hedefiyle → eşli kıyas, rapor, ÇIKIŞ (canlı abd_vkbf.json'a yazılmaz)
if (process.env.ATR_TANIM === "wilder") { console.log(wilderKars(done, R, today, settleTrade, upTo)); process.exit(0); }
for (const x of done) { const s = shadowExits(x, R[x.sym]); if (s) x.sx = s; }      // gölge çıkışlar: 3R hedef · gap dibi stop · MACD zayıflama
// Dağıtım günü eşiği (5/6/7): etiketli en çok kötüleşen eşik seçilir (her iki taraf ≥ 20) → canlı VK.DIST_N
// SEÇİM ↔ SON TEST: eşik ilk 2/3'te (tarih sırası) seçilir, son 1/3 yalnız rapor (ho) — test seçime girmez · 3 deneme
const am = a => (a.length ? +(a.reduce((s, v) => s + v, 0) / a.length).toFixed(4) : null), dist = { byN: {}, trials: 3 };
const dOrd = done.map(x => x.d).sort(), cut = dOrd[Math.floor(dOrd.length * 2 / 3)] || "9999", sel = done.filter(x => x.d < cut), hold = done.filter(x => x.d >= cut);
dist.cut = cut;
for (const N of [5, 6, 7]) { const on = x => x.dr && x.dr.dist >= N && !x.dr.ftd, ho = { y: am(hold.filter(on).map(x => x.ret)), n: am(hold.filter(x => x.dr && !on(x)).map(x => x.ret)), ny: hold.filter(on).length };
  const y = sel.filter(x => x.dr && x.dr.dist >= N && !x.dr.ftd).map(x => x.ret), n = sel.filter(x => x.dr && !(x.dr.dist >= N && !x.dr.ftd)).map(x => x.ret);
  const fy = done.filter(x => x.dr && x.dr.dist >= N).map(x => x.ret), fn = done.filter(x => x.dr && !(x.dr.dist >= N)).map(x => x.ret);   // takip günü silmesi YOK varyantı
  const days = spy.slice(-252).map((_, k) => distRegime(spy, spy.length - 252 + k)).filter(Boolean);                        // son 1 yıl SPY günlerinde tetiklenme oranı
  dist.byN[N] = { y: { n: y.length, avg: am(y) }, n: { n: n.length, avg: am(n) }, ho, nf: { y: { n: fy.length, avg: am(fy) }, n: { n: fn.length, avg: am(fn) } },
    rate: +(days.filter(r => r.dist >= N && !r.ftd).length / Math.max(1, days.length)).toFixed(3), rateNf: +(days.filter(r => r.dist >= N).length / Math.max(1, days.length)).toFixed(3) }; }
const ok = Object.entries(dist.byN).filter(([, v]) => v.y.n >= 20 && v.n.n >= 20).sort((a, b) => (b[1].n.avg - b[1].y.avg) - (a[1].n.avg - a[1].y.avg));
dist.best = ok.length ? +ok[0][0] : 5;
for (const x of done) if (x.dr) { x.vt = x.vt.filter(k => k !== "dagitim"); if (x.dr.dist >= dist.best && !x.dr.ftd) x.vt.push("dagitim"); }
const K = vkSplit(done, 9999, Date.now());
// 📅 #24: piyasa ortamı (SPY 200G üstü/altı, giriş günü) + aynı tutuş süresinde SPY getirisi (giriş → çıkış günü)
for (const x of done) { const j = upTo(spy, x.d), k = x.end ? upTo(spy, x.end) : -1;
  x.up200 = j >= 199 ? spy[j].close > spy.slice(j - 199, j + 1).reduce((a, b) => a + b.close, 0) / 200 : null;
  x.spyR = j >= 0 && k > j ? +(spy[k].close / spy[j].close - 1).toFixed(4) : null; }
// Erken uyarı (genişlik uyumsuzluğu): her gün → SPY 25 iş günü sonrası · uyarılı ↔ uyarısız (+ plasebo, 3 dönem; günler örtüşür → temkinli okunur)
const IX = Object.fromEntries(Object.entries(R).map(([s, r]) => [s, new Map(r.map((b, k) => [iso(b.ts), k]))])), ewR = [];
for (let j = 260; j + EW.FWD < spy.length; j++) { const d = iso(spy[j].ts), b = breadthAt(Object.entries(R).map(([s, r]) => [r, IX[s].get(d)]).filter(([, i]) => i >= 50), spy, j);
  if (b?.n >= 20) ewR.push({ d, tag: b.ew, v: spy[j + EW.FWD].close / spy[j].close - 1 }); }
// 🗺️ Hisse AL kenar haritası + 🌡️ dağıtım günü varyantları (Gemini denetimi, yalnız rapor — canlı seçim 5/6/7 aynı)
const AM = edgeMap(done, secOf, pairBoot, bhKeys), DA = distAlt(done, spy, upTo, distRegime, iso);
const ewS = { y: { n: ewR.filter(x => x.tag).length, avg: am(ewR.filter(x => x.tag).map(x => x.v)) }, n: { n: ewR.filter(x => !x.tag).length, avg: am(ewR.filter(x => !x.tag).map(x => x.v)) }, ...gate(ewR, -1, 400, 7, EW.FWD) };
ewS.live = ewS.y.n >= VK.LIVE_N && ewS.n.n >= VK.LIVE_N && ewS.y.avg < ewS.n.avg - VK.LIVE_GAP && gateOk(ewS, ewS.n.avg - ewS.y.avg);
// 🧠 meta-etiket (eğitim < SPLIT_FROM, 30 gün embargo, son test rapor) · 🧯 devre kesici gölgesi · 📉 deflated Sharpe (kural ailesi, #86)
const META_R = metaSplit(done, Object.keys(VK_RULES), SPLIT_FROM), CB_R = cbShadow(done);
const srOf = xs => { const m = xs.reduce((s, v) => s + v, 0) / xs.length, sd = Math.sqrt(xs.reduce((s, v) => s + (v - m) ** 2, 0) / Math.max(1, xs.length - 1)); return sd > 0 ? m / sd : 0; };
const famSR = Object.keys(VK_RULES).map(k => done.filter(x => (x.vt || []).includes(k)).map(x => x.ret)).filter(a => a.length >= 30).map(srOf);
const srV = famSR.length > 1 ? famSR.reduce((s, v) => s + (v - famSR.reduce((a, b) => a + b, 0) / famSR.length) ** 2, 0) / (famSR.length - 1) : 0;
const DSR = Object.fromEntries(Object.keys(VK_RULES).map(k => [k, done.filter(x => (x.vt || []).includes(k)).map(x => x.ret)]).filter(([, a]) => a.length >= 30).map(([k, a]) => [k, +(dsr(a, famSR.length, srV) ?? 0).toFixed(3)]));
const out = { d: today, n: done.length, from: done[0]?.d || null, to: done.at(-1)?.d || null, split: K.split, so: K.so, tr: K.tr, hb: K.hb, sx: K.sx, calib: confCalib(done), yas: yasTablo(done, R), comp: compSplit(done), cs: compScore(done), mo: moSplit(done), sh: healthSplit(done), dist, ew: ewS, am: AM, da: DA, meta: META_R, cb: CB_R, dsr: DSR, trials: famSR.length, v: VKBF_V, cov: { got: Object.keys(R).length, of: syms.length, ...COV } };   // koşudan koşuya oynaklık teşhisi   // v2: plasebo (tarih bloğu) + 3 dönem + dağıtım eşiği son testi — v1 dosyası kapıda ölçülemez
const p = v => (v == null ? "—" : `${v >= 0 ? "+" : "−"}%${Math.abs(v * 100).toFixed(1)}`);
console.log(`SONUÇ\n🔁 Eğitim kuralları geriye dönük: ${done.length} Hisse AL fikri (${out.from} → ${out.to}) · ${Object.keys(R).length} hisse (veri gelmeyen ${COV.nofetch}, kısa geçmiş ${COV.short})`);
for (const [k, lab] of Object.entries(VK_RULES)) { const s = K.split[k]; console.log(`${lab}: ${s.y.n} ${p(s.y.avg)} ↔ ${s.n.n} ${p(s.n.avg)} · plasebo ${p(s.pl)} · 3 dönem ${s.t3 ?? "—"}`); }
if (K.so) console.log(`Kademeli kâr: ${p(K.so.base)} ↔ ${p(K.so.alt)}`);
console.log(`Dağıtım günü eşiği (seçim < ${dist.cut}): ${Object.entries(dist.byN).map(([N, v]) => `${N}: ${v.y.n} ${p(v.y.avg)} ↔ ${v.n.n} ${p(v.n.avg)} (günlerin %${Math.round(v.rate * 100)}'i)`).join(" · ")} → seçilen ${dist.best} · son test (seçime girmedi): ${p(dist.byN[dist.best].ho.y)} ↔ ${p(dist.byN[dist.best].ho.n)} (${dist.byN[dist.best].ho.ny} fikir) · 3 deneme`);
console.log(`Takip günü silmesi olmadan: ${Object.entries(dist.byN).map(([N, v]) => `${N}: ${v.nf.y.n} ${p(v.nf.y.avg)} ↔ ${v.nf.n.n} ${p(v.nf.n.avg)} (günlerin %${Math.round(v.rateNf * 100)}'i)`).join(" · ")}`);
if (K.tr) console.log(`ATR iz süren stop: ${p(K.tr.base)} ↔ ${p(K.tr.alt)}`);
if (K.hb) console.log(`📐 Başabaş + yükselen dip + ilk kırmızı HA: ${p(K.hb.base)} ↔ ${p(K.hb.alt)} · ${K.hb.n} işlem${K.hb.pb ? ` · fark %95 [${p(K.hb.pb.lo)} … ${p(K.hb.pb.hi)}]` : ""}`);
for (const [k, lab] of [["r3", "3R hedef"], ["gs", "Gap dibi stop"], ["mh", "MACD zayıflama çıkışı"], ["sw8", "%25+%25 başabaş + EMA8 izi"], ["sw21", "%25+%25 başabaş + EMA21 izi"], ["ls", "Giriş/önceki gün dibi stop"]]) if (K.sx?.[k]) console.log(`${lab} (gölge): ${K.sx[k].n} · ${p(K.sx[k].base)} ↔ ${p(K.sx[k].alt)}`);
console.log(`Erken uyarı (genişlik uyumsuzluğu): ${ewS.y.n} gün ${p(ewS.y.avg)} ↔ ${ewS.n.n} gün ${p(ewS.n.avg)} · plasebo ${p(ewS.pl)} · 3 dönem ${ewS.t3 ?? "—"}${ewS.live ? " ✅" : " ℹ"}`);
console.log(`Hisse AL ↔ SPY kenar haritası (${AM.n} fikir, aynı tutuş süresi): tümü ${p(AM.all?.d)} [%95: ${p(AM.all?.lo)} … ${p(AM.all?.hi)}]`);
for (const [k, g] of AM.rows) console.log(`  ${g.ok ? "✅" : g.lo > 0 ? "◐" : g.hi < 0 ? "🔴" : "·"} ${k}: ${g.n} fikir · SPY'a göre ${p(g.d)} [%95: ${p(g.lo)} … ${p(g.hi)}] · p ${g.p} · dönem ${(g.pd || []).map(v => (v == null ? "·" : v > 0 ? "+" : "−")).join("")}${g.bad ? " · ⛔ dışlama adayı" : ""}`);
console.log(`  (${AM.rows.length} grup, BH %10 → ✅ ${AM.rows.filter(([, g]) => g.ok).length} · ✅/⛔ = BH + %95 aralık + 3 dönem aynı yön · ◐ = tek başına anlamlı)`);
console.log(`Dağıtım günü varyantları (bilgi; canlı seçim değişmez): ${DA.map(v => `${v.k}: ${v.y.n} ${p(v.y.avg)} ↔ ${v.n.n} ${p(v.n.avg)} (günlerin %${Math.round(v.rate * 100)}'i)`).join(" · ")}`);
console.log(`🧠 Meta-etiket (eğitim ${META_R.ntr} < ${SPLIT_FROM} → son test ${META_R.nte}, 30 gün embargo): ${META_R.why || `üst yarı ${META_R.ny} ${p(META_R.y)} ↔ alt yarı ${p(META_R.n)} · plasebo ${p(META_R.pl)} · p ${META_R.p ?? "?"} · 3 dönem ${(META_R.d || []).map(v => (v == null ? "?" : v ? "✓" : "✗")).join("")} ${META_R.ok ? "✅ → canlı not" : "ℹ"} · en etkili: ${(META_R.top || []).map(([k, w]) => `${k} ${w > 0 ? "+" : ""}${w}`).join(", ")}`}`);
console.log(`🧯 Devre kesici gölgesi (4 ardışık kayıp → 10 işlem yarı boyut · günlük −%3 → ertesi gün giriş yok · işlem başı hesabın %10'u, kaldıraçsız): yıllık ${p(CB_R.base.cagr)} → ${p(CB_R.cb.cagr)} (${CB_R.base.yrs} yıl) · en kötü düşüş ${p(CB_R.base.dd)} → ${p(CB_R.cb.dd)} · getiri/düşüş ${CB_R.base.mar ?? "—"} → ${CB_R.cb.mar ?? "—"} · atlanan ${CB_R.cb.skip} işlem`);
console.log(`📉 Deflated Sharpe (${famSR.length} kural denemesi, %95 = deneme sayısına rağmen gerçek): ${Object.entries(DSR).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k} %${Math.round(v * 100)}`).join(" · ")}`);
await logTrials("vkbf", famSR.length + 3);
if (gistEnabled()) {                                                            // sessiz kalma: veri yoksa / yazılamazsa iş KIRMIZI biter (canlıya ulaşmadı → görünür)
  if (COV.nofetch > 0.1 * syms.length) { console.error(`❌ ${COV.nofetch}/${syms.length} hissede veri gelmedi (> %10) — örnek koşudan koşuya değişir, yazılmadı`); process.exit(1); }
  if (!done.length) { console.error(`❌ Geriye dönük fikir yok (veri: ${Object.keys(R).length}/${syms.length} hisse) — yazılmadı`); process.exit(1); }
  const ok = await saveFiles({ [VKBF_FILE]: out }); console.log(ok ? `Gist'e yazıldı (${(JSON.stringify(out).length / 1e3).toFixed(0)} KB).` : "❌ Gist'e yazılamadı."); if (!ok) process.exit(1);
}
