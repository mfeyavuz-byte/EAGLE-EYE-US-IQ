// BOT PANELİ — web sitesinin (panel/index.html) okuduğu ÖZET. Yalnız piyasa fikirleri/planlar/karne; KİŞİSEL VERİ YOK.
// • Telegram'a giden mesajlardan yalnız AÇIKÇA etiketlenenler ({ panel: "plan" } vb.) kaydedilir — komut cevapları
//   (/hesap, /pozisyonlarim, /ayarlar) hiç kaydedilmez. Kayıttan önce kontrat SAYISI / hesap yüzdesi satırları silinir.
// • Süreçler (tarama, 15 dk, ani hareket) aynı makinede ortak JSONL dosyasına EKLER (appendFileSync: çakışma yok);
//   tek yayıncı (fast.mjs döngüsü) 2 dk'da bir herkese açık AYRI bir Gist'e (PANEL_GIST_ID) panel.json yazar.
//   Durum Gist'i (GIST_ID) ASLA kullanılmaz: orada hesap ve pozisyon bilgisi var.
import { ghBlocked, ghFail } from "./ghlimit.mjs";
import "./net.mjs";                                        // varsayılan ağ zaman aşımı
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { seal, unseal, sealOn, statusOf, SEAL } from "./seal.mjs";
import { istekEval, readIstek } from "./istek.mjs";

export const PANEL_FEED = join(process.env.RUNNER_TEMP || tmpdir(), "eagle_panel_feed.jsonl");
export const PANEL_FILE = "panel.json";
export const PANEL = { KEEP_H: 36, KEEP_CAT_D: 8, MAX: 400, PUB_MS: 180e3, PUB_IDLE_MS: 15 * 60e3 };   // seansta fiyatlar tick.json'da (30 sn) → büyük panel 3 dk'da bir (yeni mesaj beklemeden)
// ⚡ tick.json: yalnız piyasa fiyatı (bant + evren son işlem fiyatı) · şifresiz (kişisel veri yok) · seansta ~30 sn'de bir
export const TICK = { MS: 45e3, PX_MS: 60e3, FILE: "tick.json", PX_FILE: "px.json", PRE_MIN: 480, POST_MAX: 1020, EXT_AGE: 30 * 60e3 };   // seans dışı bant: 08:00–09:30 / 16:00–17:00 NY   // tick ~3 KB (bant + damgalar) · px ~40 KB (evren, yalnız yenilenince yazılır, site pxTs değişince iner)
const TOKEN = process.env.GH_GIST_TOKEN || "", PID = process.env.PANEL_GIST_ID || "";
export const panelEnabled = () => !!(TOKEN && PID);
// Formasyon/200 WMA karnesi tarama sürecinin durumunda → yerel dosya; yayıncı (fast.mjs) okuyup panele ekler
export const TA_KARNE_FILE = join(process.env.RUNNER_TEMP || tmpdir(), "eagle_ta_karne.txt");
export function writeTaKarne(text) { try { writeFileSync(TA_KARNE_FILE, sanitize(text)); } catch {} }
export function readTaKarne() { try { return readFileSync(TA_KARNE_FILE, "utf8"); } catch { return null; } }
// Son fikirler tablosu: tarama süreci formasyon/200 WMA kayıtlarını yerel JSON'a yazar, yayıncı gün içi fikirlerle birleştirir
export const TA_RECENT_FILE = join(process.env.RUNNER_TEMP || tmpdir(), "eagle_ta_recent.json");
export function writeTaRecent(book) { try { writeFileSync(TA_RECENT_FILE, JSON.stringify((book || []).slice(-30))); } catch {} }
export function recentIdeas(fastIdeas, taBook, now = Date.now()) {
  const a = (fastIdeas || []).filter(x => now - x.ts < 3 * 864e5).map(x => ({ ts: x.ts, src: x.src === "setup" ? `kurulum ${x.setup || ""}`.trim() : x.muted ? "ani hareket (gölge)" : "ani hareket", sym: x.sym, dir: x.dir, res: x.res || null, r: x.r ?? null }));
  const b = (taBook || []).map(x => ({ ts: x.ts ?? Date.parse(x.d + "T20:00:00Z"), src: x.src === "wma" ? `200 WMA ${x.name}` : `formasyon ${x.name}`, sym: x.sym, dir: x.dir, res: x.res || null, r: x.r ?? null }));
  return [...a, ...b].filter(x => x.ts).sort((p, q) => q.ts - p.ts).slice(0, 40);
}
export function readTaRecent() { try { return JSON.parse(readFileSync(TA_RECENT_FILE, "utf8")); } catch { return []; } }

