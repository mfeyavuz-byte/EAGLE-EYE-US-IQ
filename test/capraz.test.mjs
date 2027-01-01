import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadEst, saveEst, paperState } from "../bot/paper.mjs";
import { eslestir, islemKanit, islemMetni, islemOzet } from "../bot/eslesme.mjs";
import { huniOzet, huniMetni, girisAni } from "../bot/olcum-huni.mjs";
import { maxYasKurali, CANLI_YAS_DK } from "../bot/ai-koruma.mjs";
import { sellLimitOf } from "../bot/optpaper.mjs";
import { kararOzet } from "../bot/karartakvim.mjs";
import { analyze, dailyCache } from "../spot/scan.mjs";

test("analyze pre-sliced daily ile canlı dailyCache'i ezmez (stopk bug koruması)", async () => {
  const full = Array.from({ length: 80 }, (_, i) => ({ ts: Date.UTC(2026, 8, 1 + i), open: 100 + i * 0.2, high: 102 + i * 0.2, low: 99 + i * 0.2, close: 101 + i * 0.2, volume: 1e6 }));
  dailyCache.set("TESTSYM", full);
  await analyze("TESTSYM", { daily: full.slice(0, 65) });
  assert.equal(dailyCache.get("TESTSYM").length, 80);
  dailyCache.delete("TESTSYM");
});

test("sellLimitOf ve kararOzet", () => {
  assert.equal(sellLimitOf(1.0, 1.2), 1.05);
  assert.equal(sellLimitOf(0.5, 0.5), 0.5);
  assert.equal(sellLimitOf(0, 1), null);
  assert.match(kararOzet({ optKarne: [], esli: { n: 25, avg: -0.03, avgG: 0.01, t: -2.5 } }), /KARAR TAKVİMİ/);
});

test("eslesme: değişen işlem 0 ise geçersiz, fark varsa p/dönem döner", () => {
  const b = islemOzet([{ sym: "AAPL", open: "2026-01-02", close: "2026-01-10", pnl: 100, notional: 1000 }]);
  const same = eslestir(b, b);
  assert.equal(same.gecersiz, true);
  assert.match(islemMetni(same), /GEÇERSİZ/);
  const a = islemOzet([{ sym: "AAPL", open: "2026-01-02", close: "2026-01-10", pnl: 150, notional: 1000 }]);
  const diff = eslestir(b, a);
  assert.equal(diff.gecersiz, false);
  assert.equal(diff.farkli, 1);
  assert.equal(diff.top, 50);
  assert.equal(islemKanit(diff), false); // < 20 işlem
});

test("olcum-huni: filtre eleme oranı ve giriş anı farkı", () => {
  const H = huniOzet([{ ad: "Ham", n: 100 }, { ad: "Trend", n: 40 }, { ad: "RR", n: 10 }]);
  assert.equal(H[1].elenen, 60);
  assert.equal(H[1].pay, 60);
  assert.equal(H[2].pay, 75);
  assert.match(huniMetni(H), /Trend 40 \(−%60\)/);
  const G = girisAni([0.02, 0.04, 0.01], [0.01, 0.02, 0.00]);
  assert.equal(G.n, 3);
  assert.ok(G.ort < 0);
});

test("paper est RUNNER_TEMP paylaşımı", () => {
  const d = mkdtempSync(join(tmpdir(), "est-"));
  const old = process.env.RUNNER_TEMP;
  try {
    process.env.RUNNER_TEMP = d;
    saveEst("ord-1", 1234);
    delete paperState.est["ord-1"];
    assert.equal(loadEst()["ord-1"], 1234);
  } finally {
    delete paperState.est["ord-1"];
    if (old == null) delete process.env.RUNNER_TEMP; else process.env.RUNNER_TEMP = old;
    rmSync(d, { recursive: true, force: true });
  }
});

test("ai-koruma maxYasKurali seans içi/dışı", () => {
  assert.equal(maxYasKurali({ seansAcik: true }), CANLI_YAS_DK * 60e3);
  assert.equal(maxYasKurali({ seansAcik: false }), null);
  const now = Date.parse("2026-12-20T12:00:00Z"), close = Date.parse("2026-12-18T21:00:00Z");
  assert.ok(maxYasKurali({ seansAcik: false, simdi: now, sonKapanisMs: close }) > now - close);
});

test("ai tazelik kuralı bağlı: seans dışında son kapanış fiyatı geçer, eskisi bayat", async () => {
  const { sonKapanis } = await import("../data/market.mjs"), { readFileSync } = await import("node:fs"), { paketKur } = await import("../bot/ai-koruma.mjs");
  const cum = Date.parse("2026-12-18T21:00:00Z");
  for (const z of ["2026-12-20T12:00:00Z", "2026-12-19T03:00:00Z", "2026-12-21T13:00:00Z"]) assert.equal(sonKapanis(Date.parse(z)), cum, z);
  assert.equal(sonKapanis(Date.parse("2026-12-21T21:30:00Z")), Date.parse("2026-12-21T21:00:00Z"));
  const simdi = Date.parse("2026-12-20T12:00:00Z"), y = maxYasKurali({ simdi, sonKapanisMs: sonKapanis(simdi) });
  assert.ok(simdi - (cum - 60e3) <= y && simdi - (cum - 3600e3) > y);
  assert.ok(paketKur([], { simdi, maxYasMs: y }) && !JSON.stringify(paketKur([], { simdi, maxYasMs: y })).includes("veri yaşı sınırı tanımlı değil"));
  assert.match(readFileSync(new URL("../bot/run.mjs", import.meta.url), "utf8"), /maxYasMs: maxYasKurali\(/);
});
