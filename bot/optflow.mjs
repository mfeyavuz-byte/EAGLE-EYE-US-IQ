// 🔥 OPSİYON HACMİ × MOTOR — motorun AL (→ CALL alımı) ya da SAT (→ PUT alımı) verdiği hisseler arasından, opsiyon zincirinde
// o yönde BUGÜN en çok işlem gören kontratlar (15 dk'da bir: Telegram + site Opsiyon sekmesi). Yalnız ALIM.
// Kaynak: motor sinyalleri (run.mjs her taramada yerel dosyaya yazar) + Yahoo opsiyon zinciri (en yakın vade; 7 günden kısaysa bir sonraki de).
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

export const OF = { MAX_SYMS: 30, TOP: 8, MIN_VOL: 300, FRESH_MS: 40 * 60e3, MAX_DTE: 45 };
export const SIG_FILE = join(process.env.RUNNER_TEMP || tmpdir(), "eagle_signals.json");
export const writeSignals = sigs => { try { writeFileSync(SIG_FILE, JSON.stringify({ ts: Date.now(), s: sigs })); } catch {} };
export const readSignals = (now = Date.now()) => { try { const j = JSON.parse(readFileSync(SIG_FILE, "utf8")); return now - j.ts <= OF.FRESH_MS ? j.s || [] : []; } catch { return []; } };

// Bir hissenin zinciri(leri) → yöndeki toplam hacim + en hacimli (alınabilir: alış > 0) kontrat
export function flowOf(sig, chains, nowSec = Date.now() / 1e3) {
  const t = sig.signal === "SAT" ? "puts" : "calls";
  let tot = 0, best = null;
  for (const ch of chains || []) {
    if (!ch?.exp || (ch.exp - nowSec) / 864e2 > OF.MAX_DTE) continue;
    for (const o of ch[t] || []) {
      tot += o.vol || 0;
      if (o.bid > 0 && o.ask >= o.bid && (!best || o.vol > best.vol)) best = { K: o.strike, exp: new Date(ch.exp * 1e3).toISOString().slice(0, 10), vol: o.vol || 0, oi: o.oi || 0, mid: +((o.bid + o.ask) / 2).toFixed(2) };
    }
  }
  return best && tot >= OF.MIN_VOL ? { sym: sig.sym, dir: sig.signal === "SAT" ? "P" : "C", sig: sig.signal, px: sig.price, target: sig.target1 ?? null, stop: sig.stopLoss ?? null, tot, ...best } : null;
}
export const rankFlow = rows => rows.filter(Boolean).sort((a, b) => b.tot - a.tot).slice(0, OF.TOP);

const K = n => (n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? (n / 1e3).toFixed(1) + "K" : String(n));
export function fmtFlowSig(rows, hm) {
  if (!rows?.length) return null;
  return [`🔥 OPSİYON HACMİ · motorun AL/SAT hisseleri · ${hm} NY`, ...rows.map(x =>
    `${x.dir === "P" ? "🔴" : "🟢"} ${x.sym} ${x.dir === "P" ? "PUT" : "CALL"} · ${x.exp.slice(8, 10)}.${x.exp.slice(5, 7)} ${x.K}${x.dir} ~$${x.mid.toFixed(2)} · hacim ${K(x.vol)} (${x.dir === "P" ? "put" : "call"} toplam ${K(x.tot)})` +
    ` · hisse ${x.sig} $${(+x.px).toFixed(2)}${x.target ? ` h${x.target}` : ""}${x.stop ? ` s${x.stop}` : ""}`)].join("\n");
}
// deps: { chain(sym, exp?) → optionChain sonucu }
export async function buildFlowSig(sigs, deps, now = Date.now()) {
  const list = sigs.filter(s => s.signal === "AL" || s.signal === "SAT").sort((a, b) => (b.dollarVol || 0) - (a.dollarVol || 0)).slice(0, OF.MAX_SYMS), out = [];
  for (let i = 0; i < list.length; i += 6) {
    out.push(...await Promise.all(list.slice(i, i + 6).map(async s => {
      const c0 = await deps.chain(s.sym).catch(() => null);
      if (!c0) return null;
      const chains = [c0], nx = (c0.expirations || []).find(e => e > c0.exp);
      if (c0.exp && (c0.exp - now / 1e3) / 864e2 < 7 && nx) chains.push(await deps.chain(s.sym, nx).catch(() => null));
      return flowOf(s, chains, now / 1e3);
    })));
  }
  return rankFlow(out);
}
