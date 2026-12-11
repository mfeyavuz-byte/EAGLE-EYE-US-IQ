#!/usr/bin/env node
// TEMA ROTASYONU ÖLÇÜMÜ — her 21 işlem gününde: 3 aylık (63g) getirisi en yüksek 3 tema ETF'i, eşit ağırlık, 21 gün tut.
// Kıyas: o gün verisi olan TÜM temaların eşit ağırlıklı ortalaması → "fazla getiri". İki yarı (2015–2020 / 2021+) ayrı.
// Canlıya ("⭐ Rotasyon" satırı): iki yarıda da fazla > 0 ve tümünde t ≥ 1.5.
import { fetchHistory } from "../data/yahoo.mjs";
import { THEMES, THEME_FILE } from "../bot/pazar.mjs";
import { saveFiles, gistEnabled } from "../bot/state.mjs";
import { TRAIN_FROM, SPLIT_FROM, warmFrom } from "./period.mjs";

const day = ts => new Date(ts).toISOString().slice(0, 10);
const spy = await fetchHistory("SPY", "2014-01-01"), dates = spy.map(r => day(r.ts));
const C = {};
for (const [e] of THEMES) { const r = await fetchHistory(e, "2014-01-01").catch(() => []); const m = new Map(r.map(x => [day(x.ts), x.close])); C[e] = dates.map(d => m.get(d) ?? null); }
const rows = [];
for (let t = dates.indexOf(dates.find(d => d >= TRAIN_FROM)); t + 21 < dates.length; t += 21) {
  const av = THEMES.map(([e]) => e).filter(e => C[e][t - 63] > 0 && C[e][t] > 0 && C[e][t + 21] > 0);
  if (av.length < 8) continue;
  const f = e => C[e][t + 21] / C[e][t] - 1, base = av.reduce((a, e) => a + f(e), 0) / av.length;
  const top = [...av].sort((a, b) => C[b][t] / C[b][t - 63] - C[a][t] / C[a][t - 63]).slice(0, 3);
  rows.push({ d: dates[t], ex: top.reduce((a, e) => a + f(e), 0) / 3 - base, h: dates[t] < SPLIT_FROM ? 0 : 1 });
}
const st = a => { const n = a.length, m = n ? a.reduce((p, r) => p + r.ex, 0) / n : 0, sd = n > 1 ? Math.sqrt(a.reduce((p, r) => p + (r.ex - m) ** 2, 0) / (n - 1)) : 0;
  return { n, m, t: sd ? m / (sd / Math.sqrt(n)) : 0, w: n ? a.filter(r => r.ex > 0).length / n : 0 }; };
const A = st(rows), H0 = st(rows.filter(r => r.h === 0)), H1 = st(rows.filter(r => r.h === 1)), p = x => `${x >= 0 ? "+" : "−"}%${Math.abs(x * 100).toFixed(2)}`;
const use = H0.m > 0 && H1.m > 0 && A.t >= 1.5;
console.log(`SONUÇ — TEMA ROTASYONU (${rows[0]?.d} → ${rows.at(-1)?.d}; ${THEMES.length} tema ETF'i, 3 ay en güçlü 3 tema, 1 ay tut)`);
console.log(`Tümü ${A.n} ay: ayda ${p(A.m)} fazla (t ${A.t.toFixed(1)}, ayların %${Math.round(A.w * 100)}'i) · 2015–2020 ${p(H0.m)} · 2021+ ${p(H1.m)} → ${use ? "CANLIDA" : "yalnız bilgi"}`);
console.log(["ÖZET", `🧪 Tema rotasyonu testi (${A.n} ay)`, use ? `✅ En güçlü 3 tema ayda ortalamadan ${p(A.m)} fazla, iki dönemde de → sabah mesajında ⭐ rotasyon satırı` : `ℹ Rotasyon tutarlı fazla getiri vermedi (ayda ${p(A.m)}; 2015–2020 ${p(H0.m)} · 2021+ ${p(H1.m)}) → temalar yalnız bilgi`].join("\n"));
if (gistEnabled() && process.env.THEME_SAVE !== "0")
  console.log((await saveFiles({ [THEME_FILE]: { d: day(Date.now()), use, ex: +A.m.toFixed(4), t: +A.t.toFixed(2), n: A.n, h0: +H0.m.toFixed(4), h1: +H1.m.toFixed(4) } })) ? "Sonuç Gist'e yazıldı." : "⚠️ Sonuç yazılamadı.");
