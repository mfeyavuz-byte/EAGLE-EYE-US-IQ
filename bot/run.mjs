#!/usr/bin/env node
// EAGLE-EYE US IQ — spot tarama + opsiyon öneri motoru → Telegram.
// GitHub Actions'ta seans boyunca ~10 dk'da bir çalışır; durum Gist'te (Node 22 ESM).
//
// Çıkış kodları: 0 = tamam · 3 = piyasa kapalı (workflow döngüsü durur) · 1 = hata
// Ortam: TG_TOKEN TG_CHAT GH_GIST_TOKEN GIST_ID [ALPACA_KEY_ID ALPACA_SECRET_KEY]
//        DRY_RUN=1 (Telegram'a gönderme) · FORCE=1 (piyasa kapalıyken de tara) · SYMBOLS=AAPL,MSFT (alt küme)
//        OPT_FORCE=1 (opsiyon fikirlerini saat beklemeden üret) · IV_FORCE=1 (IV geçmişi kaydını zorla)
//        MARK_FORCE=1 (karnedeki açık fikirleri saat beklemeden değerle)
import { scanAll, analyze, spyReturn60, loadUniverse, dailyCache, CFG, setMomCuts } from "../spot/scan.mjs";
import { logSignals, score, fmtSpotReport, checkExits, fmtExits, tradingDays, HOLD_DAYS } from "./spotbook.mjs";
import { addWatch, removeWatch, checkWatch, fmtWatch } from "./watch.mjs";
import { paperEnabled, runPaper, paperSummary, tierOf, account as paperAccount, paperState, setRiskGate } from "./paper.mjs";
import { liveQuotes, alpacaEnabled, news, isTradingDay } from "../data/alpaca.mjs";
import { isMarketOpen, isRegularHours, nyDate, nyParts, fmtTR, sessionOf, closeTsOf, nyTs, sonKapanis } from "../data/market.mjs";
import { riskFreeRate, fetchDaily, fetchHistory, optionChain, quoteNow, valuationQuotes, qualityStats, premarketQuotes, fetchChart, etfHoldings } from "../data/yahoo.mjs";
import { loadFG, fgLabel } from "../spot/feargreed.mjs";
import { chainAlive } from "./ghlimit.mjs";
import { brCompact, brMA, fmtBr, BRK_FILE, brPut } from "./breakout.mjs";
// aynı mum dizisi için tek hazırlık (tarama satırında taOf + brOf)
const prepMemo = new WeakMap(), prepOf = r => { let P = prepMemo.get(r); if (!P) { P = prep(r); prepMemo.set(r, P); } return P; };
import { gapShStep } from "./gapsh.mjs";
import { buildMorning, settleMorning, fmtMorningBook, MORNING, pickTenor, favLine } from "./morning.mjs";
import { loadFiles, saveFiles, READ_FAILED, gistEnabled, STATE_FILE, IVHIST_FILE, trimState } from "./state.mjs";
import { sendTG, sendPhoto, fetchCommands, writeFav, botUsername, setMenuApp, setTgSade } from "./telegram.mjs";
import { league, fmtLeague } from "./league.mjs";
import { PED_FILE } from "../research/ped.mjs";
import { SETUPS_FILE, setupTeOk, setupsSum } from "./setuplive.mjs";
import { REB_FILE } from "./rebstudy.mjs";
import { kanitRows, fmtKanit, kanitTag, rebOk, measTag, KANIT } from "./kanit.mjs";
import { chartUrl, chartsEnabled } from "./chart.mjs";
import { aiComments, aiItem, AI_MODEL, aiEnabled, aiState, CANLI_YAS_DK } from "./ai.mjs";
import { GUVENLI, ESLESTI, maxYasKurali } from "./ai-koruma.mjs";   // 🛡 #96 kanıta dayalı AI koruması
import { kararOzet, kararlar } from "./karartakvim.mjs";
import { hesapKomut, gunlukEkle, gunlukKarne, sabahBrifing, kararButonlari, kararAksiyon, kiyasKomut, kaymaKarne } from "./yeni-ozellik.mjs";
// AI yorumu için veri yaşı sınırı yalnız seans içinde tanımlı (dataHealth kuralı); dışında null → yorum gösterilmez
const aiVeri = (st, ts) => ({ ts, maxYasMs: maxYasKurali({ seansAcik: isRegularHours(), sonKapanisMs: sonKapanis() }), bayat: st?.data?.problem || null });
const aiGuvenli = () => `🧠 ${GUVENLI}${aiState.lastErr ? ` Neden: ${aiState.lastErr}` : ""}`;
import { analyzeOptions, OCFG, setEdges } from "../options/engine.mjs";
import { calibrate, fmtCalib } from "./calib.mjs";
import { initModel, stepModel, equity, fmtModel, dueReports, prevMonthEnd, prevQuarterEnd, shiftDays, MCFG, periodStats } from "./model.mjs";
import { rankValue, pickValue, initValue, rebalanceValue, snapValue, fmtValueTrades, fmtValue, VCFG, secKey } from "./value.mjs";
import { initOptModel, queue, enterPending, markAndExit, fmtOptModel, fmtOptTrades } from "./optmodel.mjs";
import { runEtf, fmtEtfBook, fmtEtfState, ETF_OPT } from "./etf.mjs";
import { etfState, ETFS_FAST } from "../spot/etfsignal.mjs";
import { loadChain } from "../options/chain.mjs";
import { fmtAnalysis, fmtDailyIdeas } from "../options/format.mjs";
import { histOf, snapshot } from "../options/ivhist.mjs";
import { addIdeas, settle, stats, fmtStats, markBook, fmtClosed } from "../options/book.mjs";
import { pathToFileURL } from "node:url";
import { macroEvents, fmtMacroDay, fmtMacroTomorrow } from "./macro.mjs";
import { IDEA_FILES, fmtIdeaReport } from "./ideabook.mjs";
import { rankEdge, fmtSectors, weakQuality, SECTOR_ETF } from "./edge.mjs";
import { newsSentiment, newsTag, headlineScore } from "./news.mjs";
import { EVX, peadAt, parabAt, nfailAt, evxOk, fmtEvx } from "./evx.mjs";
import { otopsi, fmtOto } from "./otopsi.mjs";
import { kararRows, fmtKarar, KARAR_FILES } from "./karar.mjs";
import { BTR, btrMarket } from "./btrapor.mjs";
import { KON, CELLS as KON_CELLS, konChoose } from "./kontrat.mjs";
import { logRets, garch11, garchVol, effBets, fmtBets, RISK, fmtRisk } from "./quant.mjs";
import { liveAudit, freshPrice } from "./liveaudit.mjs";
import { paperOptReport, paperBuy, paperClose, paperQty, paperUnwind, warnPaperFail, paperTrips, PAPER_SRC, hacimKalan } from "./optpaper.mjs";
import { tuneAll, fmtTune, TUNE_FILE } from "./tune.mjs";
import { buildEarnings, straddleValue, fmtEarnBook, ER, earnDay } from "./earnings.mjs";
import { reboundSignal, fmtRebound, REB } from "./rebound.mjs";
import { PREFS_FILE, isOn, applyPrefCmd, applyAcctCmd, prefsButtons } from "./prefs.mjs";
import { parseBuy, checkPos, fmtPositions } from "./mypos.mjs";
import { pmMovers, fmtPmMovers, fmtEod, pmKarne } from "./daily.mjs";
import { HOLD_FILE, HOLD, holdUniverse, indicators, holdPick, pickList, fmtHold, weekKey } from "./hold.mjs";
import { TA_FILE, prep, taSignals, wmaArr, wmaEvent, fmtTa, fmtWma, tfMatch, sectorLead20, settleTa, fmtTaBook, riskOff, TA_LABEL, WMA_LABEL } from "./ta.mjs";
import { keyState, pausedList, keyLabel } from "./guard.mjs";
import { writeTaKarne, writeTaRecent, publishPanel, panelEnabled } from "./panel.mjs";
import { SCAN_FILE, buildScanRows } from "./scanpub.mjs";
import { ZS, zsCtx, zsLiveOf, vrpHigh, fmtZsKarne } from "../options/zerosum.mjs";
import { ruleCmd, autoOk } from "./kural.mjs";
import { breadthAt, rsScore, rsRank, secTop, swingProfile, writeRS, readRS, vkEntryTags, vkBarTags, vkNote, ordersDown, parseFredCsv, fmtVkKarne, confNote } from "./video.mjs";
import { ixSignals, IXSIG_FILE, fmtIxSig } from "./ixsig.mjs";
import { ltState, LT_LAB } from "./x10.mjs";
import { IXQ, ixWeekly, X10, COMMOD, commodSyms, homeList, commodTrend, commodCorr, EM_CORR, sigChanges, fundRow, EMTIA_FILE } from "./terminal.mjs";
import { fmtAim } from "./aimodel.mjs";
import { tradeSummary, fmtTrades } from "./tradebook.mjs";
import { optBest, fmtOptBest } from "./optbest.mjs";
import { optStats, fmtOptKarne, ivRank, srcGate } from "./optbook.mjs";
import { hvC2C } from "../options/vol.mjs";
// Trade portföyü (tb) + opsiyon fikri/karnesi (oi) + Model 10 + site yazımı → bot/portfolio.mjs. hz: intra|d3|w|m|q · ohz: intra|idx|swing|long
import { kaynakCarpan } from "./karartakvim.mjs";
import { tb, oi, portfolioStep, nedenText, fmtWeekly, withMarks, hisseFren } from "./portfolio.mjs";
import { tpStudy, chainSnap } from "./optwatch.mjs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { evalList, fmtDegerle } from "./degerle.mjs";
import { intraPublish } from "./intraday.mjs";
import { hourlyStep } from "./hourly.mjs";
import { extStep } from "./extpx.mjs";
import { fetchHeadlines } from "./headlines.mjs";
import { writeSignals } from "./optflow.mjs";
import { beat } from "./health.mjs";
// Site "1G": bugünün 5 dk mumları (seans içinde ~10 dk'da bir, kapanıştan sonra son kez) — pc: dünkü kapanış
const ihStep = (st, force = false) => hourlyStep(st, [...new Set(["SPY", "QQQ", "IWM", ...SYMS])], { force }).then(ok => { if (st.ihDiag) writeMarket({ ihDiag: st.ihDiag }); return ok; }).catch(e => (console.error("[1S]", e?.message || e), false));   // ⏱ #31 1H/1A saatlik
// 1G: bot/intra5.mjs seansta 5 dk'da bir aynı dosyaları yazar → ortak zaman damgası + sembol/önceki kapanış listesi RUNNER_TEMP/eagle_intra.json
const INTRA_F = (process.env.RUNNER_TEMP || "/tmp") + "/eagle_intra.json";
const intraStep = async (st, today, force = false) => {
  const syms = [...new Set([...SYMS, "SPY", "QQQ", "IWM"])], t0 = nyTs(today, 9, 30), pcOf = s => dailyCache.get(s)?.filter(r => nyParts(new Date(r.ts)).date < today).at(-1)?.close ?? null;
  let F = null; try { F = JSON.parse(readFileSync(INTRA_F, "utf8")); } catch {}
  if (F?.d === today && F.ts > (st.intraTs || 0)) st.intraTs = F.ts;
  const ok = await intraPublish(st, syms, t0, today, pcOf, { force }).catch(e => (console.error("[1G]", e?.message || e), false));
  try { writeFileSync(INTRA_F, JSON.stringify({ d: today, t0, syms, pc: Object.fromEntries(syms.map(s => [s, pcOf(s)]).filter(([, v]) => v > 0)), ts: st.intraTs || 0 })); } catch {}
  return ok;
};
import { existsSync as reqExists, readFileSync as reqRead, readFileSync, writeFileSync } from "node:fs";
// Dış liste değerlendirmesi (/degerle ve requests/degerle.json): motor analizi + ileri F/K + büyüme beklentisi
const degerleRun = async (st, syms, title, ctx) => fmtDegerle(await evalList(syms, {
  analyze: async s => analyze(s, { live: null, spyRet60: (await ctx.spy()).ret60 }), valuation: valuationQuotes, inAim: s => !!st.aim?.picks?.some(p => p.sym === s) }), title);
// Tek seferlik istek (depoya konan liste): id başına bir kez çalışır, sonuç Telegram + telefon bildirimi + site bildirim kutusu
async function degerleRequest(st, ctx) {
  const f = new URL("../requests/degerle.json", import.meta.url);
  if (!reqExists(f)) return duyuruRequest(st);
  let r = null; try { r = JSON.parse(reqRead(f, "utf8")); } catch { return duyuruRequest(st); }
  if (!r?.id || !r.syms?.length || (st.reqDone ||= {})[r.id]) return duyuruRequest(st);
  const txt = await degerleRun(st, r.syms, r.title || "", ctx);
  if (await sendTG(txt, { panel: "analiz" })) { st.reqDone[r.id] = Date.now(); console.log(`[Değerle] ${r.id} gönderildi (${r.syms.length} hisse)`); }
  return duyuruRequest(st);
}
// Tek seferlik duyuru (requests/duyuru.json: { id, text }) → Telegram + telefon + site bildirim kutusu
async function duyuruRequest(st) {
  const f = new URL("../requests/duyuru.json", import.meta.url);
  if (!reqExists(f)) return;
  let r = null; try { r = JSON.parse(reqRead(f, "utf8")); } catch { return; }
  if (!r?.id || !r.text || (st.reqDone ||= {})[r.id]) return;
  if (await sendTG(r.text, { panel: "duyuru", keep: true })) { st.reqDone[r.id] = Date.now(); console.log(`[Duyuru] ${r.id} gönderildi`); }
}
import { genVapid, parseSubCode, writePushLocal, readPushLocal, sendPush, pushResTxt, pushStatus, mergePushLog, pushWeek } from "./webpush.mjs";
import { verdictGroups, fmtVerdict, myStats, isBotIdea } from "./verdict.mjs";
import { VIX_FILE, vixConds, vixCall, fmtVix } from "./vix.mjs";
import { VIXBW, VIXH, vixHalf, vixBwDue, vixEndDue, fmtVixBw, SEC, secFeat, secPass, fmtSec } from "./vixbw.mjs";
import { macroLive, kalshiLine } from "./rejim2.mjs";
import { metaScore } from "./metalabel.mjs";
import { RADAR_FILE, RADAR_SYMS, radarAt, fmtRadar } from "./radar.mjs";
import { THEMES, THEME_FILE, themeTable, fmtThemes, writeMarket, readMarket, movers, unusualLegs, topFlow, fmtFlow, parseClusterBuys, insPageOk, fhInsiders, insiderFilter, fmtInsiders, settleInsider, insiderStat, fmtCalendar } from "./pazar.mjs";
// RİSK RADARI (tamamlanmış günler): göstergeler + ölçümde güvenilir çıkanlardan alarm varsa ⚠️
export async function radarLine(today) {
  const f = await loadFiles([RADAR_FILE]).catch(() => READ_FAILED), stats = f === READ_FAILED ? null : f[RADAR_FILE];
  const d = r => nyParts(new Date(r.ts)).date, raw = Object.fromEntries(await Promise.all(RADAR_SYMS.map(async s => [s, (await fetchDaily(s).catch(() => [])).filter(r => d(r) < today)])));
  const dates = raw.SPY.map(d);
  if (dates.length < 45) return null;
  const S = Object.fromEntries(RADAR_SYMS.map(s => { const m = new Map(raw[s].map(r => [d(r), r.close])); return [s, dates.map(x => m.get(x) ?? null)]; }));
  return fmtRadar(radarAt(S, dates.length - 1), stats);
}
// VIX'in 2–3 günlük olası yönü (tamamlanmış günler) — yalnız research/vix.mjs testini geçen koşullarla
export async function vixLine(today) {
  const f = await loadFiles([VIX_FILE]).catch(() => READ_FAILED), stats = f === READ_FAILED ? null : f[VIX_FILE]?.stats;
  const done = rows => (rows || []).filter(r => nyParts(new Date(r.ts)).date < today);
  const vx = done(await fetchDaily("^VIX").catch(() => [])), v3r = done(await fetchDaily("^VIX3M").catch(() => []));
  if (vx.length < 50) return null;
  const m3 = new Map(v3r.map(r => [nyParts(new Date(r.ts)).date, r.close])), c = vx.map(r => r.close), v3 = vx.map(r => m3.get(nyParts(new Date(r.ts)).date) ?? null);
  return fmtVix(c.at(-1), vixCall(vixConds(c, v3, c.length - 1), stats));
}
let CUR_FAST = [], CUR_EXITS = {}, IVS = null;                                           // IVS: IV geçmişi (IV sırası için)                                                       // o anki gün içi defter (/aldim bot fikri mi?)
import { earningsOn, reportDates } from "../data/nasdaq.mjs";
// Haftalık rapor eki: sanal opsiyon hesabı (gerçek dolumlar, 7 gün) + eşik ayarı durumu
async function weeklyIdeaExtras(st) {
  const pr = await paperOptReport(7).catch(() => null);
  return (pr ? "\n" + pr : "") + (st.tune ? "\n" + fmtTune(st.tune) : "") + "\n" + fmtEarnBook(st.earn?.closed);
}
const spyIr120 = () => { const s = dailyCache.get("SPY") || []; return s.length > 121 ? s.at(-1).close / s.at(-121).close - 1 : 0; };
async function reboundStep(st, today, all) {
  const cands = [];
  for (const a of all || []) {
    if (!a || !(a.dollarVol >= CFG.MIN_DVOL) || a.price < 10) continue;
    const rows = dailyCache.get(a.sym), sig = rows && reboundSignal(rows, { deep: 2 });
    if (sig) cands.push({ sym: a.sym, ...sig, mom: !!holdPick("MOM", rows, indicators(rows), rows.length - 1, spyIr120()) });
  }
  cands.sort((x, y) => (y.mom - x.mom) || (x.rsi2 - y.rsi2));               // kesişim: momentum liderleri önce
  const out = [], r = await riskFreeRate().catch(() => 0.04);
  st.qual ||= {};
  for (const c of cands.slice(0, 20)) {
    if (out.length >= REB.MAX_LIST) break;
    let q = st.qual[c.sym]?.q;
    if (!q) { q = await qualityStats(c.sym).catch(() => null); if (q) st.qual[c.sym] = { t: Date.now(), q: { margin: q.margin, roe: q.roe, fcf: q.fcf, de: q.de } }; }
    if (weakQuality(q) !== false) continue;                                  // zarar eden / nakit yakan / aşırı borçlu ya da veri yok → ele
    const o = await pickOpt(st, "Dönüş", c.sym, "C", r, 10, 30, 18, today);
    if (o.soon) continue;                                                     // bilanço 5 gün içinde → dönüş fikri verilmez
    out.push({ ...c, contract: o.txt, opt: o });
  }
  st.rebDay = today;
  const txt = kanitTag(measTag(fmtRebound(out), rebOk(readMarket().reb)), st, "donus");   // haftalık ölçüm düşerse ℹ                      // ✅ kanıt karnesi bozulma derse başlık düşer (#79)
  if (txt && await sendTG(txt, { panel: "donus" })) for (const x of out) {
    tb(st, { hz: "d3", src: "Dönüş", sym: x.sym, d: today, entry: x.close, target: x.target, stop: x.stop });
    await oi(st, { src: "Dönüş", hz: "swing", sym: x.sym, dir: "C", contract: x.contract, S: x.close, target: x.target, stop: x.stop, why: x.mom ? "aşırı satım dönüşü + momentum lideri" : "aşırı satım dönüşü", score: x.mom ? 1.2 : 1.0, d: today }, x.opt);
  }
  console.log(`[Dönüş] aday ${cands.length} · kaliteli ${out.length}`);
}
// 🌡️ VIX TERS YAPI → ENDEKS CALL (#85): research/etfdeep.mjs ok iken, tamamlanmış gün VIX ≥ VIX3M → SPY/QQQ/IWM CALL fikri (ilk gün + sürerse ≤ 7 günde bir)
// #93 onay kapısı: ölçüm bayrakları yalnız onaylı (ONAYLI ∪ /kural ac − kapat) ailede kalır · dayanak geçtiyse ve onaysızsa kısa vade de devreye girmez
// #95 kısa vade sonradan seçildi (3 vadeden biri) → haftalık yeniden ölçümde SÜREKLİLİK: son ≤ 3 ölçümün hepsi geçmeli; bir ✗ → 3 art arda geçişe kadar kapalı
export const vixKRec = (st, r) => { if (!r?.d) return; const h = (st.vixK ||= []); if (h.at(-1)?.d !== r.d) { h.push({ d: r.d, ok: !!r.opt?.["kısa"]?.ok }); if (h.length > 8) h.splice(0, h.length - 8); } };
export const vixKOk = h => { const t = (h || []).slice(-3); return t.length > 0 && t.every(x => x.ok) && (t.length === 3 || (h || []).every(x => x.ok)); };
export const vixGate = (r, st) => (!r ? r : { ...r, ok: !!r.ok && autoOk(st, "vixher"), okB: !!r.okB && autoOk(st, "vixbitti"), kN: (st.vixK || []).length,
  opt: r.ok || !autoOk(st, "vixkisa") || !vixKOk(st.vixK) ? { ...(r.opt || {}), "kısa": null } : r.opt });
