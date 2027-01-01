import test from "node:test";
import assert from "node:assert/strict";
import { paperCloseLimit } from "../bot/optpaper.mjs";
import { kriptoHafta, caprazKalpAtisi, fmtHakem } from "../bot/hakem.mjs";
import { portKorelasyon, rsZirve52, ucuzVegaAday, hesapKomut, yaklasmaUyari, gunlukEkle, gunlukKarne, aylikBirlesikOzet, sabahBrifing, kararButonlari, kararAksiyon, haftaSonuBtcKoprusu, volHedefCarpan, uzunRollOlcum, kaymaKaydet, kaymaKarne, kiyasKomut, limitGirisOlcum, hacimLimitOzet, fmtLimitOzet, hacimKirilim } from "../bot/yeni-ozellik.mjs";
import { fmtMacroTomorrow } from "../bot/macro.mjs";

test("hakem 3. sütun: kriptoHafta, caprazKalpAtisi ve fmtHakem", () => {
  const t0 = Date.parse("2026-12-20T00:00:00Z"), t1 = Date.parse("2027-01-01T00:00:00Z");
  const k = kriptoHafta({ defter: { kasa: { egri: [[t0, 10000], [t1, 10400]] }, kapali: [{ t1: t1 - 36e5, net: 0.02 }] }, rej: { durum: "RİSK AÇIK" } }, "2027-01-01");
  assert.equal(k.n, 1); assert.equal(k.kaz, 1); assert.ok(k.getiri > 0.03);
  assert.match(fmtHakem({ paper: null, paperWk: null, spy: 0.01, a: null, b: null, k }), /kriptoIQ: hafta \+%4\.0/);
  assert.equal(caprazKalpAtisi([{ ad: "kriptoIQ", ts: t1 - 8 * 36e5 }], t1, 6).length, 1);
  assert.equal(caprazKalpAtisi([{ ad: "kriptoIQ", ts: t1 - 2 * 36e5 }], t1, 6).length, 0);
});

test("haftaSonuBtcKoprusu, volHedefCarpan, uzunRollOlcum, kayma, kiyasKomut", () => {
  assert.equal(haftaSonuBtcKoprusu([{ close: 100000 }, { close: 95000 }, { close: 92000 }]).sok, true);
  const eqH = Array.from({ length: 25 }, (_, i) => ({ eq: 100000 * (i % 2 ? 1.04 : 0.96) }));
  assert.ok(volHedefCarpan(eqH, 0.16, 20).carpan < 1);
  const roll = uzunRollOlcum([{ px: 2.0, delta: 0.45 }, { px: 3.5, delta: 0.78 }, { px: 1.5, delta: 0.3 }]);
  assert.equal(roll.rollSay, 1); assert.ok(roll.rollRet > roll.tutRet);
  const st = {};
  assert.equal(kaymaKaydet(st, { sym: "NVDA", sinyalPx: 100, dolumPx: 100.15, tarih: "2027-01-01" }).bps, 15);
  assert.match(kaymaKarne(st), /\+15\.0 bps/);
  const rA = Array.from({ length: 70 }, (_, i) => ({ close: 100 + i + Math.sin(i) }));
  const rB = Array.from({ length: 70 }, (_, i) => ({ close: 200 + i * 2 + Math.sin(i) * 2 }));
  assert.match(kiyasKomut("AAPL", "MSFT", rA, rB), /AAPL vs MSFT.*korelasyon/s);
  const lg = limitGirisOlcum([
    { bid: 2.0, ask: 2.2, sonraLow: 2.05, kovalaPx: 2.35, cikis: 2.6 },
    { bid: 2.0, ask: 2.2, sonraLow: 2.25, kovalaPx: 2.30, cikis: 1.8 }
  ]);
  assert.equal(lg.dol, 1); assert.ok(lg.limitOrt > lg.kovalaOrt && lg.tasarrufBps > 0);
});

test("paperCloseLimit: limit dolarsa piyasa satışı atmaz; dolmazsa iptal + piyasa", async () => {
  const calls1 = [];
  const r1 = await paperCloseLimit("NVDA270115C00150000", 2, {
    bid: 2.0, ask: 2.4, waitMs: 0,
    api: async (m, p) => { calls1.push(`${m} ${p}`); return m === "POST" ? { id: "o1" } : { id: "o1", status: "filled", filled_avg_price: "2.15" }; }
  });
  assert.equal(r1.limit, true); assert.equal(r1.px, 2.15); assert.equal(calls1.length, 2);

  const calls2 = [];
  const r2 = await paperCloseLimit("NVDA270115C00150000", 2, {
    bid: 2.0, ask: 2.4, waitMs: 0,
    api: async (m, p) => {
      calls2.push(`${m} ${p}`);
      if (m === "POST") return { id: "o2" };
      if (m === "GET") return { id: "o2", status: "new" };
      return { id: "mkt1" };
    }
  });
  assert.equal(r2.limit, false); assert.equal(r2.id, "mkt1");
  assert.ok(calls2.some(c => c.startsWith("DELETE /v2/orders/o2")) && calls2.some(c => c.startsWith("DELETE /v2/positions/")));
});

