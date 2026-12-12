// 📰 HİSSE OLAY SİNYALLERİ ÖLÇÜMÜ (#86): PEAD CALL · parabolik PUT · haber tepkisi başarısızlığı — bot/evx.mjs ile AYNI tespit kodu
// 1) Dayanak: o gün S&P üyeleri (nokta-zaman, 2017+) · SPY'a göre fazla getiri (H gün, ertesi açılış) ↔ aynı evrende rastgele üye-günler · tarih bloğu plasebosu
//    Haber: Alpaca/Benzinga başlıkları 2022+ (likit 60 hisse; başlık geçmişi ağır) · tepki günü = haberden sonra açılan ilk seans
// 2) Gerçek opsiyon 2024+: likit 150 hisse · ATM · %3 maliyet · rastgele gün kontrolü
// Karar ÖNCEDEN yazılı (bot/evx.mjs başlığı) · ok → abd_evx.json → canlı fikir. Haftalık yeniden ölçüm.
import { fetchHistory } from "../data/yahoo.mjs";
import { alpacaEnabled, newsRange } from "../data/alpaca.mjs";
import { nyParts } from "../data/market.mjs";
import { headlineScore } from "../bot/news.mjs";
import { bhKeys, rng } from "../bot/gate.mjs";
import { loadUniverse } from "../spot/scan.mjs";
import { holdUniverse } from "../bot/hold.mjs";
import { saveFiles } from "../bot/state.mjs";
import { EVX, peadAt, parabAt, nfailAt } from "../bot/evx.mjs";
import { loadPit, memberAt } from "./pit.mjs";
import { trade } from "./optreal.mjs";
import { cmp, fwd } from "./etfdeep.mjs";
import { logTrials } from "./trials.mjs";

const day = ts => new Date(ts).toISOString().slice(0, 10), FROM = "2017-01-01", OFROM = "2024-02-15", NFROM = "2016-01-01";
const pc = x => (x >= 0 ? "+" : "−") + Math.abs(x * 100).toFixed(1) + "%";
const line = (k, r) => `${r.ok ? "✅" : "·"} ${k}: ${r.n} · ort ${pc(r.y)} · medyan ${pc(r.med)} · kazanan %${Math.round(r.win * 100)} ↔ kontrol ${pc(r.c)} · plasebo ${pc(r.pl ?? 0)} · p ${r.p ?? "?"} · 3 dönem ${r.d.map(z => (z == null ? "?" : z ? "✓" : "✗")).join("")}`;
// olay yoğunlaşması: aynı hissede H gün içinde ikinci olay sayılmaz
const dedupe = (ev, H) => { const last = new Map(); return ev.filter(e => { const p = last.get(e.s); if (p != null && e.i - p < H) return false; last.set(e.s, e.i); return true; }); };
export const evDecide = (spot, opt) => { const bh = new Set(bhKeys(Object.entries(spot).map(([k, r]) => [k, r?.p ?? 1])));
  return Object.fromEntries(Object.keys(spot).map(k => { const s = !!spot[k]?.ok && bh.has(k), o = opt[k], oo = !!o && o.n >= 10 && o.y > 0 && o.y > o.c;
    return [k, { ok: s && oo, why: `dayanak ${s ? "✓" : "✗"} (BH) · opsiyon ${oo ? "✓" : "✗"}`, spot: spot[k] || null, opt: o || null }]; })); };

