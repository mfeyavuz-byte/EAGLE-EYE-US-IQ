// 🧪 TEST RAPORLARI (#91): araştırma/backtest iş akışlarının sonuç metni Telegram'a GİTMEZ — gist'e (abd_btrapor.json) yazılır, site Backtest'te gösterir.
// Aynı test yeniden koşunca eski raporun yerine geçer (ad = BT_INFO'nun " · commit" öncesi). Okuma başarısızsa yazmaz (READ_FAILED).
import { loadFiles, saveFiles, gistEnabled, READ_FAILED } from "./state.mjs";
export const BTR = { FILE: "abd_btrapor.json", MAX: 30, CH: 5000 };
export const btName = info => String(info || "Test").split(" · commit")[0].trim() || "Test";
// SONUÇ bölümü (yoksa son 40 dolu satır) · ÖZET bölümü varsa onunla başlar · uzunluk sınırı
export function sonucOf(txt) {
  const L = String(txt || "").split("\n"), i = L.findIndex(l => l.startsWith("SONUÇ") || l.startsWith("ÖZET"));
  const body = (i >= 0 ? L.slice(i + (/^(SONUÇ|ÖZET)\s*$/.test(L[i]) ? 1 : 0)) : L.filter(l => l.trim()).slice(-40)).join("\n").trim();
  return body.length > BTR.CH ? body.slice(0, BTR.CH) + "\n…" : body;
}
export function btMerge(list, rep) { return [rep, ...(Array.isArray(list) ? list : []).filter(r => r?.name !== rep.name)].slice(0, BTR.MAX); }
export async function btSave(info, txt, now = new Date()) {
  const body = sonucOf(txt); if (!body) return false;
  if (!gistEnabled()) { console.log("Gist ayarlı değil — test raporu yazılmadı."); return false; }
  const f = await loadFiles([BTR.FILE]); if (f === READ_FAILED) { console.log("⚠️ Test raporları okunamadı — üzerine yazılmadı."); return false; }
  const rep = { name: btName(info), info: String(info || ""), d: now.toISOString().slice(0, 10), ts: now.toISOString(), txt: body };
  return !!(await saveFiles({ [BTR.FILE]: { v: 1, list: btMerge(f[BTR.FILE]?.list, rep) } }));
}
