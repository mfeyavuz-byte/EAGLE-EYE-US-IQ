// CANLI DURUM (yalnız raw gist — API sınırı yok): node tools/live.mjs [--bekle <sha>] [--alan vk.bf,paper.rec] [--istek]
//  --bekle: canlı sürüm bu commit olana dek dakikada bir bakar (en çok 25 dk) · --alan: market altındaki alanları kısa JSON yazar (push sonrası doğrulama)
//  --istek: sonunda istek defteri raporu (istek.mjs rapor --test) — push sonrası tek komut: --bekle <sha> --istek
import { execSync } from "node:child_process";
import { unseal } from "../bot/seal.mjs";
import { histDue } from "../bot/history.mjs";
import { extFbTxt } from "../bot/extpx.mjs";
const RAW = "https://gist.githubusercontent.com/mfeyavuz-byte/96ad8dc821abd7e50c12ececfba5f8f9/raw", now = Date.now(), dk = t => (t ? Math.round((now - t) / 60e3) + " dk" : "—");
const j = async f => { try { return await (await fetch(`${RAW}/${f}?t=${now}`)).json(); } catch { return null; } };
const sh = c => { try { return execSync(c, { stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { return "?"; } };
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; }, WAIT = arg("--bekle"), FIELDS = arg("--alan"), ISTEK = process.argv.includes("--istek");
if (WAIT) for (let i = 0; i < 25; i++) {
  const a = await j("panel.json"), s = a?.enc ? await j("status.json") : a, v = (s?.market?.ver || s?.ver)?.sha || "";
  if (v && (v.startsWith(WAIT) || WAIT.startsWith(v))) { console.log(`✓ canlı sürüm ${v} (${i} dk beklendi)`); break; }
  if (i === 24) { console.log(`⚠ 25 dk içinde ${WAIT} canlıya geçmedi (canlı ${v || "?"})`); break; }
  await new Promise(r => setTimeout(r, 60e3)); }
const [p0, sc0] = await Promise.all([j("panel.json"), j("scan.json")]);
// Şifreliyse (PANEL_KEY): yerelde anahtar varsa çöz, yoksa düz status.json (sağlık/sürüm/bildirim) yeter
const ENC = !!p0?.enc, st = ENC ? await j("status.json") : null, p = ENC ? (unseal(p0) || (st && { ...st, market: { ver: st.ver }, feed: [] })) : p0, sc = unseal(sc0);
if (ENC) console.log(`🔒 Yayın şifreli${unseal(p0) ? " (yerel PANEL_KEY ile çözüldü)" : " — ayrıntı için yerelde PANEL_KEY ortam değişkeni"}`);
if (!p) { console.log("❌ panel.json okunamadı"); process.exit(1); }
sh("git fetch -q origin");
const head = sh("git rev-parse --short HEAD"), org = sh("git rev-parse --short origin/main"), ahead = sh("git rev-list --count origin/main..HEAD"), live = p.market?.ver?.sha;
console.log(`Site verisi: ${dk(p.ts)} önce · tarama verisi: ${dk(sc?.ts)} önce (${sc?.n ?? "?"} hisse)`);
for (const [k, l] of [["run", "tarama 10dk"], ["idx", "15dk plan"], ["fast", "hızlı 30sn"], ["cmd", "komut 20sn"]]) { const h = p.health?.[k]; console.log(`  ${h?.ok === false ? "⚠" : h?.ts ? "✓" : "·"} ${l}: ${h?.ts ? dk(h.ts) + " önce" : "kayıt yok (seans dışı çalışmaz)"}${h?.err ? " · " + h.err : ""}`); }
{ const g = p.health?.gh; console.log(`  ${g ? (g.w >= 400 ? "⚠" : "✓") + ` GitHub son 60 dk: yazma ${g.w}/500 · okuma ${g.r}` : "· GitHub bütçesi: kayıt yok"}`); }
console.log(`Bot sürümü ${live || "?"} · origin ${org} · yerel ${head}${+ahead ? ` · ⚠ ${ahead} commit push bekliyor (GitHub Desktop → Push origin)` : ""}${live && org.startsWith(live) ? " ✓ canlı = son kod" : live ? " ⚠ canlı eski kodda (yeni kod ≤2 dk'da yüklenir)" : ""}`);
const P = p.push; console.log(P ? `Bildirim: ${P.n} cihaz${P.last ? ` · son gönderim ${dk(P.last.ts)} önce ${P.last.res ? P.last.res.map(x => (x.st >= 200 && x.st < 300 ? "✅" : `⚠${x.st}${x.why ? " " + x.why : ""}`)).join(" ") : P.last.ok ? "✅" : "⚠"}` : ""}` : "Bildirim: durum yok (eski bot)");
{ const M0 = p.market || {}, v = M0.veri, ih = M0.ihDiag, e = M0.ext, a = t => (t ? dk(t) : "—");   // 🔎 canlı teşhis (tek satır)
  console.log(`Teşhis: canlı fiyat ${v ? `${v.live}/${v.of} · medyan ${v.med ?? "—"} dk · SIP yedeği ${v.sip ?? 0}${v.problem ? " ⚠ " + v.problem : ""} (${a(v.ts)})` : "—"} · saatlik ${ih ? `${ih.n}/${ih.of} v${ih.v}${ih.nd ? " · eksik " + ih.nd.slice(0, 60) : ""} (${a(ih.ts)})` : "—"} · seans dışı ${e ? `${e.n} ${e.k} ${e.src} (${a(e.ts)})` : "—"}${extFbTxt(M0.extDiag, a)} · içeriden ${Array.isArray(M0.ins) ? M0.ins.length : "—"} (${a(M0.insTs)}) · boşluk gölge ${M0.gapSh ? `${M0.gapSh.n} gün${M0.gapSh.ok ? " ✅" : ""}` : "—"}`); }
console.log(`Feed: ${p.feed?.length ?? 0} mesaj · son: ${dk(p.feed?.at(-1)?.ts)} önce [${p.feed?.at(-1)?.cat ?? "-"}]`);
// Terminal verileri + grafik dosyaları (yaş / boyut) — push sonrası ilk yayını doğrulamak için
const M = p.market || {}, [hr, fu0] = await Promise.all([j("histref.json"), j("fund.json")]), fu = unseal(fu0);
const ix = M.ixq || [], gun = d => (d ? Math.round((now - Date.parse(d)) / 864e5) + " gün" : "—");
console.log(`Terminal: endeks kartı ${ix.length}/6${ix[0] ? ` (${dk(ix[0].ts)} önce, günlük ${ix[0].dly?.length ?? 0})` : ""} · ana sayfa ${M.home?.length ?? 0}/100 · 10X ${M.x10?.length ?? 0} · emtia ${M.emtia?.length ?? 0} · temel veri ${fu ? Object.keys(fu.s || fu).length + " hisse" : "—"}`);
console.log(`Grafik geçmişi: ${hr?.d ?? "—"} (${gun(hr?.d)} önce, ${hr?.n ?? "?"} hisse)${hr?.d && hr.d < histDue(now) ? ` ⚠ eski (son kapanış ${histDue(now)} yazılmadı)` : ""}`);
// Yeni yayınlar (12-06): endeks uzun geçmişi · sayı denetçisi · trade motoru eğitimi kuralları · yeni siparişler · 1H saatlik
const ixh = await j("ixh.json"), vk = M.vk, nv = vk?.split ? Math.max(...Object.values(vk.split).map(x => (x.y?.n || 0) + (x.n?.n || 0))) : 0;
console.log(`Endeks geçmişi: ${ixh?.d ?? "—"} (${Object.keys(ixh?.s || {}).length}/6, ${ixh?.s?.SPX?.length ?? 0} hafta) · 1H ${ix.filter(x => x.h1?.length > 1).length}/6 · sayı denetimi ${p.audit ? (p.audit.length ? "⚠ " + p.audit.slice(0, 3).join(" · ") : "temiz") : "—"}`);
console.log(`Eğitim kuralları: ${nv} sonuç${vk?.bf ? ` (geriye dönük ${vk.bf.n}, ${vk.bf.d})` : ` · ⚠ geriye dönük ölçüm canlıda yok (${vk?.bfSt || "?"})`} · canlı ${vk?.live?.length ? vk.live.join(", ") : "yok (≥ 20 + 20 gerekir)"} · dağıtım günü ${vk?.reg?.dist ?? "—"}${vk?.reg?.off ? ((vk.live || []).includes("dagitim") ? " temkin" : " eşik üstü (ℹ karara girmez)") : ""} · yeni siparişler ${M.orders ? (M.orders.down ? "düşüşte" : "artışta") : "—"}`);
if (FIELDS) for (const f of FIELDS.split(",")) { const v = f.split(".").reduce((o, k) => o?.[k], M); console.log(`· ${f}: ${v === undefined ? "— yok" : JSON.stringify(v).slice(0, 400)}`); }
if (ISTEK) { console.log("— İstek defteri —"); try { execSync("node tools/istek.mjs rapor --test", { stdio: "inherit", cwd: new URL("..", import.meta.url).pathname }); } catch { console.log("⚠ istek raporu: açık / doğrulanmamış madde var (yukarıda)"); } }
