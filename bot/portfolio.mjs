// 💼 PORTFÖY KATMANI (run.mjs'ten ayrıldı): 🧠 Model 10 · 📊 Trade portföyü · 🎯 Opsiyon motoru + opsiyon karnesi · 🧾 Paper özeti
// · 🗓️ Cuma haftalık özet · 🔔 Model 10 uyarıları · 🔎 /neden. Siteye readMarket/writeMarket ile yazar (piyasa açık da kapalı da).
import { dailyCache, analyze } from "../spot/scan.mjs";
import { esliKiyas } from "./esli.mjs";
import { fetchDaily, valuationQuotes, optionChain, qualityStats, riskFreeRate } from "../data/yahoo.mjs";
import { alpacaEnabled, liveQuotes, optionBars } from "../data/alpaca.mjs";
import { isRegularHours, closeTsOf } from "../data/market.mjs";
import { reportDates } from "../data/nasdaq.mjs";
import { optPaperEnabled, paperBuy, paperClose, paperFill, roundTrips, optRecon, fillStats, optOwners, closeOrphans, vadeSat, occVade, hacimKalan, HACIM_PAY } from "./optpaper.mjs";
import { izleYaz, cikisIsle } from "./optcikis.mjs";
import { ucTest, fmtUc } from "./uctest.mjs";
import { yol, stopKalite, fmtStopK } from "./stopk.mjs";
import { gecikmeOlc, gecOzet, fmtGec } from "./gecikme.mjs";
import { hacimLimitOzet, fmtLimitOzet, hacimKirilim } from "./yeni-ozellik.mjs";
import { kararlar, kararStep, kaynakCarpan, hacimKiyas } from "./karartakvim.mjs";
import { abdHafta, bistHafta, bistOku, kriptoHafta, kriptoOku, caprazKalpAtisi, fmtHakem, bakim, paraNerede } from "./hakem.mjs";
import { watchIdeas, tpStudy, earnWeek, fmtEarnWeek, OW, emRecord, emSettle, emStats } from "./optwatch.mjs";
import { hedgeStudy, fmtHedge, HG } from "./hedge.mjs";
import { league } from "./league.mjs";
import { aimRebalance, aimPaperPerf } from "./aimpaper.mjs";
import { fetchHistory } from "../data/yahoo.mjs";
import { logRets, portRisk } from "./quant.mjs";
import { impliedVol } from "../options/bs.mjs";
import { holdUniverse, weekKey } from "./hold.mjs";
import { shiftDays } from "./model.mjs";
import { isOn } from "./prefs.mjs";
import { aiPick, aiEnabled, aiState } from "./ai.mjs";
import { sendTG } from "./telegram.mjs";
import { readMarket, writeMarket } from "./pazar.mjs";
import { istekEval, readIstek } from "./istek.mjs";
import { paperEnabled, account as paperAccount, positions as paperPositions, paperState, call as paperCall, perfMetrics, mechOk, tierOf, modelLedger, attrOf, bracketOk, bracketLegs, setRiskGate, kullanimLot, safeSell } from "./paper.mjs";
import { riskOff } from "./ta.mjs";
import { aimCandidates, quantPick, mergePick, aimPerf, fmtAim, AIM } from "./aimodel.mjs";
import { addTrade, settleTrade, tradeSummary, HZ } from "./tradebook.mjs";
import { optBest } from "./optbest.mjs";
import { VK, confCalib, elenSum, shadowExits, fearTurn, vkEntryTags, vkBarTags, scaleOut, trailOut, haTrail, vkSplit, vkMerge, vkLive, distRegime, upTo, readRS, VKBF_FILE, vkBfDue, rrOf, effRatio, vkStable, bfDir, bfKey, vkRev, confNote, VK_AUTO } from "./video.mjs";
import { loadFiles, READ_FAILED } from "./state.mjs";
import { ruleOff, gateLive, pending, freshLive, fmtRuleLive, ruleEx, RULE_LBL, ruleBack, fmtRuleBack } from "./kural.mjs";
import { fmtIxSig } from "./ixsig.mjs";
import { VK_RULES } from "./video.mjs";
import { macroLive } from "./rejim2.mjs";
import { ZS, ZS_ALWAYS, zsBars, zsCtx, zsLive, zsTags, zsSplit, flowKind, decayW, kellyFrac, slippage } from "../options/zerosum.mjs";
import { addOpt, settleOpt, realExit, optStats, srcGate, variantChoice, VARS, badStop } from "./optbook.mjs";

const FS = k => (process.env.FORCE_STEPS || "").split(",").includes(k);
const P = x => (x == null ? "—" : `${x >= 0 ? "+" : "−"}%${Math.abs(x * 100).toFixed(1)}`);
// kapanmış emirlerin TAMAMI (500'lük sayfalar, eskiden yeniye; Alpaca tek çağrıda en çok 500) · hata → null
export async function closedOrders(startD, call = paperCall, max = 20) {
  const out = []; let after = startD + "T00:00:00Z";
  for (let i = 0; i < max; i++) {
    const page = await call("GET", `/v2/orders?status=closed&limit=500&nested=true&direction=asc&after=${encodeURIComponent(after)}`).catch(() => null);
    if (!Array.isArray(page)) return out.length ? out : null;
    const ids = new Set(out.map(o => o.id)); out.push(...page.filter(o => !ids.has(o.id)));
    if (page.length < 500) break; after = page.at(-1).submitted_at;
  }
  return out;
}
export const VER = () => ({ sha: (process.env.GITHUB_SHA || "yerel").slice(0, 7), ts: Date.now() });

// Trade portföyüne ekle · opsiyon fikri kaydet (site + opsiyon karnesi). opt: optTxt sonucu { K, exp, prem, iv, occ, ivr, soon, alt, var }
// 🎬 video kuralları: giriş anı etiketleri (bilanço yakın, stop sonrası yeniden giriş, RS ≥ 80, swing profili, yeni siparişler) — mum etiketleri sonuçlandırmada
const earnMap = () => { const o = {}; for (const [d, l] of Object.entries(readMarket().cal?.earn || {})) for (const x of l || []) if (x?.sym && !(o[x.sym] <= d)) o[x.sym] = d; return o; };
export const tb = (st, t) => addTrade((st.tradeBook ||= []), t?.sym ? { ...t, vt: vkEntryTags({ dir: "C", ...t }, { book: st.tradeBook, earn: earnMap(), rs: readRS(), ordersDown: readMarket().orders?.down }) } : t);
// PUT/CALL ek bağlamı (4 kaynak): günlük mum yapısı (ada dönüşü, düşen 200g direnci) + açığa satış oranı (7 gün önbellek) · korku dönüşü (6 saat)
let _fear = { t: 0, v: false };
async function fearNow() { if (Date.now() - _fear.t > 6 * 3600e3) { const v = await fetchDaily("^VIX").catch(() => []); _fear = { t: Date.now(), v: v.length > 60 && fearTurn(v, v.length - 1) }; } return _fear.v; }
async function zsExtra(st, sym) {
  const rows = dailyCache.get(sym) || await fetchDaily(sym).catch(() => null), c = (st.siC ||= {});
  if (!c[sym] || Date.now() - c[sym].t > 7 * 864e5) { const q = await qualityStats(sym).catch(() => null); c[sym] = { t: Date.now(), v: q?.si ?? null }; }
  for (const k of Object.keys(c)) if (Date.now() - c[k].t > 30 * 864e5) delete c[k];
  return { bars: rows?.length > 220 ? zsBars(rows) : null, si: c[sym].v };
}
// 💵 #81 (12-12, kullanıcı kararı): paper sanal para → TÜM karne kaynakları alır (gerçek dolum/fark/kayma verisi birikir) · "kanıt" sayılmaz, ölçümdür
export const PAPER_OK = null;
// 💵 Hacim fikri paper'a: kaynak izinli · OCC var · bugün bu kaynaktan en çok HACIM_PAPER alım · aynı kontrat açıkken yeniden yok
export const HACIM_PAPER = 3;
export const hacimPaperOk = (book, e, today) => !!(e?.occ && paperOkSrc(e.src) && /^Hacim/.test(e.src) && !e.shadow
  && (book || []).filter(o => o !== e && /^Hacim/.test(o.src) && o.pq && o.d === today).length < HACIM_PAPER
  && !(book || []).some(o => o !== e && o.occ === e.occ && o.pq && !o.res));
