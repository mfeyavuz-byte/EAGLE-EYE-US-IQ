// 🛡 DIŞ KOD KİLİDİ (PreToolUse: Edit · Write · MultiEdit · NotebookEdit · Bash · context-mode çalıştırıcıları)
//   bist-bot, abd-bot, kriptopara-bot'ta BİREBİR aynı dosya (2026-12-12). Kullanıcı: "kötü niyetli ajanların Mac'te, kodda, motorda hiçbir yerde işi yok; gerekirse sen dahil".
//   YASAK: internetten indirileni PROGRAM olarak çalıştırmak (curl … | sh, bash <(curl …), sh -c "$(curl …)").
//   SORULUR: paket kurmak · dış depo/kod dosyası indirmek · indirilen kodu içe aktarmak · Mac'e kalıcı kurulum (başlangıç öğesi, cron, kabuk profili, sudo)
//            · .env/gizli anahtar okumak, anahtarı dışarı göndermek (gerçek işlem uçları: Alpaca canlı, Binance) · bu kilidi, ayarları, iş akışlarını değiştirmek.
//   SERBEST: her türlü okuma (cat, grep, git log, Read), proje kodunu düzenlemek, veri (JSON/CSV/fiyat) indirmek, indirilen veriyi kendi betiğine akıtmak,
//            .env'i --env-file ile kullanmak, .env.example. Codex ve Gemini bu kancayı çalıştırmaz: AGENTS.md'deki aynı kurala uyar.
//   🗂 İNDİRME KAYDI: dış kod indirildiğinde hedef ~/.cache/dis-kod/indirilen.json'a yazılır; o kodu DOLAYLI çalıştıran/yükleyen komut da sorulur
//      (betiğe klasör argümanı, cd + yorumlayıcı, sys.path '.', betiğin içinde o yol). Silinen klasör kayıttan düşer.
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from "node:fs";
import { dirname, resolve, basename } from "node:path";
let inp = {}; try { inp = JSON.parse(readFileSync(0, "utf8")); } catch { process.exit(0); }
const t = inp.tool_name || "", x = inp.tool_input || {}, path = String(x.file_path || x.notebook_path || "");
const CTX = /^mcp__plugin_context-mode/.test(t), RUN = t === "Bash" || CTX;
const cmd = t === "Bash" ? String(x.command || "")
  : !CTX ? ""
  : Array.isArray(x.commands) ? x.commands.map(c => String(c?.command || c || "")).join("\n")
  : typeof x.code === "string" ? x.code : JSON.stringify(x);
