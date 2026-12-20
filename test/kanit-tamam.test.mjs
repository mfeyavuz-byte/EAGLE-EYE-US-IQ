// 🧾 kanit-tamam.mjs (Stop kancası) testi — sentetik konuşma kaydı, ağsız. Çalıştır: node --test test/kanit-tamam.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { writeFileSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const KANCA = fileURLToPath(new URL("../.claude/hooks/kanit-tamam.mjs", import.meta.url)), D = mkdtempSync(join(tmpdir(), "kanit-"));
const U = t => ({ type: "user", message: { role: "user", content: t } });
const TU = (name, input) => ({ type: "assistant", message: { role: "assistant", content: [{ type: "tool_use", name, input }] } });
const TR = () => ({ type: "user", isMeta: true, message: { role: "user", content: [{ type: "tool_result", content: "çıktı" }] } });
const TX = t => ({ type: "assistant", message: { role: "assistant", content: [{ type: "text", text: t }] } });
let n = 0;
const kos = (L, ek = {}) => { const f = join(D, `t${n++}.jsonl`); writeFileSync(f, L.map(x => JSON.stringify(x)).join("\n") + "\n");
  return spawnSync(process.execPath, [KANCA], { input: JSON.stringify({ transcript_path: f, ...ek }), encoding: "utf8" }); };

test("test koşulmadan 'testler geçti' → bitirme engellenir (çıkış 2, neden yazılır)", () => {
  const r = kos([U("düzelt"), TU("Edit", { file_path: "x" }), TR(), TX("Düzelttim, testler geçti.")]);
  assert.equal(r.status, 2); assert.match(r.stderr, /test ya da kontrol komutu koşulmadı/);
  assert.equal(kos([U("x"), TX("✅ 58/58 geçti")]).status, 2);
});
test("aynı turda test/kontrol koşulduysa → geçer (Bash ve ctx_execute)", () => {
  assert.equal(kos([U("düzelt"), TU("Bash", { command: "node --test bot/kanit.test.mjs" }), TR(), TX("Testler geçti: 8/8.")]).status, 0);
  assert.equal(kos([U("düzelt"), TU("mcp__plugin_context-mode_context-mode__ctx_execute", { code: "cd x; npm test 2>&1 | tail" }), TR(), TX("Tüm testler geçti.")]).status, 0);
  assert.equal(kos([U("düzelt"), TU("Bash", { command: "node tools/check.mjs" }), TR(), TX("Kontrol geçti (187 madde).")]).status, 0);
});
test("önceki turdaki test bu turu kurtarmaz; iddia yoksa ya da kayıt okunamıyorsa engellenmez", () => {
  assert.equal(kos([U("a"), TU("Bash", { command: "npm test" }), TR(), TX("geçti"), U("b"), TX("Testler geçti.")]).status, 2);
  assert.equal(kos([U("a"), TX("Testleri koşmadım; sonuç bilinmiyor.")]).status, 0);
  assert.equal(kos([U("a"), TX("Test geçti.")], { stop_hook_active: true }).status, 0);   // döngü yok
  assert.equal(spawnSync(process.execPath, [KANCA], { input: JSON.stringify({ transcript_path: join(D, "yok.jsonl") }), encoding: "utf8" }).status, 0);
  assert.equal(spawnSync(process.execPath, [KANCA], { input: "bozuk", encoding: "utf8" }).status, 0);
});