// 🔁 #104 KARNE ↔ PAPER: ana kaynak başına karne sonucu (gerçek fiyatlı kapananlar) + paper bu kaynağı alıyor mu + kaç kez aldı
export function uzOf(book) {
  const g = {}; for (const o of book || []) { if (o.shadow && !/^Piyango/.test(o.src)) continue; const k = String(o.src || "?").split(" · ")[0]; const x = (g[k] ||= { src: k, n: 0, w: 0, s: 0, pq: 0, pr: 0, ps: 0 });
    if (o.pq) x.pq++; const r = o.rret; if (o.res && isFinite(r)) { x.n++; x.s += r; if (r > 0) x.w++; if (o.pq) { x.pr++; x.ps += r; } } }
  return Object.values(g).map(x => ({ src: x.src, n: x.n, win: x.n ? +(x.w / x.n).toFixed(3) : null, avg: x.n ? +(x.s / x.n).toFixed(4) : null, pq: x.pq, pavg: x.pr ? +(x.ps / x.pr).toFixed(4) : null,
    paper: /^Piyango/.test(x.src) ? "gölge" : /^Hacim/.test(x.src) ? "≤" + HACIM_PAPER + "/gün" : kaynakOk(book, x.src) ? "alır" : "yalnız kayıt" })).sort((a, b) => b.n - a.n).slice(0, 12);
}
export const paperOkSrc = src => !PAPER_OK || PAPER_OK.some(k => String(src || "").startsWith(k));
// 🥇 #107 HACİM ÖNCELİĞİ (kullanıcı 2026-12-21; #81 "tüm kaynaklar alır" kararının yerine): Hacim dışı kaynak paper'a yalnız KENDİ karnesiyle girer (≥ KANIT_N gerçek fiyatlı sonuç, ortalama > 0).
// Kanıtsız kaynak karnede gerçek zincir fiyatıyla ölçülmeye devam eder; fikir ve mesaj aynen sürer. Kanıtlı olanlar da Hacim'in kalan payına dokunmaz (ayir).
export const KANIT_N = 10;
export function kaynakOk(book, src) {
  const k = String(src || "").split(" · ")[0]; if (!paperOkSrc(src)) return false; if (/^Hacim/.test(k)) return true;
  const r = (book || []).filter(o => !o.shadow && o.res && Number.isFinite(o.rret) && String(o.src || "").split(" · ")[0] === k).map(o => o.rret);
  return r.length >= KANIT_N && r.reduce((s, v) => s + v, 0) > 0;
}
// 🛑 #107 HİSSE AL FRENİ: canlı alımlar geçmişteki aynı yaştakilerden ANLAMLI kötüyse (≥ 20 alım, t ≤ −2) paper yeni Hisse AL almaz. Sinyal, mesaj, stop ve satış sürer; fark kapanınca kendiliğinden açılır.
export const hisseFren = e => !!(e?.n >= 20 && e.fark < 0 && e.t != null && e.t <= -2);
export async function oi(st, o, opt = null) {
  const elen = why => { const up = o.dir !== "P", ok = o.stop > 0 && (up ? o.stop < o.S : o.stop > o.S);   // 📓 elenen fikir: sonradan dayanağı yönünde ne yaptı (ölçüm)
    if (o.S > 0) { (st.elen ||= []).push({ why, src: o.src, sym: o.sym, dir: up ? "C" : "P", d: o.d || new Date().toISOString().slice(0, 10), hz: { short: "w", swing: "m", long: "q" }[o.hz] || "m",
      entry: o.S, stop: ok ? o.stop : null, target: o.target > 0 ? o.target : null, res: null }); if (st.elen.length > 300) st.elen.splice(0, st.elen.length - 300); } };
  if (opt?.soon) { elen("bilanço"); return false; }                          // bilanço vadeden önce → opsiyon fikri yok (oynaklık çöküşü)
  if (opt?.sp != null && opt.sp > ZS.SPREAD_MAX) { elen("spread"); opt = null; }   // ♟ spread primin %8'inden geniş → opsiyon fikri yok (kesinti); hisse fikri kalır
  const f = opt?.K ? { K: opt.K, exp: opt.exp, prem: opt.prem, iv: opt.iv, occ: opt.occ ?? null, ivr: opt.ivr ?? null, ivhv: opt.ivhv ?? null, mid: opt.mid ?? null, sp: opt.sp ?? null } : {};
  const why = (o.why || "") + (opt?.ivhv >= 1.2 ? ` · ⚠️ opsiyon gerçekleşen oynaklıktan pahalı (IV/HV ${opt.ivhv})` : "") + (opt?.ivr >= 0.7 ? ` · ⚠️ opsiyon pahalı (IV sırası %${Math.round(opt.ivr * 100)})` : "") + (opt?.var ? ` · karneye göre ${opt.var === "OTM" ? "OTM" : "uzun vade"} kontrat` : "");
  (st.optIdeas ||= []).push({ ts: Date.now(), ...o, ...f, why });
  if (st.optIdeas.length > 120) st.optIdeas.splice(0, st.optIdeas.length - 120);
  if (!f.K) return true;
  const book = (st.optKarne ||= []);
  if (addOpt(book, { ...o, ...f, ...(o.zs ? {} : { zs: zsTags({ ...o, ...f, ts: Date.now(), ...(await zsExtra(st, o.sym)) }, { ...zsCtx(readMarket()), fear: await fearNow() }) }) })) {   // ♟ karne etiketi (ölçüm için; fikri değiştirmez)
    const e = book.at(-1);                                                    // gerçek ölçüm: paper hesapta küçük sabit tutarla al (yalnız ALIM)
    if (optPaperEnabled() && e.occ && kaynakOk(book, e.src)) { const r = await paperBuy(e.occ, e.prem, `ok-${e.sym}-${e.hz}-${e.d}`, null, { ayir: hacimKalan(book, st.paperEq) }).catch(() => null); if (r?.qty) { e.pq = r.qty; e.pid = r.id; if (f.mid) e.mid = f.mid; } }
  }
  // Kontrat türü karşılaştırması (gölge, yalnız ölçülür): ana · OTM · uzun vade — seçilmeyenler gölge olarak yazılır
  if (opt?.alt) for (const [k, suf] of Object.entries(VARS)) {
    if (opt.var === k) continue;
    const a = await opt.alt(k).catch(() => null);
    if (a?.K) addOpt(book, { ...o, src: o.src + suf, K: a.K, exp: a.exp, prem: a.prem, iv: a.iv, occ: a.occ ?? null, ivr: a.ivr ?? null, shadow: true });
  }
  if (opt?.var && opt.base?.K) addOpt(book, { ...o, src: o.src + " · ana", K: opt.base.K, exp: opt.base.exp, prem: opt.base.prem, iv: opt.base.iv, occ: opt.base.occ ?? null, ivr: opt.base.ivr ?? null, shadow: true });
  return true;
}

async function regime(st) {                                                 // risk kapalı mı? (saatte 1 ölç)
  if (st.reg && Date.now() - st.reg.ts < 3600e3) return st.reg.off;
  const spy = dailyCache.get("SPY") || await fetchDaily("SPY").catch(() => []), vix = (await fetchDaily("^VIX").catch(() => [])).at(-1)?.close ?? 0;
  st.reg = { ts: Date.now(), off: spy.length > 200 && vix > 0 ? !!riskOff(spy.map(r => r.close), vix) : false, vix: +vix.toFixed(1) };
  return st.reg.off;
}

