// 🎯 KONTRAT SEÇİMİ (#87) — otopsi: opsiyon kayıplarının ~yarısı "zaman/oynaklık" (hisse doğru/yatay, opsiyon −%81) → sorun kontrat yapısı.
// Izgara: vade {½×, 1×, 2×} × para durumu {OTM ~0.3δ, ATM, ITM ~0.7δ} · K hedefi = S·exp(∓k·σ·√T) (k: OTM −0.5, ATM 0, ITM +0.5)
// EV seçici: sinyalin KENDİ geçmiş hareket dağılımı (2012–2023 dayanak, σ·√gün birimiyle standart, [z, gün] örnekleri) × her adayın
//   BS değeri (giriş IV'si sabit, kalan vade) − alış-satış maliyeti → en yüksek beklenen getiri. Black-Scholes'un "sıfır sürüklenme"
//   varsayımı değil, ölçülen dağılım. IV kuralı: IV / GARCH tahmini ≥ IVG → ITM + uzun vade (vega/theta payı küçük).
// Karar ÖNCEDEN yazılı (research/kontrat.mjs): her yöntem ↔ bugünkü ana kontrat (1×, ATM) aynı işlemlerde eşli fark, blok bootstrap,
//   BH (3 yöntem), ≥ 100 eş, ort fark > 0, üç dönemde > 0 → ok → canlı ana kontrat o yöntemle seçilir (ölçülen varyantlar gölgede sürer).
import { bs } from "../options/bs.mjs";
import { pairBoot, bhKeys } from "./gate.mjs";
export const KON = { FILE: "abd_kontrat.json", V: 1, TM: { yarim: 0.5, taban: 1, cift: 2 }, KM: { OTM: -0.5, ATM: 0, ITM: 0.5 }, DELTA: { OTM: 0.3, ATM: 0.5, ITM: 0.7 },
  IVG: 1.25, COST: 0.03, MIN_PAIRS: 100 };
export const CELLS = Object.keys(KON.TM).flatMap(t => Object.keys(KON.KM).map(m => `${t}·${m}`));
export const BASE = "taban·ATM";
export const kTarget = (S, dir, m, sigA, Ty) => S * Math.exp(-(dir === "C" ? 1 : -1) * KON.KM[m] * sigA * Math.sqrt(Math.max(Ty, 1 / 365)));
// aday: { cell, K, Ty (yıl, giriş anında), iv, prem } · dist: [[z, gün]] · sigD: günlük σ · r: faiz → beklenen getiri (maliyet sonrası)
export function evOf(c, dir, S, dist, sigD, r = 0.04) {
  if (!(c?.prem > 0) || !(c.iv > 0) || !dist?.length || !(sigD > 0)) return null; let s = 0;
  for (const [z, d] of dist) { const Sx = S * Math.exp(z * sigD * Math.sqrt(Math.max(1, d))), T = c.Ty - d * 1.4 / 365;   // d = işlem günü
    s += T > 0 ? bs(dir, Sx, c.K, T, r, 0, c.iv).price : Math.max(0, dir === "C" ? Sx - c.K : c.K - Sx); }
  return (s / dist.length) * (1 - KON.COST / 2) / (c.prem * (1 + KON.COST / 2)) - 1;
}
export const evPick = (cands, dir, S, dist, sigD, r) => cands.map(c => ({ ...c, ev: evOf(c, dir, S, dist, sigD, r) })).filter(c => c.ev != null).sort((a, b) => b.ev - a.ev)[0] || null;
export const ivRule = (ivg, cell = BASE) => (ivg >= KON.IVG ? "cift·ITM" : cell);
// örnekleri sıkıştır: z'ye göre sıralı Q nicelik (canlı dosya küçük kalsın)
export const distQ = (xs, Q = 41) => { const a = xs.filter(x => Number.isFinite(x[0]) && x[1] >= 1).sort((p, q) => p[0] - q[0]); if (a.length < Q) return a;
  return Array.from({ length: Q }, (_, i) => a[Math.min(a.length - 1, Math.floor((i + 0.5) * a.length / Q))]); };
// karar: P = { yöntem: [{ d, a: yöntem getirisi, b: taban getirisi }] }
export function konDecide(P) {
  const R = Object.fromEntries(Object.entries(P).map(([k, xs]) => { const pb = pairBoot(xs, 2000, 11, 7), ds = [...xs].sort((p, q) => p.d.localeCompare(q.d)), th = Math.ceil(ds.length / 3);
    const t3 = [0, 1, 2].map(i => { const s = ds.slice(i * th, (i + 1) * th); return s.length ? s.reduce((u, x) => u + x.a - x.b, 0) / s.length > 0 : null; });
    return [k, { n: xs.length, ...(pb || {}), t3 }]; }));
  const bh = new Set(bhKeys(Object.entries(R).map(([k, v]) => [k, v.p ?? 1])));
  for (const [k, v] of Object.entries(R)) v.ok = bh.has(k) && v.n >= KON.MIN_PAIRS && v.d > 0 && v.t3.every(Boolean);
  const best = Object.entries(R).filter(([, v]) => v.ok).sort((a, b) => b[1].d - a[1].d)[0];
  return { R, use: best?.[0] || null };
}
// canlı: yöntem → hangi hücre · cands: optTxt sonuçları { cell, K, exp, iv, prem } · today
export function konChoose(K, { dir, S, sigD, ivg, cands, src, today, r }) {
  if (!K?.use || K.v !== KON.V) return null;
  if (K.use === "iv") return ivRule(ivg);
  if (K.use.startsWith("hucre")) return K.cell || null;
  if (K.use === "ev") { const dist = K.dist?.[src] || K.dist?.all, d0 = Date.parse(today + "T16:00:00Z");
    const c = evPick(cands.filter(c => c.prem > 0 && c.iv > 0 && c.exp).map(c => ({ ...c, Ty: (Date.parse(c.exp + "T20:00:00Z") - d0) / 31536e6 })), dir, S, dist, sigD, r);
    return c?.cell || null; }
  return null;
}
