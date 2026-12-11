// ⚡🔬 Ani hareket BÜYÜK KAZANÇ PROFİLİ (salt ölçüm): canlı kontrat (yakın vade · ATM · sinyal yönü) her işlem tek tek, gün sonuna kadar 1 dk yol.
// 1) Yoğunlaşma: kârın ne kadarı en iyi %5/%10 işlemden · 2) Sinyal anı özellikleri: büyük kazanç (30 dk ≥ +%50) oranı ve ortalama,
//    eğitim (ilk %60 tarih) ↔ test (son %40) ayrı · rastgele zamanlı kontrol aynı ölçüyle · 3) Çıkış kuralları aynı işlemlerde.
import { intradayBars, optionBars, alpacaEnabled } from "../data/alpaca.mjs";
import { nyParts, nyTs } from "../data/market.mjs";
import { FAST, detectFast } from "../bot/fast.mjs";
import { occ } from "../options/backtest.mjs";
import { rng, gate, gateOk, bhKeys, circOf } from "../bot/gate.mjs";
import { AO, aoRet, expsOf, candK, pickK } from "./aniopt.mjs";

const ETF = new Set(["SPY", "QQQ", "IWM"]), BIG = 0.5;
// yol üzerinde çıkış kuralları → { h30, h60, eod, tp50, tp100, trail, mfe60 } (maliyetli getiri)
export function exitsOf(path, en, t0, closeT) {
  const at = T => { const a = path.filter(x => x.t < T); return a.length ? a.at(-1).c : null; }, ret = x => (x == null ? null : aoRet(en, x));
  const tp = m => { for (const x of path) { if (x.t >= t0 + 60 * 60e3) break; if (x.h >= en * m) return ret(en * m); } return ret(at(t0 + 60 * 60e3)); };
  const trail = fallT => { let pk = en; for (const x of path) { if (x.t >= fallT) break; if (x.c <= en * 0.5) return ret(x.c); pk = Math.max(pk, x.c); if (pk >= en * 1.5 && x.c <= pk * 0.75) return ret(x.c); } return ret(at(fallT)); };
  const w60 = path.filter(x => x.t < t0 + 60 * 60e3);
  return { h30: ret(at(t0 + 30 * 60e3)), h60: ret(at(t0 + 60 * 60e3)), eod: ret(at(closeT - 5 * 60e3)), tp50: tp(1.5), tp100: tp(2), trail60: trail(t0 + 60 * 60e3), trailEod: trail(closeT - 5 * 60e3), mfe60: w60.length ? Math.max(...w60.map(x => x.h)) / en - 1 : null };
}
async function prof(sym, d, S, dir, t0) {
  const e = expsOf(d, ETF.has(sym)).yakin, ks = candK(S), closeT = nyTs(d, 16, 0), syms = ks.map(K => occ(sym, e, dir, K));
  const ob = await optionBars(syms, new Date(t0 - 60e3).toISOString(), new Date(closeT).toISOString(), "1Min"); if (!ob) return null;
  const { atm } = pickK(S, dir, K => (ob[occ(sym, e, dir, K)] || []).length); if (atm == null) return null;
  const path = (ob[occ(sym, e, dir, atm)] || []).filter(x => x.t >= t0).sort((a, b) => a.t - b.t).map(x => ({ t: x.t, h: x.h, c: x.c, o: x.o }));
  if (!path.length || path[0].t > t0 + AO.FILL_MS || !(path[0].o >= 0.05)) return null;
  const en = path[0].o; return { en, K: atm, dte: Math.round((Date.parse(e) - Date.parse(d)) / 864e5), prem: en / S, ...exitsOf(path, en, t0, closeT) };
}
// süzgeç kapısı: eşik eğitimdeki sinyallerden (q dilimi), A = süzülen ↔ düşen sinyal, B = süzülen sinyal ↔ tüm rastgele, C = ↔ aynı süzgeçli rastgele (bilgi)
export function filtGate(S, C, key, q, cut, R = 400) {
  const trv = S.filter(x => x.d < cut).map(x => x[key]).filter(Number.isFinite).sort((a, b) => a - b);
  if (trv.length < 30) return {};
  const th = trv[Math.floor(trv.length * q)], ok = x => Number.isFinite(x[key]) && x[key] >= th, srt = a => a.filter(x => x.h30 != null).sort((a, b) => a.t - b.t);
  const s = srt(S), c = srt(C), f = s.filter(ok), x = s.filter(y => !ok(y)), cf = c.filter(ok), v = a => a.map(y => y.h30);
  const G = rows => gate(rows, 1, R, 7, circOf(rows.map(y => y.t), 1));
  const B = srt([...f.map(y => ({ ...y, tag: 1 })), ...c.map(y => ({ ...y, tag: 0 }))]), sv = v(f).sort((a, b) => b - a);
  return { th, n: f.length, nx: x.length, nC: cf.length, m: am(v(f)), md: md(v(f)), m95: am(sv.slice(Math.ceil(sv.length * 0.05))), mx: am(v(x)),
    tr: am(v(f.filter(y => y.d < cut))), te: am(v(f.filter(y => y.d >= cut))), dA: am(v(f)) - am(v(x)), dB: am(v(f)) - am(v(c)), dC: cf.length ? am(v(f)) - am(v(cf)) : null,
    A: G(s.map(y => ({ tag: ok(y), v: y.h30, t: y.t }))), B: G(B.map(y => ({ tag: y.tag, v: y.h30, t: y.t }))) };
}
const am = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0), md = a => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0), pc = x => (x >= 0 ? "+" : "−") + Math.abs(x * 100).toFixed(1) + "%";

