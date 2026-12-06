// 🔒 KİLİT KANCASI (PreToolUse: Edit · Write · MultiEdit · Bash) — kullanıcının "ben demeden değiştirme" dediği şeyler:
//   yazı tipi (The New Money: Mona Sans) · uygulama/site simgesi + üst başlık kartal logosu · .claude/kilit.json · 🤖 emojisi (yasak).
// Dokunacak bir düzenleme → kullanıcıya SORULUR (permissionDecision "ask"); 🤖 eklemek → reddedilir. Commit öncesi tools/check.mjs ayrıca denetler.
import { readFileSync } from "node:fs";
let inp = {}; try { inp = JSON.parse(readFileSync(0, "utf8")); } catch { process.exit(0); }
const t = inp.tool_name || "", x = inp.tool_input || {}, path = String(x.file_path || ""), cmd = String(x.command || "");
const out = (decision, reason) => { console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: decision, permissionDecisionReason: reason } })); process.exit(0); };
const newTxt = [x.new_string, x.content, ...(x.edits || []).map(e => e.new_string)].filter(Boolean).join("\n");
const oldTxt = [x.old_string, ...(x.edits || []).map(e => e.old_string)].filter(Boolean).join("\n");
if ((newTxt + cmd).includes("🤖")) out("deny", "🔒 🤖 emojisi kullanıcı tarafından yasaklandı — yerine 🦾 kullan.");
const ICON = /panel\/(logo|apple-touch-icon|icon-\d+|favicon[\w-]*)\.(png|ico)|\.claude\/kilit\.json/;
const FONT = /Mona\+?\s?Sans|font-family|fonts\.googleapis|YAZI TİPİ KİLİDİ|^\s*html, body \{/m;
const LOGO = /class="logo"|apple-touch-icon|rel="(shortcut )?icon"|manifest\.json/;
if (["Edit", "Write", "MultiEdit"].includes(t)) {
  if (ICON.test(path)) out("ask", "🔒 Simge kilidi: kartallı ABD bayraklı simge/logo ya da kilit dosyası değişecek. Kullanıcı bunu AÇIKÇA istedi mi?");
  if (/panel\/(index\.html|manifest\.json)$/.test(path)) {
    if (FONT.test(oldTxt) || (t === "Edit" || t === "MultiEdit" ? FONT.test(newTxt) && !FONT.test(oldTxt) : false)) out("ask", "🔒 Yazı tipi kilidi (The New Money · Mona Sans) — kullanıcı istemeden değişmez. Onaylıyor musun?");
    if (LOGO.test(oldTxt)) out("ask", "🔒 Simge kilidi: üst başlık logosu / simge bağlantısı değişecek. Kullanıcı AÇIKÇA istedi mi?");
    if (t === "Write") { let K = null; try { K = JSON.parse(readFileSync(new URL("../kilit.json", import.meta.url), "utf8")); } catch {}
      if (K && path.endsWith("index.html") && (!newTxt.includes(K.font.link) || !newTxt.includes(K.simge.baslik))) out("ask", "🔒 index.html baştan yazılıyor ve yazı tipi/logo kilidi korunmuyor. Onaylıyor musun?"); }
  }
}
if (t === "Bash" && ICON.test(cmd) && /\b(cp|mv|rm|sips|convert|magick|python3?|node|sed|tee|cat\s*>)\b|>/.test(cmd) && !/^\s*(git (diff|log|show|status)|ls|md5|shasum|file|sips -g)\b/.test(cmd))
  out("ask", "🔒 Simge kilidi: komut simge/logo dosyalarına ya da kilit.json'a dokunuyor. Kullanıcı AÇIKÇA istedi mi?");
process.exit(0);