const KABUK = t === "Bash" || (CTX && (Array.isArray(x.commands) || /^(shell|bash|sh|zsh)$/i.test(String(x.language || ""))));
/* Python/JS kodunda kabuk kuralları yalnız komut ÇALIŞTIRAN çağrılara uygulanır (subprocess, os.system, execSync…); koddaki düz metin/desen okuma sayılır. Dosya yazma kuralları tüm koda uygulanır. */
const sh = KABUK ? cmd : (cmd.match(/(subprocess\.\w+|os\.(system|popen|exec\w*)|\bexec(Sync|File|FileSync)?|\bspawn(Sync)?|check_output|\$`)\s*\(?[^\n]*/g) || []).join("\n");
const out = (d, r) => { console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: d, permissionDecisionReason: r } })); process.exit(0); };
const EDIT = ["Edit", "Write", "MultiEdit", "NotebookEdit"].includes(t);

const INTERP = "(?:sh|bash|zsh|dash|ksh|fish|python[0-9.]*|node|deno|bun|ruby|perl|php|osascript|eval|source)";
const KORUNAN = /\.claude\/(hooks\/|settings(\.local)?\.json)|\.github\/workflows\/|\.git\/hooks\/|\.git\/config\b/;
const KALICI = /Library\/(LaunchAgents|LaunchDaemons|StartupItems)|\/etc\/(periodic|crontab|sudoers|hosts)\b|(^|[\s"'\/~])\.(zshrc|zprofile|zshenv|zlogin|bashrc|bash_profile|profile)\b|\.ssh\/(authorized_keys|config)\b/;
const YAZ = /(^|[^0-9&])>(?!&)|\btee\b|\bcp\b|\bmv\b|\bln\s|\brm\b|\bsed\s+(-\w*\s+)*-i|\bperl\s+-\w*i|\bchmod\b|\bchown\b|\btouch\b|\btruncate\b|\binstall\s+-|writeFileSync|appendFileSync|createWriteStream|rmSync|unlinkSync|renameSync|copyFileSync|write_text|write_bytes|\.write\(|open\([^)]*['"][wax]\+?b?['"]|shutil\.|os\.(remove|rename|replace|unlink)/;
const SIR = /\bsecurity\s+(find-\w+-password|dump-keychain|export)\b|\bgh\s+auth\s+token\b|\.config\/gh\/hosts|Library\/Keychains|\.ssh\/id_|\.aws\/credentials|\.netrc\b|\.npmrc\b|\.pypirc\b|\.docker\/config\.json|(Cookies|Login Data|Local State)\b[^\n]*(Chrome|Safari|Firefox|Brave|Edge|Arc)|\becho\b[^\n|;&]*\$\{?\w*(TOKEN|SECRET|PASS(WORD)?|API_?KEY|PRIVATE)\w*|\b(cat|less|more|head|tail|bat|strings|xxd|od|grep|rg|awk|sed|cut|sort|cp|scp|base64|open|source)\b[^\n|;&]*(^|[\s"'\/=])\.env(?!\.(example|sample|template|dist)\b)(\.\w+)?(?![\w-])/i;
const YERLI = /^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)(:\d+)?$/;
/* anahtarın gitmesi olağan adresler · gerçek para uçları (api.alpaca.markets, api.binance.com) BİLEREK dışarıda: oraya anahtar gönderimi sorulur */
const GUVENLI = /^(api\.github\.com|uploads\.github\.com|gist\.githubusercontent\.com|api\.telegram\.org|api\.x\.ai|generativelanguage\.googleapis\.com|web\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|paper-api\.alpaca\.markets|data\.alpaca\.markets|finnhub\.io|financialmodelingprep\.com|ntfy\.sh)$/;
const KOD_UZ = "(?:py|pyc|pyz|whl|egg|js|mjs|cjs|ts|tsx|jsx|sh|bash|zsh|command|rb|pl|php|lua|jar|so|dylib|bin|exe|app|pkg|dmg|zip|tar|tgz|gz|bz2|xz|7z|ipynb)";

if (RUN) {
  /* YASAK: yalnız indirilen PROGRAM olarak çalışırsa ("| sh", "| python3", "| bash -s"). Veri kendi betiğine akıyorsa serbest: "| node tools/x.mjs", "| python3 -m json.tool", "| node -e …" */
  const pipeRun = [...sh.matchAll(new RegExp(`\\b(curl|wget|fetch|http|aria2c)\\b[^\\n;&]*?(?<!\\\\)\\|\\s*(?:sudo\\s+)?(${INTERP})\\b([^\\n|;&]*)`, "g"))].some(m => {
    const rest = KABUK ? m[3] : m[3].split(/['"`]/)[0];
    if (/<<|\s(-e|-c|-p|--eval|--print)\b/.test(rest)) return false;
    if (/^(eval|source)$/.test(m[2])) return true;
    const tok = rest.trim().split(/\s+/).filter(Boolean);
    return tok.includes("-s") || tok.includes("-") || !tok.some(a => !a.startsWith("-")); });
  /* "bash <(curl …)", "sh -c "$(curl …)"", "eval "$(curl …)"" yasak; "node x.mjs "$(curl …)"" (veri argümanı) serbest */
  const subRun = /(^|[\s;&|(])(sh|bash|zsh|dash|ksh|fish|source|\.)\s+<\(\s*(curl|wget)\b|\b(sh|bash|zsh|dash|ksh|fish|python[0-9.]*|node|deno|ruby|perl|php|osascript)\s+(-\w+\s+)*-(c|e)\s+["']?(\$\(|`)\s*(curl|wget)\b|\beval\s+["']?(\$\(|`)\s*(curl|wget)\b/.test(sh);
  if (pipeRun || subRun) out("deny", "🛡 Dış kod kilidi: internetten indirileni doğrudan PROGRAM olarak çalıştırmak YASAK (curl … | sh, bash <(curl …)). Önce indirip metin olarak oku, kullanıcıya göster.");

  const sor = [], PARCA = cmd.split(/;|&&|\|\||\n|(?<!\\)\|/);   /* komut parçaları: yazma ile korunan yol aynı parçada olmalı */
  /* parçanın başındaki önekleri at (VAR=..., sudo, time, cd …, subshell) → asıl komut başta kalır; metin içinde geçen "pip install" okuma sayılır */
  const BAS = s => s.replace(/^\s*[({`]*\s*(\$\(\s*)?((\w+=\S*|sudo|time|nohup|exec|command|builtin|then|do|else|xargs(\s+-\S+)*)\s+)*/, "");
  const KOMUT = re => KABUK ? PARCA.some(s => re.test(BAS(s))) : new RegExp(re.source.replace(/(^|\|)\^/g, "$1\\b")).test(sh);
  /* paket kurmak */
  if (KOMUT(/^(pip[0-9.]*|pipx|uv\s+pip|uv\s+tool|python[0-9.]*\s+-m\s+pip|conda|mamba)\s+install\b|^uv\s+add\b|^(npm|pnpm|yarn|bun)\s+(i|install|add|ci)\b|^(npx|bunx|pnpx)\s+\S|^(pnpm|yarn)\s+dlx\b|^(brew|gem|cargo|go)\s+install\b|^brew\s+(tap|reinstall|upgrade)\b|^softwareupdate\s+-i|^installer\s+-pkg\b|^hdiutil\s+attach\b/))
    sor.push("paket/program KURULACAK (pip, npm, npx, brew…). Kaynağı ve neden gerektiği kullanıcıya söylendi mi?");
  /* dış depo ya da kod dosyası indirmek (kullanıcının kendi GitHub hesabı muaf) */
  const kodIn = new RegExp(`\\b(curl|wget)\\b[^\\n;&|]*((-o|--output)\\s*\\S*\\.${KOD_UZ}\\b|>\\s*\\S*\\.${KOD_UZ}\\b|-O\\b[^\\n;&|]*https?:\\/\\/\\S+\\.${KOD_UZ}\\b)|\\bwget\\b[^\\n;&|]*https?:\\/\\/\\S+\\.${KOD_UZ}(\\?|["'\\s]|$)`);
  const klon = /^(git|gh\s+repo)\s+clone\b|^git\s+(submodule\s+add|remote\s+add)\b|^svn\s+(co|checkout|export)\b|^(npx\s+)?degit\b/;
  if ((KABUK ? PARCA.some(s => !/github\.com[:\/]mfeyavuz-byte\//.test(s) && klon.test(BAS(s))) : KOMUT(klon) && !/github\.com[:\/]mfeyavuz-byte\//.test(sh)) || kodIn.test(sh))
    sor.push("bu depo dışından KOD/DEPO indirilecek. Yalnız okunacak mı, çalıştırılacak mı? Kullanıcı onayı gerekir.");
  /* indirilen kodu içe aktarmak */
  if (/(sys\.path\.(insert|append)|PYTHONPATH=|NODE_PATH=|site\.addsitedir|--import\s|--require\s)[^\n]*(\/tmp\/|\/private\/(tmp|var)\/|scratchpad|Downloads|\.cache\/)/.test(cmd))
    sor.push("geçici/indirme klasöründen kod İÇE AKTARILACAK (import). Dış kodsa önce kullanıcıya sorulur.");
  /* Mac'e kalıcı kurulum */
  if (PARCA.some(s => KALICI.test(s) && YAZ.test(s)) || (KABUK ? /(^|\n|[;&|(]\s*)\s*sudo\s/ : /\bsudo\b/).test(sh) || KOMUT(/^launchctl\s+(load|bootstrap|submit|enable|kickstart)\b|^crontab\s+(?!-l\b)\S|^defaults\s+write\b|^spctl\s+--master|^xattr\s+-[a-z]*d[^\n]*quarantine|^csrutil\b|^chflags\b/) || /\bosascript\b[^\n]*login item/i.test(sh))
    sor.push("Mac'e KALICI değişiklik (başlangıç öğesi, cron, kabuk profili, sudo, karantina/sistem ayarı). Kullanıcı onayı gerekir.");
  /* gizli anahtar okumak */
  if (SIR.test(cmd) || KOMUT(/^printenv\b|^env\s*$/)) sor.push("GİZLİ ANAHTAR/oturum bilgisi okunacak (.env, Keychain, gh token, ssh, tarayıcı çerezi, ortam değişkeni). Kullanıcı onayı gerekir.");
  /* dışarı dosya ya da anahtar göndermek */
  for (const seg of sh.split(/;|&&|\|\||\n/)) {
    if (!/\b(curl|wget|http)\b/.test(seg)) continue;
    const hosts = [...seg.matchAll(/https?:\/\/([^\/\s'"?#]+)/g)].map(m => m[1].toLowerCase());
    const dis = hosts.filter(h => !YERLI.test(h));
    if (!dis.length) continue;
    const dosya = /(--data(-binary|-urlencode|-raw)?|-d)\s*['"]?@(?!-)|-F\s*['"]?[^=\s]+=[<@]|(-T|--upload-file)\s/.test(seg);
    const sirGonder = /\$\{?\w*(TOKEN|SECRET|PASS(WORD)?|API_?KEY|PRIVATE)\w*/i.test(seg) && dis.some(h => !GUVENLI.test(h));
    if (dosya || sirGonder) { sor.push(`dışarıya (${dis.join(", ")}) ${dosya ? "DOSYA" : "ANAHTAR"} gönderilecek. Kullanıcı onayı gerekir.`); break; }
  }
  /* kilidi, ayarları, iş akışlarını değiştirmek */
  if (PARCA.some(s => KORUNAN.test(s) && YAZ.test(s)) || KOMUT(/^git\s+config\b[^\n]*hooksPath/) || /(^|\s)--no-verify\b/.test(sh))
    sor.push("KİLİT/ayar/iş akışı dosyası değişecek (.claude/hooks, .claude/settings, .github/workflows, git kancaları). Yalnız kullanıcı onayıyla.");
  /* 🗂 indirme kaydı + dolaylı yükleme */
  try { const d = dolayli(PARCA, BAS); if (d) sor.push(d); } catch {}
  if (sor.length) out("ask", "🛡 Dış kod kilidi: " + sor.join(" · "));
}
function dolayli(PARCA, BAS) {
  const HOME = process.env.HOME || "", DEPO = process.env.CLAUDE_PROJECT_DIR || "", KAYIT = process.env.DIS_KOD_KAYIT || HOME + "/.cache/dis-kod/indirilen.json";
  let kayit = []; try { kayit = JSON.parse(readFileSync(KAYIT, "utf8")).filter(r => r && r.p && existsSync(r.p)); } catch {}
  const VAR = {}; for (const m of sh.matchAll(/(?:^|[\s;&(])([A-Za-z_]\w*)=("([^"]*)"|'([^']*)'|([^\s;&|]*))/g)) VAR[m[1]] = m[3] ?? m[4] ?? m[5] ?? "";
  const coz = (p, cwd) => { p = String(p).replace(/^["']|["']$/g, "").replace(/\$\{?(\w+)\}?/g, (a, n) => n in VAR ? VAR[n] : n === "HOME" ? HOME : a).replace(/^~(?=\/|$)/, HOME); return /[$`*?]/.test(p) || !p ? null : resolve(cwd, p); };
  const kok = p => !p || p === "/" || p === HOME || /^\/(private\/)?(tmp|var)$/.test(p) || basename(p) === "scratchpad" || (DEPO && (p === DEPO || DEPO.startsWith(p + "/")));
  const yeni = [], bak = [], kodDosya = new RegExp(`\\.${KOD_UZ}$`);
  let cwd = inp.cwd || DEPO || process.cwd();
  const islem = (s, c) => {
    const s0 = BAS(s).trim(), cd = s0.match(/^cd\s+(\S+)/); if (cd) { const r = coz(cd[1], c); return r || c; }
    if (/^(curl|wget)\b/.test(s0) && !/github\.com[:\/]mfeyavuz-byte\//.test(s0)) {
      for (const m of s0.matchAll(/(?:\s-o|\s--output)\s*(\S+)/g)) { const ham = m[1].replace(/^["']|["']$/g, ""); if (!kodDosya.test(ham)) continue;
        const r = coz(ham, c); if (r) yeni.push({ p: r, dir: false }); else { const d = coz(ham.includes("/") ? ham.slice(0, ham.lastIndexOf("/")) : ".", c); if (d && !kok(d)) yeni.push({ p: d, dir: true }); } }
      const u = s0.match(/^wget\b(?![^\n]*\s-O)[^\n]*https?:\/\/\S+\/([^\/\s?'"]+)/); if (u && kodDosya.test(u[1])) yeni.push({ p: resolve(c, u[1]), dir: false });
    }
    const k = s0.match(/^(?:git|gh\s+repo)\s+clone\s+(.*)$/); if (k && !/github\.com[:\/]mfeyavuz-byte\//.test(s0)) {
      const a = k[1].split(/\s+/).filter(x => x && !x.startsWith("-")); if (a[0]) { const r = coz(a[1] || basename(a[0]).replace(/\.git$/, ""), c); if (r && !kok(r)) yeni.push({ p: r, dir: true }); } }
    if (/^(python[0-9.]*|node|deno|bun|ruby|perl|php|bash|sh|zsh)\b/.test(s0)) { bak.push({ p: c, cwd: true }); for (const a of s0.split(/\s+/).slice(1)) if (a && !a.startsWith("-") && !/^["'].*[;(=]/.test(a)) { const r = coz(a, c); if (r) bak.push({ p: r }); } }
    return c;
  };
  if (KABUK) for (const s of PARCA) cwd = islem(s, cwd);
  for (const m of cmd.matchAll(/sys\.path\.(?:insert|append)\(\s*(?:\d+\s*,\s*)?(?:r?["']([^"']+)["'])/g)) { const r = coz(m[1], cwd); if (r) bak.push({ p: r, yol: true }); }
  for (const m of cmd.matchAll(/\b(?:PYTHONPATH|NODE_PATH)=["']?([^\s"';&|]+)/g)) for (const q of m[1].split(":")) { const r = coz(q, cwd); if (r) bak.push({ p: r, yol: true }); }
  const tum = [...kayit, ...yeni];
  if (yeni.length) { try { const birlesik = [...kayit.filter(r => !yeni.some(y => y.p === r.p)), ...yeni.map(y => ({ ...y, t: new Date().toISOString() }))].slice(-300); mkdirSync(dirname(KAYIT), { recursive: true }); writeFileSync(KAYIT, JSON.stringify(birlesik, null, 1)); } catch {} }
  if (!tum.length) return "";
  const vur = p => tum.find(r => { const D = r.dir ? r.p : dirname(r.p); return p === r.p || p === D || p.startsWith(D + "/") || (p === dirname(D) && !kok(p)); });
  for (const b of bak) {
    if (b.cwd && !(KABUK && /\b(python[0-9.]*\s+(-\w+\s+)*-(c|m)\b|node\s+(-\w+\s+)*-(e|p)\b|sys\.path|require\(\s*['"]\.|import\s)/.test(sh))) continue;   /* çalışma klasörü yalnız oradan içe aktarılabiliyorsa sayılır */
    const h = vur(b.p); if (h) return `İNDİRİLMİŞ KOD yüklenecek/çalıştırılacak (${h.p.split("/").slice(-3).join("/")}). Dış kod: kullanıcı onayı gerekir.`;
    if (!b.cwd && !b.yol && /\.(py|mjs|js|cjs|sh|rb|pl)$/.test(b.p)) { try { if (statSync(b.p).size < 400e3) { const icerik = readFileSync(b.p, "utf8"); const r = tum.find(r => { const D = r.dir ? r.p : dirname(r.p); return icerik.includes(kok(dirname(D)) ? D : dirname(D)); }); if (r) return `betik (${basename(b.p)}) İNDİRİLMİŞ KODU yüklüyor (${r.p.split("/").slice(-3).join("/")}). Dış kod: kullanıcı onayı gerekir.`; } } catch {} }
  }
  return "";
}
if (EDIT) {
  if (KORUNAN.test(path)) out("ask", "🛡 Dış kod kilidi: KİLİT/ayar/iş akışı dosyası değişecek (" + path.split("/").slice(-3).join("/") + "). Yalnız kullanıcı onayıyla.");
  if (KALICI.test(path)) out("ask", "🛡 Dış kod kilidi: Mac'e KALICI değişiklik (" + path.split("/").slice(-2).join("/") + "). Kullanıcı onayı gerekir.");
  if (/(^|\/)\.env(\.\w+)?$/.test(path) && !/\.env\.(example|sample|template|dist)$/.test(path)) out("ask", "🛡 Dış kod kilidi: .env (gizli anahtarlar) değişecek. Kullanıcı onayı gerekir.");
}
process.exit(0);
