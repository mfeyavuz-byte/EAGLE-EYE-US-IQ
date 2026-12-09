import { loadUniverse } from "../spot/scan.mjs";
import { histDue } from "./history.mjs";
import { VKBF_FILE, VKBF_V } from "./video.mjs";
import { IXSIG_FILE } from "./ixsig.mjs";
// Araştırma sonuçları güncel mi? Kurulum listesi (abd_setups.json) ya da tutuş testi (abd_hold.json) yoksa / 8 günden eskiyse
// "STALE:setups" / "STALE:hold" yazar (ikisi de olabilir) → iş akışı ilgili araştırmayı tetikler. Güncelse "OK".
import { loadFiles, READ_FAILED, gistEnabled } from "./state.mjs";
import { SETUPS_FILE } from "./setuplive.mjs";
import { HOLD_FILE } from "./hold.mjs";
import { TA_FILE } from "./ta.mjs";
import { VIX_FILE } from "./vix.mjs";
import { RADAR_FILE } from "./radar.mjs";
import { THEME_FILE } from "./pazar.mjs";
import { PED_FILE } from "../research/ped.mjs";
import { REB_FILE, REB_V } from "./rebstudy.mjs";
if (!gistEnabled()) { console.log("OK"); process.exit(0); }
const EMF = "abd_emtia.json";   // bot/terminal.mjs EMTIA_FILE (ağır içe aktarma yok)
const f = await loadFiles([IXSIG_FILE, VKBF_FILE, SETUPS_FILE, HOLD_FILE, TA_FILE, VIX_FILE, RADAR_FILE, THEME_FILE, PED_FILE, EMF, REB_FILE]);
if (f === READ_FAILED) { console.log("OK"); process.exit(0); }                    // okunamadı → bu sefer tetikleme
const old = d => !d || Date.now() - Date.parse(d + "T00:00:00Z") > 8 * 864e5;
const out = [];
if (old(f[SETUPS_FILE]?.d) || !(f[SETUPS_FILE]?.v >= 4)) out.push("STALE:setups");   // v4: son test vetosu (canlı = eğitim + doğrulama + son test aynı yön) → eski liste yenilenir
if (old(f[HOLD_FILE]?.d) || old(f[VKBF_FILE]?.d) || old(f[IXSIG_FILE]?.d) || !(f[VKBF_FILE]?.v >= VKBF_V) || old(f[REB_FILE]?.d) || !(f[REB_FILE]?.v >= REB_V) || !(f[IXSIG_FILE]?.v >= 2)) out.push("STALE:hold");   /* v2: kapı alanları (pl/t3) olmayan eski sonuç yenilenir */              // eğitim kuralları geriye dönük ölçümü aynı iş akışında
if (f !== READ_FAILED && !(f[EMF]?.v >= 2)) out.push("STALE:emtia");   /* v2 (2026-12-08): emtia→hisse sonucu plasebo + 3 dönem kapısıyla — eski "geçti" şans olabilir */
if (old(f[PED_FILE]?.d)) out.push("STALE:ped");
if (old(f[TA_FILE]?.d) || old(f[VIX_FILE]?.d) || old(f[RADAR_FILE]?.d) || old(f[THEME_FILE]?.d)) out.push("STALE:ta");          // VIX testi formasyon iş akışında
// Grafik geçmişi (panel Gist'i, histref.json): son seans kapanışı yazılmadıysa yeniden oluştur (GitHub cron'u bu depoda atlanıyor → günlük garanti)
if (process.env.PANEL_GIST_ID) {
  const r = await fetch(`https://api.github.com/gists/${process.env.PANEL_GIST_ID}`, { headers: { Authorization: "Bearer " + (process.env.GH_GIST_TOKEN || ""), "User-Agent": "eagle-eye" } }).catch(() => null);
  if (r?.ok) { let h = null; try { h = JSON.parse((await r.json()).files?.["histref.json"]?.content || "null"); } catch {} if (!h?.d || h.d < histDue() || (h?.n && h.n < loadUniverse().symbols.length * 0.9)) out.push("STALE:hist"); }
}
console.log(out.length ? out.join(" ") : "OK");
