// 🤝 UZLAŞTIR (BIST uzlastir): canlı karne ↔ geriye dönük ölçüm aynı şeyi mi söylüyor? node tools/uzlastir.mjs
// Eğitim kuralları: yayındaki birleşik karne (vk.split) − canlı (vk.lv) = geriye dönük pay. Yön ters ve iki tarafta ≥ 10 sonuç → ⚠ (canlı kararı ertele, nedenini ara).
// Endeks sinyali: canlı yön ↔ karnede ölçülmüş mü. Kayma/maliyet farkı: canlı fikirler gerçek fiyatla, geriye dönük motor fiyatıyla sonuçlanır.
import { loadPanel, pc } from "./pano.mjs";
import { VK_RULES, VK_NEG } from "../bot/video.mjs";
import { ixSide } from "../bot/ixsig.mjs";
const M = (await loadPanel()).market || {}, V = M.vk || {};
console.log(`🤝 UZLAŞTIR — canlı ↔ geriye dönük${V.bf ? ` (geriye dönük ${V.bf.n} fikir, ${V.bf.from} → ${V.bf.to}, ${V.bf.d})` : ""}`);
if (!V.bf || !V.lv) console.log(!V.bf ? "ℹ Geriye dönük ölçüm yayında yok (hold-research → abd_vkbf.json; bot saatte bir yeniden dener)." : "ℹ Canlı pay (vk.lv) henüz yayında yok — botun bir sonraki çalışmasında gelir.");
const minus = (m, l) => { const n = (m?.n || 0) - (l?.n || 0); return n > 0 && m.avg != null ? { n, avg: (m.avg * m.n - (l?.avg ?? 0) * (l?.n || 0)) / n } : { n: 0, avg: null }; };
let warn = 0;
if (V.bf && V.lv) for (const [k, lab] of Object.entries(VK_RULES)) {
  const m = V.split?.[k], L = V.lv?.[k]; if (!m) continue;
  const ly = { n: L?.[0] || 0, avg: L?.[1] }, ln = { n: L?.[2] || 0, avg: L?.[3] }, by = minus(m.y, ly), bn = minus(m.n, ln), sg = VK_NEG.has(k) ? -1 : 1;
  const e = (y, n) => (y.n && n.n && y.avg != null && n.avg != null ? sg * (y.avg - n.avg) : null), el = e(ly, ln), eb = e(by, bn);
  const bad = el != null && eb != null && Math.min(ly.n, ln.n) >= 10 && Math.min(by.n, bn.n) >= 10 && Math.sign(el) !== Math.sign(eb);
  if (bad) warn++;
  console.log(`${bad ? "⚠" : el == null || eb == null ? "·" : "✓"} ${lab}: canlı ${ly.n}/${ln.n} kenar ${pc(el)} ↔ geriye dönük ${by.n}/${bn.n} kenar ${pc(eb)}${(V.live || []).includes(k) ? " · ✅ canlı" : ""}`);
}
const S = M.ixsig?.s || {}, B = M.ixsig?.bt?.s || {};
const ix = Object.keys(S).map(k => { const sd = ixSide(S[k], B[k]); return S[k].sig === "NÖTR" ? null : `${k} ${S[k].sig}: ${sd?.n ? `karne ${sd.n} işlem ${pc(sd.avg)} ${sd.pass ? "✅ ölçülmüş" : "ℹ ölçülmemiş"}` : "karne yok"}`; }).filter(Boolean);
if (ix.length) console.log(`Endeks / metal canlı yön ↔ karne: ${ix.join(" · ")}`);
console.log(warn ? `⚠ ${warn} kuralda canlı ve geriye dönük ters yön — canlıya alma kararını bekletin (kayma, rejim değişimi ya da ileriye bakma şüphesi).` : "✓ Ters yön yok (ya da örnek yetersiz).");