async function vixBwStep(st, today) {
  st.vbwDay = today;
  const f = await loadFiles([VIXBW.FILE]).catch(() => READ_FAILED), raw = f === READ_FAILED ? null : f[VIXBW.FILE]; vixKRec(st, raw); const res = vixGate(raw, st);
  if (!res?.ok && !res?.okB && !vixHalf(res)) return;
  const done = rows => (rows || []).filter(r => nyParts(new Date(r.ts)).date < today);
  const vx = done(await fetchDaily("^VIX").catch(() => [])), v3r = done(await fetchDaily("^VIX3M").catch(() => []));
  if (vx.length < 50) return;
  const m3 = new Map(v3r.map(r => [nyParts(new Date(r.ts)).date, r.close])), c = vx.map(r => r.close), v3 = vx.map(r => m3.get(nyParts(new Date(r.ts)).date) ?? null), n = c.length - 1;
  const bw = vixConds(c, v3, n).includes("BACKWARD"), bw0 = vixConds(c, v3, n - 1).includes("BACKWARD"), end = vixEndDue(bw, bw0, res);
  if (!end && !vixBwDue(bw, bw0, st.vbwSent, today, res)) return;
  const r = await riskFreeRate().catch(() => 0.04), list = [];
  for (const sym of VIXBW.SYMS) {
    const d = done(await fetchDaily(sym).catch(() => [])); if (d.length < 20) continue;
    const atr = d.slice(-14).reduce((s, b, k) => { const pc = d[d.length - 15 + k].close; return s + Math.max(b.high - b.low, Math.abs(b.high - pc), Math.abs(b.low - pc)); }, 0) / 14, S = d.at(-1).close;
    const hf = !end && vixHalf(res), o = hf ? await pickOpt(st, "VIX ters yapı", sym, "C", r, VIXH.CFG.lo, VIXH.CFG.hi, VIXH.CFG.t, today) : await pickOpt(st, "VIX ters yapı", sym, "C", r, 20, 45, 30, today);
    list.push({ sym, S, stop: +(S - VIXBW.STOP_ATR * atr).toFixed(2), contract: o.txt, opt: o });
  }
  if (list.length && await sendTG([fmtVixBw(c[n], v3[n], list, res, end), await betsLine(list.map(x => ({ sym: x.sym, dir: "C" }))).catch(() => null)].filter(Boolean).join("\n"), { panel: "fikir" })) {
    st.vbwSent = today;
    for (const x of list) await oi(st, { src: "VIX ters yapı", hz: "swing", sym: x.sym, dir: "C", contract: x.contract, S: x.S, target: null, stop: x.stop, why: end ? "VIX ters yapı bitti → endeks CALL" : vixHalf(res) ? "VIX ters yapı → endeks CALL (yarım boyut, kısa vade)" : "VIX ters yapı (panik bölgesi) → endeks CALL", score: 1.2, d: today }, x.opt);
  }
}
// 📰 HİSSE OLAY SİNYALLERİ (#86): PEAD CALL · parabolik PUT · haber tepkisi ters — yalnız research/evx.mjs kararı ok olan tür · günde bir 15:45 NY (ölçüm: o günün kapanışı)
async function evxStep(st, today, all) {
  st.evxDay = today;
  const f = await loadFiles([EVX.FILE]).catch(() => READ_FAILED); if (f === READ_FAILED) return;
  const res = f[EVX.FILE], on = ["pead", "parab", "nfail"].filter(k => evxOk(res, k) && autoOk(st, "ev" + k)); if (!on.length) return;
  const isToday = b => b && nyParts(new Date(b.ts)).date === today, spy = dailyCache.get("SPY") || await fetchDaily("SPY").catch(() => []), sj = spy.length - 1;
  const spyD = isToday(spy[sj]) ? spy[sj].close / spy[sj - 1].close - 1 : null, out = { pead: [], parab: [], nfail: [] }, movers = [];
  const atr = (r, i) => { let s = 0; for (let k = i - 13; k <= i; k++) s += Math.max(r[k].high - r[k].low, Math.abs(r[k].high - r[k - 1].close), Math.abs(r[k].low - r[k - 1].close)); return s / 14; };
  for (const a of all || []) { if (!a || !(a.dollarVol >= CFG.MIN_DVOL) || a.price < 10) continue;
    const r = dailyCache.get(a.sym), i = r ? r.length - 1 : -1; if (i < 210 || !isToday(r[i])) continue;
    if (on.includes("pead") && peadAt(r, i)) out.pead.push({ sym: a.sym, dir: "C", S: r[i].close, stop: +(r[i].close - 2 * atr(r, i)).toFixed(2), dv: a.dollarVol });
    if (on.includes("parab") && parabAt(r, i)) out.parab.push({ sym: a.sym, dir: "P", S: r[i].close, stop: +(r[i].close + 2 * atr(r, i)).toFixed(2), dv: a.dollarVol });
    if (on.includes("nfail") && spyD != null) { const rel = r[i].close / r[i - 1].close - 1 - spyD; if (Math.abs(rel) >= EVX.NF_R) movers.push({ a, r, i, rel }); } }
  for (const m of movers.sort((x, y) => Math.abs(y.rel) - Math.abs(x.rel)).slice(0, 25)) {                    // tepki günü başlıkları: dün 16:00 NY sonrası + bugün
    const since = Date.parse(`${today}T00:00:00Z`) - 12 * 3600e3, hs = (await news(m.a.sym, 20).catch(() => [])).filter(h => Date.parse(h.t) >= since && nyParts(new Date(h.t)).date <= today);
    const sc = hs.map(h => headlineScore(h.headline)).filter(Boolean); if (!sc.length) continue;
    const dir = nfailAt(m.rel, sc.reduce((s, x) => s + x, 0) / sc.length); if (!dir) continue;
    const S = m.r[m.i].close, A = atr(m.r, m.i); out.nfail.push({ sym: m.a.sym, dir, S, stop: +(dir === "C" ? S - 2 * A : S + 2 * A).toFixed(2), dv: m.a.dollarVol, why: `${dir === "P" ? "olumlu" : "olumsuz"} habere ${m.rel >= 0 ? "+" : "−"}%${Math.abs(m.rel * 100).toFixed(1)}` }); }
  const r0 = await riskFreeRate().catch(() => 0.04), C = EVX.CFG;
  for (const k of on) { const list = out[k].sort((x, y) => y.dv - x.dv).slice(0, EVX.MAX); if (!list.length) continue;
    for (const x of list) { const o = await pickOpt(st, `Olay ${k}`, x.sym, x.dir, r0, C[k].lo, C[k].hi, C[k].t, today); x.contract = o.txt; x.opt = o; }
    if (await sendTG([fmtEvx(k, list, res), await betsLine(list).catch(() => null)].filter(Boolean).join("\n"), { panel: "fikir" }))
      for (const x of list) await oi(st, { src: `Olay ${k}`, hz: "swing", sym: x.sym, dir: x.dir, contract: x.contract, S: x.S, target: null, stop: x.stop, why: { pead: "olay boşluğu sonrası sürüklenme", parab: "parabolik uzama kırılıyor", nfail: x.why }[k], score: 1.1, d: today }, x.opt); }
  console.log(`[Olay] ${on.map(k => `${k} ${out[k].length}`).join(" · ")}`);
}
// 🏆 SEKTÖR LİDERİ GERİ ÇEKİLMEDE (#86): ayın ilk işlem günü 15:45 NY (ölçüm: o günün kapanışı → ertesi açılış) · yalnız etfdeep sec.ok iken
async function secStep(st, today) {
  const f = await loadFiles([VIXBW.FILE]).catch(() => READ_FAILED); if (f === READ_FAILED) return;
  st.secM = today.slice(0, 7); const sec = f[VIXBW.FILE]?.sec; if (!sec?.ok || !autoOk(st, "sektor")) return;
  const D = {}; for (const s of [...SEC.SYMS, "SPY", "^VIX", "^VIX3M"]) D[s] = (await fetchDaily(s).catch(() => [])).filter(b => b.close > 0);
  const dOf = b => nyParts(new Date(b.ts)).date, spy = D.SPY, j = spy.length - 1, vx = D["^VIX"].at(-1)?.close ?? null, v3 = D["^VIX3M"].at(-1)?.close ?? null;
  if (!(j > 0 && dOf(spy[j]) === today && dOf(spy[j - 1]).slice(0, 7) !== today.slice(0, 7))) return;   // yalnız ayın İLK işlem günü (ölçümle aynı)
  const lead = SEC.SYMS.map(s => { const r = D[s], i = r.length - 1; return i > SEC.LB && dOf(r[i]) === today ? [s, r[i].close / r[i - SEC.LB].close - 1, i] : null; }).filter(Boolean).sort((a, b) => b[1] - a[1]).slice(0, SEC.K);
  const r0 = await riskFreeRate().catch(() => 0.04), list = [];
  for (const [s, , i] of lead) { const r = D[s], ft = secFeat(r, i, spy, dOf(spy[j]) === today ? j : -1, vx, vx != null && v3 != null ? vx >= v3 : null); if (!secPass(ft, sec)) continue;
    const atr = r.slice(-14).reduce((a, b, k) => { const pc = r[r.length - 15 + k].close; return a + Math.max(b.high - b.low, Math.abs(b.high - pc), Math.abs(b.low - pc)); }, 0) / 14, S = r[i].close;
    const o = await pickOpt(st, "Sektör lideri", s, "C", r0, 35, 60, 45, today); list.push({ sym: s, S, stop: +(S - 2 * atr).toFixed(2), contract: o.txt, opt: o }); }
  console.log(`[Sektör lideri] ilk 3: ${lead.map(x => x[0]).join(" ")} · süzgeçten geçen ${list.length}`);
  if (list.length && await sendTG([fmtSec(list, sec), await betsLine(list.map(x => ({ sym: x.sym, dir: "C" }))).catch(() => null)].filter(Boolean).join("\n"), { panel: "fikir" }))
    for (const x of list) await oi(st, { src: "Sektör lideri", hz: "swing", sym: x.sym, dir: "C", contract: x.contract, S: x.S, target: null, stop: x.stop, why: "sektör lideri geri çekilmede", score: 1.2, d: today }, x.opt);
}
// ✅ KANIT KARNESİ (#79): günde bir hesap (site + başlık düşürme) · pazar günü haftalık Telegram özeti (karne)
async function kanitStep(st, today, wd) {
  { const hk = new Date().toISOString().slice(0, 13); if (st.btrH !== hk) { const f = await loadFiles([BTR.FILE]).catch(() => READ_FAILED);   // 🧪 #91 test raporları: araştırma gist'i → site (saatte bir, işaret yalnız başarıda)
    if (f !== READ_FAILED) { st.btrH = hk; writeMarket({ btr: btrMarket(f[BTR.FILE]?.list) }); } } }
  if (st.kanit?.d !== today || st.kanit?.v !== KANIT.V) {                    // V: beklenti/tanım değişince aynı gün yeniden hesap
    const spy = dailyCache.get("SPY") || await fetchDaily("SPY").catch(() => []);
    const E = {};                                                            // beklenti: o gün S&P ölçümü (haftalık ölçüm bugünün evreniyle → iyimser, kullanılmaz)
    st.kanit = { d: today, v: KANIT.V, rows: kanitRows(st, CUR_FAST, new Map(spy.map(b => [new Date(b.ts).toISOString().slice(0, 10), b.close])), E),
      oto: await otopsi(st.optKarne, async s => dailyCache.get(s) || fetchDaily(s), spy).catch(() => null),   // 🔬 #86 kayıp otopsisi
      karar: await loadFiles(KARAR_FILES).then(f => (f === READ_FAILED ? null : kararRows(Object.fromEntries(Object.entries(f).map(([k, v]) => [k.replace(".", "_"), v])), readMarket()))).catch(() => null) };   // 🧾 #88 karar panosu
    writeMarket({ kanit: st.kanit });
  }
  if (wd === "Sun" && st.kanitW !== weekKey(today)) { const txt = [fmtKanit(st.kanit.rows), fmtOto(st.kanit.oto), fmtKarar(st.kanit.karar)].filter(Boolean).join("\n\n") || null; if (!txt || await sendTG(txt, { panel: "karne" })) st.kanitW = weekKey(today); }
}
// 1–2 AY TUTUŞ (haftada 1, haftanın ilk işlem günü 15:30–15:50 NY): yalnız research/hold.mjs testi geçtiyse (abd_hold.json use)
async function holdStep(st, today) {
  const f = await loadFiles([HOLD_FILE]).catch(() => READ_FAILED);
  if (f === READ_FAILED) return;                                             // okunamadı → sonraki taramada tekrar
  const cfg = f[HOLD_FILE];
  st.holdWk = weekKey(today);
  if (!cfg?.use || !HOLD.VARIANTS.includes(cfg.variant) || !autoOk(st, "tutus")) { console.log("[Tutuş] ölçümde geçmedi ya da sonuç yok → liste yok"); return; }
  const spy = dailyCache.get("SPY") || await fetchDaily("SPY").catch(() => []);
  if (spy.length < 130) return;
  const ir120 = spy.at(-1).close / spy.at(-121).close - 1, cands = [];
  for (const s of holdUniverse(UNI)) {
    const rows = dailyCache.get(s) || await fetchDaily(s).catch(() => null);
    if (!rows || rows.length < 260) continue;
    const p = holdPick(cfg.variant, rows, indicators(rows), rows.length - 1, ir120);
    if (p) cands.push({ sym: s, sec: UNI.meta?.[s]?.sec, price: rows.at(-1).close, ...p });
  }
  const list = pickList(cands, HOLD.N_LIVE), r = await riskFreeRate().catch(() => 0.04);
  for (const x of list) {                                                    // ~2 ay vadeli, delta ≈ 0.5 call (yalnız ALIM)
    x.opt = await pickOpt(st, "Tutuş", x.sym, "C", r, 40, 75, 60, today); x.contract = x.opt.txt;
  }
  const txt = kanitTag(fmtHold(list, cfg), st, "tutus");
  st.holdLast = txt ? { d: today, txt } : null;
  if (txt && await sendTG(txt, { panel: "tutus" })) for (const x of list) {
    tb(st, { hz: "m", src: "Tutuş (1–2 ay)", sym: x.sym, d: today, entry: x.price, stop: x.stop });
    await oi(st, { src: "Tutuş", hz: "long", sym: x.sym, dir: "C", contract: x.contract, S: x.price, target: null, stop: x.stop, why: "momentum lideri (1–2 ay)", score: 1.3, d: today }, x.opt);
  }
  console.log(`[Tutuş] ${cfg.variant}: aday ${cands.length} · liste ${list.length}`);
}
// TEKNİK FORMASYONLAR + 200 HAFTALIK ORTALAMA (günde 1, 15:30–15:50 NY — kapanışa yakın; araştırmadaki "kapanışta gir" ile uyumlu)
// Formasyonlar: yalnız research/ta.mjs testini geçenler (abd_ta.json allow). 200 haftalık: kullanıcı isteğiyle HER ZAMAN net öneri +
// mesajda geçmiş ölçüm. Kırılım (yukarı/aşağı) yalnız haftanın son işlem gününde (haftalık kapanış teyidi); ortalamaya geliş her gün.
const WMA_EXTRA = ["SPY", "QQQ", "IWM", "DIA", "GLD", "SLV"];
// BİLANÇO FİLTRESİ: kontrat vadesinden önce bilanço → uyarı (IV çöküşü primi eritebilir); ≤ 5 gün içinde → fikir verilmez
export function earnInfo(earningsTs, expD, today) {
  if (!earningsTs) return null;
  const d = earnDay(earningsTs);
  if (d < today) return null;
  return { d, soon: (Date.parse(d) - Date.parse(today)) / 864e5 <= 5, before: !!expD && d <= expD };
}
const earnTag = e => (e?.before ? ` · ⚠️ bilanço ${e.d.slice(8, 10)}.${e.d.slice(5, 7)} (vadeden önce)` : "");
async function optTxt(sym, dir, r, lo, hi, tgt, today = nyDate(), delta = 0.5) {
  const ch = await loadChain(sym, r, { minDte: lo, maxDte: hi, targets: [tgt] }).catch(() => null), t = pickTenor(ch, lo, hi, dir, delta);
  const e = earnInfo(ch?.earningsTs, t?.expD, today);
  const ivr = t ? ivRank(histOf(IVS, sym), t.c.iv) : null, ivT = ivr == null ? "" : ` · IV %${Math.round(ivr * 100)}${ivr > 0.7 ? " pahalı" : ivr < 0.3 ? " ucuz" : ""}`;
  const hv = t ? hvC2C(dailyCache.get(sym) || (await fetchDaily(sym).catch(() => [])), 20) : null, ivhv = t && hv > 0 ? +(t.c.iv / hv).toFixed(2) : null;
  const hvT = ivhv == null ? "" : ` · IV/HV ${ivhv}${ivhv >= 1.2 ? " pahalı" : ivhv <= 0.9 ? " ucuz" : ""}`;
  return { txt: t ? `${t.expD.slice(8, 10)}.${t.expD.slice(5, 7)} ${t.c.K}${dir} ~$${t.prem.toFixed(2)}${ivT}${hvT}${earnTag(e)}` : null, soon: !!e?.soon,
    K: t?.c.K ?? null, exp: t?.expD ?? null, prem: t?.prem ?? null, iv: t?.c.iv > 0 ? +t.c.iv.toFixed(4) : null, occ: t?.c.sym ?? null, ivr, ivhv,
    mid: t?.c.mid > 0 ? +t.c.mid.toFixed(2) : null, sp: t?.c.spreadPct != null ? +t.c.spreadPct.toFixed(3) : null };
}
// Opsiyon fikrinin kontratı: ana (ATM, verilen vade) · karne daha iyisini gösterdiyse OTM (delta 0.3) ya da uzun vade (2×).
// alt(k): diğer türler (gölge ölçüm için) · base: ana kontrat (tür değiştiyse)
// 🧩 #87 etkin bağımsız bahis: fikirlerin 60g log getirileri (yön işaretli) → Ledoit-Wolf korelasyon → özdeğer · ≥ 3 fikirde satır
async function betsLine(list) {
  const M = {}; for (const x of list || []) { if (M[x.sym]) continue; const r = dailyCache.get(x.sym) || await fetchDaily(x.sym).catch(() => null); if (r?.length > RISK.LB + 1) M[x.sym] = new Map(r.map(b => [new Date(b.ts).toISOString().slice(0, 10), b.close])); }
  const ks = Object.keys(M); if (ks.length < RISK.MIN) return null;
  const ds = [...M[ks[0]].keys()].filter(d => ks.every(k => M[k].has(d))).slice(-(RISK.LB + 1)); if (ds.length < RISK.LB) return null;
  const dirs = Object.fromEntries((list || []).map(x => [x.sym, x.dir === "P" || x.dir === -1 ? -1 : 1]));
  return fmtBets(effBets(Object.fromEntries(ks.map(k => [k, ds.map(d => M[k].get(d))])), dirs));
}
let KONF = { d: null, f: null };
async function konFile(today) { if (KONF.d !== today) { const f = await loadFiles([KON.FILE]).catch(() => READ_FAILED); if (f !== READ_FAILED) KONF = { d: today, f: f[KON.FILE] || null }; } return KONF.f; }
async function konCell(K, sym, dir, r, lo, hi, tgt, today, src, base) {
  const rows = dailyCache.get(sym) || await fetchDaily(sym).catch(() => []), done = rows.filter(b => nyParts(new Date(b.ts)).date < today), c = done.map(b => b.close);
  if (c.length < 260) return null; const lr = logRets(c.slice(-21)), m = lr.reduce((s, x) => s + x, 0) / lr.length, sigD = Math.sqrt(lr.reduce((s, x) => s + (x - m) ** 2, 0) / lr.length);
  const gv = garchVol(garch11(logRets(c.slice(-751))), Math.max(5, Math.round(tgt / 2))), ivg = base?.iv > 0 && gv > 0 ? base.iv / gv : 0, cands = [];
  if (K.use === "ev") for (const cell of KON_CELLS) { const [t, mm] = cell.split("·"), tm = KON.TM[t];
    const v = cell === "taban·ATM" ? base : await optTxt(sym, dir, r, Math.max(2, Math.round(lo * tm)), Math.max(5, Math.round(hi * tm)), Math.max(4, Math.round(tgt * tm)), today, KON.DELTA[mm]).catch(() => null);
    if (v?.prem > 0) cands.push({ cell, K: v.K, exp: v.exp, iv: v.iv, prem: v.prem }); }
  const fam = src === "Dönüş" ? "reb" : /kırılım/i.test(src) ? "fb" : "all";
  return konChoose(K, { dir, S: c.at(-1), sigD, ivg, cands, src: fam, today, r });
}
async function pickOpt(st, src, sym, dir, r, lo, hi, tgt, today) {
  const alt = k => (k === "OTM" ? optTxt(sym, dir, r, lo, hi, tgt, today, 0.3) : k === "ITM" ? optTxt(sym, dir, r, lo, hi, tgt, today, ZS.ITM_DELTA) : k === "kisa" ? optTxt(sym, dir, r, Math.max(2, Math.round(lo / 2)), Math.max(5, Math.round(hi / 2)), Math.max(4, Math.round(tgt / 2)), today, 0.5) : optTxt(sym, dir, r, lo * 2, hi * 2, tgt * 2, today, 0.5));
  const base = await optTxt(sym, dir, r, lo, hi, tgt, today);
  // 🎯 #87 kontrat seçimi kanıtlandıysa (research/kontrat.mjs → abd_kontrat.json use) ana kontratı o yöntem seçer; taban " · ana" gölgesinde ölçülmeye devam eder
  const K = await konFile(today), cell = K?.use && autoOk(st, "kontratev") ? await konCell(K, sym, dir, r, lo, hi, tgt, today, src, base).catch(() => null) : null;
  if (cell && cell !== "taban·ATM") { const [t, m] = cell.split("·"), tm = KON.TM[t], v = await optTxt(sym, dir, r, Math.max(2, Math.round(lo * tm)), Math.max(5, Math.round(hi * tm)), Math.max(4, Math.round(tgt * tm)), today, KON.DELTA[m]).catch(() => null);
    if (v?.txt) return { ...v, txt: `${v.txt} · 🎯 ${cell.replace("taban", "1×").replace("yarim", "½×").replace("cift", "2×")} (kanıtlı seçim)`, var: "kon", base, alt, soon: v.soon }; }
  // ♟ pahalı oynaklık (IV/HV ≥ 1.4) ve kural karnede canlıysa → daha derin ITM (vega payı küçük); değilse karnenin seçtiği tür
  const k = vrpHigh(base?.ivhv) && zsLiveOf(readMarket()).has("vrp") ? "ITM" : st.optVar?.[src];
  if (k) { const v = await alt(k).catch(() => null); if (v?.txt) return { ...v, var: k, base, alt, soon: v.soon }; }
  return { ...base, alt };
}
export async function taStep(st, today, wd) {
  const f = await loadFiles([TA_FILE]).catch(() => READ_FAILED);
  if (f === READ_FAILED) return;
  st.taDay = today;
  const book = (st.taBook ||= []);
  for (const b of book.filter(x => !x.res)) {                                // canlı karne: açık fikirleri günlük mumla sonuçlandır
    const rows = dailyCache.get(b.sym) || await fetchDaily(b.sym).catch(() => null);
    if (rows) settleTa(b, rows, today);
  }
  if (book.length > 400) book.splice(0, book.length - 400);
  const cfg = (process.env.TA_CFG ? JSON.parse(process.env.TA_CFG) : f[TA_FILE]) || {}, allow = [...(cfg.allow || [])].sort((x, y) => y.m - x.m), r = await riskFreeRate().catch(() => 0.04), uni = holdUniverse(UNI);
  if (isOn(st.prefs, "formasyon") && allow.length) {
    const pats = [], spy = dailyCache.get("SPY") || await fetchDaily("SPY").catch(() => []);
    const ir120 = spy.length > 121 ? spy.at(-1).close / spy.at(-121).close - 1 : 0;
    const secs = [...new Set(Object.values(SECTOR_ETF))], last = { SPY: spy.length > 21 ? spy.at(-1).close / spy.at(-21).close - 1 : null };
    for (const e of secs) { const d = dailyCache.get(e) || await fetchDaily(e).catch(() => []); last[e] = d.length > 21 ? d.at(-1).close / d.at(-21).close - 1 : null; }
    const lead = sectorLead20(last);
    const vix = (await fetchDaily("^VIX").catch(() => [])).at(-1)?.close ?? 0, off = riskOff(spy.map(r => r.close), vix);
    const warnC = off && cfg.regime?.filter ? (cfg.regime.off ?? null) : undefined;          // risk kapalı: CALL'lar temkin notuyla gelir (atılmaz)
    if (warnC !== undefined) console.log(`[Formasyon] risk kapalı rejim (VIX ${vix.toFixed(1)}) → CALL formasyonları temkin notuyla (ölçüm: ${cfg.regime.off}R)`);
    for (const s of uni) {
      const rows = dailyCache.get(s);
      if (!rows || rows.length < 260 || rows.at(-1).close < 10) continue;
      const sgs = taSignals(rows, prep(rows), rows.length - 1);
      if (!sgs.length) continue;
      const fl = { mom: !!holdPick("MOM", rows, indicators(rows), rows.length - 1, ir120), lead: !!lead[SECTOR_ETF[UNI.meta?.[s]?.sec || ""]] };
      for (const sg of sgs) {
        const a = allow.find(x => x.name === sg.name && x.dir === sg.dir && tfMatch(x.tf, sg, fl));
        if (!a) continue;
        const ks = keyState(book, `ta|${sg.name}|${sg.dir}`);
        if (ks.paused) { console.log(`[Formasyon] ${s} ${sg.name} ${sg.dir} — ${keyLabel(`ta|${sg.name}|${sg.dir}`)} durdurulmuş`); continue; }
        pats.push({ sym: s, ...sg, a, ...(warnC !== undefined && sg.dir === "C" ? { warn: warnC } : {}) });
      }
    }
    const top = [];
    for (const x of pats.sort((x, y) => y.a.m - x.a.m)) {
      if (top.length >= 8) break;
      const o = x.name === "DIV" ? await pickOpt(st, "Formasyon " + x.name, x.sym, x.dir, r, 7, 21, 10, today) : await pickOpt(st, "Formasyon " + x.name, x.sym, x.dir, r, 25, 50, 35, today);
      if (o.soon) { console.log(`[Formasyon] ${x.sym}: bilanço 5 gün içinde → atlandı`); continue; }
      x.contract = o.txt; x.opt = o; top.push(x);
    }
    const txt = fmtTa(top);
    if (txt && await sendTG(txt, { panel: "ta" })) for (const x of top) {
      tb(st, { hz: x.name === "DIV" ? "d3" : "w", src: "Formasyon " + x.name, sym: x.sym, dir: x.dir, d: today, entry: x.S, target: x.target, stop: x.stop });
      await oi(st, { src: "Formasyon " + x.name, hz: "swing", sym: x.sym, dir: x.dir, contract: x.contract, S: x.S, target: x.target, stop: x.stop, why: (TA_LABEL[x.name]?.[x.dir] || x.name), score: 1 + (x.a?.m || 0), d: today }, x.opt);
    }
    if (txt) for (const x of top) book.push({ src: "ta", ts: Date.now(), name: x.name, dir: x.dir, sym: x.sym, d: today, S: x.S, stop: x.stop, target: x.target, tf: x.a.tf });
    console.log(`[Formasyon] aday ${pats.length} · gönderilen ${top.length}`);
  }
  if (isOn(st.prefs, "wma200")) {
    const lastDay = wd === "Fri" || (wd === "Thu" && (await isTradingDay(nextTradingDayIso(today)).catch(() => null)) === false);   // haftanın son işlem günü
    const ev = [], sent = (st.wmaSent ||= {});
    for (const s of [...WMA_EXTRA, ...uni]) {
      const w = await fetchChart(s, "1wk", "5y").catch(() => null);
      if (!w || w.length < 210) continue;
      const m = wmaArr(w), e = wmaEvent(w, m, w.length - 1);
      if (!e || ((e.ev === "UP" || e.ev === "DN") && !lastDay)) continue;
      const k = `${s}|${e.ev}`;
      if (sent[k] && Date.parse(today) - Date.parse(sent[k]) < 28 * 864e5) continue;          // aynı olay 4 haftada 1 kez
      ev.push({ sym: s, px: w.at(-1).close, ...e });
    }
    for (const x of ev.slice(0, 10)) { x.opt = await pickOpt(st, "200 WMA", x.sym, x.dir, r, 50, 110, 75, today); x.contract = x.opt.txt; }
    const txt = fmtWma(ev.slice(0, 10), cfg.wma);
    if (txt && await sendTG(txt, { panel: "wma" })) for (const x of ev.slice(0, 10)) {
      sent[`${x.sym}|${x.ev}`] = today;
      book.push({ src: "wma", ts: Date.now(), name: x.ev, dir: x.dir, sym: x.sym, d: today, S: x.px, stop: +(x.wma * (x.dir === "C" ? 0.97 : 1.03)).toFixed(2), target: null });
      if (!(x.ev === "UP" && x.d >= 0.05)) {                                    // kovalama uyarısı olanlar portföye alınmaz
        tb(st, { hz: "q", src: "200 WMA", sym: x.sym, dir: x.dir, d: today, entry: x.px, stop: +(x.wma * (x.dir === "C" ? 0.97 : 1.03)).toFixed(2) });
        await oi(st, { src: "200 WMA", hz: "long", sym: x.sym, dir: x.dir, contract: x.contract, S: x.px, target: null, stop: +(x.wma * (x.dir === "C" ? 0.97 : 1.03)).toFixed(2), why: WMA_LABEL[x.ev], score: 0.6, d: today }, x.opt);
      }
    }
    for (const [k, d] of Object.entries(sent)) if (Date.parse(today) - Date.parse(d) > 60 * 864e5) delete sent[k];
    console.log(`[200 WMA] olay ${ev.length}`);
  }
}
const nextTradingDayIso = d => { const t = new Date(d + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10); };

