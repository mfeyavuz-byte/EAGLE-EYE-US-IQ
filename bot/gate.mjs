// 🎲 PLASEBO + 3 DÖNEM KAPISI (BIST ölçüm kuralı) — bir kural canlıya geçmeden önce:
//  pl: etiketler rastgele karıştırılınca beklenen yöndeki farkın %95'lik değeri → gerçek fark bunu AŞMALI (şans değil)
//  t3: örnek zaman sırasıyla üçe bölünür, üçünde de aynı yön (her parçada iki taraf ≥ 3) → false ise canlı olmaz
export const GATE = { R: 400, MIN: 5, T3_MIN: 3, FDR: 0.1 };
//  p: plasebo p-değeri (tek yönlü, beklenen yönde) = (1 + rastgele fark ≥ gerçek fark sayısı) / (R + 1)
//  ÇOKLU DENEME DÜZELTMESİ (Codex denetimi 2026-12-08): aynı ailede k kural sınanınca %95 plasebo tek başına ~k×0.05 sahte geçiş verir →
//  Benjamini-Hochberg (yanlış keşif oranı ≤ %10): p'ler sıralanır, p(i) ≤ i/m × q olan en büyük i'ye kadar geçer. Canlı = kapı + BH + onay.
export const rng = (s = 7) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const p95 = xs => { if (!xs.length) return null; const a = [...xs].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(0.95 * a.length))]; };
const mean = xs => xs.reduce((s, x) => s + x, 0) / xs.length;
// rows: [{ tag, v }] zaman sırasıyla · sg: +1 olumlu kural (etiketli daha iyi beklenir) · −1 olumsuz
// circ: günlük ve örtüşen getiriler (ör. her gün → 25 gün sonrası) — etiket dizisi bloğuyla döndürülür (dairesel kaydırma ≥ circ gün),
//       böylece kümelenme korunur; düz karıştırma bu durumda şansı küçük gösterir
export function gate(rows, sg = 1, R = GATE.R, seed = 7, circ = 0) {
  const N = rows.length, y = rows.filter(x => x.tag).length;
  if (y < GATE.MIN || N - y < GATE.MIN || (circ && N < 4 * circ)) return { pl: null, t3: null };
  const v = rows.map(x => x.v), tg = rows.map(x => !!x.tag), tot = v.reduce((s, x) => s + x, 0), rnd = rng(seed), G = [];
  for (let i = 0; i < R; i++) { let sy = 0;
    if (circ) { const off = circ + Math.floor(rnd() * (N - 2 * circ)); for (let j = 0; j < N; j++) if (tg[(j + off) % N]) sy += v[j]; }
    else { const a = v.slice(); for (let j = 0; j < y; j++) { const m = j + Math.floor(rnd() * (N - j)), t = a[j]; a[j] = a[m]; a[m] = t; sy += a[j]; } }
    G.push(sg * (sy / y - (tot - sy) / (N - y))); }
  const obs = sg * ((sumT => sumT / y - (tot - sumT) / (N - y))(v.reduce((s, x, j) => s + (tg[j] ? x : 0), 0)));
  const q = Math.ceil(N / 3), d = [0, 1, 2].map(i => { const p = rows.slice(i * q, (i + 1) * q), a = p.filter(x => x.tag).map(x => x.v), b = p.filter(x => !x.tag).map(x => x.v);
    return a.length >= GATE.T3_MIN && b.length >= GATE.T3_MIN ? sg * (mean(a) - mean(b)) > 0 : null; });
  return { pl: +p95(G).toFixed(4), t3: d.includes(null) ? null : d.every(Boolean), d, p: +((1 + G.filter(g => g >= obs - 1e-12).length) / (R + 1)).toFixed(4) };   // d: dönem başına beklenen yön tuttu mu (null = ölçülemedi) — hangi dönem düşürdü görünür
}
// BH: [[anahtar, p], ...] → geçen anahtarlar (p'si olmayan sayılmaz ama aile büyüklüğü m = ölçülebilen tüm kurallar)
export function bhKeys(pairs, q = GATE.FDR) {
  const a = (pairs || []).filter(([, p]) => Number.isFinite(p)).sort((x, y) => x[1] - y[1]), m = a.length; let k = 0;
  a.forEach(([, p], i) => { if (p <= ((i + 1) / m) * q + 1e-12) k = i + 1; });
  return new Set(a.slice(0, k).map(([key]) => key));
}
export const bhSet = (split, q = GATE.FDR) => bhKeys(Object.entries(split || {}).map(([k, s]) => [k, s?.p]), q);
// Kapı: beklenen yöndeki fark plasebonun üstünde VE üç dönemin üçünde aynı yön. Ölçülemeyen (null) = KANIT YETERSİZ → geçmez.
export const gateOk = (s, diff) => s?.t3 === true && s?.pl != null && diff > s.pl;
// Zaman kümelenmesi: sıralı tarihlerde `days` günlük pencereye düşen en çok kayıt → dairesel plasebo kayması (aynı gün / örtüşen ufuk
// birlikte kayar; piyasa geneli etiketler — korku, dağıtım günü, gamma — düz karıştırmada şansı küçük gösterirdi)
export function circOf(ds, days = 35) {
  const t = (ds || []).map(d => (typeof d === "number" ? d : Date.parse(d))).filter(Number.isFinite); let mx = 0;
  for (let i = 0, j = 0; i < t.length; i++) { while (t[i] - t[j] >= days * 864e5) j++; mx = Math.max(mx, i - j + 1); }
  return mx > 1 ? mx : 0;
}
// 📒 DENEME DEFTERİ (çoklu sınama): k kural ayrı ayrı %95 plaseboyla sınanırsa kenarsız olsalar da ~k×0.05 şansla geçer → karnede açıkça yazılır
export const trialNote = split => { const v = Object.values(split || {}), k = v.filter(s => s?.pl != null && s?.t3 != null).length, m = v.filter(s => Number.isFinite(s?.p)).length, b = bhSet(split).size;
  return `📒 ${v.length} kural sınanıyor (${k}'i ölçülebilir) · çoklu deneme düzeltmesi (Benjamini-Hochberg, yanlış keşif ≤ %${GATE.FDR * 100}): ${m ? `${m} p-değerinden ${b} kural geçiyor` : "p-değeri henüz yok → hiçbir kural geçmez"} · canlı = plasebo + 3 dönem + düzeltme + onay`; };
