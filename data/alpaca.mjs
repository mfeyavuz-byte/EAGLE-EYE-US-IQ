// Alpaca ücretsiz plan — IEX canlı son işlem fiyatı + piyasa saati (tatiller dahil).
// OPSİYONEL: ALPACA_KEY_ID / ALPACA_SECRET_KEY yoksa her şey sessizce atlanır, bot Yahoo ile çalışır.
// Not: IEX tek bir borsadır → hacmi tüm piyasanın küçük bir kısmı. Bu yüzden SADECE fiyat kullanılır.
import "../bot/net.mjs";                                        // varsayılan ağ zaman aşımı
const KEY = process.env.ALPACA_KEY_ID || "";
const SECRET = process.env.ALPACA_SECRET_KEY || "";
const HDR = { "APCA-API-KEY-ID": KEY, "APCA-API-SECRET-KEY": SECRET, Accept: "application/json" };

export const alpacaEnabled = () => !!(KEY && SECRET);

async function getJSON(url, timeout = 10000) {
  const ctrl = new AbortController(), tid = setTimeout(() => ctrl.abort(), timeout);
  try {
    const r = await fetch(url, { headers: HDR, signal: ctrl.signal });   // süre sınırı gövde okunana kadar (finally)
    if (!r.ok) { console.error("[Alpaca]", r.status, url.split("?")[0]); return null; }
    return await r.json();
  } catch (e) { console.error("[Alpaca]", e.message); return null; } finally { clearTimeout(tid); }
}

// { SYM: { price, ts } } — sembolleri 100'lük gruplarla çeker.
const nyDay = ms => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(ms));   // YYYY-MM-DD (NY)
// snapshot → { price, ts, prev } (ts: son işlemin zamanı; yoksa null — "şimdi" varsayılmaz · prev = DÜNKÜ kapanış:
// seans öncesinde en son günlük mum (dailyBar) dünündür → o; seans içinde dailyBar bugünündür → prevDailyBar)
export function snapQuote(s) {
  const p = s?.latestTrade?.p, t = s?.latestTrade?.t;
  const db = s?.dailyBar, prev = db?.c > 0 && db.t && nyDay(Date.parse(db.t)) < nyDay(Date.now()) ? db.c : (s?.prevDailyBar?.c ?? null);
  return typeof p === "number" && p > 0 ? { price: +p.toFixed(2), ts: Date.parse(t) || null, prev, day: db?.c > 0 ? db.c : null } : null;   // day: son günlük mumun kapanışı (kapanış sonrası ref)
}
// IEX son işlemi eskiyse (ücretsiz IEX piyasanın ~%2–3'ü: küçük hisse açılışta orada hiç işlem görmeyebilir) → 15 dk gecikmeli konsolide (delayed_sip) daha yeniyse onu al (d: 1)
export function fillStale(iex, sip, now = Date.now(), maxAge = LIVE_STALE_MS) {
  const out = { ...iex };
  for (const [sym, q] of Object.entries(sip || {})) { const cur = out[sym];
    if (q?.ts && (!cur?.ts || (now - cur.ts > maxAge && q.ts > cur.ts))) out[sym] = { ...q, prev: cur?.prev ?? q.prev, d: 1 }; }
  return out;
}
export const LIVE_STALE_MS = 15 * 60e3;
// { SYM: { price, ts, prev } } — sembolleri 100'lük gruplarla çeker · fill: eski IEX fiyatlarını gecikmeli SIP ile tamamla (tarama; hızlı döngüde kapalı)
export async function liveQuotes(symbols, { fill = false } = {}) {
  let out = {};
  if (!alpacaEnabled()) return out;
  const snap = async (list, feed) => { const o = {};
    for (let i = 0; i < list.length; i += 100) {
      const j = await getJSON(`https://data.alpaca.markets/v2/stocks/snapshots?symbols=${encodeURIComponent(list.slice(i, i + 100).join(","))}&feed=${feed}`);
      if (j) for (const [sym, s] of Object.entries(j)) { const q = snapQuote(s); if (q) o[sym] = q; }
    } return o; };
  out = await snap(symbols, "iex");
  if (fill) { const now = Date.now(), old = symbols.filter(x => !out[x]?.ts || now - out[x].ts > LIVE_STALE_MS);
    if (old.length) out = fillStale(out, await snap(old, "delayed_sip"), now); }
  return out;
}