// ---------- PİYASA PANOSU: temalar · hareketliler · takvim · olağandışı opsiyon hacmi · içeriden alımlar ----------
async function marketStep(st, today, mins, all, wd) {
  const now = Date.now(), weekday = wd !== "Sat" && wd !== "Sun";
  if (all?.length) writeMarket({ movers: movers(all, s => dailyCache.get(s)), moversTs: now });       // yalnız tarama yapıldıysa
  if (!st.thTs || now - st.thTs > 30 * 60e3 || !readMarket().themes?.length || !readMarket().sectors?.length) {
    const SEC = [["XLK", "Teknoloji", "Information Technology"], ["XLC", "İletişim", "Communication Services"], ["XLY", "Tüketici (isteğe bağlı)", "Consumer Discretionary"],
      ["XLP", "Temel tüketim", "Consumer Staples"], ["XLV", "Sağlık", "Health Care"], ["XLF", "Finans", "Financials"], ["XLI", "Sanayi", "Industrials"],
      ["XLE", "Enerji", "Energy"], ["XLB", "Malzeme", "Materials"], ["XLU", "Kamu hizmetleri", "Utilities"], ["XLRE", "Gayrimenkul", "Real Estate"]];
    const ret = (r, k) => (r.length > k ? +(r.at(-1).close / r.at(-1 - k).close - 1).toFixed(4) : null);
    const sectors = (await Promise.all(SEC.map(async ([e, lab, sec]) => { const r = dailyCache.get(e) || await fetchDaily(e).catch(() => []); return r.length > 70 ? { etf: e, lab, sec, d1: ret(r, 1), w1: ret(r, 5), m1: ret(r, 21), m3: ret(r, 63) } : null; }))).filter(Boolean);
    if (sectors.length) writeMarket({ sectors, sectorsTs: now });
    await emtiaStep(st, now).catch(e => console.error("[Emtia]", e?.message || e));
    await fetchHeadlines().then(h => { if (h.items.length) writeMarket({ news: h.items, newsTs: Date.now() }); console.log(`[Haber] ${h.ok}/4 kaynak · ${h.items.length} başlık`); }).catch(e => console.error("[Haber]", e?.message || e));                     // temalar 30 dk'da bir (yeni makinede yerel dosya boşsa hemen)
    const rows = Object.fromEntries(await Promise.all(THEMES.map(async ([e]) => [e, await fetchDaily(e).catch(() => [])])));
    const tbl = themeTable(rows); if (tbl.length) { writeMarket({ themes: tbl, themesTs: now }); st.thTs = now; }
    // 🗂 #27 tema ETF'lerinin en büyük 10 varlığı (haftada bir, taramada en çok 8 ETF) → site tema satırı → hisse kartları
    st.etfH ||= {}; const hDue = THEMES.map(([e]) => e).filter(e => !st.etfH[e] || now - st.etfH[e].t > 7 * 864e5).slice(0, 8);
    for (const e of hDue) { const h = await etfHoldings(e).catch(() => null); if (h) st.etfH[e] = { t: now, h: h.map(x => [x.s, +x.w.toFixed(4)]) }; }
    if (hDue.length || !readMarket().etfH) writeMarket({ etfH: Object.fromEntries(Object.entries(st.etfH).map(([k, v]) => [k, v.h])) });
  }
  if (st.cal?.d !== today) {                                                                         // takvim günde 1
    const top = new Set(holdUniverse(UNI, 300)), earn = {};
    for (let k = 0, d = today; k < 5; d = nyAddDays(d, 1)) {
      const w = new Date(d + "T12:00:00Z").getUTCDay(); if (w === 0 || w === 6) continue; k++;
      const e = (await earningsOn(d).catch(() => [])).filter(x => top.has(x.sym)).sort((a, b) => (b.mcap || 0) - (a.mcap || 0));
      if (e.length) earn[d] = e.slice(0, 12).map(x => ({ sym: x.sym, time: x.time }));
    }
    st.cal = { d: today, earn, ev: (await macroEvents().catch(() => [])).filter(e => e.ts >= now - 864e5 && e.ts <= now + 8 * 864e5) };
  }
  writeMarket({ cal: st.cal });
  // Olağandışı opsiyon hacmi (14:30–14:50 NY, günde 1): en likit 50 hisse + endeks ETF'leri, en yakın 2 vade
  if ((FS("akis") || (weekday && st.flowDay !== today && mins >= 870 && mins < 890)) && isOn(st.prefs, "akis")) {
    st.flowDay = today;
    const syms = ["SPY", "QQQ", "IWM", ...holdUniverse(UNI, 50)], out = [];
    for (const s of syms) {
      const c0 = await optionChain(s).catch(() => null); if (!c0) continue;
      const S = c0.quote?.price, e0 = c0.expirations?.[0], e1 = c0.expirations?.[1], iso = e => new Date(e * 1e3).toISOString().slice(0, 10);
      for (const [c, e] of [[c0, e0], [e1 ? await optionChain(s, e1).catch(() => null) : null, e1]]) if (c && e)
        out.push(...unusualLegs(s, S, c.calls, "C", iso(e)), ...unusualLegs(s, S, c.puts, "P", iso(e)));
    }
    const flow = topFlow(out);
    writeMarket({ flow, flowTs: now });
    const txt = fmtFlow(flow); if (txt) await sendTG(txt, { panel: "akis" });
    console.log(`[Opsiyon akışı] ${out.length} olağandışı bacak`);
  }
  // İçeriden toplu alımlar (hafta içi 08:00 NY sonrası, günde 1) + canlı karne (60 işlem günü sonra SPY'a göre)
  // kaynak (openinsider) aralıklı "Unable to select tables" hatası verir → gün işareti yalnız satır gelince; değilse saatte bir yeniden
  if ((FS("iceriden") || (weekday && st.insDay !== today && mins >= 480 && now - (st.insTry || 0) > 3600e3)) && isOn(st.prefs, "iceriden")) {
    st.insTry = now;
    const book = (st.insBook ||= []), spyR = dailyCache.get("SPY") || await fetchDaily("SPY").catch(() => []);
    for (const b of book.filter(x => x.res == null && Date.parse(today) - Date.parse(x.d) > 85 * 864e5)) {
      const r = await fetchDaily(b.sym).catch(() => null); if (r) settleInsider(b, r, spyR);
    }
    let html = "", rows = [];
    for (let k = 0; k < 3 && !rows.length; k++) {                                // aralıklı "Unable to select tables" saniyeler içinde geçer → aynı turda 3 deneme
      if (k) await new Promise(r => setTimeout(r, 20e3));
      html = await fetch("http://openinsider.com/latest-cluster-buys", { headers: { "User-Agent": "Mozilla/5.0 (compatible; market-research)" }, signal: AbortSignal.timeout(30e3) }).then(r => (r.ok ? r.text() : "")).catch(() => "");
      rows = parseClusterBuys(html); }
    if (!rows.length && process.env.FINNHUB_KEY && st.insFh !== today) { st.insFh = today;          // yedek: Finnhub (günde bir, en likit 150 hisse)
      rows = await fhInsiders(holdUniverse(UNI, 150), today).catch(() => []); console.log(`[İçeriden] Finnhub yedeği: ${rows.length} toplu alım`); }
    const fresh = insiderFilter(rows, today), sent = new Set(book.map(b => b.sym + "|" + b.fd)), list = rows.length ? fresh.filter(x => !sent.has(x.sym + "|" + x.fd)) : [];
    if (rows.length) { st.insDay = today; writeMarket({ ins: fresh, insTs: now }); }                       // site: güncel toplu alımların tamamı · boş/hatalı yanıt eski listeyi ezmez
    else if (insPageOk(html)) { st.insDay = today; console.log("[İçeriden] kaynak sağlam, bugün toplu alım yok — yeniden deneme yok"); }   // #93 gerçek boş gün
    else console.log(`[İçeriden] kaynak hata sayfası (${html.length} bayt, tablo yok) — 1 saat sonra yeniden`);
    const txt = fmtInsiders(list, insiderStat(book));
    if (txt && await sendTG(txt, { panel: "iceriden" })) for (const x of list) book.push({ sym: x.sym, fd: x.fd, d: today, px: x.price, res: null });
    if (book.length > 400) book.splice(0, book.length - 400);
    console.log(`[İçeriden] ${list.length} yeni toplu alım`);
  }
}
const nyAddDays = (d, n) => new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);

// SİTE "TARA" SEKMESİ: tarama özeti 20 dk'da bir panel Gist'ine (scan.json). Yalnız piyasa verisi.
// Sitede hisse gibi aranan endeks ETF'leri (grafik geçmişi research/history.mjs'te zaten var)
const IDX_ETF = { SPY: "Endeks ETF · S&P 500", QQQ: "Endeks ETF · Nasdaq 100", IWM: "Endeks ETF · Russell 2000" };
async function scanPublishStep(st, all, today) {
  if (!panelEnabled() || !all?.length || (st.scanPubTs && Date.now() - st.scanPubTs < 20 * 60e3)) return;
  const spy = dailyCache.get("SPY") || await fetchDaily("SPY").catch(() => []), ir120 = spy.length > 121 ? spy.at(-1).close / spy.at(-121).close - 1 : 0;
  const secs = [...new Set(Object.values(SECTOR_ETF))], last = { SPY: spy.length > 21 ? spy.at(-1).close / spy.at(-21).close - 1 : null };
  for (const e of secs) { const d = dailyCache.get(e) || await fetchDaily(e).catch(() => []); last[e] = d.length > 21 ? d.at(-1).close / d.at(-21).close - 1 : null; }
  const earn = new Set(Object.values(st.cal?.earn || {}).flat().map(x => x.sym));
  const have = new Set(all.map(a => a.sym)), sp60 = spy.length > 61 ? (spy.at(-1).close / spy.at(-61).close - 1) * 100 : 0;
  const idxA = (await Promise.all(Object.keys(IDX_ETF).filter(s => !have.has(s)).map(s => analyze(s, { spyRet60: sp60 }).catch(() => null)))).filter(Boolean);
  const rows = buildScanRows([...all, ...idxA].map(a => (IDX_ETF[a.sym] ? { ...a, passed: false } : a)), s => dailyCache.get(s), {
    exch: s => (IDX_ETF[s] ? "ETF" : UNI.meta?.[s] ? (UNI.meta[s].nasdaq ? "Q" : "N") : null), sec: s => IDX_ETF[s] || UNI.meta?.[s]?.sec || null, earn, lead: sectorLead20(last), etfOf: sec => SECTOR_ETF[sec],
    momOf: (s, r) => r.length >= 260 && !!holdPick("MOM", r, indicators(r), r.length - 1, ir120),
    revOf: r => !!reboundSignal(r, { deep: 2 }),
    taOf: (s, r) => (r.length >= 260 ? [...new Set(taSignals(r, prepOf(r), r.length - 1).map(x => x.name + x.dir))] : []),
    brOf: (s, r) => (r.length >= 260 && !IDX_ETF[s] ? brCompact(r, prepOf(r), brMA(r, prepOf(r))) : null),
  });
  // 🎬 RS sıralaması (1–99, 12 ay) + swing profili (W) → tarama satırı + RUNNER_TEMP (trade defteri etiketi)
  const SC = Object.fromEntries(rows.map(r => { const d = dailyCache.get(r.s); return [r.s, d ? rsScore(d, d.length - 1) : null]; })), RS = rsRank(SC), RSM = {},
    secOf = s => UNI.meta?.[s]?.sec || null, ST = secTop(SC, secOf);   // güçlü sektör (sektör RS ilk 3)
  for (const r of rows) { const d = dailyCache.get(r.s), sw = !!(d && swingProfile(d, d.length - 1, UNI.meta?.[r.s]?.mcapB ?? null));
    if (RS[r.s] != null) r.rs = RS[r.s]; if (sw) r.f += "W"; RSM[r.s] = [RS[r.s] ?? null, sw ? 1 : 0, ST.has(secOf(r.s)) ? 1 : 0]; }
  writeRS(RSM);
  { const b = breadthAt(rows.filter(r => !IDX_ETF[r.s]).map(r => { const d = dailyCache.get(r.s); return d?.length ? [d, d.length - 1] : null; }).filter(Boolean), spy, spy.length - 1);
    if (b?.n >= 20) writeMarket({ breadth: { ...b, d: today } }); }                // ⚠ erken uyarı: genişlik (yalnız bilgi)
  const sd = spy.slice(-22).map(r => new Date(r.ts).toISOString().slice(0, 10));
  if (await publishPanel({ v: 1, ts: Date.now(), d: today, n: rows.length, sd, rows }, SCAN_FILE)) st.scanPubTs = Date.now();
  brBook(st, rows, today, nyParts().mins);                                   // 🧱 kırılım olayları → trade karnesi (ölçüm)
  await brFalseStep(st, rows, today, nyParts().mins).catch(e => console.error("[Sahte kırılım]", e?.message || e));
  { const CS = new Set(commodSyms()); st.scanSig = Object.fromEntries(rows.filter(r => r.sig && CS.has(r.s)).map(r => [r.s, r.sig])); }
  await x10Step(st, rows).catch(e => console.error("[10x]", e?.message || e));
  console.log(`[Tara] ${rows.length} hisse siteye yazıldı`);
}

