// 🧪 BOŞLUK DOLUMU — GÖLGE (ileriye dönük) ÖLÇÜM · mesaj/paper YOK (research/pmbreak.mjs: dolum +%0.60 p 0.0025 ama 3 dönemden biri ✗)
// Her işlem günü 16:10 NY sonrası, şerit evreninde (spot/tape.json): |açılış boşluğu| ≥ %3 + ilk 5 dk hacmi ≥ 2× → tag 1, < %1 → tag 0 (kontrol).
// Değer: boşluğun TERSİ yönünde 09:35 → kapanış getirisi (maliyet %0.1). Yalnız kayda geçtiği günden SONRAKİ günler eklenir (geçmişe bakış yok).
// Kapı: bot/gate.mjs (plasebo %95 + 3 dönem) · ≥ 30 boşluk günü + geçerse bir kez sorulur (st.gapAsk) — canlıya kendiliğinden geçmez.
import { readFileSync } from "node:fs";
import { fetchChart } from "../data/yahoo.mjs";
import { intradayBars, alpacaEnabled } from "../data/alpaca.mjs";
import { daysOf, gapRow, PMB } from "../research/pmbreak.mjs";
import { gate } from "./gate.mjs";

export const GSH = { FROM: 970, MIN_N: 30, KEEP: 2500, RETRY_MS: 3600e3 };
// bir sembolün 5 dk geçmişi → bugünkü satır [d, tag, v] | null
export function gapShRow(days, today) {
  const k = days.findIndex(x => x.d === today); if (k < 6) return null;
  const { ses } = days[k], prevS = days[k - 1].ses; if (ses.length < 60 || !prevS.length) return null;
  const pv = days.slice(Math.max(0, k - 20), k).map(x => x.ses[0]?.volume || 0).filter(v => v > 0);
  const g = gapRow(prevS.at(-1).close, ses, pv.length >= 5 ? pv.reduce((a, b) => a + b, 0) / pv.length : null); if (!g || g.rv == null) return null;
  const tag = Math.abs(g.gap) >= PMB.GAP && g.rv >= PMB.RVOL ? 1 : Math.abs(g.gap) < PMB.SMALL ? 0 : null; if (tag == null) return null;
  return [today, tag, +(-g.v - 2 * PMB.GCOST).toFixed(5)];             // gapRow boşluk yönündedir; dolum = ters (maliyet iki kez düşülmüştü → ekle-çıkar)
}
export function gapShStats(rows) {
  const R = (rows || []).map(([d, tag, v]) => ({ t: Date.parse(d), tag, v })).sort((a, b) => a.t - b.t), f = R.filter(x => x.tag).map(x => x.v), c = R.filter(x => !x.tag).map(x => x.v);
  const am = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null), g = gate(R, 1), d = f.length && c.length ? am(f) - am(c) : null;
  return { n: f.length, nc: c.length, avg: am(f), ctl: am(c), d, pl: g.pl, p: g.p ?? null, t3: g.t3, ok: f.length >= GSH.MIN_N && g.t3 === true && g.pl != null && d > g.pl && am(f) > 0 };
}
export const fmtGapSh = s => (s?.n ? `🧪 Boşluk dolumu (gölge, ileri ölçüm): ${s.n} gün · ort %${(s.avg * 100).toFixed(2)} ↔ kontrol %${((s.ctl ?? 0) * 100).toFixed(2)}${s.p != null ? ` · p ${s.p}` : ""} · ${s.ok ? "✅ kapıyı geçti — canlıya alınsın mı?" : s.n < GSH.MIN_N ? `kanıt birikiyor (${GSH.MIN_N} gerekir)` : "❌ henüz kenar yok"}` : "🧪 Boşluk dolumu (gölge): ilk kayıtlar bugün kapanıştan sonra.");

export async function gapShStep(st, today, mins, { send, wd, now = Date.now() } = {}) {
  if (mins < GSH.FROM || st.gapShD === today || wd === "Sat" || wd === "Sun" || now - (st.gapShTry || 0) < GSH.RETRY_MS) return false;
  st.gapShTry = now;
  const syms = JSON.parse(readFileSync(new URL("../spot/tape.json", import.meta.url))).symbols, rows = [];
  const have = new Set();
  for (const s of syms) { const r = gapShRow(daysOf(await fetchChart(s, "5m", "1mo", { prepost: false }).catch(() => [])), today); if (r) { rows.push(r); have.add(s); } }
  let src = "yahoo";
  if (rows.length < syms.length / 2 && alpacaEnabled()) {                  // 🛠 12-12: canlıda alan hiç oluşmadı — sunucudan Yahoo 5 dk boş/429 → Alpaca SIP yedeği (kapanıştan sonra gecikme sorun değil)
    const need = syms.filter(x => !have.has(x)), start = new Date(now - 8 * 864e5).toISOString();
    for (let i = 0; i < need.length; i += 40) { const B = await intradayBars(need.slice(i, i + 40), start, "5Min", { feed: "sip", maxPages: 40 }).catch(() => null) || {};
      for (const x of need.slice(i, i + 40)) { const r = gapShRow(daysOf(B[x] || []), today); if (r) rows.push(r); } }
    src = "yahoo+alpaca"; }
  st.gapShWhy = { d: today, n: rows.length, of: syms.length, src };   // teşhis (canlıda neden boş kaldığı görünsün)
  if (!rows.length) return false;                                         // veri yoksa gün işareti konmaz (saatlik yeniden dener)
  st.gapSh = [...(st.gapSh || []).filter(r => r[0] !== today), ...rows].slice(-GSH.KEEP); st.gapShD = today;
  const s = gapShStats(st.gapSh);
  if (s.ok && !st.gapAsk && send && await send(fmtGapSh(s))) st.gapAsk = today;
  console.log(`[🧪 boşluk gölge] ${rows.length} satır (${rows.filter(r => r[1]).length} boşluk) · toplam ${s.n}`);
  return s;
}
