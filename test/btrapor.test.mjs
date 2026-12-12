import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { sonucOf, btName, btMerge, btId, fullOf, btrMarket, btSave, BTR } from "../bot/btrapor.mjs";

test("#91 test raporu: önizleme, ad, kimlik, tam metin sınırı açık", () => {
  const out = "log 1\nlog 2\nSONUÇ\n🧪 Tutuş testi\n✅ 6 ay momentum lideri\nSonuç Gist'e yazıldı.";
  assert.equal(sonucOf(out), "🧪 Tutuş testi\n✅ 6 ay momentum lideri\nSonuç Gist'e yazıldı.");
  assert.equal(sonucOf("a\nb"), "a\nb"); assert.match(sonucOf("SONUÇ\n" + "x".repeat(9000)), /önizleme — tam metin için raporu aç/);
  assert.equal(btName("Tutuş testi · commit abc"), "Tutuş testi"); assert.equal(btName(""), "Test");
  // tam metin: kısa rapor aynen (log dahil), uzun rapor açık KESİLDİ notu + run
  assert.deepEqual(fullOf(out + "\n\n"), { txt: out, len: out.length, cut: false });
  const big = fullOf("y".repeat(BTR.FULL + 10), "77"); assert.equal(big.cut, true); assert.equal(big.len, BTR.FULL + 10);
  assert.match(big.txt, new RegExp(`⚠ KESİLDİ: ilk ${BTR.FULL} / ${BTR.FULL + 10} karakter.*run 77`));
  const t = new Date("2026-12-13T10:20:30Z"); assert.match(btId(t, "123", "A"), /^20261213102030-123-[0-9a-z]+$/);
  assert.notEqual(btId(t, "123", "A"), btId(t, "123", "B"));   // aynı run'da birden çok rapor ayrı dosya
});
test("#91 geçmiş korunur: aynı test yeniden koşunca önceki silinmez · MAX'tan taşan drop", () => {
  let L = btMerge(null, { id: "1", name: "A" }).list; L = btMerge(L, { id: "2", name: "B" }).list; L = btMerge(L, { id: "3", name: "A" }).list;
  assert.deepEqual(L.map(r => r.id), ["3", "2", "1"]);
  let drop = []; for (let i = 0; i < BTR.MAX + 5; i++) { const m = btMerge(L, { id: "x" + i, name: "T", f: `btr_x${i}.json` }); L = m.list; drop = drop.concat(m.drop); }
  assert.equal(L.length, BTR.MAX); assert.equal(drop.length, 8); assert.deepEqual(drop.slice(0, 3).map(r => r.id), ["1", "2", "3"]);
});
test("#91 market.btr: indeks alanları (tam metin yok) · eski v1 metni önizleme", () => {
  const m = btrMarket([{ id: "9", name: "A", d: "2026-12-13", sha: "abc1234", run: "5", wf: "W", len: 99, cut: false, pre: "p", f: "btr_9.json" }, { name: "Eski", d: "2026-12-12", txt: "v1" }, null]);
  assert.deepEqual(m[0], { id: "9", name: "A", d: "2026-12-13", sha: "abc1234", run: "5", wf: "W", len: 99, cut: false, f: "btr_9.json", pre: "p" });
  assert.equal(m[1].pre, "v1"); assert.equal(m[1].f, null); assert.equal(m.length, 2); assert.ok(!("txt" in m[0]));
});
test("#91 yazılamazsa ok:false + neden (sessiz başarı yok)", async () => {
  const r = await btSave("X", "", new Date(), {}); assert.equal(r.ok, false); assert.match(r.why, /boş/);
  if (!process.env.GIST_ID) { const r2 = await btSave("X", "metin", new Date(), {}); assert.equal(r2.ok, false); assert.match(r2.why, /ayarlı değil/); }
  const sr = readFileSync("options/send-report.mjs", "utf8"); assert.match(sr, /process\.exit\(1\)/); assert.match(sr, /::error::/);
  assert.match(readFileSync("research/rebound.mjs", "utf8"), /btSave\("Dönüş testi"[^\n]*exitCode = 1/);
});
test("#91 iş akışları: rapor adımı Telegram'sız, iki gist'li, hata bastırmaz · hata alarmı kalır", () => {
  assert.doesNotMatch(readFileSync("options/send-report.mjs", "utf8"), /sendTG/);
  assert.doesNotMatch(readFileSync("research/rebound.mjs", "utf8"), /sendTG/);
  let n = 0;
  for (const f of readdirSync(".github/workflows")) {
    const steps = readFileSync(`.github/workflows/${f}`, "utf8").split(/\n(?=      - )/);
    for (const s of steps.filter(x => /send-report|rebound\.mjs/.test(x))) { n++;
      assert.doesNotMatch(s, /TG_TOKEN|TG_CHAT/, f); assert.match(s, /\bGIST_ID: \$\{\{ secrets\.GIST_ID/, f); assert.match(s, /PANEL_GIST_ID: \$\{\{ vars\.PANEL_GIST_ID/, f);
      assert.doesNotMatch(s, /send-report\.mjs [\w.]+ \|\| true/, f); }
  }
  assert.ok(n >= 20, "rapor adımı sayısı " + n);
  const ta = readFileSync(".github/workflows/ta-research.yml", "utf8"); assert.match(ta, /exit \$rc/);
});
test("#91 site: market.btr indeksini çizer, tam metni site gist'inden açınca indirir", () => {
  const site = readFileSync("panel/index.html", "utf8"), run = readFileSync("bot/run.mjs", "utf8");
  assert.ok(site.includes("btrHtml(MK.btr)") && site.includes("🧪 Test raporları") && site.includes("/raw/${d.dataset.f}") && site.includes("commit ${r.sha}"));
  assert.ok(run.includes("writeMarket({ btr: btrMarket(f[BTR.FILE]?.list) })"));
  assert.match(readFileSync("bot/panel.mjs", "utf8"), /export async function dropPanel/);
});