// 📈 BİLANÇO SONRASI KAYMA (kapanıştan sonra, günde 1): dün/bugün bilanço açıklayan likit S&P 500 hissesi bugün ≥ %5 hareket ettiyse
// ve o yön testte GEÇTİYSE (abd_ped.json) aynı yönde 20 günlük fikir (yalnız ALIM: yukarı → CALL, aşağı → PUT).
// ---------- 10X ADAYLARI: motor sinyali değişince haber ver (site Portföy → 10X ADAYLARI) ----------
async function x10Step(st, rows) {
  const q = await liveQuotes(X10).catch(() => ({})), by = new Map(rows.map(r => [r.s, r])), LT = {};
  for (const s of X10) { const d = dailyCache.get(s) || await fetchDaily(s).catch(() => null); const l = d?.length > 250 ? ltState(d) : null; if (l) LT[s] = l; }   // 🚀 uzun vade tutuş (haftalık, #81)
  writeMarket({ x10: X10.map(s => { const r = by.get(s), p = q[s]?.price ?? r?.p ?? null, pv = q[s]?.prev;
    return { s, p, c: p > 0 && pv > 0 ? +(p / pv - 1).toFixed(4) : r?.c ?? null, sig: r?.sig || null, st: r?.st ?? null, tg: r?.tg ?? null, ta: r?.ta || [], r: r?.r ?? null, sec: r?.sec || UNI.meta?.[s]?.sec || null, in: !!r, ...(LT[s] ? { lt: LT[s].k, ltm: LT[s].ma } : {}) }; }), x10Ts: Date.now() });
  const { next, out } = sigChanges(st.x10sig, rows, X10); st.x10sig = { ...(st.x10sig || {}), ...next };
  const lp = st.x10lt || {}, lf = Object.entries(LT).filter(([s, l]) => lp[s] && lp[s] !== l.k).map(([s, l]) => `• ${s}: ${LT_LAB[lp[s]]} → ${LT_LAB[l.k]}${lp[s] === "AZALT" && (l.k === "TUT" || l.k === "EKLE") ? " · satılan yarıyı geri al" : ""} · 30h ort. ${l.ma}`);   // uzun vade durum değişimi
  st.x10lt = { ...lp, ...Object.fromEntries(Object.entries(LT).map(([s, l]) => [s, l.k])) };
  if (lf.length) await sendTG(`🚀 10X UZUN VADE — haftalık durum değişti (ℹ bilgi · 30h altında yarıya in, 2017+ ölçümde en dengeli)\n${lf.slice(0, 8).join("\n")}`, { panel: "x10" });
  if (!out.length) return;
  const L = out.slice(0, 8).map(({ s, from, to, r }) => `• ${s} $${r.p}: ${from} → ${to}${r.st ? ` · stop ${r.st}` : ""}${r.tg ? ` · hedef ${r.tg}` : ""}${r.ta?.length ? ` · ${r.ta.slice(0, 2).join(", ")}` : ""}`);
  await sendTG(`🚀 10X ADAYLARI — motor sinyali değişti\n${L.join("\n")}`, { panel: "x10" });
}
// ---------- EMTİA: vekil yönü + bağlı hisseler (bilgi; ölçülmeden AL/SAT emri yok) ----------
async function emtiaStep(st, now) {
  const syms = commodSyms(), q = await liveQuotes([...syms, ...COMMOD.map(c => c.px).filter(s => !s.includes("-"))]).catch(() => ({}));
  const rowsOf = async s => (s.includes("-") ? await fetchChart(s, "1d", "6mo").catch(() => []) : dailyCache.get(s) || await fetchDaily(s).catch(() => []));
  const sc = st.scanSig || {}, prev = st.emT || {}, flips = [], out = [];
  if (!st.emMesD || st.emMesD !== nyDate()) { const f = await loadFiles([EMTIA_FILE]).catch(() => READ_FAILED); if (f !== READ_FAILED) { st.emMes = f[EMTIA_FILE]?.res && f[EMTIA_FILE].v >= 2 ? { d: f[EMTIA_FILE].d, res: f[EMTIA_FILE].res } : null; st.emMesD = nyDate(); } }
  const MS = st.emMes?.res || {};
  for (const c of COMMOD) {
    const pxRows = await rowsOf(c.px), t = commodTrend(pxRows); if (!t) continue;
    if (q[c.px]?.price > 0 && q[c.px].prev > 0) t.d1 = +(q[c.px].price / q[c.px].prev - 1).toFixed(4);
    const stocks = [];
    for (const s of [...new Set([...c.u, ...c.s])]) {
      const k = s === c.px ? 1 : commodCorr(await rowsOf(s).catch(() => []), pxRows), u = c.u.includes(s) ? 1 : 0;
      if (!u && k != null && k < EM_CORR) continue;                         // emtiayla birlikte hareket etmiyor → emtia hissesi değil
      stocks.push({ s, u, k, p: q[s]?.price ?? null, c: q[s]?.price > 0 && q[s].prev > 0 ? +(q[s].price / q[s].prev - 1).toFixed(4) : null, sig: sc[s] || null });
    }
    out.push({ k: c.k, lab: c.lab, px: c.px, ...t, stocks, ms: MS[c.k] || null });
    if (prev[c.k] && prev[c.k] !== t.dir && t.dir !== "flat") flips.push({ c, t, stocks });
    prev[c.k] = t.dir;
  }
  st.emT = prev; if (out.length) writeMarket({ emtia: out, emtiaTs: now });
  for (const { c, t, stocks } of flips.slice(0, 3)) {
    const up = t.dir === "up", al = stocks.filter(x => x.sig && /AL/.test(x.sig)).map(x => x.s), sat = stocks.filter(x => x.sig && /SAT/.test(x.sig)).map(x => x.s);
    await sendTG(`${up ? "🟢" : "🔴"} EMTİA · ${c.lab} ${up ? "YÜKSELİŞE" : "DÜŞÜŞE"} döndü (${c.px} $${t.p} · 5g ${(t.w1 * 100).toFixed(1)}% · 20g ort. ${up ? "üstü" : "altı"})\n` +
      `Bağlı: ${stocks.map(x => x.s + (x.c != null ? ` ${(x.c * 100).toFixed(1)}%` : "")).join(" · ")}` +
      (al.length || sat.length ? `\nMotorla ${up ? "uyumlu" : "ters"}: ${up ? (al.join(", ") || "—") : (sat.join(", ") || "—")}` : "") +
      (MS[c.k]?.pass ? `\n✅ ölçüldü: kural örneklem dışı testi geçti (10 gün, SPY'a göre yükselişte ${(MS[c.k].up * 100).toFixed(2)}%) — yine de emir değil` : `\nℹ bilgi — emtia→hisse kuralı ${MS[c.k] ? "ölçümde geçmedi" : "henüz ölçülmedi"} (AL/SAT emri değil)`), { panel: "emtia" });
  }
}
// ---------- TEMEL VERİ + ANA SAYFA LİSTESİ: günde bir (kapanıştan sonra ya da hiç yoksa hemen) → panel gist fund.json ----------
async function fundStep(st, today, mins) {
  writeMarket({ home: homeList(UNI.meta) });
  if (!panelEnabled() || st.fundD === today || (st.fundD && mins < 16 * 60 + 20)) return;
  const syms = [...new Set([...SYMS, ...commodSyms(), "SPY", "QQQ", "IWM"])], vq = await valuationQuotes(syms).catch(() => ({}));
  const s = Object.fromEntries(Object.entries(vq).map(([k, q]) => [k, fundRow(q)]));
  if (Object.keys(s).length > syms.length * 0.5 && await publishPanel({ v: 1, ts: Date.now(), d: today, s }, "fund.json")) { st.fundD = today; console.log(`[Temel veri] ${Object.keys(s).length} hisse`); }
}
// ---------- ENDEKS + METAL UZUN GEÇMİŞ: günde bir → panel gist ixh.json (haftalık, 15 yıl) — site endeks grafiği 3Y · 5Y · 10Y · 15Y ----------
// 🎬 12 · imalat yeni siparişleri (Census AMTMNO, FRED — anahtarsız, aylık) → market.orders { down } · rejim notu + trade etiketi "pmi"
async function ordersStep(st, today) {
  if (st.ordD === today) return;
  const v = parseFredCsv(await fetch("https://fred.stlouisfed.org/graph/fredgraph.csv?id=AMTMNO", { signal: AbortSignal.timeout(15000) }).then(r => (r.ok ? r.text() : "")).catch(() => ""));
  const down = ordersDown(v); if (down == null) return;
  writeMarket({ orders: { down, last: v.at(-1), d: today } }); st.ordD = today;
}
// 🦾 Endeks / metal bot sinyali (günde bir; seans içinde 2 saatte bir tazelenir) + geriye dönük karne (abd_ixsig.json, haftalık) → market.ixsig
async function ixSigStep(st, today) {
  if (st.ixSig?.d === today && Date.now() - (st.ixSig.ts || 0) < (isRegularHours() || !st.ixSig.bt ? (st.ixSig.bt ? 2 : 1) * 3600e3 : 864e5)) return;   // karne yoksa saatte bir
  const live = await ixSignals(); if (!Object.keys(live).length) return;
  let bt = st.ixSig?.bt || null;
  if (st.ixSig?.btD !== today) { const f = await loadFiles([IXSIG_FILE]).catch(() => READ_FAILED); if (f !== READ_FAILED && f[IXSIG_FILE]?.s) bt = { d: f[IXSIG_FILE].d, s: f[IXSIG_FILE].s }; }
  st.ixSig = { d: today, ts: Date.now(), btD: bt && bt !== st.ixSig?.bt ? today : st.ixSig?.btD || null, s: live, bt };
  writeMarket({ ixsig: { d: today, ts: st.ixSig.ts, s: live, bt } });
}
async function ixhStep(st, today) {
  if (!panelEnabled() || st.ixhD === today) return;
  const s = {};
  for (const [k, y] of IXQ) { const a = ixWeekly(await fetchChart(y, "1wk", "15y").catch(() => [])); if (a.length > 50) s[k] = a; }
  if (Object.keys(s).length >= 4 && await publishPanel({ v: 1, ts: Date.now(), d: today, s }, "ixh.json")) { st.ixhD = today; console.log(`[Endeks geçmişi] ${Object.keys(s).join(" ")}`); }
}
async function pedStep(st, today, mins, wd) {
  if (!FS("kayma") && (st.pedDay === today || mins < 965 || mins > 1140 || wd === "Sat" || wd === "Sun")) return;
  st.pedDay = today;
  if (!isOn(st.prefs, "kayma")) return;
  const f = await loadFiles([PED_FILE]).catch(() => READ_FAILED), cfg = f === READ_FAILED ? null : f[PED_FILE];
  if (!cfg?.up?.pass && !cfg?.dn?.pass) { console.log("[Kayma] testte geçen yön yok → fikir yok"); return; }
  const top = new Set(holdUniverse(UNI, 300)), prev = nyAddDays(today, wd === "Mon" ? -3 : -1);   // önceki işlem günü (Cuma kapanış sonrası → Pazartesi tepki)
  const rep = [...(await earningsOn(today).catch(() => [])), ...(await earningsOn(prev).catch(() => []))].map(x => x.sym).filter(s => top.has(s));
  const r = await riskFreeRate().catch(() => 0.04), out = [];
  for (const sym of [...new Set(rep)].slice(0, 40)) {
    const d = dailyCache.get(sym) || await fetchDaily(sym).catch(() => []);
    if (d.length < 30 || nyParts(new Date(d.at(-1).ts)).date !== today) continue;
    const m = d.at(-1).close / d.at(-2).close - 1, up = m >= 0.05, dn = m <= -0.05;
    if (!((up && cfg.up?.pass) || (dn && cfg.dn?.pass))) continue;
    const dir = up ? "C" : "P", S = d.at(-1).close, stop = +(S * (up ? 0.92 : 1.08)).toFixed(2), opt = await pickOpt(st, "Bilanço kayması", sym, dir, r, 25, 50, 35, today);
    out.push({ sym, dir, S, m, stop, opt });
  }
  if (!out.length) return;
  const txt = ["📈 BİLANÇO SONRASI KAYMA (testte geçti · 20 işlem günü)", ...out.map(x => `${x.dir === "C" ? "🟢" : "🔴"} ${x.sym} ${x.dir === "C" ? "CALL" : "PUT"} AL — bilanço tepkisi ${x.m >= 0 ? "+" : "−"}%${Math.abs(x.m * 100).toFixed(1)}\n   Giriş ~${x.S.toFixed(2)} · stop ${x.stop}${x.opt?.txt ? ` · ${x.opt.txt}` : ""}`)].join("\n");
  if (await sendTG(txt, { panel: "kayma" })) for (const x of out) {
    tb(st, { hz: "m", src: "Bilanço kayması", sym: x.sym, dir: x.dir, d: today, entry: x.S, stop: x.stop });
    await oi(st, { src: "Bilanço kayması", hz: "swing", sym: x.sym, dir: x.dir, contract: x.opt?.txt, S: x.S, target: null, stop: x.stop, why: "bilanço sonrası kayma (testte geçti)", score: 1.1, d: today }, x.opt);
  }
}
// 🧪 HAFTA SONU ARAŞTIRMA ÖZETİ (Pazar 18:00 NY sonrası, haftada 1): hangi kural geçti, hangisi durdu — tek mesaj
async function researchSummary(st, today, mins, wd) {
  if (!FS("arastirma") && (wd !== "Sun" || mins < 1080 || st.wrWk === weekKey(today))) return;
  st.wrWk = weekKey(today);
  if (!isOn(st.prefs, "arastirma")) return;
  const f = await loadFiles([SETUPS_FILE, HOLD_FILE, TA_FILE, PED_FILE]).catch(() => READ_FAILED);
  if (f === READ_FAILED) return;
  const su = f[SETUPS_FILE], ho = f[HOLD_FILE], ta = f[TA_FILE], pe = f[PED_FILE], ok = optStats(st.optKarne || []);
  const names = a => [...new Set((a || []).map(x => `${x.name}${x.dir ? (x.dir === "C" ? "↑" : "↓") : ""}`))];
  const paused = Object.entries(ok.src || {}).filter(([k, v]) => v.n >= 12 && v.avg <= -0.15 && v.win <= 0.35).map(([k]) => k);
  const L = ["🧪 HAFTALIK ARAŞTIRMA ÖZETİ",
    `⚡ Gün içi kurulumlar: ${su?.allow?.length ? `${names(su.allow.filter(setupTeOk)).length} kural canlı — eğitim + doğrulama + son test aynı yönde (${names(su.allow.filter(setupTeOk)).slice(0, 6).join(", ")})` : "canlı kural yok"}${(su?.veto?.length || 0) + (su?.allow || []).filter(a => !setupTeOk(a)).length ? ` · 🛑 ${(su?.veto?.length || 0) + (su?.allow || []).filter(a => !setupTeOk(a)).length} aday son testte veto` : ""}${su?.d ? ` · ${su.d}` : ""}`,
    `📐 Formasyonlar: ${ta?.allow?.length ? `${names(ta.allow).length} geçerli (${names(ta.allow).slice(0, 6).join(", ")})` : "geçen yok"}${ta?.regime?.filter ? " · risk kapalıda CALL'a temkin notu" : ""}`,
    `📈 Orta vadeli trend: ${ho?.use ? `açık (${ho.variant})` : "kapalı (test geçmedi)"}`,
    `💼 Bilanço sonrası kayma: yukarı ${pe?.up?.pass ? "GEÇTİ" : "geçmedi"} · aşağı ${pe?.dn?.pass ? "GEÇTİ" : "geçmedi"}${pe?.n ? ` (${pe.n} olay)` : ""}`,
    `🛡️ Ucuz koruma: ${st.hedge?.pass ? "GEÇTİ (sakin piyasada uyarı açık)" : "geçmedi (uyarı kapalı)"}`,
    `🎯 Opsiyon karnesi: ${ok.all.n ? `${ok.all.n} kapanan · ort ${ok.all.avg >= 0 ? "+" : "−"}%${Math.abs(Math.round(ok.all.avg * 100))}` : "henüz kapanan yok"}${paused.length ? ` · ⏸️ durdurulan: ${paused.join(", ")}` : ""}`,
    `🏆 Strateji ligi ve ayrıntı: /lig · /opsiyonlar`, "", (await import("./istek.mjs")).fmtIstek(readMarket()?.istek)];   // 📋 #15 haftalık istek karnesi
  await sendTG(L.join("\n"), { panel: "arastirma" });
}
// ---------- Kullanıcı komutları: ayarlar, hesap, pozisyonlar ----------
export async function userCommand(st, cmd, args) {
  if (cmd === "/ayarlar" || cmd === "/ani") {   // /ani kapat|ac = /ayarlar ani … (kapalıyken gölge ölçüm sürer)
    const r = applyPrefCmd(st.prefs, cmd === "/ani" ? (args.length ? ["ani", ...args] : []) : args);
    if (r.changed) { st.prefs = r.p; st.prefsDirty = true; }
    await sendTG(r.msg, { buttons: prefsButtons(r.p) });
    return true;
  }
  if (cmd === "/hesap") {
    const r = applyAcctCmd(st.prefs, args);
    if (r.changed) { st.prefs = r.p; st.prefsDirty = true; }
    await sendTG(r.msg);
    return true;
  }
  if (cmd === "/aldim") {
    const today = nyDate(), pos = parseBuy(args, today);
    if (pos.err) { await sendTG(pos.err); return true; }
    const ch0 = await optionChain(pos.sym).catch(() => null);
    const exps = (ch0?.expirations || []).map(e => ({ e, d: new Date(e * 1e3).toISOString().slice(0, 10) })).filter(x => x.d >= today);
    // Vade yazılmadıysa en yakın vade — bugünün seansı kapandıysa bugünkü (süresi dolmuş) vade atlanır
    const closedToday = Date.now() >= (await closeTsOf(today));
    const ex = pos.exp ? exps.find(x => x.d === pos.exp) : exps.find(x => !(closedToday && x.d === today));
    if (!ex) { await sendTG(`⚠️ ${pos.sym} için ${pos.exp || "yakın"} vadeli opsiyon bulunamadı. Vadeyi gg.aa yaz: /aldim ${pos.sym} ${pos.K}${pos.type} 05.12 ${pos.px}`); return true; }
    const ch = ex.e === ch0.exp ? ch0 : await optionChain(pos.sym, ex.e).catch(() => null);
    const leg = (pos.type === "C" ? ch?.calls : ch?.puts)?.find(o => o.strike === pos.K);
    if (!leg) { await sendTG(`⚠️ ${pos.sym} ${pos.K}${pos.type} ${ex.d} kontratı bulunamadı — strike'ı kontrol et.`); return true; }
    Object.assign(pos, { exp: ex.d, expTs: ex.e, id: `${pos.sym}-${pos.K}${pos.type}-${ex.d}-${Date.now()}`, t: Date.now(), alerts: {},
      bot: isBotIdea(pos, { fast: CUR_FAST, ta: st.taBook, holdTxt: st.holdLast?.txt }) });
    (st.mypos ||= []).push(pos);
    await sendTG(`📌 Takipte: ${pos.sym} ${pos.K}${pos.type} ${ex.d.slice(8, 10)}.${ex.d.slice(5, 7)} ×${pos.qty} @ $${pos.px}${pos.tgtU ? ` · hedef ${pos.tgtU}` : ""}${pos.stopU ? ` · stop ${pos.stopU}` : ""}\nUyarılar: prim −%50 · +%100${pos.tgtU || pos.stopU ? " · dayanak hedef/stop" : ""} · vade günü kapanışa 30 dk. Kapatınca: /sattim ${pos.sym} ${pos.K}${pos.type}`);
    return true;
  }
  if (cmd === "/sattim") {
    const sym = String(args[0] || "").toUpperCase(), km = String(args[1] || "").toUpperCase().match(/^(\d+(?:\.\d+)?)([CP])$/);
    const i = (st.mypos || []).findIndex(p => p.sym === sym && (!km || (p.K === +km[1] && p.type === km[2])));
    if (i < 0) { await sendTG("Pozisyon bulunamadı. Kullanım: /sattim SPY 728C [satış fiyatı]"); return true; }
    const p = st.mypos.splice(i, 1)[0], sell = +String(args[2] || "").replace(",", ".");
    if (sell > 0 && p.px > 0) { (st.myTrades ||= []).push({ sym: p.sym, K: p.K, type: p.type, px: p.px, sell, ret: +(sell / p.px - 1).toFixed(4), bot: !!p.bot, d: nyDate() });
      if (st.myTrades.length > 300) st.myTrades.splice(0, st.myTrades.length - 300); }
    await sendTG(`✔️ ${p.sym} ${p.K}${p.type} takipten çıkarıldı${sell > 0 ? ` · sonuç ${sell >= p.px ? "+" : "−"}%${Math.abs(Math.round((sell / p.px - 1) * 100))} (${sell >= p.px ? "+" : "−"}$${Math.abs(Math.round((sell - p.px) * 100 * p.qty))})` : ""}.`);
    return true;
  }
  if (cmd === "/bildirim") {
    const a0 = String(args[0] || "").toLowerCase();
    if (a0 === "kapat") { st.pushSubs = []; writePushLocal(st.vapid, []); await sendTG("🔕 Telefon bildirimleri kapatıldı."); return true; }
    if (a0 === "test" || !a0) {
      const r = st.pushSubs?.length ? await sendPush("🔔 EAGLE-EYE test", "Telefon bildirimleri çalışıyor.") : [];
      await sendTG(st.pushSubs?.length ? `🔔 ${st.pushSubs.length} cihaza test gönderildi: ${pushResTxt(r)}` + (r.some(x => x.status === 403 || x.status === 401) ? "\n⚠️ 403/401 = cihazdaki abonelik eski anahtarla yapılmış → sitede 🔔 Bildirimleri aç'a tekrar bas, yeni kodu gönder." : "")
        : "🔔 Henüz kayıtlı cihaz yok. Sitede Backtest → 🔔 Bildirimleri aç → çıkan kodu /bildirim KOD olarak gönder."); return true;
    }
    const sub = parseSubCode(args.join(""));
    if (!sub) { await sendTG("⚠️ Kod okunamadı. Sitedeki kodu eksiksiz kopyalayıp /bildirim KOD olarak gönder."); return true; }
    st.pushSubs = [...(st.pushSubs || []).filter(s => s.endpoint !== sub.endpoint), sub].slice(-5);
    writePushLocal(st.vapid, st.pushSubs);
    const r = await sendPush("🔔 EAGLE-EYE bildirimleri açık", "Önemli fikirler, çıkışlar ve formasyonlar artık telefonuna gelecek.");
    await sendTG(`🔔 Cihaz eklendi (${st.pushSubs.length}/5). Test bildirimi: ${r.some(x => x.status === 201 || x.status === 200) ? "✅ gönderildi" : "⚠️ gönderilemedi: " + pushResTxt(r)}. Kapatmak için: /bildirim kapat`);
    return true;
  }
  if (cmd === "/model10") { await sendTG(st.aim ? fmtAim(st.aim) : "🧠 Model portföy bir sonraki taramada kurulur (sonra her hafta, ilk işlem günü 10:00 NY sonrası yenilenir)."); return true; }
  if (cmd === "/trade") { await sendTG(fmtTrades(tradeSummary(st.tradeBook || [], s => dailyCache.get(s)?.at(-1)?.close ?? null))); return true; }
  if (cmd === "/opsiyonlar") { const ok = optStats(st.optKarne || []);
    const mk = Object.fromEntries((st.optKarne || []).filter(o => !o.res && !o.shadow && o.mk).map(o => [o.sym + o.dir + o.hz, o.mk]));
    await sendTG(fmtOptBest(withMarks(optBest({ fast: CUR_FAST, exits: CUR_EXITS, morning: st.morning?.book || [], ideas: st.optIdeas || [], learn: ok.src, secOf: s => UNI.meta?.[s]?.sec || null, off: !!st.reg?.off, zs: { ctx: zsCtx(readMarket()), live: zsLiveOf(readMarket()) } }), mk)) + "\n\n" + fmtOptKarne({ ...ok, tp: tpStudy(st.optKarne || []), sg: srcGate(st.optKarne || []) }) + (st.hedge?.calm ? `\n🛡️ Ucuz koruma testi (SPY put, VIX < 14): ${st.hedge.pass ? "GEÇTİ — sakin piyasada uyarı açık" : "geçmedi — uyarı kapalı (bilgi)"} · sakin ${Math.round(st.hedge.calm.avg * 100)}% vs tüm günler ${Math.round(st.hedge.all.avg * 100)}% (1 ay)` : "")); return true; }
  if (cmd === "/seviye") { const ix = readMarket().idxp, f = (k, v) => `${k} $${v.S}${v.em ? ` · beklenen ±$${v.em} (${(v.S - v.em).toFixed(2)}–${(v.S + v.em).toFixed(2)})` : ""}${v.pc != null ? ` · P/C ${v.pc}` : ""}\n   ${[v.putWall ? `put duvarı ${v.putWall}` : "", v.flip ? `gamma dönüş ${v.flip}` : "", v.callWall ? `call duvarı ${v.callWall}` : ""].filter(Boolean).join(" · ") || "gamma seviyesi yok"}`;
    await sendTG(ix && (ix.SPY || ix.QQQ) ? ["📊 SPY / QQQ SEVİYELERİ", ...["SPY", "QQQ"].filter(k => ix[k]).map(k => f(k, ix[k]))].join("\n") : "📊 Seviyeler seans içinde 15 dk'da bir hesaplanır."); return true; }
  if (cmd === "/endeks") { await sendTG(fmtIxSig(readMarket())); return true; }   // 🦾 endeks / metal bot sinyali + karne (site ile aynı)
  if (cmd === "/egitim" || cmd === "/video") { const M = readMarket(); await sendTG(fmtVkKarne(M.vk, new Set(M.vk?.live || []), M)); return true; }
  if (cmd === "/kural") { const r = ruleCmd(st, args.join(" "), readMarket()); await sendTG(r.msg); return true; }   // 🔔 canlı kural aç/kapat (karar kullanıcıda)
  if (cmd === "/karar") { const list = kararlar(st), act = kararAksiyon(st, args.join(" "), list, nyDate()); if (act) { await sendTG(act); return true; } const btns = kararButonlari(list, st.kararDurum); await sendTG(kararOzet(st), btns.length ? { buttons: btns } : {}); return true; }
  if (cmd === "/hesap") { const eq = readMarket().paper?.equity || 100000; await sendTG(hesapKomut(args.join(" "), eq)); return true; }
  if (cmd === "/gunluk") { const sub = args[0]?.toLowerCase(); await sendTG(sub === "ekle" ? gunlukEkle(st, args.slice(1).join(" "), nyDate()) : gunlukKarne(st)); return true; }
  if (cmd === "/brifing") { const M = readMarket(), r = M.reg?.off ? "savunma / dağıtım" : "normal", rk = M.paper?.risk ? `ES %${(M.paper.risk.es * 100).toFixed(1)}` : "—"; await sendTG(sabahBrifing({ rejim: r, acikRisk: rk, makro: [], kararlar: kararlar(st), ulke: "ABD" })); return true; }
  if (cmd === "/kiyas" || cmd === "/kıyas") {
    const a = (args[0] || "").toUpperCase(), b = (args[1] || "").toUpperCase();
    if (!a || !b) { await sendTG("Kullanım: /kiyas AAPL MSFT"); return true; }
    const [rA, rB] = await Promise.all([dailyCache.get(a) || fetchDaily(a).catch(() => []), dailyCache.get(b) || fetchDaily(b).catch(() => [])]);
    await sendTG(kiyasKomut(a, b, rA, rB)); return true;
  }
  if (cmd === "/kayma") { await sendTG(kaymaKarne(st)); return true; }
  if (cmd === "/sifir") { const M = readMarket(); await sendTG(fmtZsKarne(M.zs?.split, zsLiveOf(M), M.zs?.fsplit)); return true; }
  if (cmd === "/haftaozet") { const pOf = s => dailyCache.get(s)?.at(-1)?.close ?? null, tr = tradeSummary(st.tradeBook || [], pOf); tr.week = (st.tradeBook || []).filter(t => t.res && t.res !== "YOK" && t.ret != null && t.end > shiftDays(nyDate(), -7)).map(t => ({ ret: t.ret }));
    await sendTG(fmtWeekly({ aim: st.aim, perf: null, trades: tr, optk: optStats(st.optKarne || []), paper: null, paperWk: null, today: nyDate() })); return true; }
  if (cmd === "/karnem") { await sendTG(myStats(st.myTrades) || "👤 Henüz fiyatlı kapanmış işlem yok. Satarken fiyat yaz: /sattim SPY 600C 3.10"); return true; }
  if (cmd === "/tutus") { await sendTG(st.holdLast?.txt ? `${st.holdLast.txt}\n(liste tarihi ${st.holdLast.d})` : "📈 Tutuş listesi henüz yok (haftanın ilk işlem günü ~15:30 NY gelir; yalnız ölçüm geçtiyse)."); return true; }
  if (cmd === "/pozisyonlarim") { await sendTG(fmtPositions(st.mypos, await myPosValues(st.mypos))); return true; }
  return false;
}
async function myPosValues(list) {
  const vals = {}, cache = {};
  for (const p of list || []) {
    const k = `${p.sym}|${p.expTs}`;
    cache[k] ??= await optionChain(p.sym, p.expTs).catch(() => null);
    const o = (p.type === "C" ? cache[k]?.calls : cache[k]?.puts)?.find(x => x.strike === p.K);
    if (o && o.bid > 0 && o.ask >= o.bid) vals[p.id] = (o.bid + o.ask) / 2;
    const et = cache[k]?.quote?.earningsTs; if (et) Object.defineProperty(vals, "e:" + p.id, { value: earnDay(et), enumerable: false });
  }
  return vals;
}
// Seans içinde (~10 dk): pozisyon uyarıları
export async function myPosStep(st, today) {
  if (!st.mypos?.length) return;
  st.mypos = st.mypos.filter(p => p.exp >= today);                                     // vadesi geçenler düşer
  if (!isOn(st.prefs, "pozisyon")) return;
  const vals = await myPosValues(st.mypos), live = await liveQuotes([...new Set(st.mypos.map(p => p.sym))]).catch(() => ({}));
  const toClose = ((await closeTsOf(today)) - Date.now()) / 60e3;
  let TPS;                                                                              // 🎯 kâr al ölçümü (bot karnesi, bir kez)
  for (const p of st.mypos) {
    const S = freshPrice(live[p.sym], Date.now(), 5 * 60e3) ?? (await quoteNow(p.sym).catch(() => null))?.price;
    for (const a of checkPos(p, { mid: vals[p.id], S, toCloseMin: toClose, today, earnD: vals["e:" + p.id] ?? null, tp: TPS ??= tpStudy(st.optKarne || []) })) if (await sendTG(a.text)) (p.alerts ||= {})[a.key] = Date.now();
  }
}
// Açılış öncesi (09:00–09:25 NY, günde 1): en likit 400 hisse içinde ön piyasada en çok açılan 8 (Alpaca IEX canlı)
// Yerel deneme: FORCE_STEPS=premarket,gunsonu,donus,formasyon,tutus → saat kapısı atlanır (gönderim DRY_RUN ile konsola)
const FS = k => (process.env.FORCE_STEPS || "").split(",").includes(k);
async function premarketStep(st) {
  const { mins, wd } = nyParts(), today = nyDate();
  if (!FS("premarket") && (st.pmDay === today || mins < 540 || mins >= 565 || wd === "Sat" || wd === "Sun")) return;
  st.pmDay = today;
  if (!isOn(st.prefs, "premarket") || (!FS("premarket") && (await isTradingDay(today)) === false)) return;
  const syms = Object.entries(UNI.meta || {}).filter(([, m]) => m?.dv > 0).sort((a, b) => b[1].dv - a[1].dv).slice(0, 400).map(([s]) => s);
  // İki kaynak: Alpaca IEX (seans öncesi işlem seyrek olabilir) + Yahoo seans öncesi fiyatı; taze olan (≤ 30 dk) kullanılır
  const now = Date.now(), fresh = v => v?.ts && now - v.ts <= 30 * 60e3;
  const [qa, qy] = await Promise.all([liveQuotes(syms).catch(() => ({})), premarketQuotes(syms).catch(() => ({}))]);
  const q = { ...qy }; for (const [s, v] of Object.entries(qa)) if (fresh(v) || !fresh(q[s])) q[s] = v;
  const list = pmMovers(q, now, 8);
  console.log(`[Açılış öncesi] Alpaca ${Object.values(qa).filter(fresh).length} · Yahoo ${Object.values(qy).filter(fresh).length} taze fiyat · hareketli ${list.length}`);
  if (!list.length) {
    const na = Object.values(qa).filter(fresh).length, ny = Object.values(qy).filter(fresh).length;
    await sendTG(na + ny ? `🌅 AÇILIŞ ÖNCESİ · %3+ boşlukla açılan likit hisse yok (${na + ny} hissede taze seans öncesi fiyat)`
      : "🌅 AÇILIŞ ÖNCESİ · ⚠️ seans öncesi fiyat alınamadı (Alpaca ve Yahoo boş) — hareketliler bugün gösterilemiyor", { panel: "premarket" });
    return;
  }
  for (const x of list) x.news = (await news(x.sym, 1).catch(() => []))[0]?.headline || null;
  if (await sendTG(fmtPmMovers(list, pmKarne(st.tradeBook)), { panel: "premarket" })) for (const x of list) tb(st, { hz: "intra", src: "Açılış öncesi", sym: x.sym, dir: x.dir, d: today, entry: x.entry, target: x.target, stop: x.stop, trig: true });
}
// Gün sonu (16:05–18:00 NY, günde 1): tek satır karne
async function eodStep(st, books) {
  const { mins, wd } = nyParts(), today = nyDate();
  if (!FS("gunsonu") && (st.eodDay === today || mins < 965 || mins > 1080 || wd === "Sat" || wd === "Sun")) return;
  st.eodDay = today;
  if (!isOn(st.prefs, "gunsonu") || (!FS("gunsonu") && (await isTradingDay(today)) === false)) return;
  const d0 = nyTs(today, 0, 0), ideas = (books?.fast?.ideas || []).filter(it => it.ts >= d0);
  const paper = await paperTrips(1).catch(() => null);
  const txt = fmtEod(ideas, paper, (st.taBook || []).filter(b => b.d === today).length, readMarket().movers);
  if (txt) await sendTG(txt, { panel: "gunsonu" });
}

