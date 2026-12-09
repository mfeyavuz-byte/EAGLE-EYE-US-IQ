import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { tgRoute, setTgSade, TG_KEEP } from "../bot/telegram.mjs";
import { PREF_KEYS, applyPrefCmd } from "../bot/prefs.mjs";
const rd = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("📵 telegram sade: yalnız çıkış/stop, ani, sabah, onay, komut cevabı Telegram'a; gerisi yalnız app · ayarla eski düzen", () => {
  setTgSade(null);                                                                     // varsayılan: sade
  for (const c of ["cikis", "ouyari", "sabah"]) assert.equal(tgRoute(c), true, c);
  for (const c of ["fikir", "emtia", "karne", "plan", "saatlik", "gunsonu", "tutus", "donus", "hisse", "opsiyon", "premarket", "duyuru", "kural"]) assert.equal(tgRoute(c), false, c);
  assert.equal(tgRoute(null), true); assert.equal(tgRoute("fikir", true), true);        // komut cevabı / arıza · istisna (ani, onay, duyuru)
  const { p } = applyPrefCmd(null, ["tgsade", "kapat"]); setTgSade(p); assert.equal(tgRoute("fikir"), true); assert.equal(tgRoute("karne"), true);
  setTgSade({ on: { tgsade: true } }); assert.equal(tgRoute("fikir"), false); assert.ok(PREF_KEYS.tgsade);
  assert.deepEqual([...TG_KEEP].sort(), ["cikis", "ouyari", "sabah"]);
  const fast = rd("bot/fast.mjs"), port = rd("bot/portfolio.mjs"), run = rd("bot/run.mjs"), tg = rd("bot/telegram.mjs");
  assert.match(fast, /sendTG\(text, \{ panel: "fikir", keep: true \}\)\) \{   \/\/ ⚡ ani/);                                      // ani hareket
  assert.match(port, /fmtRuleLive\(k, s\), \{ panel: "kural", keep: true, buttons/);                                       // onay
  assert.ok(run.includes('{ panel: "duyuru", keep: true }') && (run.match(/setTgSade\(st\.prefs\)/g) || []).length === 2 && rd("bot/idx15.mjs").includes("setTgSade(prefs)") && fast.includes("setTgSade(prefs)"));
  assert.match(tg, /if \(app\) \{ panelRecord\(panel, text\); await pushPhone\(panel, text\); await pushFav\(panel, text\); return true; \}/);   // app'e aynen
  assert.match(JSON.parse(rd("requests/duyuru.json")).text, /\/ayarlar tgsade/);
});

test("📏 grafik ölçüm: eskiden yeniye % · süre · tüm grafikler tek çizici · fare 2 tık / iki parmak", () => {
  const html = rd("panel/index.html");
  const chMeas = eval(html.match(/const chMeas = (\(p, i, j\) => \{[\s\S]*?\}; \});/)[1]), spanTxt = eval(html.match(/const spanTxt = (\(ms, intra\) => \([\s\S]*?" gün"\));/)[1]);
  const p = [{ t: 0, c: 100 }, { t: 864e5, c: 110 }, { t: 5 * 864e5, c: 88 }];
  assert.deepEqual(chMeas(p, 0, 1), { i: 0, j: 1, a: 100, b: 110, ch: 0.10000000000000009, ms: 864e5 });
  assert.deepEqual(chMeas(p, 2, 1), chMeas(p, 1, 2)); assert.equal(+chMeas(p, 2, 1).ch.toFixed(2), -0.2);   // ikinci nokta solda olsa da eskiden yeniye
  assert.equal(spanTxt(5 * 864e5, false), "5 gün"); assert.equal(spanTxt(35 * 60e3, true), "35 dk"); assert.equal(spanTxt(150 * 60e3, true), "2.5 sa");
  assert.equal((html.match(/<svg class="chart"/g) || []).length, 1);                    // tüm grafikler drawChart'tan → ölçüm her yerde
  assert.ok(html.includes('if (e.pointerType === "mouse") { const i = ix(e.clientX); if (mA == null || mFix) { mOff(); mA = i; at(e); } else { mFix = true; meas(mA, i); } return; }'));
  assert.ok(html.includes("ptr.set(e.pointerId, e.clientX); if (ptr.size === 1) { mOff(); at(e); } else two();"));
  assert.match(html, /\.chart \{[^}]*touch-action: pan-y/);                             // tek parmakla sayfa kaydırma, tarayıcı yakınlaştırması yok
});
