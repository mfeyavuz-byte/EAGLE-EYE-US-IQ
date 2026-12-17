import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { kapiKarar, kapiSinav, tablo, fiyatla } from "../research/opt-kapi.mjs";
import { pickExpiry, occ, strikeCands } from "../options/backtest.mjs";
const gun = i => new Date(Date.UTC(2024, 2, 1) + i * 864e5).toISOString().slice(0, 10), rec = (i, name, ret, tut = 10) => ({ d: gun(i), ed: gun(i + tut), name, dir: "C", ret, r: 0, live: true });
test("opsiyon kapısı: yalnız o günden önce kapanmış sonuçları görür, 20'den azsa karar yok", () => {
  const R = Array.from({ length: 40 }, (_, i) => rec(i, "ABC", -0.1)), K = kapiKarar(R);
  assert.equal(K.findIndex(r => r.ac != null), 30);                       // 0..19 kapanışı 10..29 → ilk karar 30. gün (ed < d)
  assert.equal(K[30].ac, false); assert.deepEqual(kapiKarar(R.map((r, i) => (i >= 20 ? { ...r, ret: 9 } : r)))[30].ac, false);   // gelecekteki kazanç kararı değiştirmez
  assert.equal(kapiKarar([...R, rec(35, "EW2", 1)]).find(r => r.name === "EW2").ac, null);
});
test("opsiyon kapısı: kalıcı fark geçer, fark yoksa geçmez, az kayıt ölçülemez", () => {
  const rnd = (() => { let s = 5; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(), y = (iyi, kotu) => Array.from({ length: 900 }, (_, i) => { const a = rnd() < 0.5; return rec(i, a ? "EW2" : "ABC", (a ? iyi : kotu) + (rnd() - 0.5)); });
  assert.equal(kapiSinav(y(0.3, -0.3)).karar, "GEÇTİ"); assert.notEqual(kapiSinav(y(0, 0)).karar, "GEÇTİ"); assert.equal(kapiSinav(y(0.3, -0.3).slice(0, 60)).karar, "ÖLÇÜLEMEDİ");
  const T = tablo(y(0.3, -0.3)); assert.equal(T["ABC CALL"].kotu, true); assert.equal(T["EW2 CALL"].kotu, false);
});
test("opsiyon kapısı: fiyat giriş günü ve çıkıştan önceki son kapanıştan, iki yönde maliyet", async () => {
  const s = { sym: "AAA", d: "2025-03-03", ed: "2025-03-12", dir: "C", S: 100, hv: 0.3 }, e = pickExpiry(s.d), o = occ("AAA", e, "C", strikeCands("C", 100, (Date.parse(e) - Date.parse(s.d)) / 365 / 864e5, 0.3, 0.5, 6)[0]);
  const f = await fiyatla(s, async () => ({ [o]: [{ d: "2025-03-03", c: 2 }, { d: "2025-03-11", c: 3 }, { d: "2025-03-13", c: 50 }] }));
  assert.ok(Math.abs(f.ret - (3 * 0.97 / (2 * 1.03) - 1)) < 1e-9); assert.ok(f.ret6 < f.ret); assert.equal(await fiyatla(s, async () => ({})), null);
  const src = readFileSync(new URL("../research/opt-kapi.mjs", import.meta.url), "utf8"); assert.ok(!/saveFiles|TA_FILE/.test(src), "canlı listeye yazmaz");
});
