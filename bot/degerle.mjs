// 🔎 DEĞER LİSTESİ DEĞERLENDİRMESİ — dışarıdan gelen bir "ucuz hisse" listesini botun motorundan geçirir (/degerle SEMBOL… ya da
// requests/degerle.json tek seferlik istek). Ucuzluk tek başına sinyal değildir: motor trend (200g), 12 ay momentum,
// beklenen EPS büyümesi (gelecek yıl / bu yıl tahmini), ileri F/K ve kendi AL/SAT seçimine birlikte bakar.
export const DG = { CHEAP_FPE: 25, MAX_LINES: 60 };
const P = x => (x == null ? "—" : `${x >= 0 ? "+" : "−"}%${Math.abs(x * 100).toFixed(0)}`);

// a: analyze() sonucu (yoksa null) · v: valuationQuotes satırı · inAim: Model 10'da mı
export function grade(sym, a, v, inAim = false) {
  const gr = v?.epsF > 0 && v?.epsCY > 0 ? v.epsF / v.epsCY - 1 : null, fpe = v?.fpe > 0 ? v.fpe : null;
  if (!a) return { sym, cat: "yok", why: "veri alınamadı" };
  const up = a.a200 != null && a.a200 > 0, mom = a.mom12 != null && a.mom12 > 0;
  let cat, why;
  if (a.passed && a.signal === "AL") { cat = "al"; why = "motor AL seçimi"; }
  else if (a.passed && a.signal === "SAT") { cat = "sat"; why = "motor SAT seçimi (düşüş teyitli)"; }
  else if (up && mom && (gr == null || gr > 0) && (fpe == null || fpe <= DG.CHEAP_FPE)) { cat = "aday"; why = "ucuz + trend yukarı + momentum"; }
  else if (!up) { cat = "tuzak"; why = a.mom12 != null && a.mom12 < 0 ? "200g altında, 12 ay düşüşte" : "200g altında"; }
  else { cat = "notr"; why = gr != null && gr <= 0 ? "kâr beklentisi düşüyor" : fpe > DG.CHEAP_FPE ? "ileri F/K yüksek" : "momentum zayıf"; }
  if (a.rsi != null && a.rsi < 30) why += " · aşırı satılmış (RSI " + a.rsi + ")";
  return { sym, cat, why, px: a.price, fpe, gr, m12: a.mom12, a200: a.a200, rsi: a.rsi, inAim };
}
const ORDER = [["al", "🟢 MOTOR AL"], ["aday", "🟢 GÜÇLÜ ADAY (ucuz + trend yukarı)"], ["notr", "⚪ NÖTR"], ["tuzak", "🟡 UCUZ AMA TREND AŞAĞI (değer tuzağı riski)"], ["sat", "🔴 MOTOR SAT"], ["yok", "— VERİ YOK"]];
export function fmtDegerle(rows, title = "") {
  const L = [`🔎 DEĞER LİSTESİ · motorun görüşü (${rows.length} hisse${title ? ` · ${title}` : ""})`];
  const cnt = k => rows.filter(r => r.cat === k).length;
  L.push(ORDER.filter(([k]) => cnt(k)).map(([k, lab]) => `${lab.split(" ")[0]} ${cnt(k)}`).join(" · "));
  for (const [k, lab] of ORDER) {
    const xs = rows.filter(r => r.cat === k).sort((a, b) => (b.m12 ?? -9) - (a.m12 ?? -9));
    if (!xs.length) continue;
    L.push("", lab);
    for (const r of xs) L.push(k === "yok" ? r.sym : `${r.inAim ? "🧠 " : ""}${r.sym} $${(+r.px).toFixed(2)} · F/K ${r.fpe ? r.fpe.toFixed(1) : "—"} · büyüme ${P(r.gr)} · 12a ${P(r.m12)} · 200g ${r.a200 == null ? "—" : r.a200 >= 0 ? "↑" : "↓"} · RSI ${r.rsi ?? "—"}${k === "notr" || r.why.includes("aşırı") ? ` — ${r.why}` : ""}`);
  }
  L.push("", "Ucuzluk tek başına sinyal değil: motor trend, momentum ve kâr beklentisine birlikte bakar. 🧠 = Model 10'da. Opsiyon fikri gelirse ayrıca bildirilir.");
  return L.join("\n");
}
// syms → değerlendirme satırları. deps: { analyze(sym), valuation(syms), inAim(sym) }
export async function evalList(syms, deps) {
  const list = [...new Set(syms.map(s => String(s).toUpperCase().replace(/[^A-Z.\-]/g, "")).filter(Boolean))].slice(0, DG.MAX_LINES);
  const vq = await deps.valuation(list).catch(() => ({})), out = [];
  for (let i = 0; i < list.length; i += 10) {
    const part = await Promise.all(list.slice(i, i + 10).map(async s => grade(s, await deps.analyze(s).catch(() => null), vq[s], deps.inAim(s))));
    out.push(...part);
  }
  return out;
}