async function nextTradingDay(today) {
  for (let k = 1; k <= 6; k++) {
    const d = shiftDays(today, k), wd = new Date(d + "T12:00:00Z").getUTCDay();
    if (wd === 0 || wd === 6) continue;
    if ((await isTradingDay(d).catch(() => null)) !== false) return d;
  }
  return shiftDays(today, 1);
}
async function earningsStep(st, today, mins) {
  st.earn ||= { day: null, open: [], closed: [] };
  // Çıkış: tepki günü 10:00 NY sonrası → iki bacağı sat
  for (let i = st.earn.open.length - 1; i >= 0; i--) {
    const x = st.earn.open[i];
    if (x.reactD > today || (x.reactD === today && mins < ER.EXIT_MIN)) continue;
    const ch = await optionChain(x.sym, x.expTs).catch(() => null);
    const val = straddleValue(ch, x.occC, x.occP);
    if (val == null && x.reactD === today) continue;                          // kotasyon yok → sonraki çalıştırmada tekrar
    if (x.paper) { await paperClose(x.occC).catch(() => null); await paperClose(x.occP).catch(() => null); }
    const ret = val != null ? val / x.cost - 1 : null;
    if (await sendTG(`🎯 KAPAT: ${x.sym} ${x.K}C + ${x.K}P — iki bacağı sat · ~$${val != null ? val.toFixed(2) : "—"} (${ret != null ? (ret >= 0 ? "+" : "") + (ret * 100).toFixed(0) + "%" : "kotasyon yok"})${x.paper ? " 🧾" : ""}`, { panel: "bilanco" })) {
      st.earn.open.splice(i, 1);
      if (ret != null) st.earn.closed.push({ sym: x.sym, d: x.d, ret: +ret.toFixed(4), ratio: x.ratio });
      if (st.earn.closed.length > 300) st.earn.closed.splice(0, st.earn.closed.length - 300);
    }
  }
  // Giriş: günde 1, 15:00–15:50 NY
  if (st.earn.day === today || mins < 900 || mins >= 950 || !isOn(st.prefs, "bilanco")) return;
  const nextDay = await nextTradingDay(today);
  const { text, buys } = await buildEarnings(today, nextDay, { earningsOn, reportDates, optionChain, fetchDaily, inUniverse: s => SYMS.includes(s) });
  if (text && !(await sendTG(text, { panel: "bilanco" }))) return;                                // alınacak yoksa mesaj yok
  st.earn.day = today;
  for (const b of buys) {
    const id = `earn-${b.sym}-${today}`;
    const q = PAPER_SRC.straddle ? paperQty(b.cost) : 0;                       // iki bacak aynı adet; maliyet = straddle · 🚦 paper kapalı (kanıt yok), mesaj sürer
    const pc = q ? await paperBuy(b.occC, b.cMid, id + "-C", q).catch(() => null) : null;
    const pp = pc ? await paperBuy(b.occP, b.pMid, id + "-P", q).catch(() => null) : null;
    if (q && !pp) await warnPaperFail(sendTG, pc ? b.occP : b.occC).catch(() => {});
    if (pc && !pp) await paperUnwind(pc, b.occC).catch(() => null);         // tek bacak kalmasın
    st.earn.open.push({ sym: b.sym, d: today, reactD: b.reactD, K: b.K, occC: b.occC, occP: b.occP, expTs: b.expTs, cost: b.cost, ratio: +b.ratio.toFixed(2), paper: !!(pc && pp) });
  }
}

const UNI = loadUniverse();
const SYMS = process.env.SYMBOLS ? process.env.SYMBOLS.split(",").map(s => s.trim().toUpperCase()).filter(Boolean) : [...new Set([...UNI.symbols, ...X10])];   // 10x adayları evren dışında da taranır
const FORCE = process.env.FORCE === "1";
const ETFS = ["SPY", "QQQ", "IWM"];                       // nötr (iron condor) fikirleri için endeks ETF'leri
const usd = v => (v == null ? "—" : "$" + (+v).toLocaleString("en-US", { maximumFractionDigits: 2 }));
const sgn = v => (v >= 0 ? "+" : "") + v;

// Günlük üst sınır: filtreyi geçenlerden yalnızca en kaliteli ilk N yeni sinyal gönderilir (gürültü freni).
export const DAY_CAP = { AL: +(process.env.MAX_AL_DAY || 10), SAT: +(process.env.MAX_SAT_DAY || 6) };
// Sektör sınırı: aynı gün aynı sektörden en çok SEC_CAP sinyal (aynı yönde) — 3 biyoteknoloji = tek bahis.
export const SEC_CAP = +(process.env.SEC_CAP || 3);
// Pozisyon boyutu (AL): portföyün RISK_SPOT'u stop'a kadar riske → boyut = risk ÷ stop mesafesi, en çok %MAX_POS.
export const RISK_SPOT = +(process.env.RISK_SPOT || 0.01), MAX_POS = +(process.env.MAX_POS || 0.10);
// 🧱 KIRILIM DURUM MAKİNESİ → trade karnesi (12-12, kullanıcı: motorda olmalı). Ölçüm (research/brk.mjs, 2015+, 1080 kırılım): hiçbir varyant
// kapıyı geçmedi → MESAJ YOK, yalnız canlı karne (lig ayrı satır) + site (Tara süzgeci, hisse sayfası) + /hisse. Olay gününün kapanışına yakın (15:45+) bir kez.
export const BR_SRC = { O: "Kırılım retest", C: "Kırılım konsol.", X: "Sahte kırılım" };
// 🧱 SAHTE KIRILIM → ℹ bilgi mesajı (#78, kullanıcı 12-12: "bilgi olsun · elde varsa sat · opsiyonda PUT"): 2015+ 1080 kırılım, PUT +%1.17 ↔ plasebo 0.90,
// p 0.03, 3 dönem ✓ ama BH'de kaldı → ✅ değil ℹ · günde bir, kapanışa yakın (15:45+) · en çok 6 hisse · yalnız ALIM (PUT alımı, spot için "elde varsa sat")
const pcB = v => (v == null ? "—" : `${v >= 0 ? "+" : "−"}%${Math.abs(v * 100).toFixed(1)}`);
export const fmtFalseBr = (list, b = brPut(null), on = true) => (list?.length ? [b.ok && on
    ? `🧱 SAHTE KIRILIM → PUT AL (✅ ölçümle kanıtlı · ${b.d}: 20g fazla ${pcB(b.m)}${b.c != null ? ` ↔ rastgele ${pcB(b.c)}` : ""} · p ${b.p ?? "—"} · dönem ${b.d3.map(x => (x ? "✓" : "✗")).join("")})`
    : `🧱 SAHTE KIRILIM · ℹ bilgi (${!on ? "/kural ile kapalı" : `son ölçüm ${b.d}: kapıyı geçmedi`})`,
  ...list.map(x => `🔴 ${x.sym} ~${x.p.toFixed(2)} · direnç ${x.lo}–${x.hi} kırıldı, geri döndü · elde varsa SAT · PUT alım fikri${x.contract ? `: ${x.contract}` : ""}${x.st ? ` · stop ${x.st}` : ""}`),
  "Ufuk ~20 işlem günü · stop kırılım tepesinin üstünde kapanış"].join("\n") : null);
export async function brFalseStep(st, rows, today, mins) {
  if (mins < 945 || st.brMsgD === today || !isOn(st.prefs, "kirilim")) return 0;
  st.brMsgD = today;
  const xs = rows.filter(r => r.br?.e === "X" && r.p > 0 && !IDX_ETF[r.s]).slice(0, 6); if (!xs.length) return 0;
  const r = await riskFreeRate().catch(() => 0.04), out = [];
  for (const x of xs) { const o = await pickOpt(st, "Sahte kırılım", x.s, "P", r, 20, 45, 30, today).catch(() => null);
    out.push({ sym: x.s, p: x.p, lo: x.br.lo, hi: x.br.hi, st: x.br.st ?? null, contract: o?.txt || null, opt: o }); }
  const bf = await loadFiles([BRK_FILE]).catch(() => READ_FAILED), txt = fmtFalseBr(out, brPut(bf === READ_FAILED ? null : bf[BRK_FILE]), autoOk(st, "sahte"));
  if (txt && await sendTG(txt, { panel: "kirilim" })) for (const x of out) if (x.opt)
    await oi(st, { src: "Sahte kırılım", hz: "swing", sym: x.sym, dir: "P", contract: x.contract, S: x.p, target: null, stop: x.st, why: "sahte kırılım (2 kapanışla dirence geri döndü)", d: today }, x.opt);
  return out.length;
}
export function brBook(st, rows, today, mins) {
  if (mins < 945 || st.brD === today) return 0;
  let n = 0;
  for (const r of rows) { const b = r.br; if (!b || !BR_SRC[b.e] || !(r.p > 0)) continue;
    const up = b.e !== "X", R = b.st ? Math.abs(r.p - b.st) : null;
    if (tb(st, { hz: "m", src: BR_SRC[b.e], sym: r.s, d: today, dir: up ? "C" : "P", entry: r.p, stop: b.st, target: up ? (b.fx?.[0] ?? b.tg) : R ? +(r.p - 2 * R).toFixed(2) : null })) n++; }
  st.brD = today; return n;
}
// ⚠ Hisse AL kenar haritası (12-11, 6330 fikir): üç dönemde de SPY'ın gerisinde kalan sektör → fikir kalır, uyarı eklenir (kullanıcı kararı: dışlama yok)
// 12-12 (#75) 2017+ yeniden eğitim: Kamu hizmetleri +%0.4 (dönem −++) → 2 yıllık "3 dönem geride" bulgusu tutmadı, uyarı kaldırıldı · yalnız ⛔ (BH + aralık + 3 dönem) sektör buraya girer
export const SEC_WARN = {};
// 📅 #78 (kullanıcı onayı 12-12): 2017+ kenar haritası (34.316 Hisse AL) — SPY'a göre tümü +%0.0 · yalnız Bilgi Teknolojisi ✅ (+%1.1, 3 dönem +)
export const SEC_OK = { "Information Technology": "✅ Bilgi Teknolojisi: 2017+ Hisse AL SPY'ı geçti (+%1.1, 3 dönemde de)" };
export const SEC_INFO = "ℹ bilgi: 2017+ Hisse AL bu sektörde SPY'ı geçmedi";
export const secWarn = (s, sec) => (s?.signal === "AL" ? SEC_WARN[sec] || SEC_OK[sec] || (sec ? SEC_INFO : null) : null);
export const sizeFor = s => (s.signal === "AL" && s.stopLoss && s.price > s.stopLoss)
  ? +Math.min(MAX_POS, RISK_SPOT / ((s.price - s.stopLoss) / s.price)).toFixed(3) : null;
// signals kalite sırasıyla gelir (scanAll). Aynı gün aynı sinyal tekrar gönderilmez; kota dolunca kalanlar bekler.
export function pickFresh(signals, sent, cap = DAY_CAP, secOf = s => UNI.meta?.[s]?.sec || null) {
  sent.n ||= { AL: 0, SAT: 0 };
  sent.sec ||= {};
  const out = [];
  for (const s of signals) {
    if (sent.map[s.sym] === s.signal) continue;
    if ((sent.n[s.signal] || 0) >= (cap[s.signal] ?? 0)) continue;
    const sec = secOf(s.sym), sk = sec && `${s.signal}|${sec}`;
    if (sk && (sent.sec[sk] || 0) >= SEC_CAP) continue;
    sent.map[s.sym] = s.signal; sent.n[s.signal] = (sent.n[s.signal] || 0) + 1;
    if (sk) sent.sec[sk] = (sent.sec[sk] || 0) + 1;
    s.sizePct = sizeFor(s);
    out.push(s);
  }
  return out;
}

// ---------- Mesaj biçimleri ----------
export function fmtSignal(a) {                                         // sade: varlık · giriş · hedef · stop
  const parts = [`${a.signal === "AL" ? "🟢" : "🔴"} ${a.sym} ${a.signal} ${usd(a.price)}`];
  if (a.target1 && a.signal === "AL") parts.push(`hedef ${usd(a.target1)}`);
  if (a.stopLoss && a.signal === "AL") parts.push(`stop ${usd(a.stopLoss)}`);
  if (a.vkN) parts.push(a.vkN);                                           // 🎬 karnede kanıtlı video kuralı notu
  return parts.join(" · ");
}

const SIG_KEYS = ["sym", "signal", "price", "confidence", "adx", "rsi", "rs60", "stopLoss", "target1", "rr", "dip", "mom12", "hi52", "sizePct", "edgeTag", "vkN"];
export const compactSignal = a => Object.fromEntries(SIG_KEYS.map(k => [k, a[k]]));

// /sinyaller: filtreyi geçen TÜM sinyaller, AL ve SAT ayrı başlıklarla (kalite sırasıyla). Kesme yok.
export function fmtSignalList(ls) {
  const al = ls.signals.filter(s => s.signal === "AL"), sat = ls.signals.filter(s => s.signal === "SAT");
  const L = [`📋 Son tarama (${ls.at}) · ${ls.analyzed ?? "?"} hisse · filtreyi geçen ${ls.signals.length}`];
  if (al.length) L.push("", `AL (${al.length})`, ...al.map(fmtSignal));
  if (sat.length) L.push("", `SAT (${sat.length})`, ...sat.map(fmtSignal));
  if (!ls.signals.length) L.push("", "Filtreyi geçen sinyal yok.");
  return L.join("\n");
}

export function fmtDetail(a, newsList = []) {
  if (!a) return "Veri alınamadı (sembol hatalı olabilir).";
  const L = [
    `🔎 ${a.sym} — ${usd(a.price)}${a.live ? " (canlı · IEX)" : " (Yahoo)"}`,
    `Seçim: ${a.pick ? (a.pick === "AL" ? "🟢 AL (momentum lideri geri çekilmede)" : "🔴 SAT (teyitli düşüş + zayıf momentum)") : "— (kurallara uymuyor)"}`,
    `Momentum 12a ${a.mom12 != null ? sgn(+(a.mom12 * 100).toFixed(1)) + "%" : "—"}${a.momRank != null ? ` (evren sırası ~%${Math.round(a.momRank * 100)})` : ""} · 52h zirveye ${a.hi52 != null ? "−" + ((1 - a.hi52) * 100).toFixed(1) + "%" : "—"} · 200g ort. ${a.a200 != null ? sgn(+(a.a200 * 100).toFixed(1)) + "%" : "—"}`,
    `Teknik motor: ${a.engSignal ?? a.signal} · güven %${a.confidence}${confNote(a.confidence, readMarket()?.calib?.bf)}${a.mod ? " · " + a.mod : ""}`,
    `Trend (haftalık): ${a.htf || "?"}${a.htfNote ? " · " + a.htfNote : ""}`,
    `ADX ${a.adx} · RSI ${a.rsi ?? "—"} · ATR ${a.atr ?? "—"}`,
    `60g getiri ${sgn(a.ret60)}% · SPY'a göre ${sgn(a.rs60)}%`,
    `Hacim temposu ${a.volPace}× · ort. işlem hacmi ${usd(Math.round(a.dollarVol / 1e6))}M`,
  ];
  if (a.stopLoss || a.target1) L.push(`Stop ${usd(a.stopLoss)} · Hedef1 ${usd(a.target1)} · Hedef2 ${usd(a.target2)} · R:R ${a.rr || "—"}`);
  if (a.entryHint) L.push(`Giriş: ${a.entryHint}`);
  if (Array.isArray(a.waitReasons) && a.waitReasons.length) L.push(`Bekleme nedenleri: ${a.waitReasons.slice(0, 3).join(" · ")}`);
  if (newsList.length) {
    L.push("", "📰 Son haberler:");
    for (const n of newsList) L.push(`• ${n.t ? n.t.slice(5, 10).split("-").reverse().join(".") + " " : ""}${n.headline}${n.source ? ` (${n.source})` : ""}`);
  }
  L.push("", "Opsiyon yapıları için: /opsiyon " + a.sym);
  return L.join("\n");
}

// Panel adresi (GitHub Pages): depo adından türetilir; yerelde boş
const PANEL_URL = (() => { const [o, r] = String(process.env.GITHUB_REPOSITORY || "").split("/"); return o && r ? `https://${o.toLowerCase()}.github.io/${r}/` : ""; })();
const HELP = [
  "🦅 EAGLE-EYE US IQ komutları",
  "/hisse SEMBOL — teknik analiz (örn. /hisse NVDA)",
  "/opsiyon SEMBOL — oynaklık panosu + en iyi 3 opsiyon yapısı (örn. /opsiyon AAPL)",
  "/sinyaller — son taramanın AL/SAT listesi",
  "/karne — gönderilen opsiyon fikirlerinin gerçekleşen sonuçları (model isabeti)",
  "/spotkarne — gönderilen spot sinyallerinin son 30 gündeki sonucu (SPY'a göre)",
  "/takip SEMBOL — sahip olduğun hisseyi izle (SAT seçimi, 200g kırılımı, zirveden −%8 uyarısı)",
  "/birak SEMBOL — takipten çıkar · /takiplerim — takip listesi",
  "/portfoy — model portföy (sanal, 15 slot; haftalık Cuma, aylık ve 3 aylık rapor otomatik gelir)",
  "/etf — SPY/QQQ kısa vade call/put sinyalinin durumu + ETF karnesi",
  "/sabah — açılış öncesi SPY/QQQ çağrılarının karnesi (mesaj her işlem günü ~08:00–09:30 NY)",
  "/veri — canlı veri denetimi: her kaynağın yaşı ve uyumu (Alpaca, Yahoo, opsiyon zinciri, VIX)",
  "/aldim SPY 728C 4.50 — pozisyonunu takibe al (vade gg.aa, adet, hedef X, stop Y isteğe bağlı) · /sattim SPY 728C · /pozisyonlarim",
  "/ani kapat · /ani ac — ani hareket mesajları (kapalıyken ölçüm gölgede sürer)",
  "/ayarlar — hangi mesajlar gelsin (aç/kapat) · /hesap 25000 1 — hesap ve işlem başı risk % → mesajlarda kontrat sayısı",
  "Teknik formasyonlar (Elliott, düşen trend kırılımı, dipten dönüş) ve 200 haftalık ortalama uyarıları her gün 15:30 NY'de (kapanışa 30 dk kala; TR kışın 23:30, yazın 22:30) otomatik gelir",
  "Piyasa panosu: temalar ve VIX/risk radarı sabah mesajında · olağandışı opsiyon hacmi 14:30 NY · içeriden toplu alımlar sabah · takvim Pazartesi",
  "/bildirim KOD — telefona doğrudan bildirim (sitede Backtest → 🔔) · /bildirim test · /bildirim kapat",
  "/model10 — yapay zekâ model portföyü (10 hisse, haftalık) · /trade — trade portföyü (vadeye göre) · /opsiyonlar — vadeye göre en iyi opsiyon fikirleri + opsiyon karnesi",
  "/lig — strateji ligi (bütün motorların son 90 gün gerçek sonucu) · /izle [SEMBOL…] — izleme listen (bildirim) · /izlebirak SEMBOL",
  "/zincir SEMBOL — opsiyon zinciri özeti (en yakın 2 vade, ATM ± 2 strike) · /sifir — sıfır toplam kuralları karnesi (spread, pahalı oynaklık, gamma, pin, kalabalık…) · /egitim — trade motoru eğitimi kuralları karnesi (uzama, RS, dağıtım günü, fincan-kulp, kademeli kâr…) · /kural — canlı kurallar (/kural KOD kapat · ac) · /endeks — S&P 500, NASDAQ 100, Russell, altın, gümüş bot sinyali + geçmiş karne · /seviye — SPY/QQQ gamma seviyeleri, beklenen hareket, P/C",
  "/degerle SEMBOL SEMBOL … — dışarıdan bir hisse listesini motordan geçir (ucuz mu, trend, momentum, büyüme, AL/SAT)",
  "/neden SEMBOL — botun o hisse hakkındaki görüşü (sinyal, trend, portföy, opsiyon fikri) · /haftaozet — haftalık özet (Cuma kapanışta kendiliğinden gelir)",
  "/karnem — senin işlemlerinin sonucu (bot fikriyle / kendi kararınla) · haftalık karar raporu her Cuma otomatik gelir",
  "/tutus — orta vadeli trend hisseleri (momentum liderleri; haftada 1 otomatik gelir)",
  "/fikirkarne — gün içi fikirler (ani hareket, kurulumlar), formasyon ve 200 haftalık ortalama fikirlerinin gerçek sonuçları",
  "/durum — bot durumu",
  "/yardim — bu liste",
  ...(PANEL_URL ? ["🌐 Panel (aynı fikirler, telefonda uygulama gibi): " + PANEL_URL] : []),
].join("\n");

// ---------- Değer (ucuz hisse) portföyü ----------
async function valueStep(st, today, mins, all, spyPx) {
  const px = new Map(all.map(a => [a.sym, a.price])), priceOf = s => px.get(s);
  st.vmodel ||= initValue(today, spyPx);
  const v = st.vmodel, due = !v.lastRebal || (v.lastRebal.slice(0, 7) !== today.slice(0, 7) && mins >= 600) || process.env.VALUE_FORCE === "1";
  if (due) {
    const byS = new Map(all.map(a => [a.sym, a]));
    const cands = UNI.symbols.filter(s => { const m = UNI.meta?.[s]; return byS.has(s) && (m?.idx === "SP500" || (m?.mcapB ?? 0) * 1e9 >= VCFG.MIN_MCAP_NQ); });
    const vq = await valuationQuotes(cands);
    // Ön eleme: İLERİ F/K'ya göre, SEKTÖR İÇİ sıra (ABD'de sektör F/K'ları çok farklı) → her sektörün en ucuzları, toplam 80
    const base = cands.map(s => ({ sym: s, ...vq[s], sec: UNI.meta?.[s]?.sec })).filter(r => r.price >= 10 && r.eps > 0 && r.fpe > 0 && r.fpe <= VCFG.MAX_FPE);
    const bySec = {};
    for (const r of base) (bySec[secKey(r.sec)] ||= []).push(r);
    for (const list of Object.values(bySec)) { list.sort((a, b) => a.fpe - b.fpe); list.forEach((r, i) => { r.pre = list.length > 1 ? 1 - i / (list.length - 1) : 1; }); }
    const pre = base.sort((a, b) => b.pre - a.pre || a.fpe - b.fpe).slice(0, 80);
    const rows = [];
    for (const r of pre) {
      const a = byS.get(r.sym);
      rows.push({ ...r, sec: UNI.meta?.[r.sym]?.sec, q: await qualityStats(r.sym).catch(() => null), hi52: a?.hi52 ?? null, pick: a?.pick ?? null, price: a?.price ?? r.price });
    }
    const picks = pickValue(rankValue(rows));
    if (picks.length >= 5) {                                       // veri eksikse dengeleme ertelenir (yanlış liste kurulmaz)
      const { bought, sold } = rebalanceValue(v, today, picks, priceOf);
      await sendTG(fmtValueTrades(bought, sold), { panel: "deger" });
    } else console.error(`[Değer] yetersiz veri (${picks.length} seçim) — dengeleme ertelendi`);
  }
  snapValue(v, today, priceOf, spyPx);
}

