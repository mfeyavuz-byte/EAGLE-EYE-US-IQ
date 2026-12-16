// 📏 HİSSE AL PORTFÖY ÖLÇÜMÜ (#97, salt ölçüm, canlıya dokunmaz): node research/olcum.mjs [--hizli]
// Aday = canlı analyze + pickOf. Eşikler ve varyantlar: research/ON-KAYIT-97.md (sonuçtan önce yazıldı).
import { gate, bhKeys, rng, dsr } from "../bot/gate.mjs";
import { garch11, garchVol, logRets } from "../bot/quant.mjs";
import { CFG, pickOf } from "../spot/scan.mjs";
import { TRAIN_FROM } from "./period.mjs";

export const OLC = { STOP: 2.5, HEDEF: 5, GUN: 21, MAL: 0.0005, RISK: 0.01, POS: 0.10, BRUT: 0.9, GUNLUK: 10, SEKTOR: 3, BLOK: 21, R: 2000, PLS: 200 };
export const VAR = {
  STG2: { aile: "sinyal", ad: "Stage-2", suz: c => c.st2 },
  SKER: { aile: "sinyal", ad: "verimlilik sırası", puan: c => c.er },
  KES15: { aile: "sinyal", ad: "52H + momentum ilk %15", suz: c => c.kes },
  RSI63: { aile: "sinyal", ad: "RSI < 63", suz: c => c.rsi < 63 },
  RR3: { aile: "sinyal", ad: "hedef 7,5 ATR", hedef: 7.5 },
  SEK: { aile: "sinyal", ad: "güçlü sektör önce", puan: c => (c.sekG ? 1e6 : 0) + c.mom },
  BE1: { aile: "sinyal", ad: "+1R'de başabaş", be: 1 },
  UZ8: { aile: "sinyal", ad: "SMA20 uzaklığı ≤ %8", suz: c => c.uz <= 0.08 },
  Z52: { aile: "sinyal", ad: "zirveye yakın da", z52: true },
  GARCH: { aile: "risk", ad: "GARCH boyut", boyut: c => Math.max(0.5, Math.min(1.5, 0.025 / c.sig())) },
  FREN: { aile: "risk", ad: "hesap düşüş freni", fren: true },
  REJ: { aile: "risk", ad: "kötü rejimde ½", rej: true },
  ISI: { aile: "risk", ad: "açık risk ≤ %6", isi: 0.06 },
  POS5: { aile: "risk", ad: "pozisyon ≤ %5", pos: 0.05 },
};
export const ort = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
const sapma = a => { const m = ort(a); return Math.sqrt(ort(a.map(x => (x - m) ** 2))); };
export const sharpe = r => { const s = sapma(r); return s > 0 ? ort(r) / s * Math.sqrt(252) : 0; };

