import test from "node:test";
import assert from "node:assert/strict";
import { unlinkSync } from "node:fs";
import { GHL, ghFail, ghBlocked, blockMs, isLimit } from "../bot/ghlimit.mjs";

const R = (status, h = {}, body = "") => ({ ok: status < 300, status, headers: { get: k => h[k] ?? null }, text: async () => body });
test("GitHub yazma sınırı: 403 teşhisi, geri çekilme süresi, önemsiz yazmalar bekler", async () => {
  try { unlinkSync(GHL.FILE); } catch {}
  const now = 1e12;
  assert.equal(blockMs(R(403, { "retry-after": "120" }), now), 120e3);
  assert.equal(blockMs(R(403, { "x-ratelimit-remaining": "0", "x-ratelimit-reset": String((now + 30 * 60e3) / 1e3) }), now), 30 * 60e3);
  assert.equal(blockMs(R(403), now), GHL.DEF_MS); assert.equal(blockMs(R(403, { "retry-after": "99999" }), now), GHL.MAX_MS);
  assert.ok(isLimit(R(429))); assert.ok(isLimit(R(403), "You have exceeded a secondary rate limit")); assert.ok(!isLimit(R(403), "Resource not accessible by personal access token"));
  const err = console.error; console.error = () => {};
  try {
    assert.equal(await ghFail("x", R(403, {}, "Bad credentials")), false); assert.equal(ghBlocked(), false);   // yetki hatası sınır değil → bekleme yok
    assert.equal(await ghFail("x", R(403, {}, "You have exceeded a secondary rate limit")), true); assert.equal(ghBlocked(), true);
    assert.equal(ghBlocked(Date.now() + GHL.DEF_MS + 1e3), false);
  } finally { console.error = err; try { unlinkSync(GHL.FILE); } catch {} }
});

import { ghCount, ghUsage, ghSoft } from "../bot/ghlimit.mjs";
import { TICK } from "../bot/panel.mjs";
test("yazma bütçesi sayacı: dakika kovaları, 60 dk pencere, %80'de seyrelme, tick 45 sn", () => {
  try { unlinkSync(GHL.CNT); } catch {}
  const t = 1e12;
  for (let i = 0; i < 3; i++) ghCount("PATCH", t); ghCount("GET", t); ghCount("POST", t - 30 * 60e3); ghCount("PATCH", t - 61 * 60e3);
  assert.deepEqual(ghUsage(t), { w: 4, r: 1 });                      // 61 dk önceki sayılmaz
  assert.equal(ghSoft(t), false);
  for (let i = 0; i < GHL.SOFT; i++) ghCount("PATCH", t);
  assert.equal(ghSoft(t), true); assert.equal(ghSoft(t + 61 * 60e3), false);
  assert.equal(TICK.MS, 45e3);
  try { unlinkSync(GHL.CNT); } catch {}
});

import { tgLeft, FAST } from "../bot/fast.mjs";
test("ani hareket Telegram günlük tavanı: bugünkü tg kayıtları sayılır, dün ve gölge sayılmaz", () => {
  const now = Date.parse("2026-12-11T16:00:00Z"), y = now - 864e5;
  const ideas = [...Array(4)].map(() => ({ src: "fast", tg: 1, ts: now - 60e3 })).concat({ src: "fast", tg: 1, ts: y }, { src: "fast", ts: now }, { src: "idx", tg: 1, ts: now });
  assert.equal(FAST.TG_DAY, 5); assert.equal(tgLeft(ideas, now), 1); assert.equal(tgLeft([...ideas, { src: "fast", tg: 1, ts: now }], now), 0); assert.equal(tgLeft(null, now), 5);
});

import { gapShRow, gapShStats, fmtGapSh, GSH } from "../bot/gapsh.mjs";
test("boşluk dolumu gölge kaydı: boşluk/kontrol satırı, ters yön değeri, kapı ≥ 30 gün", () => {
  const day = (d, o, c, v0) => ({ d, pre: [], ses: Array.from({ length: 78 }, (_, i) => ({ open: i ? 100 : o, close: i === 77 ? c : 100, volume: i ? 10 : v0 })) });
  const days = [...Array(6)].map((_, i) => day(`2026-12-0${i + 1}`, 100, 100, 100)).concat(day("2026-12-10", 104, 102, 500));
  days[5].ses[77].close = 100;
  const r = gapShRow(days, "2026-12-10");
  assert.equal(r[0], "2026-12-10"); assert.equal(r[1], 1); assert.ok(Math.abs(r[2] - (-0.02 - 0.001)) < 1e-6);   // +%4 boşluk, 100 → 102 devam etti: dolum (ters) −%2 − maliyet
  assert.equal(gapShRow(days, "2026-12-11"), null);
  const s = gapShStats([["2026-12-10", 1, 0.01], ["2026-12-10", 0, 0]]);
  assert.equal(s.n, 1); assert.equal(s.ok, false); assert.match(fmtGapSh(s), new RegExp(`kanıt birikiyor \\(${GSH.MIN_N}`));
});

