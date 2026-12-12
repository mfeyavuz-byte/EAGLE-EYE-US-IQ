// 📐 ÇOKLU PİYASA SPEC — ABD GÜN İÇİ + BOŞLUK TARAMASI ÖLÇÜMÜ (salt ölçüm, canlıya dokunmaz · 2017+ · kullanıcı 12-12)
// A) 5 dk yön (Heikin-Ashi yeşil + MACD 12/26/9 sinyal üstü) + 1 dk giriş (MACD yukarı kesişim + ilk yeşil HA, ikisi son 5 mumda) · stop son 10 mumun dibi
//    çıkış 1: sabit 1:3 / stop / 60 dk · çıkış 2 (spec): +1R'de başabaş → son 3 mumun dibi izi → ilk kırmızı HA · aşırı işlem kilidi: gün içinde +2R sonrası yeni giriş yok
//    PUT tarafı aynanın tersi (yalnız ALIM: dayanakta düşüş = PUT fikri). Kontrol: aynı gün rastgele dakika, aynı yön/stop/çıkış. Getiri R cinsinden, maliyet düşülmüş.
// B) Boşluk taraması: açılış ≥ +%5 (fiyat 5–2000 $) → açılıştan alış · gün sonu ve 5 gün · ≤ −%5 aynası · kontrol: aynı hissenin rastgele günleri.
import { stockBarsRange, alpacaEnabled } from "../data/alpaca.mjs";
import { fetchHistory } from "../data/yahoo.mjs";
import { nyParts } from "../data/market.mjs";
import { loadUniverse } from "../spot/scan.mjs";
import { holdUniverse } from "../bot/hold.mjs";
import { gate, gateOk, bhKeys, circOf, rng } from "../bot/gate.mjs";
import { TRAIN_FROM, SPLIT_FROM, warmFrom } from "./period.mjs";

