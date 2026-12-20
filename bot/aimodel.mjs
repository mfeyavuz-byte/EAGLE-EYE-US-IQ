// 🧠 YAPAY ZEKÂ MODEL PORTFÖY (10 hisse) — ileri F/K, momentum ve büyüme beklentisi birlikte.
// 1) Nicel ön eleme (bot): likit S&P 500 / Nasdaq; kârlı (ileri F/K 0–80), büyüme beklentisi > 0 (gelecek yıl EPS tahmini / bu yıl EPS tahmini;
//    tek seferlik giderlerle bozulan değerler puanlamada %60'ta kesilir),
//    200 gün ortalamasının üstünde, 12 ay momentumu pozitif. Puan = momentum sırası + büyüme sırası + ucuzluk (PEG) sırası.
// 2) Yapay zekâ (ANTHROPIC_API_KEY varsa): en iyi 25 adaydan 10'unu seçer ve her biri için tek cümle gerekçe yazar.
//    Anahtar yoksa ya da cevap geçersizse nicel ilk 10 (sektör başına en çok 3). Haftalık (Pazartesi) yeniden kurulur; getiri SPY ile kıyaslanır.
export const AIM = { N: 10, POOL: 25, PER_SEC: 3, MAX_FPE: 80, GR_CAP: 0.6 };

const rank = (xs, key, asc = false) => { const s = [...xs].sort((a, b) => (asc ? a[key] - b[key] : b[key] - a[key])); s.forEach((x, i) => { x["r_" + key] = i / Math.max(1, s.length - 1); }); };
// rows: [{ sym, sec, price, mom12, a200, fpe, epsF, epsT }] → puanlı, sıralı adaylar
export function aimCandidates(rows) {
  const xs = (rows || []).filter(r => r.fpe > 0 && r.fpe <= AIM.MAX_FPE && r.epsF > 0 && r.epsCY > 0 && r.mom12 > 0 && r.a200 > 0)
    .map(r => ({ ...r, gr: r.epsF / r.epsCY - 1 })).filter(r => r.gr > 0);
  for (const x of xs) { x.grS = Math.min(x.gr, AIM.GR_CAP); x.peg = x.fpe / Math.max(1, x.grS * 100); }
  rank(xs, "mom12"); rank(xs, "grS"); rank(xs, "peg", true);
  for (const x of xs) x.score = +((1 - x.r_mom12) * 0.4 + (1 - x.r_grS) * 0.35 + (1 - x.r_peg) * 0.25).toFixed(4);
  return xs.sort((a, b) => b.score - a.score);
}
export function quantPick(cands, n = AIM.N, perSec = AIM.PER_SEC) {
  const out = [], c = {};
  for (const x of cands) { const k = x.sec || x.sym; if ((c[k] || 0) >= perSec) continue; c[k] = (c[k] || 0) + 1; out.push(x); if (out.length >= n) break; }
  return out;
}
// Yapay zekâ seçimini doğrula: tam 10, hepsi aday havuzunda, tekrar yok → değilse null
export function validatePick(picks, pool, n = AIM.N) {
  const set = new Set(pool.map(x => x.sym)), seen = new Set(), out = [];
  for (const p of picks || []) if (set.has(p.sym) && !seen.has(p.sym)) { seen.add(p.sym); out.push(p); }
  return out.length >= n ? out.slice(0, n) : null;
}
// Yapay zekâ seçimi eksikse (≥ min geçerli) nicel sıradan tamamla → { picks, n: yapay zekânın verdiği sayı } | null
export function mergePick(picks, pool, cands, n = AIM.N, min = 6) {
  const set = new Set(pool.map(x => x.sym)), seen = new Set(), out = [];
  for (const p of picks || []) if (set.has(p.sym) && !seen.has(p.sym) && out.length < n) { seen.add(p.sym); out.push(p); }
  const k = out.length;
  if (k < min) return null;
  for (const x of quantPick(cands, 3 * n)) { if (out.length >= n) break; if (!seen.has(x.sym)) { seen.add(x.sym); out.push({ sym: x.sym, why: null }); } }
  return out.length >= n ? { picks: out, n: k } : null;
}
const P = x => `${x >= 0 ? "+" : "−"}%${Math.abs(x * 100).toFixed(1)}`;
export function aimPerf(m, priceOf, spyNow) {
  if (!m?.picks?.length) return null;
  const rs = m.picks.map(p => { const px = priceOf(p.sym); return px > 0 && p.px0 > 0 ? px / p.px0 - 1 : null; }).filter(x => x != null);
  return rs.length ? { ret: rs.reduce((a, b) => a + b, 0) / rs.length, spy: spyNow > 0 && m.spy0 > 0 ? spyNow / m.spy0 - 1 : null } : null;
}
export function fmtAim(m, perf = null, prev = null) {
  if (!m?.picks?.length) return null;
  return [`🧠 MODEL PORTFÖY · 10 hisse (${m.by === "ai" ? "yapay zekâ seçimi · " : ""}ileri F/K + momentum + büyüme)`,
    ...(m.by !== "ai" && m.aiErr ? [`(yapay zekâ kullanılamadı: ${m.aiErr} — nicel sıralama kullanıldı)`] : []),
    ...m.picks.map(p => `${p.sym} ~$${p.px0.toFixed(2)} · ileri F/K ${p.fpe?.toFixed(1) ?? "—"} · büyüme ${p.gr > AIM.GR_CAP ? "+%60+" : P(p.gr ?? 0)}`),   // 🛡 #96: AI gerekçesi (p.why) gösterilmez — aday verisi zaman damgasız, doğrulanamaz
    ...(prev ? [`Geçen hafta: portföy ${P(prev.ret)} · SPY ${prev.spy != null ? P(prev.spy) : "—"}`] : []),
    ...(perf ? [`Bu dönem: portföy ${P(perf.ret)} · SPY ${perf.spy != null ? P(perf.spy) : "—"}`] : [])].join("\n");
}
