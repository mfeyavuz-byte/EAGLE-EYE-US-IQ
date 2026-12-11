#!/usr/bin/env node
// EMTİA → HİSSE KURALI ÖLÇÜMÜ (bot/terminal.mjs commodTrend ile AYNI kural): emtia vekili "yükseliş" (kapanış > 20g ort. ve 5g > 0)
// iken bağlı hisseler sonraki 10 işlem gününde SPY'ı geçiyor mu, "düşüş"te geride mi kalıyor? 2015 sonrası günlük (Yahoo).
// Örneklem dışı: ilk %60 öğrenme, son %40 test. Her işlem %0,10 maliyet. Geçme şartı: TEST döneminde yükseliş fazlası > maliyet
// ve yükseliş − düşüş farkı > 0, en az 40 gözlem + (2026-12-08) TEST döneminde tarih bloğu plasebosu %95 ve 3 dönemde aynı yön (bot/gate.mjs). Geçmezse emtia sekmesi "ℹ bilgi" kalır (canlı karar yok).
import { fetchHistory } from "../data/yahoo.mjs";
import { COMMOD, commodTrend, EMTIA_FILE } from "../bot/terminal.mjs";
import { saveFiles, gistEnabled } from "../bot/state.mjs";
import { gate, gateOk, circOf, bhKeys } from "../bot/gate.mjs";
import { TRAIN_FROM, SPLIT_FROM, warmFrom } from "./period.mjs";

const H = 10, COST = 0.001, FROM = warmFrom(60);
const hist = async s => { const r = (await fetchHistory(s, FROM).catch(() => [])).filter(x => x.close > 0); return new Map(r.map(x => [new Date(x.ts).toISOString().slice(0, 10), x.close])); };
const spy = await hist("SPY"), days = [...spy.keys()].sort(), IX = new Map(days.map((d, i) => [d, i]));
const mean = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null), pc = v => (v == null ? "—" : `${v >= 0 ? "+" : ""}${(v * 100).toFixed(2)}%`);
const out = [];
for (const c of COMMOD) {
  if (c.px.includes("-")) continue;                                         // kripto vekili: geçmiş kısa / 7/24
  const px = await hist(c.px), links = [...new Set(c.u || [])];
  if (px.size < 300 || !links.length) continue;
  const L = await Promise.all(links.map(hist)), pxD = days.filter(d => px.has(d)), cl = pxD.map(d => px.get(d));
  const obs = { up: { tr: [], te: [] }, dn: { tr: [], te: [] } }, cut = days[Math.floor(days.length * 0.6)];
  for (let i = 25; i < pxD.length; i++) {
    const t = commodTrend(cl.slice(i - 25, i + 1).map(close => ({ close })));
    if (!t || t.dir === "flat") continue;
    const d0 = pxD[i], j = IX.get(d0) ?? -1, d1 = days[j + H]; if (j < 0 || !d1) continue;
    const sr = spy.get(d1) / spy.get(d0) - 1;
    for (const m of L) { const a = m.get(d0), b = m.get(d1); if (a > 0 && b > 0) obs[t.dir][d0 < cut ? "tr" : "te"].push({ d: d0, v: b / a - 1 - sr }); }
  }
  const r = k => ({ up: mean(obs.up[k].map(x => x.v)), dn: mean(obs.dn[k].map(x => x.v)), n: obs.up[k].length + obs.dn[k].length });
  const tr = r("tr"), te = r("te"), rows = [...obs.up.te.map(x => ({ ...x, tag: true })), ...obs.dn.te.map(x => ({ ...x, tag: false }))].sort((a, b) => (a.d < b.d ? -1 : 1)),
    g = gate(rows, 1, 400, 7, circOf(rows.map(x => x.d), H * 1.5)),
    pass = te.n >= 40 && te.up != null && te.dn != null && te.up > COST && te.up - te.dn > 0 && tr.up - tr.dn > 0 && gateOk(g, te.up - te.dn);
  out.push({ k: c.k, lab: c.lab, px: c.px, links, tr, te, pl: g.pl, t3: g.t3, d3: g.d, p: g.p, pass });
  console.log(`${c.lab.padEnd(12)} ${c.px.padEnd(5)} → ${links.join(",")} | öğrenme yük ${pc(tr.up)} düş ${pc(tr.dn)} (n ${tr.n}) | TEST yük ${pc(te.up)} düş ${pc(te.dn)} (n ${te.n}) · plasebo ${pc(g.pl)} · 3 dönem ${g.t3 ?? "—"} ${pass ? "✅" : "✗"}`);
}
console.log("\nSONUÇ — Emtia → hisse kuralı (10 gün, SPY'a göre fazla getiri, %0,10 maliyet, son %40 örneklem dışı)");
{ const B = bhKeys(out.map(x => [x.k, x.p])); for (const x of out) { x.bh = B.has(x.k); x.pass = x.pass && x.bh; } }   // çoklu deneme: emtia ailesi (Benjamini-Hochberg %10)
for (const x of out) console.log(`${x.pass ? "✅" : "✗"} ${x.lab} (${x.px} → ${x.links.join(", ")}): test yükselişte ${pc(x.te.up)}, düşüşte ${pc(x.te.dn)} · n ${x.te.n}`);
const ok = out.filter(x => x.pass);
console.log(ok.length ? `\nGeçen: ${ok.map(x => x.lab).join(", ")} — canlıya almak kullanıcı kararı (olc-sonra-ac).` : "\nHiçbiri geçmedi → emtia sekmesi ℹ bilgi olarak kalır.");
const r4 = v => (v == null ? null : +v.toFixed(4));
if (gistEnabled()) console.log((await saveFiles({ [EMTIA_FILE]: { d: new Date().toISOString().slice(0, 10), h: H, v: 2, res: Object.fromEntries(out.map(x => [x.k, { pass: x.pass, up: r4(x.te.up), dn: r4(x.te.dn), n: x.te.n }])) } })) ? "Gist'e yazıldı" : "Gist'e yazılamadı");
