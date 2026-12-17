#!/usr/bin/env node
// OPSİYON KAPISI ÖLÇÜMÜ (#99) — formasyonlar canlıya HİSSE sonucuyla (research/ta.mjs) seçiliyor; opsiyon fikri ise opsiyonla para kazanır.
// Soru: formasyon × yön, o güne kadar KAPANMIŞ gerçek opsiyon sonuçlarının ortalaması > 0 ise alınsa, değilse atlansa daha iyi mi?
// Kontrat, giriş, çıkış, maliyet research/ta-opt.mjs ile aynı (≥ 35 gün vade, delta ≈ 0.5, dayanak stop/hedef/20 gün, yön başına %3).
// Eşikler: research/ON-KAYIT-99.md (sonuçtan önce). Yalnız rapor; canlı liste (abd_ta.json) YAZILMAZ. Yalnız ALIM (CALL / PUT).
import { readFileSync } from "node:fs";
import { gate, gateOk, bhSet, circOf, rng } from "../bot/gate.mjs";
import { optionBars, alpacaEnabled } from "../data/alpaca.mjs";
import { pickExpiry, occ, strikeCands } from "../options/backtest.mjs";

export const OK = { COST: 0.03, MIN: 20, ESIK: 0, PAY: 50, KAT: 0.02, TABLO: 40, GUN: 35 };
const ort = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null), med = a => [...a].sort((x, y) => x - y)[a.length >> 1] ?? null;
export const anahtar = r => `${r.name} ${r.dir === "C" ? "CALL" : "PUT"}`;

