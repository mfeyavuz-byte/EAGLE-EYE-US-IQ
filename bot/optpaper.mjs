// ALPACA PAPER (SANAL PARA) OPSİYON İŞLEMİ — 15 dk fikirleri, ani hareket alarmları ve bilanço straddle'ları sanal hesapta
// gerçekten alınır/satılır → karne opsiyonun GERÇEK alış-satış fiyatlarıyla (spread + zaman kaybı dahil) ölçülür.
// • Yalnız ALIM ile açılış (buy to open) ve SATIŞ ile kapanış (sell to close) — açığa opsiyon satışı YOK.
// • Uç nokta SABİT: paper-api.alpaca.markets → gerçek hesaba/paraya dokunamaz. PAPER_OPT=0 ile kapatılır.
// • Boyut: fikir başına OPT_PAPER_BUDGET (vars. $1.000) → adet = bütçe ÷ (prim × 100), en az 1; tek kontrat bütçenin
//   3 katını aşıyorsa alınmaz.
import { call, paperState, freeCash, saveEst } from "./paper.mjs";
import { readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { alpacaEnabled } from "../data/alpaca.mjs";

export const optPaperEnabled = () => alpacaEnabled() && process.env.PAPER_OPT !== "0";
export const OPAPER = { BUDGET: +(process.env.OPT_PAPER_BUDGET || 1000) };

export function paperQty(prem, budget = OPAPER.BUDGET) {
  if (!(prem > 0)) return 0;
  const one = prem * 100;
  if (one > budget * 3) return 0;
  return Math.max(1, Math.floor(budget / one));
}

// Alpaca istemci emir kimliği: harf/rakam/-, ≤ 48 karakter
export const orderId = id => String(id).replace(/[^A-Za-z0-9-]/g, "-").slice(0, 48);

// Piyasa emriyle aç (seans içi; opsiyon emirleri "day"). Dönüş: { id, qty } | null
// qtyIn: adet zorla (straddle'da iki bacak AYNI adet olmalı)
// 🚦 PAPER KAPILARI (2026-12-08, kullanıcı onayı): kaynak kanıtsızsa sanal hesapta emir YOK — sinyal / mesaj aynen sürer
// gün içi (ani hareket / kurulum): paper 13 işlem 0 isabet −$3.147, karne −0.89R · bilanço straddle: 2 işlem −$1.730, geriye dönük test sonucu makinece okunmuyor
export const PAPER_SRC = { karne: true, gunici: false, straddle: false };
// Giriş fiyatı tavanı (Codex denetimi 2026-12-08 düzeltmesi): eski kaba adım ($0.05 yukarı) düşük primde +%25'e çıkıyordu ($0.20 → $0.25).
// Hedef prim +%1, TAVAN prim +%3: adıma yukarı yuvarlama tavanı aşarsa adıma AŞAĞI yuvarlanır (dolmayabilir — dolmayan emir izlenir, kovalanmaz).
// İlk deneme kuruş adımı (penny programı: < $3 → 0.01, üstü 0.05); borsa reddederse (422) kaba adımla (0.05 / 0.10) bir kez daha.
export const OPT_LIM = 0.01, OPT_LIM_MAX = 0.03;
export const tickOf = (x, coarse = false) => (coarse ? (x < 3 ? 0.05 : 0.1) : x < 3 ? 0.01 : 0.05);
export const limitOf = (prem, coarse = false) => { const t = tickOf(prem, coarse), up = Math.ceil(prem * (1 + OPT_LIM) / t - 1e-9) * t, cap = prem * (1 + OPT_LIM_MAX);
  return +(up <= cap + 1e-9 ? up : Math.max(t, Math.floor(cap / t + 1e-9) * t)).toFixed(2); };
// 💵 #106 HACİM PAYI (kullanıcı 2026-12-21): karnenin en iyi kaynağı hesap geneli risk tavanı (ES) aşıkken de alınır, ama kendi payı içinde:
// açık Hacim primleri toplamı ≤ varlığın PAY'ı (uzun opsiyonda en çok kayıp = prim). #108: %90 brüt tavan da bu payı engellemez (12-21: hisse + eski opsiyon tavanı doldurdu, Hacim'e $162 kaldı); nakit sınırı sürer (marjin yok).
export const HACIM_PAY = +(process.env.PAPER_HACIM_PAY || 0.03);
export const hacimKalan = (book, eq, pay = HACIM_PAY) => Math.max(0, (+eq || 0) * pay - (book || []).filter(o => /^Hacim/.test(o.src) && o.pq && !o.res && !o.pc).reduce((s, o) => s + o.pq * o.prem * 100, 0));
export async function paperBuy(occ, prem, id, qtyIn = null, { pay = null, ayir = 0 } = {}) {
  if (!optPaperEnabled() || !occ) return null;
  const qty = qtyIn ?? (pay != null && paperQty(prem) * prem * 100 > pay ? Math.floor(pay / (prem * 100)) : paperQty(prem));
  if (!qty) { console.log(`[Opsiyon paper] ${occ}: kontrat bütçeye göre pahalı, alınmadı`); return null; }
  const cash = await freeCash({ kapi: pay == null, ...(pay != null ? { gross: 1 } : {}) }).catch(() => 0) - ayir;   // ayir: Hacim'in kalan payı (öncelik, #107)
                                            // alım gücü tavanı: marjine ve bekleyen emre girme
  if (cash < qty * prem * 100) { console.log(`[Opsiyon paper] ${occ}: nakit yetersiz ($${Math.round(cash)}), alınmadı`); return null; }
  paperState.lastErr = null;
  const body = lim => ({ symbol: occ, qty: String(qty), side: "buy", ...(lim ? { type: "limit", limit_price: String(lim) } : { type: "market" }), time_in_force: "day", client_order_id: orderId(id) });
  let lim = prem > 0 ? limitOf(prem) : null, o = await call("POST", "/v2/orders", body(lim));
  if (!o?.id && lim && /^422/.test(paperState.lastErr || "") && limitOf(prem, true) !== lim) { lim = limitOf(prem, true); paperState.lastErr = null; o = await call("POST", "/v2/orders", body(lim)); }   // adım reddi → kaba adım
  if (o?.id) { saveEst(o.id, qty * (lim || prem) * 100); console.log(`[Opsiyon paper] AL ${occ} ×${qty}${lim ? ` limit $${lim} (prim $${prem})` : ""}`); }
  return o?.id ? { id: o.id, qty, lim } : null;
}

// Emrin dolum fiyatı (dolmadıysa null) — kayma ölçümü için
export async function paperFill(id) {
  if (!optPaperEnabled() || !id) return null;
  const o = await call("GET", `/v2/orders/${encodeURIComponent(id)}`).catch(() => null);
  return o?.filled_avg_price ? +o.filled_avg_price : null;
}
export const sellLimitOf = (bid, ask, coarse = false) => {
  if (!(bid > 0)) return null;
  const mid = ask > bid ? (bid + ask) / 2 : bid, px = Math.max(bid, mid - (ask > bid ? (ask - bid) * 0.25 : 0)), t = tickOf(px, coarse);
  return +Math.max(t, Math.floor(px / t + 1e-9) * t).toFixed(2);
};
// 2 aşamalı limit çıkış: önce sellLimitOf ile limit satış dener, waitMs sonunda dolmazsa iptal edip piyasa kapanışına düşer.
export async function paperCloseLimit(occ, qty, { bid, ask, waitMs = 120000, api = call, sleep = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
  if (!occ || !(qty > 0)) return null;
  const lim = sellLimitOf(bid, ask);
  if (lim > 0) {
    const body = l => ({ symbol: occ, qty: String(qty), side: "sell", type: "limit", limit_price: String(l), time_in_force: "day" });
    let o = await api("POST", "/v2/orders", body(lim));
    if (!o?.id && /^422/.test(paperState.lastErr || "")) {
      const limC = sellLimitOf(bid, ask, true);
      if (limC > 0 && limC !== lim) { paperState.lastErr = null; o = await api("POST", "/v2/orders", body(limC)); }
    }
    if (o?.id) {
      if (waitMs > 0) await sleep(waitMs);
      const st = await api("GET", `/v2/orders/${encodeURIComponent(o.id)}`).catch(() => null);
      if (st?.status === "filled") return { id: o.id, limit: true, px: +st.filled_avg_price || lim };
      await api("DELETE", `/v2/orders/${encodeURIComponent(o.id)}`).catch(() => null);
    }
  }
  const m = await api("DELETE", `/v2/positions/${encodeURIComponent(occ)}`);
  return m?.id ? { id: m.id, limit: false } : m;
}
// Pozisyonu tamamen kapat (satış). limitFirst + bid + qty verilirse önce 2 aşamalı limit satış dener; yoksa doğrudan piyasa.
export async function paperClose(occ, { bid = null, ask = null, qty = null, waitMs = 120000, limitFirst = false } = {}) {
  if (!optPaperEnabled() || !occ) return null;
  if (limitFirst && bid > 0 && qty > 0) {
    const r = await paperCloseLimit(occ, qty, { bid, ask, waitMs });
    if (r?.id) console.log(`[Opsiyon paper] SAT ${occ} (${r.limit ? `limit $${r.px}` : "piyasa yedek"})`);
    return r;
  }
  if (bid > 0 && ask > bid) console.log(`[Opsiyon paper] SAT çıkış bandı ${occ}: bid $${bid} · ask $${ask} · hedef limit $${sellLimitOf(bid, ask)}`);
  const o = await call("DELETE", `/v2/positions/${encodeURIComponent(occ)}`);
  if (o?.id) console.log(`[Opsiyon paper] SAT ${occ}`);
  return o;
}

// 🧹 YETİM OPSİYON: fikir bitti ama satış emri geçmedi (gün içi çıkış tek deneme, karne 5 gün) → pozisyon hesapta sahipsiz kalıyordu.
// Durum: "izleniyor" açık fikri var (dokunma) · "bitti" fikri kapanmış (satılmalı) · "kayitsiz" kaydı yok (yalnız raporla, otomatik satma)
export function optOwners(pos, { karne = [], fast = [], exits = {}, earn = [] } = {}, now = Date.now()) {
  return (pos || []).filter(p => p.asset_class === "us_option" && +p.qty > 0).map(p => {
    const occ = p.symbol, k = karne.filter(o => o.occ === occ && o.pq), f = fast.filter(i => i.occ === occ && i.paper);
    const acik = k.some(o => !o.res) || f.some(i => !exits[i.id] && now - i.ts < 6 * 3600e3) || earn.some(e => e.paper && (e.occC === occ || e.occP === occ));
    const son = k.filter(o => o.res).at(-1), s = f.at(-1);
    return { occ, durum: acik ? "izleniyor" : son || s ? "bitti" : "kayitsiz", src: (k.at(-1) || s)?.src || null, end: son?.end || (s ? new Date(s.ts).toISOString().slice(0, 10) : null) };
  });
}
// Biten fikirlerin pozisyonunu kapat: seans içinde, pozisyon başına günde bir. y = { OCC: { d, n, err } } (kalıcı). Dönüş: satış emri geçenler
export async function closeOrphans(owners, y, today, { acik, close = paperClose, hata = () => null }) {
  const out = [], var_ = new Set(owners.map(o => o.occ)); for (const k of Object.keys(y)) if (!var_.has(k)) delete y[k];
  if (!acik) return out;
  for (const o of owners) { if (o.durum !== "bitti" || y[o.occ]?.d === today) continue;
    const r = await close(o.occ).catch(() => null); y[o.occ] = { d: today, n: (y[o.occ]?.n || 0) + 1, err: r?.id ? null : String(hata() || "yanıt yok").replace(/[^\w .:/()-]/g, "").slice(0, 80) };
    if (r?.id) out.push(o.occ); }
  return out;
}

// ⏳ #106 VADE GÜNÜ SATIŞI: açık fikrin opsiyonu kapanışa ≤ VADE_DK kala satılır; yoksa kârda biten CALL kullanılıp hisseye döner (MSFT 2026-12-18: nakit −$37 bin).
// Satış emri geçmezse her turda yeniden denenir. Değersiz (alıcısız) kontratta emir reddedilebilir: kullanılmayacağı için zararsız.
export const VADE_DK = 90;
export const occVade = occ => { const m = String(occ).match(/^[A-Z.]{1,6}(\d{2})(\d{2})(\d{2})[CP]\d{8}$/); return m ? `20${m[1]}-${m[2]}-${m[3]}` : null; };
export async function vadeSat(pos, today, dkKala, { close = paperClose } = {}) {
  if (!(dkKala > 0 && dkKala <= VADE_DK)) return [];
  const out = []; for (const p of pos || []) if (p.asset_class === "us_option" && +p.qty > 0 && +(p.qty_available ?? p.qty) > 0 && occVade(p.symbol) === today) {
    const r = await close(p.symbol).catch(e => { console.error(`[Vade sat] ${p.symbol} hata: ${e?.message || e}`); return null; });
    if (r?.id) out.push(p.symbol); else console.error(`[Vade sat] ${p.symbol} geçmedi (değer $${p.market_value ?? "?"}, ${paperState.lastErr || "yanıt yok"})`);
  }
  return out;
}

// Saf hesap: dolmuş opsiyon emirleri → kapanmış tur (alış → satış, FIFO) istatistiği
export function roundTrips(orders) {
  const fills = (orders || []).filter(o => o.asset_class === "us_option" && o.status === "filled" && +o.filled_qty > 0)
    .map(o => ({ sym: o.symbol, side: o.side, qty: +o.filled_qty, px: +o.filled_avg_price, t: o.filled_at }))
    .sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
  const open = {}, trips = [];
  for (const f of fills) {
    if (f.side === "buy") { (open[f.sym] ||= []).push({ ...f }); continue; }
    let q = f.qty;
    while (q > 0 && open[f.sym]?.length) {
      const b = open[f.sym][0], n = Math.min(q, b.qty);
      trips.push({ sym: f.sym, qty: n, buy: b.px, sell: f.px, ret: b.px > 0 ? f.px / b.px - 1 : 0, pnl: (f.px - b.px) * n * 100, t: f.t, tenor: tenorOf(f.sym, b.t) });
      b.qty -= n; q -= n;
      if (!b.qty) open[f.sym].shift();
    }
  }
  const n = trips.length;
  const byTenor = {};
  for (const t of trips) { const x = (byTenor[t.tenor] ||= { n: 0, w: 0, ret: 0, pnl: 0 }); x.n++; x.w += t.pnl > 0 ? 1 : 0; x.ret += t.ret; x.pnl += t.pnl; }
  return { byTenor, n, wins: trips.filter(t => t.pnl > 0).length, avgRet: n ? trips.reduce((a, t) => a + t.ret, 0) / n : null,
    pnl: trips.reduce((a, t) => a + t.pnl, 0), open: Object.values(open).reduce((a, l) => a + l.filter(x => x.qty > 0).length, 0), trips };
}

// 🔍 UZLAŞTIRMA (karne ↔ paper, kontrat bazında): aynı fikrin paper turu (gerçek dolum) ile karne sonucu yan yana
// es: giriş kayması (dolum / karne primi − 1) · xg: çıkış farkı (paper satış / karne çıkış değeri − 1, yalnız gerçek fiyatlı karne) · gec: karne kapanışından ≥ 1 gün sonra satılan
export function optRecon(trips, karne, fast = []) {
  const avg = a => (a.length ? +(a.reduce((s, v) => s + v, 0) / a.length).toFixed(4) : null), rows = [], by = {};
  for (const t of trips || []) {                                                 // kaynak: opsiyon karnesi (pq) · gün içi (ani hareket / kurulum, it.paper) · diğer (straddle / eski)
    const k = (karne || []).some(x => x.pq && x.occ === t.sym) ? "karne" : (fast || []).some(x => x.paper && x.occ === t.sym) ? "gunici" : "diger", g = (by[k] ||= { n: 0, win: 0, ret: 0, pnl: 0 });
    g.n++; g.win += t.pnl > 0 ? 1 : 0; g.ret += t.ret; g.pnl += t.pnl; }
  for (const g of Object.values(by)) { g.ret = +(g.ret / g.n).toFixed(4); g.pnl = Math.round(g.pnl); g.cum = []; }
  for (const t of [...(trips || [])].sort((a, b) => (String(a.t) < String(b.t) ? -1 : 1))) {   // kaynak başına kümülatif $ eğrisi (site · son 60 nokta)
    const k = (karne || []).some(x => x.pq && x.occ === t.sym) ? "karne" : (fast || []).some(x => x.paper && x.occ === t.sym) ? "gunici" : "diger", c = by[k].cum;
    c.push(Math.round((c.at(-1) || 0) + t.pnl)); }
  for (const g of Object.values(by)) g.cum = g.cum.slice(-60);
  for (const t of trips || []) {
    const td = String(t.t || "").slice(0, 10), o = (karne || []).filter(x => x.pq && x.occ === t.sym && x.d <= td).sort((a, b) => (a.d < b.d ? 1 : -1))[0];
    if (!o || !(o.prem > 0)) continue;
    const ex = o.rret != null ? o.prem * (1 + o.rret) : null;
    rows.push({ pr: t.ret, kr: o.rret ?? null, km: o.rret == null ? o.ret ?? null : null, es: t.buy / o.prem - 1, xg: ex > 0 ? t.sell / ex - 1 : null, gec: o.end && td > o.end ? 1 : 0 });
  }
  if (!rows.length) return { n: 0, un: (trips || []).length, by };
  const f = k => rows.map(r => r[k]).filter(v => v != null);
  return { n: rows.length, un: (trips || []).length - rows.length, by, prk: avg(rows.filter(r => r.kr != null).map(r => r.pr)), pr: avg(f("pr")), kr: avg(f("kr")), krn: f("kr").length, km: avg(f("km")), es: avg(f("es")), xg: avg(f("xg")), gec: rows.filter(r => r.gec).length };
}
const SRC = { karne: "opsiyon karnesi", gunici: "gün içi (ani hareket / kurulum)", diger: "diğer (straddle / eski)" };
export const fmtReconBy = r => (r?.by && Object.keys(r.by).length ? `🧾 Paper opsiyon kaynağa göre: ${Object.entries(r.by).map(([k, g]) => `${SRC[k]} ${g.n} işlem · isabet %${Math.round(g.win / g.n * 100)} · ort ${P0(g.ret)} · ${g.pnl >= 0 ? "+" : "−"}$${Math.abs(g.pnl)}`).join(" | ")}` : "");
export const fmtRecon = r => (r?.n ? `🔍 Karne ↔ paper (${r.n} eşleşen opsiyon): paper ort ${P0(r.pr)}${r.krn ? ` · gerçek fiyatlı ${r.krn} işlemde paper ${P0(r.prk)} ↔ karne ${P0(r.kr)}` : " ↔ karne —"}${r.km != null ? ` · model ${P0(r.km)}` : ""} · giriş kayması ${P0(r.es)}${r.xg != null ? ` · çıkış farkı ${P0(r.xg)}` : ""}${r.gec ? ` · ${r.gec} geç kapanış` : ""}` : "");
const P0 = v => (v == null ? "—" : `${v >= 0 ? "+" : "−"}%${Math.abs(v * 100).toFixed(0)}`);
// 🎯 Limit giriş dolumu (kapanmış opsiyon ALIM emirleri): dolan / dolmayan (iptal / süre doldu) · dolum fiyatı ↔ limit (limit altı dolum = kazanç)
const OCC = /^[A-Z]{1,6}\d{6}[CP]\d{8}$/;
export function fillStats(orders) {
  const L = (orders || []).filter(o => o?.side === "buy" && o.type === "limit" && OCC.test(o.symbol || "") && +o.limit_price > 0), f = L.filter(o => +o.filled_qty > 0 && +o.filled_avg_price > 0);
  return Array.isArray(orders) ? { n: L.length, fill: f.length, miss: L.length - f.length, vsLim: f.length ? +(f.reduce((s, o) => s + (+o.filled_avg_price / +o.limit_price - 1), 0) / f.length).toFixed(4) : null } : null;
}
export const fmtFill = r => (r?.fill?.n ? `🎯 Limit giriş: ${r.fill.n} emir · ${r.fill.fill} doldu · ${r.fill.miss} dolmadı (kovalanmadı)${r.fill.vsLim != null ? ` · dolum limitin ${r.fill.vsLim <= 0 ? "altında" : "üstünde"} ort %${Math.abs(r.fill.vsLim * 100).toFixed(1)}` : ""}` : "");

// Vade grubu: OCC sembolündeki vade (yymmdd) − alış günü → "0DTE" | "1–3 gün" | "4+ gün"
export function tenorOf(occ, t) {
  const m = String(occ).match(/(\d{6})[CP]\d{8}$/);
  if (!m || !t) return "?";
  const exp = Date.parse(`20${m[1].slice(0, 2)}-${m[1].slice(2, 4)}-${m[1].slice(4, 6)}T00:00:00Z`), d = Date.parse(String(t).slice(0, 10) + "T00:00:00Z");
  const k = Math.round((exp - d) / 864e5);
  return k <= 0 ? "0DTE" : k <= 3 ? "1–3 gün" : "4+ gün";
}
// Son N günün kapanmış turları (gün sonu karnesi için) | null
export async function paperTrips(days = 1) {
  if (!optPaperEnabled()) return null;
  const after = new Date(Date.now() - days * 864e5).toISOString();
  const orders = await call("GET", `/v2/orders?status=closed&limit=500&direction=asc&after=${encodeURIComponent(after)}`);
  return Array.isArray(orders) ? roundTrips(orders) : null;
}
export async function paperOptReport(days = 30) {
  if (!optPaperEnabled()) return null;
  const after = new Date(Date.now() - days * 864e5).toISOString();
  const orders = await call("GET", `/v2/orders?status=closed&limit=500&direction=asc&after=${encodeURIComponent(after)}`);
  if (!Array.isArray(orders)) return null;
  const s = roundTrips(orders);
  if (!s.n) return `🧾 Sanal opsiyon hesabı (Alpaca paper, ${days} gün): henüz kapanmış işlem yok${s.open ? ` · açık ${s.open}` : ""}.`;
  return `🧾 Sanal opsiyon hesabı (Alpaca paper, GERÇEK dolumlar, ${days} gün): ${s.n} işlem · kazanan %${Math.round(s.wins / s.n * 100)} · ` +
    `ort. ${s.avgRet >= 0 ? "+" : ""}${(s.avgRet * 100).toFixed(1)}% · net ${s.pnl >= 0 ? "+" : "−"}${Math.abs(Math.round(s.pnl)).toLocaleString("en-US")}${s.open ? ` · açık ${s.open}` : ""}` +
    "\n   Vadeye göre: " + Object.entries(s.byTenor).map(([k, x]) => `${k} ${x.n} işlem, ort. ${x.ret / x.n >= 0 ? "+" : ""}${(x.ret / x.n * 100).toFixed(0)}%, net ${x.pnl >= 0 ? "+" : "−"}${Math.abs(Math.round(x.pnl))}`).join(" · ");
}

// Yarım kalan girişi geri al: emir dolmadıysa iptal, dolduysa pozisyonu kapat
export async function paperUnwind(res, occ) {
  if (!res?.id) return;
  await call("DELETE", `/v2/orders/${encodeURIComponent(res.id)}`);
  await new Promise(r => setTimeout(r, 1500));
  await paperClose(occ);
}

// Emir reddedildiyse Alpaca'nın gerekçesini Telegram'a yaz (günde en çok 1 kez; aynı makinedeki süreçler ortak dosya)
const WARN = join(process.env.RUNNER_TEMP || tmpdir(), "eagle_paper_warn.txt");
export async function warnPaperFail(send, occ) {
  const err = paperState.lastErr;
  if (!err || !optPaperEnabled()) return false;
  const day = new Date().toISOString().slice(0, 10);
  try { if (readFileSync(WARN, "utf8") === day) return false; } catch {}
  try { writeFileSync(WARN, day); } catch {}
  return send(`⚠️ SANAL OPSİYON EMRİ REDDEDİLDİ (${occ}) — Alpaca: ${err}\n` +
    "Olası neden: Alpaca paper hesabında opsiyon izni kapalı (Alpaca → Paper hesabı → Account/Configure → Options Trading Level ≥ 1) " +
    "ya da alım gücü yetersiz. Fikir ve çıkış mesajları ETKİLENMEZ; yalnız gerçek dolum karnesi boş kalır. (Bu uyarı günde 1 kez.)");
}
