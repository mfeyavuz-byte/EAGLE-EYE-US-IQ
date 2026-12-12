// 🌡️ VIX TERS YAPI → ENDEKS CALL SAĞLAMLIK + 🏆 SEKTÖR LİDERİ BÜYÜK VURUŞ ÖLÇÜMÜ (#85, kullanıcı 12-12)
// A) "diğer koşularda da iyiyse canlıya al": (1) dayanak 2008+ (SPY QQQ IWM, 10 gün) her gün + olay başı + ters yapı bitişi · (2) gerçek opsiyon 2024+ üç vade
//    Karar ÖNCEDEN yazılı: dayanak (her gün ya da olay başı) kapıyı geçer [fark > plasebo %95 + 3 dönem + p < 0.05 + ort > 0] VE opsiyon taban vadesi ort > 0
//    ve rastgeleden iyi VE üç vadenin en az ikisi rastgeleden iyi → ok → canlı bot (bot/vixbw.mjs) ters yapı günü SPY/QQQ/IWM CALL fikri gönderir. Haftalık yeniden ölçüm.
// B) "birkaç büyük vuruşu tespit ettir": sektör lideri (aylık ilk 3) 21 günlük getiride büyük vuruş (eğitimde en iyi %20) hangi özellikle geliyor?
//    Özellik yönü EĞİTİMDE (2008–2016) seçilir, SON TESTTE (2017+) yalnız raporlanır (kapı + BH) · opsiyon 2024+ tanımlayıcı. Yalnız rapor.
import { fetchHistory } from "../data/yahoo.mjs";
import { alpacaEnabled } from "../data/alpaca.mjs";
import { series } from "../bot/rebstudy.mjs";
import { vixConds } from "../bot/vix.mjs";
import { gate, circOf, rng, bhKeys, embargo } from "../bot/gate.mjs";
import { trade } from "./optreal.mjs";
import { EO, monthLeaders } from "./etfopt.mjs";
import { saveFiles } from "../bot/state.mjs";
import { VIXBW, SEC, secFeat, secPass } from "../bot/vixbw.mjs";
import { logTrials } from "./trials.mjs";

export const ED = { FROM: "2008-01-01", SPLIT: "2017-01-01", H: 10, MH: 21, P: 0.05, BIG: 0.2, CTL_P: 0.12,
  CFGS: { kısa: { lo: 10, hi: 25, t: 18, H: 5 }, taban: EO.CFG, uzun: { lo: 35, hi: 60, t: 45, H: 21 } } };
const day = ts => new Date(ts).toISOString().slice(0, 10);
const am = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0), md = a => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0), pc = x => (x >= 0 ? "+" : "−") + Math.abs(x * 100).toFixed(1) + "%";
export const fwd = (rows, i, H) => (rows[i + 1] && rows[i + H] ? rows[i + H].close / rows[i + 1].open - 1 : null);
// etiketli ↔ etiketsiz kapı özeti (ok = fark > plasebo + 3 dönem + p < ED.P + ort > 0)
export function cmp(tagged, ctl, days = 15, seed = 17) {
  const rows = [...tagged.map(z => ({ tag: 1, v: z.v, t: z.t })), ...ctl.map(z => ({ tag: 0, v: z.v, t: z.t }))].sort((p, q) => p.t - q.t);
  const g = gate(rows, 1, 400, seed, circOf(rows.map(z => z.t), days)), y = am(tagged.map(z => z.v)), n = am(ctl.map(z => z.v));
  return { n: tagged.length, y: +y.toFixed(4), c: +n.toFixed(4), med: +md(tagged.map(z => z.v)).toFixed(4), win: tagged.length ? +(tagged.filter(z => z.v > 0).length / tagged.length).toFixed(2) : 0,
    pl: g.pl ?? null, p: g.p ?? null, d: g.d || [], t3: !!g.t3, ok: g.pl != null && y - n > g.pl && !!g.t3 && g.p != null && g.p < ED.P && y > 0 };
}
const line = (k, r) => `${r.ok ? "✅" : "·"} ${k}: ${r.n} · ort ${pc(r.y)} · medyan ${pc(r.med)} · kazanan %${Math.round(r.win * 100)} ↔ kontrol ${pc(r.c)} · plasebo ${pc(r.pl ?? 0)} · p ${r.p ?? "?"} · 3 dönem ${r.d.map(z => (z == null ? "?" : z ? "✓" : "✗")).join("")}`;
// A kararı (önceden yazılı)
export const bwDecide = (spot, opt, keys = ["her", "olay"]) => {
  const bh = new Set(bhKeys(Object.entries(spot).map(([k, r]) => [k, r?.p ?? 1]))), s = keys.some(k => spot[k]?.ok && bh.has(k)), o = opt.taban && opt.taban.y > 0 && opt.taban.y > opt.taban.c, k = Object.values(opt).filter(r => r && r.y > r.c).length >= 2;
  return { ok: s && o && k, why: `dayanak ${s ? "✓" : "✗"} · opsiyon taban ${o ? "✓" : "✗"} · vadelerin ≥ 2'si ${k ? "✓" : "✗"}` };
};

