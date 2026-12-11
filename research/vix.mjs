#!/usr/bin/env node
// VIX YÖN ÖLÇÜMÜ (bot/vix.mjs ile aynı kod) — 2017 sonrası günlük (period.mjs). Her koşul için: 3 işlem günü sonra VIX önerilen yönde mi kapandı?
// Walk-forward: günlerin ilk %60'ı eğitim, son %40 test. Canlıya: eğitim VE testte isabet ≥ %55, testte ≥ 30 gün.
// Çakışan günlerin bağımsız olmadığını unutma (koşullar art arda günlerde sürer) → isabet biraz iyimser olabilir.
import { fetchHistory } from "../data/yahoo.mjs";
import { VIX, VIX_FILE, VIX_RULES, vixConds } from "../bot/vix.mjs";
import { saveFiles, gistEnabled } from "../bot/state.mjs";
import { TRAIN_FROM, SPLIT_FROM, warmFrom } from "./period.mjs";

const day = ts => new Date(ts).toISOString().slice(0, 10);
const vx = await fetchHistory("^VIX", "2010-01-01").catch(() => []), v3r = await fetchHistory("^VIX3M", "2010-01-01").catch(() => []);
if (vx.length < 1000) { console.log("SONUÇ\nHata: VIX verisi yok"); process.exit(1); }
const m3 = new Map(v3r.map(r => [day(r.ts), r.close])), c = vx.map(r => r.close), v3 = vx.map(r => m3.get(day(r.ts)) ?? null);
const i0 = Math.max(45, vx.findIndex(r => day(r.ts) >= TRAIN_FROM)), split = i0 + Math.floor((c.length - VIX.H - i0) * 0.6), rec = {};
for (let i = i0; i < c.length - VIX.H; i++) for (const k of vixConds(c, v3, i)) {
  const chg = c[i + VIX.H] / c[i] - 1, dir = VIX_RULES[k].dir;
  (rec[k] ||= { tr: [], te: [] })[i < split ? "tr" : "te"].push({ hit: Math.sign(chg) === dir, chg: dir * chg });
}
const st = a => ({ n: a.length, hit: a.length ? a.filter(x => x.hit).length / a.length : 0, chg: a.length ? a.reduce((p, x) => p + x.chg, 0) / a.length : 0 });
const stats = {}, pc = x => `${x >= 0 ? "+" : "−"}%${Math.abs(x * 100).toFixed(1)}`;
console.log(`SONUÇ — VIX YÖNÜ (${day(vx[i0].ts)} → ${day(vx.at(-1).ts)}; ${VIX.H} gün sonrası; eğitim %60 / test %40)`);
for (const [k, r] of Object.entries(VIX_RULES)) {
  const a = st(rec[k]?.tr || []), b = st(rec[k]?.te || []), use = a.hit >= VIX.MIN_HIT && b.hit >= VIX.MIN_HIT && b.n >= VIX.MIN_N;
  stats[k] = { use, hit: +b.hit.toFixed(3), n: b.n, chg: +b.chg.toFixed(4) };
  console.log(`${k.padEnd(9)} ${r.dir > 0 ? "↑" : "↓"} EĞİTİM n ${String(a.n).padStart(4)} isabet %${Math.round(a.hit * 100)} · TEST n ${String(b.n).padStart(4)} isabet %${Math.round(b.hit * 100)} · yönünde ort ${pc(b.chg)} → ${use ? "KULLANILIYOR" : "hayır"}`);
}
const used = Object.entries(stats).filter(([, s]) => s.use);
console.log(["ÖZET", `🧪 VIX yön testi (${day(vx[i0].ts).slice(0, 4)} sonrası, ${VIX.H} gün; son %40 hiç görülmeden sınandı)`,
  ...(used.length ? used.map(([k, s]) => `✅ ${VIX_RULES[k].dir > 0 ? "↑" : "↓"} ${VIX_RULES[k].lab}: testte %${Math.round(s.hit * 100)} tuttu → sabah mesajında`) : ["❌ Hiçbir koşul güvenilir çıkmadı → sabah mesajında 'belirgin yön yok' yazar."])].join("\n"));
if (gistEnabled() && process.env.VIX_SAVE !== "0")
  console.log((await saveFiles({ [VIX_FILE]: { d: day(Date.now()), stats } })) ? "Sonuç Gist'e yazıldı." : "⚠️ Sonuç yazılamadı.");
