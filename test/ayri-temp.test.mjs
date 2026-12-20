import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
test("testler ortak geçici klasör paylaşmaz: npm test her süreci ayırır", () => {
  assert.match(JSON.parse(readFileSync("package.json", "utf8")).scripts.test, /--import \.\/test\/ayri-temp\.mjs/);
  const al = () => execFileSync(process.execPath, ["--import", "./test/ayri-temp.mjs", "-e", "import('./bot/ghlimit.mjs').then(m => console.log(m.GHL.CNT))"], { env: { ...process.env, RUNNER_TEMP: "/ortak" }, encoding: "utf8" }).trim();
  const a = al(), b = al();
  assert.match(a, /eagle-test-/); assert.notEqual(a, b);
});
