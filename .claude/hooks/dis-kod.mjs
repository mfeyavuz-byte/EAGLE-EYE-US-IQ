// 🛡 DIŞ KOD KİLİDİ (PreToolUse: Edit · Write · MultiEdit · NotebookEdit · Bash · context-mode çalıştırıcıları) · bist-bot kilit.mjs ile aynı kurallar (2026-12-12)
//   Kullanıcı: "kötü niyetli ajanların Mac'te, kodda, motorda hiçbir yerde işi yok; gerekirse sen dahil".
//   İndirileni doğrudan çalıştırmak (curl … | sh) YASAK. Paket kurmak, dış depo/kod dosyası indirmek, indirilen kodu içe aktarmak,
//   Mac'e kalıcı kurulum (başlangıç öğesi, cron, kabuk profili, sudo), gizli anahtar/.env okumak ya da dışarı göndermek
//   (gerçek işlem uçları: Alpaca canlı, Binance dahil) ve bu kilidi, ayarları, iş akışlarını değiştirmek kullanıcıya SORULUR.
//   Veri (JSON/CSV/fiyat) indirmek, indirileni metin olarak okumak, .env'i --env-file ile kullanmak serbest.
import { readFileSync } from "node:fs";
let inp = {}; try { inp = JSON.parse(readFileSync(0, "utf8")); } catch { process.exit(0); }
const t = inp.tool_name || "", x = inp.tool_input || {}, path = String(x.file_path || x.notebook_path || "");
const RUN = t === "Bash" || /^mcp__plugin_context-mode/.test(t);
const cmd = t === "Bash" ? String(x.command || "") : RUN ? (typeof x.code === "string" ? x.code : JSON.stringify(x)) : "";
const out = (d, r) => { console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: d, permissionDecisionReason: r } })); process.exit(0); };
const EDIT = ["Edit", "Write", "MultiEdit", "NotebookEdit"].includes(t);

