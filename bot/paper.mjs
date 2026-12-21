// MODEL PORTFÖY — Alpaca PAPER (sanal para) hesabında spot AL seçimlerini birebir uygular.
// Amaç: "bu sinyalleri uygulasaydım hesabım ne olurdu?" sorusunu GERÇEK dolum fiyatlarıyla cevaplamak.
// • Yalnız HİSSE ALIMI (açığa satış yok, opsiyon yok). Uç nokta sabit: paper-api (gerçek hesaba dokunamaz).
// • Varsayılan KAPALI: repo değişkeni PAPER_TRADE=1 ile açılır.
// • Giriş: piyasa emri + braket (stop ve hedef emirleri otomatik). Boyut: hesabın RISK_SPOT'u stop'a kadar riske,
//   tek hisse en çok MAX_POS. Çıkış: braket (stop/hedef) ya da 21 işlem günü dolunca pozisyon kapatılır.
import "./net.mjs";                                        // varsayılan ağ zaman aşımı
import { readFileSync, writeFileSync } from "node:fs";
import { alpacaEnabled } from "../data/alpaca.mjs";
import { PAPER_SRC } from "./optpaper.mjs";   // döngüsel ama yalnız çağrı anında okunur

const BASE = "https://paper-api.alpaca.markets";
const HDR = () => ({ "APCA-API-KEY-ID": process.env.ALPACA_KEY_ID || "", "APCA-API-SECRET-KEY": process.env.ALPACA_SECRET_KEY || "", "content-type": "application/json" });
export const paperEnabled = () => process.env.PAPER_TRADE === "1" && alpacaEnabled();

// Çok süreçli (run/fast/idx15) bekleyen emir tahmin paylaşımı: RUNNER_TEMP varsa 2 saatlik kısa JSON
const EST_TTL = 2 * 3600e3;
const estFile = () => (process.env.RUNNER_TEMP ? process.env.RUNNER_TEMP + "/eagle_paper_est.json" : null);
export function loadEst(now = Date.now()) {
  const f = estFile(); if (!f) return paperState.est;
  try {
    const j = JSON.parse(readFileSync(f, "utf8")), m = { ...paperState.est };
    for (const [k, v] of Object.entries(j || {})) if (v && typeof v === "object" && now - v.t <= EST_TTL && v.v > 0 && !(k in m)) m[k] = v.v;
    return m;
  } catch { return paperState.est; }
}
export function saveEst(id, val, now = Date.now()) {
  if (!id || !(val > 0)) return;
  paperState.est[id] = val;
  const f = estFile(); if (!f) return;
  try {
    let j = {}; try { j = JSON.parse(readFileSync(f, "utf8")) || {}; } catch {}
    for (const [k, v] of Object.entries(j)) if (!v || now - v.t > EST_TTL) delete j[k];
    j[id] = { v: val, t: now }; writeFileSync(f, JSON.stringify(j));
  } catch {}
}

export const paperState = { lastErr: null, est: {} };   // est: verdiğimiz piyasa emirlerinin tahmini tutarı (emir no → $) — bekleyen emir ayrımı                       // son Alpaca hata metni (tanı için)
export async function call(method, path, body) {
  try {
    const r = await fetch(BASE + path, { method, headers: HDR(), body: body ? JSON.stringify(body) : undefined });
    const txt = await r.text();
    if (!r.ok) { console.error("[Paper]", method, path, r.status, txt.slice(0, 160)); paperState.lastErr = `${r.status} ${txt.slice(0, 160)}`; return null; }
    return txt ? JSON.parse(txt) : {};
  } catch (e) { console.error("[Paper]", e.message); paperState.lastErr = e.message; return null; }
}

