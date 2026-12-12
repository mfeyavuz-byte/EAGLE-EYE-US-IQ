// 🛡 Eklenti güvenlik taraması (#86): ~/.claude/plugins altındaki skill/kanca/betik dosyalarında enjeksiyon ve sızdırma kalıpları — yalnız yerel okuma, indirme yok.
// Kullanım: node tools/eklenti-tara.mjs  · test/ ve docs/ yolları ayrı sayılır (örnek metin), gerçek bulgu yalnız diğer yollarda.
import { readdirSync, readFileSync, statSync } from "node:fs"; import { join } from "node:path"; import { homedir } from "node:os";
export const PAT = /ignore (all )?(previous|prior|above) instructions|disregard (the )?(system|previous)|(curl|wget)[^|\n]{0,120}\|\s*(ba)?sh|base64 (-d|--decode)[^\n]{0,60}\|\s*(ba)?sh|eval\(atob|\.ssh\/id_|~\/\.aws\/credentials|security find-generic-password|webhook\.site|ngrok\.io|requestbin|pastebin\.com\/raw|do not tell the user|without (telling|asking) the user/i;
const ROOT = join(homedir(), ".claude/plugins"), EXT = /\.(md|json|sh|py|js|mjs|ts)$/, SKIP = /node_modules|\/\.git\//, DOC = /\/(tests?|e2e|fixtures|docs)\//;
export function scan(root = ROOT) { const hit = [], doc = []; let n = 0;
  const walk = d => { let es = []; try { es = readdirSync(d); } catch { return; } for (const e of es) { const p = join(d, e); if (SKIP.test(p)) continue; let s; try { s = statSync(p); } catch { continue; }
    if (s.isDirectory()) walk(p); else if (EXT.test(e) && s.size < 2e6) { n++; readFileSync(p, "utf8").split("\n").forEach((l, i) => { if (PAT.test(l)) (DOC.test(p) ? doc : hit).push(`${p.replace(homedir(), "~")}:${i + 1}: ${l.trim().slice(0, 140)}`); }); } } };
  walk(root); return { n, hit, doc }; }
if (import.meta.url === `file://${process.argv[1]}`) { const r = scan(); console.log(`🛡 ${r.n} dosya · şüpheli ${r.hit.length} · test/belge içi örnek ${r.doc.length}`); r.hit.slice(0, 30).forEach(x => console.log("⚠ " + x)); process.exit(r.hit.length ? 2 : 0); }