// 🧯 #87 paper kuyruk riski (gölge, günde bir): Alpaca paper pozisyonları · beta 120g · opsiyon IV'si anlık fiyattan
// 🔎 #104 EKSİ NAKİT KÖKÜ (günde bir): opsiyon kullanımı/ataması (OPEXC/OPASN/OPEXP) son 90 gün · marjin çarpanı · uzun pozisyon değeri.
// Nakit < 0 iken neden açık yazılır: kullanım/atama varsa vade sonu içsel değerde hisseye dönüşmüş opsiyon; yoksa marjinle alınmış lot.
export function cashWhy(acc, acts = []) {
  const cash = +acc?.cash, lmv = +acc?.long_market_value || 0, eq = +acc?.equity || 0, ex = acts.filter(a => /^OP(EXC|ASN)$/.test(a.activity_type)), xp = acts.filter(a => a.activity_type === "OPEXP");
  const kok = !(cash < 0) ? null : ex.length ? "opsiyon kullanımı/ataması → hisse" : +acc?.multiplier > 1 ? "marjinli alım (çarpan " + acc.multiplier + ")" : "bilinmiyor";
  return { cash: Math.round(cash), lmv: Math.round(lmv), lev: eq > 0 ? +(lmv / eq).toFixed(2) : null, mult: +acc?.multiplier || null, exc: ex.length, exp: xp.length, ornek: ex.slice(-3).map(a => a.symbol), kok };
}
async function cashRoot(st, acc, pos, today) {
  if (st.cashRoot?.d === today && st.cashRoot.acts) return st.cashRoot.v;
  const acts = await paperCall("GET", `/v2/account/activities?activity_types=OPEXC,OPASN,OPEXP&after=${new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10)}&page_size=100`).catch(() => null);
  if (!Array.isArray(acts)) return st.cashRoot?.v ?? null;                    // okunamadı → işaret konmaz, ertesi turda yeniden
  const v = cashWhy(acc, acts); st.cashRoot = { d: today, v, acts: acts.filter(a => a.activity_type === "OPEXC").map(a => ({ activity_type: a.activity_type, symbol: a.symbol, qty: a.qty })) }; return v;
}
// ⏳ #106 seans içinde: (1) bugün vadesi dolan açık opsiyonlar kapanışa 90 dk kala satılır (2) kullanımla hisseye dönmüş sahipsiz lot satılır (günde bir deneme)
async function vadeTemizle(st, acc, pos, today) {
  if (!isRegularHours() || !Array.isArray(pos)) return;
  if (optPaperEnabled() && pos.some(p => p.asset_class === "us_option" && occVade(p.symbol) === today)) {
    const s = await vadeSat(pos, today, (await closeTsOf(today) - Date.now()) / 60e3); for (const occ of s) for (const o of st.optKarne || []) if (o.occ === occ && o.pq) o.pc = 1;
    if (s.length) { st.vadeSatis = { d: today, occ: [...new Set([...(st.vadeSatis?.d === today ? st.vadeSatis.occ : []), ...s])] }; console.log(`[Opsiyon paper] vade günü satış: ${s.join(" ")}`); } }
  if (!paperEnabled()) return;
  await cashRoot(st, acc, pos, today); const lots = {}; for (const [k, p] of Object.entries(st.paper?.pos || {})) lots[k] = (lots[k] || 0) + (+p.qty || 0); for (const l of st.aimPaper?.lots || []) lots[l.sym] = (lots[l.sym] || 0) + (+l.qty || 0);
  for (const x of kullanimLot(pos, st.cashRoot?.acts, lots)) { if (st.kulSat?.[x.sym]?.d === today) continue; const o = await safeSell(x.sym, x.qty, `ex-s-${x.sym}-${today}`.slice(0, 48)); (st.kulSat ||= {})[x.sym] = { d: today, q: o?.qty || 0 }; if (o) console.log(`[paper] kullanımdan gelen ${x.sym} ×${o.qty} satıldı`); }
}
async function paperRisk(st, pos, equity, today) {
  if (st.esD === today && st.esN === (pos || []).length) return st.paperRisk;   // günde bir · pozisyon sayısı değişince yeniden
  const spy = (await fetchHistory("SPY", new Date(Date.now() - 6.2 * 365 * 864e5).toISOString().slice(0, 10)).catch(() => [])).filter(b => b.close > 0), spyR = logRets(spy.map(b => b.close));
  const sm = new Map(spy.map(b => [new Date(b.ts).toISOString().slice(0, 10), b.close])), P = [];
  for (const p of pos || []) { const m = String(p.symbol).match(/^([A-Z.]{1,6})(\d{2})(\d{2})(\d{2})([CP])(\d{8})$/), u = m ? m[1] : p.symbol, px = +p.current_price, qty = +p.qty; if (!(px > 0) || !qty) continue;
    const r = (await fetchDaily(u).catch(() => [])).filter(b => b.close > 0).slice(-121), xs = [], ys = [];
    for (let i = 1; i < r.length; i++) { const d0 = new Date(r[i - 1].ts).toISOString().slice(0, 10), d1 = new Date(r[i].ts).toISOString().slice(0, 10); if (sm.has(d0) && sm.has(d1)) { xs.push(Math.log(sm.get(d1) / sm.get(d0))); ys.push(Math.log(r[i].close / r[i - 1].close)); } }
    const mx = xs.reduce((s, v) => s + v, 0) / (xs.length || 1), my = ys.reduce((s, v) => s + v, 0) / (ys.length || 1), cv = xs.reduce((s, v, i) => s + (v - mx) * (ys[i] - my), 0), vx = xs.reduce((s, v) => s + (v - mx) ** 2, 0), beta = xs.length >= 60 && vx > 0 ? cv / vx : 1;
    if (!m) { P.push({ qty, px, beta }); continue; }
    const S = r.at(-1)?.close, K = +m[6] / 1000, exp = `20${m[2]}-${m[3]}-${m[4]}`, Ty = Math.max(0, (Date.parse(exp + "T20:00:00Z") - Date.now()) / 31536e6), iv = S > 0 ? impliedVol(m[5], px, S, K, Ty, 0.04, 0) : null;
    if (S > 0 && iv > 0) P.push({ qty, px: S, beta, opt: { dir: m[5], K, Ty, iv } }); }
  const k = portRisk(P, spyR, equity); if (k) { k.days = spyR.length; const o = (st.esOver ||= { n: 0 }); if (k.over && o.last !== today) { o.n++; o.last = today; } k.od = o.n; }
  st.esD = today; st.esN = (pos || []).length; st.paperRisk = k; setRiskGate(k); return k;
}
export async function portfolioStep(st, today, mins, all, wd, ideaBooks, UNI, open = false) {
  // st.optBook botun ESKİ opsiyon karnesidir (options/book.mjs) — yeni opsiyon karnesi st.optKarne'de; yanlışlıkla oraya girmiş kayıt varsa taşınır
  if (!st.migStop) {                                                          // yanlış taraftaki stop'la anında kapanan kayıtlar → geçersiz (istatistik dışı)
    for (const o of st.optKarne || []) if (badStop(o.dir, o.S, o.stop)) { if (o.res === "STOP" && o.end === o.d) { o.res = "GEÇERSİZ"; o.ret = o.rret = null; } else if (!o.res) o.stop = null; }
    for (const t of st.tradeBook || []) if (t.stop != null && t.entry > 0 && (t.dir === "P" ? t.stop <= t.entry : t.stop >= t.entry)) { if (!t.res) t.stop = null; else if (t.res === "STOP") t.res = "YOK"; }
    st.migStop = 1;
  }
  if (st.optBook?.some(b => b.hz && !b.id)) { (st.optKarne ||= []).push(...st.optBook.filter(b => b.hz && !b.id)); st.optBook = st.optBook.filter(b => !(b.hz && !b.id)); }
  const px = new Map(all.map(a => [a.sym, a.price])), priceOf = s => px.get(s) ?? dailyCache.get(s)?.at(-1)?.close ?? null;
  const need = [...new Set(["SPY", ...(st.aim?.picks || []).map(p => p.sym), ...(st.tradeBook || []).filter(t => !t.res).map(t => t.sym)])].filter(s => priceOf(s) == null).slice(0, 80);
  for (let i = 0; i < need.length; i += 10) await Promise.all(need.slice(i, i + 10).map(s => fetchDaily(s).then(r => { if (r?.length) px.set(s, r.at(-1).close); }).catch(() => null)));
  const spyNow = priceOf("SPY");
  // 🧠 Model 10: ilk kez hemen; sonra her hafta ilk işlem günü 10:00 NY sonrası
  if (st.aim && st.aim.by !== "ai" && !aiEnabled()) st.aim.aiErr = "ANTHROPIC_API_KEY tanımlı değil";   // nicel olmasının nedeni görünsün
  const aiRetry = st.aim && st.aim.by !== "ai" && !st.aim.aiTried && aiEnabled();          // nicel kurulmuş eski portföy → bir kez yapay zekâyla
  const fullish = !!process.env.SYMBOLS || all.length >= Math.min(600, (UNI.symbols?.length || 0) * 0.5);          // kısmi taramada (evrenin bir parçası) model kurulmaz
  if (fullish && (!st.aim || aiRetry || (st.aim.wk !== weekKey(today) && mins >= 600 && wd !== "Sat" && wd !== "Sun")) && isOn(st.prefs, "model10")) {
    const pool = holdUniverse(UNI, 300).filter(s => px.has(s)), vq = pool.length ? await valuationQuotes(pool).catch(() => ({})) : {};
    const rows = all.filter(a => vq[a.sym]).map(a => ({ sym: a.sym, sec: UNI.meta?.[a.sym]?.sec || null, price: a.price, mom12: a.mom12, a200: a.a200, fpe: vq[a.sym].fpe, epsF: vq[a.sym].epsF, epsCY: vq[a.sym].epsCY }));
    const cands = aimCandidates(rows), top = cands.slice(0, AIM.POOL);
    if (top.length >= AIM.N) {
      aiState.lastErr = null;
      const mp = aiEnabled() ? mergePick(await aiPick(top).catch(() => null), top, cands) : null, by = mp ? "ai" : "quant";
      const pick = mp?.picks || quantPick(cands).map(x => ({ sym: x.sym, why: null }));
      const aiErr = mp ? null : !aiEnabled() ? "ANTHROPIC_API_KEY tanımlı değil" : aiState.lastErr || "geçerli seçim gelmedi";
      const prev = st.aim ? aimPerf(st.aim, priceOf, spyNow) : null;
      if (prev) { (st.aimHist ||= []).push({ d: st.aim.d, ...prev }); if (st.aimHist.length > 520) st.aimHist.shift(); }
      const C = Object.fromEntries(cands.map(x => [x.sym, x]));
      // hafta sonu kurulursa o haftaya sayılır (Pazartesi yeniden kurulmaz)
      st.aim = { d: today, wk: weekKey(wd === "Sun" || wd === "Sat" ? shiftDays(today, wd === "Sat" ? 2 : 1) : today), by, aiTried: true, aiErr, spy0: spyNow, al: {},
        picks: pick.map(p => ({ sym: p.sym, px0: C[p.sym].price, fpe: C[p.sym].fpe, gr: +C[p.sym].gr.toFixed(4), why: p.why })) };
      for (const p of st.aim.picks) tb(st, { hz: "q", src: "Model 10", sym: p.sym, d: today, entry: p.px0 });
      await sendTG(fmtAim(st.aim, null, prev), { panel: "model" });
      const pl = await aimRebalance(st, st.aim.picks, priceOf, today, new Set(Object.keys(st.paper?.pos || {}))).catch(e => (console.error("[Model 10 paper]", e?.message || e), []));
      if (pl.length) await sendTG(["🧾 MODEL 10 · PAPER HESAP (gerçek emir, sanal para)", ...pl].join("\n"), { panel: "model" });
      console.log(`[Model 10] ${by} · ${st.aim.picks.map(p => p.sym).join(" ")}`);
    }
  }
  if (st.vkBf?.dist?.best) VK.DIST_N = st.vkBf.dist.best;                    // dağıtım günü eşiği geriye dönük ölçümden (5/6/7)
  if (st.tbDay !== today) {                                                   // trade portföyü + opsiyon karnesi: günde 1 sonuçlandır
    const rowsOf = async s => dailyCache.get(s) || await fetchDaily(s).catch(() => null);
    const spyR = await rowsOf("SPY"), vixR = await rowsOf("^VIX"), qqqR = await rowsOf("QQQ"), macR = await macroLive().catch(() => null);
    for (const t of (st.tradeBook || []).filter(x => !x.res)) { const r = await rowsOf(t.sym); if (!r) continue;
      if (t.vt && !t.vb && upTo(r, t.d) >= 0) { t.vt = [...new Set([...t.vt, ...vkBarTags(t, r, spyR, vixR, qqqR, macR)])]; t.vb = 1; }     // girişin kapanışına kadarki veriyle (ileriye bakmaz)
      if (settleTrade(t, r, today) && t.res && t.res !== "YOK" && t.vt) { t.ret3 = scaleOut(t, r); t.ret4 = trailOut(t, r); t.ret5 = haTrail(t, r); } }   // gölgeler: kademeli kâr (ret3) · ATR iz süren stop (ret4) — ret2 tradebook'un ölçülen çıkışıdır
    for (const o of (st.optKarne || []).filter(x => !x.res)) { const r = await rowsOf(o.sym); if (r) settleOpt(o, r, today); }
    if (st.rretMig !== 1) { for (const o of st.optKarne || []) if (o.res) { const late = o.rret != null && o.ret !== o.rret && !o.rk;   // 🎯 BİR KEZ: sonraki günün zincirinden yazılmış 'gerçek' değer geçersiz · vadede kapananlar kesin içsel değerle
        if (late) { o.rret = null; o.pc = 1; } const g = o.rret == null && o.Sx > 0 && o.end ? realExit({ ...o, mk: null }, o.res, o.end >= o.exp ? o.exp : o.end, o.Sx) : null; if (g) { o.rret = g.r; o.rk = g.k; } }
      st.rretMig = 1; }
    let nx = 0; for (const t of (st.tradeBook || []).filter(x => x.res && x.res !== "YOK" && x.vt && x.dir !== "P" && (x.sx === undefined || (x.sx && !("ls" in x.sx))))) {   // #90: eski kayıtlara yeni gölge (ls) bir kez eklenir   // gölge çıkışlar (25 iş günü dolunca bir kez)
      if (++nx > 60) break; const r = await rowsOf(t.sym); if (!r) continue; const s = shadowExits(t, r); if (s) t.sx = s; }
    for (const e of (st.elen || []).filter(x => !x.res)) { const r = await rowsOf(e.sym); if (r) settleTrade(e, r, today); }   // elenen fikirler: sonradan ne yaptı
    st.tbDay = today;
  }
  // 🎓 BİR KEZ (kendi bayrağı): etiketsiz eski kayıtlara ileriye bakmayan etiket (girişte ölçülemeyenler vx) · ret2'yi ezmiş eski gölgeyi düzelt
  if (st.vkMig !== 2) { const rowsOf = async s => dailyCache.get(s) || await fetchDaily(s).catch(() => null), spyR = await rowsOf("SPY"), B = st.tradeBook || [];
    for (const t of B.filter(x => x.dir !== "P")) { const done = t.res && t.res !== "YOK";
      if (!t.vt) { const r = await rowsOf(t.sym); if (!r || upTo(r, t.d) < 60) continue;
        t.vt = [...new Set([...vkEntryTags(t, { book: B.filter(b => b.end && b.end <= t.d) }), ...vkBarTags(t, r, spyR)])]; t.vb = 1; t.vx = ["bilonce", "rs80", "swing", "pmi", "sektorrs"];
        if (done) { t.ret3 = scaleOut(t, r); t.ret4 = trailOut(t, r); t.ret5 = haTrail(t, r); } }
      else if (done && t.ret4 === undefined) { const r = await rowsOf(t.sym); if (!r) continue; const keep = { ...t };
        t.res = null; if (!settleTrade(t, r, today)) Object.assign(t, keep); t.ret3 = scaleOut(t, r); t.ret4 = trailOut(t, r); t.ret5 = haTrail(t, r); } }
    st.vkMig = 2; }
  if (st.vkMig === 2) { const B = st.tradeBook || [];                          // 🎓 BİR KEZ: BIST'ten rr3 (R:R ≥ 3) + verim (Kaufman ER) eski kayıtlara, ileriye bakmadan (giriş günü)
    for (const t of B.filter(x => x.vt && x.dir !== "P")) { if (rrOf(t) >= VK.RR && !t.vt.includes("rr3")) t.vt.push("rr3");
      const r = dailyCache.get(t.sym) || await fetchDaily(t.sym).catch(() => null), i = r ? upTo(r, t.d) : -1;
      if (i >= 60) { if (effRatio(r, i) >= VK.ER_MIN && !t.vt.includes("verim")) t.vt.push("verim"); } else (t.vx ||= []).includes("verim") || t.vx.push("verim"); }
    st.vkMig = 3; }
  if (vkBfDue(st, today, Date.now())) { st.vkBfTry = Date.now();                    // geriye dönük ölçüm (haftalık) · yoksa saatte bir yeniden dener
    const f = await loadFiles([VKBF_FILE]).catch(() => READ_FAILED); st.vkBfSt = f === READ_FAILED ? "okunamadı" : f[VKBF_FILE]?.split ? "ok" : f[VKBF_FILE]?.d ? "bölme yok" : "dosya yok";   // cd: neden yok
    if (st.vkBfSt === "ok") { const nb = f[VKBF_FILE]; if (st.vkBf?.split && bfKey(st.vkBf) !== bfKey(nb)) st.vkBfPrev = { key: bfKey(st.vkBf), dir: bfDir(st.vkBf) };   // önceki koşunun yönleri (tutarlılık kapısı)
      st.vkBf = nb; st.vkBfD = today; } }
  if (st.vkRegD !== today) { const s = dailyCache.get("SPY") || await fetchDaily("SPY").catch(() => null); if (s?.length > 30) { st.vkReg = distRegime(s, s.length - 1); st.vkRegD = today; } }   // 🎓 SPY dağıtım günü rejimi (günde bir)
  await aimAlerts(st, priceOf, today).catch(e => console.error("[Model uyarı]", e?.message || e));
  if (open) await optionsLive(st, today, mins).catch(e => console.error("[Opsiyon izleme]", e?.message || e));
  // 🛡️ Ucuz koruma testi: haftada bir (SPY + VIX 1993'ten), piyasa açık ya da kapalı — sonuç sitede ve /opsiyonlar'da
  if (!st.hedge || st.hedge.wk !== weekKey(today)) {
    let h = null; try { h = hedgeStudy(await fetchHistory("SPY").catch(() => []), await fetchHistory("^VIX").catch(() => [])); } catch (e) { console.error("[Koruma testi]", e?.message || e); }
    if (h?.all) st.hedge = { wk: weekKey(today), ts: Date.now(), ...h };
  }
  { const ss = optStats(st.optKarne || []).src;                                   // karneye göre daha iyi kontrat türü (OTM / uzun vade) seçimi
    st.optVar = Object.fromEntries(Object.keys(ss).filter(k => !Object.values(VARS).some(v => k.endsWith(v)) && !k.endsWith(" · ana")).map(k => [k, variantChoice(ss, k)]).filter(([, v]) => v)); }
  let paper = null;
  const pinfo = { key: alpacaEnabled(), auto: paperEnabled(), err: null, ts: Date.now() };          // site: anahtar var mı / hesap okunuyor mu (değer yok)
  if (alpacaEnabled()) {
    const [acc, pos] = await Promise.all([paperAccount().catch(() => null), paperPositions().catch(() => [])]);
    if (!acc) pinfo.err = String(paperState.lastErr || "hesap okunamadı").replace(/[^\w .:/()-]/g, "").slice(0, 80);
    if (acc) {
      if (st.paperMD !== today) {                                              // 📏 günde bir: varlık geçmişi → faiz üstü, Sharpe, Sortino, düşüş, ROC
        const h = await paperCall("GET", "/v2/account/portfolio/history?period=6M&timeframe=1D").catch(() => null), U = (st.paperUse ||= []);
        if (!U.length || U.at(-1)[0] !== today) U.push([today, Math.max(0, +acc.long_market_value || 0)]); if (U.length > 130) U.splice(0, U.length - 130);
        const rf = await riskFreeRate().catch(() => 0.04), use = U.reduce((s, x) => s + x[1], 0) / U.length;
        if (h?.equity?.length) { st.paperM = perfMetrics(h.equity, rf, use); st.paperMD = today; } }
      if (st.paperRD !== today || !st.optRec?.by || Object.values(st.optRec.by).some(g => !g.cum) || st.optRec.fill == null || Object.values(st.paperR || {}).some(g => !g.cum)) {   /* yeni alan: ilk turda hesaplansın */                                              // 📒 gerçekleşen defter: günde bir (kendi bayrağı — metrik bayrağına bağlı değil)
        const od = await closedOrders(st.paper?.start?.d || today);   // sayfalı: tek 500'lük çekiş (eskiden yeniye) yeni emirleri kesiyordu → dolum/karne eşleşmesi eksik
        if (Array.isArray(od)) { st.paperR = modelLedger(od); st.optRec = { ...optRecon(roundTrips(od).trips, st.optKarne || [], ideaBooks?.fast?.ideas || []), fill: fillStats(od) }; st.paperRD = today; } }   // açık K/Z her turda aşağıda
      const aimS = new Set((st.aimPaper?.lots || []).map(l => l.sym)), U0 = modelLedger([], pos, aimS);
      st.paperL = Object.fromEntries([...new Set([...Object.keys(st.paperR || {}), ...Object.keys(U0)])].map(k => [k, { ...(st.paperR?.[k] || { n: 0, win: 0, pnl: 0, ret: null }), unreal: U0[k]?.unreal ?? 0 }]));
      { const ao = await paperCall("GET", `/v2/orders?status=all&limit=500&nested=true&after=${encodeURIComponent(new Date(Date.now() - 40 * 864e5).toISOString())}`).catch(() => null);   // 🧷 braket uyumu: ana emrin bacakları ('held' stop açık listede yok)
        if (Array.isArray(ao)) { const hs = Object.keys(st.paper?.pos || {}).filter(s => (pos || []).some(p => p.symbol === s)), L = s => bracketLegs(ao, s);
          st.paperBk = { n: hs.length, ok: hs.filter(s => bracketOk(s, L(s))).length, st: hs.filter(s => L(s).some(o => +o.stop_price > 0)).length, tp: hs.filter(s => L(s).some(o => +o.limit_price > 0)).length }; } }   // tanı: stop / hedef ayrı
      const mu = (st.paperMu ||= { n: 0, ok: 0 });                                // ⚙️ dolum kayması: her Hisse AL paper pozisyonu bir kez
      for (const p of pos || []) { const q = st.paper?.pos?.[p.symbol]; if (q && q.mu == null) { q.mu = mechOk(q.px, +p.avg_entry_price) ? 1 : 0; mu.n++; mu.ok += q.mu; } }
      let sahip = []; if (Array.isArray(pos)) {                                // 🧹 fikri biten ama satılamamış opsiyon → her seans yeniden dene; kayıtsız olan yalnız görünür
        sahip = optOwners(pos, { karne: st.optKarne || [], fast: ideaBooks?.fast?.ideas || [], exits: ideaBooks?.fast?.exits || {}, earn: st.earn?.open || [] });
        if (optPaperEnabled()) { const ok = await closeOrphans(sahip, (st.yetim ||= {}), today, { acik: isRegularHours(), hata: () => paperState.lastErr }).catch(() => []); if (ok.length) console.log(`[Opsiyon paper] yetim satış: ${ok.join(" ")}`); } }
      st.paperEq = Math.round(+acc.equity) || null;                            // 💵 #106 Hacim payı hesabı için
      await vadeTemizle(st, acc, pos, today).catch(e => console.error("[vade]", e?.message || e));
      paper = { ts: Date.now(), para: paraNerede(pos, +acc.equity, +acc.cash, hacimKalan(st.optKarne, +acc.equity), HACIM_PAY, today), yetim: { izleniyor: sahip.filter(o => o.durum === "izleniyor").length, bitti: sahip.filter(o => o.durum === "bitti").map(o => ({ ...o, ...(st.yetim?.[o.occ] || {}) })), kayitsiz: sahip.filter(o => o.durum === "kayitsiz").map(o => o.occ) }, equity: +acc.equity, cash: +acc.cash, day: +acc.equity - +acc.last_equity, m: st.paperM || null, mu, tier: (st.paperTier = tierOf(st)), led: st.paperL || null, attr: st.paperL ? attrOf(st.paperL, st.optRec) : null, mc: st.paperL ? Object.fromEntries(Object.entries(st.paperL).filter(([, g]) => g.cum?.length).map(([k, g]) => [k, g.cum])) : null, rec: st.optRec || null, bk: st.paperBk || null,
        pos: (pos || []).slice(0, 30).map(p => ({ sym: p.symbol, avg: +p.avg_entry_price, px: +p.current_price, plp: +p.unrealized_plpc, opt: p.asset_class === "us_option" })),
        risk: await paperRisk(st, pos, +acc.equity, today).catch(() => null), nakit: await cashRoot(st, acc, pos, today).catch(() => null) };
      if (st.paperWk?.wk !== weekKey(today)) st.paperWk = { wk: weekKey(today), eq: paper.equity };
    }
  }
  const ok = { ...optStats(st.optKarne || []), tp: tpStudy(st.optKarne || []), sg: srcGate(st.optKarne || []), var: st.optVar || {}, uz: uzOf(st.optKarne || []), uc: ucTest(st.optKarne || []) }, off = await regime(st).catch(() => false), perf = st.aim ? aimPerf(st.aim, priceOf, spyNow) : null;
  const mk = Object.fromEntries((st.optKarne || []).filter(o => !o.res && !o.shadow && o.mk).map(o => [o.sym + o.dir + o.hz, o.mk]));
  // ♟ SIFIR TOPLAM: kural karnesi (etiketli ↔ etiketsiz) → canlı kurallar · kaynak aşınması · kaynak Kelly · günlük GEX / P/C / çarpıklık günlüğü
  const fsplit = zsSplit((ideaBooks.fast?.ideas || []).filter(x => x.res && x.r != null && Date.now() - x.ts < 90 * 864e5).map(x => ({ zs: x.zs, v: x.r, t: x.ts })), 1);   // ani hareket: R cinsinden
  for (const r of ruleBack(st, [(st.optKarne || []).filter(o => o.res && !o.shadow && o.rret != null).map(o => ({ tags: o.zs, v: o.rret, d: o.end || o.d })),   // ↩️ canlı geri alma: opsiyon (gerçek fiyat) · ani hareket (R) · trade defteri (%)
      (ideaBooks.fast?.ideas || []).filter(x => x.res && x.r != null).map(x => ({ tags: x.zs, v: x.r, d: new Date(x.ts).toISOString().slice(0, 10) })),
      (st.tradeBook || []).filter(t => t.res && t.res !== "YOK" && t.ret != null).map(t => ({ tags: t.vt, v: t.ret, d: t.end || t.d }))], today))
    await sendTG(fmtRuleBack(r), { panel: "kural" }).catch(e => console.error("[Kural]", e?.message || e));
  const M0 = readMarket(), rOff = ruleOff(st), zsRaw = zsLive(fsplit, 0.2, zsLive(ok.zsb)), zsLiveSet = gateLive(zsRaw, st, ZS_ALWAYS), zsPend = pending(zsRaw, st, ZS_ALWAYS), vkAuto = new Set([...VK_AUTO].filter(k => !rOff.has(k))), vkPendOf = r => pending(r, st, vkAuto), decay = {};   // canlı = kanıt + onayın (/kural KOD ac) · ⛔ kapat düşürür
  for (const src of new Set((st.optKarne || []).filter(o => o.res && !o.shadow).map(o => o.src))) { const w = decayW((st.optKarne || []).filter(o => o.src === src && o.res && !o.shadow).map(o => ({ ts: Date.parse(o.d), v: o.rret }))); if (w < 1) decay[src] = w; }
  const kel = Object.fromEntries(Object.entries(ok.src || {}).map(([k, v]) => [k, kellyFrac(v)]).filter(([, f]) => f != null));
  if (M0.idxp?.SPY && mins >= 15 * 60 + 30) { const L = (st.zsLog ||= []), e = { d: today, gs: M0.idxp.SPY.gs ?? null, gq: M0.idxp.QQQ?.gs ?? null, pc: M0.idxp.SPY.pc ?? null, sk: M0.idxp.SPY.skew ?? null };
    if (L.at(-1)?.d === today) L[L.length - 1] = e; else L.push(e); if (L.length > 400) L.splice(0, L.length - 400); }
  if (st.vkBf?.yas && st.esli?.d !== today && isRegularHours() === false) { const e = await esliKiyas(st.tradeBook, st.vkBf.yas, today, async s => dailyCache.get(s) || await fetchDaily(s).catch(() => null),
    async (s, r) => (await analyze(s, { daily: r.slice(-300) }))?.pick ?? "YOK").catch(e => (console.error("[esli]", e?.message || e), null)); if (e) st.esli = e; }   // 🔬 #106 günde bir, seans dışında
  if ((st.stopKD !== today || (st.stopK?.n >= 5 && st.stopK.mae === 0 && st.stopK.mfe === 0)) && isRegularHours() === false) { const X = []; for (const t of (st.tradeBook || []).filter(t => t.src === "Hisse AL" && t.res && t.res !== "YOK" && t.end && t.end < today)) {   // 🎯 #107 stop kalitesi: günde bir, seans dışında (eski zehirli 0/0 kaydı yenilenir)
      const r = (dailyCache.get(t.sym) || await fetchDaily(t.sym).catch(() => null) || []).filter(b => b.close > 0 && new Date(b.ts).toISOString().slice(0, 10) < today); X.push(yol({ ...t, k: t.res === "STOP" ? "stop" : "diger" }, r)); }
    st.stopK = stopKalite(X); st.stopKD = today; }
  if (alpacaEnabled() && Date.now() - (st.gecTs || 0) > 3600e3) { st.gecTs = Date.now(); const n = await gecikmeOlc(st.optKarne, { bars: optionBars, today }).catch(e => (console.error("[gecikme]", e?.message || e), 0)); if (n) console.log(`[gecikme] ${n} fikir gerçek opsiyon fiyatıyla ölçüldü`); }   // ⏱ #108 saatte bir
  if (mins >= 965 && mins <= 1140) await kararStep(st, today, m => sendTG(m)).catch(e => console.error("[karar]", e?.message || e));   // 🗓 #108
  await bakimStep(st, today, mins, wd, pinfo.err).catch(e => console.error("[bakım]", e?.message || e));
  const vkL = vkSplit(st.tradeBook, 180, Date.now(), st.vkBf?.to || ""), vkK = vkMerge(vkL, st.vkBf), vkRaw0 = vkLive(vkK.split), vkRaw = vkStable(vkRaw0, st.vkBf, st.vkBfPrev), vkPub = { ...vkK, wait: [...vkRaw0].filter(k => !vkRaw.has(k)), rev: vkRev(vkK.split), ...(st.vkBf?.split ? {} : { bfSt: st.vkBfSt || "denenmedi" }), lv: Object.fromEntries(Object.entries(vkL.split).map(([k, s]) => [k, [s.y.n, s.y.avg, s.n.n, s.n.avg]])), live: [...gateLive(vkRaw, st, vkAuto)], pend: vkPendOf(vkRaw), off: [...rOff], ex: ruleEx((st.tradeBook || []).filter(t => t.res && t.res !== "YOK" && t.vt), Object.keys(VK_RULES), t => t.vt), reg: st.vkReg || null, meta: st.vkBf?.meta?.ok ? { ok: true, keys: st.vkBf.meta.keys, w: st.vkBf.meta.w, b: st.vkBf.meta.b, thr: st.vkBf.meta.thr } : null, cb: st.vkBf?.cb || null, dsr: st.vkBf?.dsr || null, ts: Date.now() };
  // 🔔 CANLIYA ALMA: ilk kez kanıtlanan kural bir kez SORULUR — canlıya yalnız onayınla (/kural KOD ac)
  for (const [k, s] of [...freshLive(st, new Set(zsPend)).map(k => [k, ok.zsb?.[k] || fsplit?.[k]]), ...freshLive(st, new Set(vkPub.pend)).map(k => [k, vkK.split[k]])])
    await sendTG(fmtRuleLive(k, s), { panel: "kural", keep: true, buttons: [[{ text: "✅ Canlıya al", data: `/kural ${k} ac` }, { text: "⛔ Alma", data: `/kural ${k} kapat` }]] }).catch(e => console.error("[Kural]", e?.message || e));
  for (const k of [...vkRaw].filter(k => vkAuto.has(k) && !(st.liveSeen || []).includes(k))) {   // otomatik canlı: bir kez bilgi ver
    st.liveSeen = [...(st.liveSeen || []), k];
    await sendTG(`⚡ Kural kendiliğinden canlıya geçti (önceden onaylı)\n${RULE_LBL[k] || k} — etiketli ${vkK.split[k]?.y?.n ?? 0} ↔ etiketsiz ${vkK.split[k]?.n?.n ?? 0} · kapı + çoklu deneme + iki ölçüm geçti\nHisse AL mesajında ℹ notu olarak görünür · /kural ${k} kapat ile düşer`, { panel: "kural", keep: true }).catch(e => console.error("[Kural]", e?.message || e));
  }
  const zsPub = { live: [...zsLiveSet], pend: zsPend, off: [...rOff], ex: ruleEx((st.optKarne || []).filter(o => o.res && !o.shadow && o.zs), Object.keys(ok.zsb || {}), o => o.zs, o => o.rret), split: ok.zsb, fsplit, decay, kel, log: (st.zsLog || []).slice(-30), ts: Date.now() };
  if (perf) aimEqPoint(st, today, perf);
  const aimPaper = await aimPaperPerf(st, priceOf).catch(() => null);
  writeMarket({ ver: VER(), istek: istekEval(readIstek(), M0), league: league({ tradeBook: st.tradeBook, optKarne: st.optKarne, fast: ideaBooks.fast?.ideas || [], morning: st.morning?.book || [] }),
    aim: st.aim ? { ...st.aim, perf, hist: (st.aimHist || []).slice(-26), eq: (st.aimEq || []).slice(-800), ...(aimPaper ? { paper: aimPaper } : {}) } : null,
    trades: tradeSummary(st.tradeBook || [], priceOf), optk: ok, reg: st.reg ? { off: st.reg.off, vix: st.reg.vix } : null,
    esli: st.esli || null, fren: hisseFren(st.esli), hpay: kaynakCarpan(st.paperR?.hisse), gec: gecOzet(st.optKarne), lim: hacimLimitOzet(st.optKarne), hkr: hacimKirilim(st.optKarne, ideaBooks?.fast?.ideas || []), kiyas: hacimKiyas(st.optKarne), karar: kararlar(st).map(({ id, ...k }) => ({ ...k, d: st.kararS?.[id] || null })), stopk: st.stopK || null, calib: { lv: confCalib(st.tradeBook || []), bf: st.vkBf?.calib || null }, elen: elenSum(st.elen || []),
    opts: withMarks(optBest({ fast: ideaBooks.fast?.ideas || [], exits: ideaBooks.fast?.exits || {}, morning: st.morning?.book || [], ideas: st.optIdeas || [],
      learn: ok.src, secOf: s => UNI.meta?.[s]?.sec || null, off, zs: { ctx: { ...zsCtx(M0, mins), decay }, live: zsLiveSet } }, Date.now(), today), mk), zs: zsPub, vk: vkPub,
    ...(st.earnW ? { earnw: st.earnW } : {}),
    ...(st.hedge ? { hedge: { pass: st.hedge.pass, calm: st.hedge.calm, all: st.hedge.all, periods: st.hedge.periods, from: st.hedge.from, ts: st.hedge.ts, vix: st.reg?.vix ?? null, calmNow: (st.reg?.vix ?? 99) < HG.CALM, th: HG.CALM } } : {}),
    pinfo, ...(paper ? { paper } : {}) });
  await weeklySummary(st, today, mins, wd, priceOf, spyNow, paper).catch(e => console.error("[Haftalık özet]", e?.message || e));
}

