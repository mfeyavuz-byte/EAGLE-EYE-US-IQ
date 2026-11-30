// ⚡ Hızlı Telegram komut cevabı (döngü ~20 sn'de bir çalıştırır). Yeni komut yoksa hemen çıkar.
import { commandsOnly } from "./run.mjs";
commandsOnly().then(c => process.exit(c)).catch(e => { console.error("[komut]", e?.message || e); process.exit(0); });
