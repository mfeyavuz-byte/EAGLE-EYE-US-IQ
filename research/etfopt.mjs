// 📊 ENDEKS / ETF OPSİYON ÖLÇÜMÜ (#81, salt ölçüm): evren yanlılığı olmayan tarafta gerçek opsiyon fiyatıyla kenar var mı?
// Alpaca günlük opsiyon mumları (Şubat 2024+) · ATM · ertesi gün açılıştan alım · %3 alış+satış maliyeti · kontrol = aynı ETF'lerin rastgele günleri (aynı yön/kontrat/çıkış)
// Aile: VIX koşulları (8) × CALL/PUT (SPY QQQ IWM) · dönüş CALL/PUT (ETF'ler) · sektör momentum lideri CALL (aylık ilk 3) → plasebo + 3 dönem + BH
import { fetchHistory } from "../data/yahoo.mjs";
import { alpacaEnabled } from "../data/alpaca.mjs";
import { series, sigAt } from "../bot/rebstudy.mjs";
import { vixConds } from "../bot/vix.mjs";
import { gate, circOf, rng, bhKeys } from "../bot/gate.mjs";
import { trade } from "./optreal.mjs";

export const EO = { FROM: "2024-02-15", IDX: ["SPY", "QQQ", "IWM"], SEC: ["XLK", "XLF", "XLE", "XLV", "XLY", "XLI", "XLP", "XLU", "XLB", "XLC", "XLRE", "SMH"],
  EXTRA: ["DIA", "GLD", "TLT"], CFG: { lo: 20, hi: 45, t: 30, H: 10 }, MCFG: { lo: 35, hi: 60, t: 45, H: 21 }, STOP_ATR: 2, CTL_P: 0.03 };
const day = ts => new Date(ts).toISOString().slice(0, 10);
const am = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0), md = a => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0), pc = x => (x >= 0 ? "+" : "−") + Math.abs(x * 100).toFixed(1) + "%";
// aylık sektör lideri: ayın ilk işlem günü 126 gün getirisi en yüksek k ETF
export function monthLeaders(D, syms, k = 3, from = EO.FROM) {
  const days = [...new Set(syms.flatMap(s => (D[s]?.rows || []).map(b => day(b.ts))))].sort(), out = [];
  for (let n = 1; n < days.length; n++) { const d = days[n]; if (d.slice(0, 7) === days[n - 1].slice(0, 7) || d < from) continue;
    const r = syms.map(s => { const x = D[s]; const i = x?.at.get(d); return i >= 126 ? [s, x.rows[i].close / x.rows[i - 126].close - 1, i] : null; }).filter(Boolean).sort((a, b) => b[1] - a[1]);
    for (const [s, , i] of r.slice(0, k)) out.push([s, i]); }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (!alpacaEnabled()) { console.log("Alpaca anahtarı yok"); process.exit(1); }
  const ALL = [...EO.IDX, ...EO.SEC, ...EO.EXTRA], D = {}, rnd = rng(31), last = day(Date.now() - 3 * 864e5);
  for (const s of ALL) { const rows = (await fetchHistory(s, "2022-06-01").catch(() => [])).filter(b => b.close > 0 && b.high >= b.low);
    if (rows.length > 300) D[s] = { rows, S: series(rows), at: new Map(rows.map((b, i) => [day(b.ts), i])) }; }
  const vx = (await fetchHistory("^VIX", "2022-06-01").catch(() => [])).filter(b => b.close > 0), v3 = (await fetchHistory("^VIX3M", "2022-06-01").catch(() => [])).filter(b => b.close > 0);
  const vc = vx.map(b => b.close), v3m = new Map(v3.map(b => [day(b.ts), b.close])), v3a = vx.map(b => v3m.get(day(b.ts)) ?? null), vAt = new Map(vx.map((b, i) => [day(b.ts), i]));
  const G = {}, add = (k, t) => t && (G[k] ||= []).push(t), C = { C: [], P: [] };
  const go = async (s, i, dir, cfg = EO.CFG) => { const x = D[s], A = x.S.atr(i), S = x.rows[i].close; if (!A) return null;
    return trade(s, x.rows, i, dir, +(dir === "C" ? S - EO.STOP_ATR * A : S + EO.STOP_ATR * A).toFixed(2), null, cfg); };
  for (const s of Object.keys(D)) { const x = D[s];
    for (let i = 210; i < x.rows.length - 2; i++) { const d = day(x.rows[i].ts); if (d < EO.FROM || d > last) continue;
      if (sigAt(x.S, i, "C")) add("dönüş CALL (ETF)", await go(s, i, "C"));
      if (sigAt(x.S, i, "P")) add("dönüş PUT (ETF)", await go(s, i, "P"));
      if (EO.IDX.includes(s)) { const k = vAt.get(d); if (k != null) for (const c of vixConds(vc, v3a, k)) for (const dir of ["C", "P"]) add(`VIX ${c} → ${s === "SPY" ? "" : ""}${dir === "C" ? "CALL" : "PUT"}`, await go(s, i, dir)); }
      if (rnd() < EO.CTL_P) for (const dir of ["C", "P"]) { const t = await go(s, i, dir); if (t) C[dir].push({ ...t, idx: EO.IDX.includes(s) }); } } }
  for (const [s, i] of monthLeaders(D, EO.SEC)) add("sektör momentum lideri CALL (ilk 3, 21 gün)", await go(s, i, "C", EO.MCFG));
  const L = ["SONUÇ", `📊 Endeks/ETF gerçek opsiyon ölçümü (${EO.FROM}+, ${Object.keys(D).length} ETF, ATM, %3 maliyet, kontrol: rastgele gün ${C.C.length} CALL / ${C.P.length} PUT)`], P = [], R = [];
  for (const [k, a] of Object.entries(G).sort()) { if (a.length < 10) { L.push(`· ${k}: ${a.length} işlem — az`); continue; }
    const dir = /PUT/.test(k) ? "P" : "C", ctl = /^VIX/.test(k) ? C[dir].filter(z => z.idx) : C[dir];
    const rows = [...a.map(z => ({ tag: 1, v: z.v, t: z.t })), ...ctl.map(z => ({ tag: 0, v: z.v, t: z.t }))].sort((p, q) => p.t - q.t);
    const g = gate(rows, 1, 400, 13, circOf(rows.map(z => z.t), 3)), v = a.map(z => z.v), diff = am(v) - am(ctl.map(z => z.v)); P.push([k, g.p]);
    R.push([k, `${a.length} işlem · ort ${pc(am(v))} · medyan ${pc(md(v))} · kazanan %${Math.round(v.filter(z => z > 0).length / v.length * 100)} · rastgele ${pc(am(ctl.map(z => z.v)))} · fark ${pc(diff)} · plasebo ${pc(g.pl ?? 0)} · p ${g.p ?? "?"} · 3 dönem ${(g.d || []).map(z => (z == null ? "?" : z ? "✓" : "✗")).join("")}`, g.pl != null && diff > g.pl && g.t3 && am(v) > 0]); }
  const bh = new Set(bhKeys(P));
  for (const [k, txt, ok] of R) L.push(`${ok && bh.has(k) ? "✅" : ok ? "◐" : "·"} ${k}: ${txt}`);
  L.push("✅ = rastgeleyi geçti + 3 dönem + kâr > 0 + BH · ◐ = BH'de kaldı");
  console.log(L.join("\n") + "\n(yalnız rapor · canlıya geçiş YOK)");
}
