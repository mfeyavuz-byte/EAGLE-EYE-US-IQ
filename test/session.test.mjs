import { test } from "node:test";
import assert from "node:assert/strict";
import { sessionOf } from "../data/market.mjs";
import { fmtEod } from "../bot/daily.mjs";

test("23/5 seans modeli: 6 Ara 21:00 ET'den itibaren gece seansı; opsiyon yalnız normal seansta", () => {
  const k = t => sessionOf(new Date(t)).k;
  assert.equal(k("2026-12-03T03:00:00Z"), "kapali");                        // geçişten önce gece işlem yok
  assert.equal(k("2026-12-07T01:00:00Z"), "kapali");                        // Pazar 20:00 ET — henüz açılmadı
  assert.equal(k("2026-12-07T03:00:00Z"), "gece");                          // Pazar 22:00 ET
  assert.equal(k("2026-12-07T12:00:00Z"), "oncesi");                        // Pzt 07:00 ET
  assert.equal(k("2026-12-07T16:00:00Z"), "normal");
  assert.equal(k("2026-12-07T22:00:00Z"), "sonrasi");
  assert.equal(k("2026-12-08T01:30:00Z"), "ara");                           // Pzt 20:30 ET
  assert.equal(k("2026-12-08T03:00:00Z"), "gece");
  assert.equal(k("2026-12-12T03:00:00Z"), "kapali");                        // Cuma 22:00 ET → hafta sonu
  assert.equal(k("2026-12-12T16:00:00Z"), "kapali");                        // Cumartesi
  assert.equal(sessionOf(new Date("2026-12-07T16:00:00Z")).opt, true);
  assert.equal(sessionOf(new Date("2026-12-07T03:00:00Z")).opt, false);
});

test("gün sonu: fikir yoksa da hareketliler varsa gelir; hiçbiri yoksa mesaj yok", () => {
  const mv = { up: [{ sym: "AAA", chg: 0.12 }], dn: [{ sym: "BBB", chg: -0.08 }], vol: [{ sym: "CCC", vp: 3.2 }] };
  const t = fmtEod([], null, 0, mv);
  assert.match(t, /📈 Günün yükselenleri: AAA \+%12\.0/); assert.match(t, /📉 Düşenleri: BBB −%8\.0/); assert.match(t, /🔊 Olağandışı hacim: CCC 3\.2×/);
  assert.equal(fmtEod([], null, 0, {}), null);
});
