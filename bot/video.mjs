// 🎓 TRADE MOTORU EĞİTİMİ KURALLARI (kaynak 2026-12-06: Çağkan Yapıcı–İlker yayını · Cuma Çevik · Bora Özkent) — yalnız hisse ALIMI (uzun), opsiyon satışı / açığa satış YOK.
// Hepsi ÖNCE ETİKET: her trade defteri fikrine (portfolio.mjs `tb`) etiket düşer, karne etiketli ↔ etiketsiz % getiriyi ayırır.
// Canlı (vkLive): ≥ 20 + 20 sonuç, ≥ 0.5 puan fark, plasebo %95 üstü ve 3 dönemde aynı yön (gate.mjs). Olumsuz kural canlıysa sinyal "ℹ️ bilgi" notu alır, olumlu kural "✅" notu — fikir SİLİNMEZ.
// Saf fonksiyonlar; mumlar artan sırada { ts, open, high, low, close, volume }.
import { macroTags } from "./rejim2.mjs";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { gate, gateOk, circOf, GATE, trialNote, pairBoot, pbTxt, bhSet, pTxt } from "./gate.mjs";

export const VK = { EXT_ATR: 7, RELOCK_D: 5, GAP: -0.05, GAP_D: 3, EARN_BD: 2, DIST_W: 25, DIST_N: 5, DIST_MIN: -0.002, FTD: 0.0125,
  RS_MIN: 80, SEC_TOP: 3, TRAIL_ATR: 3, PX: 3, MCAP_B: 0.3, ADR: 0.02, VOL10: 5e5, LIVE_N: 20, LIVE_GAP: 0.005, RR: 3, ER_N: 20, ER_MIN: 0.3,
  QQ_CHOP: 4, QQ_CHOP_W: 20, LOD_X: 0.5, DRY: 0.7, POP: 1.5, SW_T1: 0.05, SW_T2: 0.11 };   // 🧭 #80 swing/zirve koruma (Gemini promptu, 2 video) — önce ölç
export const VKBF_V = 14;   // geriye dönük sonuç biçimi: 2 = pl/t3 · 3 = eşli bootstrap + rr3/verim · 4 = dönem detayı (d) (eskiyse checksetups yeniden koşturur, canlı saatte bir yeniler)
export const VK_RULES = {
  uzama: "Uzama (50g ort. + 7 ATR)", yenigiris: "Stop sonrası yeniden giriş (5 gün)", gapdown: "Sert gap down sonrası 3 gün",
  bilonce: "Bilançoya ≤ 2 iş günü", dagitim: "Dağıtım günü rejimi (25 günde ≥ 5)", pmi: "Yeni siparişler düşüşte",
  rs80: "RS ≥ 80 (12 ay)", swing: "Swing profili", utha: "Heikin-Ashi + UT Bot + EMA 8/21", fincan: "Fincan-kulp",
  sektorrs: "Güçlü sektör (sektör RS ilk 3)", squeeze: "TTM sıkışma yukarı çözüldü",
  onay2: "Kırılım 2 kapanışla onaylı (20g tepe)", stoch20: "Yavaş Stokastik 20 üstüne döndü (destekte)",
  yatay: "Yatay piyasa (SMA200 eğimi < %1 / 20 gün)", korku: "Korku dönüşü (VIX zirvesinden −%15)",
  rr3: "R:R ≥ 3 (hedef / stop mesafesi)", verim: "Verimlilik oranı ≥ 0,3 (20 gün, Kaufman)",
  macd: "MACD 12/26/9 yukarı kesişim (≤ 3 gün)", alt200: "Fiyat EMA200 altında", emadiz: "EMA 50 > 100 > 200 dizilimi", rsidiv: "RSI pozitif uyumsuzluk (≤ 5 gün)", rsineg: "RSI negatif uyumsuzluk (≤ 5 gün)", ema9: "Tam EMA dizilimi (fiyat > 9 > 50 > 100 > 200)",
  qqqbull: "QQQ boğa (EMA 8/21/50 üstü)", qqqayi: "QQQ ayı (EMA 21 ve 50 altı)", qqqchop: "QQQ testere (20 günde ≥ 4 EMA21 kesişimi)",   // 🧭 #80
  hmmayi: "HMM rejimi: stres (yüksek oynaklık durumu, olasılık ≥ %60)", hmmyatay: "HMM rejimi: geçiş / oynak (olasılık ≥ %60)", hmmboga: "HMM rejimi: sakin (düşük oynaklık, olasılık ≥ %60)",
  hyw: "Kredi spreadi açılıyor (HY OAS 20 günde ≥ +0,5)", hydus: "Kredi spreadi daralıyor (HY OAS 20 günde ≤ −0,3)", hyyuk: "Kredi stresi (HY OAS ≥ %5)", cotkisa: "Kaldıraçlı fonlar S&P vadelide aşırı kısa (3 yılın en alt %10, karşıt)", cotuzun: "Kaldıraçlı fonlar S&P vadelide aşırı uzun (3 yılın en üst %10)", veri: "Büyük veri günü (FOMC kararı / istihdam)", lodx: "Gün dibinden ≥ 0,5 ATR yukarıda (geç giriş)", kuruma: "Geri çekilmede hacim kuruması", patlama: "Kırılımda hacim patlaması",   // 📐 çoklu piyasa spesifikasyonu (12-12) — önce ölç   // BIST'ten (RR3 + SKOR_ER) — önce ölç
};
// ⚡ OTOMATİK CANLI (kullanıcı 12-12, #84: "geçince direkt ekle bana sorma"): kapı + BH + iki ölçüm tutarlılığı geçince onay sorulmaz, ℹ notu kendiliğinden açılır
// #93: VK_AUTO = kullanıcının onayladığı eğitim kuralları (bot/kural.mjs ONAYLI); yeni etiket buraya ancak kullanıcı kararıyla girer, yoksa 🔔 onay bekler
export const VK_AUTO = new Set(["lodx", "hyw", "hydus", "hyyuk", "cotkisa", "cotuzun", "veri", "hmmayi", "hmmyatay", "hmmboga"]);
export const VK_NEG = new Set(["rsineg", "uzama", "yenigiris", "gapdown", "bilonce", "dagitim", "pmi", "yatay", "alt200", "qqqayi", "qqqchop", "lodx", "hyw", "hyyuk", "cotuzun", "veri", "hmmayi", "hmmyatay"]);   // kötü sonuç beklenen (uyarı) · gerisi olumlu (teyit)

const num = v => (typeof v === "number" && isFinite(v) ? v : null);
const dayOf = ts => new Date(ts).toISOString().slice(0, 10);
const sma = (r, n, i) => { if (i + 1 < n) return null; let s = 0; for (let k = i - n + 1; k <= i; k++) s += r[k].close; return s / n; };
const emaArr = (xs, n) => { const k = 2 / (n + 1), o = []; let e = null; for (const x of xs) { e = e == null ? x : x * k + e * (1 - k); o.push(e); } return o; };
const atrArr = (r, n) => { const o = []; let a = null; r.forEach((b, i) => { const pc = i ? r[i - 1].close : b.close, tr = Math.max(b.high - b.low, Math.abs(b.high - pc), Math.abs(b.low - pc)); a = a == null ? tr : (a * (n - 1) + tr) / n; o.push(a); }); return o; };
// Kaufman verimlilik oranı: net yol / toplam yol (1 = dümdüz trend, 0 = gürültü)
export const effRatio = (r, i, n = VK.ER_N) => { if (i < n) return null; let p = 0; for (let k = i - n + 1; k <= i; k++) p += Math.abs(r[k].close - r[k - 1].close); return p > 0 ? Math.abs(r[i].close - r[i - n].close) / p : null; };
export const rrOf = t => (t.entry > t.stop && t.stop > 0 && t.target > t.entry ? (t.target - t.entry) / (t.entry - t.stop) : null);
export const upTo = (rows, d) => { let i = -1; for (let k = 0; k < (rows || []).length; k++) if (dayOf(rows[k].ts) <= d) i = k; return i; };

