// ⚡ Hızlı Telegram komut cevabı (döngü ~20 sn'de bir çalıştırır). Yeni komut yoksa hemen çıkar.
import { commandsOnly } from "./run.mjs";
import { beat } from "./health.mjs";
commandsOnly().then(c => { beat("cmd"); process.exit(c); }).catch(e => { beat("cmd", e); console.error("[komut]", e?.message || e); process.exit(0); });
