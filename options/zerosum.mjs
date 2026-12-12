// ♟ SIFIR TOPLAM KATMANI — opsiyon piyasası sıfır toplamlı: her alımın karşısında satıcı (çoğu zaman piyasa yapıcı) var.
// Kârın büyük kısmı "kimin karşısındasın" ve "ne kadar kesinti ödüyorsun" sorusundan gelir. 12 kural, hepsi SAF fonksiyon:
//   P1 1 vrp     pahalı oynaklık (IV30 ≫ HV20) → daha derin ITM (vega payı düşük) ya da bilgi
//   P1 2 spread  spread primin %8'inden büyükse fikir YOK (kesinti, sinyal değil → baştan canlı) · orta fiyattan limit · kayma karnede
//   P1 3 av      stop bariz seviyede (önceki gün tepe/dip, yuvarlak sayı) → seviyenin 1 ATR ötesine (1 dk mumla ölçülür)
//   P1 4 gex     SPY/QQQ net gamma: negatif → trend/kırılım, pozitif → dönüş; pozitifte kısa vadeli kırılım alımı kısılır
//   P2 5 bil     bilanço straddle: fiyatlanan hareket geçmiş hareketlerin MEDYANINDAN küçükse alınır
//   P2 6 akis    bilinçli (vade ≥ 30 g, ATM yakını, büyük blok) ↔ kumar (≤ 7 g, uzak OTM) hacim ayrımı
//   P2 7 kalaba  kalabalığa karşı: aşırı call alımı / call çarpıklığı → PUT ya da hisse tercih
//   P2 8 kelly   kaynağın kendi karnesinden kesirli (¼) Kelly boyutu (yüzde; kontrat adedi panelde YOK)
//   P2 9 pin     vade gününe ≤ 2 gün + fiyat büyük açık pozisyonlu strike'a %1 yakın → kısa vadeli alım yok
//   P3 10 asinma sinyal kalabalıklaşınca getirisi düşer → son dönem önceki dönemin yarısından azsa ağırlık ½
//   P3 11 acilis 09:45 NY öncesi giriş (açılış gürültüsü) — karne ikiye bölünerek ölçülür
//   P3 12 haber  büyük başlıktan sonraki 15 dk içinde fikir = kovalamaca → bilgi
// ÖNCE ÖLÇ SONRA AÇ: her kural fikre ETİKET ekler ve karnede "etiketli ↔ etiketsiz" ayrı ölçülür. Kural, karnede etiketli fikirler
// anlamlı biçimde kötüyse (her iki tarafta ≥ 20 örnek, ortalama farkı ≥ 5 puan) CANLI olur. Canlı kural fikri SİLMEZ: "ℹ️ bilgi" yapar
// ve sıralamada geri iter ("temkinli ol ama kaldırma"). Yalnız spread kuralı kesintidir → baştan canlı ve fikri eler.
// YALNIZ ALIM: hiçbir kural opsiyon satışı / yazma / spread kurma önermez.

