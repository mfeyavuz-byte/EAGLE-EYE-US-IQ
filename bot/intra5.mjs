// ⏱ 1G GRAFİK 5 DK'DA BİR (scan.yml döngüsü, 10 dk'lık taramayı beklemeden): bugünün 5 dk mumları → grafik gist ii_XX.json
// Sembol listesi + önceki kapanışlar + son yazım damgası run.mjs'in yazdığı RUNNER_TEMP/eagle_intra.json'dan (ilk taramadan önce sessiz çıkar).
import { readFileSync, writeFileSync } from "node:fs";
import { intraPublish } from "./intraday.mjs";
import { nyParts } from "../data/market.mjs";

const F = (process.env.RUNNER_TEMP || "/tmp") + "/eagle_intra.json";
let S = null; try { S = JSON.parse(readFileSync(F, "utf8")); } catch {}
const P = nyParts(new Date());
// 09:35–16:05 NY, bugünün listesi varken (tatil/hafta sonu: run.mjs listeyi yazmaz → çıkış)
if (!S?.syms?.length || S.d !== P.date || P.mins < 575 || P.mins > 965 || process.env.DRY_RUN) { console.log("[1G 5dk] atlandı"); process.exit(0); }
const st = { intraTs: S.ts || 0 }, t = Date.now();
const ok = await intraPublish(st, S.syms, S.t0, S.d, s => S.pc?.[s] ?? null).catch(e => (console.error("[1G 5dk]", e?.message || e), false));
if (ok) { S.ts = st.intraTs; writeFileSync(F, JSON.stringify(S)); }
console.log(`[1G 5dk] ${ok ? "yazıldı" : "atlandı"} · ${S.syms.length} hisse · ${((Date.now() - t) / 1e3).toFixed(0)} sn`);
