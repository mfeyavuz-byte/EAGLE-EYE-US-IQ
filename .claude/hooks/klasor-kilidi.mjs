#!/usr/bin/env node
// 📁 KLASÖR KİLİDİ (PreToolUse · iki depoda birebir aynı · kullanıcı 2026-12-20: "bist-bot abd-bot klasörleri hariç hiçbir oturumun başka
// klasöre ve desktopa erişimi olmamalı"). Araç çağrısındaki yolu okur; ev klasöründe izinli liste dışına çıkan çağrıyı REDDEDER (sormaz).
// İzinli: iki proje · ~/.claude (hafıza, konuşma kaydı, beceri) · projelerin araç önbelleği (gh, jsdom, simülatör verisi) · uygulamanın oturum notları · sistem + geçici klasörler.
// SINIR: komut metnine bakar. Bir betiğin içinde parça parça kurulan yolu ve ekran denetimini göremez; işletim sistemi düzeyinde yalıtım değildir.
import { readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { resolve } from "node:path";

const H = homedir(), low = s => s.normalize("NFC").toLowerCase(), esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const IZIN = ["Desktop/abd-bot", "Desktop/bist-bot", ".claude", ".local/bin", ".cache/eagle-jsdom", ".cache/dis-kod", ".cache/gh", "Library/Python", "Library/Application Support/Claude/side-session-notes"].map(p => `${H}/${p}`);
const ONEK = [`${H}/.cache/eagle`];                                     // simülatör / faktör önbellek dosyaları
export function yasak(p) {                                               // mutlak yol → yasaksa yol, değilse null
  const a = resolve(p), l = low(a);
  if (l === "/volumes" || l.startsWith("/volumes/")) return a;
  if (l === "/users") return a;
  if (!l.startsWith("/users/") && l !== low(H) && !l.startsWith(low(H) + "/")) return null;                          // sistem + geçici klasör
  if (IZIN.some(k => l === low(k) || l.startsWith(low(k) + "/")) || ONEK.some(k => l.startsWith(low(k)))) return null;
  return a;
}
const ac = s => s.replace(/\\ /g, " ").replace(/^(~|\$HOME|\$\{HOME\})(?=\/|$)/, H);
const YOL = new RegExp(`(?<![\\w.:/-])(?:file://)?((?:~|\\$HOME|\\$\\{HOME\\}|${esc(H)}|/Users|/Volumes)/(?:\\\\ |[^\\s'"\`;|&<>(){}\\[\\],$*?\\\\])*)`, "gi");
const KOK = new RegExp(`\\b(?:cd|ls|find|du|tree|open|rg|grep|cp|mv|rm|rsync|tar|zip|cat)\\b[^|;&\\n]*?\\s["']?(~|\\$HOME|\\$\\{HOME\\}|${esc(H)})["']?(?=\\s|$|[;|&)])`, "gi");
export function komutYasak(c, cwd) {
  for (const m of c.matchAll(YOL)) { const y = yasak(ac(m[1])); if (y) return y; }
  for (const m of c.matchAll(KOK)) if (yasak(ac(m[1]))) return H;
  let b = cwd || H;                                                       // göreli yol: yalnız kabuk argümanı (heredoc ve tırnak içi kod sayılmaz)
  const k = c.replace(/<<-?\s*['"]?(\w+)['"]?[^\n]*\n[\s\S]*?\n\s*\1(?=\n|$)/g, " ").replace(/'[^']*'|"(?:[^"\\]|\\.)*"/g, q => (/\s/.test(q) ? " " : q.slice(1, -1)));
  for (const parca of k.split(/[;|&\n()]+/)) { const w = parca.trim().split(/\s+/);
    if (w[0] === "cd" && w[1] && !/[$`]/.test(w[1].replace(/^\$HOME/, ""))) { b = resolve(b, ac(w[1])); if (yasak(b)) return b; continue; }
    for (const t of w) if (/^\.\.(\/|$)/.test(t)) { const y = yasak(resolve(b, t)); if (y) return y; } }
  return null;
}
const ALAN = /(^|_)(path|paths|file|files|cwd|dir|directory|url|uri)$/i;
export function denetle(inp) {
  const x = inp.tool_input || {}, cwd = inp.cwd || process.cwd();
  for (const k of ["command", "code"]) if (typeof x[k] === "string") { const y = komutYasak(x[k], cwd); if (y) return y; }
  const gez = (o, ad = "") => {
    if (typeof o === "string") { if (!ALAN.test(ad) && !(inp.tool_name === "Glob" && ad === "pattern")) return null;
      const s = o.replace(/^file:\/\//, ""); if (/^https?:/i.test(s)) return null;
      const a = resolve(cwd, ac(s)); let r = a; try { r = realpathSync(a); } catch {} return yasak(a) || yasak(r); }   // kısayol (symlink) ile kaçış da sayılır
    if (Array.isArray(o)) { for (const q of o) { const y = gez(q, ad); if (y) return y; } return null; }
    if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) { if (k === "command" || k === "code") { if (typeof v === "string") { const y = komutYasak(v, cwd); if (y) return y; } continue; } const y = gez(v, k); if (y) return y; }
    return null; };
  return gez(x);
}
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("klasor-kilidi.mjs")) {
  let inp; try { inp = JSON.parse(readFileSync(0, "utf8")); } catch { process.exit(0); }
  const y = denetle(inp);
  if (y) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny",
    permissionDecisionReason: `📁 KLASÖR KİLİDİ: ${y.replace(H, "~")} yasak. Oturumlar yalnız abd-bot ve bist-bot klasörlerinde çalışır (kullanıcı, 2026-12-20). Başka yoldan deneme; gerekiyorsa kullanıcıya söyle.` } }));
  process.exit(0);
}
