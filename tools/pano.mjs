// Ortak: yayındaki panel.json (yalnız raw gist — API sınırı yok) · şifreliyse yerel PANEL_KEY ile çözülür
import { unseal } from "../bot/seal.mjs";
export const RAW = "https://gist.githubusercontent.com/mfeyavuz-byte/96ad8dc821abd7e50c12ececfba5f8f9/raw";
export async function loadPanel(f = "panel.json") {
  const j = await fetch(`${RAW}/${f}?t=${Date.now()}`).then(r => r.json()).catch(() => null);
  const p = j?.enc ? unseal(j) : j;
  if (!p) { console.log(j?.enc ? "🔒 Yayın şifreli — yerelde PANEL_KEY gerekli" : "❌ panel.json okunamadı"); process.exit(1); }
  return p;
}
export const pc = v => (v == null || !isFinite(v) ? "—" : `${v >= 0 ? "+" : "−"}%${Math.abs(v * 100).toFixed(1)}`);
export const rr = v => (v == null || !isFinite(v) ? "—" : `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2)}`);
