// 🛡 KANITA DAYALI AI KORUMASI (#96) — ağsız: Anthropic istemcisi taklit edilir, HİÇBİR istek dışarı gitmez. Çalıştır: node --test test/ai-koruma.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { paketKur, ciktiDogrula, koru, temiz, GUVENLI, CANLI_YAS_DK } from "../bot/ai-koruma.mjs";

const SIMDI = Date.parse("2026-12-14T16:00:00Z"), TZ = "America/New_York", MAX = CANLI_YAS_DK * 60e3;   // 11:00 NY
const o = (id, sembol, alan, deger, birim = "", x = {}) => ({ id, sembol, piyasa: "ABD", alan, deger, birim, kaynak: "spot/scan", ts: SIMDI - 5 * 60e3, guncel: SIMDI - 5 * 60e3, ...x });
const OGE = [o("nvda.sinyal", "NVDA", "sinyal", "AL"), o("nvda.fiyat", "NVDA", "fiyat", 182.4, " $"), o("nvda.rsi14", "NVDA", "rsi14", 61),
  o("nvda.momentum_12ay", "NVDA", "momentum_12ay", 48, "%"), o("nvda.sektor", "NVDA", "sektor", "Technology")];
const kur = (L = OGE, x = {}) => paketKur(L, { simdi: SIMDI, maxYasMs: MAX, piyasa: "ABD", ...x });
const J = (...c) => JSON.stringify({ iddialar: c.map(([metin, ...kanit]) => ({ metin, kanit })) });
const dg = ham => ciktiDogrula(ham, kur().paket, { tz: TZ });

test("geçerli kanıt → kabul ($ fiyat, yüzde, ondalık virgül, saat NY)", () => {
  assert.equal(kur().ok, true);
  const v = dg(J(["NVDA motorda AL; fiyat $182,4, RSI 61.", "nvda.sinyal", "nvda.fiyat", "nvda.rsi14"], ["12 ay momentum %48 (10:55 verisi).", "nvda.momentum_12ay"], ["Sektör Technology.", "nvda.sektor"]));
  assert.equal(v.ok, true, JSON.stringify(v.hatalar));
});

test("eksik, bayat, çelişkili veri ve tanımsız yaş kuralı → paket düşer", () => {
  assert.match(kur([o("a", "NVDA", "fiyat", undefined)]).hatalar.join(), /değer eksik/);
  assert.match(kur([o("a", "NVDA", "fiyat", 1, " $", { ts: undefined, guncel: undefined })]).hatalar.join(), /zaman damgası yok/);
  assert.match(kur([o("a", "NVDA", "fiyat", 1, " $", { ts: SIMDI - 31 * 60e3, guncel: SIMDI - 31 * 60e3 })]).hatalar.join(), /bayat: a 31 dk/);
  assert.match(kur(OGE, { bayat: "canlı fiyatlar bayat (medyan 41 dk)" }).hatalar.join(), /veri bayat/);
  assert.match(kur(OGE, { maxYasMs: null }).hatalar.join(), /yaşı sınırı tanımlı değil/);
  assert.match(kur([o("a", "NVDA", "fiyat", 182.4), o("b", "NVDA", "fiyat", 180)]).hatalar.join(), /çelişkili veri: NVDA\|fiyat/);
  assert.match(kur([o("a", "NVDA", "fiyat", 1, " $", { kaynak: "" })]).hatalar.join(), /kaynak belirsiz/);
});

test("desteksiz iddia, yanlış sayı/sembol/sinyal, öneri dili → red", () => {
  assert.match(dg(J(["NVDA güçlü."])).hatalar.join(), /kanıt kimliği yok/);
  assert.match(dg(J(["Kazanç beklentisi yüksek.", "nvda.eps"])).hatalar.join(), /pakette olmayan kanıt/);
  assert.match(dg(J(["Fiyat $185.", "nvda.fiyat"])).hatalar.join(), /sayı kanıtla eşleşmiyor \(185\)/);
  assert.match(dg(J(["RSI 70.", "nvda.rsi14"])).hatalar.join(), /sayı kanıtla eşleşmiyor \(70\)/);
  assert.match(dg(J(["AMD de benzer.", "nvda.sinyal"])).hatalar.join(), /kanıtsız sembol\/terim AMD/);
  assert.match(dg(J(["NVDA motorda SAT.", "nvda.sinyal"])).hatalar.join(), /"SAT" alıntılanan sinyal/);
  assert.equal(dg(J(["Kesinlikle yükselir.", "nvda.sinyal"])).ok, false);
  assert.equal(dg(J(["Buy the dip.", "nvda.sinyal"])).ok, false);
});

