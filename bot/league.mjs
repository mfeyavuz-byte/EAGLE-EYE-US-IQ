// 🏆 STRATEJİ LİGİ — botun bütün motorları son 90 günün GERÇEK sonucuyla yan yana (site Backtest + /lig).
// Hisse kaynakları (trade portföyü, % getiri, eşit tutar) · opsiyon kaynakları (opsiyon karnesi, %) · gün içi fikirler (R).
const D90 = 90 * 864e5;
const agg = xs => (xs.length ? { n: xs.length, win: +(xs.filter(v => v > 0).length / xs.length).toFixed(3), avg: +(xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(4) } : null);
export function league({ tradeBook = [], optKarne = [], fast = [], morning = [] }, now = Date.now()) {
  const recent = d => d && Date.parse(d) >= now - D90;
  const by = (xs, key, val) => { const g = {}; for (const x of xs) { const k = key(x), v = val(x); if (k && v != null) (g[k] ||= []).push(x); } return g; };
  // hisse: kaynak başına + kümülatif eğri (kapanış gününe göre)
  const tb = tradeBook.filter(t => t.res && t.res !== "YOK" && t.ret != null && recent(t.d));
  const stock = Object.entries(by(tb, t => t.src, t => t.ret)).map(([src, xs]) => {
    let c = 0; const curve = [...xs].sort((a, b) => (a.end < b.end ? -1 : 1)).map(t => [t.end, +(c += t.ret).toFixed(4)]);
    return { src, ...agg(xs.map(t => t.ret)), curve: curve.slice(-60) };
  });
  const ok = optKarne.filter(o => o.res && !o.shadow && (o.rret ?? o.ret) != null && recent(o.d));
  const opt = Object.entries(by(ok, o => o.src, o => o.rret ?? o.ret)).map(([src, xs]) => ({ src, ...agg(xs.map(o => o.rret ?? o.ret)), real: xs.filter(o => o.rret != null).length }));
  const fr = fast.filter(i => i.res && i.res !== "geçersiz" && i.r != null && now - i.ts <= D90);
  const r = Object.entries(by(fr, i => (i.src === "setup" ? "Kurulum " + (i.setup || "") : i.kind === "burst" ? "Ani hareket" : "Dönüş (gün içi)").trim(), i => i.r)).map(([src, xs]) => ({ src, ...agg(xs.map(i => i.r)) }));
  const mo = morning.filter(m => m.res?.oc != null && recent(m.d));          // sabah çağrısı: dayanakta açılış → kapanış
  if (mo.length) stock.push({ src: "Sabah çağrısı (açılış→kapanış)", ...agg(mo.map(m => m.res.oc)), curve: [] });
  const sort = a => a.filter(Boolean).sort((x, y) => (y.n >= 3) - (x.n >= 3) || y.avg - x.avg);
  return { ts: now, stock: sort(stock), opt: sort(opt), r: sort(r) };
}
export function fmtLeague(L) {
  const P = x => `${x >= 0 ? "+" : "−"}%${Math.abs(x * 100).toFixed(1)}`, R = x => `${x >= 0 ? "+" : ""}${x.toFixed(2)}R`;
  const rows = (a, f) => a.slice(0, 8).map((x, i) => `${i + 1}. ${x.src} · ${x.n} işlem · kazanan %${Math.round(x.win * 100)} · ort ${f(x.avg)}`);
  const L1 = ["🏆 STRATEJİ LİGİ (son 90 gün, gerçek sonuç)"];
  if (L.stock.length) L1.push("📊 Hisse (eşit tutar):", ...rows(L.stock, P));
  if (L.opt.length) L1.push("🎯 Opsiyon:", ...rows(L.opt, P));
  if (L.r.length) L1.push("⚡ Gün içi (R = girişten stopa mesafe):", ...rows(L.r, R));
  return L1.length > 1 ? L1.join("\n") : "🏆 Strateji ligi: henüz kapanan işlem yok — sonuçlar biriktikçe dolar.";
}