import { winPost } from "../bot/quant.mjs";
import { gate, gateOk, circOf, GATE, trialNote, bhSet, pTxt } from "../bot/gate.mjs";
export const ZS = {
  VRP_HI: 1.4, ITM_DELTA: 0.7,
  SPREAD_MAX: 0.08, SI_HI: 0.2,
  STOP_ATR: 1, LEVEL_ATR: 0.5,
  OPEN_MIN: 585, NEWS_MIN: 15,
  PIN_PCT: 0.01, PIN_DAYS: 2, SHORT_DTE: 7,
  FLOW_INF_DTE: 30, FLOW_ATM: 0.05, FLOW_BLOCK: 500, FLOW_OTM: 0.1,
  CROWD_PC: 0.5, CROWD_SKEW: -0.02,
  KELLY_F: 0.25, KELLY_MAX: 0.05, KELLY_MIN_N: 20,
  DECAY: 0.5, DECAY_MIN_N: 10,
  LIVE_N: 20, LIVE_GAP: 0.05,
  MACRO_H: 30, IVR_LOW: 0.2,
};
// Kural adları (karne ve site aynı sözlükten okur)
export const ZS_RULES = {
  vrp: "Pahalı oynaklık (IV/HV ≥ 1.4)", spread: "Geniş spread (> %8)", av: "Stop bariz seviyede", gex: "Pozitif gamma + kırılım",
  bil: "Bilanço: fiyatlanan > medyan", kumar: "Kumar hacmi (kısa, uzak OTM)", kalaba: "Kalabalık yönde", pin: "Vade günü pini",
  asinma: "Sinyal aşınması", acilis: "09:45 öncesi giriş", haber: "Haber kovalamaca",
  makro: "Makro olay öncesi (CPI · FOMC · istihdam ≤ 30 sa)", ucuziv: "Ucuz oynaklık (IV sırası ≤ %20)",
  orb: "Açılış aralığı kırılımı (ilk 30 dk)",
  ada: "Ada dönüşü (boşluk + bekleme + ters boşluk)", direnc200: "PUT: düşen 200g ortalamanın hemen altında (direnç)",
  sqzrisk: "PUT: açığa satış ≥ %20 (sıkışma riski)", yakit: "CALL: açığa satış ≥ %20 (sıkışma yakıtı)", vixdon: "CALL: korku dönüşü (VIX zirvesinden −%15)",
};
export const ZS_POS = new Set(["ucuziv", "orb", "ada", "direnc200", "yakit", "vixdon"]);   // olumlu kural: etiketli daha İYİyse canlı (teyit) · gerisi olumsuz (uyarı)
export const ZS_ALWAYS = new Set(["spread"]);

const num = v => (typeof v === "number" && isFinite(v) ? v : null);
const median = a => { const s = a.filter(x => num(x) != null).sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };

// 1 · oynaklık primi
export const vrp = (iv, hv) => (num(iv) > 0 && num(hv) > 0 ? +((iv > 3 ? iv / 100 : iv) / (hv > 3 ? hv / 100 : hv)).toFixed(2) : null);
export const vrpHigh = r => r != null && r >= ZS.VRP_HI;

// 2 · spread: (ask − bid) / orta · limit emir orta fiyattan · kayma = dolum / orta − 1
export function spreadOf(bid, ask) {
  if (!(num(bid) >= 0) || !(num(ask) > 0) || ask < bid) return null;
  const mid = (bid + ask) / 2; if (!(mid > 0)) return null;
  const sp = (ask - bid) / mid;
  return { sp: +sp.toFixed(3), ok: sp <= ZS.SPREAD_MAX, lim: +mid.toFixed(2) };
}
export const slippage = (fill, mid) => (num(fill) > 0 && num(mid) > 0 ? +(fill / mid - 1).toFixed(4) : null);

// 3 · stop avı: stop bariz seviyeye (önceki gün tepe/dip, yuvarlak sayı) LEVEL_ATR·ATR'den yakınsa → seviyenin STOP_ATR·ATR ötesi
export function roundLevel(p) {
  if (!(p > 0)) return null;
  const step = p >= 500 ? 10 : p >= 100 ? 5 : p >= 20 ? 1 : 0.5;
  return Math.round(p / step) * step;
}
export function huntStop({ dir, stop, atr, pdh = null, pdl = null }) {
  if (!(stop > 0) || !(atr > 0) || (dir !== "C" && dir !== "P")) return { stop, near: null };
  const lv = [dir === "C" ? pdl : pdh, roundLevel(stop)].filter(x => x > 0);
  const near = lv.find(l => Math.abs(stop - l) <= ZS.LEVEL_ATR * atr) ?? null;
  if (near == null) return { stop, near: null };
  const s = dir === "C" ? Math.min(stop, near - ZS.STOP_ATR * atr) : Math.max(stop, near + ZS.STOP_ATR * atr);
  return { stop: +s.toFixed(2), near: +near.toFixed(2) };
}

