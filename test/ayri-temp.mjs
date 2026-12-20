// Her test süreci kendi geçici klasörünü kullanır (npm test → --import). Testler paralel koşar; ortak eagle_*.json dosyalarını
// birbirinin altından silince test rastgele düşüyor ve bot zinciri duruyordu (2026-12-20, ghlimit sayacı, ~6,7 saat kesinti).
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
const d = mkdtempSync(join(tmpdir(), "eagle-test-"));
process.env.RUNNER_TEMP = d;
process.on("exit", () => { try { rmSync(d, { recursive: true, force: true }); } catch {} });
