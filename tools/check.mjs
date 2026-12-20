// TEK KOMUT KONTROL (elle ve her push'ta GitHub'da): node tools/check.mjs
// Sözdizimi (tüm .mjs + site betikleri + sw.js) · JSON dosyaları · site/sw sürüm eşitliği · satır ortası // yorum tuzağı · sır sızıntısı.
import { readFileSync, readdirSync, writeFileSync, mkdtempSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { tmpdir } from "node:os";
const R = new URL("..", import.meta.url).pathname, T = mkdtempSync(join(tmpdir(), "chk-"));
let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log("  ✗ " + m); console.log("::error::kontrol: " + String(m).replace(/\n/g, " | ").slice(0, 600)); } };
const syn = (f, label) => { try { execFileSync(process.execPath, ["--check", f], { stdio: "pipe" }); ok(true, label); } catch (e) { ok(false, label + "\n" + String(e.stderr).slice(0, 600)); } };
const DIRS = ["bot", "spot", "options", "research", "core", "data", "universe", "tools", "test"].filter(d => existsSync(R + d));
const mjs = DIRS.flatMap(d => readdirSync(R + d).filter(f => f.endsWith(".mjs")).map(f => d + "/" + f));
for (const f of mjs) syn(R + f, f);
syn(R + "panel/sw.js", "panel/sw.js");
const html = readFileSync(R + "panel/index.html", "utf8");
[...html.matchAll(/<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g)].forEach((m, i) => { const f = join(T, `site.${i}.mjs`); writeFileSync(f, m[1]); syn(f, `panel/index.html betik ${i + 1}`); });
for (const d of DIRS.concat(["panel"])) for (const f of readdirSync(R + d).filter(f => f.endsWith(".json"))) {
  try { JSON.parse(readFileSync(R + d + "/" + f, "utf8")); ok(true, f); } catch (e) { ok(false, `${d}/${f} JSON bozuk: ${e.message}`); }
}
const sw = readFileSync(R + "panel/sw.js", "utf8").match(/eagle-us-panel-(v\d+)/)?.[1], sv = html.match(/const SITE_V = "(v\d+)"/)?.[1];
ok(JSON.parse(readFileSync(R + "panel/version.json", "utf8")).v === sv, `panel/version.json sürümü = SITE_V (${sv}) — farklıysa telefon kendini güncelleyemez`);
ok(sw && sw === sv, `site sürümü (${sv}) = sw önbellek sürümü (${sw}) — farklıysa telefon eski görünümü açar`);
// satır ORTASINA konan // yorumu arkasındaki kodu yutar (BIST'te endeks SAT uyarısı her 15 dk gelmişti)
for (const f of mjs.filter(f => !f.startsWith("test/"))) readFileSync(R + f, "utf8").split("\n").forEach((l, i) => {
  const c = l.replace(/(["'`])(?:\\.|(?!\1).)*\1/g, '""'), k = c.indexOf("//");
  if (k > 0 && c.slice(0, k).trim() && /\/\/ [^\n]*?(\bconst [A-Za-z_$]+ =|\bif \(|\breturn\b [^\s]|\bawait [A-Za-z_$]+\(|, [A-Za-z_$][\w$]* = [^=]|=> \(|\);\s*$)/.test(c.slice(k)) && !/https?:$/.test(c.slice(0, k))) ok(false, `${f}:${i + 1} yorum kodu yutuyor olabilir: ${l.trim().slice(0, 120)}`);
});
// sır sızıntısı: depo herkese açık
const SECRET = /(ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,}|sk-ant-[A-Za-z0-9-]{20,}|\b\d{9,10}:AA[A-Za-z0-9_-]{30,}|PK[A-Z0-9]{18}\b|"d"\s*:\s*"[A-Za-z0-9_-]{43}")/;
for (const f of [...mjs, "panel/index.html", "panel/sw.js", ...readdirSync(R + ".github/workflows").map(x => ".github/workflows/" + x)])
  { const m = readFileSync(R + f, "utf8").match(SECRET); if (m) ok(false, `${f}: sır olabilecek değer (${m[0].slice(0, 8)}…)`); }
// .claude (skill'ler + kancalar artık depoda): kanca sözdizimi, ayar JSON'u, sır + e-posta (kişisel veri) taraması
if (existsSync(R + ".claude")) {
  const walk = d => readdirSync(R + d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? (e.name === "panelprev" || d + "/" + e.name === ".claude/worktrees" ? [] : walk(d + "/" + e.name)) : [d + "/" + e.name]));
  const cf = walk(".claude").filter(f => !/launch\.json$|serve\.mjs$|settings\.local\.json$/.test(f));
  cf.filter(f => f.endsWith(".mjs")).forEach(f => syn(R + f, f));
  cf.filter(f => f.endsWith(".json")).forEach(f => { try { JSON.parse(readFileSync(R + f, "utf8")); ok(true, f); } catch (e) { ok(false, `${f} JSON bozuk: ${e.message}`); } });
  for (const f of [...cf, "CLAUDE.md", "AGENTS.md", "PROJECT.md"].filter(f => existsSync(R + f))) { const t = readFileSync(R + f, "utf8"), m = t.match(SECRET), em = t.match(/[\w.+-]+@(?!anthropic\.com)[\w-]+\.[a-z]{2,}/i);
    if (m) ok(false, `${f}: sır olabilecek değer (${m[0].slice(0, 8)}…)`); if (em) ok(false, `${f}: e-posta adresi (depo açık — kişisel veri yazma)`); }
}
// 🔒 KULLANICI KİLİTLERİ (.claude/kilit.json): yazı tipi (The New Money) · simge/logo dosyaları + üst başlık kartal logosu · yasak emoji.
// Kullanıcı AÇIKÇA istemeden değişmez; onaylı değişiklikte kilit.json da güncellenir.
ok(/SEKME KİLİDİ[^\n]*\n\s*nav button, \.seg button \{ text-transform: uppercase; letter-spacing: -\.2px; font-weight: 900; \}/.test(html) && /header h1 b \{ font-weight: 900;/.test(html) && !/(nav|\.seg) button\.on \{[^}]*font-weight/.test(html) && !/nav button \{[^}]*letter-spacing: \.\d/.test(html), "🔒 sekme kilidi: sekme başlıkları US IQ yazısıyla aynı olmalı (Mona Sans 900, büyük harf, -0.2px)");
ok(/BAŞLIK KİLİDİ[^\n]*\n\s*h2, \.hz b \{ font-weight: 900; letter-spacing: -\.2px; text-transform: capitalize; \}/.test(html) && /<html lang="tr">/.test(html), "🔒 başlık kilidi: sekme içi başlıklar US IQ yazısıyla aynı + Her Kelime Büyük (lang=tr)");
{ // 📝 METİN DENETİMİ (kullanıcı 12-06): tekrar eden başlık yok · kaynakta TAMAMI BÜYÜK başlık yok (kısaltmalar hariç) · "video" başlıkta yok
  const H = [...html.matchAll(/<h2[^>]*>([^<$]+)/g)].map(m => m[1].trim()).filter(Boolean).concat([...html.matchAll(/block\([^,]+, "[a-z0-9]+", "([^"]+)"/g)].map(m => m[1]));
  const dup = H.filter((x, i) => H.indexOf(x) !== i), OKW = new Set(["NASDAQ", "RUSSELL", "XAUUSD", "XAGUSD", "COMEX", "CALL", "ALPACA"]);
  const caps = H.filter(x => (x.match(/[A-ZÇĞİÖŞÜ]{4,}/g) || []).some(w => !OKW.has(w)));
  ok(!dup.length, `📝 metin denetimi: tekrar eden başlık: ${dup.join(", ")}`);
  ok(!caps.length, `📝 metin denetimi: tamamı büyük başlık (Her Kelime Büyük yaz): ${caps.join(", ")}`);
  ok(!H.some(x => /video/i.test(x)), "📝 metin denetimi: başlıkta \"video\" olmaz (Trade Motoru Eğitimi Kuralları)");
}
if (existsSync(R + ".claude/kilit.json")) {
  const K = JSON.parse(readFileSync(R + ".claude/kilit.json", "utf8")), { createHash } = await import("node:crypto");
  ok(html.includes(K.font.link) && html.includes(K.font.body) && /YAZI TİPİ KİLİDİ/.test(html), "🔒 yazı tipi kilidi: Mona Sans (The New Money) bağlantısı/gövde yazı tipi değişmiş — kullanıcı istemeden değiştirme");
  for (const [f, h] of Object.entries(K.simge.dosyalar)) ok(existsSync(R + "panel/" + f) && createHash("sha256").update(readFileSync(R + "panel/" + f)).digest("hex").slice(0, 16) === h, `🔒 simge kilidi: panel/${f} değişmiş — kartallı ABD bayraklı simge kullanıcı istemeden değişmez`);
  ok(html.includes(K.simge.baslik), "🔒 simge kilidi: üst başlıkta kartal logosu (logo.png) yok");
  const files = [...mjs.filter(f => !f.startsWith("test/")), "panel/index.html", "panel/sw.js"];
  for (const e of K.yasak_emoji) for (const f of files) if (readFileSync(R + f, "utf8").includes(e)) ok(false, `🔒 yasak emoji ${e}: ${f} (${K.yasak_not})`);
}
// ♟ yalnız ALIM: sıfır toplam katmanı ve opsiyon motoru satış/yazma önermez
for (const f of ["options/zerosum.mjs", "bot/optbest.mjs"].filter(f => existsSync(R + f))) {
  const code = readFileSync(R + f, "utf8").split("\n").filter(l => !l.trim().startsWith("//")).join("\n");
  ok(!/side: "sell"|opsiyon sat(ışı|)\b|PUT SAT|CALL SAT|yaz(ar|ma)k\b|credit spread|naked/i.test(code), `♟ ${f}: yalnız ALIM kuralı — satış/yazma önerisi olamaz`);
}
{ const e = readFileSync(R + "options/engine.mjs", "utf8");                       // 🔒 yalnız ALIM kilidi: ayarla kapatılamaz + koşulsuz çalışma anı reddi
  ok(!/OPT_LONG_ONLY/.test(e.split("\n").filter(l => !l.trim().startsWith("//")).join("\n")) && /LONG_ONLY: true,/.test(e), "🔒 options/engine.mjs: yalnız ALIM ortam değişkeniyle kapatılamaz (LONG_ONLY: true)");
  ok(/\n  for \(let k = pre\.length - 1; k >= 0; k--\) if \(pre\[k\]\.legs\.some\(l => l\.side < 0\)\)/.test(e), "🔒 options/engine.mjs: satış bacağı koşulsuz reddedilmeli"); }
for (const f of ["bot/paper.mjs", "bot/aimpaper.mjs"]) ok(!/side, type: "market"[^\n]*"sell"|order\([^\n]*"sell"/.test(readFileSync(R + f, "utf8")), `🚫 ${f}: satış yalnız safeSell ile (açığa satış yok)`);
console.log(fail ? `\n❌ ${fail}/${n} BAŞARISIZ` : `\n✅ KONTROL GEÇTİ (${n} madde)`);
process.exit(fail ? 1 : 0);
