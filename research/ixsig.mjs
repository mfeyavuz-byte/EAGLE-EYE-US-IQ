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
import { TRAIN_FROM, SPLIT_FROM, warmFrom } from "./period.mjs";

const today = new Date().toISOString().slice(0, 10), iso = ts => new Date(ts).toISOString().slice(0, 10), out = { d: today, v: 2, s: {} };   // v2: plasebo zorunlu (ixAgg)
console.log("SONUÇ\n🦾 Endeks / metal bot sinyali — geriye dönük (2017 →, eğitim < 2020 · test ≥ 2020)");
for (const [k, y, lab] of IXSIG.SYMS) {
  const r = (await fetchHistory(y, "2007-01-01").catch(() => [])).filter(b => b.close > 0 && b.high > 0 && b.low > 0);
  if (r.length < 600) { console.log(`${lab}: veri yok`); continue; }
  const HS = [["d3", 5], ["w", 10], ["m", 25]], T = { d3: [], w: [], m: [] }, B = { d3: [], w: [], m: [] }, lastEnd = { d3: "", w: "", m: "" }; let prev = null;   // ufuk: 5 · 10 · 25 iş günü (canlı = 25)
  for (let i = 300; i < r.length; i++) {
    const d = iso(r[i].ts); if (d >= today) break;
    if (d < TRAIN_FROM) continue;
    for (const [h, n] of HS) if (i + n < r.length) B[h].push({ d, f: r[i + n].close / r[i].close - 1 });   // pasif tutuş (aynı ufuk) — karşılaştırma tabanı
    const a = await analyze(y, { daily: r.slice(i - 299, i + 1) }).catch(() => null), s = a?.engSignal || null;
    if ((s === "AL" || s === "SAT") && s !== prev && a.price > 0) {
      const dir = s === "AL" ? "C" : "P", ok = dir === "C" ? a.stopLoss < a.price : a.stopLoss > a.price;
      for (const [h] of HS) if (d > lastEnd[h]) {                                                   // canlıdaki gibi: açık işlem varken yenisi yok
        const t = { htf: a.htf, hz: h, sym: y, d, dir, entry: a.price, stop: ok ? a.stopLoss : null, target: a.target1 ?? null, res: null };
        if (settleTrade(t, r, today) && t.res) { T[h].push(t); lastEnd[h] = t.end; } }
    }
    prev = s;
  }
  const kisa = Object.fromEntries(HS.slice(0, 2).map(([h]) => { const D = T[h].filter(t => t.res && t.ret != null);
    return [h, { AL: ixAgg(D.filter(t => t.dir === "C"), B[h]), SAT: ixAgg(D.filter(t => t.dir === "P"), B[h].map(x => ({ d: x.d, f: -x.f }))) }]; }));
  const done = T.m.filter(t => t.res && t.ret != null);
  out.s[k] = { AL: ixAgg(done.filter(t => t.dir === "C"), B.m), ALt: ixAgg(done.filter(t => t.dir === "C" && t.htf === "YUKARI"), B.m),   // varyant: yalnız haftalık trend yukarıyken AL
    SAT: ixAgg(done.filter(t => t.dir === "P"), B.m.map(x => ({ d: x.d, f: -x.f }))), from: done[0]?.d || null, kisa };   // kisa: 5 / 10 iş günü (ℹ bilgi — canlı 25)
  const p = v => (v == null ? "—" : `${v >= 0 ? "+" : "−"}%${Math.abs(v * 100).toFixed(1)}`), f = x => `${x.n} · isabet %${Math.round((x.win ?? 0) * 100)} · ort ${p(x.avg)} (eğitim ${p(x.tr.avg)} ↔ pasif ${p(x.tr.base)} · test ${p(x.te.avg)} ↔ pasif ${p(x.te.base)})${x.pass ? " ✅" : ""}`;
  console.log(`${lab}: AL ${f(out.s[k].AL)} | AL (trend yukarı) ${f(out.s[k].ALt)} | SAT ${f(out.s[k].SAT)}`);
  for (const [h, lb] of [["d3", "5 gün"], ["w", "10 gün"]]) console.log(`   ${lb}: AL ${f(kisa[h].AL)}${kisa[h].AL.pass ? " ✅" : " ℹ"} | SAT ${f(kisa[h].SAT)}${kisa[h].SAT.pass ? " ✅" : " ℹ"}`);
}
if (gistEnabled()) { if (!Object.keys(out.s).length) { console.error("❌ Endeks sinyali sonucu yok — yazılmadı"); process.exit(1); }
  const ok = await saveFiles({ [IXSIG_FILE]: out }); console.log(ok ? "Gist'e yazıldı." : "❌ Gist'e yazılamadı."); if (!ok) process.exit(1); }
