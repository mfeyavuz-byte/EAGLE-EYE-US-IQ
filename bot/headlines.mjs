// 📰 CİDDİ HABER AKIŞI — FT · WSJ · Bloomberg · BBC herkese açık RSS başlıkları (yalnız başlık + bağlantı, metin kopyalanmaz).
// Bilgi amaçlı: motor kararına GİRMEZ (ölçülmedi; haber duygusu araştırması research/news.mjs). Duygu puanı bot/news.mjs sözlüğüyle,
// büyük şirket adları → sembol (site hisse sayfasına bağlanır). Saf ayrıştırma + tek ağ fonksiyonu.
import { headlineScore } from "./news.mjs";

export const FEEDS = [
  ["FT", "https://www.ft.com/markets?format=rss"],
  ["WSJ", "https://feeds.content.dowjones.io/public/rss/RSSMarketsMain"],
  ["Bloomberg", "https://feeds.bloomberg.com/markets/news.rss"],
  ["BBC", "https://feeds.bbci.co.uk/news/business/rss.xml"],
];
const NAMES = { Apple: "AAPL", Microsoft: "MSFT", Nvidia: "NVDA", Amazon: "AMZN", Alphabet: "GOOGL", Google: "GOOGL", Meta: "META", Tesla: "TSLA",
  Broadcom: "AVGO", Berkshire: "BRK.B", JPMorgan: "JPM", "Goldman Sachs": "GS", "Morgan Stanley": "MS", "Bank of America": "BAC", Citigroup: "C",
  "Wells Fargo": "WFC", Netflix: "NFLX", Oracle: "ORCL", Intel: "INTC", AMD: "AMD", Micron: "MU", Salesforce: "CRM", Adobe: "ADBE", Palantir: "PLTR",
  Walmart: "WMT", Costco: "COST", "Exxon": "XOM", Chevron: "CVX", Boeing: "BA", Pfizer: "PFE", "Eli Lilly": "LLY", "Novo Nordisk": "NVO", UnitedHealth: "UNH",
  Disney: "DIS", Nike: "NKE", Starbucks: "SBUX", "McDonald's": "MCD", Visa: "V", Mastercard: "MA", PayPal: "PYPL", Uber: "UBER", Coinbase: "COIN",
  MicroStrategy: "MSTR", Qualcomm: "QCOM", "Taiwan Semiconductor": "TSM", TSMC: "TSM", "Super Micro": "SMCI", CoreWeave: "CRWV", OpenAI: null, Anthropic: null };
const NRE = new RegExp(`\\b(${Object.keys(NAMES).filter(k => NAMES[k]).map(k => k.replace(/[.'&]/g, m => "\\" + m)).join("|")})\\b`, "g");

const dec = s => String(s || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"')
  .replace(/&#39;|&#x27;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
const tag = (x, t) => { const m = x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)); return m ? dec(m[1]) : ""; };

// RSS metni → [{ src, t, u, ts }]
export function parseRss(xml, src) {
  const out = [];
  for (const m of String(xml || "").matchAll(/<item[\s>][\s\S]*?<\/item>/g)) {
    const t = tag(m[0], "title"), u = tag(m[0], "link") || (m[0].match(/<guid[^>]*>(https?:[^<]+)</)?.[1] ?? ""), ts = Date.parse(tag(m[0], "pubDate") || tag(m[0], "dc:date"));
    if (t && /^https?:\/\//.test(u) && ts > 0) out.push({ src, t: t.slice(0, 220), u, ts });
  }
  return out;
}
// Birleştir: son 36 saat, aynı başlık bir kez, yeniden eskiye, en çok n; sembol + duygu
export function mergeHeadlines(lists, now = Date.now(), n = 40) {
  const seen = new Set(), all = lists.flat().filter(x => x.ts <= now + 600e3 && now - x.ts < 36 * 3600e3).sort((a, b) => b.ts - a.ts), out = [];
  for (const x of all) {
    const k = x.t.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 60); if (seen.has(k)) continue; seen.add(k);
    const sy = [...new Set([...x.t.matchAll(NRE)].map(m => NAMES[m[1]]))], s = headlineScore(x.t);
    out.push({ ...x, sy, s: s ? +s.toFixed(2) : 0 }); if (out.length >= n) break;
  }
  return out;
}
export async function fetchHeadlines(now = Date.now()) {
  const lists = await Promise.all(FEEDS.map(([src, url]) => fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; EagleEyeBot/1.0)" }, redirect: "follow", signal: AbortSignal.timeout(12e3) })
    .then(r => (r.ok ? r.text() : "")).then(x => parseRss(x, src)).catch(() => [])));
  return { ok: lists.filter(l => l.length).length, items: mergeHeadlines(lists, now) };
}
