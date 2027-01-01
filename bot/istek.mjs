// 📋 İSTEK UYUMU (Codex denetimi 2026-12-08, kullanıcı: "istek sistemini çok iyi inşa et"):
// istek → kabul ölçütü → commit (İstek: #N satırı) → doğrulama (test adı + canlı alan). "Yapıldı" sözü değil, bu zincir karar verir.
// Defter: .claude/istek/defter.jsonl (tools/istek.mjs yazar) · rapor.json: yayinla.sh her commit'te yazar → bot canlı alanları kendi verisiyle denetler.
// Gizlilik: depo herkese açık → defterde yalnız kısa özet; kullanıcının cümleleri aynen yerel konuşma kayıtlarında kalır.
import { readFileSync } from "node:fs";
export const ISTEK_RAPOR = new URL("../.claude/istek/rapor.json", import.meta.url);
export const DURUM = { acik: "⏳ yapılıyor", tamam: "tamam", onay: "tamam", teslim: "🟡 teslim", bilincli: "⚠️ bilinçli farklı", kullanicida: "👤 kullanıcıda", iptal: "iptal" };
const isDone = d => d === "tamam" || d === "onay" || d === "teslim";
// Canlı alan: market altındaki yol dolu mu (boş dizi / boş nesne / null = yok)
export const fieldOk = (M, path) => { const v = String(path).replace(/^market\./, "").split(".").reduce((o, k) => o?.[k], M);   // yol market içinden; "market." öneki tolere edilir
  return v != null && !(Array.isArray(v) && !v.length) && !(typeof v === "object" && !Array.isArray(v) && !Object.keys(v).length); };
// rapor.json (yerel denetim) + canlı market → son durum. ✅ = tamam + kabul + commit + test + canlı alanlar; eksik olan adıyla yazılır.
export function istekEval(R, M = {}) {
  const items = (R?.items || []).map(x => { const ek = [...(x.eksik || []), ...(x.canli || []).filter(p => !fieldOk(M, p)).map(p => `canlı alan ${p}`)];
    return { ...x, eksik: ek, ok: isDone(x.durum) && !ek.length }; });
  const say = items.filter(x => isDone(x.durum) || x.durum === "acik");
  return { d: R?.d || null, n: say.length, ok: say.filter(x => x.ok).length, puan: say.length ? +(say.filter(x => x.ok).length / say.length).toFixed(3) : null,
    acik: items.filter(x => x.durum === "acik").map(x => ({ id: x.id, ozet: x.ozet })), eksik: items.filter(x => isDone(x.durum) && !x.ok).map(x => ({ id: x.id, ozet: x.ozet, eksik: x.eksik })),
    bekle: items.filter(x => x.durum === "kullanicida").map(x => ({ id: x.id, ozet: x.ozet })) };
}
export const readIstek = () => { try { return JSON.parse(readFileSync(ISTEK_RAPOR, "utf8")); } catch { return null; } };
export const fmtIstek = E => (E?.n ? [`📋 İstek uyumu: ${E.ok}/${E.n} doğrulandı (%${Math.round(E.puan * 100)}) · ✅ = kabul ölçütü + commit + test + canlı alan`,
  ...E.eksik.slice(0, 5).map(x => `⚠ #${x.id} ${x.ozet} — eksik: ${x.eksik.join(", ")}`), ...E.acik.slice(0, 5).map(x => `⏳ #${x.id} ${x.ozet}`),
  ...E.bekle.slice(0, 3).map(x => `👤 #${x.id} ${x.ozet} (senin adımın)`)].join("\n") : "📋 İstek uyumu: defter boş");
// 📒 defter notu (#79): ISTEKLER.md'de satırı HER ZAMAN "## İstek geçmişi" bölümünün sonuna ekler (dosya sonuna değil —
// 12-12: sona eklenenler "Tekrarlayan şikâyet kalıpları" altında açık iş gibi görünmüştü). bitti → üstü çizili.
export function insertNote(md, text, d, bitti = false) {
  const L = String(md || "").split("\n"), h = L.findIndex(l => l.startsWith("## İstek geçmişi"));
  const line = bitti ? `- ✅ ~~${d} ${text}~~` : `- ${d} ${text}`;
  if (h < 0) return [...L, "", "## İstek geçmişi", line].join("\n");
  let e = L.findIndex((l, i) => i > h && l.startsWith("## ")); if (e < 0) e = L.length;
  while (e > h + 1 && !L[e - 1].trim()) e--;                                  // bölüm sonundaki boş satırların önüne
  L.splice(e, 0, line); return L.join("\n");
}