import { edgeMap, distAlt } from "../bot/almap.mjs";
import { pairBoot, bhKeys } from "../bot/gate.mjs";
test("Hisse AL kenar haritası + dağıtım varyantları: SPY'a göre grup farkı, BH, yalnız rapor", () => {
  const done = [...Array(60)].map((_, i) => ({ sym: i % 2 ? "A" : "B", d: new Date(Date.parse("2026-01-05") + i * 3 * 864e5).toISOString().slice(0, 10), ret: i % 2 ? 0.05 + (i % 7) * 0.001 : -0.02, spyR: 0.01, conf: 50 + i, up200: i % 2 === 1 }));
  const m = edgeMap(done, s => (s === "A" ? "Tech" : "Energy"), pairBoot, bhKeys), up = m.rows.find(([k]) => k === "rejim: SPY 200G üstü")[1], tech = m.rows.find(([k]) => k === "sektor: Tech")[1];
  assert.equal(m.n, 60); assert.equal(up.n, 30); assert.ok(up.lo > 0 && up.ok); assert.ok(tech.ok);
  assert.ok(m.rows.find(([k]) => k === "rejim: SPY 200G altı")[1].hi < 0); assert.ok(m.rows.find(([k]) => k === "sektor: Energy")[1].bad); assert.equal(tech.pd.length, 3); assert.ok(tech.t3); assert.ok(m.rows[0][1].d >= m.rows.at(-1)[1].d);
  const spy = [...Array(300)].map((_, j) => ({ close: 100 + j * 0.1, ts: Date.parse("2025-03-01") + j * 864e5 }));
  const da = distAlt(done.map(x => ({ ...x, dr: { dist: 7, ftd: false } })), spy, () => 299, () => ({ dist: 7, ftd: false }), x => x);
  assert.deepEqual(da.map(v => v.k), ["6", "6+50G altı", "7", "7+50G altı", "8", "8+50G altı"]);
  assert.equal(da[0].y.n, 60); assert.equal(da[1].y.n, 0); assert.equal(da[4].y.n, 0); assert.equal(da[0].rate, 1);   // yükselen SPY: 50G altı hiç yok
});

import { fhCluster, fhInsiders, insiderFilter } from "../bot/pazar.mjs";
test("Finnhub insider yedeği: ≥ 2 farklı içeriden açık piyasa alımı → toplu alım satırı, anahtar yoksa boş", async () => {
  const t = (name, change, p, code = "P") => ({ name, change, transactionPrice: p, transactionCode: code, filingDate: "2026-12-10", transactionDate: "2026-12-09" });
  const r = fhCluster("ABC", [t("A", 10000, 20), t("B", 5000, 23), t("C", -100, 20, "S")]);
  assert.deepEqual([r.sym, r.n, r.val, r.fd, r.src], ["ABC", 2, 315000, "2026-12-10", "finnhub"]); assert.equal(r.price, 21);
  assert.equal(fhCluster("X", [t("A", 10, 20), t("A", 10, 20)]), null);
  assert.equal(insiderFilter([r], "2026-12-11").length, 1);
  assert.deepEqual(await fhInsiders(["ABC"], "2026-12-11", ""), []);
});

import { chainCovered } from "../bot/ghlimit.mjs";
test("zincir boşluğu ayrımı: çalışmalar boşluğu kapsıyorsa yazılamadı, delik varsa durdu", () => {
  const t0 = Date.parse("2026-12-11T15:30:00Z"), now = Date.parse("2026-12-11T16:16:00Z"), R = (a, b, st = "completed") => ({ run_started_at: new Date(a).toISOString(), updated_at: new Date(b).toISOString(), status: st });
  assert.equal(chainCovered([R(t0 - 3 * 3600e3, t0 + 23 * 60e3), R(t0 + 23 * 60e3, t0 + 29 * 60e3), R(t0 + 29 * 60e3, now, "in_progress")], t0, now), true);
  assert.equal(chainCovered([R(t0 - 3 * 3600e3, t0 + 5 * 60e3), R(now - 2 * 60e3, now, "in_progress")], t0, now), false);
  assert.equal(chainCovered([], t0, now), null);
});

import { buildSnapshot } from "../bot/panel.mjs";
test("panel anlık görüntüsü GitHub bütçesini taşır (health.gh)", () => {
  const s = buildSnapshot({ feed: [], health: { fast: { ts: 1, ok: true }, gh: { w: 12, r: 30, x: 1 } } });
  assert.deepEqual(s.health.gh, { w: 12, r: 30 }); assert.equal(s.health.fast.ok, true);
});