test("model / biçim hatası → red; günlükte teknik neden, anahtar sızmaz", () => {
  for (const ham of [null, "NVDA: güçlü", "{", JSON.stringify({ yorum: "x" }), JSON.stringify({ iddialar: [{ metin: "x", kanit: "nvda.sinyal" }] })]) assert.equal(dg(ham).ok, false, String(ham));
  const log = [], e = console.error; console.error = (...a) => log.push(a.join(" "));
  try { assert.equal(koru("t", "{", kur()).ok, false); } finally { console.error = e; }
  assert.match(log[0], /^\[ai-koruma\] t: çıktı JSON değil/);
  assert.equal(temiz("sk-ant-api03-abc hata"), "*** hata");
  assert.match(GUVENLI, /Veri doğrulanamadı/);
});

test("aiComments uçtan uca: geçerli → yorum; bayat/eksik veri → AI'a hiç sorulmaz; doğrulanmayan çıktı → boş + neden", async () => {
  const ai = await import("../bot/ai.mjs"), saved = process.env.ANTHROPIC_API_KEY; process.env.ANTHROPIC_API_KEY = "test";
  let n = 0, cevap = "";
  ai._setClient({ beta: { messages: { create: async () => { n++; return { stop_reason: "end_turn", content: [{ type: "text", text: cevap }] }; } } } });
  const now = Date.now(), X = { sym: "NVDA", signal: "AL", price: 182.4, rsi14: 61, stop: null }, V = x => ({ ts: { NVDA: now - 60e3 }, maxYasMs: MAX, bayat: null, ...x });
  try {
    cevap = J(["NVDA motorda AL, RSI 61.", "nvda.sinyal", "nvda.rsi14"]);
    assert.deepEqual(await ai.aiComments([X], V()), { NVDA: "NVDA motorda AL, RSI 61." }); assert.equal(n, 1);
    for (const [v, re] of [[V({ bayat: "SPY canlı fiyatı 9 dk bayat" }), /veri bayat/], [V({ maxYasMs: null }), /tanımlı değil/], [V({ ts: { NVDA: now - 40 * 60e3 } }), /bayat: nvda/], [V({ ts: {} }), /zaman damgası yok/]]) {
      n = 0; assert.deepEqual(await ai.aiComments([X], v), {}); assert.equal(n, 0, "AI'a sorulmamalı"); assert.match(ai.aiState.lastErr, re);
    }
    n = 0; assert.deepEqual(await ai.aiComments([{ sym: "NVDA", signal: "AL" }], V()), {}); assert.equal(n, 0); assert.match(ai.aiState.lastErr, /değer eksik\/bozuk: nvda\.fiyat/);
    cevap = J(["NVDA fiyatı $190.", "nvda.fiyat"]); n = 0;
    assert.deepEqual(await ai.aiComments([X], V()), {}); assert.equal(n, 1, "tekrar sorulmaz"); assert.match(ai.aiState.lastErr, /sayı kanıtla eşleşmiyor/);
    cevap = J(["İkisi de AL.", "nvda.sinyal", "amd.sinyal"]);
    assert.deepEqual(await ai.aiComments([X, { sym: "AMD", signal: "AL", price: 120 }], { ...V(), ts: { NVDA: now - 60e3, AMD: now - 60e3 } }), {});
    assert.match(ai.aiState.lastErr, /birden çok hisseye/);
  } finally { ai._setClient(null); if (saved == null) delete process.env.ANTHROPIC_API_KEY; else process.env.ANTHROPIC_API_KEY = saved; }
});