// ---------- Korku & Açgözlülük (CNN yöntemiyle kendi hesabımız) ----------
// Günde en çok 2 kez: ilk ihtiyaçta (sabah: dünkü kapanışlarla) ve 15:30 NY sonrası (kapanışa yakın değerlerle).
export async function getFG(st, late = false) {
  const today = nyDate();
  if (st.fg?.at === today && (!late || st.fg.late)) return st.fg;
  try {
    const s = await loadFG(fetchHistory, nyDate);
    const last = s.at(-1);
    if (!last) return st.fg || null;
    st.fg = { at: today, late, d: last.d, fg: last.fg, parts: last.parts, prev: s.at(-2)?.fg ?? null, wk: s.at(-6)?.fg ?? null };
  } catch (e) { console.error("[Korku/Açgözlülük]", e?.message || e); }
  return st.fg || null;
}
export function fmtFG(f) {
  if (!f) return "Korku & Açgözlülük: veri yok";
  const p = f.parts;
  return `😨 Korku & Açgözlülük ${f.fg}/100 — ${fgLabel(f.fg)}` + (f.prev != null ? ` (dün ${f.prev}, 1 hafta önce ${f.wk ?? "—"})` : "") +
    `\n   momentum ${p.mom} · oynaklık (VIX) ${p.vol} · güvenli liman ${p.haven} · riskli tahvil ${p.junk}` +
    (f.fg < 25 ? "\n   ↳ Aşırı korku: geçmişte 5–10 gün içinde SPY/QQQ ortalamada tabanın üstünde (alım yönü)." : "");
}

// ---------- Açılış öncesi mesaj ----------
async function completedCloses(sym, today) {
  const rows = await fetchDaily(sym).catch(() => []);
  return rows.filter(r => nyDate(new Date(r.ts)) < today).map(r => r.close);
}
async function morningStep(st, ctx) {
  const { mins, wd } = nyParts(), today = nyDate(), force = process.env.MORNING_FORCE === "1";
  st.morning ||= { book: [], day: null };
  // Geçmiş çağrıları o günün mumuyla sonuçlandır (günde 1)
  if (st.morning.settleDay !== today && st.morning.book.some(b => !b.res && b.d < today)) {
    st.morning.settleDay = today;
    await settleMorning(st.morning.book, today, async sym => (await fetchDaily(sym).catch(() => []))
      .map(r => ({ d: nyDate(new Date(r.ts)), open: r.open, high: r.high, low: r.low, close: r.close })));
  }
  if (!force && (wd === "Sat" || wd === "Sun" || mins < MORNING.START || mins >= MORNING.END || st.morning.day === today)) return;
  if (!force && !isOn(st.prefs, "sabah")) { st.morning.day = today; return; }               // /ayarlar ile kapatıldı
  if (!force && (await isTradingDay(today)) === false) { st.morning.day = today; console.log("Sabah: bugün işlem günü değil."); return; }
  const r = await ctx.r();
  const fgNow = await getFG(st);
  const chains = {};                                               // ETF başına tek zincir (0DTE…~3 hafta)
  const { text, calls } = await buildMorning({
    today,
    closesFor: s => completedCloses(s, today),
    vixCloses: () => completedCloses("^VIX", today),
    futQuote: s => quoteNow(s),
    // Ön piyasa SPY/QQQ: Alpaca IEX CANLI son işlem (≤ 10 dk) — ES/NQ vadeli Yahoo'da 10 dk gecikmeli olduğundan tercih edilir
    liveNow: async s => { const q = (await liveQuotes([s]).catch(() => ({})))[s]; return freshPrice(q, Date.now(), 10 * 60e3) ? q : null; },
    chainFor: async sym => (chains[sym] ??= await loadChain(sym, r, { minDte: 0, maxDte: 25, targets: [0, 1, 7, 18] })),
    headlines: async () => (await news("SPY", 4)).map(n => n.headline),
    fearGreed: async () => fmtFG(fgNow),
    fg: fgNow?.fg ?? null,
  });
  const macEv = await macroEvents().catch(() => []), macro = fmtMacroDay(macEv, today), macroNext = fmtMacroTomorrow(macEv, today);   // CPI / istihdam / FOMC bugün & yarın uyarısı
  const vl = await vixLine(today).catch(() => null), rl = await radarLine(today).catch(() => null), kl = await kalshiLine().catch(() => null);   // 🗓 #86 Kalshi ℹ
  const thf = await loadFiles([THEME_FILE]).catch(() => READ_FAILED), thCfg = thf === READ_FAILED ? null : thf[THEME_FILE];
  const thRows = Object.fromEntries(await Promise.all(THEMES.map(async ([e]) => [e, (await fetchDaily(e).catch(() => [])).filter(r => nyParts(new Date(r.ts)).date < today)])));
  const th = fmtThemes(themeTable(thRows), thCfg), cal = wd === "Mon" && st.cal?.d ? fmtCalendar(st.cal.ev, st.cal.earn) : null;
  // Seans dışı fiyat (23/5 işlemde gece + açılış öncesi): SPY/QQQ dünkü kapanışa göre · bugünün bilançoları
  const favs = [...new Set(st.fav || [])].filter(s => s !== "SPY" && s !== "QQQ").slice(0, 40);
  const pq = await premarketQuotes(["SPY", "QQQ", ...favs]).catch(() => ({})), favL = favLine(pq, favs), ext = ["SPY", "QQQ"].filter(s => pq[s]?.price > 0 && pq[s].prev > 0)
    .map(s => `${s} ${pq[s].price.toFixed(2)} (${pq[s].price >= pq[s].prev ? "+" : "−"}%${Math.abs((pq[s].price / pq[s].prev - 1) * 100).toFixed(2)})`);
  const er = (st.cal?.d === today ? st.cal.earn?.[today] : null) || [];
  const extra = [ext.length ? `${sessionOf().lab}: ${ext.join(" · ")}` : null,
    favL,
    er.length ? `💼 Bugün bilanço: ${er.map(x => x.sym + (x.time === "bmo" ? "↑" : x.time === "amc" ? "↓" : "")).join(" ")} (↑ açılış öncesi · ↓ kapanış sonrası)` : null].filter(Boolean).join("\n") || null;
  if (await sendTG([text, extra, vl, kl, rl, th, macro, macroNext, cal].filter(Boolean).join("\n\n"), { panel: "sabah", buttons: [[{ text: "⚡ SPY/QQQ durumu", data: "/etf" }, { text: "🌅 Sabah karnesi", data: "/sabah" }]] })) {
    st.morning.day = today;
    st.morning.book.push(...calls);
    st.om ||= initOptModel(today);
    for (const c of calls) queue(st.om, today, "W", c.sym, "C", `sabah skor ${c.score}`);   // haftalık kol
    if (st.morning.book.length > 400) st.morning.book.splice(0, st.morning.book.length - 400);
  }
}

// ---------- Canlı veri çapraz kontrolü (seans içinde): Alpaca IEX vs Yahoo, SPY ----------
export function crossProblem(alp, yq, now = Date.now()) {
  if (!alp?.price) return { problem: "SPY için Alpaca canlı fiyatı gelmedi", ageMin: null, diffPct: null };
  const ageMin = Math.round((now - alp.ts) / 60e3);
  const diffPct = yq?.price ? +((alp.price / yq.price - 1) * 100).toFixed(2) : null;
  const problem = ageMin > 5 ? `SPY canlı fiyatı ${ageMin} dk bayat` : diffPct != null && Math.abs(diffPct) > 0.3 ? `Alpaca ve Yahoo SPY fiyatı %${diffPct} farklı` : null;
  return { problem, ageMin, diffPct, alpaca: alp.price, yahoo: yq?.price ?? null };
}

// ---------- Veri sağlığı ----------
// liveMap: { SYM: {price, ts} } · of: taranan hisse sayısı. Sorun: Alpaca açıkken canlı fiyat < %50 ya da
// medyan yaş > 30 dk (seans içinde). Alpaca kapalıysa kaynak Yahoo (gecikmeli) olarak bildirilir.
export function dataHealth(liveMap, of, open = true, now = Date.now()) {
  const ages = Object.values(liveMap || {}).filter(q => q.ts).map(q => (now - q.ts) / 60e3).filter(isFinite).sort((a, b) => a - b);
  const live = ages.length, med = live ? Math.round(ages[Math.floor(live / 2)]) : null;
  const src = alpacaEnabled() ? "Alpaca (canlı IEX + SIP günlük)" : "Yahoo (gecikmeli, Alpaca anahtarı yok)";
  let problem = null;
  if (open && alpacaEnabled()) {
    if (live < of * 0.5) problem = `canlı fiyat yalnız ${live}/${of} hissede geldi`;
    else if (med > CANLI_YAS_DK) problem = `canlı fiyatlar bayat (medyan ${med} dk · ${ages.filter(a => a > CANLI_YAS_DK).length}/${live} hisse ${CANLI_YAS_DK} dk'dan eski)`;
  }
  return { at: fmtTR(), src, live, of, medAgeMin: med, problem };
}

// ---------- Spot karnesi ve haftalık rapor ----------
const daysAgo = (d, n) => new Date(Date.parse(d + "T12:00:00Z") - n * 864e5).toISOString().slice(0, 10);
function spotScored(st) {
  const p = st.lastPx?.p || {};
  return score(st.spotBook || [], s => p[s], st.lastPx?.spy);
}
export function weeklyReport(st, today, paperTxt = null, ideaTxt = null) {
  const sc = spotScored(st);
  const open = (st.optBook || []).filter(b => !b.closed);
  const L = [`📅 HAFTALIK RAPOR — ${today}`, "",
    fmtSpotReport(sc, daysAgo(today, 7), "📈 Bu haftanın spot sinyalleri"), "",
    fmtSpotReport(sc, daysAgo(today, 30), "📈 Son 30 gün"), "",
    fmtStats(stats(st.optBook || []))];
  if (paperTxt) L.push("", paperTxt);
  if (ideaTxt) L.push("", ideaTxt);
  { const pw = pushWeek(st.pushLog); if (pw) L.push("", pw); }
  if (st.fg) L.push("", fmtFG(st.fg));
  if (st.sectors?.top?.length) L.push("", fmtSectors(st.sectors));
  if (st.calib) L.push("", fmtCalib(st.calib));
  if (st.etf) L.push("", fmtEtfBook(st));
  if (st.morning?.book?.length) L.push("", fmtMorningBook(st.morning.book));
  if (Object.keys(st.watch || {}).length) L.push("", fmtWatch(st));
  if (open.length) {
    L.push("", "Açık opsiyon fikirleri:");
    for (const b of open) L.push(`• ${b.sym} ${b.code} ${b.legs.map(l => l.K + l.type).join("/")} (${b.exp}) · ${b.mark ? `güncel K/Z ${b.mark.pnl >= 0 ? "+" : ""}$${b.mark.pnl}` : "henüz değerlenmedi"}`);
  }
  L.push("", "ℹ Spot getirileri sinyal yönünde (SAT için düşüş = +). SPY'a göre = sinyalin piyasaya katkısı.");
  return L.join("\n");
}

// ---------- SPY/QQQ kapanışları (son eleman = güncel fiyat) ----------
async function etfCloses(sym) {
  const daily = dailyCache.get(sym) || (await fetchDaily(sym).catch(() => []));
  if (!daily.length) return null;
  dailyCache.set(sym, daily);
  const closes = daily.map(d => d.close);
  const live = (await liveQuotes([sym]).catch(() => ({})))[sym];
  if (live?.price > 0) {
    const lastD = nyDate(new Date(daily.at(-1).ts)), liveD = nyDate(new Date(live.ts));
    if (liveD === lastD) closes[closes.length - 1] = live.price;
    else if (liveD > lastD) closes.push(live.price);
  }
  return closes;
}

// ---------- Opsiyon: tek sembol ----------
async function optionsFor(sym, ivStore, r, spyRet60) {
  const spot = await analyze(sym, { spyRet60 }).catch(() => null);
  const daily = dailyCache.get(sym) || (await fetchDaily(sym));
  return analyzeOptions(sym, { spot, daily, r, hist: histOf(ivStore, sym) });
}

// ---------- Komutlar ----------
async function handleCommands(st, ivStore, ctx) {
  const { updates, offset } = await fetchCommands(st.tgOffset || 0);
  st.tgOffset = offset; writeTgOff(offset);
  for (const { text } of updates) {
    const [cmdRaw, arg] = text.split(/\s+/);
    const cmd = cmdRaw.toLowerCase().split("@")[0];
    if (await userCommand(st, cmd, text.split(/\s+/).slice(1)).catch(e => (console.error("[Komut]", e?.message || e), false))) continue;
    const sym = (arg || "").toUpperCase().replace(/[^A-Z.\-]/g, "");
    if (cmd === "/start" && /^izle_/i.test(arg || "")) {                       // sitedeki ⭐ listesi bağlantısı (t.me/<bot>?start=izle_AAPL_NVDA)
      st.fav = [...new Set(arg.slice(5).split("_").map(x => x.toUpperCase().replace(/-/g, ".")).filter(x => /^[A-Z.]{1,7}$/.test(x)))].slice(0, 40); writeFav(st.fav);
      await sendTG(`⭐ İzleme listen bağlandı (${st.fav.length}): ${st.fav.join(", ")}\nBu hisselerde fikir, formasyon, hacim ya da sinyal mesajı gelince telefonuna ayrıca bildirim gelir. Liste: /izle · çıkar: /izlebirak SEMBOL`);
    }
    else if (cmd === "/start" || cmd === "/yardim" || cmd === "/help") await sendTG(HELP);
    else if (cmd === "/izle") {
      const add = text.split(/\s+/).slice(1).map(x => x.toUpperCase().replace(/[^A-Z.]/g, "")).filter(Boolean);
      if (add.length) { st.fav = [...new Set([...(st.fav || []), ...add])].slice(0, 40); writeFav(st.fav); }
      await sendTG(st.fav?.length ? `⭐ İzleme listen (${st.fav.length}): ${st.fav.join(", ")}` : "⭐ İzleme listen boş. Ekle: /izle AAPL NVDA · ya da sitede ☆ İzle → Telegram'a bağla");
    } else if (cmd === "/izlebirak") {
      st.fav = (st.fav || []).filter(x => x !== sym); writeFav(st.fav);
      await sendTG(`⭐ ${sym} izleme listesinden çıkarıldı (${st.fav.length} kaldı).`);
    } else if (cmd === "/lig") {
      await sendTG(fmtLeague(league({ tradeBook: st.tradeBook, optKarne: st.optKarne, fast: ctx.ideas?.fast?.ideas || [], morning: st.morning?.book || [] })));
    }
    else if (cmd === "/hisse") {
      if (!sym) { await sendTG("Kullanım: /hisse SEMBOL (örn. /hisse AAPL)"); continue; }
      const live = (await liveQuotes([sym]))[sym] || null;
      const spy = await ctx.spy();
      const [a, nw] = await Promise.all([analyze(sym, { live, spyRet60: spy.ret60 }).catch(() => null), news(sym, 5).catch(() => [])]);
      const ai = a ? await aiComments([aiItem(a)], aiVeri(st, { [sym]: live?.ts })) : {};   // haber başlıkları kanıt paketine girmez (#96)
      const brRows = dailyCache.get(sym) || await fetchDaily(sym).catch(() => []), brL = brRows.length >= 260 ? fmtBr(brCompact(brRows, prep(brRows), brMA(brRows, prep(brRows)))) : null;
      await sendTG(fmtDetail(a, nw) + (brL ? `\n${brL}` : "") + (ai[sym] ? `\n\n🧠 ${ESLESTI}: ${ai[sym]}` : a && aiEnabled() ? `\n\n${aiGuvenli()}` : ""), { buttons: a ? [[{ text: "📊 Opsiyon analizi", data: `/opsiyon ${sym}` }, { text: "👁️ Takip et", data: `/takip ${sym}` }]] : null });
      if (a && chartsEnabled() && dailyCache.get(sym)?.length > 30) await sendPhoto(chartUrl(sym, dailyCache.get(sym), { stop: a.stopLoss, target: a.target1 }), `${sym} · son ~6 ay · 50g/200g ortalama${a.pick ? " · stop/hedef" : ""}`);
    } else if (cmd === "/zincir") {
      if (!sym) { await sendTG("Kullanım: /zincir SEMBOL (örn. /zincir NVDA)"); continue; }
      const c0 = await optionChain(sym).catch(() => null), nx = (c0?.expirations || []).find(e => e > c0?.exp), c1 = nx ? await optionChain(sym, nx).catch(() => null) : null;
      const near = c0?.exp && (c0.exp - Date.now() / 1e3) / 864e2 < 2 ? [c1] : [c0, c1], z = c0 ? chainSnap(near.filter(Boolean).length ? near : [c0], c0.quote?.price || 0) : null;
      await sendTG(z ? [`⛓️ ${sym} OPSİYON ZİNCİRİ · hisse $${z.S}`, ...z.ex.flatMap(e => [`— vade ${e.exp.slice(8, 10)}.${e.exp.slice(5, 7)} · CALL al/sat (IV · hacim) | K | PUT al/sat (IV · hacim)`,
        ...e.rows.map(r => `${r.c ? `${r.c.b}/${r.c.a} (${r.c.iv ? Math.round(r.c.iv * 100) : "—"} · ${r.c.v})` : "—"} | ${r.K} | ${r.p ? `${r.p.b}/${r.p.a} (${r.p.iv ? Math.round(r.p.iv * 100) : "—"} · ${r.p.v})` : "—"}`)])].join("\n") : `⛓️ ${sym}: opsiyon zinciri alınamadı.`);
    } else if (cmd === "/degerle") {
      const syms = text.split(/\s+/).slice(1).join(" ").split(/[\s,;]+/).filter(Boolean);
      if (!syms.length) { await sendTG("Kullanım: /degerle SEMBOL SEMBOL … (örn. /degerle JPM COP VZ) — en çok 60 hisse"); continue; }
      await sendTG(await degerleRun(st, syms, "", ctx), { panel: "analiz" });
    } else if (cmd === "/neden") {
      if (!sym) { await sendTG("Kullanım: /neden SEMBOL (örn. /neden NVDA)"); continue; }
      const a = await analyze(sym, { live: (await liveQuotes([sym]))[sym] || null, spyRet60: (await ctx.spy()).ret60 }).catch(() => null);
      await sendTG(nedenText(st, sym, a, readMarket()));
    } else if (cmd === "/opsiyon") {
      if (!sym) { await sendTG("Kullanım: /opsiyon SEMBOL (örn. /opsiyon NVDA)"); continue; }
      await sendTG(`⏳ ${sym} opsiyon zinciri analiz ediliyor…`);
      const res = await optionsFor(sym, ivStore, await ctx.r(), (await ctx.spy()).ret60).catch(e => ({ sym, error: e.message }));
      await sendTG(fmtAnalysis(res));
    } else if (cmd === "/karne") {
      await sendTG(fmtStats(stats(st.optBook || [])));
    } else if (cmd === "/takip") {
      if (!sym) { await sendTG("Kullanım: /takip SEMBOL (örn. /takip AAPL)"); continue; }
      const a = await analyze(sym, { live: (await liveQuotes([sym]))[sym] || null, spyRet60: (await ctx.spy()).ret60 }).catch(() => null);
      if (!a) { await sendTG(`⚠️ ${sym}: veri alınamadı.`); continue; }
      await sendTG(addWatch(st, sym, a.price, nyDate())
        ? `👁️ ${sym} takibe alındı ($${a.price}). SAT seçimi, 200g ortalama kırılımı ve zirveden −%8 geri çekilmede uyarı gelir.`
        : `${sym} zaten takipte.`);
    } else if (cmd === "/birak") {
      await sendTG(removeWatch(st, sym) ? `${sym} takipten çıkarıldı.` : `${sym || "?"} takipte değil.`);
    } else if (cmd === "/takiplerim") {
      await sendTG(fmtWatch(st));
    } else if (cmd === "/veri") {
      await sendTG((await liveAudit(st)).text);
    } else if (cmd === "/fikirkarne") {
      const pr = await paperOptReport(30).catch(() => null);
      await sendTG(fmtIdeaReport(ctx.ideas) + "\n\n" + fmtTaBook(st.taBook) + (pr ? "\n" + pr : "") + (st.tune ? "\n" + fmtTune(st.tune) : "") + "\n" + fmtEarnBook(st.earn?.closed));
    } else if (cmd === "/sabah") {
      await sendTG(fmtMorningBook(st.morning?.book) + (st.morning?.day ? `\nSon sabah mesajı: ${st.morning.day}` : ""));
    } else if (cmd === "/etf") {
      const lines = [];
      for (const s of ETFS_FAST) lines.push(fmtEtfState(s, etfState(await etfCloses(s))));
      lines.push(fmtFG(await getFG(st)));
      await sendTG(["⚡ SPY/QQQ KISA VADE (call alımı)", ...lines, "", fmtEtfBook(st)].join("\n"));
    } else if (cmd === "/portfoy") {
      const today = nyDate();
      const txt = st.model ? fmtModel(st.model, "💼 MODEL PORTFÖY — son 7 gün", shiftDays(today, -7)) : "Model portföy ilk tarama gününde başlar.";
      const paper = await paperSummary(st);
      await sendTG(txt + "\n\n" + fmtOptModel(st.om, shiftDays(today, -7)) + "\n\n" + fmtValue(st.vmodel, st.vmodel && periodStats(st.vmodel, shiftDays(today, -7)), "💎 DEĞER (UCUZ HİSSE) PORTFÖYÜ — son 7 gün") + (paper ? "\n\n" + paper : ""));
    } else if (cmd === "/spotkarne") {
      const today = nyDate();
      await sendTG(fmtSpotReport(spotScored(st), daysAgo(today, 30), "📈 SPOT SİNYAL KARNESİ — son 30 gün") +
        `\n(fiyatlar: son tarama ${st.lastPx?.at || "—"})`);
    } else if (cmd === "/sinyaller") {
      const ls = st.lastScan;
      if (!ls) await sendTG("Henüz tarama yok.");
      else await sendTG(fmtSignalList(ls));
    } else if (cmd === "/durum") {
      const ls = st.lastScan;
      await sendTG([
        "🦾 EAGLE-EYE US IQ — durum",
        `Evren: ${SYMS.length} hisse (S&P 500 + Nasdaq, likidite filtreli${UNI.updated ? ", " + UNI.updated.slice(0, 10) : ""})`,
        `Son tarama: ${ls ? ls.at : "yok"} · analiz edilen ${ls?.analyzed ?? 0}`,
        `Veri: ${st.data ? `${st.data.src} · canlı fiyat ${st.data.live}/${st.data.of} · medyan yaş ${st.data.medAgeMin ?? "—"} dk · ölçüm ${st.data.at}` : (alpacaEnabled() ? "Alpaca açık" : "Yahoo (gecikmeli)")}` +
          (st.data?.problem ? `\n⚠️ ${st.data.problem}` : ""),
        await (async () => { if (!alpacaEnabled()) return "🔑 Alpaca anahtarı: ❌ tanımlı değil (GitHub → Settings → Secrets → ALPACA_KEY_ID + ALPACA_SECRET_KEY)";
          const acc = await paperAccount().catch(() => null);
          return `🔑 Alpaca anahtarı: ✅ tanımlı · paper hesap: ${acc ? `✅ okundu (sanal bakiye $${Math.round(+acc.equity).toLocaleString("en-US")})` : `⚠️ okunamadı (${String(paperState.lastErr || "?").slice(0, 60)})`} · otomatik paper işlem: ${paperEnabled() ? "açık" : "kapalı (PAPER_TRADE=1 değil)"}`; })(),
        ...[fmtRisk(readMarket().paper?.risk)].filter(Boolean),   // 🧯 #87 paper kuyruk riski (gölge) — site paper kartı ile aynı
        `🧠 Yapay zekâ: ${!aiEnabled() ? "❌ ANTHROPIC_API_KEY tanımlı değil (yorum ve Model 10 seçimi nicel)" : `✅ anahtar var${aiState.lastOk ? ` · son başarı ${fmtTR(new Date(aiState.lastOk))}` : ""}${aiState.lastErr ? ` · ⚠️ son hata: ${aiState.lastErr}` : ""}`}${st.aim ? ` · Model 10: ${st.aim.by === "ai" ? "yapay zekâ seçimi" : `nicel${st.aim.aiErr ? ` (${st.aim.aiErr})` : ""}`}` : ""}`,
        "Kaynaklar: hisse canlı fiyat = Alpaca IEX · günlük mumlar = Alpaca SIP (15 dk gecikmeli; yoksa Yahoo) · opsiyon zinciri = Yahoo (~15 dk gecikmeli) · haber = Alpaca/Benzinga · Investing.com kullanılmaz.",
        (ps => `🔔 Telefon bildirimi: ${ps?.n ? `${ps.n} cihaz${ps.last ? ` · son gönderim ${fmtTR(new Date(ps.last.ts))} TR ${ps.last.res.map(x => (x.st >= 200 && x.st < 300 ? "✅" : `⚠️ ${x.st || "ağ"}${x.why ? " " + x.why : ""}`)).join(" ")}` : " · henüz gönderim yok"}` : "kayıtlı cihaz yok (sitede Backtest → 🔔 Bildirimleri aç → kodu /bildirim KOD)"}${process.env.NTFY_TOPIC ? " · ntfy açık" : ""}`)(pushStatus()),
        `IV geçmişi: ${Object.keys(ivStore).length} sembol · son kayıt ${st.lastIvDay || "yok"}`,
        `AL kuralı: momentum en iyi %${Math.round((1 - CFG.MOM_TOP) * 100)} · zirvenin %${Math.round((1 - CFG.HI52_MAX) * 100)}–${Math.round((1 - CFG.HI52_MIN) * 100)} altı · hacim ≥ ${usd(CFG.MIN_DVOL / 1e6)}M`,
        `Opsiyon: yalnız alım · put ${OCFG.PUTS ? "açık" : "kapalı"} · çıkış ${OCFG.LONG_TP != null ? "+%" + Math.round(OCFG.LONG_TP * 100) : "hedefsiz"} / ${OCFG.LONG_SL != null ? "−%" + Math.round(OCFG.LONG_SL * 100) : "stopsuz"} / ${OCFG.LONG_DTE}g`,
        "", fmtFG(st.fg), "", fmtCalib(st.calib), "", `Seans: ${sessionOf().lab} · opsiyon ${sessionOf().opt ? "AÇIK" : "kapalı (yalnız 09:30–16:00 ET)"}`,
        "", (await import("./istek.mjs")).fmtIstek(readMarket()?.istek),
        ...(PANEL_URL ? ["", "🌐 Panel: " + PANEL_URL] : []),
      ].join("\n"));
    } else if (cmd.startsWith("/")) await sendTG(`Bilinmeyen komut: ${cmdRaw}\nKomut listesi: /yardim`);
  }
}

