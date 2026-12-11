import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { favLine } from "../bot/morning.mjs";

const H = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8");
test("açılış öncesi hareketliler: seans dışı en çok yükselen/düşen, Tara sıralaması, tema değişimi", () => {
  const src = H.slice(H.indexOf("function extMovers"), H.indexOf("function extPaint"));
  const extMovers = new Function("extOf", "isIdx", "XMOV", src + "; return extMovers;")((E, s) => E.s[s], r => r.sec === "Endeks", { N: 2, MIN_P: 5 });
  const E = { s: { A: { p: 10, c: 0.05 }, B: { p: 10, c: 0.02 }, C: { p: 3, c: 0.3 }, D: { p: 20, c: -0.04 }, E: { p: 20, c: -0.01 }, SPY: { p: 600, c: 0.5 } } };
  const m = extMovers(E, ["A", "B", "C", "D", "E"].map(s => ({ s })).concat({ s: "SPY", sec: "Endeks" }));
  assert.deepEqual(m.up.map(x => x.sym), ["A", "B"]);          // $5 altı (C) ve endeks (SPY) yok
  assert.deepEqual(m.dn.map(x => x.sym), ["D", "E"]);
  assert.match(H, /<div id="pmMov"><\/div>/); assert.match(H, /<option value="pre">Seans dışı %<\/option>/); assert.match(H, /class="thx sub" data-etf=/);
  assert.match(H, /dseg\("mkt", parts\); extPaint\(\);/);
});
test("sabah özeti ⭐ listende satırı: en büyük mutlak değişim önce, veri yoksa yok", () => {
  const pq = { NVDA: { price: 101, prev: 100 }, TSLA: { price: 95, prev: 100 }, X: { price: 0, prev: 1 } };
  assert.equal(favLine(pq, ["NVDA", "TSLA", "X"]), "⭐ Listende: TSLA 95.00 (−%5.0) · NVDA 101.00 (+%1.0)");
  assert.equal(favLine(pq, ["X"]), null); assert.equal(favLine({}, []), null);
});
