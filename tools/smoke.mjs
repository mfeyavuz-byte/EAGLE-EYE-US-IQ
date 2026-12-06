// SİTE DUMAN TESTİ: panel/index.html'i jsdom'da GERÇEK gist verisiyle açar; sekmeler çizildi mi, hisse/bildirim sayfaları açılıyor mu,
// yakalanmamış hata var mı bakar. Kullanım: JSDOM_DIR=<jsdom@24 kurulu klasör> node tools/smoke.mjs   (GitHub'da check.yml kurar)
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pbkdf2Sync } from "node:crypto";
import { SEAL } from "../bot/seal.mjs";
const ann = m => console.log("::error::" + String(m).replace(/\n/g, " | ").slice(0, 900));
process.on("uncaughtException", e => { ann("yakalanmamış: " + (e?.stack || e)); process.exit(1); });
process.on("unhandledRejection", e => { ann("yakalanmamış söz: " + (e?.stack || e)); process.exit(1); });
const { JSDOM, VirtualConsole } = createRequire((process.env.JSDOM_DIR || process.cwd()) + "/")("jsdom");
const GIST = "96ad8dc821abd7e50c12ececfba5f8f9", OWNER = "mfeyavuz-byte";
const html = readFileSync(new URL("../panel/index.html", import.meta.url), "utf8").replace('<script src="config.js"></script>', ""), errs = [];
const vc = new VirtualConsole();
vc.on("jsdomError", e => { const m = String(e?.message || e); if (!/Could not load (link|img|script)|Not implemented|navigation|Could not parse CSS/i.test(m)) errs.push(m.slice(0, 300)); });
vc.on("error", (...a) => errs.push(a.map(String).join(" ").slice(0, 300)));
const dom = new JSDOM(html, { runScripts: "dangerously", pretendToBeVisual: true, url: `https://${OWNER}.github.io/EAGLE-EYE-US-IQ/`, virtualConsole: vc,
  beforeParse(w) {
    w.PANEL_GIST = GIST; w.PANEL_OWNER = OWNER;
    w.fetch = (u, o) => fetch(u, o && { ...o, cache: undefined, signal: undefined });
    w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
    w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
    w.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: (t, k) => (k === "measureText" ? () => ({ width: 10 }) : k === "canvas" ? {} : () => {}) });
    Object.defineProperty(w.navigator, "serviceWorker", { value: { register: async () => ({}), ready: Promise.resolve({ pushManager: { getSubscription: async () => null } }), addEventListener() {} } });
    w.PushManager = class {}; w.Notification = class { static permission = "default"; static requestPermission = async () => "default"; };
    w.CSS = { escape: x => String(x).replace(/[^\w-]/g, c => "\\" + c), supports: () => true };
    for (const k of ["Response", "Blob", "DecompressionStream", "TextEncoder"]) w[k] = globalThis[k];
    Object.defineProperty(w, "crypto", { value: globalThis.crypto, configurable: true });
    if (process.env.PANEL_KEY) w.localStorage.setItem("pk", pbkdf2Sync(process.env.PANEL_KEY, SEAL.SALT, SEAL.ITER, 32, "sha256").toString("base64"));   // CI: secrets.PANEL_KEY
    w.scrollTo = () => {}; w.Element.prototype.scrollIntoView = () => {};
    w.caches = { open: async () => ({ match: async () => undefined, put: async () => {}, delete: async () => {} }) };
  } });