// Kişisel: kontrat sayısı, hesap %'si, stopta $ kayıp (hesap büyüklüğünü ele verir) → silinir
export function sanitize(text) {
  return String(text || "").split("\n")
    .filter(l => !/^\s*(Boyut:|Adet\s)/.test(l))
    .map(l => l.replace(/\s*·\s*Boyut:[^·\n]*/g, "").replace(/\s*·\s*\d+ kontrat \(stopta[^)]*\)/g, "").replace(/\s*·\s*1 kontrat bile riskinden büyük[^·\n]*/g, ""))
    .join("\n").trim();
}

export function panelRecord(cat, text, now = Date.now(), file = PANEL_FEED) {
  const t = sanitize(text);
  if (!cat || !t) return;
  try { appendFileSync(file, JSON.stringify({ ts: now, cat, text: t }) + "\n"); } catch {}
}

export function readFeed(file = PANEL_FEED, now = Date.now()) {
  let raw = "";
  try { raw = readFileSync(file, "utf8"); } catch { return []; }
  const out = [];
  // son 36 saat HEPSİ + her türün EN SON mesajı 8 güne kadar (haftalık/aylık listeler — orta vade, değer, içeriden alım — hafta sonu da görünsün)
  const lastOf = new Map();
  for (const l of raw.split("\n")) { if (!l) continue; try { const x = JSON.parse(l); if (!x?.ts || now - x.ts >= PANEL.KEEP_CAT_D * 864e5) continue;
    if (now - x.ts < PANEL.KEEP_H * 3600e3) out.push(x); else if (!lastOf.has(x.cat) || lastOf.get(x.cat).ts < x.ts) lastOf.set(x.cat, x); } catch {} }
  for (const [c, x] of lastOf) if (!out.some(y => y.cat === c)) out.push(x);
  return out.sort((a, b) => a.ts - b.ts).slice(-PANEL.MAX);
}
// Makine yeniden başlayınca (zincir her ~5,5 saatte yeni makine) yerel kayıt boştur → yayındaki son panelden doldurulur
export function seedFeed(items, file = PANEL_FEED) {
  try { writeFileSync(file, (items || []).map(x => JSON.stringify(x)).join("\n") + (items?.length ? "\n" : "")); } catch {}
}

export function buildSnapshot({ feed, internals = null, lead = null, karne = null, paused = [], open = [], recent = [], market = null, tape = null, health = null, push = null, now = Date.now() }) {
  const hOut = health ? { ...Object.fromEntries(["run", "idx", "fast", "cmd"].filter(k => health[k]).map(k => [k, { ts: health[k].ts, ok: health[k].ok, ...(health[k].err ? { err: health[k].err } : {}) }])), ...(health.gh ? { gh: { w: health.gh.w, r: health.gh.r } } : {}) } : null;
  const mOut = market && (hOut || push) && readIstek() ? { ...market, istek: istekEval(readIstek(), { ...market, ...(hOut ? { health: hOut } : {}), ...(push ? { push } : {}) }) } : market;
  return {
    v: 1, ts: now, feed, recent, market: mOut, ...(tape?.length ? { tape } : {}),
    ...(hOut ? { health: hOut } : {}),   // gh: GitHub bütçesi (12-11: süzgeçte düşüyordu)
    ...(push ? { push } : {}),
    internals: internals ? { dt: internals.dt ?? null, mb: internals.mb ?? null, br: internals.br ?? null, up: internals.up ?? null, ts: internals.ts ?? null } : null,
    lead: lead?.rel ? { ts: lead.ts, spy: lead.spy, rel: lead.rel, ret: lead.ret } : null,
    karne: karne ? sanitize(karne) : null,
    paused: (paused || []).map(p => ({ key: p.key, s10: p.s10, daysLeft: p.daysLeft })),
    open: (open || []).map(o => ({ ts: o.ts, sym: o.sym, dir: o.dir, src: o.src, S: o.S, target: o.target, stop: o.stop,
      contract: o.K ? `${o.exp ? o.exp.slice(8, 10) + "." + o.exp.slice(5, 7) + " " : ""}${o.K}${o.dir}${o.prem ? " ~$" + o.prem : ""}` : null })),
  };
}

