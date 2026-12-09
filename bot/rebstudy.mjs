// 🔄 DÖNÜŞ ÖLÇÜMÜ (#26, 2026-12-10) — saf hesap: araştırma (research/rebound.mjs) + test + site ikizi aynı biçimleyici.
// CALL dipten = canlı kural (RSI2 < 5 · 200G üstü · 20G ort − 2 ATR altı) · PUT zirveden = ayna (RSI2 > 95 · 20G ort + 2 ATR üstü; 200G şartı yok, seçenek olarak ölçülür).
// Çıkış (canlı): hedef CALL max(10G ort, giriş +%1) / PUT min(10G ort, giriş −%1) · stop giriş ∓ 2 ATR · en çok 10 işlem günü. Aynı gün stop + hedef → stop (temkinli).
// Seçenek ailesi: seçim ≤ 2022 (plasebo / eşli bootstrap + Benjamini-Hochberg), 2023+ yalnız son test (aynı yön). Canlı kural DEĞİŞMEZ — kanıt = öneri (onay).
// Opsiyon getirisi MODEL TAHMİNİ: ATM, ~25 takvim günü, IV ≈ 20G tarihsel oynaklık × 1.15 (giriş ve çıkışta ayrı), %4 gidiş-dönüş maliyet — gerçek opsiyon fiyatı değil.
import { bs } from "../options/bs.mjs";
import { gate, circOf, pairBoot, bhKeys, GATE } from "./gate.mjs";

export const REB_FILE = "abd_reb.json", REB_V = 1;
export const RB = { RSI: 5, DEEP: 2, STOP: 2, HOLD: 10, TRAIN_END: "2022-12-31", OPT_T: 25, IV_K: 1.15, OPT_COST: 0.04 };
const day = ts => new Date(ts).toISOString().slice(0, 10);

