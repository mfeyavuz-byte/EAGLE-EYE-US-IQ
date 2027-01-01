// 🔥 OPSİYON HACMİ × MOTOR — motorun AL (→ CALL alımı) ya da SAT (→ PUT alımı) verdiği hisseler arasından, opsiyon zincirinde
// o yönde BUGÜN en çok işlem gören kontratlar (15 dk'da bir: Telegram + site Opsiyon sekmesi). Yalnız ALIM.
// Kaynak: motor sinyalleri (run.mjs her taramada yerel dosyaya yazar) + Yahoo opsiyon zinciri (en yakın vade; 7 günden kısaysa bir sonraki de).
// İşaretler: ⚡ yeni pozisyon (bugünkü hacim > açık pozisyon) · put/call hacim oranı · geniş spread uyarısı. Ölçüm: run.mjs bu listeyi
// opsiyon karnesine "Hacim ⚡" / "Hacim" kaynağıyla (5 işlem günü) yazar → ⚡ işaretinin öngörü gücü ayrıca ölçülür.
import { flowKind } from "../options/zerosum.mjs";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { impliedVol } from "../options/bs.mjs";
import { chainSnap } from "./optwatch.mjs";
import { isLottery } from "./optbook.mjs";

export const OF = { MAX_SYMS: 30, TOP: 8, MIN_VOL: 300, FRESH_MS: 40 * 60e3, MAX_DTE: 45, WIDE: 0.15 };
export const SIG_FILE = join(process.env.RUNNER_TEMP || tmpdir(), "eagle_signals.json");
export const writeSignals = sigs => { try { writeFileSync(SIG_FILE, JSON.stringify({ ts: Date.now(), s: sigs })); } catch {} };
export const readSignals = (now = Date.now()) => { try { const j = JSON.parse(readFileSync(SIG_FILE, "utf8")); return now - j.ts <= OF.FRESH_MS ? j.s || [] : []; } catch { return []; } };

// Bir hissenin zinciri(leri) → yöndeki toplam hacim + en hacimli (alınabilir: alış > 0) kontrat + işaretler
export function flowOf(sig, chains, nowSec = Date.now() / 1e3, r = 0.04) {
  const t = sig.signal === "SAT" ? "puts" : "calls";
  let tot = 0, ctot = 0, ptot = 0, best = null, lotto = null;
  const today = new Date(nowSec * 1e3).toISOString().slice(0, 10);
  for (const ch of chains || []) {
    if (!ch?.exp || (ch.exp - nowSec) / 864e2 > OF.MAX_DTE) continue;
    for (const o of ch.calls || []) ctot += o.vol || 0;
    for (const o of ch.puts || []) ptot += o.vol || 0;
    for (const o of ch[t] || []) {
      tot += o.vol || 0;
      const exp = new Date(ch.exp * 1e3).toISOString().slice(0, 10), mid = (o.bid + o.ask) / 2;
      if (o.bid > 0 && o.ask >= o.bid && isLottery({ prem: mid + 0.3 * (o.ask - o.bid), K: o.strike, S: sig.price, exp, today })) {   // piyango: önerilmez, ölçülür
        if (!lotto || o.vol > lotto.vol) lotto = { K: o.strike, exp, expSec: ch.exp, vol: o.vol || 0, mid: +mid.toFixed(2), prem: +(mid + 0.3 * (o.ask - o.bid)).toFixed(2), occ: o.sym || null };
        continue;
      }
      if (o.bid > 0 && o.ask >= o.bid && (!best || o.vol > best.vol)) best = { K: o.strike, exp: new Date(ch.exp * 1e3).toISOString().slice(0, 10), expSec: ch.exp, vol: o.vol || 0, oi: o.oi || 0,
        bid: +o.bid.toFixed(2), ask: +o.ask.toFixed(2),
        mid: +((o.bid + o.ask) / 2).toFixed(2), spr: +((o.ask - o.bid) / ((o.bid + o.ask) / 2)).toFixed(3), occ: o.sym || null, prem: +((o.bid + o.ask) / 2 + 0.3 * (o.ask - o.bid)).toFixed(2) };
    }
  }
  if (!best || tot < OF.MIN_VOL) return null;
  const dir = sig.signal === "SAT" ? "P" : "C", T = Math.max(1 / 365, (best.expSec + 20 * 3600 - nowSec) / (365 * 864e2));
  const iv = sig.price > 0 ? impliedVol(dir, best.mid, sig.price, best.K, T, r, 0) : null;
  const { expSec, ...b } = best;
  const ivOf = (x, sec) => { const v = sig.price > 0 ? impliedVol(dir, x.mid, sig.price, x.K, Math.max(1 / 365, (sec + 20 * 3600 - nowSec) / (365 * 864e2)), r, 0) : null; return v > 0 ? +v.toFixed(4) : null; };
  const lot = lotto ? (({ expSec: ls, ...l }) => ({ ...l, iv: ivOf(lotto, ls) }))(lotto) : null;
  return { sym: sig.sym, dir, sig: sig.signal, px: sig.price, target: sig.target1 ?? null, stop: sig.stopLoss ?? null, tot, ...b,
    iv: iv > 0 ? +iv.toFixed(4) : null, fk: flowKind({ dte: Math.round((expSec - nowSec) / 864e2), K: b.K, S: sig.price, vol: b.vol }), newPos: b.vol > b.oi, pc: ctot > 0 ? +(ptot / ctot).toFixed(2) : null, wide: b.spr > OF.WIDE, ...(lot ? { lotto: lot } : {}) };
}
export const rankFlow = rows => rows.filter(Boolean).sort((a, b) => b.tot - a.tot).slice(0, OF.TOP);

