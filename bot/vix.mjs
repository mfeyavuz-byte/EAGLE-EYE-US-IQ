// VIX TEKNİK ANALİZİ — her gün (sabah mesajı) VIX'in olası yönü. Günlük kapanışlar (tamamlanmış günler, ileriye bakma yok).
// Koşullar (her biri bir yön önerir; hangilerinin işe yaradığını research/vix.mjs 2010 sonrası walk-forward ölçer → abd_vix.json):
//   SPIKE    VIX 20 günlük ortalamasının ≥ 2 std üstünde → ↓ (sıçrama sonrası ortalamaya dönüş)
//   HIGHRSI  RSI(14) ≥ 70 → ↓              BACKWARD  VIX ≥ VIX3M (vade yapısı ters: panik zirvesi) → ↓
//   CALM     ortalamanın ≥ 1.2 std altında → ↑   LOWRSI  RSI(14) ≤ 30 → ↑   LOWLEVEL  VIX ≤ 13 → ↑ (aşırı rehavet)
//   TRENDUP  VIX > ort10 > ort20 ve 3 gün üst üste yükseliş → ↓   TRENDDN  VIX < ort10 < ort20 ve 3 gün düşüş → ↑
//   (ilk ölçümde trend yönü %31–46 tuttu = VIX trendi sürmüyor, geri dönüyor; yön EĞİTİM verisine göre çevrildi, test ayrıca doğrular)
// Canlıda yalnız testi geçen koşullar kullanılır; geçen koşullar çelişirse ya da hiçbiri yoksa "→ belirgin yön yok".
export const VIX_FILE = "abd_vix.json";
export const VIX = { H: 3, MIN_HIT: 0.55, MIN_N: 30 };
export const VIX_RULES = {
  SPIKE: { dir: -1, lab: "sıçrama sonrası (ortalamanın 2 std üstü)" },
  HIGHRSI: { dir: -1, lab: "RSI aşırı yüksek" },
  BACKWARD: { dir: -1, lab: "vade yapısı ters (VIX ≥ VIX3M)" },
  CALM: { dir: 1, lab: "ortalamanın çok altında" },
  LOWRSI: { dir: 1, lab: "RSI aşırı düşük" },
  LOWLEVEL: { dir: 1, lab: "çok düşük seviye (≤ 13)" },
  TRENDUP: { dir: -1, lab: "3 gün üst üste yükseldi (geri çekilme)" },        // ölçüm: trend sürmüyor, ortalamaya dönüyor
  TRENDDN: { dir: 1, lab: "3 gün üst üste düştü (tepki)" },
};

const sma = (a, i, n) => (i >= n - 1 ? a.slice(i - n + 1, i + 1).reduce((p, x) => p + x, 0) / n : null);
function rsiAt(c, i, n = 14) {
  if (i < n * 3) return null;
  let g = 0, l = 0;
  for (let k = i - n * 3 + 1; k <= i; k++) { const d = c[k] - c[k - 1], u = Math.max(d, 0), v = Math.max(-d, 0); g = (g * (n - 1) + u) / n; l = (l * (n - 1) + v) / n; }
  return l ? 100 - 100 / (1 + g / l) : 100;
}
// c: VIX kapanışları, v3: aynı günlerin VIX3M kapanışları (null olabilir). i. günün sonunda geçerli koşullar
export function vixConds(c, v3, i) {
  if (i < 45) return [];
  const x = c[i], m20 = sma(c, i, 20), m10 = sma(c, i, 10), sd = Math.sqrt(c.slice(i - 19, i + 1).reduce((p, y) => p + (y - m20) ** 2, 0) / 19), z = sd > 0 ? (x - m20) / sd : 0, r = rsiAt(c, i);
  const out = [];
  if (z >= 2) out.push("SPIKE");
  if (r != null && r >= 70) out.push("HIGHRSI");
  if (v3?.[i] > 0 && x >= v3[i]) out.push("BACKWARD");
  if (z <= -1.2) out.push("CALM");
  if (r != null && r <= 30) out.push("LOWRSI");
  if (x <= 13) out.push("LOWLEVEL");
  if (x > m10 && m10 > m20 && c[i] > c[i - 1] && c[i - 1] > c[i - 2] && c[i - 2] > c[i - 3]) out.push("TRENDUP");
  if (x < m10 && m10 < m20 && c[i] < c[i - 1] && c[i - 1] < c[i - 2] && c[i - 2] < c[i - 3]) out.push("TRENDDN");
  return out;
}
// Ölçümü geçen koşullarla yön kararı. stats: { KOŞUL: { use, hit, n, chg } }
export function vixCall(conds, stats) {
  const ok = conds.filter(k => stats?.[k]?.use);
  if (!ok.length) return { dir: 0, ok, why: conds.length ? "koşullar testte güvenilir çıkmadı" : "belirgin sinyal yok" };
  const s = ok.reduce((p, k) => p + VIX_RULES[k].dir, 0);
  if (s === 0) return { dir: 0, ok, why: "sinyaller çelişiyor" };
  const agree = ok.filter(k => Math.sign(VIX_RULES[k].dir) === Math.sign(s)), best = agree.sort((a, b) => stats[b].hit - stats[a].hit)[0];
  return { dir: Math.sign(s), ok: agree, hit: stats[best].hit, chg: stats[best].chg, why: agree.map(k => VIX_RULES[k].lab).join(" + ") };
}
export function fmtVix(x, call) {
  const arrow = call.dir > 0 ? "↑ yükseliş" : call.dir < 0 ? "↓ düşüş" : "→ belirgin yön yok";
  const eff = call.dir > 0 ? " (hisseler için olumsuz, PUT lehine)" : call.dir < 0 ? " (hisseler için olumlu, CALL lehine)" : "";
  return `🌡️ VIX ${x.toFixed(1)} · 2–3 gün olası yön: ${arrow}${eff}` + (call.dir ? `\n   Neden: ${call.why} · geçmişte bu durumda %${Math.round(call.hit * 100)} tuttu` : ` (${call.why})`);
}
