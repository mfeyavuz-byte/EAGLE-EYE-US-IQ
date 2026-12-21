// 🎯 OPSİYON MOTORU — vadeye göre EN İYİ opsiyon fikirleri (yalnız ALIM; site "Opsiyon" sekmesi + /opsiyonlar).
// Kaynaklar (hepsi ölçülmüş ya da canlı karnede izlenen fikirler):
//   gün içi (0–7 gün vade): açık ani hareket + ölçülmüş kurulum fikirleri (son 6 saat, çıkışı gelmemiş)
//   SPY/QQQ: bugünün sabah çağrıları + SPY/QQQ gün içi fikirleri
//   swing (2–6 hafta vade): teknik formasyonlar (testi geçenler), aşırı satım dönüşü (son 5 gün)
//   uzun (1–3 ay vade): 1–2 ay tutuş listesi, 200 haftalık ortalama (son 7 gün)
// Sıralama: ölçülmüş beklenti + KENDİ KARNESİ (kaynağın son 90 gün opsiyon sonucu; çok kötüyse kaynak durur) + tazelik.
// Aynı sektörden vade başına en çok 2 fikir. Risk kapalı rejimde (SPY 200g altı + VIX yüksek) yalnız TEMKİN notu düşülür — CALL fikirleri de gelir.
import { learnAdj, isLottery } from "./optbook.mjs";
import { bs, impliedVol } from "../options/bs.mjs";
import { zsTags, zsApply, fmtZs, kellyFrac, ZS_ALWAYS } from "../options/zerosum.mjs";
export const OPT_HZ = { intra: "Gün içi (0–7 gün vade)", idx: "SPY / QQQ", swing: "Swing (2–6 hafta vade)", long: "Uzun vade (1–3 ay)" };
export const OPT_MAX = 6, PER_SEC = 2;
const fmtExp = d => (d ? `${d.slice(8, 10)}.${d.slice(5, 7)}` : "");

