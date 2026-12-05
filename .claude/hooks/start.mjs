// OTURUM BAŞI (SessionStart kancası): canlı durumun en kısa özeti — tek satır, ≤ 4 sn (yalnız panel.json + yerel git; ayrıntı: node tools/live.mjs).
import { execSync } from "node:child_process";
const sh = c => { try { return execSync(c, { cwd: process.env.CLAUDE_PROJECT_DIR || ".", timeout: 3e3, stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { return ""; } };
const G = "https://gist.githubusercontent.com/mfeyavuz-byte/96ad8dc821abd7e50c12ececfba5f8f9/raw/", get = f => fetch(`${G}${f}?t=${Date.now()}`, { signal: AbortSignal.timeout(4e3) }).then(r => r.json()).catch(() => null);
let p = await get("panel.json"); if (p?.enc) { const s = await get("status.json"); p = s ? { ...s, market: { ver: s.ver }, push: s.push } : null; }   // şifreli yayın: düz durum dosyası
const live = p?.market?.ver?.sha || "?", head = sh("git rev-parse --short HEAD"), ahead = sh("git rev-list --count @{u}..HEAD"), age = p?.ts ? Math.round((Date.now() - p.ts) / 60e3) + " dk" : "?";
console.log(`Canlı: veri ${age} önce · canlı kod ${live} · yerel ${head}${+ahead ? ` · ${ahead} commit push bekliyor` : ""}${p?.push ? ` · bildirim ${p.push.n} cihaz` : ""}`);
