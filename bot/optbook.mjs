// 🎯 OPSİYON KARNESİ — opsiyon fikirlerinin OPSİYON üzerinden sonucu (hisse değil): zaman kaybı (theta) ve vade dahil.
// Çıkış kararı: hissede stop / hedef (önce gelen) ya da tutma süresi sonu (swing 15, uzun 30, hacim 5 işlem günü).
// Çıkış DEĞERİ: seans içinde GERÇEK zincir fiyatıyla (orta fiyat − %30 spread; bot/optwatch.mjs) → rret. Zincir alınamazsa
// Black-Scholes tahmini (girişteki oynaklıkla) → ret. İstatistik gerçek varsa gerçeği kullanır ("gerçek n" ayrıca gösterilir).
// Ölçülenler: kaynak (Dönüş, Tutuş, Formasyon…), IV sırası dilimi (ucuz/orta/pahalı), kontrat türü karşılaştırması
// (ana kontrat · OTM · uzun vade — "gölge" kayıtlar yalnız ölçülür, öneri olarak gönderilmez).
// Öğrenme: kaynak başına son 90 gün sonucu → motor iyi kaynağı öne alır, kötüsünü durdurur; daha iyi çıkan kontrat türü seçilir.
import { bs } from "../options/bs.mjs";
import { zsSplit } from "../options/zerosum.mjs";
import { gate, circOf, GATE, bhSet, pTxt, pbTxt } from "./gate.mjs";

export const OB = { HOLD: { swing: 15, long: 30, short: 5 }, MAX: 800, LEARN_N: 8, PAUSE_N: 12, PAUSE_AVG: -0.15, PAUSE_WIN: 0.35, VAR_N: 10, VAR_EDGE: 0.05 };
const dayOf = ts => new Date(ts).toISOString().slice(0, 10);
const yrs = (a, b) => Math.max(0, (Date.parse(b + "T21:00:00Z") - Date.parse(a + "T21:00:00Z")) / (365 * 864e5));

// IV sırası: bugünkü oynaklığın son 1 yıl aralığındaki yeri (0 = en ucuz, 1 = en pahalı) · en az 60 gün geçmiş
export function ivRank(hist, iv) {
  const h = (hist || []).filter(x => x > 0);
  if (h.length < 60 || !(iv > 0)) return null;
  const lo = Math.min(...h), hi = Math.max(...h);
  return hi > lo ? +Math.max(0, Math.min(1, (iv - lo) / (hi - lo))).toFixed(2) : null;
}
// Piyango opsiyonu: satıcının kazandığı bölge (ucuz, uzak, çok kısa vade) — önerilmez, yalnız gölge olarak ölçülür
export const LOTTO = { DTE: 1, PREM: 0.10, DIST: 0.01 };
export function isLottery({ prem, K, S, exp, today }) {
  if (!(prem > 0) || !(K > 0) || !(S > 0) || !exp) return false;
  const dte = (Date.parse(exp) - Date.parse(today || new Date().toISOString().slice(0, 10))) / 864e5;
  return dte <= LOTTO.DTE && prem < LOTTO.PREM && Math.abs(K / S - 1) > LOTTO.DIST;
}
// IV/HV: opsiyonun fiyatladığı oynaklık ÷ hissenin son 20 gün gerçekleşen oynaklığı (> 1.2 alıcı pahalı öder)
export const ivhvBucket = x => (x == null ? null : x <= 0.9 ? "ucuz" : x >= 1.2 ? "pahalı" : "normal");
export const ivBucket = r => (r == null ? null : r < 0.3 ? "ucuz" : r > 0.7 ? "pahalı" : "orta");