// Kapı kararı: her kayda o günden ÖNCE kapanmış (ed < d) aynı formasyon × yön sonuçlarından karar. null = henüz MIN sonuç yok (mevcut kural sürer, sınanmaz)
export function kapiKarar(rows, { MIN, ESIK } = OK) {
  const R = [...rows].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)), C = [...R].sort((a, b) => (a.ed < b.ed ? -1 : a.ed > b.ed ? 1 : 0)), S = {}; let k = 0;
  return R.map(r => { while (k < C.length && C[k].ed < r.d) { const s = S[anahtar(C[k])] ||= { n: 0, t: 0 }; s.n++; s.t += C[k].ret; k++; }
    const s = S[anahtar(r)]; return { ...r, ac: s && s.n >= MIN ? s.t / s.n > ESIK : null }; });
}
// Kapının sınavı: açık ↔ kapalı fark, dairesel plasebo (tarih kümesi korunur), 3 dönem, yeterli pay
export function kapiSinav(rows, o = OK) {
  const K = kapiKarar(rows, o).filter(r => r.ac != null), A = K.filter(r => r.ac).map(r => r.ret), B = K.filter(r => !r.ac).map(r => r.ret);
  const g = gate(K.map(r => ({ tag: r.ac, v: r.ret })), 1, 1000, 7, circOf(K.map(r => r.d), o.GUN)), tum = ort(K.map(r => r.ret)), m = ort(A), y = ort(B);
  const yeter = A.length >= o.PAY && B.length >= o.PAY && g.pl != null && g.t3 != null, fark = m != null && y != null ? m - y : null;
  return { n: K.length, nA: A.length, nB: B.length, tum, m, y, medA: med(A), medB: med(B), fark, ...g, karar: !yeter ? "ÖLÇÜLEMEDİ" : gateOk(g, fark) && m > 0 && m - tum >= o.KAT ? "GEÇTİ" : "GEÇMEDİ" };
}
// Formasyon tablosu: kendi ortalaması (blok bootstrap %95) + diğerlerinden kötü mü (plasebo, 3 dönem, BH). Bilgi; kapı kararı değil
export function tablo(rows, o = OK) {
  const R = [...rows].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)), c = circOf(R.map(r => r.d), o.GUN), T = {};
  for (const k of new Set(R.map(anahtar))) { const x = R.filter(r => anahtar(r) === k); if (x.length < o.TABLO) continue;
    const blk = {}; for (const r of x) (blk[Math.floor(Date.parse(r.d) / 864e5 / o.GUN)] ||= []).push(r.ret); const B = Object.values(blk), rnd = rng(7), bs = [];
    for (let i = 0; i < 1000; i++) { let s = 0, n = 0; for (let j = 0; j < B.length; j++) for (const v of B[Math.floor(rnd() * B.length)]) { s += v; n++; } bs.push(s / n); } bs.sort((a, b) => a - b);
    const m = ort(x.map(r => r.ret)), dg = ort(R.filter(r => anahtar(r) !== k).map(r => r.ret));
    T[k] = { n: x.length, live: x.filter(r => r.live).length, m, med: med(x.map(r => r.ret)), w: x.filter(r => r.ret > 0).length / x.length, lo: bs[25], hi: bs[974], hisse: ort(x.map(r => r.r)), fark: dg == null ? null : m - dg, ...gate(R.map(r => ({ tag: anahtar(r) === k, v: r.ret })), -1, 1000, 7, c) }; }
  const b = bhSet(T); for (const [k, s] of Object.entries(T)) s.kotu = b.has(k) && s.m < 0 && s.fark != null && gateOk(s, -s.fark);
  return T;
}
// Tek fikrin gerçek opsiyon getirisi: { ret: maliyet %3, ret6: %6 } ya da null
export async function fiyatla(s, getBars = optionBars) {
  const exp = pickExpiry(s.d); if (!exp || !(s.hv > 0) || !(s.ed > s.d)) return null;
  const T = (Date.parse(exp) - Date.parse(s.d)) / 365 / 864e5, syms = strikeCands(s.dir, s.S, T, s.hv, 0.5, 6).map(K => occ(s.sym, exp, s.dir, K));
  const bars = await getBars(syms, s.d, new Date(Date.parse(s.ed) + 864e5).toISOString().slice(0, 10)).catch(() => null); if (!bars) return null;
  for (const o of syms) { const b = bars[o] || [], e = b.find(x => x.d === s.d), x = b.filter(q => q.d <= s.ed && q.d > s.d).at(-1); if (!e || !x || !(e.c > 0)) continue;
    const net = c => (x.c * (1 - c)) / (e.c * (1 + c)) - 1; return { ret: net(OK.COST), ret6: net(2 * OK.COST) }; }
  return null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (!alpacaEnabled()) { console.log("SONUÇ\nALPACA anahtarı yok → ölçülemedi."); process.exit(1); }
  let sg = JSON.parse(readFileSync(process.argv[2] || "ta_all.json", "utf8")); const son = new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10);
  sg = sg.filter(s => s.ed <= son).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)); const hepsi = sg.length, MAX = +(process.env.OK_MAX || 8000);
  if (hepsi > MAX) { const L = sg.filter(s => s.live), D = sg.filter(s => !s.live), q = Math.max(0, MAX - L.length), st = D.length / Math.max(1, q); sg = [...L, ...(q ? Array.from({ length: Math.min(q, D.length) }, (_, k) => D[Math.floor(k * Math.max(1, st))]) : [])]; }   // canlı kalıplar tam, diğerleri eşit aralıklı
  const R = []; let i = 0, bit = 0; await Promise.all(Array.from({ length: 4 }, async () => { while (i < sg.length) { const s = sg[i++], f = await fiyatla(s); if (f) R.push({ ...s, ...f }); if (++bit % 1000 === 0) console.log(`… ${bit}/${sg.length}`); } }));
  if (R.length < 200) { console.log(`SONUÇ\nYalnız ${R.length} fikir fiyatlandı → ölçülemedi.`); process.exit(1); }
  R.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.sym < b.sym ? -1 : 1));
  const p = x => (x == null ? "-" : `${x >= 0 ? "+" : "−"}%${Math.abs(x * 100).toFixed(1)}`), d3 = g => (g.d || []).map(x => (x == null ? "?" : x ? "✓" : "✗")).join("");
  console.log(`SONUÇ — OPSİYON KAPISI (#99 · ${R[0].d} → ${R.at(-1).d} · ${R.length}/${sg.length} fikir fiyatlandı · toplam ${hepsi} sinyal · yön başına %3 maliyet)`);
  const T = tablo(R); console.log("FORMASYONLAR (opsiyon getirisi · [%95 aralık] · aynı fikirlerin hisse sonucu)");
  for (const [k, s] of Object.entries(T).sort((a, b) => b[1].m - a[1].m)) console.log(`  ${k.padEnd(10)} n ${String(s.n).padStart(4)} (canlı ${String(s.live).padStart(4)}) ort ${p(s.m).padStart(7)} [${p(s.lo)} … ${p(s.hi)}] medyan ${p(s.med)} kazanan %${Math.round(s.w * 100)} · hisse ${s.hisse >= 0 ? "+" : ""}${s.hisse.toFixed(2)}R · dönem kötü ${d3(s)} p ${s.p ?? "-"}${s.kotu ? " ❌ KANITLI KÖTÜ" : ""}`);
  const yaz = (ad, x) => console.log(`${ad}: ${x.karar} · sınanan ${x.n} · kapı açık ${x.nA} ort ${p(x.m)} (medyan ${p(x.medA)}) · kapı kapalı ${x.nB} ort ${p(x.y)} (medyan ${p(x.medB)}) · hepsi ${p(x.tum)} · fark ${p(x.fark)} ↔ plasebo %95 ${p(x.pl)} · p ${x.p ?? "-"} · 3 dönem ${d3(x)}`);
  const L = R.filter(r => r.live), P = kapiSinav(L); yaz("KAPI · canlı kalıplar (ASIL)", P); yaz("KAPI · tüm formasyonlar (ikincil)", kapiSinav(R)); yaz("KAPI · canlı kalıplar, yön başına %6 maliyet (bilgi)", kapiSinav(L.map(r => ({ ...r, ret: r.ret6 }))));
  console.log(["ÖZET", `🧪 Opsiyon kapısı (${L.length} canlı kalıp fikri, gerçek opsiyon fiyatı): ${P.karar}`, `Kapı açıkken ort ${p(P.m)} · kapalıyken ${p(P.y)} · kapısız ${p(P.tum)}`, ...Object.entries(T).filter(([, s]) => s.kotu).map(([k, s]) => `❌ ${k}: opsiyonda kanıtlı kötü (${p(s.m)}, ${s.n} fikir)`), "Canlıda değişiklik yok; açmak kullanıcı onayı ister."].join("\n"));
}