// 1 · uzama: kapanış 50 günlük ortalamanın ≥ 7 ATR üstünde
export function extended(r, i) { const m = sma(r, 50, i), a = atrArr(r.slice(0, i + 1), 14).at(-1); return m != null && a > 0 && (r[i].close - m) / a >= VK.EXT_ATR; }
// 3 · son 3 seansta ≥ %5 aşağı açılış boşluğu
export function gapDown(r, i) { for (let j = Math.max(1, i - VK.GAP_D + 1); j <= i; j++) if (r[j].open / r[j - 1].close - 1 <= VK.GAP) return true; return false; }
// 5 · dağıtım günü (SPY ≥ %0.2 düşüş + hacim artışı, son 25 gün; sonrasında %5 yükselişle silinir) ve takip günü (dipten 4.+ gün, ≥ %1.25 artış + hacim artışı)
export function distRegime(spy, i) {
  if (!spy || i < VK.DIST_W) return null;
  let dist = 0, lastDist = -1;
  let mx = -Infinity;                                                       // IBD: dağıtım günü, endeks o günün kapanışından %5 yükselince silinir
  for (let j = i; j > i - VK.DIST_W; j--) { const ch = spy[j].close / spy[j - 1].close - 1; if (ch <= VK.DIST_MIN && spy[j].volume > spy[j - 1].volume && !(mx >= spy[j].close * 1.05)) { dist++; if (lastDist < 0) lastDist = j; } mx = Math.max(mx, spy[j].close); }
  let lo = i - VK.DIST_W + 1; for (let j = lo; j <= i; j++) if (spy[j].close < spy[lo].close) lo = j;
  let ftd = false; for (let j = lo + 4; j <= i; j++) { const ch = spy[j].close / spy[j - 1].close - 1; if (ch >= VK.FTD && spy[j].volume > spy[j - 1].volume && j > lastDist) ftd = true; }
  return { dist, ftd, off: dist >= VK.DIST_N && !ftd };
}
// 6 · RS puanı (IBD tarzı: son 3 ay ×2 + 6 · 9 · 12 ay) → evrende yüzdelik 1–99
export function rsScore(r, i) { const b = n => (i - n >= 0 && r[i - n].close > 0 ? r[i].close / r[i - n].close - 1 : null), q = [b(63), b(126), b(189), b(252)]; return q.every(v => v != null) ? 0.4 * q[0] + 0.2 * q[1] + 0.2 * q[2] + 0.2 * q[3] : null; }
export function rsRank(scores) {
  const e = Object.entries(scores).filter(([, v]) => num(v) != null).sort((a, b) => a[1] - b[1]), n = e.length;
  return Object.fromEntries(e.map(([k], j) => [k, n > 1 ? Math.max(1, Math.min(99, Math.round(1 + (98 * j) / (n - 1)))) : 50]));
}
// 7 · swing profili: fiyat ≥ $3 · günlük > %0.01 · piyasa değeri ≥ 300M · 20g ADR > %2 · 10g hacim > 500 bin · EMA 21 ve 50 üstü (float verisi yok → yok sayılır)
export function swingProfile(r, i, mcapB = null) {
  if (i < 50 || !(r[i].close >= VK.PX) || !(r[i].close / r[i - 1].close - 1 > 0.0001) || !(mcapB >= VK.MCAP_B)) return false;
  let adr = 0, v = 0; for (let j = i - 19; j <= i; j++) adr += r[j].high / r[j].low - 1; for (let j = i - 9; j <= i; j++) v += r[j].volume || 0;
  const c = r.slice(0, i + 1).map(b => b.close), e21 = emaArr(c, 21).at(-1), e50 = emaArr(c, 50).at(-1);
  return adr / 20 > VK.ADR && v / 10 > VK.VOL10 && r[i].close > e21 && r[i].close > e50;
}
// 9 · Heikin-Ashi + UT Bot (anahtar 1, ATR 10, kaynak HA kapanış) + EMA 8 > 21 — giriş/stop yine GERÇEK fiyattan
export function heikin(r) { const o = []; r.forEach((b, i) => { const c = (b.open + b.high + b.low + b.close) / 4, op = i ? (o[i - 1].open + o[i - 1].close) / 2 : (b.open + b.close) / 2; o.push({ open: op, close: c }); }); return o; }
export function utBull(r, i, key = 1, n = 10) {
  if (i < n + 2) return false;
  const s = r.slice(0, i + 1), ha = heikin(s).map(x => x.close), at = atrArr(s, n); let st = ha[0];
  for (let j = 1; j < ha.length; j++) { const L = key * at[j], x = ha[j], p = ha[j - 1];
    st = x > st && p > st ? Math.max(st, x - L) : x < st && p < st ? Math.min(st, x + L) : x > st ? x - L : x + L; }
  const h = heikin(s).at(-1), c = s.map(b => b.close);
  return ha.at(-1) > st && h.close > h.open && emaArr(c, 8).at(-1) > emaArr(c, 21).at(-1);
}
// 12 · TTM sıkışma (BIST): BB(20,2) son 5 günde KC(20, 1.5 ATR) içindeydi → bugün dışarı çıktı ve kapanış 20g ortalamanın üstünde (yukarı çözülme)
export function squeezeFire(r, i, look = 5) {
  if (i < 40) return false;
  const at = atrArr(r.slice(0, i + 1), 20), inside = j => { const m = sma(r, 20, j); let v = 0; for (let k = j - 19; k <= j; k++) v += (r[k].close - m) ** 2; return 2 * Math.sqrt(v / 20) < 1.5 * at[j]; };
  if (inside(i)) return false;
  for (let j = i - look; j < i; j++) if (inside(j)) return r[i].close > sma(r, 20, i);
  return false;
}
// 4 KAYNAK (Stockton · Sosnoff, 2026-12-06) — hepsi ÖNCE ETİKET, ileriye bakmaz
// Kırılım 2 kapanış onayı: son iki kapanış önceki 20 günün tepesinin üstünde, üçüncü gün değil (taze, sahte kırılım elenir)
export function twoClose(r, i) {
  if (i < 23) return false; const hi = Math.max(...r.slice(i - 21, i - 1).map(b => b.high));
  return r[i].close > hi && r[i - 1].close > hi && !(r[i - 2].close > hi);
}
// Yavaş Stokastik (12,3): %K son 3 günde 20'nin üstüne döndü ve fiyat 50g ya da 200g ortalamanın −%1…+%3 bandında (destekte dönüş)
export function stochTurn(r, i) {
  if (i < 20) return false;
  const raw = j => { const w = r.slice(j - 11, j + 1), hh = Math.max(...w.map(b => b.high)), ll = Math.min(...w.map(b => b.low)); return hh > ll ? (r[j].close - ll) / (hh - ll) * 100 : 50; };
  const k = j => (raw(j) + raw(j - 1) + raw(j - 2)) / 3; let x = false;
  for (let j = i - 2; j <= i; j++) if (k(j - 1) < 20 && k(j) >= 20) x = true;
  const near = n => { const m = sma(r, n, i); return m != null && r[i].close >= m * 0.99 && r[i].close <= m * 1.03; };
  return x && (near(50) || near(200));
}
// Yatay piyasa: 200g ortalama 20 günde %1'den az değişmiş (trend kuralları yatayda zayıflar — olumsuz)
export function flat200(r, i) { const a = sma(r, 200, i), b = sma(r, 200, i - 20); return a != null && b != null && Math.abs(a / b - 1) < 0.01; }
// Korku dönüşü (Sosnoff "korku ortalamaya döner"): son 10 günde VIX 1 yılın %90'lık değerini aştı ve şimdi o zirveden ≥ %15 aşağıda
export function fearTurn(v, i) {
  if (!v || i < 60) return false;
  const w = v.slice(Math.max(0, i - 251), i + 1).map(b => b.close).sort((a, b) => a - b), p90 = w[Math.floor(0.9 * (w.length - 1))];
  const pk = Math.max(...v.slice(i - 9, i + 1).map(b => b.high || b.close));
  return pk >= p90 && v[i].close <= pk * 0.85;
}
// GÖLGE ÇIKIŞLAR (25 iş günü ufkunda, giriş stopu aynı): r3 hedef 3R · gs giriş günü yukarı boşluksa stop = o günün dibi ·
// mh +1R görüldükten sonra MACD histogramı pozitif tepeden 2 gün üst üste düşerse kapanışta çık. Ufuk dolmadıysa null.
export const SX = { H: 25, KEYS: ["r3", "gs", "mh", "sw8", "sw21", "ls"] };   // ls (#90): stop = min(giriş günü dibi, önceki gün dibi), hedef aynı   // sw8/sw21 (#80): +%5'te %25 sat + stop girişe · +%11'de %25 daha · kalan EMA8 / EMA21 altı GÜNLÜK KAPANIŞTA
export function shadowExits(t, rows) {
  if (t.dir === "P" || !(t.entry > 0) || !(t.stop > 0) || t.stop >= t.entry) return null;
  const i0 = upTo(rows, t.d), jH = i0 + SX.H; if (i0 < 35 || jH >= rows.length) return null;
  const E = t.entry, R = E - t.stop, tg = t.target > E ? t.target : E + 2 * R, f = v => +v.toFixed(4);
  const run = (stop, tgt, exitAt) => { for (let j = i0 + 1; j <= jH; j++) { const b = rows[j];
    if (b.low <= stop) return Math.min(b.open, stop) / E - 1; if (b.high >= tgt) return Math.max(b.open, tgt) / E - 1; if (exitAt && exitAt(j)) return b.close / E - 1; }
    return rows[jH].close / E - 1; };
  const c = rows.slice(0, jH + 1).map(b => b.close), e12 = emaArr(c, 12), e26 = emaArr(c, 26), ln = e12.map((x, k) => x - e26[k]), sg = emaArr(ln, 9), h = ln.map((x, k) => x - sg[k]);
  const g = rows[i0].open > rows[i0 - 1].high ? rows[i0].low : null, lo2 = Math.min(rows[i0].low, rows[i0 - 1].low); let up = false;
  const sw = n => { const e = emaArr(c, n); let left = 1, got = 0, st = t.stop, k = 0;   // kademeli: %25 + %25 + iz
    for (let j = i0 + 1; j <= jH && left > 0; j++) { const b = rows[j];
      if (b.low <= st) { got += left * (Math.min(b.open, st) / E - 1); left = 0; break; }
      if (k === 0 && b.high >= E * (1 + VK.SW_T1)) { got += 0.25 * VK.SW_T1; left -= 0.25; st = E; k = 1; }
      if (k === 1 && b.high >= E * (1 + VK.SW_T2)) { got += 0.25 * VK.SW_T2; left -= 0.25; k = 2; }
      if (b.close < e[j]) { got += left * (b.close / E - 1); left = 0; } }
    return left > 0 ? got + left * (rows[jH].close / E - 1) : got; };
  return { ls: lo2 > 0 && lo2 < E ? f(run(lo2, tg)) : null, sw8: f(sw(8)), sw21: f(sw(21)), r3: f(run(t.stop, E + 3 * R)), gs: g != null && g > t.stop && g < E ? f(run(g, tg)) : null,
    mh: f(run(t.stop, tg, j => { if (rows[j].high >= E + R) up = true; return up && h[j] < h[j - 1] && h[j - 1] < h[j - 2] && h[j - 2] > 0; })) };
}
// GÜVEN KALİBRASYONU (Sosnoff büyük sayılar): motor güveni dilimlere → gerçekleşen isabet / ortalama · güven arttıkça sonuç iyileşmiyorsa puan yanıltıyor
export const CAL_B = [[0, 60], [60, 70], [70, 80], [80, 101]];
// 🧩 GÜVEN SKORU BİLEŞENLERİ (2026-12-08, #11): motorun (core/engine.mjs signals) 10 bileşeni AL yönündeyken ↔ değilken Hisse AL sonucu
// + güven ≥ 70 / ≥ 80 grupları. Aile: 12 sınama → plasebo p + Benjamini-Hochberg. Kalibrasyon: güven 60+ grupları 0–60'tan kötüyse skor "ℹ kalibre değil".
export const COMP = { MA: "MA20 üstü", MACD: "MACD", RSI: "RSI", BB: "Bollinger bölgesi", SRSI: "Stokastik RSI", VOL: "Hacim / OBV", ADX: "ADX", STR: "Supertrend", PA: "Fiyat hareketi", MOM: "Momentum", guven70: "Güven ≥ 70", guven80: "Güven ≥ 80" };
export const compTags = x => [...Object.entries(x.comp || {}).filter(([, d]) => d === "AL").map(([k]) => k), ...(num(x.conf) >= 70 ? ["guven70"] : []), ...(num(x.conf) >= 80 ? ["guven80"] : [])];
export function compSplit(ideas) {
  const ok = (ideas || []).filter(x => x.comp && num(x.ret) != null).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)), circ = circOf(ok.map(x => x.d));
  const agg = xs => (xs.length ? { n: xs.length, avg: +(xs.reduce((s, v) => s + v, 0) / xs.length).toFixed(4), win: +(xs.filter(v => v > 0).length / xs.length).toFixed(3) } : { n: 0, avg: null, win: null });
  const T = ok.map(compTags);
  return Object.fromEntries(Object.keys(COMP).map(k => { const tg = T.map(t => t.includes(k));
    return [k, { y: agg(ok.filter((_, i) => tg[i]).map(x => x.ret)), n: agg(ok.filter((_, i) => !tg[i]).map(x => x.ret)), ...gate(ok.map((x, i) => ({ tag: tg[i], v: x.ret })), 1, GATE.R, 7, circ) }]; }));
}
// 🧮 YENİ GÜVEN SKORU (#23, 2026-12-08): ağırlık = EĞİTİM döneminde (ilk 2/3 tarih) bileşen AL ↔ değil ort farkı · skor = AL olan bileşenlerin ağırlık toplamı.
// Üst grup = eğitim skorlarının üst üçte biri eşiği. Sınama YALNIZ son 1/3'te (en az son 150 gün) (seçim verisi dışı): üst grup ↔ diğerleri, tarih bloğu plasebosu + 3 dönem.
// Kıyas: eski güven ≥ 70 aynı son testte. Tek önceden belirlenmiş sınama (aile yok → BH gerekmez). Canlı skor DEĞİŞMEZ — kanıt + kullanıcı onayı.
// HAFTALIK EŞLİ SINAMA (ortak): her hafta koşullu grup ort ↔ diğerleri ort → eşli blok bootstrap (35 gün = örtüşen 25 işlem günü getirisi) + 3 dönem.
// Fikir yoğunluğu düzensizken (son aylar sık) fikir başına plasebo koşamıyordu. Gösterim (y/n) fikir bazında.
export const wkOf = d => { const t = new Date(d + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7)); return t.toISOString().slice(0, 10); };
const mean = xs => xs.reduce((s, v) => s + v, 0) / xs.length, aggR = xs => (xs.length ? { n: xs.length, avg: +mean(xs).toFixed(4), win: +(xs.filter(v => v > 0).length / xs.length).toFixed(3) } : { n: 0, avg: null, win: null });
export function weekTest(xs, f) {
  const W = {}; for (const x of xs) ((W[wkOf(x.d)] ||= { y: [], n: [] })[f(x) ? "y" : "n"]).push(x.ret);
  const wp = Object.keys(W).sort().flatMap(w => (W[w].y.length && W[w].n.length ? [{ d: w, a: mean(W[w].y), b: mean(W[w].n) }] : [])), pb = pairBoot(wp, GATE.R, 7, 35), q = Math.ceil(wp.length / 3);
  const d = [0, 1, 2].map(i => { const s3 = wp.slice(i * q, (i + 1) * q); return s3.length >= GATE.T3_MIN ? s3.reduce((s, x) => s + x.a - x.b, 0) > 0 : null; });
  return { y: aggR(xs.filter(f).map(x => x.ret)), n: aggR(xs.filter(x => !f(x)).map(x => x.ret)), wk: wp.length, ...(pb ? { p: pb.p, lo: pb.lo, hi: pb.hi } : {}), d, t3: d.includes(null) ? null : d.every(Boolean) };
}
// ORTAM SINAMASI: koşul TARİHE bağlı (o haftadaki tüm fikirler aynı ortamda) → eşli değil: hafta ort getirisi, hafta etiketi (çoğunluk),
// tarih bloğu plasebosu (35 gün) + 3 dönem. sg: +1 koşul iyi beklenir · −1 kötü beklenir. ok = p ≤ 0.05 + 3 dönem.
export function envTest(xs, f, sg = 1) {
  const W = {}; for (const x of xs) (W[wkOf(x.d)] ||= []).push(x);
  const rows = Object.keys(W).sort().map(w => ({ d: w, tag: W[w].filter(f).length * 2 > W[w].length, v: mean(W[w].map(x => x.ret)) })), g = gate(rows, sg, GATE.R, 7, circOf(rows.map(r => r.d)));
  return { y: aggR(xs.filter(f).map(x => x.ret)), n: aggR(xs.filter(x => !f(x)).map(x => x.ret)), wk: rows.length, ...g, ok: !!(Number.isFinite(g.p) && g.p <= 0.05 && g.t3 === true) };
}
// 📅 #24 HİSSE AL AYLIK KARNE + PİYASA ORTAMI (yalnız ölçüm): ay başına n/ort/isabet + aynı tutuş süresinde SPY · SPY 200G üstü ↔ altı · dağıtım temkini var ↔ yok
// · SPY'a göre fazla getiri (tüm dönem ↔ son 150 gün): kayıp piyasadan mı sinyalden mi. Canlı sinyal DEĞİŞMEZ; kanıtlı ortam farkı = filtre ADAYI (onay).
export function moSplit(ideas) {
  const ok = (ideas || []).filter(x => x.d && num(x.ret) != null).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  if (ok.length < 60) return null;
  const M = {}; for (const x of ok) (M[x.d.slice(0, 7)] ||= []).push(x);
  const mo = Object.keys(M).sort().map(m => { const a = M[m], s = a.filter(x => num(x.spyR) != null).map(x => x.spyR); return { m, ...aggR(a.map(x => x.ret)), spy: s.length ? +mean(s).toFixed(4) : null }; });
  const ex = xs => { const v = xs.filter(x => num(x.spyR) != null).map(x => x.ret - x.spyR); return v.length ? +mean(v).toFixed(4) : null; }, lim = new Date(Date.parse(ok.at(-1).d) - 150 * 864e5).toISOString().slice(0, 10);
  const u = ok.filter(x => typeof x.up200 === "boolean"), g = ok.filter(x => Array.isArray(x.vt));
  return { mo, up200: u.length ? envTest(u, x => x.up200) : null, dag: g.length ? envTest(g, x => x.vt.includes("dagitim"), -1) : null, ex: { all: ex(ok), son: ex(ok.filter(x => x.d >= lim)), lim } };
}
export const fmtMo = M => { if (!M) return []; const p = v => (v == null ? "—" : `${v >= 0 ? "+" : "−"}%${Math.abs(v * 100).toFixed(1)}`);
  const t = (s, a, b) => (s ? `${a} ${p(s.y.avg)} (${s.y.n}) ↔ ${b} ${p(s.n.avg)} (${s.n.n})${Number.isFinite(s.p) ? ` · haftalık plasebo p ${s.p < 0.01 ? s.p.toFixed(3) : s.p.toFixed(2)}` : ""}${Array.isArray(s.d) ? ` · dönem ${s.d.map(x => (x == null ? "–" : x ? "✓" : "✗")).join("")}` : ""}${s.ok ? " ✓ kanıtlı" : ""}` : "");
  return [`📅 Hisse AL aylık (geriye dönük · ort · isabet · aynı sürede SPY):`, ...M.mo.slice(-8).map(r => `   ${r.m}: ${r.n} fikir ${p(r.avg)} · isabet %${Math.round(r.win * 100)} · SPY ${p(r.spy)}`),
    `🌡 Piyasa ortamı: ${[t(M.up200, "SPY 200G üstü", "altı"), t(M.dag, "dağıtım temkini var", "yok")].filter(Boolean).join(" · ")}`,
    `   SPY'a göre fazla getiri: tüm dönem ${p(M.ex.all)} · son 150 gün ${p(M.ex.son)} → ${M.ex.son == null ? "ölçülemedi" : M.ex.son < 0 ? "son dönemde sinyal SPY'ın da gerisinde (kayıp yalnız piyasadan değil)" : "son dönem kaybı piyasa kaynaklı (sinyal SPY'ı geçiyor)"} · yalnız ölçüm, canlı sinyal değişmez`]; };