const H = () => ({ Authorization: "Bearer " + TOKEN, Accept: "application/vnd.github+json", "User-Agent": "eagle-eye-panel" });
// Şifre açıksa (PANEL_KEY) panel/tarama/temel veri şifreli gider; panel.json'la birlikte düz status.json (yalnız sağlık/sürüm)
export function sealFiles(name, snap) {
  if (!sealOn() || !SEAL.FILES.has(name)) return { [name]: { content: JSON.stringify(snap) } };
  return { [name]: { content: JSON.stringify(seal(snap)) }, ...(name === PANEL_FILE ? { "status.json": { content: JSON.stringify(statusOf(snap)) } } : {}) };
}
export async function loadPanel() {
  if (!panelEnabled()) return null;
  try {
    const r = await fetch(`https://api.github.com/gists/${PID}`, { headers: H() });
    if (!r.ok) return null;
    const f = (await r.json()).files?.[PANEL_FILE];
    if (!f) return null;
    const txt = f.truncated ? await (await fetch(f.raw_url)).text() : f.content;
    return unseal(JSON.parse(txt));                                         // şifreliyse PANEL_KEY ile çözülür
  } catch { return null; }
}
export async function publishTick(t, px = null) {
  if (!panelEnabled() || ghBlocked()) return false;                          // 🚦 GitHub sınırında tick bekler
  try {
    const r = await fetch(`https://api.github.com/gists/${PID}`, { method: "PATCH", headers: { ...H(), "content-type": "application/json" }, body: JSON.stringify({ files: { [TICK.FILE]: { content: JSON.stringify(t) }, ...(px ? { [TICK.PX_FILE]: { content: JSON.stringify(px) } } : {}) } }) });
    if (!r.ok) await ghFail("tick", r);
    return r.ok;
  } catch (e) { console.error("[tick]", e?.message || e); return false; }
}
// evren fiyatları → { SYM: fiyat } (yalnız son işlem fiyatı; değişim sitede tarama satırının önceki kapanışından)
export const pxMap = q => Object.fromEntries(Object.entries(q || {}).filter(([, v]) => v?.price > 0).map(([s, v]) => [s, v.price]));
// site gist'inden dosya silme (🧪 #91 test raporu arşivi taşınca en eski tam metinler)
export async function dropPanel(names) {
  if (!names?.length) return true; if (!panelEnabled() || ghBlocked()) return false;
  try {
    const r = await fetch(`https://api.github.com/gists/${PID}`, { method: "PATCH", headers: { ...H(), "content-type": "application/json" },
      body: JSON.stringify({ files: Object.fromEntries(names.map(n => [n, null])) }) });
    if (!r.ok) await ghFail("panel-sil", r);
    return r.ok;
  } catch (e) { console.error("[panel-sil]", e?.message || e); return false; }
}
export async function publishPanel(snap, name = PANEL_FILE) {
  if (!panelEnabled() || ghBlocked()) return false;
  try {
    const r = await fetch(`https://api.github.com/gists/${PID}`, { method: "PATCH", headers: { ...H(), "content-type": "application/json" },
      body: JSON.stringify({ files: sealFiles(name, snap) }) });
    if (!r.ok) await ghFail("panel", r);
    return r.ok;
  } catch (e) { console.error("[panel]", e?.message || e); return false; }
}