export const badStop = (dir, S, stop) => stop != null && S > 0 && (dir === "P" ? stop <= S : stop >= S);
export function addOpt(book, o) {
  if (o && badStop(o.dir, o.S, o.stop)) o = { ...o, stop: null };
  if (!o?.sym || !(o.K > 0) || !(o.prem > 0) || !(o.iv > 0) || !o.exp || !OB.HOLD[o.hz]) return false;
  if (book.some(b => b.sym === o.sym && b.hz === o.hz && b.dir === o.dir && b.src === (o.src || "?") && !b.res)) return false;
  book.push({ src: o.src || "?", hz: o.hz, sym: o.sym, dir: o.dir === "P" ? "P" : "C", d: o.d, S: o.S, K: o.K, exp: o.exp, prem: o.prem, iv: o.iv,
    target: o.target ?? null, stop: o.stop ?? null, occ: o.occ ?? null, ivr: o.ivr ?? null, ivhv: o.ivhv ?? null, ...(o.zs?.length ? { zs: o.zs } : {}), ...(o.sp != null ? { sp: o.sp } : {}), ...(o.bid > 0 ? { bid: o.bid } : {}), ...(o.ask > 0 ? { ask: o.ask } : {}), ...(o.mid > 0 ? { mid: o.mid } : {}), ...(o.shadow ? { shadow: true } : {}), res: null });
  if (book.length > OB.MAX) book.splice(0, book.length - OB.MAX);
  return true;
}
// Opsiyon değeri (çıkış günü, hisse fiyatı Sx): kalan vadeyle BS; vade geçtiyse içsel değer
export const optVal = (o, Sx, day, r = 0.04) => bs(o.dir, Sx, o.K, yrs(day, o.exp), r, 0, o.iv).price;
// 🎯 GERÇEK FİYAT: vadede içsel değer KESİN (model değil) · vade öncesi çıkışta yalnız o günün canlı zincir işareti (optwatch o.mk) · yoksa bilinmiyor (null → karara girmez)
export const intrinsic = (o, S) => Math.max(0, o.dir === "P" ? o.K - S : S - o.K);
export function realExit(o, res, day, S) {
  if (res === "SÜRE" && day >= o.exp && S > 0) return { r: +(intrinsic(o, S) / o.prem - 1).toFixed(4), k: "vade" };
  if (res === "SÜRE" && o.mk?.ts && dayOf(o.mk.ts) === day) return { r: o.mk.r, k: "an" };
  return null;
}

