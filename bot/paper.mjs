// MODEL PORTFÖY — Alpaca PAPER (sanal para) hesabında spot AL seçimlerini birebir uygular.
// Amaç: "bu sinyalleri uygulasaydım hesabım ne olurdu?" sorusunu GERÇEK dolum fiyatlarıyla cevaplamak.
// • Yalnız HİSSE ALIMI (açığa satış yok, opsiyon yok). Uç nokta sabit: paper-api (gerçek hesaba dokunamaz).
// • Varsayılan KAPALI: repo değişkeni PAPER_TRADE=1 ile açılır.
// • Giriş: piyasa emri + braket (stop ve hedef emirleri otomatik). Boyut: hesabın RISK_SPOT'u stop'a kadar riske,
//   tek hisse en çok MAX_POS. Çıkış: braket (stop/hedef) ya da 21 işlem günü dolunca pozisyon kapatılır.
import "./net.mjs";                                        // varsayılan ağ zaman aşımı
import { alpacaEnabled } from "../data/alpaca.mjs";

const BASE = "https://paper-api.alpaca.markets";
const HDR = () => ({ "APCA-API-KEY-ID": process.env.ALPACA_KEY_ID || "", "APCA-API-SECRET-KEY": process.env.ALPACA_SECRET_KEY || "", "content-type": "application/json" });
export const paperEnabled = () => process.env.PAPER_TRADE === "1" && alpacaEnabled();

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
export const openOrders = () => call("GET", "/v2/orders?status=open&limit=200").then(r => (Array.isArray(r) ? r : [])).catch(() => []);
export const freeCash = async () => { const a = await account(); return a ? freeOf(a, BPR.GROSS, pendingOf(await openOrders(), paperState.est)) : 0; };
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
// ⚙️ MEKANİK UYUM: dolum fikrin fiyatına ≤ %1 yakın ve braket (stop + hedef) ile girilmiş mi — sonuçtan bağımsız
export const mechOk = (px, fill) => px > 0 && fill > 0 && Math.abs(fill / px - 1) <= 0.01;
export const positions = async () => (await call("GET", "/v2/positions")) || [];
export const closePosition = sym => call("DELETE", `/v2/positions/${encodeURIComponent(sym)}`);

// Boyut (adet): hesabın risk payı ÷ hisse başı risk, en çok maxPos·equity değerinde
export function qtyFor(equity, price, stop, risk, maxPos) {
  if (!(equity > 0 && price > 0 && stop > 0 && price > stop)) return 0;
  return Math.max(0, Math.floor(Math.min(equity * risk / (price - stop), equity * maxPos / price)));
}

export async function buyBracket(sym, qty, stop, target) {
  return call("POST", "/v2/orders", {
    symbol: sym, qty: String(qty), side: "buy", type: "market", time_in_force: "gtc",
    order_class: "bracket", take_profit: { limit_price: +target.toFixed(2) }, stop_loss: { stop_price: +stop.toFixed(2) },
  });
}

// Bir run: yeni AL'leri al, süresi dolanları kapat. st.paper = { pos: {SYM: {d, qty, px}}, start: {d, equity} }
// tradingDays(from, to) dışarıdan verilir (spotbook). Dönüş: Telegram satırları.
export async function runPaper(st, today, newAls, tradingDays, { risk, maxPos, hold }) {
  if (!paperEnabled()) return [];
  const acc = await account();
  if (!acc) return ["⚠️ Model portföy: Alpaca paper hesabına erişilemedi."];
  st.paper ||= { pos: {} };
  st.paper.start ||= { d: today, equity: +acc.equity };
  const held = new Set((await positions()).map(p => p.symbol));
  let cash = freeOf(acc, BPR.GROSS, pendingOf(await openOrders(), paperState.est));   // alım gücü tavanı (bekleyen emir + brüt tavan)
  const lines = [];
  // Süre dolanlar (braket hâlâ açıksa) → kapat
  for (const [sym, p] of Object.entries(st.paper.pos)) {
    if (!held.has(sym)) { delete st.paper.pos[sym]; continue; }   // stop/hedef zaten kapattı
    if (tradingDays(p.d, today) >= hold && await closePosition(sym)) { lines.push(`📕 ${sym} kapatıldı (${hold} işlem günü doldu)`); delete st.paper.pos[sym]; }
  }
  // Yeni AL'ler
  for (const s of newAls) {
    if (held.has(s.sym) || st.paper.pos[s.sym] || !s.stopLoss || !s.target1) continue;
    let qty = qtyFor(+acc.equity, s.price, s.stopLoss, risk, maxPos);
    qty = Math.min(qty, Math.floor(Math.max(0, cash) / s.price));               // NAKİT KORUMASI: marjine (eksi nakde) girme
    if (qty < 1) continue;
    cash -= qty * s.price;
    const o = await buyBracket(s.sym, qty, s.stopLoss, s.target1);
    if (o?.id) paperState.est[o.id] = qty * s.price;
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
  if (m) L.push(`📏 ${m.n} gün: getiri ${pc(m.ret)} ↔ risksiz ${pc(m.rf)} (faiz üstü ${pc(m.ex)}) · Sharpe ${m.sharpe ?? "—"} · Sortino ${m.sortino ?? "—"} · en büyük düşüş ${pc(m.mdd)}${m.roc != null ? ` · kullanılan sermayeye göre ${pc(m.roc)}` : ""}`);
  if (mu?.n || T) L.push([mu?.n ? `⚙️ mekanik uyum %${Math.round(mu.ok / mu.n * 100)} (${mu.n} işlem)` : "", T ? `🪜 kademe ${["küçült ×0.5", "normal ×1", "büyüt ×1.5"][T.tier]}${T.n < 30 ? ` (${T.n}/30 sonuç)` : ""}` : ""].filter(Boolean).join(" · "));
  return L.join("\n");
}
