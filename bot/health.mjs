// 🩺 SİSTEM SAĞLIĞI — her süreç (tarama, 15 dk plan, hızlı döngü, komutlar) son çalışmasını yerel dosyaya yazar;
// yayıncı (fast.mjs) bunu siteye koyar ve bir iş uzun süre susarsa Telegram'a bir kez haber verir.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

export const HEALTH_FILE = join(process.env.RUNNER_TEMP || tmpdir(), "eagle_health.json");
export const readHealth = () => { try { return JSON.parse(readFileSync(HEALTH_FILE, "utf8")); } catch { return {}; } };
export function beat(name, err = null, now = Date.now()) {
  try { const h = readHealth(); h[name] = { ts: now, ok: !err, ...(err ? { err: String(err?.message || err).slice(0, 120) } : {}) }; writeFileSync(HEALTH_FILE, JSON.stringify(h)); } catch {}
}
// Susma denetimi (saf): { run: dakika, idx: dakika (yalnız seansta), fast } sınırları; up = yayıncının çalışma süresi (yeni makinede yanlış alarm olmasın)
export const QUIET = { run: 30, idx: 25 };
export function silence(h, now, { inSession = false, upMin = 0 } = {}) {
  const out = [], age = k => (h?.[k]?.ts ? (now - h[k].ts) / 60e3 : Infinity);
  if (upMin >= QUIET.run && age("run") > QUIET.run) out.push({ key: "run", text: `⚠️ Tarama ${Number.isFinite(age("run")) ? Math.round(age("run")) + " dk" : "bu makinede hiç"} çalışmadı — sinyal ve site verisi gecikebilir.` });
  if (inSession && upMin >= QUIET.idx && age("idx") > QUIET.idx) out.push({ key: "idx", text: `⚠️ 15 dk plan ${Number.isFinite(age("idx")) ? Math.round(age("idx")) + " dk" : "bu makinede hiç"} çalışmadı.` });
  for (const k of ["run", "idx", "cmd"]) if (h?.[k] && h[k].ok === false && h[k].err) out.push({ key: "err-" + k, text: `⚠️ ${k === "run" ? "Tarama" : k === "idx" ? "15 dk plan" : "Komut"} hatası: ${h[k].err}` });
  return out;
}