if (import.meta.url === `file://${process.argv[1]}`) {
  if (!alpacaEnabled()) { console.log("Alpaca anahtarı yok"); process.exit(1); }
  const start = new Date(Math.max(Date.parse("2024-02-05"), Date.now() - AO.DAYS * 1.45 * 864e5)).toISOString(), rnd = rng(13), S = [], C = [];
  for (const sym of FAST.SYMS) {
    const all = (await intradayBars([sym], start, "1Min", { feed: "sip", maxPages: 80 }).catch(() => null))?.[sym] || [], days = {};
    for (const x of all) { const p = nyParts(new Date(x.ts)); if (p.mins >= 570 && p.mins < 960) (days[p.date] ||= []).push(x); }
    for (const [d, b] of Object.entries(days).sort()) {
      if (b.length < 300) continue;
      let cool = -1e9;
      const feat = (i, dir) => { const sg = dir === "C" ? 1 : -1, w = b.slice(0, i + 1), hi = Math.max(...w.map(x => x.high)), lo = Math.min(...w.map(x => x.low)), px = b[i].close;
        let pv = 0, vv = 0; for (const x of w) { pv += x.close * (x.volume || 0); vv += x.volume || 0; }
        const n = i + 1, last5 = b.slice(n - 5, n), prior = b.slice(Math.max(0, n - 35), n - 5), vB = prior.reduce((a, x) => a + (x.volume || 0), 0) / Math.max(1, prior.length) * 5;
        return { sym, d, t: b[i + 1].ts, etf: ETF.has(sym), volX: vB > 0 ? last5.reduce((a, x) => a + (x.volume || 0), 0) / vB : null, mins: nyParts(new Date(b[i].ts)).mins - 570, day: sg * (px / b[0].open - 1), pos: hi > lo ? (sg > 0 ? (px - lo) / (hi - lo) : (hi - px) / (hi - lo)) : 0.5, vw: vv ? sg * (px / (pv / vv) - 1) : 0 }; };
      for (let i = FAST.MIN_BARS; i < b.length - 1; i++) {
        if (i - cool < FAST.COOL_MS / 60e3 || nyParts(new Date(b[i].ts)).mins > AO.LAST_MIN) continue;
        const s = detectFast(b.slice(0, i + 1), null, ETF.has(sym));
        if (!s || !["burst", "turn", "reversal"].includes(s.kind)) continue;
        cool = i;
        const r = await prof(sym, d, b[i + 1].open, s.dir, b[i + 1].ts); if (r) S.push({ ...feat(i, s.dir), ...r, kind: s.kind, dir: s.dir, z: Math.abs(s.z), volX: s.volX, move: Math.abs(s.move) });
        if (rnd() < AO.CTRL_P) { const j = FAST.MIN_BARS + Math.floor(rnd() * (Math.min(b.length - 2, 330) - FAST.MIN_BARS)), w = await prof(sym, d, b[j + 1].open, s.dir, b[j + 1].ts); if (w) C.push({ ...feat(j, s.dir), ...w, dir: s.dir }); }
      }
    }
  }
  if (!S.length) { console.log("SONUÇ\nveri yok"); process.exit(1); }
  const ds = S.map(x => x.d).sort(), cut = ds[Math.floor(ds.length * 0.6)], tr = a => a.filter(x => x.d < cut), te = a => a.filter(x => x.d >= cut);
  const v = a => a.map(x => x.h30).filter(x => x != null), big = a => { const q = v(a); return q.length ? q.filter(x => x >= BIG).length / q.length : 0; };
  console.log(`SONUÇ\n⚡🔬 Ani hareket büyük kazanç profili (yakın vade ATM, sinyal yönü · ${S.length} işlem ↔ ${C.length} rastgele · eğitim < ${cut} ≤ test)`);
  // 1) yoğunlaşma
  const r = v(S).sort((a, b) => b - a), tot = r.reduce((s, x) => s + x, 0), top = p => r.slice(0, Math.ceil(r.length * p)).reduce((s, x) => s + x, 0);
  console.log(`1) 30 dk: ort ${pc(am(r))} · medyan ${pc(md(r))} · kâr %${Math.round(r.filter(x => x > 0).length / r.length * 100)} · ≥ +%50: %${Math.round(big(S) * 100)} (rastgele %${Math.round(big(C) * 100)}) · ≥ +%100: %${Math.round(r.filter(x => x >= 1).length / r.length * 100)}`);
  console.log(`   en iyi %5 işlem toplamın ${pc(top(0.05) / Math.abs(tot) * Math.sign(tot))}'i · en iyi %10 ${pc(top(0.1) / Math.abs(tot) * Math.sign(tot))}'i · en iyi %5 hariç ort ${pc(am(r.slice(Math.ceil(r.length * 0.05))))} · en büyük 5: ${r.slice(0, 5).map(pc).join(" ")}`);
  const B = S.filter(x => x.h30 >= BIG);
  console.log(`   büyük kazananlar (${B.length}): ${[...new Set(B.map(x => x.sym))].map(s => `${s} ${B.filter(x => x.sym === s).length}`).join(" · ")} · aynı gün vade %${Math.round(B.filter(x => x.dte === 0).length / Math.max(1, B.length) * 100)} (tümü %${Math.round(S.filter(x => x.dte === 0).length / S.length * 100)})`);
  // 2) özellik dilimleri: kategorik + üçte bir (eşik eğitimden)
  const q3 = (k, a) => { const s = tr(a).map(x => x[k]).filter(Number.isFinite).sort((x, y) => x - y); return [s[Math.floor(s.length / 3)], s[Math.floor(s.length * 2 / 3)]]; };
  const rowOf = (lab, f) => { const a = S.filter(f), c = C.filter(f), A = v(tr(a)), T = v(te(a));
    const ok = A.length >= 15 && T.length >= 10 && am(A) > am(v(tr(C.filter(f)))) && am(T) > am(v(te(C.filter(f)))) && am(T) > 0;
    return `${ok ? "✓" : "·"} ${lab}: ${v(a).length} · ort ${pc(am(v(a)))} (rastgele ${pc(am(v(c)))}) · ≥+%50 %${Math.round(big(a) * 100)} · eğitim ${pc(am(A))} → test ${pc(am(T))}`; };
  const L = ["2) Sinyal anı özellikleri (✓ = iki dönemde de rastgelenin üstünde ve testte artı):"];
  for (const [lab, f] of [["ETF", x => x.etf], ["hisse", x => !x.etf], ["aynı gün vade", x => x.dte === 0], ["1+ gün vade", x => x.dte > 0], ["CALL", x => x.dir === "C"], ["PUT", x => x.dir === "P"],
    ["09:50–10:30", x => x.mins < 60], ["10:30–12:00", x => x.mins >= 60 && x.mins < 150], ["12:00–14:00", x => x.mins >= 150 && x.mins < 270], ["14:00–15:00", x => x.mins >= 270]]) L.push("  " + rowOf(lab, f));
  for (const [k, lab] of [["z", "z (hareket gücü)"], ["volX", "hacim katı"], ["move", "hareket %"], ["prem", "prim/fiyat"], ["day", "gün içi yön uyumu"], ["pos", "gün aralığında konum"], ["vw", "VWAP'a uzaklık (yönde)"]]) {
    const [a, b2] = q3(k, S), f = x => (x == null || !Number.isFinite(x) ? 0 : x);
    if (a == null) continue;
    L.push(`  ${lab} (eşik ${a.toFixed(3)} / ${b2.toFixed(3)}):`);
    for (const [n, g] of [["alt", x => f(x[k]) < a], ["orta", x => f(x[k]) >= a && f(x[k]) < b2], ["üst", x => f(x[k]) >= b2]]) L.push("    " + rowOf(n, g));
  }
  console.log(L.join("\n"));
  // 3) çıkış kuralları
  console.log("3) Çıkış kuralları (aynı işlemler · ort / medyan / kâr% · eğitim → test):");
  for (const [k, lab] of [["h30", "30 dk tut (canlı)"], ["h60", "60 dk tut"], ["eod", "gün sonuna tut"], ["tp50", "+%50 kâr al, yoksa 60 dk"], ["tp100", "+%100 kâr al, yoksa 60 dk"], ["trail60", "−%50 stop · +%50 sonrası tepeden −%25 iz, en geç 60 dk"], ["trailEod", "aynı iz, en geç gün sonu"]]) {
    const a = S.map(x => x[k]).filter(x => x != null), A = tr(S).map(x => x[k]).filter(x => x != null), T = te(S).map(x => x[k]).filter(x => x != null), c = C.map(x => x[k]).filter(x => x != null);
    console.log(`   ${lab}: ${pc(am(a))} / ${pc(md(a))} / %${Math.round(a.filter(x => x > 0).length / Math.max(1, a.length) * 100)} · ${pc(am(A))} → ${pc(am(T))} · rastgele ${pc(am(c))}`);
  }
  const m6 = S.map(x => x.mfe60).filter(x => x != null);
  console.log(`   60 dk içinde en az bir kez ≥ +%50 görenler %${Math.round(m6.filter(x => x >= 0.5).length / Math.max(1, m6.length) * 100)} · ≥ +%100 %${Math.round(m6.filter(x => x >= 1).length / Math.max(1, m6.length) * 100)}`);
  // 4) KAPI (12-12, kullanıcı: ölç): önceden kayıtlı aile, eşik yalnız eğitimden
  const F = [["volX", 1 / 3, "hacim katı ≥ alt üçte bir"], ["volX", 2 / 3, "hacim katı ≥ üst üçte bir"], ["z", 2 / 3, "z ≥ üst üçte bir"], ["move", 2 / 3, "hareket % ≥ üst üçte bir"]];
  const G = F.map(([k, q, lab]) => ({ lab, ...filtGate(S, C, k, q, cut) })), bh = bhKeys(G.flatMap((g, i) => g.A ? [[`A${i}`, g.A.p], [`B${i}`, g.B?.p]] : []));
  console.log(`4) Kapı (sinyal içi etiket plasebosu, gün bloklu · 3 dönem · BH ${bh.size}/${G.length * 2} · A = süzülen ↔ süzülmeyen sinyal, B = süzülen ↔ tüm rastgele, C = süzülen ↔ aynı süzgeçli rastgele):`);
  G.forEach((g, i) => { if (!g.A) return console.log(`   · ${g.lab}: ölçülemedi`);
    const okA = gateOk(g.A, g.dA) && bh.has(`A${i}`), okB = gateOk(g.B, g.dB) && bh.has(`B${i}`), dd = s => (s?.d || []).map(x => (x == null ? "?" : x ? "✓" : "✗")).join("");
    console.log(`   ${okA && okB ? "✅" : okA ? "◐" : "·"} ${g.lab} (eşik ${g.th.toFixed(2)}): ${g.n} sinyal · ort ${pc(g.m)} · medyan ${pc(g.md)} · en iyi %5 hariç ${pc(g.m95)} · eğitim ${pc(g.tr)} → test ${pc(g.te)} · düşen ${g.nx}: ort ${pc(g.mx)}`);
    console.log(`      A fark ${pc(g.dA)} · plasebo ${pc(g.A.pl ?? 0)} · p ${g.A.p} · ${dd(g.A)}${okA ? " ✓BH" : ""} | B fark ${pc(g.dB)} · plasebo ${pc(g.B?.pl ?? 0)} · p ${g.B?.p} · ${dd(g.B)}${okB ? " ✓BH" : ""} | C fark ${pc(g.dC)} (rastgele süzgeçli ${g.nC})`); });
  console.log("(yalnız rapor · canlıya geçiş YOK)");
}
