// 🎯 KONTRAT SEÇİMİ ÖLÇÜMÜ (#87) — gerçek opsiyon fiyatı (Alpaca günlük, 2024-02+), 150 likit hisse, %3 maliyet. bot/kontrat.mjs ile AYNI kod.
// Olaylar: 🔄 dönüş CALL · 🧱 sahte kırılım PUT (canlı kurallar) · 🎲 rastgele gün (yön rastgele; yapı etkisinin sinyalden bağımsızlığı)
// Her olayda 9 hücre (vade ½×/1×/2× × OTM/ATM/ITM) aynı çıkış günüyle fiyatlanır. Yöntemler ↔ taban (1×, ATM = bugünkü ana kontrat):
//   ev   : sinyalin 2012–2023 dayanak dağılımı × BS (giriş IV'si) → en yüksek beklenen getiri (öğrenme yok → tüm 2024+ test)
//   iv   : IV / GARCH(1,1) tahmini ≥ 1.25 → 2×·ITM, değilse taban (eşik önceden yazılı → tüm 2024+ test)
//   hucre: eğitimde (< 2025-03) en iyi sabit hücre → yalnız sonraki dönemde test
import { fetchHistory } from "../data/yahoo.mjs";
import { optionBars, alpacaEnabled } from "../data/alpaca.mjs";
import { occ } from "../options/backtest.mjs";
import { impliedVol } from "../options/bs.mjs";
import { loadUniverse } from "../spot/scan.mjs";
import { holdUniverse } from "../bot/hold.mjs";
import { reboundSignal } from "../bot/rebound.mjs";
import { prep } from "../bot/ta.mjs";
import { breakoutAt, followUp } from "../bot/breakout.mjs";
import { rng } from "../bot/gate.mjs";
import { saveFiles } from "../bot/state.mjs";
import { logRets, garch11, garchVol } from "../bot/quant.mjs";
import { KON, CELLS, BASE, kTarget, evPick, ivRule, distQ, konDecide } from "../bot/kontrat.mjs";
import { OR, friNear, exitDay } from "./optreal.mjs";
import { candK } from "./aniopt.mjs";
import { logTrials } from "./trials.mjs";

const day = ts => new Date(ts).toISOString().slice(0, 10), SPLIT = "2025-03-01", DIST_TO = "2023-12-31", R0 = 0.04;
const am = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0), md = a => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0), pc = x => (x >= 0 ? "+" : "−") + Math.abs(x * 100).toFixed(1) + "%";
const sdOf = (r, j, n = 20) => { const x = logRets(r.slice(j - n, j + 1).map(b => b.close)), m = am(x); return Math.sqrt(am(x.map(v => (v - m) ** 2))); };
const atr = (r, j) => { let s = 0; for (let k = j - 13; k <= j; k++) s += Math.max(r[k].high - r[k].low, Math.abs(r[k].high - r[k - 1].close), Math.abs(r[k].low - r[k - 1].close)); return s / 14; };
const CFG = { reb: OR.REB, fb: OR.FB, rnd: OR.REB };