const INTERP = "(?:sh|bash|zsh|dash|ksh|fish|python[0-9.]*|node|deno|bun|ruby|perl|php|osascript|eval|source)";
const KORUNAN = /\.claude\/(hooks\/|settings(\.local)?\.json)|\.github\/workflows\/|\.git\/hooks\/|\.git\/config\b/;
const KALICI = /Library\/(LaunchAgents|LaunchDaemons|StartupItems)|\/etc\/(periodic|crontab|sudoers|hosts)\b|(^|[\s"'\/~])\.(zshrc|zprofile|zshenv|zlogin|bashrc|bash_profile|profile)\b|\.ssh\/(authorized_keys|config)\b/;
const YAZ = /(^|[^0-9&])>(?!&)|\btee\b|\bcp\b|\bmv\b|\bln\s|\brm\b|\bsed\s+(-\w*\s+)*-i|\bperl\s+-\w*i|\bchmod\b|\bchown\b|\btouch\b|\btruncate\b|\binstall\s+-|writeFileSync|appendFileSync|createWriteStream|rmSync|unlinkSync|renameSync|copyFileSync|write_text|write_bytes|\.write\(|open\([^)]*['"][wax]\+?b?['"]|shutil\.|os\.(remove|rename|replace|unlink)/;
const SIR = /\bsecurity\s+(find-\w+-password|dump-keychain|export)\b|\bgh\s+auth\s+token\b|\.config\/gh\/hosts|Library\/Keychains|\.ssh\/id_|\.aws\/credentials|\.netrc\b|\.npmrc\b|\.pypirc\b|\.docker\/config\.json|(Cookies|Login Data|Local State)\b[^\n]*(Chrome|Safari|Firefox|Brave|Edge|Arc)|\bprintenv\b|(^|[;&|]\s*)env\s*($|[;&|])|\becho\b[^\n|;&]*\$\{?\w*(TOKEN|SECRET|PASS(WORD)?|API_?KEY|PRIVATE)\w*|\b(cat|less|more|head|tail|bat|strings|xxd|od|grep|rg|awk|sed|cut|sort|cp|scp|base64|open|source)\b[^\n|;&]*(^|[\s"'\/=])\.env(\.\w+)?(?![\w-])/i;
const YERLI = /^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)(:\d+)?$/;
/* anahtarın gitmesi olağan adresler · gerçek para uçları (api.alpaca.markets, api.binance.com) BİLEREK dışarıda: oraya anahtar gönderimi sorulur */
const GUVENLI = /^(api\.github\.com|uploads\.github\.com|gist\.githubusercontent\.com|api\.telegram\.org|api\.x\.ai|generativelanguage\.googleapis\.com|web\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|paper-api\.alpaca\.markets|data\.alpaca\.markets|finnhub\.io|financialmodelingprep\.com|ntfy\.sh)$/;
const KOD_UZ = "(?:py|pyc|pyz|whl|egg|js|mjs|cjs|ts|tsx|jsx|sh|bash|zsh|command|rb|pl|php|lua|jar|so|dylib|bin|exe|app|pkg|dmg|zip|tar|tgz|gz|bz2|xz|7z|ipynb)";

if (RUN) {
  /* YASAK: indirileni doğrudan çalıştırmak */
  const pipeRun = new RegExp(`\\b(curl|wget|fetch|http|aria2c)\\b[^\\n;&]*(?<!\\\\)\\|\\s*(sudo\\s+)?${INTERP}\\b(?![^\\n|;&]*(\\s-e\\b|\\s-c\\b|\\s-p\\b|\\s--eval\\b|<<))`);
  const subRun = new RegExp(`\\b${INTERP}\\b[^\\n;&|]*(<\\(|\\$\\(|\`)\\s*(curl|wget)\\b`);
  if (pipeRun.test(cmd) || subRun.test(cmd)) out("deny", "🛡 Dış kod kilidi: internetten indirileni doğrudan çalıştırmak (curl … | sh, bash <(curl …)) YASAK. Kod önce indirilip metin olarak okunur, kullanıcıya gösterilir.");

  const sor = [], PARCA = cmd.split(/;|&&|\|\||\n|(?<!\\)\|/);   /* yazma işlemi ile korunan yol aynı komut parçasında olmalı */
  /* paket kurmak */
  if (/\b(pip[0-9.]*|pipx|uv\s+pip|uv\s+tool|python[0-9.]*\s+-m\s+pip|conda|mamba)\s+install\b|\buv\s+add\b|\b(npm|pnpm|yarn|bun)\s+(i|install|add|ci)\b|\b(npx|bunx|pnpx)\s+\S|\bpnpm\s+dlx\b|\byarn\s+dlx\b|\b(brew|gem|cargo|go)\s+install\b|\bbrew\s+(tap|reinstall|upgrade)\b|\bsoftwareupdate\s+-i|\binstaller\s+-pkg\b|\bhdiutil\s+attach\b/.test(cmd))
    sor.push("paket/program KURULACAK (pip, npm, npx, brew…). Kaynağı ve neden gerektiği kullanıcıya söylendi mi?");
  /* dış depo ya da kod dosyası indirmek (kullanıcının kendi GitHub hesabı muaf) */
  const kodIn = new RegExp(`\\b(curl|wget)\\b[^\\n;&|]*((-o|--output)\\s*\\S*\\.${KOD_UZ}\\b|>\\s*\\S*\\.${KOD_UZ}\\b|-O\\b[^\\n;&|]*https?:\\/\\/\\S+\\.${KOD_UZ}\\b)|\\bwget\\b[^\\n;&|]*https?:\\/\\/\\S+\\.${KOD_UZ}(\\?|["'\\s]|$)`);
  if (PARCA.some(s => !/github\.com[:\/]mfeyavuz-byte\//.test(s) && /\b(git|gh\s+repo)\s+clone\b|\bgit\s+(submodule\s+add|remote\s+add)\b|\bsvn\s+(co|checkout|export)\b|\bdegit\b/.test(s)) || kodIn.test(cmd))
    sor.push("bu depo dışından KOD/DEPO indirilecek. Yalnız okunacak mı, çalıştırılacak mı? Kullanıcı onayı gerekir.");
  /* indirilen kodu içe aktarmak */
  if (/(sys\.path\.(insert|append)|PYTHONPATH=|NODE_PATH=|site\.addsitedir|--import\s|--require\s)[^\n]*(\/tmp\/|\/private\/(tmp|var)\/|scratchpad|Downloads|\.cache\/)/.test(cmd))
    sor.push("geçici/indirme klasöründen kod İÇE AKTARILACAK (import). Dış kodsa önce kullanıcıya sorulur.");
  /* Mac'e kalıcı kurulum */
  if (PARCA.some(s => KALICI.test(s) && YAZ.test(s)) || /\blaunchctl\s+(load|bootstrap|submit|enable|kickstart)\b|\bcrontab\s+(?!-l\b)\S|\bsudo\b|\bdefaults\s+write\b|\bosascript\b[^\n]*login item|\bspctl\s+--master|\bxattr\s+-[a-z]*d[^\n]*quarantine|\bcsrutil\b|\bchflags\b/.test(cmd))
    sor.push("Mac'e KALICI değişiklik (başlangıç öğesi, cron, kabuk profili, sudo, karantina/sistem ayarı). Kullanıcı onayı gerekir.");
  /* gizli anahtar okumak */
  if (SIR.test(cmd)) sor.push("GİZLİ ANAHTAR/oturum bilgisi okunacak (.env, Keychain, gh token, ssh, tarayıcı çerezi, ortam değişkeni). Kullanıcı onayı gerekir.");
  /* dışarı dosya ya da anahtar göndermek */
  for (const seg of cmd.split(/;|&&|\|\||\n/)) {
    if (!/\b(curl|wget|http)\b/.test(seg)) continue;
    const hosts = [...seg.matchAll(/https?:\/\/([^\/\s'"?#]+)/g)].map(m => m[1].toLowerCase());
    const dis = hosts.filter(h => !YERLI.test(h));
    if (!dis.length) continue;
    const dosya = /(--data(-binary|-urlencode|-raw)?|-d)\s*['"]?@(?!-)|-F\s*['"]?[^=\s]+=[<@]|(-T|--upload-file)\s/.test(seg);
    const sirGonder = /\$\{?\w*(TOKEN|SECRET|PASS(WORD)?|API_?KEY|PRIVATE)\w*/i.test(seg) && dis.some(h => !GUVENLI.test(h));
    if (dosya || sirGonder) { sor.push(`dışarıya (${dis.join(", ")}) ${dosya ? "DOSYA" : "ANAHTAR"} gönderilecek. Kullanıcı onayı gerekir.`); break; }
  }
  /* kilidi, ayarları, iş akışlarını değiştirmek */
  if (PARCA.some(s => KORUNAN.test(s) && YAZ.test(s)) || /\bgit\s+config\b[^\n]*hooksPath|--no-verify\b/.test(cmd))
    sor.push("KİLİT/ayar/iş akışı dosyası değişecek (.claude/hooks, .claude/settings, .github/workflows, git kancaları). Yalnız kullanıcı onayıyla.");
  if (sor.length) out("ask", "🛡 Dış kod kilidi: " + sor.join(" · "));
}
if (EDIT) {
  if (KORUNAN.test(path)) out("ask", "🛡 Dış kod kilidi: KİLİT/ayar/iş akışı dosyası değişecek (" + path.split("/").slice(-3).join("/") + "). Yalnız kullanıcı onayıyla.");
  if (KALICI.test(path)) out("ask", "🛡 Dış kod kilidi: Mac'e KALICI değişiklik (" + path.split("/").slice(-2).join("/") + "). Kullanıcı onayı gerekir.");
  if (/(^|\/)\.env(\.\w+)?$/.test(path)) out("ask", "🛡 Dış kod kilidi: .env (gizli anahtarlar) değişecek. Kullanıcı onayı gerekir.");
}
process.exit(0);