// TOPLU GÜNLÜK MUM — tüm piyasa (SIP) verisi. Ücretsiz planda SIP ≥15 dk gecikmeli serbest:
// bitişi "şimdi − 16 dk" alırız → bugünün mumu 16 dk öncesine kadar tam hacimle gelir.
// 200 sembollük gruplar + sayfalama → ~1.200 hisse × 2 yıl ≈ 60–70 istek (Yahoo'da 1.200 istek olurdu).
// Dönüş: { SYM: [{ts, open, high, low, close, volume}] } — başarısız gruplar boş kalır (Yahoo'ya düşülür).
export async function dailyBars(symbols, years = 2, startIso = null) {
  const out = {};
  if (!alpacaEnabled()) return out;
  const start = startIso || new Date(Date.now() - years * 365.25 * 864e5).toISOString().slice(0, 10);
  const end = new Date(Date.now() - 16 * 60e3).toISOString();
  for (let i = 0; i < symbols.length; i += 200) {
    const chunk = symbols.slice(i, i + 200);
    let token = null, pages = 0;
    do {
      const u = `https://data.alpaca.markets/v2/stocks/bars?symbols=${encodeURIComponent(chunk.join(","))}&timeframe=1Day&start=${start}&end=${encodeURIComponent(end)}&limit=10000&adjustment=all&feed=sip${token ? "&page_token=" + encodeURIComponent(token) : ""}`;
      const j = await getJSON(u, 20000);
      if (!j) break;
      for (const [sym, bars] of Object.entries(j.bars || {})) {
        const arr = out[sym] || (out[sym] = []);
        for (const b of bars) arr.push({ ts: Date.parse(b.t), date: "", open: b.o, high: b.h, low: b.l, close: b.c, volume: b.v });
      }
      token = j.next_page_token; pages++;
    } while (token && pages < 50);
  }
  return out;
}

// GEÇMİŞ OPSİYON MUMLARI (Şubat 2024'ten beri). symbols: OCC kontrat sembolleri (≤100). Ücretsiz plan "indicative"
// akışı: işlemler OPRA'dan türetilmiş. Geriye dönük testte kullanılır. 429'da bekleyip tekrar dener.
// Dönüş: { OCC: [{ d:"YYYY-MM-DD", o, h, l, c, v }] } | null (yetki/ağ hatası)
export async function optionBars(symbols, start, end, tf = "1Day") {   // tf: 1Day | 5Min (gün içi ölçüm)
  if (!alpacaEnabled() || !symbols.length) return null;
  const out = {};
  let token = null, pages = 0;
  do {
    const u = `https://data.alpaca.markets/v1beta1/options/bars?symbols=${encodeURIComponent(symbols.slice(0, 100).join(","))}&timeframe=${tf}&start=${start}&end=${end}&limit=10000${token ? "&page_token=" + encodeURIComponent(token) : ""}`;
    let j = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const ctrl = new AbortController(), tid = setTimeout(() => ctrl.abort(), 20000);
      try {
        const r = await fetch(u, { headers: HDR, signal: ctrl.signal });
        clearTimeout(tid);
        if (r.status === 429) { await new Promise(res => setTimeout(res, 3000 * (attempt + 1))); continue; }
        if (!r.ok) { console.error("[Alpaca opsiyon]", r.status, (await r.text().catch(() => "")).slice(0, 120)); return null; }
        j = await r.json(); break;
      } catch (e) { clearTimeout(tid); await new Promise(res => setTimeout(res, 2000)); }
    }
    if (!j) return null;
    for (const [sym, bars] of Object.entries(j.bars || {})) {
      const arr = out[sym] || (out[sym] = []);
      for (const b of bars) arr.push({ d: b.t.slice(0, 10), t: Date.parse(b.t), o: b.o, h: b.h, l: b.l, c: b.c, v: b.v });
    }
    token = j.next_page_token; pages++;
  } while (token && pages < 20);
  return out;
}

// HABERLER (Benzinga akışı, Alpaca hesabıyla ücretsiz). Dönüş: [{ t, headline, source }] (yeniden eskiye) | []
export async function news(symbol, limit = 5) {
  if (!alpacaEnabled()) return [];
  const j = await getJSON(`https://data.alpaca.markets/v1beta1/news?symbols=${encodeURIComponent(symbol)}&limit=${limit}&sort=desc`);
  return (j?.news || []).map(n => ({ t: n.created_at, headline: String(n.headline || "").trim(), source: n.source || "" })).filter(n => n.headline);
}