// ---------- Opsiyon: günlük fikirler ----------
// Yönlü adaylar: en güçlü AL/SAT sinyalleri (opsiyon likiditesi için yüksek hacimli olanlar).
// Nötr adaylar: endeks ETF'leri + yönsüz (ADX<20) en likit hisseler → oynaklık pahalıysa iron condor.
// Yalnız alım modunda nötr hisseler atlanır (yönsüz alım önerilmez) ve yönlü aday sayısı artırılır.
async function dailyOptionIdeas(signals, all, ivStore, r, spyRet60) {
  const liquid = a => a.dollarVol >= 150e6 && a.price >= 15;
  const [nAl, nSat] = OCFG.LONG_ONLY ? [14, OCFG.PUTS ? 10 : 0] : [10, 6];   // SAT adayları long put için (OPT_PUTS=0 ise taranmaz)
  const dirC = [...signals.filter(s => s.signal === "AL" && liquid(s)).slice(0, nAl), ...signals.filter(s => s.signal === "SAT" && liquid(s)).slice(0, nSat)];
  const neuC = OCFG.LONG_ONLY ? [] : all.filter(a => liquid(a) && (a.signal === "NÖTR" || a.adx < 20)).sort((a, b) => b.dollarVol - a.dollarVol).slice(0, 8);
  const etfSpots = await Promise.all(ETFS.map(s => analyze(s, { spyRet60 }).catch(() => null)));
  const cands = [...dirC, ...neuC, ...etfSpots.filter(Boolean)];
  const seen = new Set(), out = [];
  for (const spot of cands) {
    if (seen.has(spot.sym)) continue;
    seen.add(spot.sym);
    const res = await analyzeOptions(spot.sym, { spot, daily: dailyCache.get(spot.sym), r, hist: histOf(ivStore, spot.sym), top: 1 }).catch(() => null);
    if (res?.ideas?.[0]) out.push({ sym: spot.sym, idea: res.ideas[0], reasons: res.reasons });
  }
  out.sort((a, b) => b.idea.score - a.idea.score);
  return { ideas: diversify(out), scanned: seen.size };
}

// Yoğunlaşma koruması: hepsi aynı yönde/sektörde 6 fikir = tek bir büyük bahis. Aynı stratejiden en çok 3,
// aynı sektörden en çok 2, aynı yönden (yukarı/aşağı) en çok 4. Kurala uymayanlar GÖNDERİLMEZ
// (alternatif yoksa 6 yerine 3 fikir gitmesi, 6 kopya bahisten iyidir); /opsiyon ile tek tek bakılabilir.
export function diversify(list, n = 6) {
  const sec = s => UNI.meta?.[s]?.sec || "?";
  const cnt = { code: {}, sec: {}, dir: {} }, inc = (m, k) => (m[k] = (m[k] || 0) + 1);
  const ok = [];
  for (const x of list) {
    const d = x.idea.dir ?? 0, c = x.idea.code, s = sec(x.sym);
    if (ok.length < n && (cnt.code[c] || 0) < 3 && (s === "?" || (cnt.sec[s] || 0) < 2) && (d === 0 || (cnt.dir[d] || 0) < 4)) {
      ok.push(x); inc(cnt.code, c); inc(cnt.sec, s); inc(cnt.dir, d);
    }
  }
  return ok;
}

// ---------- Tarama kümesi ----------
// Alpaca varsa her run TAM evren (toplu veri, ~60 istek). Yoksa Yahoo istek sınırına takılmamak için:
// TAM tarama saatte bir; aradaki run'larda en likit CORE_N hisse + son taramanın sinyalleri.
function pickScanSet(st) {
  if (alpacaEnabled() || process.env.SYMBOLS) return { syms: SYMS, full: true };
  if (!st.lastFullScanTs || Date.now() - st.lastFullScanTs > 55 * 60e3) return { syms: SYMS, full: true };
  const core = SYMS.slice(0, +(process.env.CORE_N || 300));          // evren likiditeye göre sıralı
  const keep = (st.lastScan?.signals || []).map(s => s.sym);
  return { syms: [...new Set([...core, ...keep])], full: false };
}

// ---------- Ana ----------
// ⚡ HIZLI KOMUT: döngü her ~20 sn'de bunu çalıştırır (bot/cmd.mjs). Yeni komut yoksa Gist'e hiç dokunmaz (yalnız Telegram'a bakar);
// varsa durumu yükler, komutları cevaplar, kaydeder. Tarama (run.mjs) ile aynı anda çalışmaz (döngü sıralı).
const TGOFF = join(process.env.RUNNER_TEMP || tmpdir(), "eagle_tgoff.json");
function readTgOff() { try { return JSON.parse(readFileSync(TGOFF, "utf8")).off ?? null; } catch { return null; } }
function writeTgOff(off) { try { writeFileSync(TGOFF, JSON.stringify({ off })); } catch {} }
export async function commandsOnly() {
  const off = readTgOff();
  if (off != null) { const peek = await fetchCommands(off); if (!peek.updates.length) { if (peek.offset !== off) writeTgOff(peek.offset); return 0; } }
  const files = await loadFiles([STATE_FILE, IVHIST_FILE, IDEA_FILES.fast]);
  if (files === READ_FAILED) return 0;
  const st = files[STATE_FILE], ivStore = files[IVHIST_FILE]; IVS = ivStore; setTgSade(st.prefs); setRiskGate(st.paperRisk);   /* 🛑 #104 risk tavanı: son ölçülen ES */
  setMomCuts(st.momCuts); writeFav(st.fav || []);
  const ideaBooks = { fast: files[IDEA_FILES.fast] }; CUR_FAST = ideaBooks.fast?.ideas || []; CUR_EXITS = ideaBooks.fast?.exits || {};
  let _r = null, _spy = null;
  const ctx = { r: async () => (_r ??= await riskFreeRate()), spy: async () => (_spy ??= await spyReturn60()), ideas: ideaBooks };
  const before = st.tgOffset;
  await handleCommands(st, ivStore, ctx);
  if (st.tgOffset === before && off != null) return 0;
  if (st.prefsDirty) { if (!gistEnabled() || await saveFiles({ [PREFS_FILE]: st.prefs })) delete st.prefsDirty; }
  await saveFiles({ [STATE_FILE]: st });
  return 0;
}