const K = n => (n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? (n / 1e3).toFixed(1) + "K" : String(n));
export function fmtFlowSig(rows, hm) {
  if (!rows?.length) return null;
  return [`🔥 OPSİYON HACMİ · motorun AL/SAT hisseleri · ${hm} NY`, ...rows.map(x =>
    `${x.dir === "P" ? "🔴" : "🟢"} ${x.newPos ? "⚡" : ""}${x.sym} ${x.dir === "P" ? "PUT" : "CALL"} · ${x.exp.slice(8, 10)}.${x.exp.slice(5, 7)} ${x.K}${x.dir} ~$${x.mid.toFixed(2)} · hacim ${K(x.vol)}/açık ${K(x.oi)} (${x.dir === "P" ? "put" : "call"} toplam ${K(x.tot)}${x.pc != null ? ` · P/C ${x.pc}` : ""})` +
    `${x.wide ? " · ⚠️ spread geniş" : ""}${x.fk ? " · ♟ " + x.fk : ""} · hisse ${x.sig} $${(+x.px).toFixed(2)}${x.target ? ` h${x.target}` : ""}${x.stop ? ` s${x.stop}` : ""}`), "⚡ = bugünkü hacim açık pozisyondan büyük (yeni pozisyon açılıyor)"].join("\n");
}
// deps: { chain(sym, exp?) → optionChain sonucu } · dönüş: { rows (en hacimli 8), chains: { SYM: zincir özeti } }
export async function buildFlowSig(sigs, deps, now = Date.now()) {
  const list = sigs.filter(s => s.signal === "AL" || s.signal === "SAT").sort((a, b) => (b.dollarVol || 0) - (a.dollarVol || 0)).slice(0, OF.MAX_SYMS), out = [], chains = {};
  for (let i = 0; i < list.length; i += 6) {
    out.push(...await Promise.all(list.slice(i, i + 6).map(async s => {
      const c0 = await deps.chain(s.sym).catch(() => null);
      if (!c0) return null;
      const all = [c0], nx = (c0.expirations || []).find(e => e > c0.exp);
      if (nx) all.push(await deps.chain(s.sym, nx).catch(() => null));
      const S = c0.quote?.price || s.price, near = c0.exp && (c0.exp - now / 1e3) / 864e2 < 2 ? all.slice(1) : all;   // özet: en yakın vade 2 günden kısaysa sonrakiler
      const snap = chainSnap(near.length ? near : all, S); if (snap) chains[s.sym] = snap;
      return flowOf(s, c0.exp && (c0.exp - now / 1e3) / 864e2 < 7 ? all : [c0], now / 1e3);
    })));
  }
  return { rows: rankFlow(out), chains };
}