test("portKorelasyon, rsZirve52, ucuzVegaAday", () => {
  const mk = fn => Array.from({ length: 80 }, (_, i) => ({ close: fn(i), high: fn(i) * 1.01 }));
  const s1 = mk(i => 100 + i * 0.5 + Math.sin(i) * 2), s2 = mk(i => 50 + i * 0.25 + Math.sin(i) * 1);
  const k = portKorelasyon(s1, { A: s2 });
  assert.ok(k.uyari && k.carpan === 0.5 && k.ort > 0.75);

  const spy = Array.from({ length: 70 }, (_, i) => ({ close: 100 - i * 0.3, high: 101 - i * 0.3 }));
  const stk = Array.from({ length: 70 }, (_, i) => ({ close: i === 10 ? 120 : 100 + i * 0.1, high: i === 10 ? 122 : 100 + i * 0.1 }));
  const rs = rsZirve52(stk, spy);
  assert.equal(rs.kirilim, true); assert.ok(rs.fiyatZirveUzak < 0);

  const v = ucuzVegaAday([{ type: "C", dte: 75, bid: 4.0, ask: 4.2, delta: 0.5 }, { type: "C", dte: 20, bid: 1, ask: 1.1, delta: 0.5 }], { ivRank: 15, ttmOn: true, spot: 100 });
  assert.equal(v.length, 1);
});

test("hesapKomut, yaklasmaUyari, gunluk, brifing, aylik ve kararButonlari", () => {
  assert.match(hesapKomut("NVDA 140 132 1", 100000), /125 adet/);
  assert.match(hesapKomut("NVDA 130 140", 100000), /stop < giriş/);
  assert.equal(yaklasmaUyari([{ sym: "AAPL", tip: "tetik", seviye: 200 }], () => 198.5).length, 1);
  const st = {};
  assert.match(gunlukEkle(st, "NVDA +5.2 plan", "2027-01-01"), /Kaydedildi/);
  assert.match(gunlukEkle(st, "TSLA -3.0 fomo", "2027-01-01"), /Kaydedildi/);
  assert.match(gunlukKarne(st), /#plan: 1 işlem.*#fomo: 1 işlem/s);
  assert.match(aylikBirlesikOzet({ ay: "2026-12", abd: { pnl: -500, es: 0.01, xg: -0.1 }, bist: { islem: 500, faiz: 80000 } }), /AYLIK BİRLEŞİK ÖZET/);
  const ks = [{ id: "hisseal", ad: "Hisse AL paper", hazir: true }];
  assert.match(sabahBrifing({ rejim: "normal", kararlar: ks }), /Hazır karar \(1\)/);
  const btns = kararButonlari(ks, {}); assert.equal(btns.length, 1); assert.ok(btns[0][0].data.length <= 64);
  assert.match(kararAksiyon(st, "onayla hisseal", ks, "2027-01-01"), /Onay kaydedildi/);
  assert.equal(kararButonlari(ks, st.kararDurum).length, 0);
});

test("hacimLimitOzet, hacimKirilim ve fmtMacroTomorrow", () => {
  const bk = [
    { src: "Hacim", res: "SÜRE", rret: 0.4, prem: 2.0, bid: 1.9, ask: 2.1, gk: { 3: 2.08 }, gl: 1.95 },
    { src: "Hacim ⚡", res: "SÜRE", rret: -0.2, prem: 3.0, bid: 2.88, ask: 3.12, gk: { 3: 3.05 }, gl: 3.02 },
    { src: "Hacim", res: "SÜRE", rret: 0.1, prem: 1.5, sp: 0.04, mid: 1.5, gl: 1.48 },
    { src: "Hacim", res: "SÜRE", rret: -0.1, prem: 1.5, sp: 0.07, mid: 1.5, gl: 1.55 },
  ];
  const lim = hacimLimitOzet(bk);
  assert.equal(lim.n, 4); assert.ok(lim.dol >= 2);
  assert.match(fmtLimitOzet(lim), /Pasif limit.*dolum/);
  const hk = hacimKirilim(bk, [
    { res: "HEDEF", r: 2.0, volX: 3.5 },
    { res: "STOP", r: -1.0, volX: 2.5 },
  ]);
  assert.equal(hk.spread.dar.n, 1);
  assert.equal(hk.spread.orta.n, 1);
  assert.equal(hk.hacim.guclu.n, 1);
  assert.equal(hk.hacim.standart.n, 1);
  // Cuma (2027-01-01) → sonraki iş günü Pazartesi (2027-01-04)
  const ev = [{ ts: Date.parse("2027-01-04T15:00:00Z"), title: "ISM Manufacturing" }];
  assert.match(fmtMacroTomorrow(ev, "2027-01-01"), /Yarın kritik veri \(04\.01\).*ISM Manufacturing/);
  assert.equal(fmtMacroTomorrow(ev, "2027-01-05"), null);
});
