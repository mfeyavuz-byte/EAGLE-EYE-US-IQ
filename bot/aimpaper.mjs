// 🧠🧾 MODEL 10 PAPER — Model 10 her kurulduğunda Alpaca PAPER hesabında gerçekten tutulur (hisse başına sabit tutar, yalnız ALIM;
// çıkanlar yalnız Model 10'un aldığı adet kadar satılır). Getiri GERÇEK dolum fiyatlarıyla ölçülür.
// Çakışma koruması: aynı hesaptaki "Hisse AL" paper modelinin tuttuğu hisse alınmaz (onun tam kapatması Model 10 lotunu silmesin);
// o model de Model 10'un tuttuğu hisseyi almaz (Alpaca pozisyonunda görür).
import { call, paperEnabled, freeCash, safeSell } from "./paper.mjs";

export const AP = { PER: +(process.env.AIM_PAPER_PER || 2000) };
const order = (symbol, qty, side, id) => call("POST", "/v2/orders", { symbol, qty: String(qty), side, type: "market", time_in_force: "day", client_order_id: id });

// Yeni Model 10: eski lotları sat (yalnız kendi adedi), yenileri al. pxOf: canlı/son fiyat · spotHeld: Hisse AL modelinin sembolleri
export async function aimRebalance(st, picks, pxOf, today, spotHeld = new Set()) {
  if (!paperEnabled() || !picks?.length) return [];
  const ap = (st.aimPaper ||= { lots: [], closed: [] }), keep = new Set(picks.map(p => p.sym)), lines = [], nextLots = [], yetim = [];
  for (const l of ap.lots) {
    if (keep.has(l.sym)) { nextLots.push(l); continue; }
    const o = await safeSell(l.sym, l.qty, `m10-s-${l.sym}-${today}`.slice(0, 48));        // adet pozisyondaki serbest adetle sınırlı → açığa satış olmaz
    if (o) {
      ap.closed.push({ ...l, qty: o.qty, sellId: o.id, sd: today, sx: pxOf(l.sym) });
      lines.push(`📕 ${l.sym} ×${o.qty} satıldı`);
      const rem = l.qty - o.qty;
      if (rem > 0) { nextLots.push({ ...l, qty: rem }); yetim.push({ sym: l.sym, qty: rem, why: "kismi" }); lines.push(`⚠️ ${l.sym} ×${rem} kalan (kısmi satış)`); }
    } else if (!(await call("GET", `/v2/positions/${encodeURIComponent(l.sym)}`).catch(() => null))) {
      lines.push(`ℹ️ ${l.sym} pozisyonu yok — satılmadı (açığa satış yok)`);
    } else {
      nextLots.push(l); yetim.push({ sym: l.sym, qty: l.qty, why: "satilamadi" }); lines.push(`⚠️ ${l.sym} ×${l.qty} satılamadı — lot korundu`);
    }
  }
  ap.lots = nextLots;
  st.aimYetim = yetim;
  let cash = await freeCash().catch(() => 0);                                 // alım gücü tavanı (bekleyen emir + brüt tavan)
  for (const p of picks) {
    if (ap.lots.some(l => l.sym === p.sym) || spotHeld.has(p.sym)) continue;
    const px = pxOf(p.sym), qty = px > 0 ? Math.floor(Math.min(AP.PER, Math.max(0, cash)) / px) : 0;   // NAKİT KORUMASI: marjine girme
    if (qty < 1) continue;
    cash -= qty * px;
    const o = await order(p.sym, qty, "buy", `m10-b-${p.sym}-${today}`.slice(0, 48));
    if (o?.id) { ap.lots.push({ sym: p.sym, qty, id: o.id, d: today, px0: px }); lines.push(`📗 ${p.sym} ×${qty} alındı`); }
  }
  if (ap.closed.length > 200) ap.closed.splice(0, ap.closed.length - 200);
  return lines;
}
// Dolum fiyatlarını çek (henüz yoksa) ve gerçek getiriyi hesapla
export async function aimPaperPerf(st, pxOf) {
  const ap = st.aimPaper; if (!ap?.lots?.length && !ap?.closed?.length) return null;
  for (const l of [...ap.lots, ...ap.closed]) {
    if (l.fill == null && l.id) { const o = await call("GET", `/v2/orders/${l.id}`).catch(() => null); if (o?.filled_avg_price) l.fill = +o.filled_avg_price; }
    if (l.sellId && l.sfill == null) { const o = await call("GET", `/v2/orders/${l.sellId}`).catch(() => null); if (o?.filled_avg_price) l.sfill = +o.filled_avg_price; }
  }
  let cost = 0, val = 0;
  for (const l of ap.lots) if (l.fill > 0 && pxOf(l.sym) > 0) { cost += l.qty * l.fill; val += l.qty * pxOf(l.sym); }
  const done = ap.closed.filter(l => l.fill > 0 && l.sfill > 0), realized = done.reduce((s, l) => s + l.qty * (l.sfill - l.fill), 0);
  return { open: ap.lots.length, filled: ap.lots.filter(l => l.fill > 0).length, ret: cost > 0 ? +(val / cost - 1).toFixed(4) : null, realized: Math.round(realized), closedN: done.length };
}
