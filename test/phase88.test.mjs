import { test } from "node:test";
import assert from "node:assert/strict";
import { deflateRawSync } from "node:zlib";
import { unzipFirst, parseFF, ffWin, ols, ffAlpha, fmtFF } from "../bot/ff.mjs";
import { kararRows, fmtKarar, KARAR_FILES } from "../bot/karar.mjs";

const zip = (name, txt) => { const d = deflateRawSync(Buffer.from(txt)), n = Buffer.from(name), L = Buffer.alloc(30), C = Buffer.alloc(46), E = Buffer.alloc(22);
  L.writeUInt32LE(0x04034b50, 0); L.writeUInt16LE(8, 8); L.writeUInt32LE(d.length, 18); L.writeUInt16LE(n.length, 26);
  C.writeUInt32LE(0x02014b50, 0); C.writeUInt16LE(8, 10); C.writeUInt32LE(d.length, 20); C.writeUInt16LE(n.length, 28); C.writeUInt32LE(0, 42);
  const cd = 30 + n.length + d.length; E.writeUInt32LE(0x06054b50, 0); E.writeUInt32LE(cd, 16); return Buffer.concat([L, n, d, C, n, E]); };
test("#88 Fama-French: ZIP aç, ayrıştır (yıllık tabloda dur), pencere bileşik, OLS faktör yüklerini bulur", () => {
  const csv = "açıklama\n\n,Mkt-RF,SMB,HML,RF\n20260102,  1.00,  0.50, -0.20, 0.01\n20260105, -2.00,  0.10,  0.30, 0.01\n\n Annual Factors\n,Mkt-RF\n2026, 99\n";
  const F = parseFF(unzipFirst(zip("f.csv", csv))); assert.equal(F.size, 2); assert.deepEqual(F.get("2026-01-02"), { mkt: 0.01, smb: 0.005, hml: -0.002, rf: 0.0001 });
  assert.equal(unzipFirst(Buffer.from("bozuk")), null);
  const w = ffWin(F, ["2025-12-31", "2026-01-02", "2026-01-05"], 0, 2); assert.ok(Math.abs(w.mkt - (1.01 * 0.98 - 1)) < 1e-12);
  assert.equal(ffWin(F, ["2020-01-01", "2020-01-02"], 0, 1), null);
  let s = 3; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5);
  const X = Array.from({ length: 200 }, () => [r() * 0.1, r() * 0.05]), y = X.map(x => 0.002 + 1.3 * x[0] - 0.4 * x[1] + r() * 0.001), o = ols(y, X);
  assert.ok(Math.abs(o.b[0] - 0.002) < 3e-4 && Math.abs(o.b[1] - 1.3) < 0.01 && Math.abs(o.b[2] + 0.4) < 0.02 && o.r2 > 0.99);
  assert.equal(ols([1, 2], [[1], [2]]), null); assert.equal(ols(Array(20).fill(1), Array(20).fill([1])), null);   // tekil matris → null (çökme yok)
  const ds = [...Array(130).keys()].map(i => new Date(Date.UTC(2020, 0, 1) + i * 864e5).toISOString().slice(0, 10)), FF = new Map(ds.map((d, i) => [d, { mkt: r() * 0.02, smb: r() * 0.01, hml: r() * 0.01, rmw: r() * 0.01, cma: r() * 0.01, mom: r() * 0.01, rf: 0 }]));
  const ser = []; for (let i = 0; i + 5 < 130; i += 5) { const w2 = ffWin(FF, ds, i, i + 5); ser.push({ i0: i, i1: i + 5, r: 0.001 + 1.1 * w2.mkt + 0.6 * w2.mom }); }
  const A = ffAlpha(FF, ds, ser); assert.ok(Math.abs(A.be.mkt - 1.1) < 0.01 && Math.abs(A.be.mom - 0.6) < 0.01 && Math.abs(A.a - 0.001) < 1e-4, JSON.stringify(A));
  assert.match(fmtFF("x", A), /alfa \+%0\.10\/dönem.*momentum 0\.6/); assert.match(fmtFF("x", null), /veri yok/);
});
test("#88 karar panosu: dosya yoksa ⏳, geçen ✅, geçmeyen ⏸; site = Telegram metni", () => {
  const R = kararRows({ abd_kontrat_json: { d: "2026-12-13", use: "ev" }, abd_evx_json: { d: "2026-12-12", pead: { ok: false, why: "dayanak ✗" }, parab: { ok: true, why: "geçti" } }, abd_hold_json: { d: "2026-12-12", use: true, ff: { s: { ta: 1.76 } } } }, { vk: { live: ["hydus"] } });
  const by = Object.fromEntries(R.map(x => [x.lab, x]));
  assert.equal(by["🎯 Kontrat seçimi (EV / IV / hücre)"].s, "✅"); assert.equal(by["📈 PEAD CALL"].s, "⏸"); assert.equal(by["🧨 Parabolik uzama PUT"].s, "✅");
  assert.equal(by["🌡️ VIX ters yapı CALL"].s, "⏳"); assert.match(by["🧭 1–2 ay momentum lideri"].why, /faktör kaynaklı/); assert.match(by["🎓 Eğitim kuralları"].why, /hydus/);
  assert.match(fmtKarar(R), /^🧾 KARAR PANOSU/); assert.equal(fmtKarar([]), null); assert.equal(KARAR_FILES.length, 4);
  assert.ok(R.every(x => !/sat(ış)? (yap|yaz)|opsiyon sat/i.test(x.why)));
});
