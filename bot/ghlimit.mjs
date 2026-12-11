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
