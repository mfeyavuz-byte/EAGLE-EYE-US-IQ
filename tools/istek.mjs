#!/usr/bin/env node
// 📋 İSTEK DEFTERİ — her iş isteği: kısa özet + kabul ölçütleri + doğrulama yolu (test adı / canlı alan). "Yapıldı" yalnız bu araçla.
//  ekle   --ozet "…" --kabul "…" [--kabul "…"] [--test "test adı parçası"] [--canli market.yolu]   → #N (işe BAŞLAMADAN, ölçütler kullanıcıya yazılır)
//  ekle-dogrula N [--test "…"] [--canli yol] · kapat N [tamam|bilincli|kullanicida|iptal] [--not "…"] · ac N
//  kontrol "N,M"        → yayinla.sh: istek var mı, kabul ölçütü + en az bir doğrulama yolu var mı (yoksa commit YOK)
//  rapor [--hepsi] [--test] [--json] [--yaz] [--bu "N,M"]
//     commit: defterdeki commits ∪ git log "İstek: … #N" · origin'de mi · canlı sürümde mi (raw gist) · test adı test/ altında var mı (--test: koşar) · canlı alan dolu mu
//     --yaz: .claude/istek/rapor.json (bot canlıda alanları kendi verisiyle yeniden denetler, /durum + site sağlık kartı)
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { execSync } from "node:child_process";
import { istekEval, fieldOk, DURUM } from "../bot/istek.mjs";
const ROOT = new URL("..", import.meta.url).pathname, DIR = ROOT + ".claude/istek/", DEF = DIR + "defter.jsonl", RAP = DIR + "rapor.json";
const sh = c => { try { return execSync(c, { cwd: ROOT, stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { return null; } };
const A = process.argv.slice(2), cmd = A[0], opt = k => A.flatMap((x, i) => (x === k && A[i + 1] != null ? [A[i + 1]] : [])), has = k => A.includes(k);
export const load = () => (existsSync(DEF) ? readFileSync(DEF, "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l)) : []);
const save = L => { mkdirSync(DIR, { recursive: true }); writeFileSync(DEF, L.map(x => JSON.stringify(x)).join("\n") + "\n"); };
const get = (L, id) => { const x = L.find(y => y.id === +String(id).replace("#", "")); if (!x) { console.error(`❌ #${id} defterde yok`); process.exit(1); } return x; };
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
const testSrc = () => readdirSync(ROOT + "test").filter(f => f.endsWith(".mjs")).map(f => readFileSync(ROOT + "test/" + f, "utf8")).join("\n");
const ids = s => String(s || "").split(/[ ,]+/).filter(Boolean).map(x => +x.replace("#", ""));
export const commitsOf = x => [...new Set([...(x.commits || []), ...((sh(`git log --format=%h -E --grep="^İstek:.*#${x.id}([^0-9]|$)"`) || "").split("\n").filter(Boolean))])];

if (cmd === "ekle") {
  const L = load(), ozet = opt("--ozet")[0], kabul = opt("--kabul");
  if (!ozet || !kabul.length) { console.error("❌ --ozet ve en az bir --kabul (ölçülebilir) gerekli"); process.exit(1); }
  const x = { id: (L.at(-1)?.id || 0) + 1, t: today(), ozet, kabul, test: opt("--test"), canli: opt("--canli"), durum: "acik" };
  mkdirSync(DIR, { recursive: true }); appendFileSync(DEF, JSON.stringify(x) + "\n"); console.log(`#${x.id} ${ozet}\n${kabul.map(k => `  □ ${k}`).join("\n")}`);
} else if (cmd === "ekle-dogrula") {
  const L = load(), x = get(L, A[1]); x.test = [...new Set([...(x.test || []), ...opt("--test")])]; x.canli = [...new Set([...(x.canli || []), ...opt("--canli")])]; save(L); console.log(`#${x.id} test ${x.test.length} · canlı alan ${x.canli.length}`);
} else if (cmd === "kapat" || cmd === "ac") {
  const L = load(), x = get(L, A[1]), d = cmd === "ac" ? "acik" : A[2] && !A[2].startsWith("--") ? A[2] : "tamam";
  if (!DURUM[d]) { console.error(`❌ durum: ${Object.keys(DURUM).join(" | ")}`); process.exit(1); }
  x.durum = d; if (opt("--not")[0]) x.not = opt("--not")[0]; save(L); console.log(`#${x.id} → ${DURUM[d]}`);
} else if (cmd === "kontrol") {
  const L = load(), want = ids(A[1]), T = testSrc(), bad = [];
  for (const id of want) { const x = L.find(y => y.id === id);
    if (!x) bad.push(`#${id} defterde yok`); else { if (!x.kabul?.length) bad.push(`#${id} kabul ölçütü yok`);
      if (!(x.test?.length || x.canli?.length)) bad.push(`#${id} doğrulama yolu yok (--test / --canli)`);
      for (const t of x.test || []) if (!T.includes(t)) bad.push(`#${id} test bulunamadı: "${t}"`); } }
  if (!want.length) bad.push("istek no yok");
  if (bad.length) { console.error("❌ İSTEK KONTROLÜ: " + bad.join(" · ")); process.exit(1); } console.log(`✓ istek ${want.map(i => "#" + i).join(" ")}`);
} else if (cmd === "not") {                                                 // node tools/istek.mjs not "metin" [--bitti] → ISTEKLER.md İstek geçmişi bölümüne
  const { insertNote } = await import("../bot/istek.mjs"), F = ROOT + ".claude/skills/oneri/ISTEKLER.md", txt = A.slice(1).filter(x => x !== "--bitti").join(" ").trim();
  if (!txt) { console.error("❌ not metni boş"); process.exit(1); }
  writeFileSync(F, insertNote(readFileSync(F, "utf8"), txt, today(), has("--bitti"))); console.log("📒 İstek geçmişine eklendi");
} else if (cmd === "rapor") {
  const L = load(), T = testSrc(), bu = new Set(ids(opt("--bu")[0])), runT = has("--test");
  const P = await fetch(`https://gist.githubusercontent.com/mfeyavuz-byte/96ad8dc821abd7e50c12ececfba5f8f9/raw/panel.json?t=${Date.now()}`).then(r => r.json()).catch(() => null);
  const M = P?.enc ? {} : P?.market || {}, live = M.ver?.sha || null; sh("git fetch -q origin");
  const anc = (c, ref) => ref && sh(`git merge-base --is-ancestor ${c} ${ref} && echo y`) === "y";
  const items = L.map(x => { const cs = commitsOf(x), ek = [], yerel = [];
    if (!x.kabul?.length) ek.push("kabul ölçütü");
    if (x.durum === "tamam" || x.durum === "acik") {
      if (!cs.length && !bu.has(x.id)) ek.push("commit");
      for (const t of x.test || []) if (!T.includes(t)) ek.push(`test yok: ${t}`);
      else if (runT) { const ok = sh(`node --test --test-name-pattern=${JSON.stringify(t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))} test/*.test.mjs > /dev/null 2>&1 && echo y`) === "y"; if (!ok) ek.push(`test düştü: ${t}`); }
      if (!(x.test?.length || x.canli?.length)) ek.push("doğrulama yolu");
      if (bu.has(x.id) || (cs.length && !cs.every(c => anc(c, "origin/main")))) yerel.push("push bekliyor");   // "bu" = henüz commit edilmemiş iş → canlı değil
      else if (cs.length && live && !cs.every(c => anc(c, live))) yerel.push("canlıya geçmedi");
      if (!P?.enc) for (const p of x.canli || []) if (!fieldOk(M, p) && !fieldOk(P, p)) yerel.push(`canlı alan ${p}`); }   // önce market, sonra panel üst düzeyi (push.log)
    return { id: x.id, t: x.t, ozet: x.ozet, durum: x.durum, kabul: x.kabul?.length || 0, commits: [...cs, ...(bu.has(x.id) ? ["bu"] : [])], test: x.test || [], canli: x.canli || [], eksik: ek, yerel }; });
  if (has("--yaz")) { writeFileSync(RAP, JSON.stringify({ d: today(), items: items.map(({ yerel, ...r }) => r) }, null, 1) + "\n"); }
  const E = istekEval({ d: today(), items: items.map(x => ({ ...x, canli: [], eksik: [...x.eksik, ...x.yerel] })) }, {});   // canlı alanlar yerel listede zaten denetlendi
  if (has("--json")) { console.log(JSON.stringify(E)); process.exit(0); }
  const show = has("--hepsi") ? items : items.filter(x => x.durum !== "iptal" && (x.durum !== "tamam" || x.eksik.length || x.yerel.length) || x.t === today());
  for (const x of show) { const all = [...x.eksik, ...x.yerel], ok = x.durum === "tamam" && !all.length;
    console.log(`${ok ? "✅" : x.durum === "tamam" ? "⚠" : DURUM[x.durum].split(" ")[0]} #${x.id} ${x.t} ${x.ozet}${x.commits.length ? ` · ${x.commits.join(",")}` : ""}${all.length ? ` — eksik: ${all.join(", ")}` : ""}`); }
  console.log(`\n📋 Uyum: ${E.ok}/${E.n} doğrulandı${E.puan != null ? ` (%${Math.round(E.puan * 100)})` : ""} · ✅ = tamam + kabul + commit (origin + canlı) + test + canlı alan${P?.enc ? " · ⚠ yayın şifreli: canlı alanlar yerelde denetlenmedi" : ""}`);
} else {
  console.log(readFileSync(new URL(import.meta.url), "utf8").split("\n").slice(1, 8).join("\n"));
}