// Model 10 getiri eğrisi: [gün, model $, SPY $] — 10.000$ başlangıç; kapanmış haftalar zincirlenir, bu hafta güncel getiriyle (günde 1 nokta, son değer)
export function aimEqPoint(st, today, perf) {
  const h = st.aimHist || [], m = h.reduce((x, z) => x * (1 + z.ret), 1e4) * (1 + perf.ret), s = h.reduce((x, z) => x * (1 + (z.spy ?? 0)), 1e4) * (1 + (perf.spy ?? 0));
  const pt = [today, +m.toFixed(2), +s.toFixed(2)], a = (st.aimEq ||= []);
  if (a.at(-1)?.[0] === today) a[a.length - 1] = pt; else a.push(pt);
  if (a.length > 800) a.splice(0, a.length - 800);
}
// Açık fikirlerin güncel (gerçek zincir) değeri sitedeki fikir kartlarına
export function withMarks(b, mk) {
  for (const k of ["intra", "idx", "swing", "long"]) for (const x of b[k] || []) { const m = mk[x.sym + (x.dir === "P" ? "P" : "C") + k]; if (m) x.mk = m; }
  return b;
}
// Seans içi opsiyon işleri (~15 dk): gerçek fiyatla izleme + çıkış asistanı · 15 dk hacim listesini ölçüme al · günde 1 bilanço haftası
async function optionsLive(st, today, mins) {
  if (cikisIsle(st.optKarne)) st.owTs = 0;                                        // ⚡ #107 hızlı döngünün sattıkları → fikir hemen kapanır
  izleYaz(st.optKarne);
  if (!st.owTs || Date.now() - st.owTs >= OW.EVERY_MS) {
    st.owTs = Date.now();
    const spyG = dailyCache.get("SPY") || await fetchDaily("SPY").catch(() => []), kalanDk = (await closeTsOf(today) - Date.now()) / 60e3;
    const lines = await watchIdeas(st.optKarne || [], today, { sonDk: kalanDk, seansNo: d0 => spyG.filter(b => { const g = new Date(b.ts).toISOString().slice(0, 10); return b.close > 0 && g > d0 && g < today; }).length + 1, chain: optionChain, paperClose, live: async syms => Object.fromEntries(Object.entries(await liveQuotes(syms).catch(() => ({}))).map(([k, v]) => [k, v.price])) });
    if (lines.length && isOn(st.prefs, "ouyari")) await sendTG(["👁️ OPSİYON FİKİR UYARILARI", ...lines].join("\n"), { panel: "ouyari" });
    // 15 dk opsiyon hacmi listesi → karneye (5 işlem günü): ⚡ işaretinin gerçekten işe yarayıp yaramadığı ayrıca ölçülür
    // ♟ KAYMA: paper dolum fiyatı ↔ fikir anındaki orta fiyat (piyasa yapıcının kesintisi) → karne
    for (const e of (st.optKarne || []).filter(o => o.pid && o.mid > 0 && o.slip == null).slice(-20)) { const fp = await paperFill(e.pid).catch(() => null); if (fp > 0) { e.fill = fp; e.slip = slippage(fp, e.mid); } }
    const of = readMarket().oflow;
    if (of?.rows?.length && of.ts > (st.ofIngest || 0)) {
      st.ofIngest = of.ts;
      for (const x of of.rows) {
        const fk = flowKind({ dte: Math.round((Date.parse(x.exp) - Date.parse(today)) / 864e5), K: x.K, S: x.px, vol: x.vol }), z = zsTags({ sym: x.sym, dir: x.dir, hz: "short", exp: x.exp, d0: today, fk, sp: x.spr ?? null }, zsCtx(readMarket()));
        if (x.iv > 0 && !x.wide && addOpt((st.optKarne ||= []), { src: x.newPos ? "Hacim ⚡" : "Hacim", hz: "short", sym: x.sym, dir: x.dir, d: today, S: x.px, K: x.K, exp: x.exp, prem: x.prem, iv: x.iv, occ: x.occ, target: x.target, stop: x.stop, zs: z, sp: x.spr ?? null, bid: x.bid ?? null, ask: x.ask ?? null, mid: x.mid ?? null })) {
          const e = st.optKarne.at(-1); e.ts = of.ts;                                        // 💵 #104: karnenin en iyi kaynağı paper'da hiç alınmıyordu (yalnız oi() yolu alıyordu) → günde HACIM_PAPER adede kadar
          if (hacimPaperOk(st.optKarne, e, today) && optPaperEnabled()) { const r = await paperBuy(e.occ, e.prem, `hc-${e.sym}-${e.dir}-${today}`, null, { pay: hacimKalan(st.optKarne, st.paperEq) }).catch(() => null); if (r?.qty) { e.pq = r.qty; e.pid = r.id; } }
        }
        const l = x.lotto;                                                     // piyango opsiyonu: önerilmez, "satıcının bölgesi" ne kadar kaybettiriyor ölçülür
        if (l?.iv > 0) addOpt(st.optKarne, { src: "Piyango (uzak, ucuz, ≤1 gün)", hz: "short", sym: x.sym, dir: x.dir, d: today, S: x.px, K: l.K, exp: l.exp, prem: l.prem, iv: l.iv, occ: l.occ, target: x.target, stop: x.stop, shadow: true });
      }
    }
  }
  const vixNow = st.reg?.vix ?? null;
  if (st.hedge?.pass && vixNow > 0 && vixNow < HG.CALM && mins >= 600 && st.hedgeAl !== weekKey(today) && isOn(st.prefs, "koruma")) {
    st.hedgeAl = weekKey(today); await sendTG(fmtHedge(st.hedge, vixNow, null), { panel: "koruma" });
  }
  if ((st.ewDay !== today || !st.emBook) && mins >= 630 && isOn(st.prefs, "bilhafta")) {   // emBook: 12-11 eklendi (günlük kapı kuralı)
    st.ewDay = today;
    const { readSignals } = await import("./optflow.mjs");
    const rows = await earnWeek(readSignals(), today, { chain: optionChain, reportDates, daily: async s => dailyCache.get(s) || fetchDaily(s) }).catch(e => (console.error("[Bilanço haftası]", e?.message || e), null));
    console.log(`[Bilanço haftası] ${rows ? rows.length + " hisse" : "hesaplanamadı"}`);
    st.emBook = await emSettle(emRecord(st.emBook || [], rows || [], today), today, async s => dailyCache.get(s) || fetchDaily(s)).catch(() => st.emBook || []);
    const em = emStats(st.emBook);
    if (rows) { st.earnW = { ts: Date.now(), d: today, rows, em }; const t = fmtEarnWeek(rows, em); if (t) await sendTG(t, { panel: "bilhafta" }); }
  }
}
// 🔔 Model 10: hisse girişten −%8 düştüyse ya da bilançosu 3 gün içindeyse (hisse başına bir kez)
export function aimAlertLines(aim, priceOf, earn = {}, today) {
  const L = [];
  aim.al ||= {};
  for (const p of aim.picks || []) {
    const n = priceOf(p.sym), r = n > 0 && p.px0 > 0 ? n / p.px0 - 1 : null, f = aim.al[p.sym] || "";
    if (r != null && r <= -0.08 && !f.includes("d")) { aim.al[p.sym] = f + "d"; L.push(`📉 ${p.sym} girişten ${P(r)} ($${p.px0.toFixed(2)} → $${n.toFixed(2)}) — haftalık yenilemede yeniden değerlendirilir`); }
    const ed = Object.entries(earn).find(([d, l]) => l?.some(x => x.sym === p.sym) && d >= today && (Date.parse(d) - Date.parse(today)) / 864e5 <= 3);
    if (ed && !(aim.al[p.sym] || "").includes("e")) { aim.al[p.sym] = (aim.al[p.sym] || "") + "e"; const t = ed[1].find(x => x.sym === p.sym)?.time;
      L.push(`💼 ${p.sym} bilanço ${ed[0].slice(8, 10)}.${ed[0].slice(5, 7)}${t === "bmo" ? " açılış öncesi" : t === "amc" ? " kapanış sonrası" : ""} — sert hareket olabilir`); }
  }
  return L;
}
async function aimAlerts(st, priceOf, today) {
  if (!st.aim?.picks?.length || !isOn(st.prefs, "model10")) return;
  const L = aimAlertLines(st.aim, priceOf, readMarket().cal?.earn || {}, today);
  if (L.length) await sendTG(["🔔 MODEL 10 UYARI", ...L].join("\n"), { panel: "model" });
}