// zs: sıfır toplam bağlamı { ctx, live:Set } — her fikre kural etiketi; canlı kural → ℹ️ bilgi + geri sıra (silinmez), geniş spread → elenir
export function optBest({ fast = [], exits = {}, morning = [], ideas = [], learn = {}, secOf = () => null, off = false, zs = null }, now = Date.now(), today = new Date(now).toISOString().slice(0, 10)) {
  const out = { intra: [], idx: [], swing: [], long: [] }, paused = new Set();
  for (const it of fast) {
    if (!(now - it.ts <= 6 * 3600e3) || !/^[CP]$/.test(it.dir || "") || (it.exp && it.exp < today) || exits[it.id] || it.res) continue;   // #107: zamanı/yönü boş ya da vadesi geçmiş kayıt gösterilmez ("97undefined")
    if (isLottery({ prem: it.prem, K: it.K, S: it.S, exp: it.exp, today })) continue;                  // piyango opsiyonu önerilmez
    const x = { sym: it.sym, dir: it.dir, contract: it.K ? `${fmtExp(it.exp)} ${it.K}${it.dir}${it.prem ? ` ~$${it.prem}` : ""}` : null, S: it.S, target: it.target, stop: it.stop,
      K: it.K ?? null, exp: it.exp ?? null, prem: it.prem ?? null, iv: it.iv ?? null, kind: it.kind, src: it.src === "setup" ? "Kurulum" : "Ani hareket", zs: it.zs, sp: it.sp ?? null,
      why: it.src === "setup" ? `ölçülmüş kurulum: ${it.setup}` : it.kind === "burst" ? "ani hareket" : "dönüş", score: it.src === "setup" ? 2 : 1, ts: it.ts };
    out[["SPY", "QQQ"].includes(it.sym) ? "idx" : "intra"].push(x);
  }
  for (const m of morning) if (m.d === today) out.idx.push({ sym: m.sym, dir: "C", contract: m.K ? `${fmtExp(m.exp)} ${m.K}C` : m.estOpen ? `ATM ${Math.round(m.estOpen)}C` : null, S: m.estOpen ?? null, target: m.target, stop: m.stop, K: m.K ?? null, exp: m.exp ?? null, why: "sabah çağrısı", score: 1.5, ts: Date.parse(today + "T13:00:00Z") });
  for (const o of ideas) {
    const age = (Date.parse(today) - Date.parse(o.d)) / 864e5;
    if (!OPT_HZ[o.hz] || age > (o.hz === "long" ? 7 : 5)) continue;
    const L = learnAdj(learn[o.src]);
    if (L.pause) { paused.add(o.src); continue; }                                          // kendi karnesi çok kötü → kaynak durdu
    out[o.hz].push({ ...o, score: (o.score ?? 1) + L.adj, learned: L.adj || null });
  }
  const live = zs?.live || ZS_ALWAYS;
  for (const k of Object.keys(out)) out[k] = out[k].map(x => { const t = x.zs?.length ? x.zs : zsTags({ ...x, d0: today, hz: k }, zs?.ctx || {});
    const y = zsApply(x, t, live); if (y && learn[x.src]) { const f = kellyFrac(learn[x.src]); if (f != null) y.kel = f; } return y; }).filter(Boolean);
  for (const k of Object.keys(out)) {
    const sorted = out[k].sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || (b.ts ?? 0) - (a.ts ?? 0)), c = {}, keep = [], seen = new Set();
    for (const x of sorted) {
      const key = x.sym + x.dir; if (seen.has(key)) continue;                               // aynı hisse aynı yön bir kez
      const s = k === "idx" ? null : secOf(x.sym);
      if (s && (c[s] || 0) >= PER_SEC) continue;                                            // sektör yığılması yok
      if (s) c[s] = (c[s] || 0) + 1; seen.add(key); keep.push(x);
      if (keep.length >= OPT_MAX) break;
    }
    out[k] = keep.map(x => ({ ...x, g: optGreeks(x, today) }));
  }
  out.off = !!off; out.paused = [...paused];
  return out;
}
// Başa baş ve hedefteki en az değer (vade sonu içsel değeriyle — zaman değeri eklenmez, alt sınır)
export function optMath(x) {
  if (!(x?.K > 0) || !(x.prem > 0)) return null;
  const be = x.dir === "P" ? x.K - x.prem : x.K + x.prem;
  const atT = x.target ? Math.max(0, x.dir === "P" ? x.K - x.target : x.target - x.K) / x.prem - 1 : null;
  return { be: +be.toFixed(2), atT: atT != null ? +atT.toFixed(3) : null };
}
// Greek'ler (Black-Scholes; IV yoksa primden örtük): Δ ve kontrat başına günlük zaman kaybı ($). Veri eksikse null.
export function optGreeks(x, today) {
  if (!(x?.K > 0 && x.S > 0 && x.exp && (x.dir === "C" || x.dir === "P"))) return null;
  const T = Math.max(0.5, (Date.parse(x.exp + "T21:00:00Z") - Date.parse(today + "T14:30:00Z")) / 864e5) / 365;
  const iv = x.iv > 0 ? (x.iv > 3 ? x.iv / 100 : x.iv) : x.prem > 0 ? impliedVol(x.dir, x.prem, x.S, x.K, T, 0.04, 0) : null;
  if (!(iv > 0) || !isFinite(T)) return null;
  const g = bs(x.dir, x.S, x.K, T, 0.04, 0, iv);
  return isFinite(g.delta) && isFinite(g.theta) ? { d: +g.delta.toFixed(2), th: Math.round(g.theta * 100) } : null;
}
export const fmtGreeks = g => (g ? ` · Δ ${g.d.toFixed(2)} · Θ ${g.th < 0 ? "−" : ""}$${Math.abs(g.th)}/gün` : "");
export function fmtOptBest(b) {
  const L = ["🎯 EN İYİ OPSİYON FİKİRLERİ (vadeye göre)"];
  if (b.off) L.push("⚠️ Temkin: piyasa risk kapalı (SPY 200g altında + VIX yüksek) — CALL ve PUT fikirleri birlikte; kısa vadede stoplara sadık kal");
  const head = L.length;
  for (const [k, lab] of Object.entries(OPT_HZ)) {
    const a = b[k] || []; if (!a.length) continue;
    L.push(`— ${lab}`, ...a.slice(0, 3).map(x => { const m = optMath(x);
      return `${x.dir === "P" ? "🔴" : "🟢"} ${x.sym} ${x.dir === "P" ? "PUT" : "CALL"}${x.contract ? " · " + x.contract : ""}${x.target ? ` · hedef ${x.target}` : ""}${x.stop ? ` · stop ${x.stop}` : ""}${m ? ` · başa baş ${m.be}` : ""}${fmtGreeks(x.g)} (${x.why})${x.kel != null ? ` · Kelly ¼ %${(x.kel * 100).toFixed(1)}` : ""}${fmtZs(x.zs, new Set([...(x.info || []), ...(x.good || [])]))}`; }));
  }
  if (L.length === head) return "🎯 Şu an açık opsiyon fikri yok — fikirler seans içinde ve kapanışa yakın gelir." + (b.paused?.length ? `\n⏸️ Karnesi kötü olduğu için durdurulan: ${b.paused.join(", ")}` : "");
  if (b.paused?.length) L.push(`⏸️ Karnesi kötü olduğu için durdurulan: ${b.paused.join(", ")}`);
  return L.join("\n");
}
