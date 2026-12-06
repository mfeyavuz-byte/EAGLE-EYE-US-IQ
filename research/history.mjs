#!/usr/bin/env node
// GRAFİK GEÇMİŞİ (sitedeki hisse grafiği "Tümü"ne kadar): evrendeki her hissenin TÜM fiyat geçmişi — 5 yıldan eski aylık,
// son 5 yıl haftalık, son 6 ay günlük kapanış. Ayrı, liste dışı bir Gist'e 32 parça (h_00..h_31.json) yazılır; site yalnız
// açılan hissenin parçasını indirir. Panel Gist'ine "histref.json" (geçmiş Gist'inin kimliği) yazılır. Yalnız piyasa verisi.
// Biçim: { SYM: { t0: ilk gün (epoch gün), dt: [gün farkları], c: [kapanışlar] } }
import { fetchHistory } from "../data/yahoo.mjs";
import { loadUniverse } from "../spot/scan.mjs";
import { bucketOf, HIST_BUCKETS, encodeHist, histDue } from "../bot/history.mjs";
import { X10 } from "../bot/terminal.mjs";
import { gzipSync } from "node:zlib";

const TOKEN = process.env.GH_GIST_TOKEN || "", PID = process.env.PANEL_GIST_ID || "";
if (!TOKEN || !PID) { console.log("SONUÇ\nGist anahtarı/panel kimliği yok → atlandı."); process.exit(0); }
const H = { Authorization: "Bearer " + TOKEN, Accept: "application/vnd.github+json", "User-Agent": "eagle-eye-hist", "content-type": "application/json" };
const api = async (path, opt = {}) => { const r = await fetch("https://api.github.com" + path, { headers: H, ...opt }); if (!r.ok) throw new Error(`${path} ${r.status}`); return r.json(); };

// Zamanlı (yedek) tetik: bugünün kapanışı zaten yazıldıysa tekrar yazma (elle/otomatik tetik her zaman yazar)
const due = histDue();
if (process.env.GITHUB_EVENT_NAME === "schedule") {
  const h = await api(`/gists/${PID}`).then(g => JSON.parse(g.files?.["histref.json"]?.content || "null")).catch(() => null);
  if (h?.d >= due) { console.log(`SONUÇ\nGrafik geçmişi güncel (${h.d}) → atlandı.`); process.exit(0); }
}
const U = loadUniverse(), syms = process.env.HIST_SYMS ? process.env.HIST_SYMS.split(",") : [...new Set(["SPY", "QQQ", "IWM", "DIA", "GLD", "SLV", ...U.symbols, ...X10])];   // HIST_SYMS: yerel deneme
const B = Array.from({ length: HIST_BUCKETS }, () => ({}));
let ok = 0;
for (let i = 0; i < syms.length; i += 6) await Promise.all(syms.slice(i, i + 6).map(async s => {
  const rows = (await fetchHistory(s, "1970-01-01").catch(() => [])).filter(r => r.close > 0);
  if (rows.length < 5) return;
  B[bucketOf(s)][s] = encodeHist(rows, Date.now()); ok++;
}));
// Geçmiş Gist'i: açıklamaya göre bul, yoksa liste dışı (secret) oluştur
const DESC = "EAGLE-EYE US grafik geçmişi (otomatik)";
let gid = null;
for (let p = 1; p <= 5 && !gid; p++) { const l = await api(`/gists?per_page=100&page=${p}`); gid = l.find(g => g.description === DESC)?.id || null; if (l.length < 100) break; }
if (!gid) gid = (await api("/gists", { method: "POST", body: JSON.stringify({ description: DESC, public: false, files: { "README.md": { content: "EAGLE-EYE sitesinin hisse grafikleri için fiyat geçmişi. Bot yazar." } } }) })).id;
let bytes = 0;
for (let k = 0; k < HIST_BUCKETS; k += 8) {                                // 8'er parça → istek başına ~2–3 MB
  const files = {};
  for (let j = k; j < Math.min(HIST_BUCKETS, k + 8); j++) { const c = JSON.stringify({ z: 1, b: gzipSync(Buffer.from(JSON.stringify(B[j])), { level: 9 }).toString("base64") }); bytes += c.length;   /* site: DecompressionStream */ files[`h_${String(j).padStart(2, "0")}.json`] = { content: c }; }
  await api(`/gists/${gid}`, { method: "PATCH", body: JSON.stringify({ files }) });
}
const owner = (await api(`/gists/${gid}`)).owner?.login;
await api(`/gists/${PID}`, { method: "PATCH", body: JSON.stringify({ files: { "histref.json": { content: JSON.stringify({ id: gid, owner, d: due, n: ok }) } } }) });
console.log(`SONUÇ\nGrafik geçmişi: ${ok}/${syms.length} hisse · ${(bytes / 1048576).toFixed(1)} MB · ${HIST_BUCKETS} parça yazıldı.`);