// HABER ARŞİVİ (araştırma): [{ t, headline, symbols }] — sayfalı, en çok maxPages × 50 başlık
const NEWS_FAIL = { n: 0 };
export async function newsRange(symbols, startIso, endIso, maxPages = 400) {
  const out = [];
  if (!alpacaEnabled()) return out;
  let token = null, pages = 0;
  do {
    let j = null; for (let a = 0; a < (NEWS_FAIL.n < 3 ? 4 : 1) && !j; a++) { if (a) await new Promise(r => setTimeout(r, 3000 * a)); j = await getJSON(`https://data.alpaca.markets/v1beta1/news?symbols=${encodeURIComponent(symbols.join(","))}&start=${encodeURIComponent(startIso)}&end=${encodeURIComponent(endIso)}&limit=50&sort=asc${token ? "&page_token=" + encodeURIComponent(token) : ""}`, 20000); }   // #88: 429/ağ hatasında geri çekilip yeniden dene (450 başlıkta kesiliyordu)
    NEWS_FAIL.n = j ? 0 : NEWS_FAIL.n + 1;   // art arda 3 tam başarısızlık → kalıcı hata say, yeniden deneme kapanır (saatlerce bekleme yok)
    if (!j) break;
    for (const n of j.news || []) if (n.headline) out.push({ t: n.created_at, headline: String(n.headline).trim(), symbols: n.symbols || [] });
    token = j.next_page_token;
    await new Promise(r => setTimeout(r, 350));                          // ücretsiz plan: ≤ 200 istek/dk
  } while (token && ++pages < maxPages);
  return out;
}

// Piyasa açık mı? (resmî tatilleri bilir). Alpaca yoksa null → çağıran saat hesabına düşer.
// Bugün işlem günü mü? (resmî tatiller dahil) true/false | null (Alpaca yok/erişilemedi)
// GÜN İÇİ MUM (IEX, gerçek zamanlı) — { SYM: [{ts, open, high, low, close, volume}] }. startIso: ISO zaman damgası.
// feed: iex (canlı, yalnız IEX) · sip (konsolide, 04:00–20:00 tam; ücretsiz planda son 15 dk yok → bitiş şimdi − 16 dk)
export async function intradayBars(symbols, startIso, timeframe = "5Min", { feed = "iex", maxPages = 5 } = {}) {
  const out = {};
  if (!alpacaEnabled()) return out;
  let token = null, pages = 0; const end = feed === "sip" ? "&end=" + encodeURIComponent(new Date(Date.now() - 16 * 60e3).toISOString()) : "";   // sayfalar boyunca aynı sorgu
  do {
    const j = await getJSON(`https://data.alpaca.markets/v2/stocks/bars?symbols=${encodeURIComponent(symbols.join(","))}&timeframe=${timeframe}&start=${encodeURIComponent(startIso)}&limit=10000&feed=${feed}${end}${token ? "&page_token=" + encodeURIComponent(token) : ""}`);
    if (!j) { if (!pages) return null; Object.defineProperty(out, "_part", { value: true }); return out; }   // ilk sayfa yok → null · sonraki sayfa yok → yarım (_part: alfabetik sondaki semboller eksik olabilir)
    for (const [s, arr] of Object.entries(j.bars || {}))
      (out[s] ||= []).push(...(arr || []).map(b => ({ ts: Date.parse(b.t), open: b.o, high: b.h, low: b.l, close: b.c, volume: b.v || 0 })));
    token = j.next_page_token;
  } while (token && ++pages < maxPages);
  return out;
}

