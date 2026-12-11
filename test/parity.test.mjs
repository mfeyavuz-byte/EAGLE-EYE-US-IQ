import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

// EŞİTLİK: bot Telegram'a { panel: "tür" } ile ne gönderiyorsa sitede de görünmeli (etiket + gösterildiği yer)
test("site/Telegram eşitliği: her mesaj türünün sitede etiketi ve yeri var", () => {
  const dir = new URL("../bot/", import.meta.url), bot = readdirSync(dir).filter(f => f.endsWith(".mjs")).map(f => readFileSync(new URL(f, dir), "utf8")).join("\n");
  const tags = [...new Set([...bot.matchAll(/panel: "([a-z0-9]+)"/g)].map(m => m[1]))];
  const html = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8");
  const lab = html.slice(html.indexOf("const LAB = {"), html.indexOf("};", html.indexOf("const LAB = {")));
  const shown = new Set([...html.matchAll(/block\((?:feed|last\?\.feed \|\| \[\]), "([a-z0-9]+)"/g)].map(m => m[1]));
  for (const t of ["fikir", "cikis", "karne"]) if (html.includes(`x.cat === "${t}"`)) shown.add(t);           // Opsiyon/Backtest listeleri
  const live = html.match(/const LIVE = \{([^}]+)\}/)?.[1] || "";                                      // canlı kartta gösterilenler
  for (const m of live.matchAll(/(\w+): "(\w+)"/g)) if (html.includes(m[2])) shown.add(m[1]);
  assert.ok(tags.length >= 25, "tür sayısı: " + tags.length);
  for (const t of tags) {
    assert.ok(new RegExp(`\\b${t}:`).test(lab), `sitede etiket yok: ${t}`);
    assert.ok(shown.has(t), `sitede gösterilmiyor: ${t}`);
  }
  // telefona giden türler bildirim kutusunda da
  const push = bot.match(/PUSH_CATS = new Set\(\[([^\]]+)\]\)/)[1], nc = html.match(/const NCATS = new Set\(\[([^\]]+)\]\)/)[1];
  assert.deepEqual([...nc.matchAll(/"(\w+)"/g)].map(m => m[1]).filter(x => x !== "izle").sort(), [...push.matchAll(/"(\w+)"/g)].map(m => m[1]).sort());
  assert.ok(/"izle"/.test(nc) && /tag: "izle"/.test(bot), "⭐ izleme bildirimi kutuda saklanmalı");
});

test("site dakikada bir (tick tazeyken 15 sn tick + panel damgayla), bot panel 3 dk + tick 30 sn; ara yüklemeler API sınırına takılmaz", () => {
  const html = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8"), pm = readFileSync(new URL("../bot/panel.mjs", import.meta.url), "utf8");
  assert.match(html, /const REFRESH = 60e3/); assert.match(pm, /PUB_MS: 180e3/); assert.match(html, /tick\.json\?t=/);
  assert.match(html, /\$\{RAW\}\/panel\.json\?t=/); assert.match(html, /\$\{RAW\}\/histref\.json/); assert.match(html, /window\.PANEL_OWNER/);
  assert.match(readFileSync(new URL("../.github/workflows/panel.yml", import.meta.url), "utf8"), /window\.PANEL_OWNER/);
});

