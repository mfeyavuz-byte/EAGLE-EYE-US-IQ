// 🚦 GitHub yazma sınırı (2026-12-11: tüm gist yazmaları 403 → site + durum donmuştu)
// 403/429 → teşhis kaydı (mesaj, kalan istek, bekleme) + ortak geri çekilme dosyası (RUNNER_TEMP: run · fast · intra5 · idx15 aynı runner'da)
// Önemsiz yazmalar (tick, panel, 1G/saatlik grafik) süre dolana kadar denemez; durum (state) kaydı hep denenir (çift mesaj olmasın).
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

export const GHL = { FILE: join(process.env.RUNNER_TEMP || tmpdir(), "eagle_ghblock.json"), DEF_MS: 10 * 60e3, MIN_MS: 60e3, MAX_MS: 60 * 60e3 };
export const ghBlock = (now = Date.now()) => { try { const j = JSON.parse(readFileSync(GHL.FILE, "utf8")); return j.until > now ? j : null; } catch { return null; } };
export const ghBlocked = (now = Date.now()) => !!ghBlock(now);
const hd = (r, k) => r?.headers?.get?.(k) ?? null;
// bekleme: retry-after → birincil sınır sıfırlanma anı → varsayılan 10 dk (1 dk … 60 dk)
export function blockMs(r, now = Date.now()) {
  const ra = +hd(r, "retry-after"), rs = +hd(r, "x-ratelimit-reset");
  const ms = ra > 0 ? ra * 1e3 : hd(r, "x-ratelimit-remaining") === "0" && rs > 0 ? rs * 1e3 - now : GHL.DEF_MS;
  return Math.min(GHL.MAX_MS, Math.max(GHL.MIN_MS, ms));
}
export const isLimit = (r, txt = "") => r?.status === 429 || hd(r, "x-ratelimit-remaining") === "0" || (r?.status === 403 && /rate limit|abuse|secondary/i.test(txt));
// başarısız yanıt → kayıt + (sınırsa) geri çekilme · dönüş: sınır mı
export async function ghFail(tag, r, now = Date.now()) {
  if (!r || r.ok) return false;
  let txt = ""; try { txt = (await r.text()).slice(0, 160).replace(/\s+/g, " "); } catch {}
  console.error(`[${tag}] yazılamadı ${r.status} · kalan ${hd(r, "x-ratelimit-remaining") ?? "?"} · ${txt}`);
  if (!isLimit(r, txt)) return false;
  const ms = blockMs(r, now);
  try { writeFileSync(GHL.FILE, JSON.stringify({ until: now + ms, ts: now, why: `${r.status} ${txt.slice(0, 80)}` })); } catch {}
  console.error(`[🚦 GitHub sınırı] önemsiz yazmalar ${Math.round(ms / 60e3)} dk bekler`);
  return true;
}

// 📊 saatlik GitHub API bütçesi: net.mjs her api.github.com isteğini dakika kovasına sayar (aynı runner'daki tüm süreçler, RUNNER_TEMP)
// ikincil sınır ~500 yazma/saat (hesap başına) · SOFT'ta önemsiz yazmalar seyrelir (tick aralığı 2×)
Object.assign(GHL, { CNT: join(process.env.RUNNER_TEMP || tmpdir(), "eagle_ghcount.json"), SOFT: 400, HARD: 500 });
const rdC = () => { try { return JSON.parse(readFileSync(GHL.CNT, "utf8")); } catch { return {}; } };
export function ghCount(method = "GET", now = Date.now()) {
  const m = Math.floor(now / 60e3), c = rdC(), w = /^(PATCH|POST|PUT|DELETE)$/i.test(method) ? 0 : 1;
  for (const k of Object.keys(c)) if (+k < m - 60) delete c[k];
  (c[m] ||= [0, 0])[w]++;
  try { writeFileSync(GHL.CNT, JSON.stringify(c)); } catch {}
}
export function ghUsage(now = Date.now()) {
  const m = Math.floor(now / 60e3), c = rdC(); let w = 0, r = 0;
  for (const [k, v] of Object.entries(c)) if (+k > m - 60) { w += v[0]; r += v[1]; }
  return { w, r };
}
export const ghSoft = (now = Date.now()) => ghUsage(now).w >= GHL.SOFT;

// ⛓ zincir boşluğu ayrımı: durum kaydındaki son çalışma eskiyse, bu sürede Actions zinciri SÜRDÜ MÜ? (herkese açık depo, kimliksiz tek istek)
// runs: [{ run_started_at, updated_at, status }] → her 10 dk'lık noktada bir çalışma sürüyorsa true (= bot çalıştı, GitHub'a yazılamadı)
export function chainCovered(runs, fromTs, now = Date.now()) {
  if (!Array.isArray(runs) || !runs.length) return null;
  const iv = runs.map(r => [Date.parse(r.run_started_at || r.created_at), r.status === "completed" ? Date.parse(r.updated_at) : now]).filter(([a, b]) => a > 0 && b > 0);
  for (let t = fromTs + 10 * 60e3; t < now - 5 * 60e3; t += 10 * 60e3) if (!iv.some(([a, b]) => a <= t && t <= b + 3 * 60e3)) return false;
  return true;
}
export async function chainAlive(fromTs, now = Date.now(), repo = process.env.GITHUB_REPOSITORY) {
  if (!repo) return null;
  const j = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/scan.yml/runs?per_page=30`, { headers: { Accept: "application/vnd.github+json", "User-Agent": "eagle-eye-chain" } }).then(r => (r.ok ? r.json() : null)).catch(() => null);
  return chainCovered(j?.workflow_runs, fromTs, now);
}
