// 👁️ OPSİYON İZLEME (seans içinde ~15 dk'da bir, run.mjs): açık opsiyon fikirleri GERÇEK zincir fiyatıyla değerlenir.
// • Hissede stop/hedef → fikir o an kapanır, sonuç gerçek fiyatla (orta − %30 spread) · paper hesapta varsa satılır
// • Çıkış asistanı (bir kez): prim +%50 (yarısını sat) · +%100 · −%50 · vadeye ≤ 7 gün · vadeden önce bilanço
// • Gece kapanan (süre) fikirlerin gerçek sonucu ertesi seansın fiyatıyla yazılır · tepe getiri (peak) eşik ölçümü için saklanır
// Ayrıca: 🗓️ bilanço haftası listesi (motor AL/SAT) ve hisse sayfası için zincir özeti.
import { atmStraddle, realizedMoves, earnDay, earnTimeKnown } from "./earnings.mjs";
import { pairBoot } from "./gate.mjs";
import { nyParts } from "../data/market.mjs";
import { OB } from "./optbook.mjs";

export const OW = { EVERY_MS: 14 * 60e3, TP1: 0.5, TP2: 1.0, SL: -0.5, DTE_WARN: 7, EARN_DAYS: 7, SURE_DK: 45, MAX_EARN_SYMS: 40 };
const dd = d => `${d.slice(8, 10)}.${d.slice(5, 7)}`;
const P = x => `${x >= 0 ? "+" : "−"}%${Math.abs(Math.round(x * 100))}`;
export const expTsOf = exp => Date.parse(exp + "T00:00:00Z") / 1e3;
// Satış (çıkış) değeri: orta fiyat − %30 spread (giriş primi orta + %30 spread ile hesaplanmıştı → simetrik, dürüst)
export function exitValue(o, ch) {
  const list = o.dir === "P" ? ch?.puts : ch?.calls, c = (list || []).find(x => (o.occ && x.sym === o.occ) || x.strike === o.K);
  if (!c || !(c.bid >= 0) || !(c.ask > 0) || c.ask < c.bid) return null;
  return Math.max(0, (c.bid + c.ask) / 2 - 0.3 * (c.ask - c.bid));
}
// Saf karar: açık fikir + güncel değer/hisse → { close?: "HEDEF"|"STOP", alerts: [{ key, text }] }
// 🎯 #21: kâr al mesajı ölçüme bağlı — varyant tutmaktan ANLAMLI kötüyse (eşli bootstrap hi < 0) satış tavsiyesi yerine ℹ bilgi + rakamlar.
// Anlamlı değilse ya da ölçüm yoksa eski tavsiye; ölçüm tersine dönerse kendiliğinden eski metne döner. Stop / vade / bilanço uyarıları aynı.
export const tpNote = (tp, k, lab) => { const b = tp?.pb?.[k]; return b && b.hi < 0 ? `ℹ️ ölçümde tutmak daha iyi (${tp.n} işlem: tut ${P(tp.hold)} ↔ ${lab} ${P(tp[k])}) — satış tavsiyesi yok, stop aynı` : null; };
export function judge(o, { v, S, today, earnD = null, tp = null }) {
  const out = [], al = o.al || {}, r = v != null ? v / o.prem - 1 : null, name = `${o.sym} ${o.K}${o.dir} ${dd(o.exp)}`, rt = r != null ? `prim ${P(r)} ($${v.toFixed(2)}, giriş $${o.prem})` : "";
  const up = o.dir !== "P";
  if (S > 0 && o.target && (up ? S >= o.target : S <= o.target)) return { close: "HEDEF", alerts: [{ key: "x", text: `🎯 ${name} — ${o.sym} hedefte (${S.toFixed(2)}) · ${rt} → KAPAT (fikir kapandı)` }] };
  if (S > 0 && o.stop && (up ? S <= o.stop : S >= o.stop)) return { close: "STOP", alerts: [{ key: "x", text: `🛑 ${name} — ${o.sym} stopta (${S.toFixed(2)}) · ${rt} → KAPAT (fikir kapandı)` }] };
  if (r != null && r >= OW.TP2 && !al.t2) { const n = tpNote(tp, "tp100", "+%100'de sat"); out.push({ key: "t2", text: n ? `🚀 ${name} — ${rt} · ${n}` : `🚀 ${name} — ${rt} → en az yarısını sat, kalanında stopu girişe çek` }); }
  else if (r != null && r >= OW.TP1 && !al.t1) { const n = tpNote(tp, "half50", "+%50'de yarısını sat"); out.push({ key: "t1", text: n ? `✅ ${name} — ${rt} · ${n}` : `✅ ${name} — ${rt} → yarısını satmayı düşün` }); }
  if (r != null && r <= OW.SL && !al.sl) out.push({ key: "sl", text: `⚠️ ${name} — ${rt} → zarar büyüyor, hisse stopunu kontrol et` });
  const dte = (Date.parse(o.exp) - Date.parse(today)) / 864e5;
  if (dte <= OW.DTE_WARN && dte >= 0 && !al.dt && (Date.parse(o.exp) - Date.parse(o.d || today)) / 864e5 > 14) out.push({ key: "dt", text: `⏳ ${name} — vadeye ${Math.round(dte)} gün: zaman kaybı hızlanıyor${rt ? " · " + rt : ""}` });
  if (earnD && earnD >= today && earnD <= o.exp && !al.er) out.push({ key: "er", text: `💼 ${name} — bilanço ${dd(earnD)} (vadeden önce): oynaklık çöküşü riski${rt ? " · " + rt : ""}` });
  return { alerts: out };
}
// Açık fikirleri izle. deps: { chain(sym, expTs), live(syms) → { SYM: price }, paperClose(occ), now }
export async function watchIdeas(book, today, deps) {
  const open = (book || []).filter(o => !o.res), late = (book || []).filter(o => o.res && o.pq && !o.pc && o.pcD !== today && o.end && (Date.parse(today) - Date.parse(o.end)) / 864e5 <= 5);   // paper pozisyonu kapat (günde bir dene)
  if (!open.length && !late.length) return [];
  const px = await deps.live([...new Set(open.map(o => o.sym))]).catch(() => ({})), cache = {}, lines = [];
  const TP = tpStudy(book, deps.now ?? Date.now());                                     // 🎯 kâr al mesajı için güncel ölçüm
  const chOf = async o => (cache[o.sym + o.exp] ??= await deps.chain(o.sym, expTsOf(o.exp)).catch(() => null));
  for (const o of late) { o.pcD = today; if ((await deps.paperClose(o.occ).catch(() => null))?.id) o.pc = 1; }   // gerçek değer SONRAKİ günün zincirinden YAZILMAZ (çıkış anı değil)
  for (const o of open) {
    const ch = await chOf(o), v = exitValue(o, ch), S = o.hc?.S ?? px[o.sym] ?? ch?.quote?.price ?? null;   // hc: hızlı döngünün sattığı andaki fiyat
    if (v != null) { const r = +(v / o.prem - 1).toFixed(4); o.mk = { ts: deps.now ?? Date.now(), v: +v.toFixed(2), r }; o.peak = Math.max(o.peak ?? r, r); }
    const ed = earnDay(ch?.quote?.earningsTs);
    let j = judge(o, { v, S, today, earnD: ed, tp: TP });
    // ⏱ #107 SÜRE ÇIKIŞI AYNI SEANSTA: son gün gece kapanıp ertesi gün satılıyordu ("geç kapanış") → son 45 dk'da gerçek fiyatla kapanır. Fiyat yoksa eski yol (gece)
    if (!j.close && v != null && deps.sonDk > 0 && deps.sonDk <= OW.SURE_DK && (deps.seansNo?.(o.d) >= OB.HOLD[o.hz] || today >= o.exp) && today > o.d) j = { close: "SÜRE", alerts: [{ key: "x", text: `⏱ ${o.sym} ${o.K}${o.dir} ${dd(o.exp)} süresi doldu · prim ${P(v / o.prem - 1)} → KAPAT (fikir kapandı)` }] };
    if (j.close) { o.res = j.close; o.end = today; o.Sx = S; o.ret = o.rret = v != null ? +(v / o.prem - 1).toFixed(4) : null; if (v != null) o.rk = "an"; if (o.pq && !o.pc && (await deps.paperClose(o.occ).catch(() => null))?.id) o.pc = 1; }
    if (o.shadow) continue;                                                        // gölge kayıt: yalnız ölçüm, uyarı yok
    for (const a of j.alerts) { (o.al ||= {})[a.key] = 1; lines.push(a.text); }
  }
  return lines;
}
// Kâr alma eşiği ölçümü: kapanan fikirlerde "tepe +%50'yi gördüyse orada çıksaydık" ortalaması vs gerçek
export function tpStudy(book, now = Date.now()) {
  const xs = (book || []).filter(o => o.res && !o.shadow && o.rret != null && o.peak != null && Date.parse(o.d) >= now - 90 * 864e5);
  if (xs.length < 5) return null;
  const v = o => o.rret, avg = f => +(xs.reduce((s, o) => s + f(o), 0) / xs.length).toFixed(4);
  const F = { tp50: o => (o.peak >= OW.TP1 ? OW.TP1 : v(o)), tp100: o => (o.peak >= OW.TP2 ? OW.TP2 : v(o)), half50: o => (o.peak >= OW.TP1 ? (OW.TP1 + v(o)) / 2 : v(o)) };
  // 🎯 #13: her kâr al varyantı ↔ tutmak, aynı işlemlerde eşli bootstrap (hafta blokları) — "tutmak daha iyi" şans mı? (pb.lo > 0 varyant anlamlı iyi · hi < 0 anlamlı kötü)
  return { n: xs.length, hold: avg(v), ...Object.fromEntries(Object.entries(F).map(([k, f]) => [k, avg(f)])), pb: Object.fromEntries(Object.entries(F).map(([k, f]) => [k, pairBoot(xs.map(o => ({ d: o.d, a: f(o), b: v(o) })))])) };
}