if (import.meta.url === `file://${process.argv[1]}`) {
  if (!alpacaEnabled()) { console.log("Alpaca anahtarı yok"); process.exit(1); }
  const PIT = await loadPit(FROM); if (!PIT) { console.error("❌ nokta-zaman S&P listesi yok"); process.exit(1); }
  const spyR = (await fetchHistory("SPY", "2015-06-01").catch(() => [])).filter(b => b.close > 0), spyAt = new Map(spyR.map((b, i) => [day(b.ts), i]));
  const ex = (r, i, H) => { const f = fwd(r, i, H), j = spyAt.get(day(r[i].ts)); const g = j != null ? fwd(spyR, j, H) : null; return f != null && g != null ? f - g : null; };
  const R = {}, rnd = rng(61), last = day(Date.now() - 3 * 864e5), syms = [...PIT.keys()].slice(0, +process.env.EVX_LIM || Infinity);   // EVX_LIM: yerel duman testi
  for (let q = 0; q < syms.length; q += 8) await Promise.all(syms.slice(q, q + 8).map(async s => { const r = (await fetchHistory(s, "2015-06-01").catch(() => [])).filter(b => b.close > 0 && b.high >= b.low); if (r.length > 260) R[s] = r; }));
  const E = { pead: [], parab: [] }, C = { pead: [], parab: [] };
  for (const [s, r] of Object.entries(R)) for (let i = 200; i < r.length - 1; i++) { const d = day(r[i].ts); if (d < FROM || d > last || !memberAt(PIT, s, d)) continue;
    if (peadAt(r, i)) E.pead.push({ s, i, t: r[i].ts }); if (parabAt(r, i)) E.parab.push({ s, i, t: r[i].ts });
    if (rnd() < 0.004) { const v = ex(r, i, EVX.H.pead), w = ex(r, i, EVX.H.parab); if (v != null) C.pead.push({ v, t: r[i].ts }); if (w != null) C.parab.push({ v: -w, t: r[i].ts }); } }
  const spot = {}, L = ["SONUÇ", `📰 Hisse olay sinyalleri · o gün S&P (${Object.keys(R).length}/${syms.length} hissede veri) ${FROM}+ · SPY'a göre fazla getiri`];
  for (const k of ["pead", "parab"]) { const sg = k === "parab" ? -1 : 1, y = dedupe(E[k], EVX.H[k]).map(e => ({ v: (ex(R[e.s], e.i, EVX.H[k]) ?? NaN) * sg, t: e.t })).filter(z => Number.isFinite(z.v));
    spot[k] = cmp(y, C[k], 30, 71); L.push(line(`${k === "pead" ? "PEAD CALL" : "parabolik PUT"} (${EVX.H[k]} gün)`, spot[k])); }
  // #88 parabolik PUT GENİŞ evren (bugünün ~3000 hissesi, 2010+, fiyat ≥ $10, 20g işlem hacmi ≥ $5M) — o gün S&P'de olay az (24).
  //   Bugünün evreni batanları içermez → PUT için TEMKİNLİ yanlılık. Önceden yazılı: S&P sonucu kapıyı geçmezse ve geniş sonuç geçer + S&P ort > 0 ise dayanak = geniş.
  const RW = {}, WEV = [];   // geniş evren olayları (opsiyon ölçümü için de)
  { const W = holdUniverse(loadUniverse(), 3000).slice(0, +process.env.EVX_LIM || Infinity), E2 = [], C2 = [], rw = rng(83);
    for (let q = 0; q < W.length; q += 8) await Promise.all(W.slice(q, q + 8).map(async s => { const r = R[s] || (await fetchHistory(s, "2009-01-01").catch(() => [])).filter(b => b.close > 0 && b.high >= b.low); if (r.length < 300) return;
      const ok = i => r[i].close >= 10 && r.slice(i - 19, i + 1).reduce((u, b) => u + b.close * (b.volume || 0), 0) / 20 >= 5e6;
      const ev = []; for (let i = 200; i < r.length - 1; i++) { const d = day(r[i].ts); if (d < "2010-01-01" || d > last || !ok(i)) continue;
        if (parabAt(r, i)) ev.push({ s, i, t: r[i].ts }); if (rw() < 0.0015) { const w = ex(r, i, EVX.H.parab); if (w != null) C2.push({ v: -w, t: r[i].ts }); } }
      if (ev.length) RW[s] = r; for (const e of dedupe(ev, EVX.H.parab)) { WEV.push(e); const w = ex(r, e.i, EVX.H.parab); if (w != null) E2.push({ v: -w, t: e.t }); } }));
    const pw = cmp(E2, C2, 30, 89); L.push(line(`parabolik PUT GENİŞ evren 2010+ (${W.length} hisse)`, pw));
    if (!spot.parab.ok && pw.ok && spot.parab.y > 0) { spot.parab = { ...pw, via: "geniş" }; L.push("   → dayanak kararı geniş evren sonucuyla (önceden yazılı kural)"); } }
  // haber tepkisi (2022+, likit 60)
  // #88: sembol × yıl parça (sayfa tavanı eski yıllara kaymasın) · newsRange 429'da geri çekilip yeniden dener
  const NS = holdUniverse(loadUniverse(), +(process.env.EVX_NN || 100)).filter(s => R[s]), heads = [], Y1 = new Date().getUTCFullYear();
  for (const s of NS) for (let y = +NFROM.slice(0, 4); y <= Y1; y++) heads.push(...await newsRange([s], `${y}-01-01T00:00:00Z`, y === Y1 ? new Date().toISOString() : `${y + 1}-01-01T00:00:00Z`, 80).catch(() => []));
  const ag = new Map(), set = new Set(NS);
  for (const h of heads) { const sc = headlineScore(h.headline); if (!sc) continue; const { date, mins } = nyParts(new Date(Date.parse(h.t)));
    for (const s of h.symbols || []) { if (!set.has(s)) continue; const r = R[s]; let i = r.findIndex(b => day(b.ts) >= date); if (i < 0) continue; if (day(r[i].ts) === date && mins >= 960) i++; if (i >= r.length) continue;
      const key = `${s}|${i}`, a = ag.get(key) || { s, i, sum: 0, n: 0 }; a.sum += sc; a.n++; ag.set(key, a); } }
  const NE = [], NC = [];
  for (const a of ag.values()) { const r = R[a.s], j = spyAt.get(day(r[a.i].ts)); if (j == null || a.i < 1 || j < 1) continue;
    const rel = (r[a.i].close / r[a.i - 1].close - 1) - (spyR[j].close / spyR[j - 1].close - 1), dir = nfailAt(rel, a.sum / a.n), v = ex(r, a.i, EVX.H.nfail); if (v == null) continue;
    if (dir) NE.push({ v: dir === "C" ? v : -v, t: r[a.i].ts, s: a.s, i: a.i, dir }); else NC.push({ v: rel > 0 ? v : -v, t: r[a.i].ts }); }   // kontrol: haberli diğer günler, tepki yönünde
  spot.nfail = cmp(NE, NC, 30, 73); L.push(`Haber: ${heads.length} başlık · ${ag.size} hisse-gün · ${NS.length} hisse ${NFROM}+`, line(`haber tepkisi ters (${EVX.H.nfail} gün)`, spot.nfail));
  // gerçek opsiyon 2024+
  const OS = holdUniverse(loadUniverse(), 150).filter(s => R[s]), OSP = holdUniverse(loadUniverse(), 400), opt = {}, r2 = rng(67);
  const atr = (r, i) => { let s = 0; for (let k = i - 13; k <= i; k++) s += Math.max(r[k].high - r[k].low, Math.abs(r[k].high - r[k - 1].close), Math.abs(r[k].low - r[k - 1].close)); return s / 14; };
  const go = (s, i, dir, cfg) => { const r = R[s] || RW[s], S = r[i].close, A = atr(r, i); return trade(s, r, i, dir, +(dir === "C" ? S - 2 * A : S + 2 * A).toFixed(2), null, cfg); };
  for (const k of ["pead", "parab", "nfail"]) { const y = [], c = [], cfg = EVX.CFG[k];
    const U = k === "parab" ? OSP : OS;   // #88 parabolik: likit 400 (olay seyrek)
    const evs = k === "nfail" ? NE.filter(e => OS.includes(e.s) && day(e.t) >= OFROM) : (k === "parab" ? WEV : dedupe(E[k], EVX.H[k])).filter(e => U.includes(e.s) && day(e.t) >= OFROM).map(e => ({ ...e, dir: k === "pead" ? "C" : "P" }));
    for (const e of evs.slice(0, 400)) { const t = await go(e.s, e.i, e.dir, cfg).catch(() => null); if (t) y.push(t); }
    for (const s of OS) { const r = R[s]; for (let i = 30; i < r.length - 2; i++) if (day(r[i].ts) >= OFROM && day(r[i].ts) <= last && r2() < 0.0015) { const t = await go(s, i, k === "pead" ? "C" : k === "parab" ? "P" : r2() < 0.5 ? "C" : "P", cfg).catch(() => null); if (t) c.push(t); } }
    opt[k] = y.length >= 5 ? cmp(y, c, 30, 79) : null; L.push(opt[k] ? line(`opsiyon ${k} (~${cfg.t} gün, ≤ ${cfg.H} gün tut)`, opt[k]) : `· opsiyon ${k}: ${y.length} işlem — az`); }
  const dec = evDecide(spot, opt);
  for (const [k, v] of Object.entries(dec)) L.push(`➜ KARAR ${k}: ${v.ok ? "✅ GEÇTİ → canlı fikir" : "⏸ geçmedi"} (${v.why})`);
  console.log(L.join("\n"));
  await logTrials("evx", 7);
  const ok = await saveFiles({ [EVX.FILE]: { d: day(Date.now()), v: EVX.V, ...dec } }); console.log(ok ? "Gist'e yazıldı." : "❌ Gist'e yazılamadı."); if (!ok) process.exit(1);
}
