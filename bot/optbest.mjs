// 🎯 OPSİYON MOTORU — vadeye göre EN İYİ opsiyon fikirleri (yalnız ALIM; site "Opsiyon" sekmesi + /opsiyonlar).
// Kaynaklar (hepsi ölçülmüş ya da canlı karnede izlenen fikirler):
//   gün içi (0–7 gün vade): açık ani hareket + ölçülmüş kurulum fikirleri (son 6 saat, çıkışı gelmemiş)
//   SPY/QQQ: bugünün sabah çağrıları + SPY/QQQ gün içi fikirleri
//   swing (2–6 hafta vade): teknik formasyonlar (testi geçenler), aşırı satım dönüşü (son 5 gün)
//   uzun (1–3 ay vade): 1–2 ay tutuş listesi, 200 haftalık ortalama (son 7 gün)
// Sıralama: ölçülmüş beklenti (test ort. R / getiri) önce, sonra tazelik.
export const OPT_HZ = { intra: "Gün içi (0–7 gün vade)", idx: "SPY / QQQ", swing: "Swing (2–6 hafta vade)", long: "Uzun vade (1–3 ay)" };
const fmtExp = d => (d ? `${d.slice(8, 10)}.${d.slice(5, 7)}` : "");

export function optBest({ fast = [], exits = {}, morning = [], ideas = [] }, now = Date.now(), today = new Date(now).toISOString().slice(0, 10)) {
  const out = { intra: [], idx: [], swing: [], long: [] };
  for (const it of fast) {
    if (now - it.ts > 6 * 3600e3 || exits[it.id] || it.res) continue;
    const x = { sym: it.sym, dir: it.dir, contract: it.K ? `${fmtExp(it.exp)} ${it.K}${it.dir}${it.prem ? ` ~$${it.prem}` : ""}` : null, S: it.S, target: it.target, stop: it.stop,
      why: it.src === "setup" ? `ölçülmüş kurulum: ${it.setup}` : it.kind === "burst" ? "ani hareket" : "dönüş", score: it.src === "setup" ? 2 : 1, ts: it.ts };
    out[["SPY", "QQQ"].includes(it.sym) ? "idx" : "intra"].push(x);
  }
  for (const m of morning) if (m.d === today) out.idx.push({ sym: m.sym, dir: "C", contract: m.K ? `${fmtExp(m.exp)} ${m.K}C` : m.estOpen ? `ATM ${Math.round(m.estOpen)}C` : null, S: m.estOpen ?? null, target: m.target, stop: m.stop, why: "sabah çağrısı", score: 1.5, ts: Date.parse(today + "T13:00:00Z") });
  for (const o of ideas) {
    const age = (Date.parse(today) - Date.parse(o.d)) / 864e5;
    if (!OPT_HZ[o.hz] || age > (o.hz === "long" ? 7 : 5)) continue;
    out[o.hz].push(o);
  }
  for (const k of Object.keys(out)) out[k] = out[k].sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || (b.ts ?? 0) - (a.ts ?? 0)).slice(0, 6);
  return out;
}
export function fmtOptBest(b) {
  const L = ["🎯 EN İYİ OPSİYON FİKİRLERİ (vadeye göre)"];
  for (const [k, lab] of Object.entries(OPT_HZ)) {
    const a = b[k] || []; if (!a.length) continue;
    L.push(`— ${lab}`, ...a.slice(0, 3).map(x => `${x.dir === "P" ? "🔴" : "🟢"} ${x.sym} ${x.dir === "P" ? "PUT" : "CALL"}${x.contract ? " · " + x.contract : ""}${x.target ? ` · hedef ${x.target}` : ""}${x.stop ? ` · stop ${x.stop}` : ""} (${x.why})`));
  }
  return L.length > 1 ? L.join("\n") : "🎯 Şu an açık opsiyon fikri yok — fikirler seans içinde ve kapanışa yakın gelir.";
}