// 🗓️ Cuma kapanış sonrası tek mesaj: Model 10 · Trade · Opsiyon karnesi · Paper (SPY'a karşı)
export function fmtWeekly({ aim, perf, trades, optk, paper, paperWk, today }) {
  const wk = Object.values(trades || {}).filter(t => t?.lab), L = [`🗓️ HAFTALIK ÖZET · ${today.slice(8, 10)}.${today.slice(5, 7)}`];
  if (aim && perf) L.push(`🧠 Model 10: ${P(perf.ret)} · SPY ${P(perf.spy)}${perf.spy != null ? ` · fark ${P(perf.ret - perf.spy)}` : ""}`);
  const closedWk = (trades?.week || []);
  L.push(`📊 Trade: bu hafta kapanan ${closedWk.length}${closedWk.length ? ` · kazanan %${Math.round(closedWk.filter(x => x.ret > 0).length / closedWk.length * 100)} · ort ${P(closedWk.reduce((s, x) => s + x.ret, 0) / closedWk.length)}` : ""} · açık ${wk.reduce((s, t) => s + t.open.length, 0)}`);
  L.push(optk?.all?.n ? `🎯 Opsiyon karnesi (90 gün): ${optk.all.n} fikir · kazanan %${Math.round(optk.all.win * 100)} · ort ${P(optk.all.avg)}` : `🎯 Opsiyon karnesi: henüz kapanan yok (açık ${optk?.open ?? 0})`);
  if (paper) L.push(`🧾 Paper: sanal bakiye $${Math.round(paper.equity).toLocaleString("en-US")}${paperWk?.eq ? ` · bu hafta ${P(paper.equity / paperWk.eq - 1)}` : ""}`);
  return L.join("\n");
}
// Haftalık özete: eğitim/sıfır toplam canlı ve kapalı kurallar + endeks sinyalleri
function weekExtra(st, M) {
  const live = [...(M.vk?.live || []), ...(M.zs?.live || []).filter(k => k !== "spread")], off = st.ruleOff || [], ix = fmtIxSig(M, true);
  return ["", `🎓 Canlı kurallar: ${live.length ? live.map(k => RULE_LBL[k] || k).join(", ") : "yok (ölçülüyor)"}${off.length ? ` · ⛔ kapattıkların: ${off.map(k => RULE_LBL[k] || k).join(", ")}` : ""}`, ...(ix ? ["", ix] : [])].join("\n");
}
// 🔧 #107 BAKIM: haftada bir (Pazartesi seansta), yalnız kendiliğinden düzelmeyen eskime varsa
async function bakimStep(st, today, mins, wd, paperErr) {
  if (!st.hbAt || Date.now() - st.hbAt > 216e5) {
    st.hbAt = Date.now();
    const [bp, kp] = await Promise.all([bistOku(), kriptoOku()]);
    const kalp = caprazKalpAtisi([{ ad: "kriptoIQ", ts: kp?.t, maxSaat: 6 }, { ad: "bistIQ", ts: bp?.lastRunAt || (bp?.equityLog?.at(-1)?.d ? Date.parse(bp.equityLog.at(-1).d + "T15:00:00Z") : 0), maxSaat: 72 }], Date.now());
    if (kalp.length) await sendTG(["💓 ÇAPRAZ KALP ATIŞI", ...kalp.map(x => "• " + x.metin)].join("\n"));
  }
  if (wd !== "Mon" || mins < 600 || mins > 960 || st.bakimD === today) return;
  const L = bakim(st, today, { paperErr }); if (!L.length || await sendTG(["🔧 BAKIM GEREKİYOR", ...L.map(x => "• " + x)].join("\n"))) st.bakimD = today;
}
async function weeklySummary(st, today, mins, wd, priceOf, spyNow, paper) {
  if (!FS("haftaozet") && (wd !== "Fri" || mins < 965 || mins > 1140 || st.wsumDay === today)) return;
  if (!isOn(st.prefs, "haftaozet")) return;
  st.wsumDay = today;
  const trades = tradeSummary(st.tradeBook || [], priceOf);
  trades.week = (st.tradeBook || []).filter(t => t.res && t.res !== "YOK" && t.ret != null && t.end && t.end > shiftDays(today, -7)).map(t => ({ ret: t.ret }));
  const [bp, kp] = await Promise.all([bistOku(), kriptoOku()]), spyD = (dailyCache.get("SPY") || await fetchDaily("SPY").catch(() => [])).filter(b => b.close > 0), spy = spyD.length > 5 ? spyD.at(-1).close / spyD.at(-6).close - 1 : null;
  const hk = fmtHakem({ paper, paperWk: st.paperWk, spy, a: abdHafta(st, today), b: bistHafta(bp, st.hakem, today), k: kriptoHafta(kp, today) }), olc = [fmtUc(ucTest(st.optKarne || [])), fmtGec(gecOzet(st.optKarne)), fmtLimitOzet(hacimLimitOzet(st.optKarne)), fmtStopK(st.stopK)].filter(Boolean);
  if (bp?.intEarned != null) st.hakem = { d: today, faiz: bp.intEarned };
  await sendTG(fmtWeekly({ aim: st.aim, perf: st.aim ? aimPerf(st.aim, priceOf, spyNow) : null, trades, optk: optStats(st.optKarne || []), paper, paperWk: st.paperWk, today }) + weekExtra(st, readMarket()) + "\n" + hk + (olc.length ? "\n" + olc.join("\n") : ""), { panel: "haftaozet" });
}