export async function main() {
  const t0 = Date.now();
  const files = await loadFiles([STATE_FILE, IVHIST_FILE, IDEA_FILES.fast]);   // fikir dosyaları YALNIZ OKUNUR
  if (files === READ_FAILED) {                // durum bilinmiyor → hiçbir şey yazma, tekrar sinyal spam'i de yapma
    console.log("⚠️ Gist okunamadı (geçici) — bu run atlandı, durum korunuyor.");
    return 0;
  }
  const st = files[STATE_FILE], ivStore = files[IVHIST_FILE]; IVS = ivStore; setTgSade(st.prefs); setRiskGate(st.paperRisk);   /* 🛑 #104 risk tavanı: son ölçülen ES */
  writeFav(st.fav || []);
  if (!st.botUser) st.botUser = await botUsername().catch(() => null);
  if (st.botUser) writeMarket({ botUser: st.botUser });
  if (PANEL_URL && !process.env.DRY_RUN && st.menuApp !== PANEL_URL && await setMenuApp(PANEL_URL)) st.menuApp = PANEL_URL;   // Telegram menü düğmesi → site (Mini App)
  if (!gistEnabled()) console.log("ℹ Gist yapılandırılmamış — durum kalıcı değil (yerel test).");
  setMomCuts(st.momCuts);   // son tam taramanın momentum eşikleri (tek sembol analizi + çekirdek tarama için)
  let ivDirty = false;

  // --- ZİNCİR BOŞLUĞU: run.mjs normalde 7/24 ~10 dk'da bir çalışır. 45 dk'dan uzun sessizlik = bot durmuştu → haber ver ---
  if (gistEnabled() && st.lastRunTs && Date.now() - st.lastRunTs > 45 * 60e3) {
    const gm = Math.round((Date.now() - st.lastRunTs) / 60e3);
    const alive = await chainAlive(st.lastRunTs).catch(() => null), sure = gm >= 120 ? `${(gm / 60).toFixed(1)} saat` : `${gm} dk`;   // 12-11: 403'te bot çalışıyordu ama "durdu" dendi
    await sendTG(alive ? `⚠️ GitHub'a ${sure} yazılamadı (${fmtTR(new Date(st.lastRunTs))} TR'den beri) — bot çalıştı, Telegram mesajları gitti; site, karne ve durum kaydı bu sürede güncellenmedi. Düzeldi.`
      : `⚠️ BOT ${gm >= 120 ? `${(gm / 60).toFixed(1)} SAAT` : `${gm} DK`} ÇALIŞMADI — son çalışma ${fmtTR(new Date(st.lastRunTs))} TR. ` +
      `Bu sürede sinyal/alarm kaçmış olabilir; şimdi yeniden çalışıyor.`);
  }
  st.lastRunTs = Date.now();

  // Tembel bağlam: komutlar gerektiğinde bir kez hesaplanır
  let _r = null, _spy = null;
  const ideaBooks = { fast: files[IDEA_FILES.fast] };
  CUR_FAST = ideaBooks.fast?.ideas || []; CUR_EXITS = ideaBooks.fast?.exits || {};
  // TELEFON BİLDİRİMİ (web push): anahtar bir kez üretilir (özel durum dosyasında), açık anahtar siteye; biten abonelikler temizlenir
  st.vapid ||= genVapid(); st.pushSubs ||= [];
  { const dead = readPushLocal()?.dead || []; if (dead.length) st.pushSubs = st.pushSubs.filter(s => !dead.includes(s.endpoint)); }
  st.pushLog = mergePushLog(st.pushLog, readPushLocal()?.log);                                // 📶 teslim kaydı durumda da saklanır (zincir yeniden başlayınca kaybolmaz)
  writePushLocal(st.vapid, st.pushSubs, undefined, undefined, st.pushLog); writeMarket({ vapid: st.vapid.pub });                 // 15 dk artık plan: fikir defteri yok
  const ctx = { r: async () => (_r ??= await riskFreeRate()), spy: async () => (_spy ??= await spyReturn60()), ideas: ideaBooks };

  await handleCommands(st, ivStore, ctx);
  await degerleRequest(st, ctx).catch(e => console.error("[Değerle]", e?.message || e));
  if (st.prefsDirty) { if (!gistEnabled() || await saveFiles({ [PREFS_FILE]: st.prefs })) delete st.prefsDirty; }   // 15 dk / ani hareket süreçleri okur
  await premarketStep(st).catch(e => console.error("[Açılış öncesi]", e?.message || e));
  const suK = nyDate() + ":" + Math.floor(nyParts().mins / 180);                                  // 3 saatte bir (araştırma gün içinde biter → aynı gün görünür)
  if (st.suPubD !== suK) await loadFiles([SETUPS_FILE, REB_FILE]).then(f => { if (f !== READ_FAILED) { writeMarket({ setups: setupsSum(f[SETUPS_FILE]), reb: f[REB_FILE]?.d ? f[REB_FILE] : null }); st.suPubD = suK; } }).catch(() => {});   // 🧪 site kurulum kartı (günde bir)
  await eodStep(st, ideaBooks).catch(e => console.error("[Gün sonu]", e?.message || e));

  // --- AÇILIŞ ÖNCESİ (07:30–09:29 NY, işlem günü, günde 1): SPY/QQQ gün içi eğilim + hedef/stop ---
  await morningStep(st, ctx).catch(e => console.error("[Sabah]", e?.message || e));

  const open = await isMarketOpen();
  if (!open && !FORCE) {
    console.log("⏰ ABD piyasası kapalı — tarama yok.");
    { const P = nyParts(); await marketStep(st, nyDate(), P.mins, [], P.wd).catch(e => console.error("[Pano]", e?.message || e));
      await kanitStep(st, nyDate(), P.wd).catch(e => console.error("[Kanıt]", e?.message || e)); }   // temalar · takvim · içeriden alımlar kapalıyken de
    // Site "Tara": piyasa kapalıyken de dolu kalsın — son yayından 6 saat geçtiyse son kapanışlarla bir kez tara ve yaz
    let allC = [];
    const needAim = !st.aim && isOn(st.prefs, "model10") && Date.now() - (st.aimTryTs || 0) > 3600e3;   // model portföy hiç kurulmadıysa kapalıyken de son kapanışlarla kur (saatte en çok 1 deneme)
    if (needAim) st.aimTryTs = Date.now();
    if (needAim || (panelEnabled() && (!st.scanPubTs || Date.now() - st.scanPubTs > 6 * 3600e3) && !(Date.now() - (st.scanTryTs || 0) < 3600e3))) {
      st.scanTryTs = Date.now();                                             // yazma başarısızsa her 10 dk'da tam tarama yapmasın (1 saatte 1 dene)
      try {
        const spy = await ctx.spy(); allC = (await scanAll(SYMS, { liveMap: {}, spyRet60: spy.ret60 })).all;
        if (panelEnabled()) { st.scanPubTs = 0; await scanPublishStep(st, allC, nyDate()); }
      } catch (e) { console.error("[Tara]", e?.message || e); }
    }
    { const P = nyParts(); await portfolioStep(st, nyDate(), P.mins, allC, P.wd, ideaBooks, UNI).catch(e => console.error("[Portföy]", e?.message || e));
      await researchSummary(st, nyDate(), P.mins, P.wd).catch(e => console.error("[Araştırma özeti]", e?.message || e));
      await gapShStep(st, nyDate(), P.mins, { wd: P.wd, send: t => sendTG(t, { panel: "karne" }) }).then(s => { if (s || st.gapShWhy) writeMarket({ ...(s ? { gapSh: s } : {}), ...(st.gapShWhy ? { gapShWhy: st.gapShWhy } : {}) }); }).catch(e => console.error("[Boşluk gölge]", e?.message || e));   // 🧪 ileri ölçüm, mesaj yok
      await kanitStep(st, nyDate(), P.wd).catch(e => console.error("[Kanıt]", e?.message || e));   // ✅ kanıt karnesi (#79)
      await pedStep(st, nyDate(), P.mins, P.wd).catch(e => console.error("[Kayma]", e?.message || e));
      await fundStep(st, nyDate(), P.mins).catch(e => console.error("[Temel veri]", e?.message || e)); await ixhStep(st, nyDate()).catch(e => console.error("[Endeks geçmişi]", e?.message || e)); await ixSigStep(st, nyDate()).catch(e => console.error("[Endeks sinyali]", e?.message || e)); await ordersStep(st, nyDate()).catch(() => {}); }   // model · trade · opsiyon · paper → site (kapalıyken de)
    { const P = nyParts(), d = nyDate();                                         // kapanıştan sonra günün son 1G grafiği (bir kez)
      if (st.intraFin !== d && st.intraTs && nyParts(new Date(st.intraTs)).date === d && P.mins >= 960 && P.mins < 1080 && await intraStep(st, d, true)) st.intraFin = d;
      { const W = {}; for (const s of st.fav || []) W[s] = "⭐ listende"; for (const p of st.mypos || []) W[p.sym] = "açık pozisyon";
        await extStep(st, [...new Set([...Object.keys(W), "SPY", "QQQ", "IWM", ...THEMES.map(([e]) => e), ...SYMS])], { watch: W,                 // 🌙 seans dışı fiyat → site (ext.json) · bot dar: yalnız izlenenler
          publish: E => publishPanel(E, "ext.json").then(ok => { if (ok) writeMarket({ ext: { ts: E.ts, k: E.k, src: E.src, n: E.n } }); return ok; }), send: t => sendTG(t, { keep: true }) }).catch(e => { st.extDiag = { ts: Date.now(), err: String(e?.message || e).slice(0, 80) }; console.error("[🌙]", e?.message || e); });
        if (st.extDiag) writeMarket({ extDiag: st.extDiag }); }
      if (!st.ihTs || (st.ihPart !== false && Date.now() - st.ihTs > 20 * 60e3) || (st.ihFin !== d && st.intraTs && nyParts(new Date(st.intraTs)).date === d && P.mins >= 965 && P.mins < 1080)) { if (await ihStep(st, true)) st.ihFin = d; } else if (["oncesi", "sonrasi"].includes(sessionOf().k)) await ihStep(st); }   // ⏱ kapanış sonrası son saatlik (ya da hiç yazılmadıysa)
    await saveFiles({ [STATE_FILE]: st });
    return 3;
  }

  const today = nyDate(), { mins } = nyParts();
  const { syms: scanSyms, full } = pickScanSet(st);
  const [liveMap, spy] = await Promise.all([liveQuotes(scanSyms, { fill: true }), ctx.spy()]);   // eski IEX → 15 dk gecikmeli SIP yedeği
  const { signals, analyzed, all, cuts } = await scanAll(scanSyms, { liveMap, spyRet60: spy.ret60 });
  if (full) st.lastFullScanTs = Date.now();
  if (cuts) st.momCuts = cuts;
  const spyPx = liveMap.SPY?.price ?? spy.rows?.at(-1)?.close ?? null;
  console.log(`Tarama (${full ? "TAM" : "çekirdek"}): ${analyzed}/${scanSyms.length} analiz · ${signals.length} sinyal · canlı fiyat ${Object.keys(liveMap).length} · ${((Date.now() - t0) / 1e3).toFixed(0)}s`);

  // --- VERİ SAĞLIĞI: canlı fiyat kaç hissede geldi, ne kadar taze? Seans içinde sorun varsa günde 1 uyarı ---
  st.data = dataHealth(liveMap, scanSyms.length, open);
  // Seans içinde SPY çapraz kontrolü: Alpaca canlı fiyatı taze mi, Yahoo ile uyumlu mu?
  if (alpacaEnabled() && isRegularHours()) {
    const [alp, yq] = await Promise.all([liveQuotes(["SPY"]).then(m => m.SPY).catch(() => null), quoteNow("SPY").catch(() => null)]);
    st.data.cross = crossProblem(alp, yq);
    if (st.data.cross.problem && !st.data.problem) st.data.problem = st.data.cross.problem;
    console.log(`Çapraz kontrol SPY: Alpaca ${st.data.cross.alpaca ?? "—"} (${st.data.cross.ageMin ?? "—"} dk) · Yahoo ${st.data.cross.yahoo ?? "—"} · fark %${st.data.cross.diffPct ?? "—"}`);
  }
  st.data.sip = Object.values(liveMap).filter(q => q.d).length;
  console.log(`Veri: ${st.data.src} · canlı ${st.data.live}/${st.data.of} · medyan yaş ${st.data.medAgeMin ?? "—"} dk · gecikmeli SIP yedeği ${st.data.sip}`);
  writeMarket({ veri: { ts: Date.now(), live: st.data.live, of: st.data.of, med: st.data.medAgeMin, sip: st.data.sip, problem: st.data.problem || null } });   // canlı teşhis (cd)
  if (st.data.problem && st.dataWarnDay !== today && isRegularHours()) {
    st.dataWarnDay = today;
    await sendTG(`⚠️ VERİ UYARISI — ${st.data.problem}\nSinyaller gecikmeli/eksik fiyatla üretilmiş olabilir. Kaynak: ${st.data.src}.`);
  }
  // --- SENİN POZİSYONLARIN: her çalıştırmada (~10 dk) uyarı kontrolü ---
  await myPosStep(st, today).catch(e => console.error("[Pozisyon]", e?.message || e));

  // --- SİTE TARA SEKMESİ (20 dk'da bir) ---
  await scanPublishStep(st, all, today).catch(e => console.error("[Tara]", e?.message || e));
  if (mins >= 575) await intraStep(st, today);                                  // 09:35 NY'den itibaren
  if (mins >= 605 || !st.ihTs) await ihStep(st);                                // ⏱ saatlik grafik: 10:05 NY'den itibaren 30 dk'da bir

  // --- PİYASA PANOSU (temalar, hareketliler, takvim, opsiyon akışı, içeriden alımlar) ---
  await marketStep(st, today, mins, all, nyParts().wd).catch(e => console.error("[Pano]", e?.message || e));
  await portfolioStep(st, today, mins, all, nyParts().wd, ideaBooks, UNI, true).catch(e => console.error("[Portföy]", e?.message || e));
  await pedStep(st, today, mins, nyParts().wd).catch(e => console.error("[Kayma]", e?.message || e));
  await fundStep(st, today, mins).catch(e => console.error("[Temel veri]", e?.message || e));
  await ixhStep(st, today).catch(e => console.error("[Endeks geçmişi]", e?.message || e));
  await ixSigStep(st, today).catch(e => console.error("[Endeks sinyali]", e?.message || e));
  await ordersStep(st, today).catch(() => {});

  // --- AŞIRI SATIM → HIZLI DÖNÜŞ (15:30–15:50 NY, günde 1): kaliteli + 200g üstü + RSI(2) < 5 + 20g ort. − 2 ATR ---
  // Ölçüm (research/rebound.mjs, 2015 sonrası 100 likit hisse): ort. +%1.04 / 3.8 gün, kazanan %71 (rastgele gün +%0.27 / 2.5 gün)
  if ((FS("donus") || (st.rebDay !== today && mins >= 930 && mins < 950)) && isOn(st.prefs, "donus")) {
    await reboundStep(st, today, all).catch(e => console.error("[Dönüş]", e?.message || e));
  }
  if (st.evxDay !== today && mins >= 945) await evxStep(st, today, all).catch(e => console.error("[Olay]", e?.message || e));   // #86 · 15:45 NY
  if (st.secM !== today.slice(0, 7) && mins >= 945) await secStep(st, today).catch(e => console.error("[Sektör lideri]", e?.message || e));   // #86 · ayın ilk işlem günü 15:45 NY
  if (st.vbwDay !== today && mins >= 575) await vixBwStep(st, today).catch(e => console.error("[VIX ters yapı]", e?.message || e));   // #85 · 09:35 NY, günde bir

  // --- 1–2 AY TUTUŞ LİSTESİ (haftada 1) ---
  if ((FS("tutus") || (st.holdWk !== weekKey(today) && mins >= 930 && mins < 950)) && isOn(st.prefs, "tutus")) {
    await holdStep(st, today).catch(e => console.error("[Tutuş]", e?.message || e));
  }

  // --- TEKNİK FORMASYONLAR + 200 HAFTALIK ORTALAMA (günde 1; 200 WMA'nın çok sayıda Yahoo çağrısı EN SONA: önceki adımların opsiyon zincirleri etkilenmesin) ---
  if ((FS("formasyon") || (st.taDay !== today && mins >= 930 && mins < 950)) && (isOn(st.prefs, "formasyon") || isOn(st.prefs, "wma200"))) {
    await taStep(st, today, nyParts().wd).catch(e => console.error("[Formasyon]", e?.message || e));
  }

  // --- BİLANÇO STRADDLE: giriş 15:00–15:50 NY (günde 1), çıkış tepki günü 10:00 NY sonrası ---
  await earningsStep(st, today, mins).catch(e => console.error("[Bilanço]", e?.message || e));

  // --- EŞİK AYARI (günde 1): karneye göre 15 dk skor ve ani hareket σ eşiği → abd_tune.json (süreçler okur) ---
  if (st.tune?.d !== today) {
    const prev = st.tune, t = tuneAll(ideaBooks, today);
    if (!gistEnabled() || await saveFiles({ [TUNE_FILE]: { idx: t.idx.value, fast: t.fast.value, d: today } })) {
      st.tune = t;
      if (prev && (prev.idx?.value !== t.idx.value || prev.fast?.value !== t.fast.value)) await sendTG("🎚 EŞİK DEĞİŞTİ\n" + fmtTune(t));
    }
  }
  // --- GÜNLÜK CANLI VERİ DENETİMİ (seansın ilk taraması, 09:35 NY sonrası): tüm kaynakların yaşı/uyumu Telegram'a ---
  if (isRegularHours() && st.auditDay !== today && mins >= 575) {
    const a = await liveAudit(st).catch(e => ({ text: "🔎 Canlı veri denetimi yapılamadı: " + (e?.message || e) }));
    if (await sendTG(a.text, { panel: "veri" })) st.auditDay = today;
  }

  // --- Spot sinyalleri: aynı gün aynı sinyali tekrar gönderme ---
  if (!st.sent || st.sent.date !== today) st.sent = { date: today, map: {}, n: { AL: 0, SAT: 0 } };
  // Faz 7: kalite + sektör rotasyonu → AL/SAT öncelik sırası ve etiketleri (sinyal silinmez)
  await rankEdge(st, signals, { secOf: s => UNI.meta?.[s]?.sec || null, closesOf: async e => (await fetchDaily(e)).map(r => r.close), qualityStats, today })
    .catch(e => console.error("[Faz7]", e?.message || e));
  const fresh = pickFresh(signals, st.sent);
  const held = signals.filter(x => st.sent.map[x.sym] !== x.signal).length;   // kota yüzünden bekleyenler
  const firstOfDay = st.lastHeaderDay !== today;
  if (fresh.length && isOn(st.prefs, "spot")) {                         // yeni sinyal yoksa mesaj yok
    // Haber duygusu (son 48 saat başlıkları) — yalnız BİLGİ etiketi, kurala girmez (research/news.mjs ölçümüne kadar)
    if (alpacaEnabled()) for (const s of fresh) {
      const t = newsTag(newsSentiment(await news(s.sym, 20).catch(() => []), Date.now() - 2 * 864e5));
      if (t) s.edgeTag = s.edgeTag ? `${s.edgeTag} · ${t}` : t;
    }
    { const M = readMarket(), live = new Set(M.vk?.live || []) /* yayındaki canlı = kanıt + onay */, earn = {}; for (const [d, l] of Object.entries(M.cal?.earn || {})) for (const x of l || []) if (x?.sym && !(earn[x.sym] <= d)) earn[x.sym] = d;
      const vixL = live.size || M.vk?.meta?.ok ? await fetchDaily("^VIX").catch(() => null) : null, macL = live.size || M.vk?.meta?.ok ? await macroLive().catch(() => null) : null;   // canlı etiketler ölçümle aynı veriyle (#86)
      if (live.size || M.vk?.meta?.ok) for (const s of fresh.filter(z => z.signal === "AL")) {       // 🎬 yalnız karnede kanıtlanmış video kuralları not düşer (fikir silinmez)
        const t = { sym: s.sym, d: today, entry: s.price }, tags = [...vkEntryTags(t, { book: st.tradeBook, earn, rs: readRS(), ordersDown: M.orders?.down }), ...vkBarTags(t, dailyCache.get(s.sym) || [], dailyCache.get("SPY") || [], vixL, dailyCache.get("QQQ") || null, macL)];
        const mv = M.vk?.meta, n = [vkNote(tags, live), mv?.ok && metaScore(mv, { vt: tags, conf: s.confidence ?? s.conf }) >= mv.thr ? "🧠 meta-etiket üst yarı (kanıtlı)" : ""].filter(Boolean).join(" · "); if (n) s.vkN = n; } }
    for (const s of fresh) { const w = secWarn(s, UNI.meta?.[s.sym]?.sec); if (w) s.vkN = s.vkN ? `${s.vkN} · ${w}` : w; }   // ⚠ kenar haritası: 3 dönem SPY'ın gerisinde (kullanıcı: yalnız uyarı)
    const al = fresh.filter(s => s.signal === "AL"), sat = fresh.filter(s => s.signal === "SAT");
    let m = `🇺🇸 HİSSE SİNYALLERİ · SPY 60g ${sgn(spy.ret60)}%\n`;
    // Kesme YOK: liste zaten günlük kotayla sınırlı; uzun mesaj sendTG'de satır sınırından parçalanır.
    if (al.length) m += `\nAL (${al.length})\n` + al.map(fmtSignal).join("\n") + "\n";
    { const bl = al.length >= RISK.MIN ? await betsLine(al.map(s => ({ sym: s.sym, dir: "C" }))).catch(() => null) : null; if (bl) m += bl + "\n"; }
    if (sat.length) m += `\nSAT (${sat.length})\n` + sat.map(fmtSignal).join("\n") + "\n";
    if (analyzed === 0) m += "\n⚠️ Hiçbir sembol analiz edilemedi — veri kaynağı sorunu olabilir.\n";
    if (held) m += `\n+${held} sinyal daha: /sinyaller\n`;
    const ai = await aiComments(fresh.map(x => aiItem(x, { sector: UNI.meta?.[x.sym]?.sec })), aiVeri(st, Object.fromEntries(fresh.map(x => [x.sym, liveMap[x.sym]?.ts]))));
    if (Object.keys(ai).length) m += `\n🧠 ${ESLESTI} (${AI_MODEL})\n` + Object.entries(ai).map(([k, v]) => `• ${k}: ${v}`).join("\n") + "\n";
    else if (aiEnabled() && fresh.length) m += `\n${aiGuvenli()}\n`;
    const btn = fresh.slice(0, 16).map(s => ({ text: `${s.signal === "AL" ? "🟢" : "🔴"} ${s.sym}`, data: `/hisse ${s.sym}` }));
    if (await sendTG(m, { panel: "hisse", buttons: Array.from({ length: Math.ceil(btn.length / 4) }, (_, k) => btn.slice(k * 4, k * 4 + 4)) })) {
      st.lastHeaderDay = today;
      logSignals((st.spotBook ||= []), fresh, today, spyPx);           // canlı spot karnesi
      for (const x of fresh.filter(z => z.signal === "AL")) tb(st, { hz: "m", src: "Hisse AL", sym: x.sym, d: today, entry: x.price, target: x.target1, stop: x.stopLoss, conf: x.confidence ?? null });
      st.om ||= initOptModel(today);                                     // 3 aylık kol: en iyi 2 AL (call) + en iyi SAT (put)
      fresh.filter(x => x.signal === "AL").slice(0, 4).forEach(x => queue(st.om, today, "Q", x.sym, "C", "spot AL"));   // likit olan ilk 2 alınır
      fresh.filter(x => x.signal === "SAT").slice(0, 2).forEach(x => queue(st.om, today, "Q", x.sym, "P", "spot SAT"));  // likit olan ilk 1 alınır
    } else {
      // Gönderilemeyen sinyaller "gönderildi" sayılmaz → sonraki run'da tekrar denenir (kaybolmaz).
      for (const s of fresh) {
        delete st.sent.map[s.sym]; st.sent.n[s.signal]--;
        const sec = UNI.meta?.[s.sym]?.sec, sk = sec && `${s.signal}|${sec}`;
        if (sk && st.sent.sec?.[sk]) st.sent.sec[sk]--;
      }
      console.error(`⚠️ Spot mesajı gönderilemedi — ${fresh.length} sinyal sonraki run'da tekrar denenecek.`);
    }
  } else console.log("Yeni spot sinyali yok — mesaj gönderilmedi.");

  // --- TAKİP LİSTESİ uyarıları ---
  if (Object.keys(st.watch || {}).length) {
    const alerts = checkWatch(st, new Map(all.map(a => [a.sym, a])), today);
    if (alerts.length) await sendTG("👁️ TAKİP UYARISI\n\n" + alerts.join("\n"));
  }

  // --- MODEL PORTFÖY (sanal): AL seçimleri → 15 slot, eşit ağırlık; çıkış stop/hedef/21 gün; günlük özsermaye ---
  {
    const px = new Map(all.map(a => [a.sym, a.price]));
    st.model ||= initModel(today, spyPx);
    const newAls = (fresh || []).filter(s => s.signal === "AL" && st.sent.map[s.sym] === "AL");
    const { bought, sold } = stepModel(st.model, today, newAls, s => px.get(s), spyPx);
    if (bought.length || sold.length) {
      const L = ["💼 MODEL PORTFÖY — işlem"];
      for (const b of bought) L.push(`🟢 ALINDI ${b.sym} $${b.px} (~$${b.alloc.toLocaleString("en-US")})`);
      for (const s of sold) L.push(`${s.ret >= 0 ? "✅" : "❌"} SATILDI ${s.sym} · ${s.why} · ${s.td} gün · ${(s.ret * 100).toFixed(1)}% ($${s.pnl})`);
      L.push(`Açık ${Object.keys(st.model.pos).length}/${MCFG.SLOTS} · özsermaye $${Math.round(equity(st.model, s => px.get(s))).toLocaleString("en-US")}`);
      await sendTG(L.join("\n"));
    }
    // AYLIK / 3 AYLIK RAPOR: yeni ayın (çeyreğin) ilk işlem günü 10:00 NY sonrası, önceki dönemi özetler
    if (mins >= 600 || process.env.MODEL_REPORT_FORCE === "1") {
      const { out, ym, q } = dueReports(st.model, today);
      const pxOf = s => px.get(s);
      if (out.includes("monthly") || process.env.MODEL_REPORT_FORCE === "1") {
        const end = prevMonthEnd(today);
        if (await sendTG(fmtModel(st.model, `📆 MODEL PORTFÖY — AYLIK RAPOR (${end.slice(0, 7)})`, prevMonthEnd(end), pxOf, end) + "\n\n" + fmtOptModel(st.om, prevMonthEnd(end), end) + "\n\n" + fmtValue(st.vmodel, st.vmodel && periodStats(st.vmodel, prevMonthEnd(end), end), "💎 DEĞER (UCUZ HİSSE) PORTFÖYÜ — aylık"))) st.model.lastMonthly = ym;
      }
      if (out.includes("quarterly") || process.env.MODEL_REPORT_FORCE === "1") {
        const end = prevQuarterEnd(today);
        if (await sendTG(fmtModel(st.model, `🗓️ MODEL PORTFÖY — 3 AYLIK RAPOR (${end.slice(0, 7)} sonu)`, prevQuarterEnd(end), pxOf, end) + "\n\n" + fmtOptModel(st.om, prevQuarterEnd(end), end) + "\n\n" + fmtValue(st.vmodel, st.vmodel && periodStats(st.vmodel, prevQuarterEnd(end), end), "💎 DEĞER (UCUZ HİSSE) PORTFÖYÜ — 3 aylık"))) st.model.lastQuarterly = q;
      }
    }
  }

  // --- DEĞER (UCUZ HİSSE) PORTFÖYÜ: yeni ayın ilk işlem günü (10:00 NY sonrası) dengeleme, her turda değerleme ---
  if (full) await valueStep(st, today, mins, all, spyPx).catch(e => console.error("[Değer]", e?.message || e));

  // --- ALPACA PAPER (isteğe bağlı, PAPER_TRADE=1): aynı AL'leri gerçek dolumla sanal hesapta uygula ---
  if (paperEnabled()) {
    const newAls = (fresh || []).filter(s => s.signal === "AL" && st.sent.map[s.sym] === "AL");
    const tier = tierOf(st); st.paperTier = tier;   // kanıtla → büyüt
    const lines = await runPaper(st, today, hisseFren(st.esli) ? [] : newAls, tradingDays, { ayir: hacimKalan(st.optKarne, st.paperEq), risk: RISK_SPOT * tier.mult * kaynakCarpan(st.paperR?.hisse), maxPos: MAX_POS * kaynakCarpan(st.paperR?.hisse), hold: HOLD_DAYS });
    if (lines.length) await sendTG("💼 MODEL PORTFÖY (paper)\n" + lines.join("\n"));
  }

  // --- SPOT ÇIKIŞLARI: kayıtlı AL'lerde stop / hedef / 21 işlem günü; SAT'larda 21 gün sonucu ---
  if (st.spotBook?.length) {
    const px = new Map(all.map(a => [a.sym, a.price]));
    const exits = checkExits(st.spotBook, today, s => px.get(s), spyPx);
    if (exits.length && !(await sendTG(fmtExits(exits), { panel: "hisse" }))) {
      exits.forEach(b => { delete b.closed; });                       // gönderilemedi → sonraki run'da tekrar
    }
  }
  // /sinyaller için filtreyi geçen TÜM sinyaller (kısa alanlarla — Gist boyutu küçük kalsın)
  st.lastScan = { at: fmtTR(), analyzed, signals: signals.map(compactSignal) };
  writeSignals(signals.map(s => ({ sym: s.sym, signal: s.signal, price: s.price, target1: s.target1 ?? null, stopLoss: s.stopLoss ?? null, dollarVol: s.dollarVol ?? 0 })));   // 15 dk opsiyon hacmi (idx15) için

  // --- CANLI KALİBRASYON: kapanmış spot sinyallerinden yön avantajı (günde 1) → opsiyon motoruna ---
  if (st.calib?.at !== today) st.calib = calibrate(st.spotBook, today);
  setEdges(st.calib);

  // --- Opsiyon fikirleri: günde 2 kez (10:15 ve 14:00 NY; açılış spread'leri geniş olduğu için 10:15) ---
  const slot = mins >= 840 ? "PM" : mins >= 615 ? "AM" : null;
  const optKey = slot && `${today}-${slot}`;
  if ((optKey && st.lastOptKey !== optKey) || process.env.OPT_FORCE === "1") {
    const t1 = Date.now();
    const r = await ctx.r();
    const { ideas, scanned } = await dailyOptionIdeas(signals, all, ivStore, r, spy.ret60);
    st.lastOptKey = optKey;
    addIdeas((st.optBook ||= []), ideas.slice(0, 6), today);          // karneye kaydet (vade sonunda ölçülecek)
    if (ideas.length) await sendTG(fmtDailyIdeas(ideas.slice(0, 6), `🎯 OPSİYON FİKİRLERİ — ${slot === "PM" ? "öğleden sonra" : "sabah"}`),
      { panel: "opsiyon", buttons: [ideas.slice(0, 6).map(x => ({ text: `📊 ${x.sym}`, data: `/opsiyon ${x.sym}` }))] });
    console.log(`Opsiyon: ${ideas.length} fikir · ${((Date.now() - t1) / 1e3).toFixed(0)}s`);
  }

  // --- Karne: vadesi geçen fikirleri sonuçlandır (günde 1) ---
  if (st.optBook?.length && st.lastSettleDay !== today) {
    st.lastSettleDay = today;
    const done = await settle(st.optBook, today, async (sym, exp) => {
      const d = dailyCache.get(sym) || (await fetchDaily(sym));
      const bar = d.filter(b => nyDate(new Date(b.ts)) <= exp).pop();
      return bar ? bar.close : null;
    });
    if (done.length) {
      const lines = done.map(b => `${b.pnl >= 0 ? "✅" : "❌"} ${b.sym} ${b.code} (${b.exp}) → vade kapanışı $${b.close} · vadeye kadar tutulsaydı K/Z ${b.pnl >= 0 ? "+" : ""}$${b.pnl}` +
        (b.closed && b.closed.reason !== "vade" ? ` (kurallarla ${b.closed.d} kapandı: ${b.closed.pnl >= 0 ? "+" : ""}$${b.closed.pnl})` : "") +
        ` · tahmini EV +$${b.ev}, POP %${Math.round(b.pop * 100)}`);
      await sendTG("📒 Vadesi dolan opsiyon fikirleri (model kalibrasyonu)\n\n" + lines.join("\n") + "\n\n" + fmtStats(stats(st.optBook)));
    }
  }

  // --- Karne: açık fikirleri canlı fiyatla değerle, yönetim kurallarını uygula (günde 1, 15:00 NY sonrası) ---
  if (st.optBook?.length && ((mins >= 900 && st.lastMarkDay !== today) || process.env.MARK_FORCE === "1")) {
    st.lastMarkDay = today;
    const { marked, closed } = await markBook(st.optBook, today, async (sym, expTs) => {
      const c = await optionChain(sym, expTs);
      return c && c.exp === expTs ? { S: c.quote.price, calls: c.calls, puts: c.puts } : null;
    });
    console.log(`Karne değerleme: ${marked} açık fikir · ${closed.length} kural tetiklendi`);
    if (closed.length) await sendTG("📕 OPSİYON FİKRİ KAPAT — yönetim kuralı tetiklendi\n\n" + closed.map(fmtClosed).join("\n") +
      "\n\nℹ Fiyat: bugünkü canlı alış/satış (orta ± %30 spread). Kendi pozisyonunu canlı fiyatla kontrol et.\n\n" + fmtStats(stats(st.optBook)), { panel: "opsiyon" });
  }

  // --- Spot karnesi için güncel fiyatlar (yalnız kayıtlı sinyallerin hisseleri) ---
  if (st.spotBook?.length) {
    const px = new Map(all.map(a => [a.sym, a.price]));
    st.lastPx = { at: today, spy: spyPx, p: Object.fromEntries([...new Set(st.spotBook.map(b => b.sym))].map(s => [s, px.get(s) ?? st.lastPx?.p?.[s] ?? null])) };
  }

  // --- HAFTALIK RAPOR: Cuma 15:30 NY sonrası (TR 23:30), haftada 1 ---
  const { wd } = nyParts();
  if ((wd === "Fri" && mins >= 930 && st.lastWeekly !== today) || process.env.WEEKLY_FORCE === "1") {
    st.lastWeekly = today;
    await sendTG(weeklyReport(st, today, await paperSummary(st), fmtIdeaReport(ideaBooks) + await weeklyIdeaExtras(st)));
    await sendTG(fmtVerdict(verdictGroups({ fast: ideaBooks.fast?.ideas, ta: st.taBook }), st.myTrades), { panel: "karar" });   // kal / kapat kararı
    if (st.model) {
      const px = new Map(all.map(a => [a.sym, a.price]));
      await sendTG(fmtModel(st.model, `📊 MODEL PORTFÖY — HAFTALIK RAPOR (${today})`, shiftDays(today, -7), s => px.get(s)) + "\n\n" + fmtOptModel(st.om, shiftDays(today, -7)) + "\n\n" + fmtValue(st.vmodel, st.vmodel && periodStats(st.vmodel, shiftDays(today, -7)), "💎 DEĞER (UCUZ HİSSE) PORTFÖYÜ — haftalık"));
    }
  }

  // --- SPY/QQQ KISA VADE CALL: 15:30 NY sonrası günde 1 (kapanışa yakın gir/çık) ---
  if (mins >= 930 || process.env.ETF_FORCE === "1") {
    const r = await ctx.r();
    const fgNow = await getFG(st, true);
    const lines = await runEtf(st, {
      today, closesFor: etfCloses, fg: fgNow?.fg ?? null,
      chainFor: async (sym, expTs = null) => expTs
        ? loadChain(sym, r, { minDte: 0, maxDte: 400, targets: [Math.max(0, (expTs - Date.now() / 1e3) / 86400)] })
        : loadChain(sym, r, { minDte: ETF_OPT.DTE, maxDte: ETF_OPT.DTE + 30, targets: [ETF_OPT.DTE + 2] }),
    });
    for (const l of lines) await sendTG(l, { panel: "etf", buttons: [[{ text: "⚡ SPY/QQQ durumu", data: "/etf" }]] });
    st.om ||= initOptModel(today);                                       // aylık kol: bugün açılan ETF fırsatları
    for (const p of Object.values(st.etf?.pos || {})) if (p.d === today && !p.omq) { queue(st.om, today, "M", p.sym, p.type || "C", `ETF ${p.kind || "rsi"}`); p.omq = true; }
  }

  // --- OPSİYON MODEL PORTFÖYLERİ (haftalık / aylık / 3 aylık kol): girişler her turda, değerleme+çıkış günde 1 ---
  if (st.om && (open || FORCE)) {
    const r = await ctx.r();
    const bought = st.om.pending.length ? await enterPending(st.om, today, (sym, lo, hi) => loadChain(sym, r, { minDte: lo, maxDte: hi, targets: [(lo + hi) / 2] })) : [];
    let sold = [];
    if ((mins >= 900 && st.om.markDay !== today) || process.env.MARK_FORCE === "1") {
      st.om.markDay = today;
      sold = await markAndExit(st.om, today, async p => {
        const c = await optionChain(p.sym, p.expTs);
        if (!c || c.exp !== p.expTs) return null;
        const o = (p.type === "P" ? c.puts : c.calls).find(x => x.sym === p.occ) || (p.type === "P" ? c.puts : c.calls).find(x => x.strike === p.K);
        return o && o.bid >= 0 && o.ask > 0 ? { mid: (o.bid + o.ask) / 2, bid: o.bid, ask: o.ask } : null;
      });
    }
    if (bought.length || sold.length) await sendTG(fmtOptTrades(bought, sold));
  }

  // --- IV geçmişi: günde 1 (15:00 NY sonrası) → IV rank zamanla oluşur ---
  if ((mins >= 900 && st.lastIvDay !== today) || process.env.IV_FORCE === "1") {
    const t2 = Date.now();
    const top = [...ETFS, ...UNI.symbols.slice(0, +(process.env.IV_TOP || 250))];
    const n = await snapshot(ivStore, [...new Set(top)], today, await ctx.r());
    st.lastIvDay = today; ivDirty = true;
    console.log(`IV geçmişi: ${n}/${top.length} kaydedildi · ${((Date.now() - t2) / 1e3).toFixed(0)}s`);
  }

  writeTaRecent(st.taBook);
  writeTaKarne(fmtTaBook(st.taBook) + pausedList(st.taBook).map(p => `\n⏸️ ${keyLabel(p.key)} durdurulmuş: son 10 fikir ${p.s10}R · ${p.daysLeft} gün`).join(""));   // panel okur
  const trimmed = trimState(st);
  if (trimmed) console.log(`Durum dosyası budandı: ${trimmed} eski kapanmış kayıt silindi.`);
  await saveFiles(ivDirty ? { [STATE_FILE]: st, [IVHIST_FILE]: ivStore } : { [STATE_FILE]: st });
  console.log(`Bitti · ${((Date.now() - t0) / 1e3).toFixed(1)}s`);
  return 0;
}

const entry = process.argv[1] ? pathToFileURL(process.argv[1]).href : "";
if (import.meta.url === entry) {
  main().then(code => { beat("run"); process.exit(code); }).catch(async e => {
    beat("run", e);
    console.error("FATAL:", e);
    try { await sendTG("⚠️ EAGLE-EYE US IQ HATASI: " + (e?.message || e)); } catch {}
    process.exit(1);
  });
}