// 4 · gamma rejimi: net GEX işareti (bot/gex.mjs netNow) → "neg" (trend hızlanır) | "pos" (sönümlenir) | null
export const gexRegime = net => (num(net) == null || net === 0 ? null : net < 0 ? "neg" : "pos");

// 5 · bilanço straddle: fiyatlanan hareket < geçmiş hareketlerin medyanı → al
export function straddleEdge(implied, moves) {
  const md = median(moves || []); if (!(num(implied) > 0) || md == null || (moves || []).length < 2) return null;
  return { med: +md.toFixed(4), ratio: +(implied / md).toFixed(2), ok: implied < md };
}

// 6 · hacim türü: bilinçli (uzun vade, ATM yakını, büyük blok) | kumar (kısa vade, uzak OTM) | null
export function flowKind({ dte, K, S, vol = 0 }) {
  if (!(K > 0) || !(S > 0) || num(dte) == null) return null;
  const m = Math.abs(K / S - 1);
  if (dte >= ZS.FLOW_INF_DTE && m <= ZS.FLOW_ATM && vol >= ZS.FLOW_BLOCK) return "bilinçli";
  if (dte <= ZS.SHORT_DTE && m >= ZS.FLOW_OTM) return "kumar";
  return null;
}

// 7 · kalabalık: put/call hacim oranı çok düşük (herkes call alıyor) ya da call IV > put IV (call çarpıklığı) → "C" kalabalık
export function crowdSide({ pc = null, skew = null } = {}) {
  if ((num(pc) != null && pc <= ZS.CROWD_PC) || (num(skew) != null && skew <= ZS.CROWD_SKEW)) return "C";
  if (num(pc) != null && pc >= 1 / ZS.CROWD_PC) return "P";
  return null;
}
// Zincirden: çarpıklık (≈%5 OTM put IV − ≈%5 OTM call IV) · en yakın vadenin en büyük açık pozisyonlu strike'ı (pin)
export function chainStats(ch, S, now = Date.now()) {
  if (!ch || !(S > 0)) return null;
  const near = (arr, k) => (arr || []).filter(o => o.yIV > 0.01 && o.yIV < 3).sort((a, b) => Math.abs(a.strike - k) - Math.abs(b.strike - k))[0];
  const p = near(ch.puts, S * 0.95), c = near(ch.calls, S * 1.05);
  const oi = {}; for (const o of [...(ch.calls || []), ...(ch.puts || [])]) if (o.oi > 0 && Math.abs(o.strike / S - 1) <= 0.05) oi[o.strike] = (oi[o.strike] || 0) + o.oi;
  const pinK = Object.keys(oi).length ? +Object.entries(oi).sort((a, b) => b[1] - a[1])[0][0] : null;
  const dte = ch.exp ? Math.max(0, Math.round((ch.exp * 1e3 - now) / 864e5)) : null;
  return { skew: p && c ? +(p.yIV - c.yIV).toFixed(3) : null, pinK, pinDte: dte };
}

// 8 · kesirli Kelly: f* = p − (1 − p) / b (b = ort. kazanç / ort. kayıp) × ¼, en çok %5 · az örnekte null
export function kellyFrac({ n = 0, win = null, aw = null, al = null } = {}) {
  if (n < ZS.KELLY_MIN_N || num(win) == null || !(aw > 0) || !(Math.abs(al) > 0)) return null;
  const p = winPost(Math.round(win * n), n)?.lo ?? win, b = aw / Math.abs(al), f = p - (1 - p) / b;   // #87 Bayes: ham isabet değil, Beta sonrası ALT çeyrek (az örnekte şişmez)
  return +Math.max(0, Math.min(ZS.KELLY_MAX, f * ZS.KELLY_F)).toFixed(3);
}

