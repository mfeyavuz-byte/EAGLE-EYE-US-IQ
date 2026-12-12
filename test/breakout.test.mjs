import { test } from "node:test";
import assert from "node:assert/strict";
import { prep } from "../bot/ta.mjs";
import { zonesAt, breakoutAt, followUp, mmTarget, confluence, brState, BR } from "../bot/breakout.mjs";
// sentetik günlük mumlar: kapanış yolu + hacim (varsayılan 1M) · high/low = kapanış ± 0.5 · open = önceki kapanış
const bars = (path, vol = {}) => path.map((c, i) => ({ ts: Date.parse("2025-01-01") + i * 864e5, open: i ? path[i - 1] : c, high: c + 0.5, low: c - 0.5, close: c, volume: vol[i] ?? 1e6 }));
const leg = (a, b, n) => [...Array(n)].map((_, k) => +(a + (b - a) * (k + 1) / n).toFixed(2));
const base = [...leg(85, 95, 60), ...leg(95, 110, 8), ...leg(110, 98, 8), ...leg(98, 110.2, 8), ...leg(110.2, 99, 8), ...leg(99, 109.8, 8)];
test("kırılım durum makinesi: kırılım → retest → onay, sahte kırılım, konsolidasyon, kaçan", () => {
  const B = base.length;
  // başarılı: iki kapanış üstte (hacimli) → düşük hacimle bölgeye geri çekilme → yeşil + önceki tepe aşıldı
  const okPath = [...base, 112, 112.8, 111.5, 110.9, 112.9, 114], okV = { [B]: 3e6, [B + 1]: 3e6, [B + 2]: 5e5, [B + 3]: 5e5 };
  const r = bars(okPath, okV), P = prep(r), z = zonesAt(r, P, B);
  assert.ok(z.length >= 1 && z[0].n >= 2, "yatay bölge (≥2 dokunuş)");
  const br = breakoutAt(r, P, B + 1); assert.ok(br, "kırılım günü"); assert.ok(br.rv >= BR.RVOL);
  assert.equal(breakoutAt(r, P, B), null);                                         // tek kapanış, taşma < %1.5 → henüz değil
  const fu = followUp(r, P, br); assert.equal(fu.ev, "ONAY"); assert.equal(fu.k, B + 4); assert.ok(fu.stop < fu.rtLow && fu.entry > br.z.hi);
  assert.ok(mmTarget(r, br) > br.z.hi + 10);                                       // ölçülen hareket: taban yüksekliği kadar
  assert.ok([1, 2, 3].includes(confluence(r, P, br, fu, {})));
  assert.equal(followUp(r, P, br, B + 2).ev, "BEKLE");                             // ileriye bakma yok: bilinen son gün
  // hacimsiz kırılım sayılmaz
  assert.equal(breakoutAt(bars(okPath), prep(bars(okPath)), B + 1), null);
  // sahte kırılım: bölgenin altına 2 kapanış → İPTAL (PUT fikri)
  const bad = bars([...base, 112, 112.8, 111, 109.4, 109, 108], okV), Pb = prep(bad), bb = breakoutAt(bad, Pb, B + 1), fb = followUp(bad, Pb, bb);
  assert.equal(fb.ev, "IPTAL"); assert.ok(fb.stop > fb.entry);
  // konsolidasyon: retest yok, 5 gün dar bant bölgenin üstünde → bant tepesi kırıldı
  const cons = bars([...base, 112, 112.8, 113.2, 113, 113.3, 113.1, 113.2, 114.5], { [B]: 3e6, [B + 1]: 3e6 }), Pc = prep(cons), bc = breakoutAt(cons, Pc, B + 1);
  assert.equal(followUp(cons, Pc, bc).ev, "KONSOL");
  // kaçan: hacimle uzaklaşıp hiç geri gelmez
  const run = bars([...base, 112, 112.8, ...leg(113, 125, 12)], { [B]: 3e6, [B + 1]: 3e6 }), Pr = prep(run), brr = breakoutAt(run, Pr, B + 1);
  assert.equal(followUp(run, Pr, brr).ev, "KACTI");
  assert.equal(brState(r, P).ev, "ONAY");
});