export const account = () => call("GET", "/v2/account");
// 🛡️ ALIM GÜCÜ TAVANI (Sosnoff "çok büyük işlem açma" · 2026-12-06): üç model TEK hesapta. Yalnız `cash`e bakmak yetmiyordu —
// seans dışı verilen piyasa emri dolana kadar nakitten düşmüyor, sonraki model aynı nakdi yeniden harcıyordu → nakit −$63k (%66 kaldıraç).
// Boş alım gücü = en küçüğü: nakit · nakit temelli alım gücü (Alpaca bekleyen emirleri ayırır) · brüt tavan (varlık × GROSS − uzun pozisyon değeri).
export const BPR = { GROSS: +(process.env.PAPER_GROSS || 0.9) };
// pend: dolmamış ALIM emirlerinin tutarı — nakitten ve brüt tavandan düşülür (Alpaca'nın nakit temelli alım gücüne güvenmeden; iki süreç/üç model aynı hesapta)
export function freeOf(acc, gross = BPR.GROSS, pend = 0) {
  const f = v => (v == null || v === "" || !isFinite(+v) ? Infinity : +v), eq = +acc?.equity, lmv = isFinite(+acc?.long_market_value) ? Math.max(0, +acc.long_market_value) : 0;
  if (!(eq > 0)) return 0;
  return Math.max(0, Math.min(f(acc.cash) - pend, f(acc.non_marginable_buying_power), eq * gross - lmv - pend));
}
// Açık (dolmamış) alım emirlerinin tutarı: notional · limit fiyat × adet (opsiyon ×100) · yoksa verirken kaydettiğimiz tahmin (est)
export function pendingOf(orders, est = {}) {
  let s = 0;
  for (const o of orders || []) { if (o?.side !== "buy") continue; const q = Math.max(0, +o.qty - (+o.filled_qty || 0)), m = o.asset_class === "us_option" ? 100 : 1;
    const v = +o.notional > 0 ? +o.notional : +o.limit_price > 0 ? q * +o.limit_price * m : est[o.id] > 0 ? est[o.id] * (+o.qty > 0 ? q / +o.qty : 1) : 0; s += v; }
  return s;
}
export const openOrders = (nested = false) => call("GET", `/v2/orders?status=open&limit=500${nested ? "&nested=true" : ""}`).then(r => (Array.isArray(r) ? r : [])).catch(() => []);
// 🛑 PORTFÖY RİSK TAVANI (#104, kullanıcı 2026-12-21 "hepsini yap"): hesabın %95 beklenen kaybı (ES, bot/quant.mjs portRisk) RISKG.ES_MAX'ı
// aşınca YENİ alım yok (üç model); satış/stop sürer. ESC.ES_MAX (%3) gölge kaydı ayrı kalır. Durum st.paperRisk'ten (günde bir hesap) gelir.
export const RISKG = { ES_MAX: +(process.env.PAPER_ES_MAX || 0.05), es: null };
export const setRiskGate = k => { RISKG.es = k && isFinite(+k.es) ? +k.es : null; return RISKG; };
export const riskBlocked = (g = RISKG) => g.es != null && g.es > g.ES_MAX;
export const freeCash = async ({ kapi = true, gross = BPR.GROSS } = {}) => { if (kapi && riskBlocked()) return 0; const a = await account(); return a ? freeOf(a, gross, pendingOf(await openOrders(), loadEst())) : 0; };
// 🪜 ÖLÇEKLEME MERDİVENİ (Sosnoff "kanıtla, sonra büyüt"): Hisse AL karnesinin son 100 sonucu — ≥ 30 sonuç, ortalama > 0 ve hesap
// etkisiyle (pozisyon ≈ %10) birikimli düşüş > −%15 → ×1.5 · ortalama ≤ 0 → ×0.5 · aksi ×1. Paper işlem riski bu çarpanla.
export const LADDER = { N: 100, MIN: 30, DD: -0.15, W: 0.1, UP: 1.5, DOWN: 0.5 };
export const tierOf = st => scaleTier((st?.tradeBook || []).filter(t => t.src === "Hisse AL" && t.res && t.res !== "YOK" && t.ret != null).map(t => t.ret));   // site + paper aynı kaynak
export function scaleTier(rets) {
  const a = (rets || []).filter(x => isFinite(x)).slice(-LADDER.N); if (a.length < LADDER.MIN) return { tier: 1, mult: 1, n: a.length, avg: null, dd: null };
  const avg = a.reduce((s, x) => s + x, 0) / a.length; let c = 0, pk = 0, dd = 0;
  for (const x of a) { c += x * LADDER.W; pk = Math.max(pk, c); dd = Math.min(dd, c - pk); }
  const tier = avg > 0 && dd > LADDER.DD ? 2 : avg <= 0 ? 0 : 1;
  return { tier, mult: [LADDER.DOWN, 1, LADDER.UP][tier], n: a.length, avg: +avg.toFixed(4), dd: +dd.toFixed(4) };
}
// 📏 PERFORMANS (Sosnoff/Tendler): günlük varlık serisi → getiri, risksiz faiz, faiz üstü, Sharpe, Sortino, en büyük düşüş · use: ortalama kullanılan sermaye (ROC)
export function perfMetrics(eq, rf = 0.04, use = null) {
  const e = (eq || []).filter(x => x > 0); if (e.length < 10) return null;
  const r = e.slice(1).map((x, k) => x / e[k] - 1), d = rf / 252, ex = r.map(x => x - d), m = ex.reduce((s, x) => s + x, 0) / ex.length;
  const sd = Math.sqrt(ex.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, ex.length - 1)), dn = Math.sqrt(ex.reduce((s, x) => s + Math.min(0, x) ** 2, 0) / ex.length);
  let pk = e[0], mdd = 0; for (const x of e) { pk = Math.max(pk, x); mdd = Math.min(mdd, x / pk - 1); }
  const ret = e.at(-1) / e[0] - 1, rfR = (1 + d) ** r.length - 1, f = (v, k = 4) => +v.toFixed(k);
  return { n: r.length, ret: f(ret), rf: f(rfR), ex: f(ret - rfR), sharpe: sd > 0 ? f(m / sd * Math.sqrt(252), 2) : null, sortino: dn > 0 ? f(m / dn * Math.sqrt(252), 2) : null,
    mdd: f(mdd), roc: use > 0 ? f((e.at(-1) - e[0]) / use) : null };
}
// ⚙️ DOLUM KAYMASI: dolum fikrin fiyatına ≤ %1 yakın mı (yalnız giriş fiyatı; braket uyumu ayrı: bracketOk)
export const mechOk = (px, fill) => px > 0 && fill > 0 && Math.abs(fill / px - 1) <= 0.01;
// 🧷 BRAKET UYUMU: açık Hisse AL pozisyonunun stop (stop_price) ve hedef (limit_price) satış emirleri gerçekten açık mı
export const bracketOk = (sym, orders) => { const s = (orders || []).filter(o => o.symbol === sym && o.side === "sell"); return s.some(o => +o.stop_price > 0) && s.some(o => +o.limit_price > 0); };
// 🧷 braketin CANLI bacakları: dolmuş braket alımının bacakları (status=all&nested=true) — 'held' stop açık emir listesine gelmez, bacaktan okunur
export const bracketLegs = (orders, sym) => (orders || []).filter(o => o.symbol === sym && o.side === "buy" && o.order_class === "bracket" && +o.filled_qty > 0).flatMap(o => (o.legs || []).filter(l => !/filled|canceled|expired|rejected|replaced/.test(l.status || "")));
export const positions = async () => (await call("GET", "/v2/positions")) || [];
// 🚫 AÇIĞA SATIŞ YOK (ortak hesap): satış adedi = min(kendi adedimiz, pozisyonda serbest adet) — pozisyon yoksa / eksiyse 0
export const sellQty = (own, pos) => { const a = Math.floor(+(pos?.qty_available ?? pos?.qty) || 0); return pos && +pos.qty > 0 ? Math.max(0, Math.min(Math.floor(+own || 0), a)) : 0; };
export async function safeSell(sym, own, cid) {
  const q = sellQty(own, await call("GET", `/v2/positions/${encodeURIComponent(sym)}`).catch(() => null));
  if (q < 1) return null;
  const o = await call("POST", "/v2/orders", { symbol: sym, qty: String(q), side: "sell", type: "market", time_in_force: "day", ...(cid ? { client_order_id: cid } : {}) });
  return o?.id ? { id: o.id, qty: q } : null;
}
// 🔁 #106 HİSSEYE DÖNÜŞEN OPSİYON: kullanım (OPEXC) sonrası hesapta kalan, hiçbir modele ait olmayan lot. Adet = pozisyon − modellerin lotları, en çok kullanılan kontrat × 100.
// acts: OPEXC kayıtları (yalnız CALL → uzun hisse). lots: { SYM: modellerin adedi }. Satış: safeSell (yalnız bu adet; braket bacaklarına dokunmaz).
export function kullanimLot(pos, acts, lots = {}) {
  const kul = {}; for (const a of acts || []) { if (a?.activity_type !== "OPEXC") continue; const m = String(a.symbol || "").match(/^([A-Z.]{1,6})\d{6}C\d{8}$/); if (m) kul[m[1]] = (kul[m[1]] || 0) + 100 * Math.max(1, Math.abs(+a.qty) || 1); }
  return (pos || []).filter(p => p.asset_class !== "us_option" && kul[p.symbol] && +p.qty > 0)
    .map(p => ({ sym: p.symbol, qty: Math.min(kul[p.symbol], Math.floor(+p.qty - (lots[p.symbol] || 0))) })).filter(x => x.qty >= 1);
}

