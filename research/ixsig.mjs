#!/usr/bin/env node
// 🦾 ENDEKS / METAL BOT SİNYALİ — GERİYE DÖNÜK EĞİTİM (haftalık, tutuş testi iş akışında)
// S&P 500 · NASDAQ 100 · Russell 2000 · XAUUSD · XAGUSD: motorun günlük sinyali (aynı analyze) 2008'den bugüne her gün yeniden üretilir;
// YENİ AL / SAT sinyali canlıdaki gibi aylık vadeyle (motor stop/hedefi · 25 iş günü) sonuçlandırılır (AL → CALL alımı, SAT → PUT alımı yönü).
// İleriye bakmaz (her gün yalnız o güne kadarki mumlar). Eğitim (< 2020) ve test (≥ 2020) ayrı: İKİSİNDE de kârlı olan yön "ölçülmüş" sayılır.
import { fetchHistory } from "../data/yahoo.mjs";
import { analyze } from "../spot/scan.mjs";
import { settleTrade } from "../bot/tradebook.mjs";
import { IXSIG, IXSIG_FILE, ixAgg } from "../bot/ixsig.mjs";
import { saveFiles, gistEnabled } from "../bot/state.mjs";

const today = new Date().toISOString().slice(0, 10), iso = ts => new Date(ts).toISOString().slice(0, 10), out = { d: today, v: 1, s: {} };
console.log("SONUÇ\n🦾 Endeks / metal bot sinyali — geriye dönük (2008 →, eğitim < 2020 · test ≥ 2020)");
for (const [k, y, lab] of IXSIG.SYMS) {
  const r = (await fetchHistory(y, "2007-01-01").catch(() => [])).filter(b => b.close > 0 && b.high > 0 && b.low > 0);
  if (r.length < 600) { console.log(`${lab}: veri yok`); continue; }
  const T = [], B = []; let prev = null, lastEnd = "";
  for (let i = 300; i < r.length; i++) {
    const d = iso(r[i].ts); if (d >= today) break;
    if (i + 25 < r.length) B.push({ d, f: r[i + 25].close / r[i].close - 1 });              // pasif tutuş (25 iş günü) — karşılaştırma tabanı
    const a = await analyze(y, { daily: r.slice(i - 299, i + 1) }).catch(() => null), s = a?.engSignal || null;
    if ((s === "AL" || s === "SAT") && s !== prev && a.price > 0 && d > lastEnd) {        // canlıdaki gibi: açık işlem varken yenisi yok
      const dir = s === "AL" ? "C" : "P", ok = dir === "C" ? a.stopLoss < a.price : a.stopLoss > a.price;
      const t = { htf: a.htf, hz: "m", sym: y, d, dir, entry: a.price, stop: ok ? a.stopLoss : null, target: a.target1 ?? null, res: null };
      if (settleTrade(t, r, today) && t.res) { T.push(t); lastEnd = t.end; }
    }
    prev = s;
  }
  const done = T.filter(t => t.res && t.ret != null);
  out.s[k] = { AL: ixAgg(done.filter(t => t.dir === "C"), B), ALt: ixAgg(done.filter(t => t.dir === "C" && t.htf === "YUKARI"), B),   // varyant: yalnız haftalık trend yukarıyken AL
    SAT: ixAgg(done.filter(t => t.dir === "P"), B.map(x => ({ d: x.d, f: -x.f }))), from: done[0]?.d || null };
  const p = v => (v == null ? "—" : `${v >= 0 ? "+" : "−"}%${Math.abs(v * 100).toFixed(1)}`), f = x => `${x.n} · isabet %${Math.round((x.win ?? 0) * 100)} · ort ${p(x.avg)} (eğitim ${p(x.tr.avg)} ↔ pasif ${p(x.tr.base)} · test ${p(x.te.avg)} ↔ pasif ${p(x.te.base)})${x.pass ? " ✅" : ""}`;
  console.log(`${lab}: AL ${f(out.s[k].AL)} | AL (trend yukarı) ${f(out.s[k].ALt)} | SAT ${f(out.s[k].SAT)}`);
}
if (gistEnabled() && Object.keys(out.s).length) console.log((await saveFiles({ [IXSIG_FILE]: out })) ? "Gist'e yazıldı." : "⚠ Gist'e yazılamadı.");