// 9 · pin: vadeye ≤ 2 gün ve fiyat en büyük açık pozisyonlu strike'a %1 yakın
export const pinRisk = ({ S, pinK, pinDte }) => S > 0 && pinK > 0 && num(pinDte) != null && pinDte <= ZS.PIN_DAYS && Math.abs(S / pinK - 1) <= ZS.PIN_PCT;

// 10 · aşınma: sonuçlar [{ ts, v }] → son yarı önceki yarının yarısından kötüyse (ve önceki > 0) ağırlık ½
export function decayW(res) {
  const a = (res || []).filter(x => num(x?.v) != null && num(x.ts) != null).sort((x, y) => x.ts - y.ts); if (a.length < ZS.DECAY_MIN_N * 2) return 1;
  const h = Math.floor(a.length / 2), avg = xs => xs.reduce((s, x) => s + x.v, 0) / xs.length, old = avg(a.slice(0, h)), now = avg(a.slice(h));
  return old > 0 && now < old * ZS.DECAY ? ZS.DECAY : 1;
}

// 11 · açılış penceresi (NY dakika: 09:30 = 570)
export const earlyEntry = nyMin => num(nyMin) != null && nyMin >= 570 && nyMin < ZS.OPEN_MIN;

// 12 · haber kovalamaca: sembolü anan başlık fikirden önceki NEWS_MIN dakika içinde
export function newsChase(sym, heads, ts = Date.now()) {
  const h = (heads || []).find(x => (x.sy || []).includes(sym) && x.ts && ts - x.ts >= 0 && ts - x.ts <= ZS.NEWS_MIN * 60e3);
  return h ? { t: String(h.t || "").slice(0, 80), ago: Math.round((ts - h.ts) / 60e3) } : null;
}

// ETİKETLER: fikir + bağlam → tetiklenen kural anahtarları. ctx: { ivhv, sp, gex:{SPY,QQQ}, pc, skew, pin:{SPY:{pinK,pinDte,S}}, heads, nyMin, kind, decay:{src:w} }
export function zsTags(x, ctx = {}) {
  const t = [], dte = x.exp && x.d0 ? Math.round((Date.parse(x.exp) - Date.parse(x.d0)) / 864e5) : x.dte ?? null, short = dte != null ? dte <= ZS.SHORT_DTE : x.hz === "intra" || x.hz === "idx" || x.hz === "short";
  if (vrpHigh(x.ivhv ?? ctx.ivhv)) t.push("vrp");
  if ((x.sp ?? ctx.sp) != null && (x.sp ?? ctx.sp) > ZS.SPREAD_MAX) t.push("spread");
  if (x.av) t.push("av");
  const g = ctx.gex?.SPY ?? ctx.gex?.QQQ ?? null;
  if (g === "pos" && short && (x.kind === "burst" || /kırılım|breakout|ani hareket/i.test(x.why || ""))) t.push("gex");
  if (x.bil === false) t.push("bil");
  if (x.fk === "kumar") t.push("kumar");
  const cr = crowdSide({ pc: ctx.pc, skew: ctx.skew }); if (cr && cr === x.dir) t.push("kalaba");
  const pn = ctx.pin?.[x.sym] || ctx.pin?.SPY; if (short && pn && pinRisk(pn)) t.push("pin");
  if ((ctx.decay?.[x.src] ?? 1) < 1) t.push("asinma");
  if (earlyEntry(x.nyMin ?? ctx.nyMin)) t.push("acilis");
  if (newsChase(x.sym, ctx.heads, x.ts ?? Date.now())) t.push("haber");
  const t0 = x.ts ?? (x.d0 ? Date.parse(x.d0 + "T14:30:00Z") : Date.now());
  if ((ctx.macro || []).some(ts => ts >= t0 - 6 * 3600e3 && ts <= t0 + ZS.MACRO_H * 3600e3)) t.push("makro");   // olay öncesi alım: IV olayda çöker
  if (x.ivr != null && x.ivr <= ZS.IVR_LOW) t.push("ucuziv");
  if (x.orb) t.push("orb");
  if (x.bars && (x.dir === "P" ? x.bars.adaT : x.bars.adaB)) t.push("ada");             // 4 kaynak (Big Short/Stockton) → yalnız ALIM: kısa tezi PUT alımına çevrilir
  if (x.bars?.r200 && x.dir === "P") t.push("direnc200");
  if (num(x.si) != null && x.si >= ZS.SI_HI) t.push(x.dir === "P" ? "sqzrisk" : "yakit");
  if (ctx.fear && x.dir !== "P") t.push("vixdon");                                                  // ani hareket: fiyat 09:30–10:00 aralığını sinyal yönünde kırmış (10:00 sonrası)
  return t;
}