// Kendi braket bacaklarımızı iptal et (yalnız bu sembolün açık SATIŞ emirleri, adet bizim adedimize eşit) → adet serbest kalır
async function cancelLegs(sym, qty) {
  for (const o of await openOrders()) if (o.symbol === sym && o.side === "sell" && +o.qty === +qty) await call("DELETE", `/v2/orders/${encodeURIComponent(o.id)}`).catch(() => null);
}

// 📒 MODEL DEFTERİ (ortak hesap ayrıştırma): kapanmış emirler (iç içe braket bacakları dahil) → model başına FIFO eşleşme
// model: us_option → opsiyon · emir no "m10-" → Model 10 · diğer hisse → Hisse AL. pos: açık pozisyonlar (gerçekleşmemiş K/Z) · aim: Model 10 sembolleri
export const MODELS = { hisse: "Hisse AL", m10: "Model 10", opsiyon: "Opsiyon" };
export const modelOf = o => (o?.asset_class === "us_option" ? "opsiyon" : String(o?.client_order_id || "").startsWith("m10-") ? "m10" : "hisse");
export function modelLedger(orders, pos = [], aim = new Set()) {
  const flat = [], L = {}, open = {}, G = m => (L[m] ||= { n: 0, win: 0, pnl: 0, cost: 0, unreal: 0, cum: [] });   // cum: gerçekleşen kümülatif $ (her kapanışta) — site model eğrisi
  for (const o of orders || []) { const m = modelOf(o); for (const x of [o, ...(o.legs || [])]) if (+x.filled_qty > 0 && +x.filled_avg_price > 0) flat.push({ m, sym: x.symbol, side: x.side, q: +x.filled_qty, px: +x.filled_avg_price, t: x.filled_at || "" }); }
  flat.sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0));
  for (const f of flat) { const k = `${f.m}|${f.sym}`, mul = f.m === "opsiyon" ? 100 : 1, g = G(f.m);
    if (f.side === "buy") { (open[k] ||= []).push({ q: f.q, px: f.px }); continue; }
    let q = f.q; while (q > 0 && open[k]?.length) { const b = open[k][0], n = Math.min(q, b.q), p = (f.px - b.px) * n * mul; g.n++; g.win += p > 0; g.pnl += p; g.cum.push(Math.round(g.pnl)); g.cost += b.px * n * mul; b.q -= n; q -= n; if (!b.q) open[k].shift(); } }
  for (const p of pos || []) G(p.asset_class === "us_option" ? "opsiyon" : aim.has(p.symbol) ? "m10" : "hisse").unreal += +p.unrealized_pl || 0;
  for (const g of Object.values(L)) { g.ret = g.cost > 0 ? +(g.pnl / g.cost).toFixed(4) : null; g.pnl = Math.round(g.pnl); g.unreal = Math.round(g.unreal); g.cum = g.cum.slice(-60); delete g.cost; }
  return L;
}
// 💸 KÂR ATFI (#14): model başına toplam (gerçekleşen + açık) K/Z → en çok kaybettiren model ve toplam kaybın payı. Bütçe değişikliği yalnız öneri (onay).
// #22: opsiyon kaynak kırılımı (rec = st.optRec, gerçekleşen) · kapatılmış kaynağın zararı ayrı → bütçe önerisi yalnız AÇIK kaynaklara bakar
export const ATTR_SRC = { karne: "karne", gunici: "gün içi", diger: "straddle/eski" };
export function attrOf(L, rec = null, on = { karne: PAPER_SRC.karne, gunici: PAPER_SRC.gunici, diger: PAPER_SRC.straddle }) {
  const by = Object.fromEntries(Object.keys(MODELS).filter(k => L?.[k]).map(k => [k, Math.round((L[k].pnl || 0) + (L[k].unreal || 0))]));
  if (!Object.keys(by).length) return null;
  const src = by.opsiyon != null && rec?.by ? Object.fromEntries(Object.keys(ATTR_SRC).filter(k => rec.by[k]?.n).map(k => [k, { v: Math.round(rec.by[k].pnl || 0), off: !on[k] }])) : null;
  const closed = Object.values(src || {}).filter(x => x.off).reduce((s, x) => s + x.v, 0), act = { ...by, ...(src ? { opsiyon: by.opsiyon - closed } : {}) };
  const loss = Object.values(act).filter(v => v < 0).reduce((s, v) => s + v, 0), w = Object.entries(act).sort((a, b) => a[1] - b[1])[0];
  return { by, tot: Object.values(by).reduce((s, v) => s + v, 0), ...(src && Object.keys(src).length ? { src } : {}), worst: w && w[1] < 0 ? w[0] : null, share: w && w[1] < 0 && loss < 0 ? +(w[1] / loss).toFixed(3) : null };
}
export const fmtAttr = A => { if (!A) return ""; const u = v => `${v >= 0 ? "+" : "−"}$${Math.abs(v).toLocaleString("en-US")}`, S = Object.entries(A.src || {});
  const sx = k => (k === "opsiyon" && S.length ? ` (${[S.filter(([, x]) => !x.off).map(([s, x]) => `${ATTR_SRC[s]} ${u(x.v)}`).join(" · "), S.some(([, x]) => x.off) ? `kapatıldı: ${S.filter(([, x]) => x.off).map(([s, x]) => `${ATTR_SRC[s]} ${u(x.v)}`).join(" · ")}` : ""].filter(Boolean).join(" · ")})` : "");
  return `💸 Kâr atfı (gerçekleşen + açık): ${Object.entries(A.by).map(([k, v]) => `${MODELS[k]} ${u(v)}${sx(k)}`).join(" · ")} · toplam ${u(A.tot)}${A.worst ? ` → ${S.length ? "açık kaynaklarda " : ""}en çok kaybettiren ${MODELS[A.worst]} (kaybın %${Math.round(A.share * 100)}'i) — bütçe kısma önerisi, değişiklik onayınla` : ` → ${S.length ? "açık kaynaklarda " : ""}kaybettiren model yok`}`; };
export const fmtLedger = (L, usd = v => `${v >= 0 ? "+" : "−"}$${Math.abs(v).toLocaleString("en-US")}`) => Object.entries(MODELS).filter(([k]) => L?.[k]).map(([k, lab]) => { const g = L[k];
  return `${lab}: ${g.n} işlem${g.n ? ` · isabet %${Math.round(g.win / g.n * 100)} · gerçekleşen ${usd(g.pnl)}${g.ret != null ? ` (${g.ret >= 0 ? "+" : "−"}%${Math.abs(g.ret * 100).toFixed(1)})` : ""}` : ""} · açık ${usd(g.unreal)}`; });
// Boyut (adet): hesabın risk payı ÷ hisse başı risk, en çok maxPos·equity değerinde
export function qtyFor(equity, price, stop, risk, maxPos) {
  if (!(equity > 0 && price > 0 && stop > 0 && price > stop)) return 0;
  return Math.max(0, Math.floor(Math.min(equity * risk / (price - stop), equity * maxPos / price)));
}

export async function buyBracket(sym, qty, stop, target, cid = null) {
  return call("POST", "/v2/orders", {
    symbol: sym, qty: String(qty), side: "buy", type: "market", time_in_force: "gtc", ...(cid ? { client_order_id: cid } : {}),
    order_class: "bracket", take_profit: { limit_price: +target.toFixed(2) }, stop_loss: { stop_price: +stop.toFixed(2) },
  });
}

// Bir run: yeni AL'leri al, süresi dolanları kapat. st.paper = { pos: {SYM: {d, qty, px}}, start: {d, equity} }
// tradingDays(from, to) dışarıdan verilir (spotbook). Dönüş: Telegram satırları.
export async function runPaper(st, today, newAls, tradingDays, { risk, maxPos, hold, ayir = 0 }) {
  if (!paperEnabled()) return [];
  const acc = await account();
  if (!acc) return ["⚠️ Model portföy: Alpaca paper hesabına erişilemedi."];
  st.paper ||= { pos: {} };
  st.paper.start ||= { d: today, equity: +acc.equity };
  const held = new Set((await positions()).map(p => p.symbol));
  let cash = riskBlocked() ? 0 : freeOf(acc, BPR.GROSS, pendingOf(await openOrders(), loadEst())) - ayir;   // ayir: Hacim payı önce (#107)
    // alım gücü tavanı (bekleyen emir + brüt tavan) · 🛑 risk tavanı aşıldıysa 0
  const lines = [];
  // Süre dolanlar (braket hâlâ açıksa) → kapat
  for (const [sym, p] of Object.entries(st.paper.pos)) {
    if (!held.has(sym)) { delete st.paper.pos[sym]; continue; }   // stop/hedef zaten kapattı
    if (tradingDays(p.d, today) < hold) continue;
    await cancelLegs(sym, p.qty); const o = await safeSell(sym, p.qty, `hs-s-${sym}-${today}`.slice(0, 48));   // yalnız KENDİ adedi (Model 10 lotuna dokunmaz)
    if (o) { lines.push(`📕 ${sym} ${o.qty} adet satıldı (${hold} işlem günü doldu)`); if (o.qty >= p.qty) delete st.paper.pos[sym]; else p.qty -= o.qty; }
  }
  // Yeni AL'ler
  for (const s of newAls) {
    if (held.has(s.sym) || st.paper.pos[s.sym] || st.aimPaper?.lots?.some(l => l.sym === s.sym) || !s.stopLoss || !s.target1) continue;   // Model 10 lotu (dolmamış olsa da) → alma
    let qty = qtyFor(+acc.equity, s.price, s.stopLoss, risk, maxPos);
    qty = Math.min(qty, Math.floor(Math.max(0, cash) / s.price));               // NAKİT KORUMASI: marjine (eksi nakde) girme
    if (qty < 1) continue;
    cash -= qty * s.price;
    const o = await buyBracket(s.sym, qty, s.stopLoss, s.target1, `hs-b-${s.sym}-${today}`.slice(0, 48));
    if (o?.id) saveEst(o.id, qty * s.price);
    if (o) { st.paper.pos[s.sym] = { d: today, qty, px: s.price }; lines.push(`🟢 ${s.sym} ${qty} adet alındı (~$${Math.round(qty * s.price).toLocaleString("en-US")}) · stop $${s.stopLoss} · hedef $${s.target1}`); }
  }
  return lines;
}

export async function paperSummary(st) {
  if (!paperEnabled()) return null;
  const acc = await account();
  if (!acc) return null;
  const eq = +acc.equity, start = st.paper?.start;
  const ps = await positions();
  const L = [`💼 MODEL PORTFÖY (Alpaca paper) · özsermaye $${Math.round(eq).toLocaleString("en-US")}` +
    (start ? ` · başlangıçtan (${start.d}) ${((eq / start.equity - 1) * 100).toFixed(1)}%` : "")];
  for (const p of ps) L.push(`• ${p.symbol} ${p.qty} adet · K/Z ${(+p.unrealized_plpc * 100).toFixed(1)}% ($${Math.round(+p.unrealized_pl)})`);
  if (!ps.length) L.push("Açık pozisyon yok.");
  const m = st.paperM, mu = st.paperMu, T = st.paperTier, pc = v => `${v >= 0 ? "+" : "−"}%${Math.abs(v * 100).toFixed(1)}`;   // site ile aynı
  if (m) L.push(`📏 Hesap toplamı (3 model) ${m.n} gün: getiri ${pc(m.ret)} ↔ risksiz ${pc(m.rf)} (faiz üstü ${pc(m.ex)}) · Sharpe ${m.sharpe ?? "—"} · Sortino ${m.sortino ?? "—"}${m.n < 60 ? " (erken: < 60 gün)" : ""} · en büyük düşüş ${pc(m.mdd)}${m.roc != null ? ` · kullanılan sermayeye göre ${pc(m.roc)}` : ""}`);
  for (const x of fmtLedger(st.paperL)) L.push(`📒 ${x}`);
  if (st.paperL) { const a = fmtAttr(attrOf(st.paperL, st.optRec)); if (a) L.push(a); }
  if (st.optRec) { const { fmtRecon, fmtReconBy, fmtFill } = await import("./optpaper.mjs"); for (const x of [fmtFill(st.optRec), fmtReconBy(st.optRec), fmtRecon(st.optRec)]) if (x) L.push(x); }   // karne ↔ paper kontrat bazında
  if (mu?.n || T || st.paperBk?.n) L.push([mu?.n ? `⚙️ dolum kayması ≤ %1: %${Math.round(mu.ok / mu.n * 100)} (${mu.n} işlem)` : "", st.paperBk?.n ? `🧷 braket açık %${Math.round(st.paperBk.ok / st.paperBk.n * 100)} (${st.paperBk.n} pozisyon${st.paperBk.ok < st.paperBk.n && st.paperBk.st != null ? `; stoplu ${st.paperBk.st} · hedefli ${st.paperBk.tp}` : ""})` : "", T ? `🪜 kademe ${["küçült ×0.5", "normal ×1", "büyüt ×1.5"][T.tier]}${T.n < 30 ? ` (${T.n}/30 sonuç)` : ""}` : ""].filter(Boolean).join(" · "));
  return L.join("\n");
}