// 🔎 /neden SEMBOL — botun bu hisse hakkındaki görüşü tek mesajda
export function nedenText(st, sym, a, M = {}) {
  const L = [`🔎 ${sym} — botun görüşü`];
  if (a) {
    L.push(`Sinyal: ${a.signal === "AL" ? "🟢 AL" : a.signal === "SAT" ? "🔴 SAT" : "⚪ NÖTR"}${a.confidence ? ` (güven ${a.confidence}${confNote(a.confidence, M?.calib?.bf)})` : ""} · fiyat $${a.price}`);
    L.push(`Trend: 200g ort. ${a.a200 == null ? "—" : a.a200 >= 0 ? `üstünde (${P(a.a200)})` : `altında (${P(a.a200)})`} · 12 ay ${P(a.mom12)} · SPY'a göre 60 gün ${a.rs60 >= 0 ? "+" : "−"}${Math.abs(a.rs60)} puan`);
    L.push(`RSI ${a.rsi ?? "—"} · ADX ${a.adx ?? "—"}${a.htf ? ` · haftalık ${a.htf === "YUKARI" ? "yukarı" : a.htf === "ASAGI" ? "aşağı" : "yatay"}` : ""}${a.hi52 ? ` · 52 haftalık zirvenin %${Math.round(a.hi52 * 100)} seviyesinde` : ""}`);
    if (a.waitReasons?.length) L.push(`Bekleme nedeni: ${a.waitReasons.slice(0, 2).join(" · ")}`);
  } else L.push("Veri alınamadı.");
  const m = st.aim?.picks?.find(p => p.sym === sym);
  if (m) L.push(`🧠 Model 10'da (${st.aim.d}, giriş $${m.px0.toFixed(2)})`);   // 🛡 #96: AI gerekçesi gösterilmez (doğrulanamaz)
  for (const t of (st.tradeBook || []).filter(t => t.sym === sym && !t.res)) L.push(`📊 Trade: ${HZ[t.hz]?.lab} · ${t.src} · giriş ${t.entry}${t.target ? ` · hedef ${t.target}` : ""}${t.stop ? ` · stop ${t.stop}` : ""}`);
  const ops = Object.values(M.opts || {}).flat().filter(z => z?.sym === sym);
  for (const z of ops.slice(0, 3)) L.push(`🎯 ${z.dir === "P" ? "PUT" : "CALL"}${z.contract ? " " + z.contract : ""} — ${z.why}`);
  if (st.watch?.[sym]) L.push("👁️ Takipte");
  if (!m && !ops.length && !(st.tradeBook || []).some(t => t.sym === sym && !t.res)) L.push("Model 10'da, trade portföyünde ve açık opsiyon fikirlerinde yok.");
  return L.join("\n");
}