// Göstergeler (bot/rebound.mjs reboundSignal ile aynı tanım): RSI(2) son 10 mumdan Wilder · ATR14 son 15 mum basit · SMA
export function series(rows) {
  const c = rows.map(r => r.close), n = c.length, P = [0];
  for (let i = 0; i < n; i++) P.push(P[i] + c[i]);
  const sma = (i, k) => (i + 1 >= k ? (P[i + 1] - P[i + 1 - k]) / k : null);
  const rsi2 = i => { if (i < 11) return null; let g = 0, l = 0;
    for (let j = i - 9, k = 0; j <= i; j++, k++) { const d = c[j] - c[j - 1], up = Math.max(d, 0), dn = Math.max(-d, 0);
      if (k < 2) { g += up / 2; l += dn / 2; } else { g = (g + up) / 2; l = (l + dn) / 2; } }
    return l === 0 ? 100 : 100 - 100 / (1 + g / l); };
  const atr = i => { if (i < 14) return null; let s = 0;
    for (let j = i - 13; j <= i; j++) s += Math.max(rows[j].high - rows[j].low, Math.abs(rows[j].high - c[j - 1]), Math.abs(rows[j].low - c[j - 1]));
    return s / 14; };
  const hv = i => { if (i < 21) return null; const r = []; for (let j = i - 19; j <= i; j++) r.push(Math.log(c[j] / c[j - 1]));
    const m = r.reduce((a, b) => a + b, 0) / r.length; return Math.sqrt(r.reduce((a, b) => a + (b - m) ** 2, 0) / (r.length - 1) * 252); };
  return { c, sma, rsi2, atr, hv };
}
// Sinyal: dir "C" dipten · "P" zirveden. o: { rsi, deep, need200 (C: üstü şart) }
export function sigAt(S, i, dir, o = {}) {
  const r = o.rsi ?? RB.RSI, k = o.deep ?? RB.DEEP, x = S.rsi2(i), s200 = S.sma(i, 200), s20 = S.sma(i, 20), A = S.atr(i), cl = S.c[i];
  if (x == null || s200 == null || s20 == null || !A) return false;
  if (dir === "C") return x < r && (o.need200 === false || cl > s200) && (k == null || cl <= s20 - k * A);
  return x > 100 - r && (k == null || cl >= s20 + k * A);
}
// İşlem: giriş i kapanışı. o: { stop: ATR katı, exit: "hedef" | "s5" | "t3" } → { r, days, j, px, why } | null (veri bitti → açık)
export function simTrade(rows, S, i, dir, o = {}) {
  const e = S.c[i], A = S.atr(i), s10 = S.sma(i, 10), k = o.stop ?? RB.STOP, ex = o.exit || "hedef", up = dir === "C";
  if (!A || s10 == null) return null;
  const tgt = up ? Math.max(s10, e * 1.01) : Math.min(s10, e * 0.99), stp = up ? e - k * A : e + k * A;
  for (let j = i + 1; j <= i + RB.HOLD; j++) {
    const b = rows[j]; if (!b) return null;
    let px = null, why = null;
    if (up ? b.low <= stp : b.high >= stp) { px = up ? Math.min(b.open || stp, stp) : Math.max(b.open || stp, stp); why = "stop"; }
    else if (ex === "hedef" && (up ? b.high >= tgt : b.low <= tgt)) { px = up ? Math.max(b.open || tgt, tgt) : Math.min(b.open || tgt, tgt); why = "hedef"; }
    else if (ex === "s5" && (up ? S.c[j] > S.sma(j, 5) : S.c[j] < S.sma(j, 5))) { px = S.c[j]; why = "5G"; }
    else if (ex === "t3" && j - i >= 3) { px = S.c[j]; why = "3 gün"; }
    else if (j === i + RB.HOLD) { px = S.c[j]; why = "süre"; }
    if (px != null) return { r: +(up ? px / e - 1 : 1 - px / e).toFixed(5), days: j - i, j, px, why };
  }
  return null;
}
// Opsiyon model tahmini (ATM, RB.OPT_T takvim günü) — giriş/çıkış IV ayrı (oynaklık düşüşü dahil)
export function optEst(S, i, t, dir) {
  const e = S.c[i], h0 = S.hv(i), h1 = S.hv(t.j); if (!h0 || !h1) return null;
  const iv = h => Math.min(2, Math.max(0.12, h * RB.IV_K)), T0 = RB.OPT_T / 365, T1 = Math.max(0.5, RB.OPT_T - t.days * 1.4) / 365;
  const v0 = bs(dir, e, e, T0, 0.04, 0, iv(h0)).price, v1 = bs(dir, t.px, e, T1, 0.04, 0, iv(h1)).price;
  return v0 > 0 ? +(v1 / v0 - 1 - RB.OPT_COST).toFixed(4) : null;
}
// Seçenek ailesi (önceden ilan edildi — sonuca bakmadan): f = süzgeç (temel işlemlerin alt kümesi ↔ geri kalanı), x = çıkış (aynı girişler, eşli)
export const VARS = {
  rsi2: { lab: "RSI2 daha uç (< 2 / > 98)", f: t => t.rsi < 2 || t.rsi > 98 },
  deep3: { lab: "Derinlik 3 ATR", f: t => t.deep >= 3 },
  vix: { lab: "VIX ≥ 20", f: t => t.vix >= 20 },
  spy: { lab: "SPY 200G üstü", f: t => t.spy200 === true },
  h200: { lab: "Hisse 200G altı (PUT)", f: t => t.h200 === false, only: "P" },
  mom: { lab: "Momentum lideri", f: t => t.mom === true },
  st3: { lab: "Stop 3 ATR", x: "st3" },
  st4: { lab: "Stop 4 ATR", x: "st4" },
  s5: { lab: "Çıkış: kapanış 5G ort geçince", x: "s5" },
  t3: { lab: "Çıkış: 3 gün", x: "t3" },
};
const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
const agg = a => (a.length ? { n: a.length, avg: +mean(a).toFixed(4), win: +(a.filter(v => v > 0).length / a.length).toFixed(3) } : { n: 0, avg: null, win: null });
// trades: [{ d, dir, r, days, opt, rsi, deep, vix, spy200, h200, mom, alt: { st3, st4, s5, t3 } }] · rnd: [{ d, dir, r }] rastgele gün (aynı çıkış)
export function rebStudy(trades, rnd, d = null) {
  const out = { d, v: REB_V, from: null, to: null };
  for (const dir of ["C", "P"]) {
    const T = trades.filter(t => t.dir === dir).sort((a, b) => (a.d < b.d ? -1 : 1)), R0 = (rnd || []).filter(t => t.dir === dir);
    if (T.length < 30) { out[dir] = null; continue; }
    out.from = out.from && out.from < T[0].d ? out.from : T[0].d; out.to = out.to && out.to > T.at(-1).d ? out.to : T.at(-1).d;
    const rows = [...T.map(t => ({ d: t.d, tag: true, v: t.r })), ...R0.map(t => ({ d: t.d, tag: false, v: t.r }))].sort((a, b) => (a.d < b.d ? -1 : 1));
    const g = gate(rows, 1, GATE.R, 7, circOf(rows.map(x => x.d), 14)), Y = {};
    for (const t of T) (Y[t.d.slice(0, 4)] ||= []).push(t.r);
    const op = T.map(t => t.opt).filter(Number.isFinite);
    const base = { ...agg(T.map(t => t.r)), days: +mean(T.map(t => t.days)).toFixed(1), rnd: agg(R0.map(t => t.r)), p: g.p ?? null, dd: g.d ?? null, t3: g.t3 ?? null,
      yr: Object.keys(Y).sort().map(y => ({ y, ...agg(Y[y]) })), opt: agg(op) };
    const tr = T.filter(t => t.d <= RB.TRAIN_END), te = T.filter(t => t.d > RB.TRAIN_END), V = {};
    for (const [k, v] of Object.entries(VARS)) {
      if (v.only && v.only !== dir) continue;
      const one = xs => { if (v.f) { const y = xs.filter(v.f), n = xs.filter(t => !v.f(t));
          return { diff: y.length && n.length ? +(mean(y.map(t => t.r)) - mean(n.map(t => t.r))).toFixed(4) : null, ny: y.length, nn: n.length, avg: y.length ? +mean(y.map(t => t.r)).toFixed(4) : null }; }
        const pr = xs.filter(t => Number.isFinite(t.alt?.[v.x]));
        return { diff: pr.length ? +(mean(pr.map(t => t.alt[v.x] - t.r))).toFixed(4) : null, ny: pr.length, nn: pr.length, avg: pr.length ? +mean(pr.map(t => t.alt[v.x])).toFixed(4) : null }; };
      const a = one(tr), b = one(te);
      let p = null;
      if (v.f) { const rw = tr.map(t => ({ d: t.d, tag: v.f(t), v: t.r })); p = gate(rw, 1, GATE.R, 7, circOf(rw.map(x => x.d), 14)).p ?? null; }
      else p = pairBoot(tr.filter(t => Number.isFinite(t.alt?.[v.x])).map(t => ({ d: t.d, a: t.alt[v.x], b: t.r })), GATE.R, 7, 14)?.p ?? null;
      V[k] = { lab: v.lab, tr: a, te: b, p };
    }
    const B = bhKeys(Object.entries(V).map(([k, s]) => [k, s.p]));
    for (const [k, s] of Object.entries(V)) { s.bh = B.has(k); s.ok = !!(s.bh && s.te.diff > 0 && s.te.ny >= 20 && s.te.nn >= 20); }
    out[dir] = { base, vars: V };
  }
  return out;
}
// Telegram + site (panel rebTxt ikizi — test/parity: aynı girdi → aynı metin)
export const fmtReb = R => { if (!R || (!R.C && !R.P)) return [];
  const p = v => (v == null ? "—" : `${v >= 0 ? "+" : "−"}%${Math.abs(v * 100).toFixed(2)}`), pt = v => (Number.isFinite(v) ? ` · p ${v < 0.01 ? v.toFixed(3) : v.toFixed(2)}` : "");
  const dt = d => (Array.isArray(d) ? ` · dönem ${d.map(x => (x == null ? "–" : x ? "✓" : "✗")).join("")}` : ""), L = [`🔄 DÖNÜŞ ÖLÇÜMÜ (hacimli ilk ${R.n100 ?? 100} · ${R.from} → ${R.to} · hisse getirisi maliyetsiz · opsiyon = model tahmini)`];
  for (const [dir, lab] of [["C", "CALL dipten (canlı kural)"], ["P", "PUT zirveden (ayna kural)"]]) { const X = R[dir]; if (!X) continue; const b = X.base;
    L.push(`${lab}: ${b.n} işlem · ort ${p(b.avg)} · isabet %${Math.round(b.win * 100)} · ${b.days} gün ↔ rastgele gün ${p(b.rnd.avg)}${pt(b.p)}${dt(b.dd)}${b.p != null && b.p <= 0.05 && b.t3 ? " ✓ kenar kanıtlı" : " · kenar kanıtlı değil"}`,
      `   Opsiyon (model, ATM ~25 gün, oynaklık düşüşü + %4 maliyet dahil): ort ${p(b.opt.avg)} · isabet %${b.opt.win == null ? "—" : Math.round(b.opt.win * 100)}`,
      `   Yıllar: ${b.yr.map(y => `${y.y} ${p(y.avg)} (${y.n})`).join(" · ")}`);
    const V = Object.values(X.vars);
    L.push(`   Seçenekler (seçim ≤ 2022 · çoklu deneme düzeltmesi · 2023+ son test):`, ...V.map(s => `   ${s.ok ? "✓" : s.bh ? "↺" : "·"} ${s.lab}: eğitim fark ${p(s.tr.diff)} (${s.tr.ny})${pt(s.p)}${s.bh ? " ✓" : ""} · son test ${p(s.te.diff)} (${s.te.ny})${s.ok ? " → aday" : s.bh ? " → son testte tutmadı" : ""}`));
  }
  const n = ["C", "P"].flatMap(d => Object.values(R[d]?.vars || {}).filter(s => s.ok)).length;
  L.push(`→ ${n ? `${n} seçenek aday (eğitim + son test aynı yön) — canlı kural yalnız onayınla değişir` : "kanıtlı seçenek yok — canlı kural değişmez"} · stopsuz işlem ölçülmez (kural)`);
  return L; };
export { day as rebDay };