import { pmRetest, pmBreak } from "../research/pmbreak.mjs";
test("gün içi kırılım + geri test + onay (açılış öncesi aralık)", () => {
  const T = Date.parse("2026-12-10T14:30:00Z"), m = (i, o, h, l, c) => ({ ts: T + i * 300e3, open: o, high: h, low: l, close: c, volume: 1e5 });
  const pre = [...Array(8)].map((_, i) => m(-20 + i, 100, 101, 99, 100));                 // aralık 99–101
  const ses = [m(0, 100, 101.5, 100, 101.4), m(1, 101.4, 102, 101.3, 101.9), m(2, 101.9, 102, 101.1, 101.2), m(3, 101.2, 101.3, 101.05, 101.1),
    m(4, 101.1, 101.8, 101.1, 101.7), m(5, 101.7, 102.2, 101.6, 102.1), ...[...Array(30)].map((_, i) => m(6 + i, 102, 102.5, 101.8, 102.2))];
  const b = pmBreak(pre, ses); assert.equal(b.dir, "C");
  const r = pmRetest(pre, ses, b); assert.equal(r.i, 5); assert.equal(r.dir, "C"); assert.ok(r.R > 0 && r.E === ses[5].open);
  const back = [ses[0], ses[1], m(2, 101.9, 101.9, 100.5, 100.6), m(3, 100.6, 100.8, 100.2, 100.5), ...ses.slice(4)];
  assert.ok(pmRetest(pre, back, pmBreak(pre, back)).fail);                                // aralığa 2 kapanış → iptal
});

import { brCompact, fmtBr } from "../bot/breakout.mjs";
test("kırılım durum makinesi tarama biçimi: yalnız olay günü, etiket", () => {
  const leg = (a, b, n) => [...Array(n)].map((_, k) => +(a + (b - a) * (k + 1) / n).toFixed(2)), bars = (path, vol = {}) => path.map((c, i) => ({ ts: i, open: i ? path[i - 1] : c, high: c + 0.5, low: c - 0.5, close: c, volume: vol[i] ?? 1e6 }));
  const base = [...leg(85, 95, 60), ...leg(95, 110, 8), ...leg(110, 98, 8), ...leg(98, 110.2, 8), ...leg(110.2, 99, 8), ...leg(99, 109.8, 8)], B = base.length, V = { [B]: 3e6, [B + 1]: 3e6, [B + 2]: 5e5, [B + 3]: 5e5 };
  const at = p => { const r = bars(p, V); return brCompact(r, prep(r)); };
  assert.equal(at([...base, 112, 112.8]).e, "K"); assert.equal(at([...base, 112, 112.8, 111.5]).e, "R");
  const o = at([...base, 112, 112.8, 111.5, 110.9, 112.9]); assert.equal(o.e, "O"); assert.ok(o.st < o.hi && o.tg > o.hi && o.n >= 2);
  assert.equal(at([...base, 112, 112.8, 111.5, 110.9, 112.9, 113.5]), null);           // onay ertesi gün bayat → yok
  assert.match(fmtBr(o), /^🧱 Kırılım yapısı: direnç \$110\.5–\$110\.7 \(2 dokunuş\) · geri test \+ destek dönüşümü onaylandı · (hedef \(Fib 1\.272\) \$[\d.]+ · 1\.618 \$[\d.]+ · )?ölçülen hareket \$/);
});

import { brBook, BR_SRC } from "../bot/run.mjs";
test("kırılım olayları karneye günde bir, kapanışa yakın; sahte kırılım PUT", () => {
  const st = { tradeBook: [] }, rows = [{ s: "AAA", p: 112.9, br: { e: "O", st: 109.46, tg: 123.9 } }, { s: "BBB", p: 50, br: { e: "X", st: 53 } }, { s: "CCC", p: 20, br: { e: "K" } }];
  assert.equal(brBook(st, rows, "2026-12-11", 900), 0);                                   // 15:00 → henüz değil
  assert.equal(brBook(st, rows, "2026-12-11", 950), 2); assert.equal(brBook(st, rows, "2026-12-11", 955), 0);   // günde bir
  const a = st.tradeBook.find(t => t.sym === "AAA"), b = st.tradeBook.find(t => t.sym === "BBB");
  assert.equal(a.src, BR_SRC.O); assert.equal(a.dir, "C"); assert.equal(a.target, 123.9);
  assert.equal(b.dir, "P"); assert.equal(b.src, "Sahte kırılım"); assert.equal(b.target, 44);
});

import { fmtFalseBr } from "../bot/run.mjs";
import { readFileSync } from "node:fs";
test("2017 uygulama: sahte kırılım ℹ bilgi mesajı — elde varsa sat, PUT alım fikri, site=Telegram", () => {
  const t = fmtFalseBr([{ sym: "AAA", p: 48.2, lo: 50, hi: 50.6, st: 51.2, contract: "17.01 48P" }]);
  assert.match(t, /^🧱 SAHTE KIRILIM → PUT AL \(✅/); assert.match(t, /AAA ~48\.20 · direnç 50–50\.6 kırıldı, geri döndü · elde varsa SAT · PUT alım fikri: 17\.01 48P · stop 51\.2/);
  assert.equal(fmtFalseBr([]), null);
  const R = readFileSync(new URL("../bot/run.mjs", import.meta.url), "utf8"), H = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8");
  assert.match(R, /sendTG\(txt, \{ panel: "kirilim" \}\)/); assert.match(H, /block\(feed, "kirilim"/); assert.match(H, /kirilim: "Sahte kırılım \(bilgi\)"/);
  assert.doesNotMatch(t, /yaz|açığa|short/i);
});