// 🩺 #25 SİNYAL SAĞLIĞI (yalnız ölçüm): fikir günü d'de, ÇIKIŞI d'den önce olmuş (o gün bilinen) son 56 gün fikirlerinin SPY'a göre fazla getirisi
// ortalaması < 0 ve ≥ 20 fikir → "zayıf" etiketi. Beklenti: zayıf dönemde açılan fikir daha kötü (sg −1). Parametre önceden sabit (56 gün, 0, 20) → seçim yok.
// Sınama: tüm örnek tarih bloğu plasebosu + 3 dönem + son 1/3'te aynı yön. Uygulansaydı: elenen sayısı, kalan ort ↔ tümü. Canlı DEĞİŞMEZ (kanıt = öneri, onay).
export const SH = { DAYS: 56, MIN: 20 };
export function healthSplit(ideas) {
  const ok = (ideas || []).filter(x => x.d && num(x.ret) != null).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)), ex = ok.filter(x => x.end && num(x.spyR) != null);
  if (ok.length < 60 || ex.length < SH.MIN) return null;
  for (const x of ok) { const lo = new Date(Date.parse(x.d) - SH.DAYS * 864e5).toISOString().slice(0, 10), v = ex.filter(y => y.end < x.d && y.end >= lo).map(y => y.ret - y.spyR);
    x.shv = v.length >= SH.MIN ? mean(v) : null; }
  const u = ok.filter(x => x.shv != null), f = x => x.shv < 0;
  if (u.length < 60) return null;
  const all = envTest(u, f, -1), te = u.slice(Math.floor(u.length * 2 / 3)), son = { y: aggR(te.filter(f).map(x => x.ret)), n: aggR(te.filter(x => !f(x)).map(x => x.ret)) };
  const kept = u.filter(x => !f(x)).map(x => x.ret);
  return { ...all, son, from: te[0]?.d || null, cut: { n: u.length - kept.length, keep: kept.length ? +mean(kept).toFixed(4) : null, all: +mean(u.map(x => x.ret)).toFixed(4) },
    ok: !!(all.ok && son.y.avg != null && son.n.avg != null && son.y.avg < son.n.avg) };
}
export const fmtSh = S => { if (!S) return []; const p = v => (v == null ? "—" : `${v >= 0 ? "+" : "−"}%${Math.abs(v * 100).toFixed(1)}`);
  return [`🩺 Sinyal sağlığı (son 8 haftada sonuçlanan Hisse AL SPY'ın gerisindeyse "zayıf"): zayıf dönemde ${S.y.n} fikir ${p(S.y.avg)} ↔ sağlıklı ${S.n.n} fikir ${p(S.n.avg)}${Number.isFinite(S.p) ? ` · haftalık plasebo p ${S.p < 0.01 ? S.p.toFixed(3) : S.p.toFixed(2)}` : ""}${Array.isArray(S.d) ? ` · dönem ${S.d.map(x => (x == null ? "–" : x ? "✓" : "✗")).join("")}` : ""} · son test (${S.from} →) ${p(S.son.y.avg)} ↔ ${p(S.son.n.avg)}`,
    `   Uygulansaydı: ${S.cut.n} fikir elenirdi · kalan ort ${p(S.cut.keep)} ↔ tümü ${p(S.cut.all)} → ${S.ok ? "✓ kanıtlı — zayıf dönemde Hisse AL'i ℹ bilgiye indirmek önerilir, canlı değişiklik onayınla" : "kanıt yok — canlı sinyal değişmez"}`]; };
