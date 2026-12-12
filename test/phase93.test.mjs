import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ONAYLI, OLAY_RULES, autoOk, ruleCmd, RULE_LBL } from "../bot/kural.mjs";
import { VK_AUTO } from "../bot/video.mjs";
import { vixGate } from "../bot/run.mjs";
import { FAST_TAIL } from "../bot/fast.mjs";
import { insPageOk } from "../bot/pazar.mjs";

test("#93 onaylı liste SABİT: yeni aile ancak kullanıcı kararıyla (bu test değişmeli)", () => {
  assert.deepEqual(Object.keys(ONAYLI).sort(), [...VK_AUTO, "evpead", "evparab", "evnfail", "vixher", "vixbitti", "vixkisa", "sektor", "tutus", "kontratev", "sahte"].sort());
  assert.deepEqual([...VK_AUTO].sort(), ["cotkisa", "cotuzun", "hmmayi", "hmmboga", "hmmyatay", "hydus", "hyw", "hyyuk", "lodx", "veri"]);
  for (const k of Object.keys(OLAY_RULES)) assert.ok(RULE_LBL[k] && ONAYLI[k], k);
});
test("#93 autoOk: onaylı ✓ · /kural kapat düşürür · listede olmayan yeni tür ONAY BEKLER · /kural ac açar", () => {
  assert.equal(autoOk({}, "evpead"), true); assert.equal(autoOk({ ruleOff: ["evpead"] }, "evpead"), false);
  assert.equal(autoOk({}, "evyeni"), false); assert.equal(autoOk({ ruleOn: ["evyeni"] }, "evyeni"), true);
  assert.equal(autoOk({ ruleOn: ["evyeni"], ruleOff: ["evyeni"] }, "evyeni"), false);
});
test("#93 VIX kapısı: kapatılan aile bayrağı düşer, onaysız kısa vade devreye girmez", () => {
  const r = { ok: true, okB: true, v: 1, opt: { "kısa": { ok: true }, taban: { y: 1 } } };
  assert.equal(vixGate(r, {}).ok, true); assert.equal(vixGate(r, {}).opt["kısa"], null);
  const off = vixGate(r, { ruleOff: ["vixher"] }); assert.equal(off.ok, false); assert.equal(off.opt["kısa"], null); assert.equal(off.okB, true);
  const h = { ok: false, v: 1, opt: { "kısa": { ok: true } } }; const K = [{ d: "a", ok: true }]; assert.ok(vixGate(h, { vixK: K }).opt["kısa"]); assert.equal(vixGate(h, { vixK: K, ruleOff: ["vixkisa"] }).opt["kısa"], null);
  assert.equal(vixGate(null, {}), null);
});
test("#93 canlı yollar onay kapısından geçer (evx · sektör · tutuş · kontrat · VIX)", () => {
  const s = readFileSync("bot/run.mjs", "utf8");
  for (const k of ['evxOk(res, k) && autoOk(st, "ev" + k)', '!autoOk(st, "sektor")', '!autoOk(st, "tutus")', 'autoOk(st, "kontratev")', "res = vixGate("]) assert.ok(s.includes(k), k);
  assert.match(ruleCmd({ ruleOff: ["sektor"] }, "", {}).msg, /⛔ sektor/); assert.match(ruleCmd({}, "evpead kapat", {}).msg, /kapatıldı/);
});
test("#93 hacimli ani hareket: kuyruk uyarısı mesajda (site aynı metni gösterir)", () => {
  assert.match(FAST_TAIL, /⚠ düşük isabet \/ kuyruk stratejisi/); assert.ok(readFileSync("bot/fast.mjs", "utf8").includes("+ FAST_TAIL}"));
});
test("#93 openinsider: tablo var = gerçek boş gün · hata sayfası (HTTP 200) yeniden denenir", () => {
  assert.equal(insPageOk('<table class="tinytable"><tr></tr></table>'), true);
  assert.equal(insPageOk("<html>Unable to select tables</html>"), false); assert.equal(insPageOk(""), false);
  assert.equal(insPageOk('<table class="tinytable"></table> Unable to select'), false);
});