// rows: günlük mumlar. Bugünün (bitmemiş) mumu sayılmaz. Çıkış kararı + tahmini (model) değer `ret` + bilinen gerçek değer `rret` (realExit).
export function settleOpt(o, rows, today, r = 0.04) {
  if (o.res) return false;
  const j = rows.findIndex(x => dayOf(x.ts) >= o.d);
  if (j < 0) return false;
  const up = o.dir !== "P", lim = OB.HOLD[o.hz];
  for (let k = j + 1, n = 1; k < rows.length; k++, n++) {
    const x = rows[k], day = dayOf(x.ts);
    if (day >= today) break;
    const hs = o.stop && (up ? x.low <= o.stop : x.high >= o.stop), ht = o.target && (up ? x.high >= o.target : x.low <= o.target);
    const done = (res, Sx) => { o.res = res; o.end = day; o.Sx = +Sx.toFixed(2); o.ret = +(optVal(o, Sx, day, r) / o.prem - 1).toFixed(4); const g = realExit(o, res, day, Sx); if (g) { o.rret = g.r; o.rk = g.k; } return true; };
    if (hs) return done("STOP", o.stop);
    if (ht) return done("HEDEF", o.target);
    if (day > o.exp && k > j + 1 && dayOf(rows[k - 1].ts) <= o.exp) { const p = rows[k - 1]; o.res = "SÜRE"; o.end = dayOf(p.ts); o.Sx = +p.close.toFixed(2); o.ret = +(optVal(o, p.close, o.end, r) / o.prem - 1).toFixed(4); const g = realExit(o, "SÜRE", o.exp, p.close); if (g) { o.rret = g.r; o.rk = g.k; } return true; }   // vade tatile denk: son seans kapanışı
    if (n >= lim || day >= o.exp) return done("SÜRE", x.close);
  }
  return false;
}
const val = o => o.rret;                                                     // 🎯 karar/kapı/Kelly yalnız GERÇEK fiyatla (model tahmini ayrı: est)
// Son 90 gün: tümü / vade / kaynak / IV dilimi / kontrat türü — { n, real, win, avg } · est: gerçek fiyatı bilinmeyenlerin model tahmini (yalnız bilgi)
// 🧪 KAYNAK KAPISI (#12): her kaynak (≥ 5 gerçek fiyatlı sonuç) ↔ diğer kaynaklar, 90 gün · tarih bloğu plasebosu + 3 dönem + Benjamini-Hochberg.
// Sonuç yalnız bilgi + öneri: paper bütçesi / öncelik otomatik DEĞİŞMEZ (kullanıcı onayı).
export function srcGate(book, now = Date.now()) {
  const xs = (book || []).filter(o => o.res && !o.shadow && o.rret != null && Date.parse(o.d) >= now - 90 * 864e5).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)), c = {};
  for (const o of xs) c[o.src] = (c[o.src] || 0) + 1;
  const circ = circOf(xs.map(o => o.d), 7), out = Object.fromEntries(Object.entries(c).filter(([, n]) => n >= GATE.MIN).map(([k, n]) => [k, { n, ...gate(xs.map(o => ({ tag: o.src === k, v: o.rret })), 1, GATE.R, 7, circ) }]));
  const B = bhSet(out); for (const [k, s] of Object.entries(out)) s.bh = B.has(k);
  return out;
}
export function optStats(book, now = Date.now()) {
  const done = book.filter(o => o.res && val(o) != null && Date.parse(o.d) >= now - 90 * 864e5), main = done.filter(o => !o.shadow);
  const est = book.filter(o => o.res && !o.shadow && o.rret == null && o.ret != null && Date.parse(o.d) >= now - 90 * 864e5);
  const mean = a => (a.length ? +(a.reduce((s, v) => s + v, 0) / a.length).toFixed(4) : null);
  const agg = xs => (xs.length ? { n: xs.length, real: xs.filter(o => o.rret != null).length, win: +(xs.filter(o => val(o) > 0).length / xs.length).toFixed(3), avg: +(xs.reduce((s, o) => s + val(o), 0) / xs.length).toFixed(4),
    aw: mean(xs.map(val).filter(v => v > 0)), al: mean(xs.map(val).filter(v => v <= 0)) } : { n: 0, real: 0, win: null, avg: null });
  const by = (xs, f) => { const g = {}; for (const o of xs) { const k = f(o); if (k != null) (g[k] ||= []).push(o); } return Object.fromEntries(Object.entries(g).map(([k, v]) => [k, agg(v)])); };
  return { all: { ...agg(main), est: { n: est.length, avg: est.length ? +(est.reduce((s, o) => s + o.ret, 0) / est.length).toFixed(4) : null } }, hz: by(main, o => o.hz), src: by(done, o => o.src), ivb: by(main, o => ivBucket(o.ivr)), ivhvb: by(main, o => ivhvBucket(o.ivhv)), zsb: zsSplit(main.map(o => ({ zs: o.zs, v: val(o), t: o.d }))), slip: (s => (s.length ? { n: s.length, avg: +(s.reduce((a, v) => a + v, 0) / s.length).toFixed(4) } : null))(book.filter(o => o.slip != null && Date.parse(o.d) >= now - 90 * 864e5).map(o => o.slip)),
    open: book.filter(o => !o.res && !o.shadow).length, last: main.slice(-6).reverse().map(o => ({ sym: o.sym, dir: o.dir, src: o.src, res: o.res, ret: val(o), real: o.rret != null })) };
}
// Öğrenme: kaynağın ölçülmüş sonucu → puan katkısı (yeterli örnek yoksa 0) · çok kötüyse "durdur"
export function learnAdj(st) {
  if (!st || st.n < OB.LEARN_N) return { adj: 0, pause: false };
  const pause = st.n >= OB.PAUSE_N && st.avg <= OB.PAUSE_AVG && st.win <= OB.PAUSE_WIN;
  return { adj: +((st.win - 0.5) + Math.max(-0.5, Math.min(0.5, st.avg))).toFixed(3), pause };
}
// Kontrat türü seçimi: aynı kaynağın "· OTM" / "· uzun vade" gölgesi yeterli örnekte ana kontrattan belirgin iyiyse onu seç
export const VARS = { OTM: " · OTM", uzun: " · uzun vade", ITM: " · ITM", kisa: " · kısa vade" };
export const VAR_AUTO = ["OTM", "uzun", "ITM"];   // kısa vade (½ vade) yalnız ölçüm gölgesi — kapıdan + onaydan geçmeden ana kontrat olmaz
export function variantChoice(srcStats, base) {
  const b = srcStats?.[base]; if (!b || b.n < OB.VAR_N) return null;
  let best = null;
  for (const [k, suf] of Object.entries(VARS)) { if (!VAR_AUTO.includes(k)) continue; const v = srcStats[base + suf]; if (v?.n >= OB.VAR_N && v.avg >= b.avg + OB.VAR_EDGE && (!best || v.avg > best.avg)) best = { k, avg: v.avg }; }
  return best?.k || null;
}
export function fmtOptKarne(s) {
  const P = x => `${x >= 0 ? "+" : "−"}%${Math.abs(x * 100).toFixed(0)}`;
  const E = s.all?.est?.n ? `\nℹ Tahmini (model fiyatı, karara girmez): ${s.all.est.n} fikir · ort ${P(s.all.est.avg)}` : "";
  if (!s.all.n) return `🎯 OPSİYON KARNESİ (gerçek opsiyon fiyatıyla, son 90 gün): henüz kapanan yok · açık ${s.open}${E}`;
  const L = [`🎯 OPSİYON KARNESİ (gerçek opsiyon fiyatıyla, son 90 gün) · ${s.all.n} fikir · kazanan %${Math.round(s.all.win * 100)} · ort ${P(s.all.avg)} · açık ${s.open}`,
    ...Object.entries(s.src).filter(([k]) => !Object.values(VARS).some(v => k.endsWith(v))).sort((a, b) => b[1].n - a[1].n)
      .map(([k, v]) => `${k}: ${v.n} · kazanan %${Math.round(v.win * 100)} · ort ${P(v.avg)}${s.sg?.[k] ? `${pTxt(s.sg[k], s.sg[k].bh)}${s.sg[k].bh ? " kanıtlı kaynak (bütçe değişikliği onayınla)" : " (diğer kaynaklardan ayrışması kanıtlı değil)"}` : ""}${learnAdj(v).pause ? " · ⏸️ durduruldu" : ""}` +
        Object.entries(VARS).map(([lab, suf]) => (s.src[k + suf]?.n ? ` · ${lab} ${P(s.src[k + suf].avg)} (${s.src[k + suf].n})` : "")).join(""))];
  const iv = Object.entries(s.ivb || {}); if (iv.length) L.push("IV sırasına göre: " + iv.map(([k, v]) => `${k} ${P(v.avg)} (${v.n})`).join(" · "));
  const ih = Object.entries(s.ivhvb || {}); if (ih.length) L.push("IV/HV'ye göre: " + ih.map(([k, v]) => `${k} ${P(v.avg)} (${v.n})`).join(" · "));
  if (s.tp) L.push(`Kâr alma ölçümü (${s.tp.n}): tutsaydın ${P(s.tp.hold)} · +%50'de ${P(s.tp.tp50)} · +%50'de yarısı ${P(s.tp.half50)} · +%100'de ${P(s.tp.tp100)}`, ...[["tp50", "+%50'de çık"], ["half50", "+%50'de yarısı"], ["tp100", "+%100'de çık"]].map(([k, l]) => (s.tp.pb?.[k] ? `   ${l} ↔ tut (eşli bootstrap)${pbTxt(s.tp.pb[k], P)}` : null)).filter(Boolean));
  return L.join("\n") + E;
}
