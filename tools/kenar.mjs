// 🗺️ KENAR HARİTASI (BIST kenar-haritasi): botta para nerede kazanılıyor / kaybediliyor — tek bakış. node tools/kenar.mjs
// Kaynak yalnız yayın (panel.json market): lig (hisse · opsiyon · R), opsiyon karnesi (vade · kaynak · IV), sıfır toplam + eğitim kuralları, endeks sinyali.
// Okuma: n < 20 → "küçük örnek" (karar verme) · kural kenarı = etiketli − etiketsiz (olumsuz kuralda ters) · ✅ canlı.
import { loadPanel, pc, rr } from "./pano.mjs";
import { ZS_RULES, ZS_POS } from "../options/zerosum.mjs";
import { VK_RULES, VK_NEG } from "../bot/video.mjs";
const M = (await loadPanel()).market || {}, S = n => (n < 20 ? " · küçük örnek" : "");
const show = (title, rows, f) => { const R = rows.filter(r => r.n > 0 && r.v != null).sort((a, b) => b.v - a.v); if (!R.length) return;
  console.log(`\n${title}`); for (const r of R) console.log(`  ${r.v > 0 ? "🟢" : r.v < 0 ? "🔴" : "⚪"} ${r.k}: ${f(r.v)} · ${r.n} işlem${r.x || ""}${S(r.n)}`); };
console.log("🗺️ KENAR HARİTASI — kazandıran üstte, kaybettiren altta");
const L = M.league || {};
show("Hisse fikirleri (işlem başı %)", (L.stock || []).map(x => ({ k: x.src, n: x.n, v: x.avg, x: ` · isabet %${Math.round((x.win ?? 0) * 100)}` })), pc);
show("Opsiyon fikirleri (prim getirisi, ×)", (L.opt || []).map(x => ({ k: x.src, n: x.n, v: x.avg, x: ` · gerçek ${x.real ?? 0}` })), rr);
show("Gün içi fikirler (R)", (L.r || []).map(x => ({ k: x.src, n: x.n, v: x.avg })), v => rr(v) + "R");
const O = M.optk || {};
show("Opsiyon vadesi", Object.entries(O.hz || {}).map(([k, x]) => ({ k, n: x.n, v: x.avg })), rr);
show("Opsiyon IV kovası", Object.entries(O.ivb || {}).map(([k, x]) => ({ k, n: x?.n, v: x?.avg })), rr);
const rule = (lab, sp, neg, live) => show(lab, Object.entries(sp || {}).map(([k, s]) => ({ k: k + (live.has(k) ? " ✅" : ""), n: Math.min(s.y?.n || 0, s.n?.n || 0),
  v: s.y?.avg != null && s.n?.avg != null ? (neg(k) ? s.n.avg - s.y.avg : s.y.avg - s.n.avg) : null, x: ` (etiketli ${s.y.n} ↔ ${s.n.n}${s.pl != null ? ` · plasebo ${s.pl.toFixed(3)}` : ""}${s.t3 === false ? " · 3 dönemde ters" : ""})` })), v => (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(3));
rule("Sıfır toplam kuralları (kenar)", M.zs?.split, k => !ZS_POS.has(k), new Set(M.zs?.live || []));
rule("Trade motoru eğitimi kuralları (kenar)", M.vk?.split, k => VK_NEG.has(k), new Set(M.vk?.live || []));
const B = M.ixsig?.bt?.s || {};
show("Endeks / metal sinyali (25 gün, pasif tutuşa göre fark)", Object.entries(B).flatMap(([k, b]) => ["AL", "ALt", "SAT"].filter(d => b[d]?.n).map(d => ({ k: `${k} ${d}${b[d].pass ? " ✅" : ""}`, n: b[d].n, v: b[d].te?.avg != null && b[d].te?.base != null ? b[d].te.avg - b[d].te.base : null }))), pc);
if (!M.vk?.bf) console.log("\nℹ Eğitim kuralları geriye dönük ölçümü (abd_vkbf.json) henüz yayında yok — tutuş testi iş akışı (hold-research) bekleniyor.");
console.log(`\nİsim sözlüğü: ${Object.entries({ ...ZS_RULES, ...VK_RULES }).map(([k, v]) => `${k}=${v}`).join(" · ")}`);