// 🗓️ Bilanço haftası: motorun AL/SAT verdiği hisselerde 7 gün içinde bilanço → fiyatlanan hareket (ATM straddle) vs geçmiş ortalama hareket
// deps: { chain(sym, exp?), reportDates(sym), daily(sym) }
export async function earnWeek(sigs, today, deps) {
  const list = (sigs || []).filter(s => s.signal === "AL" || s.signal === "SAT").sort((a, b) => (b.dollarVol || 0) - (a.dollarVol || 0)).slice(0, OW.MAX_EARN_SYMS), out = [];
  const lim = new Date(Date.parse(today) + OW.EARN_DAYS * 864e5).toISOString().slice(0, 10);
  for (const s of list) {
    const c0 = await deps.chain(s.sym).catch(() => null), et = c0?.quote?.earningsTs;
    if (!et) continue;
    const ed = earnDay(et);                                                      // NY seans günü (UTC değil)
    if (ed < today || ed > lim) continue;
    const S = c0.quote.price, ex = (c0.expirations || []).find(e => new Date(e * 1e3).toISOString().slice(0, 10) >= ed);
    if (!S || !ex) continue;
    const ch = ex === c0.exp ? c0 : await deps.chain(s.sym, ex).catch(() => null), st = ch && atmStraddle(ch.calls, ch.puts, S);
    if (!st) continue;
    const dates = (await deps.reportDates(s.sym).catch(() => [])).filter(d => d < today), mv = realizedMoves(await deps.daily(s.sym).catch(() => []), dates);
    const real = mv.length >= 2 ? mv.reduce((a, b) => a + b, 0) / mv.length : null, implied = st.cost / S;
    out.push({ sym: s.sym, sig: s.signal, d: ed, et, S: +S.toFixed(2), exp: new Date(ex * 1e3).toISOString().slice(0, 10), K: st.K, cost: st.cost, implied: +implied.toFixed(4), real: real != null ? +real.toFixed(4) : null, n: mv.length, ratio: real ? +(implied / real).toFixed(2) : null });
  }
  return out.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : (a.ratio ?? 9) - (b.ratio ?? 9)));
}
export function fmtEarnWeek(rows, em) {
  if (!rows?.length) return null;
  return ["🗓️ BİLANÇO HAFTASI · motorun AL/SAT hisseleri (fiyatlanan hareket vs geçmiş ortalama)", ...rows.map(x =>
    `${x.sig === "SAT" ? "🔴" : "🟢"} ${x.sym} ${dd(x.d)} · fiyatlanan ±%${(x.implied * 100).toFixed(1)}${x.real != null ? ` · geçmiş ort ±%${(x.real * 100).toFixed(1)} (${x.n})` : ""}` +
    `${x.ratio != null ? (x.ratio <= 0.8 ? " · opsiyon UCUZ" : x.ratio >= 1.2 ? " · opsiyon PAHALI" : " · normal") : ""} · ${x.sig === "SAT" ? "PUT" : "CALL"} yönü (straddle ${x.K} ~$${x.cost})`),
    "Bilanço sonrası oynaklık çöküşü olur: pahalıysa vadeyi bilançodan sonraya uzat ya da bilançoyu bekle.", ...(em !== undefined ? [fmtEm(em)] : [])].join("\n");
}