// Sembol dizileri. Her değer yalnız i. günün kapanışına kadarki veriyi kullanır.
export function hazirla(rows, gunler) {
  const n = rows.length, c = rows.map(b => b.close), h = rows.map(b => b.high), l = rows.map(b => b.low), o = rows.map(b => b.open), v = rows.map(b => b.volume || 0);
  const P = [0], V = [0]; for (let i = 0; i < n; i++) { P.push(P[i] + c[i]); V.push(V[i] + v[i]); }
  const sma = (i, k) => (i >= k - 1 ? (P[i + 1] - P[i + 1 - k]) / k : NaN);
  const atr = Array(n).fill(NaN); let a = 0;
  for (let i = 1; i < n; i++) { const tr = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1])); a = i <= 14 ? a + tr / 14 : (a * 13 + tr) / 14; if (i >= 14) atr[i] = a; }
  return { rows, gunler, n, c, h, l, o, v, atr, sma,
    dv: i => (i >= 20 ? (V[i] - V[i - 20]) / 20 * c[i] : 0),                       // canlı: önceki 20 günün ort. hacmi × fiyat
    mom: i => (i >= 252 && c[i - 252] > 0 ? c[i - 21] / c[i - 252] - 1 : null),
    hi52: i => { let m = 0; for (let j = Math.max(0, i - 251); j <= i; j++) if (h[j] > m) m = h[j]; return m ? c[i] / m : 0; },
    sok: i => { if (i < 69) return 0; const v50 = (V[i - 10] - V[i - 60]) / 50; let s = 0; for (let j = i - 9; j <= i; j++) { const d = c[j] / c[j - 1] - 1; if (v50 > 0 && v[j] >= 3 * v50 && Math.abs(d) > Math.abs(s)) s = d; } return s; },
    er: i => { let t = 0; for (let j = i - 19; j <= i; j++) t += Math.abs(c[j] - c[j - 1]); return t > 0 ? Math.abs(c[i] - c[i - 20]) / t : 0; },
    st2: i => { const k = i - 1; return k >= 252 && c[k] > sma(k, 50) && sma(k, 50) > sma(k, 150) && sma(k, 150) > sma(k, 200) && sma(k, 200) > sma(k - 20, 200); } };
}
// Tek işlem: sinyal i, giriş i+1 açılışı. Dönüş: { g, gp, j, cp, r (net), R } | null (seviye dışında açılış ya da veri yok)
export function islem(x, i, { stop, hedef, be = 0 }) {
  const g = i + 1; if (g >= x.n) return null;
  const gp = x.o[g]; if (!(gp > stop && gp < hedef)) return null;
  let s = stop; const ilk = gp - stop;
  for (let j = g; j < x.n; j++) {
    let cp = null;
    if (x.l[j] <= s) cp = j > g ? Math.min(x.o[j], s) : s;
    else if (x.h[j] >= hedef) cp = j > g ? Math.max(x.o[j], hedef) : hedef;
    else if (j - g + 1 >= OLC.GUN) cp = x.c[j];
    if (cp != null) { const r = cp * (1 - OLC.MAL) / (gp * (1 + OLC.MAL)) - 1; return { g, gp, j, cp, r, R: r * gp / ilk }; }
    if (be && x.h[j] >= gp + be * ilk) s = Math.max(s, gp);
  }
  return { g, gp, j: x.n - 1, cp: x.c[x.n - 1], r: x.c[x.n - 1] * (1 - OLC.MAL) / (gp * (1 + OLC.MAL)) - 1, R: (x.c[x.n - 1] - gp) / ilk, acik: !x.bitti };   // borsadan çıkan hisse: son kapanışta kapanmış sayılır
}
// Portföy. gunler: takvim · aday(d) → o günün kapanışındaki adaylar · kotu(d) rejim. Dönüş { eq, ret, isl, brut }
export function portfoy(gunler, aday, D, v = {}, kotu = () => false) {
  let nakit = 1, zirve = 1, son = 1; const poz = new Map(), eq = [], isl = [], brut = []; let bekle = [];
  for (const d of gunler) {
    const dd = son / zirve - 1, carp0 = (v.fren ? (dd <= -0.15 ? 0.25 : dd <= -0.10 ? 0.5 : 1) : 1);
    // açılış: dünün adayları
    let deger = 0, risk = 0; for (const p of poz.values()) { deger += p.q * p.px; risk += p.q * Math.max(0, p.px - p.stop); }
    for (const b of bekle) {
      if (poz.has(b.sym)) continue;
      const x = D[b.sym], t = islem(x, b.i, { stop: b.stop, hedef: b.hedef, be: v.be }); if (!t || x.gunler[t.g] !== d) continue;
      const carp = carp0 * (v.rej && b.kotu ? 0.5 : 1) * (v.boyut ? v.boyut(b) : 1);
      let q = Math.min(son * OLC.RISK * carp / (b.fiyat - b.stop), son * (v.pos || OLC.POS) / b.fiyat, Math.max(0, OLC.BRUT * son - deger) / t.gp, Math.max(0, nakit) / t.gp);
      if (v.isi) q = Math.min(q, Math.max(0, v.isi * son - risk) / (t.gp - b.stop));
      if (q * t.gp < 0.002 * son) continue;
      nakit -= q * t.gp * (1 + OLC.MAL); deger += q * t.gp; risk += q * (t.gp - b.stop);
      poz.set(b.sym, { q, t, stop: b.stop, px: t.gp, x, k: t.g, d });
    }
    // gün sonu: çıkışlar ve değerleme
    let top = 0;
    for (const [s, p] of poz) {
      while (p.k < p.x.n && p.x.gunler[p.k] < d) p.k++;
      if (p.k >= p.t.j && p.x.gunler[p.t.j] <= d) { nakit += p.q * p.t.cp * (1 - OLC.MAL); isl.push({ sym: s, d: p.d, c: d, r: p.t.r, R: p.t.R, w: p.q * p.t.gp / son, acik: p.t.acik }); poz.delete(s); continue; }
      if (p.x.gunler[p.k] === d) p.px = p.x.c[p.k]; top += p.q * p.px;
    }
    son = nakit + top; zirve = Math.max(zirve, son); eq.push(son); brut.push(top / son);
    const A = aday(d).filter(c => (v.z52 || !c.yakin) && (!v.suz || v.suz(c))), pu = v.puan || (c => c.mom), sek = {}; bekle = [];
    for (const c of [...A].sort((a, b) => pu(b) - pu(a))) {
      if (bekle.length >= OLC.GUNLUK) break; if (c.sek && (sek[c.sek] || 0) >= OLC.SEKTOR) continue;
      if (c.sek) sek[c.sek] = (sek[c.sek] || 0) + 1;
      bekle.push({ ...c, stop: c.fiyat - OLC.STOP * c.atr, hedef: c.fiyat + (v.hedef || OLC.HEDEF) * c.atr, kotu: kotu(d) });
    }
  }
  return { eq, ret: eq.map((e, k) => e / (k ? eq[k - 1] : 1) - 1), isl, brut: ort(brut) };
}
export const dusus = eq => { let z = 1, m = 0; for (const e of eq) { z = Math.max(z, e); m = Math.min(m, e / z - 1); } return m; };
export const yillik = eq => eq[eq.length - 1] ** (252 / eq.length) - 1;
// Eşli blok bootstrap: aynı günler iki seride birlikte örneklenir. ist: "ort" günlük fark · "sharpe" Sharpe farkı
export function blokP(a, b, ist = "ort", R = OLC.R, blk = OLC.BLOK, seed = 97) {
  const n = a.length, K = Math.ceil(n / blk), r = rng(seed); if (n < blk * 4) return null;
  const pre = z => { const s = [0], k = [0]; for (let i = 0; i < 2 * n; i++) { const x = z[i % n]; s.push(s[i] + x); k.push(k[i] + x * x); } return { s, k }; }, A = pre(a), B = pre(b);
  const H = (S, T, m) => { const o = S / m, w = T / m - o * o; return w > 0 ? o / Math.sqrt(w) * Math.sqrt(252) : 0; };
  let le = 0; for (let q = 0; q < R; q++) { let sa = 0, ka = 0, sb = 0, kb = 0;
    for (let j = 0; j < K; j++) { const i = Math.floor(r() * n), e = i + blk; sa += A.s[e] - A.s[i]; ka += A.k[e] - A.k[i]; sb += B.s[e] - B.s[i]; kb += B.k[e] - B.k[i]; }
    const m = K * blk; if ((ist === "ort" ? sa - sb : H(sa, ka, m) - H(sb, kb, m)) <= 0) le++; }
  return (1 + le) / (R + 1);
}
export function kiyas(gunler, T, X, aile) {
  const f = (z, a, b) => z.slice(a, b), n = gunler.length, u = [0, Math.floor(n / 3), Math.floor(2 * n / 3), n], olc = aile === "risk" ? sharpe : ort;
  const t3 = [0, 1, 2].map(k => olc(f(X.ret, u[k], u[k + 1])) > olc(f(T.ret, u[k], u[k + 1])));
  const Y = [...new Set(gunler.map(d => d.slice(0, 4)))], iyi = Y.filter(y => { const ix = gunler.map((d, k) => (d.startsWith(y) ? k : -1)).filter(k => k >= 0), a = ix[0], b = ix[ix.length - 1] + 1; return olc(f(X.ret, a, b)) > olc(f(T.ret, a, b)); }).length;
  // 🔗 eşleştirme: aynı hisse + aynı giriş günü. Değişen = yalnız birinde olan ya da sonucu farklı olan işlem
  const M = new Map(T.isl.map(z => [z.sym + z.d, z])), K = new Set(X.isl.map(z => z.sym + z.d));
  const yeni = X.isl.filter(z => !M.has(z.sym + z.d)), cikan = T.isl.filter(z => !K.has(z.sym + z.d)), fark = X.isl.filter(z => { const m = M.get(z.sym + z.d); return m && (Math.abs(m.r - z.r) > 1e-9 || Math.abs(m.w - z.w) > 0.1 * m.w); });
  return { p: blokP(X.ret, T.ret, aile === "risk" ? "sharpe" : "ort"), t3, iyi, yil: Y.length, degisen: yeni.length + cikan.length + fark.length, yeni, cikan };
}
export function kapi(aile, k, T, X, bh) {
  const dT = -dusus(T.eq), dX = -dusus(X.eq), yT = yillik(T.eq), yX = yillik(X.eq), yil = k.iyi / k.yil >= 0.6;
  return aile === "risk" ? { bh, yil, dd: dX <= 0.9 * dT, getiri: yT > 0 && yX >= 0.8 * yT } : { bh, degisen: k.degisen >= 30, t3: k.t3.every(Boolean), yil, dd: dX <= dT + 0.03 };
}
// 🚰 Aday hunisi: likit havuzda her süzgeç. Yalnız O süzgeçte elenenlerin sonucu, geçenlerden iyiyse süzgeç para kaybettiriyor olabilir
export const SUZ = {
  momentum: z => z.sira >= CFG.MOM_TOP, "zirveye %5+ uzak": z => z.hi < CFG.HI52_MAX, "zirveden ≤ %25": z => z.hi >= CFG.HI52_MIN,
  "SMA200 üstü": z => z.a200 > 0, "hacimli şok yok": z => z.sok > CFG.SHOCK_DOWN, "fiyat ≥ 10 (bölünme düzeltmeli)": z => z.fiyat >= CFG.MIN_PRICE_AL,
};
const pc = (x, k = 1) => (Number.isFinite(x) ? (x >= 0 ? "+" : "−") + Math.abs(x * 100).toFixed(k) + "%" : "—"), sy = x => (Number.isFinite(x) ? x.toFixed(2) : "—");

