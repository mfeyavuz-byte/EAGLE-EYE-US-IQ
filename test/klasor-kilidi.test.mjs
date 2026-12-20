// 📁 Klasör kilidi: oturumlar yalnız abd-bot + bist-bot klasörlerinde (kullanıcı 2026-12-20)
import { test } from "node:test";
import { ok, equal } from "node:assert/strict";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { execFileSync } from "node:child_process";
import { denetle } from "../.claude/hooks/klasor-kilidi.mjs";
const H = homedir(), cwd = H + "/Desktop/abd-bot", B = (command, c = cwd) => denetle({ tool_name: "Bash", tool_input: { command }, cwd: c }), R = file_path => denetle({ tool_name: "Read", tool_input: { file_path }, cwd });
test("klasör kilidi: Desktop, ev klasörü ve başka projeler yasak", () => {
  for (const c of ["ls ~/Desktop", "ls $HOME/Desktop/", "find ~ -name x", "ls ~ | head", "cat ~/Documents/a.txt", "cat ~/.ssh/id", 'cat "' + H + '/Desktop/İŞTE ŞUNLAR/a"', "cd ~/Desktop/kriptopara-bot && ls", "ls ..", "cd .. && ls", "cd bot && cat ../../x", "cat ~/desktop/Mektup.pdf", "ls /Volumes/x", "ls ~/Desktop/abd-bot/../kriptopara-bot", "ls ~/Desktop/abd-bot-eski"]) ok(B(c), c);
  for (const p of [H + "/Desktop/a.pdf", H + "/Downloads/x", "../kriptopara-bot/CLAUDE.md"]) ok(R(p), p);
  ok(denetle({ tool_name: "x__ctx_execute", tool_input: { language: "python", code: `open("${H}/Documents/a")` }, cwd })); ok(denetle({ tool_name: "Glob", tool_input: { pattern: H + "/Desktop/*.pdf" }, cwd }));
  ok(denetle({ tool_name: "x__browser_batch", tool_input: { actions: [{ name: "navigate", input: { url: "file://" + H + "/Desktop/a.html" } }] }, cwd }));
});
test("klasör kilidi: iki proje, hafıza, araçlar ve geçici klasör serbest", () => {
  for (const c of ["cd ~/Desktop/bist-bot && git status -sb", "ls ~/Desktop/abd-bot", "cd bot && cat ../package.json", "~/.local/bin/gh run list", "ls ~/.claude/projects", "cat /private/tmp/a/b", "JSDOM_DIR=$HOME/.cache/eagle-jsdom node tools/smoke.mjs", "git log origin/main..HEAD", "grep -c '~~' a.md", "awk '$1 ~ /x/' a", "curl -s https://example.com/Users/x", "node - <<'EOF'\nnew URL('../../x', import.meta.url)\nEOF"]) equal(B(c), null, c);
  equal(R("bot/run.mjs"), null); equal(R(H + "/Desktop/bist-bot/CLAUDE.md"), null); equal(R("/private/tmp/x"), null);
});
test("klasör kilidi: kanca kayıtlı, tüm araçlarda çalışır ve reddeder", () => {
  const P = JSON.parse(readFileSync(new URL("../.claude/settings.json", import.meta.url), "utf8")).hooks.PreToolUse.find(h => h.hooks.some(q => q.command.includes("klasor-kilidi.mjs")));
  equal(P?.matcher, "*");
  const kos = command => execFileSync(process.execPath, [new URL("../.claude/hooks/klasor-kilidi.mjs", import.meta.url).pathname], { input: JSON.stringify({ tool_name: "Bash", tool_input: { command }, cwd }), encoding: "utf8" });
  equal(JSON.parse(kos("ls ~/Desktop")).hookSpecificOutput.permissionDecision, "deny"); equal(kos("ls"), "");
});
