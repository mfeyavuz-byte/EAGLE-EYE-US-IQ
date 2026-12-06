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

test("site dakikada bir yenilenir, bot dakikada bir yayınlar; ara yüklemeler API sınırına takılmaz", () => {
  const html = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8"), pm = readFileSync(new URL("../bot/panel.mjs", import.meta.url), "utf8");
  assert.match(html, /const REFRESH = 60e3/); assert.match(pm, /PUB_MS: 60e3/);
  assert.match(html, /\$\{RAW\}\/panel\.json\?t=/); assert.match(html, /\$\{RAW\}\/histref\.json/); assert.match(html, /window\.PANEL_OWNER/);
  assert.match(readFileSync(new URL("../.github/workflows/panel.yml", import.meta.url), "utf8"), /window\.PANEL_OWNER/);
});
