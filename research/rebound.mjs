#!/usr/bin/env node
// 🔄 DÖNÜŞ ÖLÇÜMÜ (#26, 2026-12-10) — hacimli ilk 100 hisse, 2015 →, günlük. Hesap: bot/rebstudy.mjs (test edilir, site aynı biçimleyici).
// CALL dipten = canlı kural · PUT zirveden = ayna. Temel ↔ rastgele gün (aynı çıkış) plasebo + 3 dönem · seçenek ailesi ≤ 2022 seçim + BH, 2023+ son test.
// Bilinen sınırlar (karne metninde): bugünkü en hacimli 100 (hayatta kalan yanlılığı → iyimser) · kalite (bilanço) süzgeci ve bilanço yakınlığı geçmişte ölçülemez ·
// günlük 8 aday sınırı yok · opsiyon getirisi model tahmini. Sonuç Gist'e (abd_reb.json) + Telegram (aynı metin) — canlı kural DEĞİŞMEZ.
import { fetchHistory } from "../data/yahoo.mjs";
import { loadUniverse } from "../spot/scan.mjs";
import { indicators, holdPick } from "../bot/hold.mjs";
import { series, sigAt, simTrade, optEst, rebStudy, fmtReb, REB_FILE, RB, rebDay } from "../bot/rebstudy.mjs";
import { saveFiles, gistEnabled } from "../bot/state.mjs";
import { btSave } from "../bot/btrapor.mjs";
import { TRAIN_FROM, SPLIT_FROM, warmFrom } from "./period.mjs";

const N = +(process.env.REB_N || 100), U = loadUniverse(), today = rebDay(Date.now());
const syms = Object.entries(U.meta || {}).filter(([, m]) => m?.dv > 0).sort((a, b) => b[1].dv - a[1].dv).slice(0, N).map(([s]) => s);
const spy = (await fetchHistory("SPY", "2014-01-01").catch(() => [])).filter(b => b.close > 0), vix = (await fetchHistory("^VIX", "2014-01-01").catch(() => [])).filter(b => b.close > 0);
if (spy.length < 500) { console.error(`❌ SPY verisi yok (${spy.length}) — ölçüm yazılmadı`); process.exit(gistEnabled() ? 1 : 0); }
const SS = series(spy), spyI = new Map(spy.map((b, k) => [rebDay(b.ts), k])), vixAt = new Map(vix.map(b => [rebDay(b.ts), b.close]));
const trades = [], rnd = [], cov = { ok: 0, short: 0 };
for (let q = 0; q < syms.length; q += 8) await Promise.all(syms.slice(q, q + 8).map(async s => {
  const rows = (await fetchHistory(s, "2014-01-01").catch(() => [])).filter(b => b.close > 0 && b.high > 0 && b.low > 0);
  if (rows.length < 400) { cov.short++; return; } cov.ok++;
  const S = series(rows), ind = indicators(rows), busy = { C: -1, P: -1 };
  for (let i = 210; i < rows.length - 1; i++) {
    const d = rebDay(rows[i].ts), k = spyI.get(d);
    if (d < TRAIN_FROM) continue;
    if (i % 7 === 0) for (const dir of ["C", "P"]) { const t = simTrade(rows, S, i, dir); if (t) rnd.push({ d, dir, r: t.r }); }
    for (const dir of ["C", "P"]) {
      if (i <= busy[dir] || !sigAt(S, i, dir)) continue;                       // aynı yönde açık işlem varken yeni giriş yok
      const t = simTrade(rows, S, i, dir); if (!t) continue;
      busy[dir] = t.j;
      const A = S.atr(i), s20 = S.sma(i, 20), alt = {};
      for (const [key, o] of [["st3", { stop: 3 }], ["st4", { stop: 4 }], ["s5", { exit: "s5" }], ["t3", { exit: "t3" }]]) { const a = simTrade(rows, S, i, dir, o); if (a) alt[key] = a.r; }
      trades.push({ d, dir, sym: s, r: t.r, days: t.days, why: t.why, opt: optEst(S, i, t, dir), rsi: +S.rsi2(i).toFixed(1), deep: +((dir === "C" ? s20 - S.c[i] : S.c[i] - s20) / A).toFixed(2),
        vix: vixAt.get(d) ?? null, spy200: k != null && SS.sma(k, 200) != null ? spy[k].close > SS.sma(k, 200) : null, h200: S.c[i] > S.sma(i, 200),
        mom: k >= 120 ? !!holdPick("MOM", rows, ind, i, spy[k].close / spy[k - 120].close - 1) : null, alt });
    }
  }
}));
const out = { ...rebStudy(trades, rnd, today), n100: syms.length, cov };
const L = fmtReb(out);
console.log(`SONUÇ — DÖNÜŞ ÖLÇÜMÜ (${cov.ok}/${syms.length} hisse veri · ${trades.length} işlem · rastgele ${rnd.length})\n${L.join("\n")}`);
console.log(`Sınırlar: bugünkü en hacimli ${N} (hayatta kalan yanlılığı) · kalite/bilanço süzgeci geçmişte yok · günlük ${8} aday sınırı yok · eğitim ≤ ${RB.TRAIN_END}`);
if (gistEnabled()) {
  if (!out.C && !out.P) { console.error("❌ işlem yok — yazılmadı"); process.exit(1); }
  const ok = await saveFiles({ [REB_FILE]: out }); console.log(ok ? "Gist'e yazıldı." : "❌ Gist'e yazılamadı."); if (!ok) process.exit(1);
  { const r = await btSave("Dönüş testi", L.join("\n")); if (!r.ok) { console.error(`::error::Dönüş testi raporu yazılamadı: ${r.why}`); process.exitCode = 1; } }   // #91: Telegram yerine site Backtest
}
