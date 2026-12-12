import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { sonucOf, btName, btMerge, BTR } from "../bot/btrapor.mjs";

test("#91 test raporu: SONUÇ bölümü, ad, aynı test yerine geçer, sınır", () => {
  const out = "log 1\nlog 2\nSONUÇ\n🧪 Tutuş testi\n✅ 6 ay momentum lideri\nSonuç Gist'e yazıldı.";
  assert.equal(sonucOf(out), "🧪 Tutuş testi\n✅ 6 ay momentum lideri\nSonuç Gist'e yazıldı.");
  assert.match(sonucOf("SONUÇ\n🧱 Kırılım (2015+)\nx"), /^🧱 Kırılım/);
  assert.equal(sonucOf("a\nb"), "a\nb"); assert.ok(sonucOf("SONUÇ\n" + "x".repeat(9000)).length <= BTR.CH + 2);
  assert.equal(btName("Tutuş testi · commit abc"), "Tutuş testi"); assert.equal(btName(""), "Test");
  let L = btMerge(null, { name: "A", d: "1" }); L = btMerge(L, { name: "B", d: "1" }); L = btMerge(L, { name: "A", d: "2" });
  assert.deepEqual(L.map(r => r.name + r.d), ["A2", "B1"]);
  for (let i = 0; i < 50; i++) L = btMerge(L, { name: "T" + i }); assert.equal(L.length, BTR.MAX);
});
test("#91 araştırma sonuçları Telegram'a gitmez: rapor adımları gist'e yazar, hata alarmı kalır", () => {
  assert.doesNotMatch(readFileSync("options/send-report.mjs", "utf8"), /sendTG/);
  assert.doesNotMatch(readFileSync("research/rebound.mjs", "utf8"), /sendTG/);
  for (const f of readdirSync(".github/workflows")) {
    const steps = readFileSync(`.github/workflows/${f}`, "utf8").split(/\n(?=      - )/);
    for (const s of steps.filter(x => /send-report|rebound\.mjs/.test(x))) { assert.doesNotMatch(s, /TG_TOKEN|TG_CHAT/, f); assert.match(s, /GIST_ID/, f); }
  }
  const site = readFileSync("panel/index.html", "utf8"); assert.ok(site.includes("btrHtml(MK.btr)") && readFileSync("bot/run.mjs", "utf8").includes("writeMarket({ btr:") && site.includes("🧪 Test raporları"));
});