export const CS_KEYS = Object.keys(COMP).filter(k => !k.startsWith("guven"));
export function compScore(ideas) {
  const ok = (ideas || []).filter(x => x.comp && num(x.ret) != null).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  if (ok.length < 60) return null;
  // son test ≥ 150 gün: Hisse AL getirisi 25 işlem günü (≈ 35 takvim) örtüşür → tarih bloğu plasebosu N ≥ 4 × blok ister
  // Sınama birimi HAFTA (her hafta: üst grup ort ↔ diğer ort) — fikir yoğunluğu düzensiz (son aylar sık), fikir başına blok plasebosu koşamıyordu (12-08 canlı: pl yok).
  // Eşli blok bootstrap (35 günlük bloklar = örtüşen 25 işlem günü getirisi): %95 aralığı > 0 + 3 dönemde aynı yön. Son test ≥ 20 hafta;
  // sağlanmazsa 15'er gün geri uzar — kural yalnız tarihe bakar (sonuca değil) → seçim yanlılığı yok; eğitim en az örneğin 1/3'ü kalır.
  const m = xs => xs.reduce((s, v) => s + v, 0) / xs.length;
  const fits = c => new Set(ok.filter(x => x.d >= c).map(x => wkOf(x.d))).size >= 20;
  const c0 = ok[Math.floor(ok.length * 2 / 3)].d, c1 = new Date(Date.parse(ok.at(-1).d) - 150 * 864e5).toISOString().slice(0, 10), back = d => new Date(Date.parse(d) - 15 * 864e5).toISOString().slice(0, 10);
  let cut = c0 < c1 ? c0 : c1;
  for (let k = 0; k < 24 && !fits(cut) && ok.filter(x => x.d < back(cut)).length >= ok.length / 3; k++) cut = back(cut);
  const tr = ok.filter(x => x.d < cut), te = ok.filter(x => x.d >= cut);
  if (tr.length < 30 || te.length < 30) return null;
  const w = Object.fromEntries(CS_KEYS.map(k => { const a = tr.filter(x => x.comp[k] === "AL").map(x => x.ret), b = tr.filter(x => x.comp[k] !== "AL").map(x => x.ret);
    return [k, a.length >= GATE.MIN && b.length >= GATE.MIN ? +(m(a) - m(b)).toFixed(4) : 0]; }));
  const sc = x => CS_KEYS.reduce((s, k) => s + (x.comp[k] === "AL" ? w[k] : 0), 0), ts = tr.map(sc).sort((a, b) => a - b), thr = ts[Math.floor(ts.length * 2 / 3)];
  const yeni = weekTest(te, x => sc(x) >= thr), eski = weekTest(te, x => num(x.conf) >= 70);
  return { cut, tr: tr.length, te: te.length, w, thr: +thr.toFixed(4), yeni, eski, ok: !!(yeni.lo > 0 && yeni.t3 === true && yeni.y.avg > yeni.n.avg) };   // %95 aralığı sıfırın üstünde + 3 dönem
}
// Telegram karnesi + site (panel attr ikizi gibi csTxt — test/parity birebir aynı metin)
export const fmtCs = C => { if (!C) return []; const p = v => (v == null ? "—" : `${v >= 0 ? "+" : "−"}%${Math.abs(v * 100).toFixed(1)}`), y = C.yeni, e = C.eski;
  const pt = s => (Number.isFinite(s?.p) ? ` · p ${s.p < 0.01 ? s.p.toFixed(3) : s.p.toFixed(2)}` : ""), dt = d => (Array.isArray(d) ? ` · dönem ${d.map(x => (x == null ? "–" : x ? "✓" : "✗")).join("")}` : "");
  return [`🧮 Yeni güven skoru (ağırlık ${C.cut} öncesi ${C.tr} fikirde · sınama yalnız son test ${C.te} fikir): üst grup ${y.y.n} ${p(y.y.avg)} ↔ diğer ${p(y.n.avg)}${pt(y)}${dt(y.d)} · eski güven ≥ 70: ${p(e.y.avg)} ↔ ${p(e.n.avg)} → ${C.ok ? "✓ son testte kanıtlı — canlı skor onayınla değişir" : "son testte kanıt yok — canlı skor değişmez"}`,
    `   Ağırlıklar (eğitim): ${Object.entries(C.w).filter(([, v]) => v).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${COMP[k]} ${v >= 0 ? "+" : "−"}${Math.abs(v * 100).toFixed(1)}`).join(" · ")}`]; };
// Güven sayısının yanına ölçülen grup sonucu: grup 0–60'tan (taban) ≥ 0.5 puan iyiyse ✓, değilse ℹ kalibre değil · az örnek → boş
export function confNote(c, cal) {
  const b = (cal || []).find(x => num(c) >= x.lo && num(c) < x.hi), base = (cal || [])[0], P = v => `${v >= 0 ? "+" : "−"}%${Math.abs(v * 100).toFixed(1)}`;
  if (!b || !(b.n >= 100) || b.avg == null || base?.avg == null) return "";
  return b.lo > 0 && b.avg > base.avg + 0.005 ? ` ✓ ölçüldü (bu grup ort ${P(b.avg)})` : ` · ℹ kalibre değil (bu grup geçmişte ort ${P(b.avg)}, isabet %${Math.round(b.win * 100)})`;
}
export function confCalib(items) {
  const ok = (items || []).filter(t => num(t.conf) != null && num(t.ret) != null && t.res && t.res !== "YOK");
  return CAL_B.map(([lo, hi]) => { const a = ok.filter(t => t.conf >= lo && t.conf < hi).map(t => t.ret);
    return { lo, hi, n: a.length, win: a.length ? +(a.filter(x => x > 0).length / a.length).toFixed(3) : null, avg: a.length ? +(a.reduce((s, x) => s + x, 0) / a.length).toFixed(4) : null }; });
}
// ELENEN FİKİR KARNESİ (Tendler günlüğü): kapı (spread / bilanço) tarafından elenen opsiyon fikrinin dayanağı yönünde sonradan ne yaptı — 90 gün
export function elenSum(list, now = Date.now()) {
  const lim = new Date(now - 90 * 864e5).toISOString().slice(0, 10), ok = (list || []).filter(x => x.res && x.res !== "YOK" && num(x.ret) != null && x.d >= lim), by = {};
  for (const x of ok) (by[x.why] ||= []).push(x.ret);
  return { open: (list || []).filter(x => !x.res).length, by: Object.fromEntries(Object.entries(by).map(([k, a]) => [k, { n: a.length, win: +(a.filter(v => v > 0).length / a.length).toFixed(3), avg: +(a.reduce((s, v) => s + v, 0) / a.length).toFixed(4) }])) };
}
// ERKEN UYARI (BIST erken-uyari): piyasa genişliği = evrenin 50g ortalama üstündeki payı · SPY 52 hafta tepesine %3 yakınken
// genişlik < %50 → negatif uyumsuzluk. Yalnız BİLGİ (trade mantığına girmez, yeni mesaj yok) — research/vkbf.mjs SPY 25 gün sonrasıyla ölçer.
export const EW = { NEAR: 0.03, MIN: 0.5, FWD: 25 };
export function breadthAt(list, spy, j) {
  let up = 0, n = 0; for (const [r, i] of list) { const m = sma(r, 50, i); if (m == null) continue; n++; if (r[i].close > m) up++; }
  if (!(j >= 0) || !spy?.[j]) return null;
  const hi = Math.max(...spy.slice(Math.max(0, j - 251), j + 1).map(b => b.high || b.close)), near = spy[j].close >= hi * (1 - EW.NEAR), p = n ? +(up / n).toFixed(3) : null;
  return { p, n, near, ew: near && p != null && p < EW.MIN };
}
// 11 · fincan-kulp: sol dudak → %12–35 derin fincan (≥ 35 gün) → sağ dudak sol dudağın %5 yakınında → 5–25 günlük kulp (≤ %12 geri çekilme, fincanın üst yarısında) → fiyat kulp tepesine %3 yakın
export function cupHandle(r, i) {
  if (i < 120) return false;
  const c = j => r[j].close, a = Math.max(0, i - 260);
  let L = a; for (let j = a; j <= i - 40; j++) if (c(j) > c(L)) L = j;
  let R = -1; for (let j = i - 25; j <= i - 5; j++) if (j > L && (R < 0 || c(j) > c(R))) R = j;
  if (R < 0 || R - L < 35 || c(R) < c(L) * 0.95) return false;
  let B = L; for (let j = L; j <= R; j++) if (c(j) < c(B)) B = j;
  const depth = 1 - c(B) / c(L); if (depth < 0.12 || depth > 0.35) return false;
  let hl = Infinity; for (let j = R; j <= i; j++) hl = Math.min(hl, c(j));
  return hl >= c(R) * 0.88 && hl >= c(B) + 0.5 * (c(L) - c(B)) && c(i) >= c(R) * 0.97;
}
// 12 · yeni siparişler (Census AMTMNO, FRED): son 3 ay ortalaması önceki 3 aydan düşükse "düşüşte"
export function ordersDown(vals) { const v = (vals || []).filter(x => num(x) != null); if (v.length < 6) return null; const a = v.slice(-3), b = v.slice(-6, -3), m = x => x.reduce((s, y) => s + y, 0) / x.length; return m(a) < m(b); }
export function parseFredCsv(txt) { return String(txt || "").trim().split("\n").slice(1).map(l => +l.split(",")[1]).filter(x => isFinite(x)); }

// İş günü farkı (hafta sonu hariç)
const bdays = (a, b) => { let n = 0; const d = new Date(a + "T12:00:00Z"), e = new Date(b + "T12:00:00Z"); while (d < e) { d.setUTCDate(d.getUTCDate() + 1); if (d.getUTCDay() % 6) n++; } return n; };
// Giriş anı etiketleri (tb): ctx = { book, earn: { SYM: "YYYY-MM-DD" }, rs: { SYM: [rs, swing] }, ordersDown }
export function vkEntryTags(t, ctx = {}) {
  if (t.dir === "P") return [];
  const out = [], e = ctx.earn?.[t.sym];
  if (e && e >= t.d && bdays(t.d, e) <= VK.EARN_BD) out.push("bilonce");
  const lim = new Date(Date.parse(t.d + "T12:00:00Z") - VK.RELOCK_D * 864e5).toISOString().slice(0, 10);
  if ((ctx.book || []).some(b => b !== t && b.sym === t.sym && b.res === "STOP" && b.end >= lim && b.stop > 0 && t.entry > b.stop)) out.push("yenigiris");
  const rs = ctx.rs?.[t.sym]; if (rs?.[0] >= VK.RS_MIN) out.push("rs80"); if (rs?.[1]) out.push("swing"); if (rs?.[2]) out.push("sektorrs");
  if (ctx.ordersDown) out.push("pmi");
  if (rrOf(t) >= VK.RR) out.push("rr3");
  return out;
}
// Mum etiketleri (girişin kapanışına kadar olan veriyle — ileriye bakmaz)
export function vkBarTags(t, rows, spy, vix = null, qqq = null, mac = null) {
  if (t.dir === "P") return [];
  const i = upTo(rows, t.d); if (i < 60) return [];
  const out = [];
  if (extended(rows, i)) out.push("uzama");
  if (gapDown(rows, i)) out.push("gapdown");
  if (distRegime(spy, upTo(spy, t.d))?.off) out.push("dagitim");
  if (utBull(rows, i)) out.push("utha");
  if (cupHandle(rows, i)) out.push("fincan");
  if (effRatio(rows, i) >= VK.ER_MIN) out.push("verim");
  if (squeezeFire(rows, i)) out.push("squeeze");
  if (twoClose(rows, i)) out.push("onay2");
  if (stochTurn(rows, i)) out.push("stoch20");
  if (flat200(rows, i)) out.push("yatay");
  if (vix?.length && fearTurn(vix, upTo(vix, t.d))) out.push("korku");
  if (macdUp(rows, i)) out.push("macd");
  { const m = maStack(rows, i); if (m?.below) out.push("alt200"); if (m?.stack) out.push("emadiz"); if (m?.full) out.push("ema9"); }
  if (rsiDiv(rows, i)) out.push("rsidiv"); if (rsiDivNeg(rows, i)) out.push("rsineg");
  if (qqq?.length) { const g = mktGate(qqq, upTo(qqq, t.d)); if (g) out.push({ bull: "qqqbull", bear: "qqqayi", chop: "qqqchop" }[g]); }
  if (lodFar(rows, i)) out.push("lodx");
  if (volDry(rows, i)) out.push("kuruma");
  if (volPop(rows, i)) out.push("patlama");
  if (mac) out.push(...macroTags(mac, t.d));   // #86 makro rejim (yalnız d'den önce bilinen veri)
  return out;
}
// 🧭 #80 SWING / ZİRVE KORUMA (günlük mum, yalnız i'ye kadar veri)
// Piyasa kapısı (QQQ): son 20 günde EMA21 ≥ 4 kez kesildiyse testere · kapanış EMA 8/21/50 üstü boğa · EMA 21 ve 50 altı ayı · arası null
export function mktGate(q, i) {
  if (!q?.length || i < 60) return null;
  const c = q.slice(Math.max(0, i - 300), i + 1).map(b => b.close), n = c.length - 1, e8 = emaArr(c, 8), e21 = emaArr(c, 21), e50 = emaArr(c, 50);
  let x = 0; for (let j = n - VK.QQ_CHOP_W + 1; j <= n; j++) if ((c[j] > e21[j]) !== (c[j - 1] > e21[j - 1])) x++;
  if (x >= VK.QQ_CHOP) return "chop";
  if (c[n] > e8[n] && c[n] > e21[n] && c[n] > e50[n]) return "bull";
  if (c[n] < e21[n] && c[n] < e50[n]) return "bear";
  return null;
}
// LOD uzaklığı: kapanış gün dibinden ≥ 0,5 ATR14 yukarıda → hareketin çoğu olmuş (geç giriş)
export function lodFar(r, i) { if (i < 15) return false; const a = atrArr(r.slice(Math.max(0, i - 60), i + 1), 14).at(-1); return a > 0 && (r[i].close - r[i].low) / a >= VK.LOD_X; }
const vAvg = (r, a, b) => { let s = 0, n = 0; for (let k = Math.max(0, a); k <= b; k++) { s += r[k].volume || 0; n++; } return n ? s / n : 0; };
// hacim kuruması: kırılım öncesi 5 gün ortalama hacmi 50 gün ortalamasının %70'i altında ve fiyat 20 gün tepesinin altında (geri çekilme)
export function volDry(r, i) { if (i < 60) return false; const v5 = vAvg(r, i - 5, i - 1), v50 = vAvg(r, i - 55, i - 6), hh = Math.max(...r.slice(i - 20, i).map(b => b.high));
  return v50 > 0 && v5 < VK.DRY * v50 && r[i - 1].close < hh; }
// hacim patlaması: bugünkü hacim dünün ≥ 1,5 katı ve 50 gün ortalamasının üstünde + kapanış önceki 10 gün tepesinin üstünde (kırılım)
export function volPop(r, i) { if (i < 55) return false; const v = r[i].volume || 0, hh = Math.max(...r.slice(i - 10, i).map(b => b.high));
  return v >= VK.POP * (r[i - 1].volume || Infinity) && v > vAvg(r, i - 50, i - 1) && r[i].close > hh; }
// 📐 SPEC (12-12) — günlük mumda, yalnız i'ye kadar veri
const rsiOf = (c, n = 14) => { const o = new Array(c.length).fill(null); let g = 0, l = 0;
  for (let k = 1; k < c.length; k++) { const d = c[k] - c[k - 1], up = Math.max(d, 0), dn = Math.max(-d, 0);
    if (k <= n) { g += up / n; l += dn / n; if (k === n) o[k] = l ? 100 - 100 / (1 + g / l) : 100; } else { g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; o[k] = l ? 100 - 100 / (1 + g / l) : 100; } }
  return o; };
export function macdUp(r, i, k = 3) {
  if (i < 40) return false;
  const c = r.slice(Math.max(0, i - 250), i + 1).map(b => b.close), e12 = emaArr(c, 12), e26 = emaArr(c, 26), m = c.map((_, j) => e12[j] - e26[j]), sg = emaArr(m, 9), n = c.length - 1;
  if (!(m[n] > sg[n])) return false;
  for (let j = n; j > n - k && j > 0; j--) if (m[j] > sg[j] && m[j - 1] <= sg[j - 1]) return true;
  return false;
}
export function maStack(r, i) {
  if (i < 220) return null;
  const c = r.slice(Math.max(0, i - 600), i + 1).map(b => b.close), n = c.length - 1, e9 = emaArr(c, 9)[n], e50 = emaArr(c, 50)[n], e100 = emaArr(c, 100)[n], e200 = emaArr(c, 200)[n];
  return { below: c[n] < e200, stack: c[n] > e50 && e50 > e100 && e100 > e200, full: c[n] > e9 && e9 > e50 && e50 > e100 && e100 > e200 };
}
// pozitif uyumsuzluk: son w mumda, önceki [i−L, i−w) bölgesinin dibinden DAHA DÜŞÜK dip ama RSI o dipteki RSI'dan YÜKSEK (RSI < 50 bölgesinde)
export function rsiDiv(r, i, w = 5, L = 40) {
  if (i < L + 20) return false;
  const a = Math.max(0, i - 300), c = r.slice(a, i + 1).map(b => b.close), R = rsiOf(c), off = j => j - a;
  let p = -1; for (let j = i - L; j < i - w; j++) if (p < 0 || r[j].low < r[p].low) p = j;
  let q = -1; for (let j = i - w + 1; j <= i; j++) if (q < 0 || r[j].low < r[q].low) q = j;
  const rp = R[off(p)], rq = R[off(q)];
  return rp != null && rq != null && r[q].low < r[p].low && rq > rp && rq < 50 && r[i].close > r[q].low;
}
// #90 negatif uyumsuzluk (aynası): son w mumda önceki bölgenin tepesinden DAHA YÜKSEK tepe ama RSI o tepedeki RSI'dan DÜŞÜK (RSI > 50 bölgesinde) — CALL için uyarı adayı
export function rsiDivNeg(r, i, w = 5, L = 40) {
  if (i < L + 20) return false;
  const a = Math.max(0, i - 300), c = r.slice(a, i + 1).map(b => b.close), R = rsiOf(c), off = j => j - a;
  let p = -1; for (let j = i - L; j < i - w; j++) if (p < 0 || r[j].high > r[p].high) p = j;
  let q = -1; for (let j = i - w + 1; j <= i; j++) if (q < 0 || r[j].high > r[q].high) q = j;
  const rp = R[off(p)], rq = R[off(q)];
  return rp != null && rq != null && r[q].high > r[p].high && rq < rp && rq > 50 && r[i].close < r[q].high;
}
// 📐 BAŞABAŞ + YÜKSELEN DİP İZİ (GÖLGE, ret5): +1R'de stop girişe · sonra son 3 mumun dibine (yalnız yukarı) · +1R sonrası ilk kırmızı Heikin-Ashi kapanışında çık
export function haTrail(t, rows) {
  if (t.dir === "P" || !(t.entry > 0) || !(t.stop > 0) || t.stop >= t.entry || !t.end) return null;
  const R = t.entry - t.stop, j0 = rows.findIndex(b => dayOf(b.ts) > t.d), j1 = upTo(rows, t.end); if (j0 < 2 || j1 < j0) return null;
  const ha = heikin(rows.slice(0, j1 + 1)); let st = t.stop, armed = false;
  for (let j = j0; j <= j1; j++) { const b = rows[j];
    if (b.low <= st) return +((Math.min(b.open, st) / t.entry) - 1).toFixed(4);
    if (!armed && b.high >= t.entry + R) { armed = true; st = Math.max(st, t.entry); }
    if (armed) { if (ha[j].close < ha[j].open) return +(b.close / t.entry - 1).toFixed(4); st = Math.max(st, Math.min(rows[j - 2].low, rows[j - 1].low, b.low)); } }
  return +(rows[j1].close / t.entry - 1).toFixed(4);
}
// 8 · kademeli kâr alma (GÖLGE): %25 +1R'de (stop başa baş) · %25 +2R'de · kalan EMA21 altı kapanışta ya da trade bitiminde
export function scaleOut(t, rows) {
  if (t.dir === "P" || !(t.entry > 0) || !(t.stop > 0) || t.stop >= t.entry || !t.end) return null;
  const R = t.entry - t.stop, j0 = rows.findIndex(b => dayOf(b.ts) > t.d), j1 = upTo(rows, t.end); if (j0 < 0 || j1 < j0) return null;
  const e21 = emaArr(rows.map(b => b.close), 21); let left = 1, got = 0, st = t.stop, stage = 0;
  for (let j = j0; j <= j1 && left > 0; j++) { const b = rows[j];
    if (b.low <= st) { got += left * (st / t.entry - 1); left = 0; break; }
    if (stage === 0 && b.high >= t.entry + R) { got += 0.25 * (R / t.entry); left -= 0.25; st = t.entry; stage = 1; }
    if (stage === 1 && b.high >= t.entry + 2 * R) { got += 0.25 * (2 * R / t.entry); left -= 0.25; stage = 2; }
    if (stage >= 1 && b.close < e21[j]) { got += left * (b.close / t.entry - 1); left = 0; } }
  if (left > 0) got += left * (rows[j1].close / t.entry - 1);
  return +got.toFixed(4);
}
// ATR İZ SÜREN STOP (GÖLGE): girişteki ATR14 × 3 — en yüksekten geri çekilince çık (stop yalnız yukarı) · trade bitiminde kapanış
export function trailOut(t, rows) {
  if (t.dir === "P" || !(t.entry > 0) || !t.end) return null;
  const i0 = upTo(rows, t.d), j1 = upTo(rows, t.end); if (i0 < 15 || j1 <= i0) return null;
  const a = atrArr(rows.slice(0, i0 + 1), 14).at(-1); if (!(a > 0)) return null;
  let hh = t.entry, st = Math.max(t.stop > 0 ? t.stop : 0, t.entry - VK.TRAIL_ATR * a);
  for (let j = i0 + 1; j <= j1; j++) { const b = rows[j];
    if (b.low <= st) return +((Math.min(b.open, st) / t.entry) - 1).toFixed(4);
    hh = Math.max(hh, b.high); st = Math.max(st, hh - VK.TRAIL_ATR * a); }
  return +(rows[j1].close / t.entry - 1).toFixed(4);
}
// Sektör RS: sektör medyan RS puanı → en güçlü SEC_TOP sektör (≥ 5 üye)
export function secTop(scores, secOf, k = VK.SEC_TOP) {
  const g = {}; for (const [s, v] of Object.entries(scores || {})) { const c = secOf(s); if (c && num(v) != null) (g[c] ||= []).push(v); }
  const med = xs => { const a = [...xs].sort((x, y) => x - y); return a[a.length >> 1]; };
  return new Set(Object.entries(g).filter(([, xs]) => xs.length >= 5).map(([c, xs]) => [c, med(xs)]).sort((a, b) => b[1] - a[1]).slice(0, k).map(([c]) => c));
}
// Karne: etiketli ↔ etiketsiz (% getiri) + çıkış gölgeleri (ret3 kademeli kâr · ret4 ATR iz süren stop) · vx: o kayıtta ölçülemeyen kural (geriye dönük)
export function vkSplit(book, D = 180, now = Date.now(), from = "") {
  const ok = (book || []).filter(t => t.vt && t.dir !== "P" && num(t.ret) != null && t.res && t.res !== "YOK" && Date.parse(t.d) >= now - D * 864e5 && t.d > from);
  const agg = xs => (xs.length ? { n: xs.length, avg: +(xs.reduce((s, x) => s + x, 0) / xs.length).toFixed(4), win: +(xs.filter(x => x > 0).length / xs.length).toFixed(3) } : { n: 0, avg: null, win: null });
  const byD = [...ok].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  const split = Object.fromEntries(Object.keys(VK_RULES).map(k => { const e = ok.filter(t => !(t.vx || []).includes(k));
    return [k, { y: agg(e.filter(t => t.vt.includes(k)).map(t => t.ret)), n: agg(e.filter(t => !t.vt.includes(k)).map(t => t.ret)),
      ...((rw => gate(rw.map(t => ({ tag: t.vt.includes(k), v: t.ret })), VK_NEG.has(k) ? -1 : 1, GATE.R, 7, circOf(rw.map(t => t.d))))(byD.filter(t => !(t.vx || []).includes(k)))) }]; }));   // tarih bloğu plasebosu
  const so = ok.filter(t => num(t.ret3) != null), tr = ok.filter(t => num(t.ret4) != null), hb = ok.filter(t => num(t.ret5) != null);
  const sx = Object.fromEntries(SX.KEYS.map(k => { const a = ok.filter(t => num(t.sx?.[k]) != null); return [k, a.length ? { n: a.length, base: agg(a.map(t => t.ret)).avg, alt: agg(a.map(t => t.sx[k])).avg, pb: pairBoot(a.map(t => ({ d: t.d, a: t.sx[k], b: t.ret }))) } : null]; }));
  return { split, sx, so: so.length ? { n: so.length, base: agg(so.map(t => t.ret)).avg, alt: agg(so.map(t => t.ret3)).avg, pb: pairBoot(so.map(t => ({ d: t.d, a: t.ret3, b: t.ret }))) } : null,
    hb: hb.length ? { n: hb.length, base: agg(hb.map(t => t.ret)).avg, alt: agg(hb.map(t => t.ret5)).avg, pb: pairBoot(hb.map(t => ({ d: t.d, a: t.ret5, b: t.ret }))) } : null,
    tr: tr.length ? { n: tr.length, base: agg(tr.map(t => t.ret)).avg, alt: agg(tr.map(t => t.ret4)).avg, pb: pairBoot(tr.map(t => ({ d: t.d, a: t.ret4, b: t.ret }))) } : null };
}
// Geriye dönük ölçüm (research/vkbf.mjs, abd_vkbf.json) + canlı karne: n toplanır, ortalama/isabet ağırlıklı
export const VKBF_FILE = "abd_vkbf.json";
// Yükleme zamanı: yüklü değilse (gün işareti olsa bile) saatte bir · yüklüyse günde bir tazele. Kök (2026-12-06): başarısız yükleme günü işaretleyince gün boyu denenmedi
export const vkBfDue = (st, today, now) => (!st?.vkBf?.split || !(st.vkBf.v >= VKBF_V) || st.vkBfD !== today) && now - (st?.vkBfTry || 0) > 3600e3;   // v1 (kapı alanı yok) → yenisi yazılana dek saatte bir
const mAgg = (a, b) => { const n = (a?.n || 0) + (b?.n || 0), w = (x, k) => (x?.n && num(x[k]) != null ? x[k] * x.n : 0);
  return n ? { n, avg: +((w(a, "avg") + w(b, "avg")) / n).toFixed(4), win: +((w(a, "win") + w(b, "win")) / n).toFixed(3) } : { n: 0, avg: null, win: null }; };
const mSh = (a, b) => { const n = (a?.n || 0) + (b?.n || 0), w = (x, k) => (x?.n && num(x[k]) != null ? x[k] * x.n : 0);
  return n ? { n, base: +((w(a, "base") + w(b, "base")) / n).toFixed(4), alt: +((w(a, "alt") + w(b, "alt")) / n).toFixed(4), pb: b?.pb ?? a?.pb ?? null } : null; };   // eşli bootstrap: büyük örnek (geriye dönük) öncelikli
export function vkMerge(K, bf) {
  if (!bf?.split) return K;
  const g = (k, f) => bf.split[k]?.[f] ?? K.split?.[k]?.[f] ?? null;
  const g1 = (k, f) => (bf.split[k] ? bf.split[k][f] ?? null : K.split?.[k]?.[f] ?? null);   // p / dönem: plaseboyla AYNI örnekten (eski geriye dönük dosyada yoksa boş → düzeltme geçmez, karışık örnek yok)                  // plasebo / 3 dönem: büyük örnek (geriye dönük) öncelikli
  return { split: Object.fromEntries(Object.keys(VK_RULES).map(k => [k, { y: mAgg(K.split?.[k]?.y, bf.split[k]?.y), n: mAgg(K.split?.[k]?.n, bf.split[k]?.n), pl: g(k, "pl"), t3: g(k, "t3"), d: g1(k, "d"), p: g1(k, "p") }])),
    ...(bf.comp ? { comp: bf.comp } : {}), ...(bf.cs ? { cs: bf.cs } : {}), ...(bf.mo ? { mo: bf.mo } : {}), ...(bf.sh ? { sh: bf.sh } : {}), so: mSh(K.so, bf.so), tr: mSh(K.tr, bf.tr), sx: Object.fromEntries(SX.KEYS.map(k => [k, mSh(K.sx?.[k], bf.sx?.[k])])), bf: { d: bf.d, n: bf.n, from: bf.from, to: bf.to, ...(bf.ew ? { ew: bf.ew } : {}), ...(bf.cov ? { cov: bf.cov } : {}) } };
}
// ↕ Beklenenin tersi: yeterli örnekte ölçülen yön kuralın beklenen yönüne ters → canlıya girmez (kapı zaten yalnız beklenen yönde açar).
// Örneğin içinden ters kurala çevrilmez (aşırı uydurma); yalnız görünür işaret — ileri veride izlenir.
export const vkRev = split => Object.entries(split || {}).filter(([k, s]) => s?.y?.n >= VK.LIVE_N && s?.n?.n >= VK.LIVE_N && s.y.avg != null && s.n.avg != null && (VK_NEG.has(k) ? s.y.avg > s.n.avg : s.y.avg < s.n.avg)).map(([k]) => k);
export const perTxt = d => (Array.isArray(d) ? ` · dönem ${d.map(x => (x == null ? "–" : x ? "✓" : "✗")).join("")}` : "");
export function vkLive(split) {
  const B = bhSet(split);   // çoklu deneme düzeltmesi (aile: tüm eğitim kuralları)
  const L = new Set();
  for (const [k, s] of Object.entries(split || {})) if (s?.y?.n >= VK.LIVE_N && s?.n?.n >= VK.LIVE_N && (VK_NEG.has(k) ? s.y.avg < s.n.avg - VK.LIVE_GAP : s.y.avg > s.n.avg + VK.LIVE_GAP) && gateOk(s, VK_NEG.has(k) ? s.n.avg - s.y.avg : s.y.avg - s.n.avg) && B.has(k)) L.add(k);
  return L;
}
// Canlı kural notu (sinyal mesajına): ℹ️ uyarı / ✅ teyit — yalnız karnede kanıtlanmış kurallar
export const vkNote = (tags, live) => tags.filter(k => live.has(k)).map(k => `${VK_NEG.has(k) ? "ℹ️" : "✅"} ${VK_RULES[k]}`).join(" · ");
// 🔁 İKİ ÖLÇÜM TUTARLILIĞI (2026-12-08): geriye dönük sonuç koşudan koşuya yön değiştirirse (veri oynaklığı) kural canlıya girmez / sorulmaz.
// Onay (ruleOn) silinmez: iki ardışık koşu aynı yönü gösterince kendiliğinden geri gelir. Yalnız canlı veriyle (geriye dönük yokken) uygulanmaz.
export const bfDir = bf => Object.fromEntries(Object.entries(bf?.split || {}).filter(([, s]) => s?.y?.avg != null && s?.n?.avg != null).map(([k, s]) => [k, Math.sign(s.y.avg - s.n.avg)]));
export const bfKey = bf => (bf ? `${bf.d}|${bf.n}|${bf.v}` : "");
export const vkStable = (raw, cur, prev) => (cur?.split ? new Set([...raw].filter(k => { const a = bfDir(cur)[k]; return a != null && a !== 0 && a === prev?.dir?.[k]; })) : new Set(raw));
export function fmtVkKarne(K, live = new Set(), M = null) {
  const BH = bhSet(K?.split);
  const p = v => (v == null ? "—" : `${v >= 0 ? "+" : "−"}%${Math.abs(v * 100).toFixed(1)}`);
  return ["🎓 TRADE MOTORU EĞİTİMİ KURALLARI (hisse fikirleri · etiketli ↔ etiketsiz)", K?.split ? trialNote(K.split) : null, K?.wait?.length ? `⏸ Kararlılık: kanıt art arda iki ölçümde aynı yönde değil (aynı geçmiş veri — bağımsız kanıt değil; bağımsız kanıt = onaydan sonraki canlı sonuçlar) — tutarlı olunca sorulur / canlı olur, onayın silinmez: ${K.wait.map(k => VK_RULES[k] || k).join(" · ")}` : null, K?.bf ? `🔁 Geriye dönük ${K.bf.n} Hisse AL fikri dahil (${K.bf.from} → ${K.bf.to}, ileriye bakmadan)` : null, ...Object.entries(VK_RULES).map(([k, lab]) => {
    const s = K?.split?.[k] || { y: { n: 0 }, n: { n: 0 } };
    return `${live.has(k) ? "✅" : (K?.wait || []).includes(k) ? "⏸" : "ℹ️"} ${lab}: ${s.y.n} fikir ${p(s.y.avg)} ↔ ${s.n.n} fikir ${p(s.n.avg)}${pTxt(s, BH.has(k))}${perTxt(s.d)}${(K?.rev || []).includes(k) ? " · ↕ beklenenin tersi" : ""}`;
  }), ...(K?.comp ? ((B2) => [`🧩 Güven skoru bileşenleri (geriye dönük Hisse AL · bileşen AL yönünde ↔ değil · ${trialNote(K.comp).replace(/^📒 /, "")})`,
    ...Object.entries(COMP).map(([k, lab]) => { const s = K.comp[k]; return s?.y?.n ? `${B2.has(k) ? "✓" : s.y.avg != null && s.n.avg != null && s.y.avg < s.n.avg ? "↕" : "ℹ️"} ${lab}: ${s.y.n} ${p(s.y.avg)} ↔ ${s.n.n} ${p(s.n.avg)}${pTxt(s, B2.has(k))}${perTxt(s.d)}` : null; }).filter(Boolean)])(bhSet(K.comp)) : []), ...fmtCs(K?.cs), ...fmtMo(K?.mo), ...fmtSh(K?.sh), K?.so ? `📐 Kademeli kâr alma (gölge): ${K.so.n} fikir · mevcut çıkış ${p(K.so.base)} ↔ kademeli ${p(K.so.alt)}${pbTxt(K.so.pb, p)}` : "📐 Kademeli kâr alma (gölge): sonuç bekleniyor",
  K?.tr ? `🪜 ATR iz süren stop (3 ATR, gölge): ${K.tr.n} fikir · mevcut çıkış ${p(K.tr.base)} ↔ iz süren ${p(K.tr.alt)}${pbTxt(K.tr.pb, p)}` : null,
  ...[["bf", "geriye dönük"], ["lv", "canlı"]].map(([k, l]) => { const a = M?.calib?.[k]?.filter(x => x.n); return a?.length ? `🎚️ Güven kalibrasyonu (${l}): ${a.map(x => `${x.lo}–${Math.min(100, x.hi - 1)} ${x.n} · %${Math.round(x.win * 100)} · ${p(x.avg)}`).join(" | ")}` : null; }),
  M?.elen?.by && Object.keys(M.elen.by).length ? `📓 Elenen opsiyon fikirleri (dayanak yönünde, 90 gün): ${Object.entries(M.elen.by).map(([k, x]) => `${k} ${x.n} · %${Math.round(x.win * 100)} · ${p(x.avg)}`).join(" · ")}` : null,
  ...[["r3", "🎯 3R hedef"], ["gs", "🕳️ Gap dibi stop"], ["mh", "📉 MACD zayıflama çıkışı"], ["sw8", "🪜 %25+%25 başabaş + EMA8 izi"], ["sw21", "🪜 %25+%25 başabaş + EMA21 izi"], ["ls", "🛑 Giriş/önceki gün dibi stop"]].map(([k, l]) => (K?.sx?.[k] ? `${l} (gölge): ${K.sx[k].n} fikir · mevcut ${p(K.sx[k].base)} ↔ ${p(K.sx[k].alt)}${pbTxt(K.sx[k].pb, p)}` : null)),
  K?.reg ? `📉 SPY dağıtım günü (25 gün): ${K.reg.dist}${K.reg.ftd ? " · takip günü geldi" : ""}${K.reg.off ? (live.has("dagitim") ? " · temkin" : " · eşik üstü (ℹ ölçümde kenar yok — karara girmez)") : ""}` : null,
  "✅ canlı (not düşer, fikir silinmez) · ℹ️ ölçülüyor (≥ 20 + 20 sonuç, ≥ 0.5 puan fark, plasebo %95 üstü, 3 dönemde aynı yön, çoklu deneme düzeltmesi) · p ✓ = düzeltmeyi geçti · dönem ✓✗✓ = üç zaman diliminde beklenen yön tuttu mu · 🧩 ✓ bileşen kanıtlı katkı · ↕ ters katkı · ↕ beklenenin tersi = canlıya girmez, ters kurala çevrilmez · yalnız ALIM"].filter(Boolean).join("\n");
}
// RS + swing haritası süreçler arası (RUNNER_TEMP) — tarama yazar, tb okur
const RS_FILE = join(process.env.RUNNER_TEMP || tmpdir(), "eagle_rs.json");
export const writeRS = m => { try { writeFileSync(RS_FILE, JSON.stringify(m)); } catch {} };
export const readRS = () => { try { return JSON.parse(readFileSync(RS_FILE, "utf8")); } catch { return {}; } };

// 10 · SAYI DENETÇİSİ (yayın öncesi, ara denetçi): NaN/sonsuz değer · bantta sıfır/eksi fiyat · günlük değişim > %80 · endeks fiyatı bozuk
export function numAudit(snap) {
  const bad = [], walk = (o, p, d) => {
    if (o == null || d > 7) return;
    if (typeof o === "number") { if (!isFinite(o)) bad.push(p); return; }
    if (Array.isArray(o)) { for (const v of o.slice(0, 500)) walk(v, p, d + 1); return; }
    if (typeof o === "object") for (const [k, v] of Object.entries(o)) walk(v, p ? `${p}.${k}` : k, d + 1);
  };
  walk(snap?.market, "market", 0);
  for (const x of snap?.tape || []) { if (!(x.p > 0)) bad.push(`bant ${x.s}`); else if (Math.abs(x.c || 0) > 0.8) bad.push(`bant ${x.s} değişim`); }
  for (const x of snap?.market?.ixq || []) if (x.p != null && !(x.p > 0)) bad.push(`endeks ${x.k}`);
  return [...new Set(bad)].slice(0, 20);
}