const w = dom.window, d = w.document, sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 20000) => { for (let t = 0; t < ms && !f(); t += 250) await sleep(250); return f(); };
const T = id => d.getElementById(id)?.textContent || "";
// Şifreli yayın + anahtar yok (yerel): yalnız kilit ekranı ve betik hatası denetlenir
await until(() => d.getElementById("lock")?.classList.contains("on") || (d.getElementById("st")?.textContent || "").length && !/yükleniyor/.test(T("st")), 20000);
if (d.getElementById("lock")?.classList.contains("on")) {
  const okL = !errs.length; console.log(`  ✓ 🔒 yayın şifreli, anahtar yok → kilit ekranı açıldı (veri kontrolleri için PANEL_KEY ortam değişkeni)\n  ${okL ? "✓" : "✗"} sayfa betik hatası yok${okL ? "" : ": " + errs.slice(0, 3).join(" || ")}`);
  console.log(okL ? "\n✅ SİTE DUMAN TESTİ GEÇTİ (kilit)" : "\n❌ 1 BAŞARISIZ"); process.exit(okL ? 0 : 1);
}
const chk = [];
chk.push([await until(() => (d.getElementById("st")?.textContent || "").length && !/yükleniyor/.test(T("st"))), "veri yüklendi: " + T("st").slice(0, 60)]);
chk.push([!/bağlantı yok|hata/.test(T("st")), "durum etiketi bağlantı hatası göstermiyor"]);
chk.push([T("opsiyon").length > 200, "Opsiyon sekmesi çizildi"]);
chk.push([T("market").length > 200, "Piyasa sekmesi çizildi"]);
chk.push([/Sistem sağlığı/.test(T("backtest")) && /Telefon bildirimleri/.test(T("backtest")), "Backtest: sağlık + bildirim kartı"]);
chk.push([/kayıtlı/.test(T("pushSt")), "bildirim durumu satırı (bu cihaz kayıtlı mı)"]);
chk.push([await until(() => d.querySelectorAll("#scanList .row, #scanList a, #scanList > div").length > 20), "Tara listesi (scan.json) doldu"]);
chk.push([(d.getElementById("tapeIn")?.children.length || 0) > 10, "kayan şerit dolu"]);
chk.push([/(i|İ)lk 100/.test(T("home")), "Ana sayfa: S&P 500 ilk 100 başlığı"]);
chk.push([d.querySelectorAll("#market .dseg button").length >= 5 && /Emtia/.test(T("market")), "Piyasa iç sekmeleri (Genel/Temalar/Hareketliler/Emtia/Takvim/Mesajlar)"]);
chk.push([/10X Adayları/.test(T("pX")), "Portföy → 10X Adayları"]);
chk.push([!/Veri denetimi/.test(T("market")) && (!((w.eval("typeof last !== \"undefined\" && last") || {}).feed || []).some(x => x.cat === "veri") || /Veri denetimi/.test(T("backtest"))), "Veri denetimi Backtest'te (mesaj varsa)"]);
for (const b of d.querySelectorAll("nav button")) b.click();
w.location.hash = "#/h/AAPL"; await until(() => /AAPL/.test(T("stock")) && d.getElementById("stock").classList.contains("on"), 15000);
chk.push([/AAPL/.test(T("stock")), "#/h/AAPL → hisse sayfası açıldı"]);
w.location.hash = "#/i/SPX"; await until(() => d.getElementById("stock").classList.contains("on") && /S&P 500|Grafik verisi yok|SPX/.test(T("stock")), 5000);
chk.push([/S&P 500|SPX/.test(T("stock")), "#/i/SPX → endeks sayfası açıldı"]);
w.location.hash = "#/n"; await until(() => d.getElementById("inbox").classList.contains("on"), 5000);
chk.push([d.getElementById("inbox").classList.contains("on"), "#/n → bildirim kutusu açıldı"]);
await sleep(500);
chk.push([!errs.length, "sayfa betik hatası yok" + (errs.length ? ": " + errs.slice(0, 3).join(" || ") : "")]);
let fail = 0;
for (const [c, m] of chk) { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) { fail++; ann("duman testi: " + m); } }
console.log(fail ? `\n❌ ${fail} BAŞARISIZ` : "\n✅ SİTE DUMAN TESTİ GEÇTİ");
process.exit(fail ? 1 : 0);