export const DT = { FROM: 15, LAST: 330, SWING: 10, RR: 3, TMAX: 60, MIN_R: 0.0005, K: 5, LOCK_R: 2, COST: { SPY: 0.0001, QQQ: 0.0001, IWM: 0.0002 }, COST0: 0.0004 };
const ema = (xs, n) => { const k = 2 / (n + 1), o = []; let e = null; for (const x of xs) { e = e == null ? x : x * k + e * (1 - k); o.push(e); } return o; };
export function ind(bars) {
  const c = bars.map(b => b.close), e12 = ema(c, 12), e26 = ema(c, 26), m = c.map((_, i) => e12[i] - e26[i]), s = ema(m, 9), g = [];
  let ho = null, hc = null;
  for (const b of bars) { const nc = (b.open + b.high + b.low + b.close) / 4, no = ho == null ? (b.open + b.close) / 2 : (ho + hc) / 2; ho = no; hc = nc; g.push(nc > no ? 1 : nc < no ? -1 : 0); }
  return { m, s, g };
}
export function to5(m1) {   // 1 dk → 5 dk (aynı gün, dakika kovası) · k5[i]: i. 1 dk mum kapandığında KAPANMIŞ son 5 dk mumun sırası
  const out = [], k5 = []; let cur = null, key = null;
  for (const b of m1) { const kk = b.day + ":" + Math.floor(b.mn / 5);
    if (kk !== key) { if (cur) out.push(cur); cur = { open: b.open, high: b.high, low: b.low, close: b.close }; key = kk; } else { cur.high = Math.max(cur.high, b.high); cur.low = Math.min(cur.low, b.low); cur.close = b.close; }
    k5.push(b.mn % 5 === 4 ? out.length : out.length - 1); }
  if (cur) out.push(cur);
  return { b5: out, k5 };
}
// tek giriş için iki çıkış: R cinsinden (maliyetsiz) · dir +1/−1
export function exits(m1, j, dir, stop, I1) {
  const E = m1[j].open, R = dir * (E - stop); if (!(R > 0)) return null;
  let fx = null, st = stop, armed = false, dy = null;
  for (let k = j; k < m1.length && m1[k].day === m1[j].day; k++) { const b = m1[k], lo = dir > 0 ? b.low : -b.high, hi = dir > 0 ? b.high : -b.low, S = dir * st, cl = dir * b.close;
    if (fx == null) { if (lo <= dir * stop) fx = -1; else if (hi >= dir * E + DT.RR * R) fx = DT.RR; else if (k - j >= DT.TMAX || b.mn >= 385) fx = (cl - dir * E) / R; }
    if (dy == null) { if (lo <= S) dy = (Math.min(dir * b.open, S) - dir * E) / R;
      else { if (!armed && hi >= dir * E + R) { armed = true; st = dir > 0 ? Math.max(st, E) : Math.min(st, E); }
        if (armed && I1.g[k] === -dir) dy = (cl - dir * E) / R;
        else if (armed && k >= 2) { const w = [m1[k - 2], m1[k - 1], b]; st = dir > 0 ? Math.max(st, Math.min(...w.map(x => x.low))) : Math.min(st, Math.max(...w.map(x => x.high))); }
        if (dy == null && b.mn >= 385) dy = (cl - dir * E) / R; } }
    if (fx != null && dy != null) break; }
  return fx == null || dy == null ? null : { fx, dy, R: R / E };
}
export function signalsOf(m1, I1, I5, k5) {   // [{ j: giriş mumu, dir, stop }]
  const out = [];
  for (let i = 30; i < m1.length - 1; i++) { const b = m1[i]; if (b.mn < DT.FROM || b.mn > DT.LAST || m1[i + 1].day !== b.day) continue;
    const q = k5[i]; if (q < 26) continue;
    for (const dir of [1, -1]) {
      if (I5.g[q] !== dir || !(dir * (I5.m[q] - I5.s[q]) > 0)) continue;
      if (I1.g[i] !== dir || !(dir * (I1.m[i] - I1.s[i]) > 0)) continue;
      const xAt = k => dir * (I1.m[k] - I1.s[k]) > 0 && dir * (I1.m[k - 1] - I1.s[k - 1]) <= 0, hAt = k => I1.g[k] === dir && I1.g[k - 1] !== dir;   // MACD kesişimi · ilk yeşil (kırmızı) HA
      let x = false, h = false; for (let k = i; k > i - DT.K; k--) { if (xAt(k)) x = true; if (hAt(k)) h = true; }
      if (!x || !h || !(xAt(i) || hAt(i))) continue;                                // ikisi de son K mumda; tetik ikincisinin geldiği mum (MACD erken keserse HA beklenir)
      const w = m1.slice(i - DT.SWING + 1, i + 1).filter(y => y.day === b.day); if (w.length < 5) continue;
      out.push({ j: i + 1, dir, stop: dir > 0 ? Math.min(...w.map(y => y.low)) : Math.max(...w.map(y => y.high)) }); }
  }
  return out;
}
const am = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0), pc = x => (x >= 0 ? "+" : "−") + Math.abs(x * 100).toFixed(2) + "%", fr = x => (x >= 0 ? "+" : "−") + Math.abs(x).toFixed(2) + "R";
const dd = s => (s?.d || []).map(x => (x == null ? "?" : x ? "✓" : "✗")).join("");

