#!/usr/bin/env node
// RİSK RADARI ÖLÇÜMÜ — olay: SPY'ın sonraki 20 işlem gününde kapanıştan ≥ %7 düşmesi. Her gösterge ve alarm sayısı için
// P(olay | alarm) / taban oran (lift) + sonraki 20 günlük ortalama getiri. İki yarı ayrı (2017–2021 / 2022+, period.mjs) → tutarlılık.
// "İşe yarıyor": bir alarm sayısı eşiğinde İKİ yarıda da lift ≥ 1.5 ve en az 40 gün → canlıda uyarı; yoksa radar yalnız bilgi.
import { fetchHistory } from "../data/yahoo.mjs";
import { RADAR_FILE, RADAR_SYMS, radarAt } from "../bot/radar.mjs";
import { saveFiles, gistEnabled } from "../bot/state.mjs";
import { TRAIN_FROM, SPLIT_FROM, warmFrom } from "./period.mjs";

const day = ts => new Date(ts).toISOString().slice(0, 10), H = 20, DD = 0.07;
const raw = Object.fromEntries(await Promise.all(RADAR_SYMS.map(async s => [s, await fetchHistory(s, "2010-01-01").catch(() => [])])));
const dates = raw.SPY.map(r => day(r.ts));
if (dates.length < 1500) { console.log("SONUÇ\nHata: SPY verisi yok"); process.exit(1); }
const S = Object.fromEntries(RADAR_SYMS.map(s => { const m = new Map(raw[s].map(r => [day(r.ts), r.close])); return [s, dates.map(d => m.get(d) ?? null)]; }));
const rows = [];
for (let i = 40; i < dates.length - H; i++) {
  if (dates[i] < TRAIN_FROM) continue;
  const it = radarAt(S, i), c = S.SPY[i], fut = S.SPY.slice(i + 1, i + H + 1);
  rows.push({ i, half: dates[i] < SPLIT_FROM ? 0 : 1, a: it.filter(x => x.a).map(x => x.k), ev: Math.min(...fut) / c - 1 <= -DD, r20: S.SPY[i + H] / c - 1 });
}
const st = a => ({ n: a.length, p: a.length ? a.filter(r => r.ev).length / a.length : 0, r: a.length ? a.reduce((q, r) => q + r.r20, 0) / a.length : 0 });
const base = st(rows), pc = x => `${x >= 0 ? "+" : "−"}%${Math.abs(x * 100).toFixed(1)}`;
console.log(`SONUÇ — RİSK RADARI (${dates.find(d => d >= TRAIN_FROM)} → ${dates.at(-H - 1)}; olay: 20 günde SPY ≥ %${Math.round(DD * 100)} düşüş · taban %${(base.p * 100).toFixed(1)}, 20g ort ${pc(base.r)})`);
const keys = [...new Set(rows.flatMap(r => r.a))];
// Gösterge bazında: İKİ yarıda da lift ≥ 1.5 ve her yarıda ≥ 40 alarm günü → "güvenilir uyarı göstergesi"
const B0 = st(rows.filter(r => r.half === 0)).p, B1 = st(rows.filter(r => r.half === 1)).p, ind = {};
for (const k of keys) {
  const s = st(rows.filter(r => r.a.includes(k))), h0 = st(rows.filter(r => r.half === 0 && r.a.includes(k))), h1 = st(rows.filter(r => r.half === 1 && r.a.includes(k)));
  const ok = h0.n >= 40 && h1.n >= 40 && h0.p / B0 >= 1.5 && h1.p / B1 >= 1.5;
  ind[k] = { n: s.n, lift: +(s.p / base.p).toFixed(2), p: +s.p.toFixed(3), ok };
  console.log(`${k.padEnd(8)} alarm günü ${String(s.n).padStart(4)} · olay %${(s.p * 100).toFixed(1)} (×${(s.p / base.p).toFixed(2)}; 1. yarı ×${(h0.p / B0 || 0).toFixed(2)} · 2. yarı ×${(h1.p / B1 || 0).toFixed(2)}) · 20g ort ${pc(s.r)}${ok ? " ← güvenilir" : ""}`);
}
const useK = Object.entries(ind).filter(([, x]) => x.ok).map(([k]) => k);
const byCount = {};
let useful = null;
for (const k of ["0", "1", "2", "3"]) {
  const f = r => (k === "3" ? r.a.length >= 3 : r.a.length === +k), all = st(rows.filter(f)), h0 = st(rows.filter(r => f(r) && r.half === 0)), h1 = st(rows.filter(r => f(r) && r.half === 1));
  const b0 = st(rows.filter(r => r.half === 0)).p, b1 = st(rows.filter(r => r.half === 1)).p;
  byCount[k] = { n: all.n, p: +all.p.toFixed(3), r20: +all.r.toFixed(4) };
  const ok = +k >= 1 && h0.n >= 40 && h1.n >= 40 && h0.p / b0 >= 1.5 && h1.p / b1 >= 1.5;
  if (ok && useful == null) useful = +k;
  console.log(`${k === "3" ? "3+" : k} alarm: ${String(all.n).padStart(4)} gün · olay %${(all.p * 100).toFixed(1)} · 1. yarı ×${(h0.p / b0 || 0).toFixed(2)} · 2. yarı ×${(h1.p / b1 || 0).toFixed(2)} · 20g ort ${pc(all.r)}${ok ? " ← işe yarıyor" : ""}`);
}
console.log(["ÖZET", `🧪 Risk radarı testi (2017 sonrası; olay = 20 günde SPY ≥ %7 düşüş, normalde %${(base.p * 100).toFixed(0)})`,
  useK.length ? `✅ Güvenilir uyarı göstergeleri: ${useK.map(k => `${k} (düşüş riski ×${ind[k].lift})`).join(", ")} → alarm verince sabah mesajında ⚠️` : "ℹ Hiçbir gösterge iki dönemde de tutarlı değil → radar yalnız bilgi",
  `ℹ Alarmlı günlerden sonra 20 günlük ortalama getiri normalden ${byCount["3"].r20 > base.r ? "YÜKSEK" : "düşük"} (panikte satmak genelde kötü)`].join("\n"));
if (gistEnabled() && process.env.RADAR_SAVE !== "0")
  console.log((await saveFiles({ [RADAR_FILE]: { d: day(Date.now()), base: +base.p.toFixed(3), byCount, useful, ind, useK } })) ? "Sonuç Gist'e yazıldı." : "⚠️ Sonuç yazılamadı.");
