// 🧪 TEST RAPORLARI (#91): araştırma/backtest iş akışlarının sonuç metni Telegram'a GİTMEZ — site Backtest'te tam metinle durur.
// Saklama (v2):
//   • TAM METİN → site gist'i (PANEL_GIST_ID) `btr_<id>.json`, her çalıştırma AYRI dosya (öncekinin üzerine yazılmaz).
//     Sınır: BTR.FULL karakter; aşarsa metnin sonuna açık "⚠ KESİLDİ" notu + run kimliği (sessiz kesme yok).
//   • İNDEKS → araştırma gist'i (GIST_ID) `abd_btrapor.json`: son BTR.MAX çalıştırma (tarih · test adı · commit · run · önizleme).
//     Durum gist'i her bot döngüsünde indirildiği için tam metin buraya YAZILMAZ. MAX'tan taşan en eski kaydın tam metin dosyası silinir.
//   • Bot saatte bir indeksi okur → market.btr → site listeler, tam metni tıklayınca site gist'inden indirir.
// Yazılamazsa btSave { ok:false, why } döner; options/send-report.mjs çıkış kodu 1 verir (iş akışı kırmızı).
import { loadFiles, saveFiles, gistEnabled, READ_FAILED } from "./state.mjs";
import { publishPanel, dropPanel, panelEnabled } from "./panel.mjs";
export const BTR = { FILE: "abd_btrapor.json", V: 2, MAX: 40, FULL: 900_000, PRE: 1500, PFX: "btr_" };
export const btName = info => String(info || "Test").split(" · commit")[0].trim() || "Test";
const h36 = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) >>> 0; return h.toString(36); };
export const btId = (now, run, name) => `${now.toISOString().slice(0, 19).replace(/[-:T]/g, "")}-${run || "yerel"}-${h36(name)}`;
// tam metin: yalnız sondaki boşluk kırpılır · FULL'u aşarsa açık not
export function fullOf(txt, run = null) {
  const t = String(txt || "").replace(/\s+$/, ""), len = t.length, cut = len > BTR.FULL;
  return { txt: cut ? `${t.slice(0, BTR.FULL)}\n⚠ KESİLDİ: ilk ${BTR.FULL} / ${len} karakter (gist dosya sınırı) — tam çıktı GitHub Actions kaydında${run ? ` (run ${run})` : ""}` : t, len, cut };
}
// önizleme: SONUÇ/ÖZET bölümü (yoksa son 40 dolu satır) · PRE karakter · kesilirse açık işaret
export function sonucOf(txt, max = BTR.PRE) {
  const L = String(txt || "").split("\n"), i = L.findIndex(l => l.startsWith("SONUÇ") || l.startsWith("ÖZET"));
  const body = (i >= 0 ? L.slice(i + (/^(SONUÇ|ÖZET)\s*$/.test(L[i]) ? 1 : 0)) : L.filter(l => l.trim()).slice(-40)).join("\n").trim();
  return body.length > max ? body.slice(0, max) + "\n… (önizleme — tam metin için raporu aç)" : body;
}
// yeni rapor başa · aynı adlı eski çalıştırmalar KORUNUR · MAX'tan taşanlar drop (tam metin dosyaları silinecek)
export function btMerge(list, rep) {
  const all = [rep, ...(Array.isArray(list) ? list : []).filter(r => r && r.id !== rep.id)];
  return { list: all.slice(0, BTR.MAX), drop: all.slice(BTR.MAX) };
}
export async function btSave(info, txt, now = new Date(), env = process.env) {
  const run = env.GITHUB_RUN_ID || null, name = btName(info), full = fullOf(txt, run);
  if (!full.txt) return { ok: false, why: "rapor metni boş" };
  if (!gistEnabled()) return { ok: false, why: "araştırma gist'i ayarlı değil (GIST_ID / GH_GIST_TOKEN)" };
  if (!panelEnabled()) return { ok: false, why: "site gist'i ayarlı değil (PANEL_GIST_ID)" };
  const f = await loadFiles([BTR.FILE]); if (f === READ_FAILED) return { ok: false, why: "indeks okunamadı — üzerine yazılmadı" };
  const id = btId(now, run, name), sha = (env.GITHUB_SHA || String(info || "").match(/commit ([0-9a-f]{7,40})/)?.[1] || "").slice(0, 7) || null;
  const rep = { id, name, info: String(info || ""), d: now.toISOString().slice(0, 10), ts: now.toISOString(), sha, run, wf: env.GITHUB_WORKFLOW || null,
    len: full.len, cut: full.cut, pre: sonucOf(txt), f: `${BTR.PFX}${id}.json` };
  if (!(await publishPanel({ v: BTR.V, id, name, d: rep.d, ts: rep.ts, sha, run, wf: rep.wf, len: full.len, cut: full.cut, txt: full.txt }, rep.f)))
    return { ok: false, why: "tam metin site gist'ine yazılamadı" };
  const { list, drop } = btMerge(f[BTR.FILE]?.list, rep);
  if (!(await saveFiles({ [BTR.FILE]: { v: BTR.V, list } }))) return { ok: false, why: "indeks yazılamadı (tam metin site gist'inde: " + rep.f + ")" };
  const old = drop.map(r => r.f).filter(Boolean);
  if (old.length && !(await dropPanel(old))) console.log(`⚠️ eski tam metin dosyaları silinemedi: ${old.join(", ")}`);
  return { ok: true, rep };
}
// bot → market.btr: indeks satırları (tam metin yok; eski v1 kayıtlarında metin önizleme olarak kalır)
export const btrMarket = list => (Array.isArray(list) ? list : []).filter(r => r?.name).map(r => ({ id: r.id || null, name: r.name, d: r.d, sha: r.sha || null, run: r.run || null,
  wf: r.wf || null, len: r.len ?? null, cut: !!r.cut, f: r.f || null, pre: r.pre ?? r.txt ?? "" }));
