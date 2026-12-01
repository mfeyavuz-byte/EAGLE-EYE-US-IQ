import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const rd = p => readFileSync(new URL("../" + p, import.meta.url), "utf8");
test("bildirim kutusu: sayfa ve service worker aynı anahtarı üretir; türler bot ile aynı", () => {
  const html = rd("panel/index.html"), sw = rd("panel/sw.js"), tg = rd("bot/telegram.mjs");
  const pick = s => s.match(/const nid = \(cat, title, body\) => [^\n]*;/)[0];
  assert.equal(pick(html), pick(sw));
  const nid = new Function(pick(html) + " return nid;")();
  assert.equal(nid("ta", "📐 FORMASYON", "AAPL ..."), "ta|📐 FORMASYON|AAPL ...");
  const cats = s => [...s.match(/new Set\(\[([^\]]+)\]\)/)[1].matchAll(/"(\w+)"/g)].map(m => m[1]).sort();
  assert.deepEqual(cats(html.slice(html.indexOf("const NCATS"))).filter(x => x !== "izle"), cats(tg.slice(tg.indexOf("PUSH_CATS ="))));   // izle: ⭐ listesi bildirimi (ayrı yol)
  assert.match(sw, /data: \{ id: n\.id \}/); assert.match(sw, /#\/n\//);
  assert.match(rd("bot/webpush.mjs"), /ts: Date\.now\(\)/);
});