// Günlük mum yapısı (son mum = fikir günü): adaT tepe adası (yukarı boşluk → 2–10 gün → aşağı boşluk, son 3 günde) · adaB dip adası ·
// r200 200g ortalama 20 günde düşmüş ve kapanış onun %0–3 altında (düşen direnç; Big Short "200 SMA'ya sıçrama" kısa tezi → PUT)
export function zsBars(r) {
  const i = (r?.length || 0) - 1; if (i < 220) return null;
  const isl = top => { for (let b = i - 2; b <= i; b++) for (let a = b - 10; a <= b - 2; a++) { if (a < 1) continue;
    const w = r.slice(a, b), lo = Math.min(...w.map(x => x.low)), hi = Math.max(...w.map(x => x.high));
    if (top ? r[a].low > r[a - 1].high && r[b].high < lo : r[a].high < r[a - 1].low && r[b].low > hi) return true; } return false; };
  const sm = j => { let s = 0; for (let k = j - 199; k <= j; k++) s += r[k].close; return s / 200; }, m = sm(i), m0 = sm(i - 20), c = r[i].close;
  return { adaT: isl(true), adaB: isl(false), r200: m < m0 && c <= m && c >= m * 0.97 };
}
// KARNE BÖLMESİ: kitap [{ zs:[...], v }] → her kural için etiketli / etiketsiz { n, avg, win }
// items: [{ zs, v, t (tarih/ts — tarih bloğu plasebosu için) }] · days: getiri ufku (ani hareket 1, opsiyon fikri 35)
export function zsSplit(items, days = 35) {
  const agg = xs => (xs.length ? { n: xs.length, avg: +(xs.reduce((s, x) => s + x.v, 0) / xs.length).toFixed(4), win: +(xs.filter(x => x.v > 0).length / xs.length).toFixed(3) } : { n: 0, avg: null, win: null });
  const tm = x => (typeof x.t === "number" ? x.t : Date.parse(x.t || "")), ok = (items || []).filter(x => num(x?.v) != null).sort((a, b) => (tm(a) || 0) - (tm(b) || 0));
  const circ = ok.every(x => Number.isFinite(tm(x))) ? circOf(ok.map(tm), days) : 0;
  return Object.fromEntries(Object.keys(ZS_RULES).map(k => [k, { y: agg(ok.filter(x => (x.zs || []).includes(k))), n: agg(ok.filter(x => !(x.zs || []).includes(k))),
    ...gate(ok.map(x => ({ tag: (x.zs || []).includes(k), v: x.v })), ZS_POS.has(k) ? 1 : -1, GATE.R, 7, circ) }]));
}
// Canlı kurallar: spread her zaman · diğerleri yalnız ölçülünce (etiketliler anlamlı biçimde kötü)
export function zsLive(split, gap = ZS.LIVE_GAP, L = new Set(ZS_ALWAYS)) {
  const B = bhSet(split);   // çoklu deneme düzeltmesi (spread her zaman canlı — ölçüm kuralı değil, maliyet)
  for (const [k, s] of Object.entries(split || {})) if (B.has(k) && s?.y?.n >= ZS.LIVE_N && s?.n?.n >= ZS.LIVE_N && (ZS_POS.has(k) ? s.y.avg > s.n.avg + gap : s.y.avg < s.n.avg - gap) && gateOk(s, ZS_POS.has(k) ? s.y.avg - s.n.avg : s.n.avg - s.y.avg)) L.add(k);
  return L;
}
// Fikre uygula: canlı kural tetiklendiyse bilgi + geri sıra (silinmez); spread → elenir
export function zsApply(x, tags, live) {
  const hit = tags.filter(k => live.has(k)), neg = hit.filter(k => !ZS_POS.has(k)), pos = hit.filter(k => ZS_POS.has(k));
  if (hit.includes("spread")) return null;
  return { ...x, zs: tags, ...(neg.length ? { info: neg } : {}), ...(pos.length ? { good: pos } : {}), ...(hit.length ? { score: (x.score ?? 0) - neg.length + pos.length } : {}) };
}
export const fmtZs = (tags, live = new Set()) => (tags?.length ? " · ♟ " + tags.map(k => (live.has(k) ? (ZS_POS.has(k) ? "✅ " : "ℹ️ ") : "") + ZS_RULES[k]).join(", ") : "");
// Telegram /sifir ve site: kural karnesi
export function fmtZsKarne(split, live, fsplit = null) {
  const p = v => (v == null ? "—" : `${v >= 0 ? "+" : "−"}%${Math.abs(v * 100).toFixed(1)}`);
  const BH = bhSet(split);
  return ["♟ SIFIR TOPLAM KURALLARI (son 90 gün · etiketli ↔ etiketsiz)", split ? trialNote(split) : null, ...Object.entries(ZS_RULES).map(([k, lab]) => {
    const s = split?.[k] || { y: { n: 0 }, n: { n: 0 } };
    const f = fsplit?.[k], r = v => (v == null ? "—" : `${v >= 0 ? "+" : ""}${v.toFixed(2)}R`);
    return `${live.has(k) ? "✅" : "ℹ️"} ${lab}: ${s.y.n} fikir ${p(s.y.avg)} ↔ ${s.n.n} fikir ${p(s.n.avg)}${pTxt(s, BH.has(k))}${f?.y?.n ? ` · ani hareket ${f.y.n} ${r(f.y.avg)} ↔ ${f.n.n} ${r(f.n.avg)}` : ""}`;
  }), "✅ canlı (olumsuz kural bilgi olur · ucuz oynaklık teyit; fikir silinmez) · ℹ️ ölçülüyor (≥ 20 örnek, ≥ 5 puan fark, plasebo %95 üstü, 3 dönemde aynı yön, çoklu deneme düzeltmesi; p ✓ = düzeltmeyi geçti) · yalnız ALIM"].filter(Boolean).join("\n");
}
// Bağlam: yayındaki piyasa dosyasından (readMarket) — idxp: { SPY:{ S, pc, gs, skew, pinK, pinDte } } · news · zs.live
export function zsCtx(M = {}, nyMin = null) {
  const ix = M.idxp || {}, one = k => (ix[k]?.S ? { S: ix[k].S, pinK: ix[k].pinK ?? null, pinDte: ix[k].pinDte ?? null } : null);
  return { gex: { SPY: ix.SPY?.gs ?? null, QQQ: ix.QQQ?.gs ?? null }, pc: ix.SPY?.pc ?? null, skew: ix.SPY?.skew ?? null,
    pin: { SPY: one("SPY"), QQQ: one("QQQ") }, heads: M.news || [], nyMin, decay: M.zs?.decay || {}, macro: (M.cal?.ev || []).map(e => e.ts).filter(Number.isFinite) };
}
export const zsLiveOf = M => new Set([...ZS_ALWAYS, ...(M?.zs?.live || [])]);