if (import.meta.url === `file://${process.argv[1]}`) {
  if (!alpacaEnabled()) { console.log("Alpaca anahtarı yok"); process.exit(1); }
  const H = s => fetchHistory(s, "2006-01-01").catch(() => []), D = {}, rnd = rng(43), last = day(Date.now() - 3 * 864e5);
  for (const s of [...EO.IDX, ...EO.SEC]) { const rows = (await H(s)).filter(b => b.close > 0 && b.high >= b.low); if (rows.length > 300) D[s] = { rows, S: series(rows), at: new Map(rows.map((b, i) => [day(b.ts), i])) }; }
  const vx = (await H("^VIX")).filter(b => b.close > 0), v3 = (await H("^VIX3M")).filter(b => b.close > 0);
  const vc = vx.map(b => b.close), v3m = new Map(v3.map(b => [day(b.ts), b.close])), v3a = vx.map(b => v3m.get(day(b.ts)) ?? null), vAt = new Map(vx.map((b, i) => [day(b.ts), i]));
  const bwAt = k => k != null && k > 25 && vixConds(vc, v3a, k).includes("BACKWARD");
  const stop = (x, i) => { const A = x.S.atr(i); return A ? +(x.rows[i].close - EO.STOP_ATR * A).toFixed(2) : null; };
  const L = ["SONUÇ", `🌡️ VIX ters yapı (VIX ≥ VIX3M) → endeks CALL · dayanak ${ED.FROM}+ ${ED.H} gün · opsiyon ${EO.FROM}+ ATM %3 maliyet`];
  // A1 dayanak
  const T = { her: [], olay: [], bitti: [] }, C = [];
  for (const s of EO.IDX) { const x = D[s]; if (!x) continue;
    for (let i = 1; i < x.rows.length; i++) { const d = day(x.rows[i].ts); if (d < ED.FROM || d > last) continue;
      const k = vAt.get(d), b = bwAt(k), b0 = bwAt(k != null ? k - 1 : null), f = fwd(x.rows, i, ED.H); if (f == null || k == null) continue;
      const z = { v: f, t: x.rows[i].ts };
      if (b) { T.her.push(z); if (!b0) T.olay.push(z); } else { C.push(z); if (b0) T.bitti.push(z); } } }
  const spot = { her: cmp(T.her, C), olay: cmp(T.olay, C), bitti: cmp(T.bitti, C) };
  L.push("1) Dayanak (ETF, ertesi açılış → 10 gün):", line("her ters yapı günü", spot.her), line("olay başı (ilk gün)", spot.olay), line("ters yapı bitti (VIX < VIX3M'e döndü)", spot.bitti));
  for (const [a, b] of [["2008-01-01", "2013-01-01"], ["2013-01-01", "2020-01-01"], ["2020-01-01", "2099"]]) { const f = z => day(z.t) >= a && day(z.t) < b, y = T.her.filter(f), c = C.filter(f);
    L.push(`   ${a.slice(0, 4)}–${b === "2099" ? "bugün" : +b.slice(0, 4) - 1}: ters yapı ${y.length} gün ort ${pc(am(y.map(z => z.v)))} ↔ diğer ${pc(am(c.map(z => z.v)))}`); }
  // A2 opsiyon
  const opt = {}, OT = {}, optB = {};
  for (const [nm, cfg] of Object.entries(ED.CFGS)) { const y = [], c = [], yb = [];
    for (const s of EO.IDX) { const x = D[s]; if (!x) continue;
      for (let i = 210; i < x.rows.length - 2; i++) { const d = day(x.rows[i].ts); if (d < EO.FROM || d > last) continue;
        const k = vAt.get(d), b = bwAt(k), st = stop(x, i); if (!st) continue;
        if (b) { const t = await trade(s, x.rows, i, "C", st, null, cfg); if (t) y.push(t); }
        else if (bwAt(k != null ? k - 1 : null)) { const t = await trade(s, x.rows, i, "C", st, null, cfg); if (t) yb.push(t); }   // ters yapı bitti günü
        else if (rnd() < ED.CTL_P) { const t = await trade(s, x.rows, i, "C", st, null, cfg); if (t) c.push(t); } } }
    opt[nm] = y.length >= 10 ? cmp(y, c, 30) : null; optB[nm] = yb.length >= 10 ? cmp(yb, c, 30) : null; OT[nm] = y; }
  L.push("2) Gerçek opsiyon (ters yapı günü CALL ↔ rastgele gün CALL):", ...Object.entries(opt).map(([k, r]) => (r ? line(`${k} vade (~${ED.CFGS[k].t} gün, ≤ ${ED.CFGS[k].H} gün tut)`, r) : `· ${k}: az işlem`)));
  const D0 = bwDecide(spot, opt), D1 = bwDecide(spot, optB, ["bitti"]);
  L.push(`➜ KARAR (dayanakta 3 varyant BH ile): ${D0.ok ? "✅ GEÇTİ → canlıda ters yapı günü endeks CALL fikri" : "⏸ geçmedi → canlı değil (haftalık yeniden ölçülür)"} (${D0.why})`);
  L.push("2b) Ters yapı BİTTİ günü CALL (#86, ayrı aday):", ...Object.entries(optB).map(([k, r]) => (r ? line(`${k} vade`, r) : `· ${k}: az işlem`)),
    `➜ KARAR (bitti): ${D1.ok ? "✅ GEÇTİ → canlıda ters yapı bitince endeks CALL fikri" : "⏸ geçmedi"} (${D1.why})`);
  const out = { d: day(Date.now()), v: VIXBW.V, ok: D0.ok, why: D0.why, okB: D1.ok, whyB: D1.why, spot, opt, optB, cfg: ED.CFGS.taban };
  // B) sektör lideri büyük vuruş
  const spy = D.SPY, F = (s, i) => { const r = D[s].rows, j = spy.at.get(day(r[i].ts)) ?? -1, k = vAt.get(day(r[i].ts)); return secFeat(r, i, spy.rows, j, k != null ? vc[k] : null, k != null ? bwAt(k) : null); };
  const M = monthLeaders(D, EO.SEC, 3, ED.FROM).map(([s, i]) => ({ s, i, t: D[s].rows[i].ts, d: day(D[s].rows[i].ts), v: fwd(D[s].rows, i, ED.MH), f: F(s, i) })).filter(z => z.v != null);
  const tr = M.filter(z => z.d < ED.SPLIT), te = embargo(M.filter(z => z.d >= ED.SPLIT), ED.SPLIT, ED.MH, z => z.d), cut = [...tr.map(z => z.v)].sort((a, b) => b - a)[Math.floor(tr.length * ED.BIG)];
  L.push("", `🏆 Sektör lideri (aylık ilk 3, ${ED.MH} gün dayanak) · ${M.length} işlem · eğitim ${tr.length} (< ${ED.SPLIT}) → son test ${te.length} · büyük vuruş = eğitimde en iyi %${ED.BIG * 100} (≥ ${pc(cut)})`,
    `   tümü: eğitim ort ${pc(am(tr.map(z => z.v)))} · test ort ${pc(am(te.map(z => z.v)))} · test büyük vuruş oranı %${Math.round(te.filter(z => z.v >= cut).length / te.length * 100)}`);
  const P = [], R = [], pick = {}, TH = {};
  for (const k of Object.keys(M[0]?.f || {})) { const ok = z => z.f[k] != null, a = tr.filter(ok), m = md(a.map(z => z.f[k])),
    bin = a.every(z => z.f[k] === 0 || z.f[k] === 1), hi = z => (bin ? z.f[k] === 1 : z.f[k] > m), up = am(a.filter(hi).map(z => z.v)) >= am(a.filter(z => !hi(z)).map(z => z.v));
    const sel = z => ok(z) && (up ? hi(z) : !hi(z)); pick[k] = sel;
    const y = te.filter(sel), n = te.filter(z => ok(z) && !sel(z)), r = cmp(y, n, 30, 29), bh = z => (z.length ? Math.round(z.filter(q => q.v >= cut).length / z.length * 100) : 0);
    TH[k] = { m: +m.toFixed(4), up, bin };
    P.push([k, r.p ?? 1]); R.push([k, r, `${up ? "" : "DEĞİL: "}${k} (eşik ${+m.toFixed(3)}) · test ${y.length} ort ${pc(r.y)} · büyük vuruş %${bh(y)} ↔ diğer ${n.length} ort ${pc(r.c)} · büyük vuruş %${bh(n)} · p ${r.p ?? "?"} · 3 dönem ${r.d.map(z => (z == null ? "?" : z ? "✓" : "✗")).join("")}`]); }
  const B = new Set(bhKeys(P));
  const okK = R.filter(([k, r]) => r.ok && B.has(k)).map(([k]) => k); let SECR = { ok: false, keys: okK, why: "kanıtlı özellik yok" };
  if (okK.length) { const th = Object.fromEntries(okK.map(k => [k, TH[k]])), all = z => secPass(z.f, { ok: true, keys: okK, th }), y = te.filter(all), n = te.filter(z => !all(z)), r = cmp(y, n, 30, 31);
    SECR = { ok: false, keys: okK, th, spot: r, all }; L.push(`➜ Birleşik süzgeç (${okK.join(" + ")}): test ${y.length} ort ${pc(r.y)} · büyük vuruş %${Math.round(y.filter(q => q.v >= cut).length / Math.max(1, y.length) * 100)} ↔ diğer ${n.length} ort ${pc(r.c)} · p ${r.p ?? "?"} · 3 dönem ${r.d.map(z => (z == null ? "?" : z ? "✓" : "✗")).join("")}`); }
  for (const [k, r, txt] of R) L.push(`${r.ok && B.has(k) ? "✅" : r.ok ? "◐" : "·"} ${txt}`);
  // opsiyon 2024+: seçilen özellik tarafı ↔ diğer (tanımlayıcı) + en büyük 8 vuruşun özellikleri
  const OM = []; for (const [s, i] of monthLeaders(D, EO.SEC)) { const x = D[s], st = stop(x, i); if (!st) continue; const t = await trade(s, x.rows, i, "C", st, null, EO.MCFG); if (t) OM.push({ ...t, f: F(s, i) }); }
  if (OM.length) { L.push(`   Opsiyon ${EO.FROM}+ (${OM.length} işlem, ort ${pc(am(OM.map(z => z.v)))} · medyan ${pc(md(OM.map(z => z.v)))}) — seçilen taraf ↔ diğer:`);
    for (const [k, r] of R) if (r.ok) { const y = OM.filter(pick[k]), n = OM.filter(z => z.f[k] != null && !pick[k](z)); L.push(`   ${k}: ${y.length} ort ${pc(am(y.map(z => z.v)))} medyan ${pc(md(y.map(z => z.v)))} ↔ ${n.length} ort ${pc(am(n.map(z => z.v)))}`); }
    L.push("   En büyük 8 opsiyon vuruşu:", ...[...OM].sort((a, b) => b.v - a.v).slice(0, 8).map(z => `   ${z.d} ${z.sym} ${pc(z.v)} · 21g ${pc(z.f["21 gün getiri yüksek"] ?? 0)} · 52h tepe ${pc(z.f["52h tepeye yakın"])} · ATR% ${((z.f["oynaklık (ATR%) yüksek"] ?? 0) * 100).toFixed(1)} · VIX ${(z.f["VIX yüksek"] ?? 0).toFixed(0)}${z.f["VIX ters yapı"] ? " ters" : ""} · SPY200 ${z.f["SPY 200g üstü"] ? "üstü" : "altı"}`)); }
  if (SECR.all) { const oy = OM.filter(SECR.all), on = OM.filter(z => !SECR.all(z)); SECR.opt = { n: oy.length, y: +am(oy.map(z => z.v)).toFixed(4), c: +am(on.map(z => z.v)).toFixed(4), med: +md(oy.map(z => z.v)).toFixed(4) };
    SECR.ok = !!SECR.spot.ok && oy.length >= 10 && SECR.opt.y > 0 && SECR.opt.y > SECR.opt.c;   // ÖNCEDEN yazılı: dayanak testi kapı + opsiyon süzülmüş taraf kârlı ve diğerinden iyi
    L.push(`➜ KARAR (sektör lideri geri çekilmede): ${SECR.ok ? "✅ GEÇTİ → canlıda aylık CALL fikri" : "⏸ geçmedi"} · opsiyon süzülmüş ${oy.length} ort ${pc(SECR.opt.y)} medyan ${pc(SECR.opt.med)} ↔ diğer ${on.length} ${pc(SECR.opt.c)}`); }
  delete SECR.all; out.sec = SECR;
  L.push("✅ = son testte kapı + BH · ◐ = tek başına anlamlı, BH'de kaldı · B bölümü yalnız rapor (canlı değişmez)");
  console.log(L.join("\n"));
  await logTrials("etfdeep", 3 + 6 + 9 + 1);
  const ok = await saveFiles({ [VIXBW.FILE]: out }); console.log(ok ? "Gist'e yazıldı." : "❌ Gist'e yazılamadı."); if (!ok) process.exit(1);
}
