// ⚡🧾 Ani hareket OPSİYON varyantları (salt ölçüm, canlıya dokunmaz): node research/aniopt.mjs
// Canlı dedektör (detectFast) geçmiş 1 dk SIP mumlarında yeniden oynatılır; her sinyalde Alpaca 1 dk opsiyon mumlarıyla varyantlar:
//   vade: yakın (canlıdaki gibi: ETF aynı gün, hisse bu Cuma) · 1 hafta+ (≥ 5 gün) · ay (≥ 25 gün)
//   kontrat: ATM · ITM (bir adım içeride) · yön: takip (canlı) · ters · tutuş: 30 / 60 dk
// Maliyet: her bacakta alış-satış yarısı max(%2.5, $0.03) + $0.65/kontrat · ilk işlem 10 dk içinde değilse dolmadı.
// Kontrol: aynı sembol/günde rastgele dakika + aynı yön, aynı varyant (plasebo) · kapı: bot/gate.mjs + BH.
import { intradayBars, optionBars, alpacaEnabled } from "../data/alpaca.mjs";
import { nyParts } from "../data/market.mjs";
import { FAST, detectFast } from "../bot/fast.mjs";
import { occ } from "../options/backtest.mjs";
import { gate, rng, bhKeys } from "../bot/gate.mjs";
import { nextFri } from "./optlevel.mjs";

export const AO = { DAYS: +(process.env.ANI_DAYS || 60), FILL_MS: 10 * 60e3, HS: 0.025, HS_MIN: 0.03, FEE: 0.0065, HOLD: [30, 60], LAST_MIN: 900, CTRL_P: 0.6, ITM: 0.015 };
const ETF = new Set(["SPY", "QQQ", "IWM"]);
// gerçekçi alış-satış: yarı fark en az 3 sent (ucuz kontratta oran büyür)
export const aoRet = (en, ex, cost = true) => { if (!(en > 0) || !(ex >= 0)) return null; if (!cost) return ex / en - 1;
  const b = en + Math.max(AO.HS * en, AO.HS_MIN) + AO.FEE, s = Math.max(0, ex - Math.max(AO.HS * ex, AO.HS_MIN)) - AO.FEE; return s / b - 1; };
export const expsOf = (d, etf) => ({ yakin: etf ? d : nextFri(d, 0), hafta: nextFri(d, 5), ay: nextFri(d, 25) });
// aday strike'lar: yaygın adımlar, fiyatın ±%5'i, fiyata en yakın 10
export const candK = S => [...new Set([1, 2.5, 5, 10].flatMap(inc => [-3, -2, -1, 0, 1, 2, 3].map(k => +(Math.round(S / inc) * inc + k * inc).toFixed(2))))].filter(K => K > 0 && Math.abs(K / S - 1) <= 0.05).sort((a, b) => Math.abs(a - S) - Math.abs(b - S)).slice(0, 10);
// işlem gören adaylardan ATM (en yakın) ve ITM (C: K ≤ S(1−ITM) · P: K ≥ S(1+ITM), en yakını)
export function pickK(S, dir, has) {
  const ks = candK(S).filter(has); if (!ks.length) return {};
  const itm = ks.filter(K => (dir === "C" ? K <= S * (1 - AO.ITM) : K >= S * (1 + AO.ITM))).sort((a, b) => Math.abs(a - S) - Math.abs(b - S))[0];
  return { atm: ks[0], itm };
}
export function fill(bars, t0, t1) {
  const b = (bars || []).filter(x => x.t >= t0 && x.t < t1).sort((a, c) => a.t - c.t);
  return b.length && b[0].t <= t0 + AO.FILL_MS && b[0].o >= 0.05 ? { en: b[0].o, ex: b.at(-1).c } : null;
}
// bir giriş anı için tüm varyantlar → { "yakin·atm·takip·30": ret, … } (dolmayan varyant yok)
async function variants(sym, d, S, dir, t0) {
  const ex = expsOf(d, ETF.has(sym)), dirs = { takip: dir, ters: dir === "C" ? "P" : "C" }, ks = candK(S), syms = [];
  for (const e of Object.values(ex)) for (const dd of Object.values(dirs)) for (const K of ks) syms.push(occ(sym, e, dd, K));
  const ob = await optionBars([...new Set(syms)], new Date(t0 - 60e3).toISOString(), new Date(t0 + (Math.max(...AO.HOLD) + 2) * 60e3).toISOString(), "1Min");
  if (!ob) return null;
  const out = {};
  for (const [en, e] of Object.entries(ex)) for (const [dn, dd] of Object.entries(dirs)) {
    const k = pickK(S, dd, K => (ob[occ(sym, e, dd, K)] || []).length);
    for (const [kn, K] of Object.entries(k)) if (K != null) for (const h of AO.HOLD) {
      const f = fill(ob[occ(sym, e, dd, K)], t0, t0 + h * 60e3); if (f) { out[`${en}·${kn}·${dn}·${h}`] = aoRet(f.en, f.ex); out[`${en}·${kn}·${dn}·${h}·0`] = aoRet(f.en, f.ex, false); }
    }
  }
  return out;
}
const am = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0), pc = x => (x >= 0 ? "+" : "−") + Math.abs(x * 100).toFixed(1) + "%";

