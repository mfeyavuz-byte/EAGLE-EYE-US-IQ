#!/usr/bin/env node
// 📋 İSTEK ZİNCİRİ — ORTAK KOD (BIST + ABD birebir aynı; repoya özgü: .claude/istek/ayar.json). Her iş kullanıcının SÖZÜNE bağlı; "yapıldı" = makine kanıtı + KULLANICI onayı.
//  ekle --ozet "…" --kabul "…" [--test "test metni"] [--canli dosya.json:yol] [--kapsam yol|klasör/] [--hassas] [--soz son|ISO] [--soz-proje /yol/başka-proje] [--commit HASH]   (söz tam metni yerel dosyaya)
//  dogrula N [--test|--canli|--kapsam …] [--hassas] · durum N acik|teslim|bilincli|kullanicida|iptal [--not "…"] · teslim N   (eski adlar: ekle-dogrula, kapat, ac)
//  onay N [--soz-proje /yol/başka-proje] → yalnız konuşma kaydında teslimden sonra kullanıcının "#N tamam/onay" mesajı varsa (model kendi onaylayamaz)
//  kontrol "N,M"    → yayinla.sh: bağlanmamış mesaj yok · kabul + doğrulama yolu · KAPSAM (dışı → DISI="gerekçe") · HASSAS bölge yalnız sözü o bölgeyi anan istekle
//  rapor [--hepsi] [--test] [--yaz] [--bu "N"] [--json] · denetim [bugün|dün|YYYY-MM-DD|son N|zincir] · esle ISO N|soru|once · goster N
//  paket [N,M]      → dış denetim dosyası (söz + kabul + değişiklik + kanıt) → Codex/Gemini · aktar → IS-LISTESI ✓ maddeleri "doğrulanmamış" olarak deftere · tur → Stop kancası
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { execSync } from "node:child_process";
import { DURUM, SURUM, norm, kapsamDenetim, hassasSozOk, onayMesaji, gecis, degerle, puan, inKapsam, kabulGecerli, yeniId, eskiDegerle, eskiOzet, sozTemiz } from "./istek-lib.mjs";
const ROOT = new URL("..", import.meta.url).pathname, DIR = ROOT + ".claude/istek/", DEF = DIR + "defter.jsonl", ESL = DIR + "esle.jsonl", SOZ = DIR + "soz.local.jsonl";
const AY = (() => { try { return JSON.parse(readFileSync(DIR + "ayar.json", "utf8")); } catch { return {}; } })();
const PROJ = process.env.HOME + "/.claude/projects/" + ROOT.replace(/\/$/, "").replace(/[^A-Za-z0-9]/g, "-") + "/";
const sh = c => { try { return execSync(c, { cwd: ROOT, stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64e6 }).toString().trimEnd(); } catch { return null; } };   /* trimEnd: porcelain satır başı boşluğu anlamlı (" M yol") */
const A = process.argv.slice(2), cmd = A[0], opt = k => A.flatMap((x, i) => (x === k && A[i + 1] != null ? [A[i + 1]] : [])), has = k => A.includes(k);
const load = f => (existsSync(f) ? readFileSync(f, "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l)) : []);
const defter = () => load(DEF).map(norm), save = L => { mkdirSync(DIR, { recursive: true }); writeFileSync(DEF, L.map(x => JSON.stringify(x)).join("\n") + "\n"); };
const get = (L, id) => { const x = L.find(y => y.id === +String(id).replace("#", "")); if (!x) { console.error(`❌ #${id} defterde yok`); process.exit(1); } return x; };
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" }), gun = ts => new Date(ts).toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
const ids = s => String(s || "").split(/[ ,]+/).filter(Boolean).map(x => +x.replace("#", "")).filter(Number.isFinite), uniq = a => [...new Set(a)];
const digerDefterler = () => (sh("git worktree list --porcelain") || "").split("\n").filter(l => l.startsWith("worktree ")).map(l => l.slice(9) + "/.claude/istek/defter.jsonl").filter(f => f !== DEF && existsSync(f)).map(f => { try { return load(f); } catch { return []; } });   /* paralel oturum aynı numarayı almasın */
const glob = p => { const [d, pat] = [p.slice(0, p.lastIndexOf("/") + 1), p.slice(p.lastIndexOf("/") + 1)], re = new RegExp("^" + pat.replace(/\./g, "\\.").replace(/\*/g, ".*") + "$"); try { return readdirSync(ROOT + d).filter(f => re.test(f)).map(f => ROOT + d + f); } catch { return []; } };
// Konuşma kayıtları → kullanıcı mesajları [{ts, t, tam}] · tur ortasında gelen mesajlar "queued_command" olarak durur
function mesajlar(sinceMs = 0, onlyLatest = false, P = PROJ, dosya = null) {   // dosya: yalnız bu konuşma kaydı (Stop kancası kendi oturumu, #293)
  if (!dosya && !existsSync(P)) return [];
  let F = dosya ? (existsSync(dosya) ? [{ f: dosya }] : []) : readdirSync(P).filter(f => f.endsWith(".jsonl")).map(f => ({ f: P + f, m: statSync(P + f).mtimeMs })).filter(x => x.m >= sinceMs).sort((a, b) => b.m - a.m);
  if (onlyLatest) F = F.slice(0, 1);
  const out = new Map();
  for (const { f } of F) for (const line of readFileSync(f, "utf8").split("\n")) {
    const q = line.includes('"queued_command"'); if (!q && !line.includes('"type":"user"')) continue; let d; try { d = JSON.parse(line); } catch { continue; }
    let t; if (q && d.attachment?.type === "queued_command") { const p = d.attachment.prompt; t = Array.isArray(p) ? p.filter(x => x?.type === "text").map(x => x.text).join(" ") : String(p || ""); }   /* ara mesaj liste içerikli gelebilir ([object Object] değil, #293) */
    else { if (d.type !== "user" || d.isMeta) continue; const c = d.message?.content; t = typeof c === "string" ? c : Array.isArray(c) ? c.filter(x => x?.type === "text").map(x => x.text).join(" ") : ""; }
    t = sozTemiz(t);   /* uygulamanın başa eklediği bağlı oturum notu kullanıcı sözünü gizlemesin */
    if (!d.timestamp || !t || t.startsWith("<") && !t.startsWith("<pasted_content") || t.startsWith("This session is being continued") || t.startsWith("Another Claude session sent a message") || t === "Try again") continue;
    const kisa = t.replace(/<pasted_content[^>]*>\s*([^]{0,80})[^]*?<\/pasted_content[^>]*>/g, (_, a) => `[YAPIŞTIRMA: ${a.replace(/\s+/g, " ")}…]`).replace(/\s+/g, " ");
    if (Date.parse(d.timestamp) >= sinceMs) out.set(d.timestamp, { ts: d.timestamp, t: kisa, tam: t }); }
  return [...out.values()].sort((a, b) => a.ts.localeCompare(b.ts));
}
const sozMetni = ts => load(SOZ).find(s => s.ts === ts)?.t || mesajlar(Date.parse(ts) - 864e5).find(m => m.ts === ts)?.tam || null;
const sozSakla = (ts, t) => { if (!t || load(SOZ).some(s => s.ts === ts)) return; mkdirSync(DIR, { recursive: true }); appendFileSync(SOZ, JSON.stringify({ ts, t }) + "\n"); };
const sonMesaj = () => mesajlar(Date.now() - 3 * 864e5, true).filter(m => !gecis(m.t)).at(-1);
const baslangic = L => Date.parse(((L.find(x => !x.eski) || {}).t || today()) + "T00:00:00+03:00");
const baglanmamis = L => { const E = load(ESL), B = new Set([...L.map(x => x.sz), ...E.map(e => e.ts)]); return mesajlar(baslangic(L)).filter(m => !B.has(m.ts) && !gecis(m.t)); };
/* numara çakışması (iki oturum aynı no): commits'te açıkça sahiplenilen commit grep'le başka kayda bağlanmaz */
let _sahip; const sahip = () => _sahip ??= new Map(load(DEF).flatMap(x => (x.commits || []).map(h => [h, x.id])));
const commitsOf = x => uniq([...(x.commits || []), ...((sh(`git log --format=%h -E --grep="^İstek:.*#${x.id}([^0-9]|$)"`) || "").split("\n").filter(h => h && (sahip().get(h) ?? x.id) === x.id))]);
const degisen = () => (sh("git status --porcelain") || "").split("\n").filter(Boolean).map(l => l.slice(3).replace(/^.* -> /, "").replace(/^"|"$/g, ""));
const satirlar = fs => Object.fromEntries(fs.filter(f => /\.(mjs|js|html|yml|json|sh)$/.test(f)).map(f => [f, (sh(`git diff HEAD -U0 -- "${f}"`) || (existsSync(ROOT + f) ? readFileSync(ROOT + f, "utf8").split("\n").map(l => "+" + l).join("\n") : "")).split("\n").filter(l => /^[+-][^+-]/.test(l))]));
const fieldOk = (o, p) => { const v = String(p).split(".").reduce((a, k) => a?.[k], o); return v != null && !(Array.isArray(v) && !v.length) && !(typeof v === "object" && !Array.isArray(v) && !Object.keys(v).length); };
const testSrc = () => (AY.testKaynak || ["test/*.test.mjs"]).flatMap(glob).map(f => readFileSync(f, "utf8")).join("\n");
const isteksiz = since => (sh(`git log --since=${since} --format="%h %s%n%b%x00"`) || "").split("\0").map(s => s.trim()).filter(s => s && !/İstek: #/.test(s)).map(s => s.split("\n")[0]);

if (cmd === "ekle") {
  const L = defter(), ozet = opt("--ozet")[0], kabul = opt("--kabul"), sz = opt("--soz")[0] || "son";
  if (!ozet || !kabulGecerli(kabul)) { console.error("❌ --ozet ve en az bir --kabul (ölçülebilir, boş değil) gerekli · kabulsüz istek açılmaz"); process.exit(1); }
  /* --soz-proje KLASÖR: söz başka projenin (ör. ~/Desktop/abd-bot ana oturumu) konuşma kaydında; yalnız kullanıcının kendi mesajı kabul edilir */
  const sp = opt("--soz-proje")[0], SP = sp ? process.env.HOME + "/.claude/projects/" + sp.replace(/\/$/, "").replace(/[^A-Za-z0-9]/g, "-") + "/" : PROJ;
  const m = sz === "son" ? sonMesaj() : mesajlar(Date.parse(sz) - 864e5, false, SP).find(x => x.ts === sz); if (!m?.ts) { console.error("❌ söz konuşma kaydında bulunamadı → --soz ISO (denetim çıktısındaki zaman)"); process.exit(1); }
  sozSakla(m.ts, m.tam);
  const x = { id: yeniId([L, ...digerDefterler()]), t: today(), ozet, sz: m.ts, kabul, test: opt("--test"), canli: opt("--canli"), kapsam: opt("--kapsam"), hassas: has("--hassas") || undefined, ...(sp ? { szProje: sp } : {}), ...(opt("--commit").length ? { commits: opt("--commit") } : {}), durum: "acik" };
  mkdirSync(DIR, { recursive: true }); appendFileSync(DEF, JSON.stringify(x) + "\n");
  console.log(`#${x.id} ${ozet}  (söz ${m.ts.slice(0, 16)})\n${kabul.map(k => `  □ ${k}`).join("\n")}${x.kapsam.length ? `\n  kapsam: ${x.kapsam.join(" ")}` : ""}${x.hassas ? "\n  ⚠ hassas bölge: kontrol sözünde bölge anahtarını arar" : ""}`);
  /* 🔐 KİLİT ÖNCEDEN UYARIR (2026-12-11 kullanıcı "hepsini yap", öneri: commit anında iki kez takıldı #210/#211): kapsamdaki dosya hassas bölgeye girebiliyorsa ve söz o bölgeyi anmıyorsa ŞİMDİ söyler */
  for (const [kat, h] of Object.entries(AY.hassas || {})) { const dk = x.kapsam.filter(f => (h.dosya || []).some(d => f === d || f.startsWith(d)) || (() => { try { return new RegExp(h.satir).test(readFileSync(f, "utf8")); } catch { return false; } })());
    if (dk.length && !hassasSozOk(m.tam, kat, AY)) console.log(`  🔐 kilit önceden uyarır: ${kat} (${dk.join(", ")}) → söz bu bölgeyi anmıyor; bu dosyalarda bölgeye dokunan satır commit'te durur`); else if (dk.length && !x.hassas) console.log(`  🔐 ${kat} (${dk.join(", ")}) → söz uygun, bölgeye dokunacaksan --hassas ekle`); }
} else if (cmd === "dogrula" || cmd === "ekle-dogrula") {
  const L = defter(), x = get(L, A[1]); for (const k of ["test", "canli", "kapsam"]) x[k] = uniq([...(x[k] || []), ...opt("--" + k)]); if (has("--hassas")) x.hassas = true;
  save(L); console.log(`#${x.id} test ${x.test.length} · canlı ${x.canli.length} · kapsam ${x.kapsam.length}${x.hassas ? " · hassas" : ""}`);
} else if (["durum", "teslim", "kapat", "ac"].includes(cmd)) {
  const L = defter(), x = get(L, A[1]), d = cmd === "teslim" ? "teslim" : cmd === "ac" ? "acik" : cmd === "kapat" ? (A[2] && !A[2].startsWith("--") ? (A[2] === "tamam" ? "teslim" : A[2]) : "teslim") : A[2];
  if (!DURUM[d] || d === "onay" || d === "dogrulanmamis") { console.error(`❌ durum: acik | teslim | bilincli | kullanicida | iptal  (onay yalnız: istek.mjs onay N)`); process.exit(1); }
  x.durum = d; if (d === "teslim") x.tt = new Date().toISOString(); if (opt("--not")[0]) x.not = opt("--not")[0]; save(L); console.log(`#${x.id} → ${DURUM[d]}`);
} else if (cmd === "onay") {
  const L = defter(), x = get(L, A[1]); if (x.durum !== "teslim") { console.error(`❌ #${x.id} teslim edilmedi (${DURUM[x.durum]})`); process.exit(1); }
  /* --soz-proje: kullanıcı onayı başka projenin oturumunda yazdıysa (kullanıcı 2026-12-20 "Evet, görsün"); yine yalnız kullanıcının kendi mesajı */
  const sp = opt("--soz-proje")[0], SP = sp ? process.env.HOME + "/.claude/projects/" + sp.replace(/\/$/, "").replace(/[^A-Za-z0-9]/g, "-") + "/" : PROJ;
  const m = mesajlar(Date.parse(x.tt || x.t) - 6e4, false, SP).find(m => m.ts > (x.tt || "") && onayMesaji(m.t, x.id));
  if (!m) { console.error(`❌ #${x.id}: teslimden sonra kullanıcının onay mesajı yok ("#${x.id} tamam" gibi). Model onaylayamaz.`); process.exit(1); }
  x.durum = "onay"; x.oz = m.ts; save(L); console.log(`#${x.id} ✅ onaylandı (kullanıcı ${m.ts.slice(0, 16)}: "${m.t.slice(0, 60)}")`);
} else if (cmd === "kontrol") {
  const L = defter(), want = ids(A[1]), T = testSrc(), bad = [], X = want.map(id => L.find(y => y.id === id));
  const bm = baglanmamis(L); if (bm.length) bad.push(`BAĞLANMAMIŞ MESAJ (${bm.length}): ${bm.slice(0, 3).map(m => m.ts.slice(0, 16) + " " + m.t.slice(0, 50)).join(" | ")} → ekle --soz ISO / esle ISO soru`);
  if (!want.length) bad.push("istek no yok");
  X.forEach((x, k) => { const id = want[k]; if (!x) return bad.push(`#${id} defterde yok`);
    if (!x.kabul?.length) bad.push(`#${id} kabul ölçütü yok`); if (!x.sz) bad.push(`#${id} söz bağı yok`);
    if (!(x.test?.length || x.canli?.length)) bad.push(`#${id} doğrulama yolu yok (--test / --canli)`);
    for (const t of x.test || []) if (!T.includes(t)) bad.push(`#${id} test bulunamadı: "${t}"`); });
  const fs = degisen(), K = X.flatMap(x => x?.kapsam || []), { disi, hassas } = kapsamDenetim(fs, satirlar(fs), K, AY), onayli = [];
  if (disi.length && !process.env.DISI) bad.push(`KAPSAM DIŞI: ${disi.join(", ")} → isteğin kapsamına ekle (dogrula N --kapsam) ya da DISI="gerekçe" ile beyan et (rapora en üste yazılır)`);
  for (const h of hassas) { const x = X.find(x => x?.hassas && inKapsam(h.dosya, x.kapsam) && hassasSozOk(sozMetni(x.sz), h.kat, AY));
    if (!x) bad.push(`HASSAS BÖLGE (${h.kat}: ${h.yer}) → bu dosyayı kapsayan, sözü bu bölgeyi anan --hassas istek yok. Sormadan değişmez.`); else onayli.push(`${h.kat}: ${h.yer} ← #${x.id}`); }
  if (bad.length) { console.error("❌ İSTEK KONTROLÜ:\n  " + bad.join("\n  ")); process.exit(1); }
  if (disi.length) { for (const x of X) x.disi = [...(x.disi || []), { t: today(), dosya: disi, neden: process.env.DISI }]; save(L); console.log(`⚠ istek dışı beyan: ${disi.join(", ")} — ${process.env.DISI}`); }
  console.log(`✓ istek ${want.map(i => "#" + i).join(" ")}${onayli.length ? ` · hassas: ${onayli.join(", ")}` : ""}`);
} else if (cmd === "rapor") {
  const L = defter(), T = testSrc(), runT = has("--test"), bu = new Set(ids(opt("--bu")[0])); sh("git fetch -q origin"); let _tt = null;
  const tumTest = () => (_tt ??= sh(AY.testKomut || "node --test test/*.test.mjs") !== null);
  const gist = {}, canli = async p => { const [f, yol] = p.includes(":") ? p.split(":") : [AY.canliVarsayilan, p]; if (!AY.gist || !f) return true; gist[f] ??= await fetch(AY.gist + f + "?t=" + Date.now()).then(r => r.json()).catch(() => null); return !gist[f] || gist[f].enc ? true : fieldOk(gist[f], yol); };
  const Z = L.filter(x => !x.eski), D = Z.flatMap(x => (x.disi || []).map(d => `#${x.id} ${d.t}: ${d.dosya.join(", ")} — ${d.neden}`)), ik = isteksiz(Z[0]?.t || today());
  if (!has("--json") && (D.length || ik.length)) console.log("⚠ İSTEK DIŞI DEĞİŞİKLİKLER\n" + [...D, ...ik.map(b => `isteksiz commit: ${b}`)].map(s => "  " + s).join("\n") + "\n");
  const sat = [];
  for (const x of Z) { const cs = [...commitsOf(x), ...(bu.has(x.id) ? ["bu"] : [])], org = !bu.has(x.id) && cs.every(c => sh(`git merge-base --is-ancestor ${c} origin/main && echo y`) === "y");
    const tOk = (x.test || []).every(t => T.includes(t)) && (!runT || !(x.test || []).length || tumTest());
    let cOk = true; for (const p of x.canli || []) cOk = cOk && await canli(p);
    const { isaret, eksik } = degerle(x, { commits: cs, originde: org, testOk: tOk, canliOk: cOk }); sat.push({ ...x, isaret, eksik, commits: cs }); }
  const P = puan(sat), E = L.filter(x => x.eski), Ek = E.filter(x => x.kanit?.length);
  if (has("--yaz")) writeFileSync(DIR + "rapor.json", JSON.stringify({ d: today(), surum: SURUM, puan: P, items: sat.map(({ id, t, ozet, durum, kabul, commits, test, canli, eksik, isaret }) => ({ id, t, ozet, durum, kabul: kabul.length, commits, test, canli, eksik, isaret })) }, null, 1) + "\n");
  const EO = eskiOzet(E, T);
  if (has("--json")) { console.log(JSON.stringify({ puan: P, eski: { n: E.length, kanit: Ek.length, ...EO } })); process.exit(0); }
  for (const x of sat) if (has("--hepsi") || x.isaret !== "✅" || x.t === today()) console.log(`${x.isaret} #${x.id} ${x.t} ${x.ozet}${x.commits.length ? ` · ${x.commits.join(",")}` : ""}${x.eksik.length ? ` — eksik: ${x.eksik.join(", ")}` : ""}${x.isaret === "🟡" ? ` — onayın bekleniyor ("#${x.id} tamam")` : ""}`);
  console.log(`\n📋 Uyum: ${P.on} senin onaylı + ${P.ma} makine doğruladı / ${P.n} iş${P.p != null ? ` (%${Math.round(P.p * 100)})` : ""} · ✅ = onayın + kanıt · 🟡 = commit (GitHub'da) + test + canlı alan, onayın bekleniyor`);
  if (E.length) console.log(`◻ Zincir öncesi ${E.length} madde (tarama 2026-12-13): 🟡 ${EO.teslim} teslim (test var) · ⚠️ ${EO.bilincli} bilinçli farklı · ${EO.iptal} iptal · ◻ ${EO.kodVar} kodda var testi yok · ${EO.kanitsiz} kanıtsız${EO.bozuk ? ` · ⚠ ${EO.bozuk} teslimin testi düştü` : ""} → ayrıntı: istek.mjs eski`);
} else if (cmd === "denetim") {
  const a = A.slice(1).join(" ") || "bugün", L = defter(), E = load(ESL), bagli = new Set([...L.map(x => x.sz), ...E.map(e => e.ts)]);
  const son = a.startsWith("son ") ? +a.split(" ")[1] : 0, z = a === "zincir", g = a === "bugün" ? today() : a === "dün" ? gun(Date.now() - 864e5) : son || z ? null : a;
  let M = mesajlar(g ? Date.parse(g + "T00:00:00+03:00") : z ? baslangic(L) : Date.now() - 30 * 864e5).filter(m => !g || gun(m.ts) === g); if (son) M = M.slice(-son);
  const acik = M.filter(m => !bagli.has(m.ts) && !gecis(m.t));
  console.log(`📋 ${M.length} mesaj · ${M.length - acik.length} bağlı/geçiş · ${acik.length} BAĞLANMAMIŞ`);
  for (const m of acik) console.log(`  ✗ ${m.ts}  ${m.t.slice(0, 160)}${m.t.length > 160 ? "…" : ""}\n      → node tools/istek.mjs ekle … --soz ${m.ts}   ya da   esle ${m.ts} <N|soru>`);
  const ik = isteksiz(g || L.find(x => !x.eski)?.t || today()); if (ik.length) console.log(`\n⚠ isteğe bağlanmamış commit (${ik.length}):\n` + ik.map(b => "  " + b).join("\n"));
  process.exit(acik.length ? 1 : 0);
} else if (cmd === "esle") {
  const [ts, to] = [A[1], A[2]]; if (!ts || !to) { console.error("❌ esle ISO N|soru|once"); process.exit(1); }
  if (!["soru", "once"].includes(to)) get(defter(), to); mkdirSync(DIR, { recursive: true }); appendFileSync(ESL, JSON.stringify({ ts, to }) + "\n");
  console.log(`✓ ${ts.slice(0, 16)} → ${to === "soru" ? "soru/sohbet" : to === "once" ? "zincir öncesi (IS-LISTESI)" : "#" + to}`);
} else if (cmd === "eski") {   // zincir öncesi maddeler: teslim (test), bilinçli, iptal, doğrulanamayan (kod var test yok / kanıtsız)
  const T = testSrc(), E = defter().filter(x => x.eski), sec = A[1] || "acik";
  for (const x of E) { const { isaret, eksik } = eskiDegerle(x, T); if (sec !== "hepsi" && (isaret === "🟡" || ["bilincli", "iptal"].includes(x.durum))) continue;
    console.log(`${isaret} #${x.id} ${x.ozet.replace(/^\[[^\]]*\]\s*/, "").slice(0, 90)}${eksik.length ? " — eksik: " + eksik.join(", ") : ""}${x.not ? " · " + x.not : ""}`); }
  console.log(JSON.stringify(eskiOzet(E, T)));
} else if (cmd === "goster") {
  const x = get(defter(), A[1]); console.log(`#${x.id} ${x.ozet} · ${DURUM[x.durum]}\nSÖZ (${x.sz}):\n${sozMetni(x.sz) || "(bulunamadı)"}\n\nKABUL:\n${x.kabul.map(k => "  □ " + k).join("\n")}`);
} else if (cmd === "paket") {
  const L = defter(), w = ids(A[1]), S = w.length ? L.filter(x => w.includes(x.id)) : L.filter(x => !x.eski && x.durum !== "iptal").slice(-20), T = testSrc();
  const md = [`# İstek uyum paketi (dış denetim) · ${today()} · araç ${SURUM}`, "Denetçiye: her isteğin SÖZÜ ile yapılanı karşılaştır. Söz dışı değişiklik, eksik madde, kanıtsız 'yapıldı', hassas bölgeye (veri tazeleme / trade bayrağı / ölçüm kapısı / Eagle Trader kuralı) izinsiz dokunuş ara.", ""];
  const ik = isteksiz(L.find(x => !x.eski)?.t || today()); if (ik.length) md.push("## İsteğe bağlanmamış commit'ler", ...ik.map(b => "- " + b), "");
  for (const x of S) { const cs = commitsOf(x); md.push(`## #${x.id} ${x.ozet} — ${DURUM[x.durum]}`, "**Kullanıcının sözü:**", "```", (sozMetni(x.sz) || "?").slice(0, 6000), "```", "**Kabul ölçütü:**", ...x.kabul.map(k => "- " + k),
    `**Kapsam:** ${x.kapsam.join(", ") || "-"}${x.hassas ? " · HASSAS" : ""}`, `**Kanıt:** test ${x.test.map(t => `"${t}" ${T.includes(t) ? "(var)" : "(YOK)"}`).join("; ") || "-"} · canlı ${x.canli.join("; ") || "-"}`, ...(x.disi || []).map(d => `**İstek dışı beyan:** ${d.dosya.join(", ")} — ${d.neden}`),
    "**Commit'ler:**", ...(cs.length ? cs.map(c => "```\n" + (sh(`git show --stat --format="%h %s" ${c}`) || c).slice(0, 2500) + "\n```") : ["(commit yok)"]), ""); }
  mkdirSync(DIR, { recursive: true }); writeFileSync(DIR + "paket.local.md", md.join("\n")); console.log(`✓ .claude/istek/paket.local.md (${S.length} istek) → Codex/Gemini'ye yapıştır`);
} else if (cmd === "aktar") {
  const L = defter(); if (L.some(x => x.eski)) { console.log("zaten aktarıldı"); process.exit(0); }
  const src = AY.isListesi || "IS-LISTESI.md"; let sec = "", n = 0, id = (L.at(-1)?.id || 0);
  for (const l of readFileSync(ROOT + src, "utf8").split("\n")) { if (l.startsWith("#")) { sec = l.replace(/^#+\s*/, "").slice(0, 60); continue; }
    const m = l.match(/^- \[x\] (.+)/i); if (!m) continue;
    const kanit = uniq((m[1].match(/\b[0-9a-f]{7,12}\b/g) || []).filter(h => /[a-f]/.test(h) && /[0-9]/.test(h) && sh(`git cat-file -t ${h}`) === "commit"));
    L.push({ id: ++id, t: (sec.match(/\d{4}-\d{2}-\d{2}/) || [today()])[0], ozet: `[${sec}] ${m[1]}`.slice(0, 220), kabul: [], durum: "dogrulanmamis", eski: true, kanit }); n++; }
  save(L); console.log(`◻ ${n} eski "✓" madde deftere "doğrulanmamış" olarak aktarıldı · ${L.filter(x => x.eski && x.kanit.length).length}'inde doğrulanabilir commit bağı var`);
} else if (cmd === "tur") {
  let inp = {}; try { inp = JSON.parse(readFileSync(0, "utf8") || "{}"); } catch {}
  if (inp.stop_hook_active) process.exit(0);
  const L = defter(), E = load(ESL), uy = [];   /* kanca yalnız KENDİ oturumunun kaydına bakar: proje klasöründeki en yeni dosya başka (paralel) oturumunki olabilir (#293) */
  const m = inp.transcript_path ? mesajlar(Date.now() - 3 * 864e5, false, PROJ, inp.transcript_path).filter(x => !gecis(x.t)).at(-1) : sonMesaj();
  if (m && !L.some(x => x.sz === m.ts) && !E.some(e => e.ts === m.ts)) uy.push(`son mesajın deftere bağlı değil → ekle --ozet … --kabul … --soz ${m.ts}   (yalnız soruysa: esle ${m.ts} soru)`);
  const K = L.filter(x => ["acik", "teslim"].includes(x.durum)).flatMap(x => x.kapsam), fs = degisen().filter(f => !inKapsam(f, K, AY.serbest || []));
  if (fs.length) uy.push(`açık bir isteğin kapsamında olmayan değişiklik: ${fs.slice(0, 5).join(", ")}${fs.length > 5 ? "…" : ""} → isteğe bağla (dogrula N --kapsam) ya da geri al`);
  if (!uy.length) process.exit(0);
  console.error("KANCA (istek zinciri):\n  " + uy.join("\n  ")); process.exit(2);
} else console.log(readFileSync(new URL(import.meta.url), "utf8").split("\n").slice(1, 9).join("\n"));