// Satır eki: plasebo p-değeri + düzeltmeyi geçtiyse ✓ (B = bhSet(split))
export const pTxt = (s, ok) => (Number.isFinite(s?.p) ? ` · p ${s.p < 0.01 ? s.p.toFixed(3) : s.p.toFixed(2)}${ok ? " ✓" : ""}` : "");
// Rastgele n'lik örnek ortalamalarının %95'i (endeks karnesi: sinyal ↔ rastgele gün)
export function sampleP95(xs, n, R = GATE.R, seed = 7) {
  if (!(n >= GATE.MIN) || xs.length < n * 2) return null;
  const rnd = rng(seed), G = [];
  for (let i = 0; i < R; i++) { const a = xs.slice(); let s = 0;
    for (let j = 0; j < n; j++) { const m = j + Math.floor(rnd() * (a.length - j)), t = a[j]; a[j] = a[m]; a[m] = t; s += a[j]; } G.push(s / n); }
  return +p95(G).toFixed(4);
}
// 🔁 EŞLİ BOOTSTRAP (BIST'ten): aynı işlemde aday − taban farkı · örtüşen işlemler → hafta bloğu ile yeniden örnekleme
// { d: ort. fark, lo/hi: %95 aralık, p: aday ≤ taban olasılığı } · aralık 0'ı içeriyorsa fark şans payında
export function pairBoot(pairs, R = GATE.R, seed = 7, blk = 7) {
  const xs = (pairs || []).filter(x => x?.d && Number.isFinite(x.a) && Number.isFinite(x.b)); if (xs.length < 2 * GATE.MIN) return null;
  const g = {}; for (const x of xs) (g[Math.floor(Date.parse(x.d) / (blk * 864e5))] ||= []).push(x.a - x.b);
  const G = Object.values(g); if (G.length < 2) return null;
  const r = rng(seed), ms = []; let le = 0;
  for (let i = 0; i < R; i++) { let s = 0, n = 0; for (let j = 0; j < G.length; j++) { const b = G[Math.floor(r() * G.length)]; for (const v of b) { s += v; n++; } } const m = s / n; ms.push(m); if (m <= 0) le++; }
  ms.sort((a, b) => a - b);
  return { d: +(xs.reduce((s, x) => s + x.a - x.b, 0) / xs.length).toFixed(4), lo: +ms[Math.floor(0.025 * R)].toFixed(4), hi: +ms[Math.min(R - 1, Math.floor(0.975 * R))].toFixed(4), p: +(le / R).toFixed(3) };
}
export const pbTxt = (pb, p) => (pb ? ` · fark ${p(pb.d)} [%95: ${p(pb.lo)} … ${p(pb.hi)}] ${pb.lo > 0 ? "✅ anlamlı" : pb.hi < 0 ? "❌ anlamlı kötü" : "ℹ şans payında"}` : "");