// olay → 9 hücre gerçek getirisi
async function cellsOf(sym, rows, j, dir, stop, target, cfg) {
  const e = j + 1, x = exitDay(rows, j, dir, stop, target, cfg.H); if (e >= rows.length || x < e) return null;
  const S = rows[e].open, dE = day(rows[e].ts), sigD = sdOf(rows, j), sigA = sigD * Math.sqrt(252), out = {};
  for (const [t, tm] of Object.entries(KON.TM)) {
    const ex = friNear(day(rows[j].ts), Math.max(3, Math.round(cfg.lo * tm)), Math.max(7, Math.round(cfg.hi * tm)), Math.max(5, Math.round(cfg.t * tm)))[0]; if (!ex) continue;
    const xi = (() => { let k = x; while (k > e && day(rows[k].ts) > ex) k--; return k; })(), dX = day(rows[xi].ts), Ty = (Date.parse(ex + "T20:00:00Z") - Date.parse(dE + "T14:30:00Z")) / 31536e6;
    const ks = candK(S), want = Object.keys(KON.KM).map(m => [m, kTarget(S, dir, m, sigA, Ty)]);
    const near = [...new Set(want.flatMap(([, k]) => [...ks].sort((a, b) => Math.abs(a - k) - Math.abs(b - k)).slice(0, 2)))];
    const ob = await optionBars(near.map(K => occ(sym, ex, dir, K)), dE, dX, "1Day").catch(() => null); if (!ob) continue;
    for (const [m, kt] of want) {
      const K = near.filter(K => (ob[occ(sym, ex, dir, K)] || []).some(z => day(z.t) === dE)).sort((a, b) => Math.abs(a - kt) - Math.abs(b - kt))[0]; if (K == null) continue;
      const b = ob[occ(sym, ex, dir, K)], en = b.find(z => day(z.t) === dE).o; if (!(en >= 0.1)) continue;
      const last = b.filter(z => day(z.t) <= dX).at(-1), Sx = rows[xi].close;
      const ox = day(last.t) === dX ? last.c : dX >= ex ? Math.max(0, dir === "C" ? Sx - K : K - Sx) : null; if (ox == null) continue;
      out[`${t}·${m}`] = { K, Ty, prem: en, iv: impliedVol(dir, en, S, K, Ty, R0, 0), ret: (ox * (1 - KON.COST / 2)) / (en * (1 + KON.COST / 2)) - 1, exp: ex };
    }
  }
  return Object.keys(out).length ? { S, sigD, cells: out } : null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (!alpacaEnabled()) { console.log("Alpaca anahtarı yok"); process.exit(1); }
  const syms = holdUniverse(loadUniverse(), +(process.env.KON_N || 150)), rnd = rng(29), last = day(Date.now() - 3 * 864e5);
  const DS = { reb: [], fb: [], rnd: [] }, EV = [];
  for (const sym of syms) {
    const rows = (await fetchHistory(sym, "2011-01-01").catch(() => [])).filter(b => b.close > 0 && b.high >= b.low && b.open > 0); if (rows.length < 800) continue;
    const P = prep(rows), seen = new Set(); let cool = -1;
    for (let j = 300; j < rows.length - 2; j++) { const d = day(rows[j].ts); if (d > last) break;
      const ev = [];
      const g = j > cool ? reboundSignal(rows.slice(j - 299, j + 1), { deep: 2 }) : null; if (g) { cool = j + OR.REB.H; ev.push(["reb", j, "C", g.stop, g.target]); }
      const br = breakoutAt(rows, P, j); if (br) { const fu = followUp(rows, P, br); if (fu.ev === "IPTAL" && fu.k < rows.length - 2 && day(rows[fu.k].ts) <= last && !seen.has(fu.k)) { seen.add(fu.k); ev.push(["fb", fu.k, "P", fu.stop, null]); } }
      if (rnd() < (d >= OR.FROM ? 0.006 : 0.002)) { const a = atr(rows, j), S = rows[j].close, dr = rnd() < 0.5 ? "C" : "P"; ev.push(["rnd", j, dr, +(dr === "C" ? S - 2 * a : S + 2 * a).toFixed(2), null]); }
      for (const [f, jj, dir, stop, tgt] of ev) { const dd = day(rows[jj].ts), e = jj + 1; if (e >= rows.length) continue;
        if (dd <= DIST_TO && dd >= "2012-01-01") { const x = exitDay(rows, jj, dir, stop, tgt, CFG[f].H), s = sdOf(rows, jj), n = Math.max(1, x - e);
          if (s > 0) DS[f].push([(dir === "C" ? 1 : -1) * Math.log(rows[x].close / rows[e].open) / (s * Math.sqrt(n)), n]); }
        else if (dd >= OR.FROM) { const c = await cellsOf(sym, rows, jj, dir, stop, tgt, CFG[f]).catch(() => null); if (!c) continue;
          const g11 = garch11(logRets(rows.slice(Math.max(0, jj - 750), jj + 1).map(b => b.close))), gv = garchVol(g11, CFG[f].H), b = c.cells[BASE];
          EV.push({ d: dd, f, dir, sym, ...c, ivg: b?.iv > 0 && gv > 0 ? b.iv / gv : null }); } }
    }
  }
  const dist = { reb: distQ(DS.reb), fb: distQ(DS.fb), rnd: distQ(DS.rnd), all: distQ([...DS.reb, ...DS.fb]) };
  for (const e of EV) { const p = evPick(Object.entries(e.cells).filter(([, v]) => v.iv > 0).map(([cell, v]) => ({ cell, ...v })), e.dir, e.S, dist[e.f], e.sigD, R0); e.evc = p?.cell || null; }
  const L = ["SONUÇ", `🎯 Kontrat seçimi · gerçek opsiyon ${OR.FROM}+ · ${syms.length} likit hisse · %3 maliyet · ${EV.length} olay (dönüş ${EV.filter(e => e.f === "reb").length} · sahte kırılım ${EV.filter(e => e.f === "fb").length} · rastgele ${EV.filter(e => e.f === "rnd").length}) · dağılım 2012–2023: ${DS.reb.length}/${DS.fb.length}/${DS.rnd.length}`];
  L.push("Hücreler (tüm olaylar · ort · medyan · kazanan):");
  for (const c of CELLS) { const v = EV.map(e => e.cells[c]?.ret).filter(Number.isFinite); if (v.length) L.push(`  ${c === BASE ? "▶" : " "} ${c}: ${v.length} · ${pc(am(v))} · ${pc(md(v))} · %${Math.round(v.filter(x => x > 0).length / v.length * 100)}`); }
  const ivB = [["ucuz < 0.9", x => x < 0.9], ["normal", x => x >= 0.9 && x < KON.IVG], [`pahalı ≥ ${KON.IVG}`, x => x >= KON.IVG]];
  L.push("IV / GARCH tahmini (taban kontrat getirisi): " + ivB.map(([l, f]) => { const v = EV.filter(e => e.ivg != null && f(e.ivg)).map(e => e.cells[BASE]?.ret).filter(Number.isFinite); return `${l}: ${v.length} · ${pc(am(v))}`; }).join(" · "));
  const tr = EV.filter(e => e.d < SPLIT), best = CELLS.map(c => [c, am(tr.map(e => e.cells[c]?.ret).filter(Number.isFinite)), tr.filter(e => Number.isFinite(e.cells[c]?.ret)).length]).filter(x => x[2] >= 50).sort((a, b) => b[1] - a[1])[0]?.[0] || BASE;
  const pair = (xs, f) => xs.map(e => { const c = f(e), a = e.cells[c]?.ret, b = e.cells[BASE]?.ret; return Number.isFinite(a) && Number.isFinite(b) ? { d: e.d, a, b } : null; }).filter(Boolean);
  const P = { ev: pair(EV, e => e.evc), iv: pair(EV, e => ivRule(e.ivg ?? 0)), hucre: best === BASE ? [] : pair(EV.filter(e => e.d >= SPLIT), () => best) };
  const D = konDecide(P);
  L.push("Ölçülen: AYNI sinyal olayında seçilen kontrat ↔ taban kontrat getiri FARKI (eş). Bu kontrat seçim katkısıdır; sinyalin kendi kârlılığını veya canlı dolumları kanıtlamaz. Sınırlar: evren bugünün likit hisseleri (hayatta kalan yanlılığı) · günlük kapanış son işlem (kotasyon değil) · gün içi stop/hedef sırası görülmez.");
  for (const [k, lab] of [["ev", "EV seçici (sinyal dağılımı × BS)"], ["iv", `IV/GARCH ≥ ${KON.IVG} → 2×·ITM`], ["hucre", `eğitimin en iyi hücresi (${best}) · yalnız ${SPLIT}+`]]) { const v = D.R[k];
    L.push(`${v.ok ? "✅" : "·"} ${lab}: ${v.n} eş · fark ${v.d != null ? pc(v.d) : "—"} [%95 ${v.lo != null ? pc(v.lo) + " … " + pc(v.hi) : "—"}] · p ${v.p ?? "?"} · 3 dönem ${v.t3.map(z => (z == null ? "?" : z ? "✓" : "✗")).join("")}`); }
  if (P.ev.length) { const cnt = {}; for (const e of EV) if (e.evc) cnt[e.evc] = (cnt[e.evc] || 0) + 1; L.push("EV seçicinin tercihleri: " + Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} ${n}`).join(" · ")); }
  L.push(`➜ KARAR: ${D.use ? `✅ ${D.use} → canlı ana kontrat bu yöntemle seçilir` : "⏸ hiçbir yöntem taban kontratı kanıtla geçmedi → canlı aynı kalır"}`);
  console.log(L.join("\n"));
  await logTrials("kontrat", 3 + CELLS.length);
  const ok = await saveFiles({ [KON.FILE]: { d: day(Date.now()), v: KON.V, use: D.use, cell: D.use === "hucre" ? best : null, R: D.R, dist: { reb: dist.reb, fb: dist.fb, all: dist.all }, n: EV.length } });
  console.log(ok ? "Gist'e yazıldı." : "❌ Gist'e yazılamadı."); if (!ok) process.exit(1);
}