if (import.meta.url === `file://${process.argv[1]}`) {
  const L = ["SONUÇ", `📐 Çoklu piyasa spec — ABD uyarlaması ölçümü (${TRAIN_FROM}+, eğitim < ${SPLIT_FROM} ≤ test, salt ölçüm)`], fam = [];
  // ── A) gün içi 5 dk + 1 dk
  const syms = (process.env.DT_SYMS || "SPY,QQQ,IWM,NVDA,AAPL,MSFT,AMZN,META,TSLA,AMD,GOOGL,AVGO").split(","), rnd = rng(17), T = [];
  if (alpacaEnabled()) for (const sym of syms) {
    const m1 = [], y1 = new Date().getUTCFullYear(); let part = 0;   // yıl yıl çek (sayfa/hız sınırı), yalnız seans içi tut
    for (let y = +TRAIN_FROM.slice(0, 4); y <= y1; y++) {
      const raw = await stockBarsRange(sym, `${y}-01-01T00:00:00Z`, y === y1 ? new Date(Date.now() - 20 * 60e3).toISOString() : `${y + 1}-01-01T00:00:00Z`, "1Min").catch(() => null);
      if (!raw || raw._part) part++;
      for (const x of raw || []) { const p = nyParts(new Date(x.ts)); if (p.mins >= 570 && p.mins < 960) m1.push({ ...x, day: p.date, mn: p.mins - 570 }); }
      await new Promise(r => setTimeout(r, 500)); }
    if (m1.length < 1e4) { L.push(`  ${sym}: veri yok (${m1.length})`); continue; }
    if (part) L.push(`  ⚠ ${sym}: ${part} yıl eksik/yarım veri`);
    const I1 = ind(m1), { b5, k5 } = to5(m1), I5 = ind(b5), cost = (DT.COST[sym] ?? DT.COST0) * 2, sg = signalsOf(m1, I1, I5, k5);
    let busy = -1, lockDay = "", nS = 0;
    for (const s of sg) { if (s.j <= busy) continue; const d = m1[s.j].day;
      const e = exits(m1, s.j, s.dir, s.stop, I1); if (!e || e.R < DT.MIN_R) continue;
      const c = cost / e.R, lock = lockDay === d; nS++;
      T.push({ t: m1[s.j].ts, d, sym, dir: s.dir, tag: 1, fx: e.fx - c, dy: e.dy - c, lock });
      if (e.fx >= DT.LOCK_R || e.dy >= DT.LOCK_R) lockDay = d;
      busy = s.j + 5;
      // kontrol: aynı gün rastgele dakika, aynı yön, aynı stop kuralı
      const dayIdx = []; for (let k = s.j - 400; k < s.j + 400; k++) if (m1[k]?.day === d && m1[k].mn >= DT.FROM && m1[k].mn <= DT.LAST && k > 30) dayIdx.push(k);
      const k = dayIdx[Math.floor(rnd() * dayIdx.length)], w = m1.slice(k - DT.SWING, k).filter(y => y.day === d);
      if (k && w.length >= 5) { const st = s.dir > 0 ? Math.min(...w.map(y => y.low)) : Math.max(...w.map(y => y.high)), r = exits(m1, k, s.dir, st, I1);
        if (r && r.R >= DT.MIN_R) { const c2 = cost / r.R; T.push({ t: m1[k].ts, d, sym, dir: s.dir, tag: 0, fx: r.fx - c2, dy: r.dy - c2 }); } } }
    L.push(`  ${sym}: ${m1.length} dk mum (${m1[0].day} → ${m1.at(-1).day}) · ${nS} sinyal`);
  }
  else L.push("A) Alpaca anahtarı yok — gün içi atlandı");
  if (T.length) {
    L.push(`A) 5 dk yön + 1 dk giriş (MACD kesişim + ilk yeşil HA, stop son dip) · R cinsinden, maliyet düşülmüş · ✓ = rastgele dakikayı plasebo %95 + 3 dönem + BH ile geçer`);
    for (const [dir, dn] of [[1, "CALL/AL"], [-1, "PUT"]]) for (const [k, kn] of [["fx", "sabit 1:3 / 60 dk"], ["dy", "başabaş + dip izi + ilk kırmızı HA"]]) for (const lk of [false, true]) {
      const rows = T.filter(x => x.dir === dir && !(lk && x.tag && x.lock)).sort((a, b) => a.t - b.t), sig = rows.filter(x => x.tag), ctl = rows.filter(x => !x.tag);
      if (sig.length < 30) continue;
      const g = gate(rows.map(x => ({ tag: x.tag, v: x[k], t: x.t })), 1, 400, 7, circOf(rows.map(x => x.t), 1)), diff = am(sig.map(x => x[k])) - am(ctl.map(x => x[k])), key = `A·${dn}·${kn}·${lk ? "kilit" : ""}`;
      fam.push([key, g.p]);
      L.push({ key, g, diff, txt: `   ${dn} · ${kn}${lk ? " · +2R kilidi" : ""}: ${sig.length} işlem · ort ${fr(am(sig.map(x => x[k])))} · isabet %${Math.round(sig.filter(x => x[k] > 0).length / sig.length * 100)} · eğitim ${fr(am(sig.filter(x => x.d < SPLIT_FROM).map(x => x[k])))} → test ${fr(am(sig.filter(x => x.d >= SPLIT_FROM).map(x => x[k])))} · rastgele ${fr(am(ctl.map(x => x[k])))} · fark ${fr(diff)} plasebo ${fr(g.pl ?? 0)} p ${g.p} ${dd(g)}` });
    }
  }
  // ── B) boşluk taraması (günlük, 2017+)
  const U = loadUniverse(), us = holdUniverse(U, +(process.env.DT_GAP_N || 400)), G = [];
  for (let q = 0; q < us.length; q += 8) await Promise.all(us.slice(q, q + 8).map(async s => {
    const r = (await fetchHistory(s, warmFrom(30)).catch(() => [])).filter(b => b.close > 0 && b.open > 0);
    for (let i = 1; i < r.length - 6; i++) { const d = new Date(r[i].ts).toISOString().slice(0, 10); if (d < TRAIN_FROM) continue;
      const gp = r[i].open / r[i - 1].close - 1, px = r[i].open, row = { t: r[i].ts, d, day: r[i].close / r[i].open - 1, w5: r[i + 5].close / r[i].open - 1 };
      if (px < 5 || px > 2000) continue;
      if (gp >= 0.05) G.push({ ...row, k: 1, tag: 1 }); else if (gp <= -0.05) G.push({ ...row, k: -1, tag: 1 });
      else if (rnd() < 0.02) G.push({ ...row, k: 0, tag: 0 }); } }));
  L.push(`B) Boşluk taraması (${us.length} likit hisse, ${TRAIN_FROM}+, açılıştan giriş, maliyet %0.1 düşülmüş; ✓ = rastgele günü plasebo + 3 dönem + BH ile geçer):`);
  for (const [k, kn, sg] of [[1, "açılış ≥ +%5 → AL (devam)", 1], [-1, "açılış ≤ −%5 → PUT (devam)", -1], [1, "açılış ≥ +%5 → PUT (dolum)", -1], [-1, "açılış ≤ −%5 → AL (dolum)", 1]]) for (const h of ["day", "w5"]) {
    const rows = G.filter(x => x.k === k || x.k === 0).sort((a, b) => a.t - b.t).map(x => ({ ...x, v: sg * x[h] - 0.001 })), sig = rows.filter(x => x.tag), ctl = rows.filter(x => !x.tag);
    if (sig.length < 30) continue;
    const g = gate(rows.map(x => ({ tag: x.tag, v: x.v, t: x.t })), 1, 400, 7, circOf(rows.map(x => x.t), 1)), diff = am(sig.map(x => x.v)) - am(ctl.map(x => x.v)), key = `B·${kn}·${h}`;
    fam.push([key, g.p]);
    L.push({ key, g, diff, txt: `   ${kn} · ${h === "day" ? "gün sonu" : "5 gün"}: ${sig.length} · ort ${pc(am(sig.map(x => x.v)))} · isabet %${Math.round(sig.filter(x => x.v > 0).length / sig.length * 100)} · eğitim ${pc(am(sig.filter(x => x.d < SPLIT_FROM).map(x => x.v)))} → test ${pc(am(sig.filter(x => x.d >= SPLIT_FROM).map(x => x.v)))} · rastgele ${pc(am(ctl.map(x => x.v)))} · fark ${pc(diff)} plasebo ${pc(g.pl ?? 0)} p ${g.p} ${dd(g)}` });
  }
  const bh = bhKeys(fam);
  console.log(L.map(x => (typeof x === "string" ? x : `${gateOk(x.g, x.diff) && bh.has(x.key) ? "✅" : gateOk(x.g, x.diff) ? "◐" : "·"}${x.txt}`)).join("\n"));
  console.log(`(${fam.length} deneme, BH %10 → ${bh.size} geçti · yalnız rapor, canlıya geçiş YOK)`);
}
