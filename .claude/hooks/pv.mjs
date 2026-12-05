// ÖNİZLEME HAZIRLA: node .claude/hooks/pv.mjs <scratchpad> — panel/'i scratchpad'e kopyalar (önizleme sunucusu Masaüstü'nü okuyamıyor),
// orada serve.mjs yazar ve .claude/launch.json'ı ona yönlendirir (port 8766). Sonra: preview_start {name:"panel-preview"} →
// http://localhost:8766/?g=96ad8dc821abd7e50c12ececfba5f8f9&o=mfeyavuz-byte (gerçek veri). Site değişince yalnız bu komutu yeniden koş + sayfayı yenile.
import { cpSync, rmSync, writeFileSync } from "node:fs";
const S = process.argv[2], R = new URL("../../", import.meta.url).pathname;
if (!S) { console.log("kullanım: node .claude/hooks/pv.mjs <scratchpad>"); process.exit(1); }
rmSync(`${S}/pv`, { recursive: true, force: true }); cpSync(`${R}panel`, `${S}/pv`, { recursive: true });
writeFileSync(`${S}/serve.mjs`, `import { createServer } from "node:http"; import { readFile } from "node:fs/promises";
const root = new URL("file://${S}/pv/"), T = { html: "text/html", js: "text/javascript", json: "application/json", png: "image/png" };
createServer(async (q, r) => { const p = (q.url.split("?")[0].replace(/^\\/+/, "") || "index.html").replace(/\\.\\./g, "");
  try { const b = await readFile(new URL(p, root)); r.writeHead(200, { "content-type": T[p.split(".").pop()] || "application/octet-stream" }); r.end(b); } catch { r.writeHead(404); r.end("yok"); } }).listen(8766);
`);
writeFileSync(`${R}.claude/launch.json`, JSON.stringify({ version: "0.0.1", configurations: [{ name: "panel-preview", runtimeExecutable: "node", runtimeArgs: [`${S}/serve.mjs`], port: 8766 }] }));
console.log("hazır → preview_start panel-preview · http://localhost:8766/?g=96ad8dc821abd7e50c12ececfba5f8f9&o=mfeyavuz-byte");