// 📏 Fiyatlanan ↔ gerçekleşen bilanço hareketi karnesi (ℹ bilgi; yalnız ALIM kararına bağlam: > 1 = opsiyon ucuz kalmış)
export const EM = { KEEP: 300 };
// bilanço tepkisi: açılış öncesi (NY < 09:30) → D / D−1 · kapanış sonrası (≥ 16:00) → D+1 / D · saat bilinmiyorsa ikisinin büyüğü · veri yoksa null
export function emMove(daily, d, et) {
  const ds = (daily || []).map(r => nyParts(new Date(r.ts)).date), i = ds.indexOf(d); if (i < 1) return null;
  const h = earnTimeKnown(et) ? nyParts(new Date(et * 1e3)).mins : 0, a = Math.abs(daily[i].close / daily[i - 1].close - 1), b = i + 1 < daily.length ? Math.abs(daily[i + 1].close / daily[i].close - 1) : null;
  return h > 0 && h < 570 ? a : h >= 960 ? b : b == null ? null : Math.max(a, b);
}
// her bilançonun OLAYDAN ÖNCEKİ son fiyatlanan hareketi saklanır (sonuçlanmış kayda dokunulmaz)
export function emRecord(book, rows, today) {
  for (const r of rows || []) { if (!(r.implied > 0) || r.d < today) continue;
    const i = book.findIndex(x => x.sym === r.sym && x.d === r.d), e = { sym: r.sym, d: r.d, et: r.et || null, im: r.implied };
    if (i < 0) book.push(e); else if (book[i].rm == null) book[i] = e; }
  if (book.length > EM.KEEP) book.splice(0, book.length - EM.KEEP);
  return book;
}
export async function emSettle(book, today, daily) {
  for (const x of book) if (x.rm == null && x.d < today) { const m = emMove(await daily(x.sym).catch(() => []), x.d, x.et); if (m != null) x.rm = +m.toFixed(4); }
  return book;
}
export function emStats(book) {
  const a = (book || []).filter(x => x.rm != null && x.im > 0); if (!a.length) return null;
  const r = a.map(x => x.rm / x.im);
  return { n: a.length, ratio: +(r.reduce((s, x) => s + x, 0) / r.length).toFixed(2), over: +(a.filter(x => x.rm > x.im).length / a.length).toFixed(2) };
}
export const fmtEm = s => (s ? `📏 Fiyatlanan ↔ gerçekleşen: ${s.n} bilanço · gerçekleşen/fiyatlanan ort. ${s.ratio.toFixed(2)} · fiyatlananı aşan %${Math.round(s.over * 100)} (ℹ bilgi · 1'in üstü = opsiyon ucuz kalmış)` : "📏 Fiyatlanan ↔ gerçekleşen karnesi: ilk bilançolar sonuçlanınca dolar.");

// Hisse sayfası zincir özeti: en yakın 2 vade, ATM ± 2 strike, call ve put
export function chainSnap(chains, S) {
  const ex = [];
  for (const ch of (chains || []).filter(Boolean).slice(0, 2)) {
    const ks = [...new Set([...(ch.calls || []), ...(ch.puts || [])].map(o => o.strike))].sort((a, b) => Math.abs(a - S) - Math.abs(b - S)).slice(0, 5).sort((a, b) => a - b);
    const leg = o => (o ? { b: o.bid, a: o.ask, iv: o.yIV != null ? +o.yIV.toFixed(3) : null, v: o.vol || 0, oi: o.oi || 0 } : null);
    ex.push({ exp: new Date(ch.exp * 1e3).toISOString().slice(0, 10), rows: ks.map(K => ({ K, c: leg(ch.calls.find(o => o.strike === K)), p: leg(ch.puts.find(o => o.strike === K)) })) });
  }
  return ex.length ? { S: +S.toFixed(2), ex } : null;
}