test("eşlenik: bugünkü kurallar Telegram ↔ site ↔ motor aynı anlam ve aynı hesapla", async () => {
  const html = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8");
  const { bhKeys, GATE } = await import("../bot/gate.mjs");
  const src = html.match(/const bhK = (sp => \{[\s\S]*?return new Set\(a\.slice\(0, k\)\.map\(\(\[q\]\) => q\)\); \});/)?.[1];
  assert.ok(src, "site bhK bulunamadı"); const bhK = eval(src);
  assert.equal(GATE.FDR, 0.1); assert.match(src, /\* 0\.1 \+ 1e-12/);                                   // site q = bot q
  for (let r = 1; r < 60; r++) { const ps = Array.from({ length: 3 + (r % 15) }, (_, i) => [`k${i}`, ((r * 7919 + i * 104729) % 1000) / 1000 * (i % 3 ? 1 : 0.05)]);
    assert.deepEqual([...bhK(Object.fromEntries(ps.map(([k, p]) => [k, { p }])))].sort(), [...bhKeys(ps)].sort(), `BH ikizi farklı (r=${r})`); }
  const V = readFileSync(new URL("../bot/video.mjs", import.meta.url), "utf8"), O = readFileSync(new URL("../bot/optpaper.mjs", import.meta.url), "utf8");
  for (const t of ["eşik üstü (ℹ ölçümde kenar yok — karara girmez)", "Kararlılık: kanıt art arda iki ölçümde aynı yönde değil (aynı geçmiş veri — bağımsız kanıt değil", "beklenenin tersi"])
    { assert.ok(V.includes(t), `Telegram metni yok: ${t}`); assert.ok(html.includes(t), `site metni yok: ${t}`); }
  for (const t of ["🎯 Limit giriş:", "dolmadı (kovalanmadı)", "dolum limitin"]) { assert.ok(O.includes(t), t); assert.ok(html.includes(t), t); }
  assert.ok(html.includes("çoklu deneme düzeltmesi (Benjamini-Hochberg, yanlış keşif ≤ %10)") && readFileSync(new URL("../bot/gate.mjs", import.meta.url), "utf8").includes("çoklu deneme düzeltmesi (Benjamini-Hochberg, yanlış keşif ≤ %${GATE.FDR * 100})"));
  const { pTxt } = await import("../bot/gate.mjs");                                                         // p biçimi: < 0.01 → 3 hane, değilse 2 (site aynı ifade)
  assert.equal(pTxt({ p: 0.0025 }, true), " · p 0.003 ✓"); assert.equal(pTxt({ p: 0.25 }, false), " · p 0.25");
  assert.ok(html.includes("v.p < 0.01 ? v.p.toFixed(3) : v.p.toFixed(2)"));
  const { allowedFor, modelCheck } = await import("../bot/setuplive.mjs");                                  // eski (v3) liste canlıda da vetolu
  const old = [{ name: "orb", dir: "C", hor: 30, part: "tümü", dtg: "tümü", m: 0.3, te: { n: 15, m: -0.1 } }, { name: "orb", dir: "C", hor: 60, part: "tümü", dtg: "tümü", m: 0.2, te: { n: 15, m: 0.1 } }];
  assert.equal(allowedFor(old, "orb", "C", 600)?.hor, 60); assert.equal(allowedFor(old.slice(0, 1), "orb", "C", 600), null);
  assert.deepEqual(modelCheck({ use: true, w: [1], thr: 0.9, aucTe: 0.5, testN: 40, testAvgR: 0.1 }, [5]), { p: null, ok: true });   // son testte tutmayan model süzmez
});

test("🗂 tema varlıkları: tema → ETF'nin en büyük 10 varlığı → hisse kartı · hareketliler kartı açar · emtia app bildirimi", async () => {
  const html = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8"), run = readFileSync(new URL("../bot/run.mjs", import.meta.url), "utf8"), tg = readFileSync(new URL("../bot/telegram.mjs", import.meta.url), "utf8");
  assert.ok(html.includes('class="row throw" data-etf=') && html.includes("MK.etfH?.[t.etf]") && html.includes('href="#/h/${esc(t.etf)}"'));
  assert.ok(html.includes('class="row hrow" data-s="${esc(x.sym)}"') && html.includes('location.hash = "#/h/" + h.dataset.s'));
  assert.ok(run.includes("etfHoldings(e)") && run.includes("writeMarket({ etfH:"));
  assert.match(tg, /PUSH_CATS = new Set\(\[[^\]]*"emtia"/);
  const src = readFileSync(new URL("../data/yahoo.mjs", import.meta.url), "utf8"); assert.ok(src.includes("modules=topHoldings"));
});
