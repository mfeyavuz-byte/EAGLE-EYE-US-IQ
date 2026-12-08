// OTURUM BAŞI (SessionStart kancası): canlı durumun en kısa özeti — tek satır, ≤ 4 sn (yalnız panel.json + yerel git; ayrıntı: node tools/live.mjs).
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
const sh = c => { try { return execSync(c, { cwd: process.env.CLAUDE_PROJECT_DIR || ".", timeout: 3e3, stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { return ""; } };
const G = "https://gist.githubusercontent.com/mfeyavuz-byte/96ad8dc821abd7e50c12ececfba5f8f9/raw/", get = f => fetch(`${G}${f}?t=${Date.now()}`, { signal: AbortSignal.timeout(4e3) }).then(r => r.json()).catch(() => null);
let p = await get("panel.json"); if (p?.enc) { const s = await get("status.json"); p = s ? { ...s, market: { ver: s.ver }, push: s.push } : null; }   // şifreli yayın: düz durum dosyası
const live = p?.market?.ver?.sha || "?", head = sh("git rev-parse --short HEAD"), ahead = sh("git rev-list --count @{u}..HEAD"), age = p?.ts ? Math.round((Date.now() - p.ts) / 60e3) + " dk" : "?";
console.log(`Canlı: veri ${age} önce · canlı kod ${live} · yerel ${head}${+ahead ? ` · ${ahead} commit push bekliyor` : ""}${p?.push ? ` · bildirim ${p.push.n} cihaz` : ""}`);
// Bekleyen kararlar/işler (tek kaynak: istek defterindeki "- ⏳" satırları) — yerel dosya, ağ yok
const bk = (() => { try { return readFileSync(`${process.env.CLAUDE_PROJECT_DIR || "."}/.claude/skills/oneri/ISTEKLER.md`, "utf8").split("\n").filter(l => l.startsWith("- ⏳")).map(l => l.slice(4).split(/ [—(:]/)[0].trim()).slice(0, 8); } catch { return []; } })();
if (bk.length) console.log(`Bekleyen: ${bk.join(" · ")}`);
// 📋 Açık / eksik istekler (yerel defter, ağ yok): oturum başında görünür — sessizce düşen iş kalmasın
try { const L = readFileSync(`${process.env.CLAUDE_PROJECT_DIR || "."}/.claude/istek/defter.jsonl`, "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l)), a = L.filter(x => x.durum === "acik");
  if (a.length) console.log(`İstek defteri: ${a.length} açık → ${a.slice(-4).map(x => `#${x.id} ${x.ozet}`).join(" · ")} (node tools/istek.mjs rapor)`); } catch {}