async function ana() {
  const HIZLI = process.argv.includes("--hizli"), { fetchHistory } = await import("../data/yahoo.mjs"), { loadUniverse, analyze, setMomCuts, dailyCache } = await import("../spot/scan.mjs"), { loadPit, memberAt } = await import("./pit.mjs"), { rebDay } = await import("../bot/rebstudy.mjs");
  setMomCuts(null);
  const PIT = await loadPit(TRAIN_FROM); if (!PIT) { console.log("SONUÇ\nHata: o gün S&P listesi alınamadı"); process.exit(1); }
  const meta = loadUniverse().meta, NOW = Object.entries(meta).filter(([, m]) => m?.dv > 0).sort((a, b) => b[1].dv - a[1].dv).slice(0, HIZLI ? 60 : +(process.env.RB_N || 500)).map(([s]) => s), NOWS = new Set(NOW);
  const all = [...new Set([...NOW, ...(HIZLI ? [...PIT.keys()].filter((_, k) => k % 8 === 0) : PIT.keys())])], D = {};
  const cek = async s => { const r = (await fetchHistory(s, "2015-06-01").catch(() => [])).filter(b => b.open > 0 && b.close > 0 && b.high > 0 && b.low > 0); return r.length >= 260 ? hazirla(r, r.map(b => rebDay(b.ts))) : null; };
  for (let q = 0; q < all.length; q += 8) await Promise.all(all.slice(q, q + 8).map(async s => { const x = await cek(s); if (x) D[s] = x; }));
  const spy = await cek("SPY"), vix = await cek("^VIX"); if (!spy || !vix) { console.log("SONUÇ\nHata: SPY ya da VIX verisi yok"); process.exit(1); }
  const VX = new Map(vix.gunler.map((d, i) => [d, vix.c[i]])), KOTU = new Map(spy.gunler.map((d, i) => [d, spy.c[i] < spy.sma(i, 50) || VX.get(d) > 25]));
  const SON = spy.gunler[Math.max(0, spy.n - 11)]; for (const x of Object.values(D)) x.bitti = x.gunler[x.n - 1] < SON;
  const gunler = spy.gunler.filter(d => d >= TRAIN_FROM), SI = new Map(spy.gunler.map((d, i) => [d, i])), spyR = gunler.map(d => { const i = SI.get(d); return spy.c[i] / spy.c[i - 1] - 1; });
  const L = ["SONUÇ", `📏 Hisse AL portföy ölçümü (#97) · ${gunler[0]} → ${gunler[gunler.length - 1]}${HIZLI ? " · ⚠ HIZLI DENEME: küçük örneklem, KARAR VERİLMEZ" : ""}`,
    `Veri: S&P üyelik ${PIT.size} hisse, fiyatı bulunan ${[...PIT.keys()].filter(k => D[k]).length} · bugünün evreni ${NOW.filter(k => D[k]).length}`, "Giriş ertesi açılış · yön başına maliyet %0,05 · temettü/faiz yok · eşikler: research/ON-KAYIT-97.md"];
  for (const [u, ad] of [["pit", "O GÜN S&P (karar)"], ["now", "BUGÜNÜN EVRENİ (iyimser, karar değil)"]]) {
    const gun = new Map(gunler.map(d => [d, []]));
    for (const [s, x] of Object.entries(D)) for (let i = 252; i < x.n; i++) { const d = x.gunler[i]; if (!gun.has(d) || !(u === "now" ? NOWS.has(s) : memberAt(PIT, s, d))) continue;
      if (x.dv(i) >= CFG.MIN_DVOL) gun.get(d).push({ sym: s, i, mom: x.mom(i), fiyat: x.c[i] }); }
    const AD = new Map(), HAV = new Map(), HU = {}, GEC = []; let elenSat = [], nHav = 0;
    for (const [d, a] of gun) {
      a.sort((p, q) => p.mom - q.mom); const n = a.length, sk = {}; nHav += n;
      a.forEach((z, k) => { const x = D[z.sym]; z.sira = n > 1 ? k / (n - 1) : 0.5; z.hi = x.hi52(z.i); z.a200 = x.c[z.i] / x.sma(z.i, 200) - 1; z.sok = x.sok(z.i); z.sek = meta[z.sym]?.sec || null; z.atr = x.atr[z.i];
        if (z.sek && z.i >= 60) (sk[z.sek] ||= []).push(x.c[z.i] / x.c[z.i - 60] - 1); });
      const so = Object.entries(sk).filter(([, v]) => v.length >= 3).map(([k, v]) => [k, ort(v)]), med = [...so].sort((p, q) => p[1] - q[1])[so.length >> 1]?.[1], guc = new Set(so.filter(z => z[1] >= med).map(z => z[0]));
      const hs = [...a].sort((p, q) => p.hi - q.hi); hs.forEach((z, k) => { z.bil = z.sira + (n > 1 ? k / (n - 1) : 0.5); });
      const esik = [...a].map(z => z.bil).sort((p, q) => q - p)[Math.max(0, Math.floor(n * 0.15) - 1)], ad = [];
      for (const z of a) {
        const dus = Object.entries(SUZ).filter(([, f]) => !f(z)).map(([k]) => k); if (dus.length > 1) continue;
        const tek = () => islem(D[z.sym], z.i, { stop: z.fiyat - OLC.STOP * z.atr, hedef: z.fiyat + OLC.HEDEF * z.atr });
        if (dus.length) { const t = tek(); if (t && !t.acik) (HU[dus[0]] ||= []).push({ d, r: t.r }); if (dus[0] !== "zirveye %5+ uzak") continue; }
        const x = D[z.sym], A = await analyze(z.sym, { daily: x.rows.slice(Math.max(0, z.i - 501), z.i + 1) }); dailyCache.clear(); if (!A) continue;   // canlı kod
        A.momRank = z.sira; const yakin = dus.length === 1, sec = yakin ? A.engSignal !== "SAT" : pickOf(A) === "AL", t = yakin ? null : tek();
        if (!yakin && t && !t.acik) (sec ? GEC : elenSat).push({ d, r: t.r }); if (!sec || !(A.atr > 0)) continue;
        let sg = null; ad.push({ ...z, atr: A.atr, rsi: A.rsi ?? 50, yakin, er: x.er(z.i), st2: x.st2(z.i), kes: z.bil >= esik, sekG: guc.has(z.sek), uz: x.c[z.i] / x.sma(z.i, 20) - 1,
          sig: () => (sg ??= (() => { const g = garch11(logRets(x.c.slice(Math.max(0, z.i - 250), z.i + 1))), q = garchVol(g, OLC.GUN); return q > 0 ? q / Math.sqrt(252) : 0.025; })()) });
      }
      AD.set(d, ad); HAV.set(d, a.filter(z => z.fiyat >= CFG.MIN_PRICE_AL && z.atr > 0));
    }
    HU["motor SAT demiyor"] = elenSat;
    const aday = d => AD.get(d) || [], kotu = d => !!KOTU.get(d), T = portfoy(gunler, aday, D, {}, kotu), kap = T.isl.filter(z => !z.acik);
    const b = ort(T.ret.map((r, k) => (r - ort(T.ret)) * (spyR[k] - ort(spyR)))) / sapma(spyR) ** 2, art = T.ret.map((r, k) => r - b * spyR[k]), alfa = ort(art) * 252, tA = ort(art) / (sapma(art) / Math.sqrt(art.length)), sEq = []; spyR.reduce((e, r) => (sEq.push(e * (1 + r)), e * (1 + r)), 1);
    L.push("", `══ ${ad} ══`, `TABAN (canlı kural): yıllık ${pc(yillik(T.eq))} · Sharpe ${sy(sharpe(T.ret))} · en kötü düşüş ${pc(dusus(T.eq))} · ${kap.length} işlem · isabet %${Math.round(kap.filter(z => z.r > 0).length / Math.max(1, kap.length) * 100)} · işlem başı ${pc(ort(kap.map(z => z.r)), 2)} · ort. yatırımda %${Math.round(T.brut * 100)}`,
      `SPY: yıllık ${pc(yillik(sEq))} · Sharpe ${sy(sharpe(spyR))} · en kötü düşüş ${pc(dusus(sEq))} · taban beta ${sy(b)} · alfa ${pc(alfa)}/yıl (t ${sy(tA)})`);
    // 🎲 rastgele portföy: aynı gün, tabanın o gün GERÇEKTEN açtığı kadar yeni işlem (maruziyet eşit kalsın)
    const yeniN = new Map(); for (const z of T.isl) yeniN.set(z.d, (yeniN.get(z.d) || 0) + 1); const ert = new Map(gunler.map((d, k) => [d, yeniN.get(gunler[k + 1]) || 0])), RP = []; for (let q = 0; q < (HIZLI ? 20 : OLC.PLS); q++) { const r = rng(1000 + q); const P = portfoy(gunler, d => { const n = ert.get(d), h = HAV.get(d) || [], o = new Set(); while (o.size < Math.min(n, h.length)) o.add(Math.floor(r() * h.length)); return [...o].map(k => ({ ...h[k], yakin: false, mom: r(), sek: null })); }, D, {}, kotu); RP.push([yillik(P.eq), sharpe(P.ret), dusus(P.eq)]); }
    const yz = (k, v) => Math.round(RP.filter(z => z[k] < v).length / RP.length * 100), py = yz(0, yillik(T.eq)), ps = yz(1, sharpe(T.ret));
    L.push(`🎲 Rastgele portföy (${RP.length}): yıllık ort ${pc(ort(RP.map(z => z[0])))} · Sharpe ${sy(ort(RP.map(z => z[1])))} · düşüş ${pc(ort(RP.map(z => z[2])))} → taban getiride %${py}, Sharpe'ta %${ps} dilimde ${py >= 95 && ps >= 95 ? "✅ seçim kenarı var" : "❌ seçim kenarı kanıtlanmadı"}`);
    L.push("", "YILLAR (taban ↔ SPY): " + [...new Set(gunler.map(d => d.slice(0, 4)))].map(y => { const f = z => z.filter((_, k) => gunler[k].startsWith(y)).reduce((e, r) => e * (1 + r), 1) - 1; return `${y.slice(2)}: ${pc(f(T.ret), 0)}↔${pc(f(spyR), 0)}`; }).join(" · "));
    const S = {}; for (const [k, v] of Object.entries(VAR)) { const X = portfoy(gunler, aday, D, v, kotu); S[k] = { X, k: kiyas(gunler, T, X, v.aile) }; }
    for (const aile of ["sinyal", "risk"]) {
      const A = Object.entries(S).filter(([k]) => VAR[k].aile === aile), BH = new Set(bhKeys(A.map(([k, z]) => [k, z.k.p])));
      L.push("", aile === "sinyal" ? "BIST GÖSTERGELERİ (tabana karşı)" : "RİSK KURALLARI (tabana karşı, Sharpe ile)");
      for (const [k, { X, k: q }] of A) { const K = kapi(aile, q, T, X, BH.has(k)), ok = Object.values(K).every(Boolean);
        L.push(`${ok ? "✅" : "❌"} ${k} ${VAR[k].ad}: yıllık ${pc(yillik(X.eq))} · Sharpe ${sy(sharpe(X.ret))} · düşüş ${pc(dusus(X.eq))} · p ${q.p?.toFixed(3) ?? "?"} · yıl ${q.iyi}/${q.yil} · dönem ${q.t3.map(z => (z ? "✓" : "✗")).join("")} · değişen ${q.degisen} (giren ${q.yeni.length}: ${pc(ort(q.yeni.map(z => z.r)), 2)} · çıkan ${q.cikan.length}: ${pc(ort(q.cikan.map(z => z.r)), 2)})${ok ? "" : " · takıldığı: " + Object.entries(K).filter(([, z]) => !z).map(([z]) => z).join(", ")}`); }
    }
    const sr = Object.values(S).map(z => sharpe(z.X.ret) / Math.sqrt(252)), eni = Object.entries(S).sort((p, q) => sharpe(q[1].X.ret) - sharpe(p[1].X.ret))[0], ds = dsr(eni[1].X.ret, sr.length, sapma(sr) ** 2);
    L.push(`Çoklu deneme: ${sr.length} varyant · en yüksek Sharpe ${eni[0]} · DSR ${sy(ds)} (≥ 0,95 = Sharpe şansla açıklanmaz; tabanı geçtiği anlamına gelmez)`);
    L.push("", `🚰 ADAY HUNİSİ · havuz günde ort. ${Math.round(nHav / gunler.length)} likit hisse · hepsini geçen ${GEC.length} (günde ${sy(GEC.length / gunler.length)}) işlem başı ${pc(ort(GEC.map(z => z.r)), 2)}`);
    for (const [k, v] of Object.entries(HU).sort((p, q) => q[1].length - p[1].length)) { const rows = [...GEC.map(z => ({ d: z.d, v: z.r, tag: 1 })), ...v.map(z => ({ d: z.d, v: z.r, tag: 0 }))].sort((p, q) => (p.d < q.d ? -1 : 1)), fk = ort(GEC.map(z => z.r)) - ort(v.map(z => z.r)), g = v.length >= 30 ? gate(rows, 1, 200, 97, Math.min(rows.length >> 2, Math.round(rows.length / gunler.length * 30))) : null;
      L.push(`• yalnız "${k}" eledi: ${v.length} · işlem başı ${pc(ort(v.map(z => z.r)), 2)} · geçen − elenen ${pc(fk, 2)} ${!g ? "(örnek az)" : g.pl != null && fk > g.pl && g.t3 ? "✅ süzgeç işe yarıyor" : fk < 0 ? "⚠ elenenler daha iyi" : "ℹ fark şans payında"}`); }
    if (u === "now") { const s = gunler[Math.max(0, gunler.length - 21)], z = T.isl.filter(q => q.d >= s); L.push("", `🔎 Canlıyla uyum · ${s} sonrası simülatör: ${z.length} işlem, kapanan ${z.filter(q => !q.acik).length}, ort ${pc(ort(z.filter(q => !q.acik).map(q => q.r)), 2)} (canlı karne: site → Hisse AL)`); }
  }
  console.log(L.join("\n") + "\n\n(yalnız rapor · canlıya geçiş YOK)");
}
if (import.meta.url === `file://${process.argv[1]}`) await ana();
