// ⏱ 1G GRAFİK 5 DK'DA BİR (scan.yml döngüsü, 10 dk'lık taramayı beklemeden)
// · seans: bugünün 5 dk mumları → ii_XX.json (sembol listesi + önceki kapanış run.mjs'in RUNNER_TEMP/eagle_intra.json'undan)
// · 🌅 açılış öncesi (04:05–09:50) + 🌆 kapanış sonrası (16:05–20:10): 5 dk kapanışları → ie_XX.json (çizgi 04:00'ten kesintisiz, 09:30'da boşluk yok)
import { readFileSync, writeFileSync } from "node:fs";
import { intraPublish, pullExt, encodeExtIntra, extIntraWrite, nightAdd, encodeNight, INGT } from "./intraday.mjs";
import { extSnap } from "../data/alpaca.mjs";
import { nyParts, nyTs, sessionOf } from "../data/market.mjs";
import { loadUniverse } from "../spot/scan.mjs";

const T = process.env.RUNNER_TEMP || "/tmp", F = T + "/eagle_intra.json", FE = T + "/eagle_ie.json", FN = T + "/eagle_in.json";
const rd = f => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return null; } };
const P = nyParts(new Date()), S0 = sessionOf(new Date()), d = P.date, now = Date.now(), t0 = nyTs(d, 4, 0), tOpen = nyTs(d, 9, 30), t1 = nyTs(d, 16, 0);
if (process.env.DRY_RUN) { console.log("[1G 5dk] kuru · atlandı"); process.exit(0); }

// seans dışı ayrıntı
const preWin = S0.k === "oncesi" || (S0.k === "normal" && P.mins < 600), postWin = S0.k === "sonrasi" && P.mins < 1210;
if (preWin || postWin) {
  let C = rd(FE); if (C?.d !== d) C = { d, pre: {}, post: {}, preFin: false };
  const syms = [...new Set([...(loadUniverse().symbols || []), "SPY", "QQQ", "IWM"])], t = Date.now();
  if (preWin && !C.preFin) { C.pre = await pullExt(syms, t0, tOpen, now); if (now > tOpen + 17 * 60e3) C.preFin = true; }
  if (postWin) { if (!C.preFin) { C.pre = await pullExt(syms, t0, tOpen, now); C.preFin = true; } C.post = await pullExt(syms, t1, t1 + 4 * 3600e3, now); }
  const files = encodeExtIntra(C.pre, C.post, d, t0, t1, now), n = Object.values(files).reduce((a, f) => a + Object.keys(f.s).length, 0);
  const ok = n ? await extIntraWrite(files) : false;
  try { writeFileSync(FE, JSON.stringify(C)); } catch {}
  console.log(`[1G seans dışı] ${preWin ? "öncesi" : "sonrası"} · ${n} hisse · ${ok ? "yazıldı" : "atlandı"} · ${((Date.now() - t) / 1e3).toFixed(0)} sn`);
}

// 🌙 gece seansı (20:00–04:00): overnight anlık fiyat → 5 dk dilim · yeni runner'da gecenin önceki kısmı gist'ten (in_XX) geri yüklenir
if (S0.k === "gece") {
  const tn = P.mins >= 1200 ? nyTs(d, 20, 0) : nyTs(nyParts(new Date(t0 - 12 * 3600e3)).date, 20, 0), dn = nyParts(new Date(tn + 9 * 3600e3)).date, t = Date.now();
  let C = rd(FN);
  if (C?.tn !== tn) { C = { tn, dn, s: {} };
    const href = await fetch(`https://gist.githubusercontent.com/${process.env.GITHUB_REPOSITORY_OWNER || "mfeyavuz-byte"}/${process.env.PANEL_GIST_ID}/raw/histref.json?t=${t}`).then(x => (x.ok ? x.json() : null)).catch(() => null);
    if (href?.id) for (let b = 0; b < 32; b++) { const j = await fetch(`https://gist.githubusercontent.com/${href.owner}/${href.id}/raw/in_${String(b).padStart(2, "0")}.json?t=${t}`).then(x => (x.ok ? x.json() : null)).catch(() => null);
      if (j?.tn === tn) for (const [s, a] of Object.entries(j.s || {})) C.s[s] = a.slice(0, INGT.N); } }
  const syms = [...new Set([...(loadUniverse().symbols || []), "SPY", "QQQ", "IWM"])];
  nightAdd(C, await extSnap(syms, "overnight").catch(() => null));
  const files = encodeNight(C, now), n = Object.values(files).reduce((a, f) => a + Object.keys(f.s).length, 0), ok = n ? await extIntraWrite(files) : false;
  try { writeFileSync(FN, JSON.stringify(C)); } catch {}
  console.log(`[1G gece] ${n} hisse · ${ok ? "yazıldı" : "atlandı"} · ${((Date.now() - t) / 1e3).toFixed(0)} sn`);
}

// seans (09:35–16:05 NY, run.mjs listeyi yazdıktan sonra)
const SI = rd(F);
if (SI?.syms?.length && SI.d === d && P.mins >= 575 && P.mins <= 965) {
  const st = { intraTs: SI.ts || 0 }, t = Date.now();
  const ok = await intraPublish(st, SI.syms, SI.t0, SI.d, s => SI.pc?.[s] ?? null).catch(e => (console.error("[1G 5dk]", e?.message || e), false));
  if (ok) { SI.ts = st.intraTs; writeFileSync(F, JSON.stringify(SI)); }
  console.log(`[1G 5dk] ${ok ? "yazıldı" : "atlandı"} · ${SI.syms.length} hisse · ${((Date.now() - t) / 1e3).toFixed(0)} sn`);
}