// Seans saatleri (erken kapanış dahil): { open: "09:30", close: "13:00" } | null (işlem günü değil) | undefined (bilinmiyor)
const calCache = new Map();
// Uzun aralık hisse mumu (araştırma): start–end arası tüm sayfalar · 429/ağ hatasında beklemeli 6 deneme · ilk sayfa yoksa null, sonradan kesilirse _part
export async function stockBarsRange(sym, startIso, endIso, timeframe = "1Min", { feed = "sip", maxPages = 400 } = {}) {
  if (!alpacaEnabled()) return null;
  const out = []; let token = null, pages = 0;
  do {
    const u = `https://data.alpaca.markets/v2/stocks/bars?symbols=${encodeURIComponent(sym)}&timeframe=${timeframe}&start=${encodeURIComponent(startIso)}&end=${encodeURIComponent(endIso)}&limit=10000&feed=${feed}&adjustment=split${token ? "&page_token=" + token : ""}`;
    let j = null;
    for (let at = 0; at < 6 && !j; at++) {
      const ctrl = new AbortController(), tid = setTimeout(() => ctrl.abort(), 30000);
      try { const r = await fetch(u, { headers: HDR, signal: ctrl.signal });
        if (r.status === 429 || r.status >= 500) { await new Promise(res => setTimeout(res, 4000 * (at + 1))); continue; }
        if (!r.ok) { console.error("[Alpaca aralık]", r.status, sym); break; }
        j = await r.json(); }
      catch { await new Promise(res => setTimeout(res, 3000 * (at + 1))); } finally { clearTimeout(tid); }
    }
    if (!j) { if (!pages) return null; Object.defineProperty(out, "_part", { value: true }); return out; }
    for (const b of j.bars?.[sym] || []) out.push({ ts: Date.parse(b.t), open: b.o, high: b.h, low: b.l, close: b.c, volume: b.v || 0 });
    token = j.next_page_token;
  } while (token && ++pages < maxPages);
  return out;
}
export async function calendarDay(dateIso) {
  if (!alpacaEnabled()) return undefined;
  if (calCache.has(dateIso)) return calCache.get(dateIso);
  const j = await getJSON(`https://paper-api.alpaca.markets/v2/calendar?start=${dateIso}&end=${dateIso}`);
  if (!Array.isArray(j)) return undefined;
  const d = j.find(x => x.date === dateIso) || null, v = d ? { open: d.open, close: d.close } : null;
  calCache.set(dateIso, v);
  return v;
}

export async function isTradingDay(dateIso) {
  if (!alpacaEnabled()) return null;
  const j = await getJSON(`https://paper-api.alpaca.markets/v2/calendar?start=${dateIso}&end=${dateIso}`);
  return Array.isArray(j) ? j.some(d => d.date === dateIso) : null;
}

// { open, nextClose (ms) } | null — erken kapanış günleri (ör. Şükran Günü ertesi 13:00) dahil
export async function marketClock() {
  if (!alpacaEnabled()) return null;
  const j = await getJSON("https://paper-api.alpaca.markets/v2/clock");
  return j && typeof j.is_open === "boolean" ? { open: j.is_open, nextClose: Date.parse(j.next_close) || null } : null;
}

export async function alpacaClock() {
  if (!alpacaEnabled()) return null;
  const j = await getJSON("https://paper-api.alpaca.markets/v2/clock");
  return j && typeof j.is_open === "boolean" ? j.is_open : null;
}

// SEANS DIŞI / GECE FİYATI (#33): snapshot, besleme seçilir (overnight: ücretsiz planda gece 20:00–04:00 · boats: Blue Ocean ATS · delayed_sip: 15 dk gecikmeli)
// Dönüş: { SYM: { p, t } } — son işlem (yoksa alış-satış ortası) · null = istek tümden başarısız
export async function extSnap(symbols, feed) {
  if (!alpacaEnabled()) return null;
  const out = {}; let ok = 0;
  for (let i = 0; i < symbols.length; i += 100) {
    const j = await getJSON(`https://data.alpaca.markets/v2/stocks/snapshots?symbols=${encodeURIComponent(symbols.slice(i, i + 100).join(","))}&feed=${feed}`);
    if (!j) continue; ok++;
    for (const [sym, s] of Object.entries(j)) {
      const tr = s?.latestTrade, q = s?.latestQuote, tt = Date.parse(tr?.t) || 0, qt = Date.parse(q?.t) || 0, mid = q?.bp > 0 && q?.ap > 0 && q.ap >= q.bp ? (q.bp + q.ap) / 2 : null;
      const ref = s?.dailyBar?.c > 0 ? s.dailyBar.c : null;                       // son normal seans kapanışı (yalnız Yahoo ref yoksa kullanılır)
      if (tr?.p > 0 && tt >= qt - 15 * 60e3) out[sym] = { p: tr.p, t: tt, ref }; else if (mid) out[sym] = { p: mid, t: qt, ref };
    }
  }
  return ok ? out : null;
}