if (import.meta.url === `file://${process.argv[1]}`) {
  if (!alpacaEnabled()) { console.log("Alpaca anahtarı yok"); process.exit(1); }
  const start = new Date(Math.max(Date.parse("2024-02-05"), Date.now() - AO.DAYS * 1.45 * 864e5)).toISOString()   // Alpaca opsiyon geçmişi Şubat 2024'ten, rnd = rng(13), R = {}, add = (k, row) => (R[k] ||= []).push(row);
  let nS = 0, nC = 0, nErr = 0;
  for (const sym of FAST.SYMS) {
    const all = (await intradayBars([sym], start, "1Min", { feed: "sip", maxPages: 80 }).catch(() => null))?.[sym] || [], days = {};
    for (const x of all) { const p = nyParts(new Date(x.ts)); if (p.mins >= 570 && p.mins < 960) (days[p.date] ||= []).push(x); }
    for (const [d, b] of Object.entries(days).sort()) {
      if (b.length < 300) continue;
      let cool = -1e9;
      for (let i = FAST.MIN_BARS; i < b.length - 1; i++) {
        if (i - cool < FAST.COOL_MS / 60e3 || nyParts(new Date(b[i].ts)).mins > AO.LAST_MIN) continue;
        const s = detectFast(b.slice(0, i + 1), null, ETF.has(sym));
        if (!s || !["burst", "turn", "reversal"].includes(s.kind)) continue;
        cool = i; nS++;
        const t = b[i + 1].ts, v = await variants(sym, d, b[i + 1].open, s.dir, t); if (!v) { nErr++; continue; }
        for (const [k, x] of Object.entries(v)) add(k, { t, tag: 1, v: x });
        if (rnd() < AO.CTRL_P) { const j = FAST.MIN_BARS + Math.floor(rnd() * (Math.min(b.length - 2, 330) - FAST.MIN_BARS)), w = await variants(sym, d, b[j + 1].open, s.dir, b[j + 1].ts);
          if (w) { nC++; for (const [k, x] of Object.entries(w)) add(k, { t: b[j + 1].ts, tag: 0, v: x }); } }
      }
    }
  }
  console.log(`SONUÇ\n⚡🧾 Ani hareket opsiyon varyantları (son ~${AO.DAYS} işlem günü, ${FAST.SYMS.length} sembol, ${nS} sinyal ↔ ${nC} rastgele kontrol, veri hatası ${nErr})`);
  if (!nS) process.exit(1);
  const res = [];
  for (const k of Object.keys(R).filter(k => !k.endsWith("·0"))) {
    const rows = R[k].sort((a, b) => a.t - b.t), f = rows.filter(x => x.tag).map(x => x.v), c = rows.filter(x => !x.tag).map(x => x.v), g = gate(rows, 1), f0 = (R[k + "·0"] || []).filter(x => x.tag).map(x => x.v);
    res.push({ k, n: f.length, m: am(f), m0: am(f0), c: am(c), hit: f.filter(x => x > 0).length / Math.max(1, f.length), med: [...f].sort((a, b) => a - b)[f.length >> 1] ?? 0, g, d: am(f) - am(c) });
  }
  const bh = bhKeys(res.map(r => [r.k, r.g.p]));
  for (const r of res.sort((a, b) => b.m - a.m)) {
    const dn = (r.g.d || []).map(x => (x == null ? "·" : x ? "✓" : "✗")).join(""), ok = r.g.t3 === true && r.g.pl != null && r.d > r.g.pl && r.m > 0 && bh.has(r.k);
    console.log(`${ok ? "✅" : r.m > 0 ? "◐" : "·"} ${r.k} dk: ${r.n} işlem · ort ${pc(r.m)} (maliyetsiz ${pc(r.m0)}) · medyan ${pc(r.med)} · isabet %${Math.round(r.hit * 100)} ↔ rastgele ${pc(r.c)} · fark ${pc(r.d)} · plasebo ${r.g.pl != null ? pc(r.g.pl) : "—"} · p ${r.g.p ?? "—"} · ${dn}`);
  }
  console.log(`(vade·kontrat·yön·tutuş · ${res.length} varyant, BH %10 · ✅ = kapıyı geçti, onay gerekir · canlıya geçiş YOK)`);
}
