// 🛡 KANITA DAYALI AI KORUMA (#96, 2026-12-14; BIST bot/kanit.mjs karşılığı) — Claude yorumu yalnız uygulamanın DOĞRULADIĞI kanıt paketinden.
// Sıfır halüsinasyon garantisi DEĞİLDİR: kod sayı / yüzde / tarih / saat / sembol / kanıt kimliği eşleşmesini ve biçimi denetler; cümlenin
// ANLAMINI denetleyemez → geçen metin "kaynakla eşleşti" diye etiketlenir, hiçbir zaman "doğrulandı" denmez.
// Sabit kurallar: bu modül yalnız METİN döndürür (emir / pozisyon / fiyat / risk alanına yazmaz) · doğrulama düşerse AI'a tekrar sorulmaz,
// güvenli yanıt döner · teknik neden günlüğe yazılır (anahtar / kişisel veri ayıklanır) · yaş sınırı çağırandan gelir, burada sayı uydurulmaz.
export const GUVENLI = "⚠ Veri doğrulanamadı — AI yorumu gösterilmiyor (sinyal/öneri yok).";
export const ESLESTI = "AI açıklaması · sayı/sembol/tarih kanıt paketiyle eşleşti; yorumun anlamı doğrulanmadı";
// Veri yaşı sınırı: run.mjs dataHealth() seans içinde canlı fiyatı 30 dk'dan eskiyse bayat sayar (medyan kuralı). Tek kaynak burası; dataHealth
// aynı sabiti kullanır. Seans dışı için projede yaş kuralı YOK → çağıran null verir → AI yorumu gösterilmez (sayı uydurulmaz).
export const CANLI_YAS_DK = 30;
// Açık tazelik kuralı: seans içi 30 dk; seans dışında çağıran son kapanış zamanını verirse fiyat en çok kapanıştan 30 dk önceki olabilir (sayı uydurulmaz).
export function maxYasKurali({ seansAcik = false, simdi = Date.now(), sonKapanisMs = null } = {}) {
  if (seansAcik) return CANLI_YAS_DK * 60e3;
  if (sonKapanisMs > 0 && simdi >= sonKapanisMs) return Math.max(CANLI_YAS_DK * 60e3, simdi - sonKapanisMs + CANLI_YAS_DK * 60e3);
  return null;
}

const ID = /^[A-Za-z0-9_.:-]{1,48}$/, SYM = /^[A-Z0-9][A-Z0-9._^=-]{0,14}$/;
const SINYAL = new Set(["AL", "SAT", "TUT", "NÖTR", "BEKLE"]);
// Sembol sayılmayan büyük harfli terimler (gösterge / birim / kurum adı). Listede olmayan büyük harfli kelime ancak alıntılanan
// kanıtın sembolü ya da metin değeriyse geçer → uydurma sembol güvenli tarafta reddedilir.
const TERIM = new Set(["RSI", "ATR", "ADX", "MACD", "OBV", "EMA", "SMA", "MA", "VWAP", "RS", "RR", "AI", "ABD", "USD", "ETF", "EPS", "FK", "DD", "IV", "HV", "NYSE", "NASDAQ", "FED", "R"]);
// Yönlendirme / kesinlik dili: AI emir veya bağımsız öneri üretmez, yalnız mevcut motorun sonucunu açıklar.
const YONLENDIRME = /(?<!\p{L})(alın(ız)?|satın|alınmalı\p{L}*|satılmalı\p{L}*|almalı\p{L}*|satmalı\p{L}*|önerir\p{L}*|tavsiye\p{L}*|kesin\p{L}*|garanti\p{L}*|hedef fiyat\p{L}*|emir\p{L}*|pozisyon (aç|büyüt|kapat)\p{L}*|buy|sell)(?!\p{L})/iu;

// Günlük için: anahtar / jeton / uzun gizli dizi ayıklanır, kısaltılır.
export const temiz = s => String(s ?? "").replace(/(sk-[\w-]+|xai-[\w-]+|AIza[\w-]+|gh[pousr]_[\w]+|Bearer\s+\S+)/g, "***").replace(/\s+/g, " ").slice(0, 200);
export function kayit(etiket, hatalar) { console.error(`[ai-koruma] ${temiz(etiket)}: ${temiz([].concat(hatalar).join(" · "))}`); }

// Kanıt öğesi: { id, sembol, piyasa, alan, deger, birim, kaynak, ts (verinin zamanı), guncel (son güncellenme), etiket? }
// Dönüş: { ok:true, paket } | { ok:false, hatalar[] }. Eksik, bayat, çelişkili, bozuk ya da kaynağı belirsiz tek öğe tüm paketi düşürür.
export function paketKur(ogeler, { simdi = Date.now(), maxYasMs = null, bayat = null, piyasa } = {}) {
  const h = [], ids = new Set(), kv = new Map(), paket = [];
  if (bayat) h.push("veri bayat: " + temiz(bayat));
  if (!(maxYasMs > 0)) h.push("veri yaşı sınırı tanımlı değil (bu koşul için proje ayarı yok)");
  if (!Array.isArray(ogeler) || !ogeler.length) h.push("kanıt yok");
  for (const o of Array.isArray(ogeler) ? ogeler : []) {
    if (!o || typeof o !== "object") { h.push("bozuk kanıt öğesi"); continue; }
    const n = String(o.id ?? "?").slice(0, 48), d = o.deger;
    if (!ID.test(String(o.id ?? ""))) h.push(`kimlik geçersiz: ${n}`); else if (ids.has(o.id)) h.push(`kimlik tekrarı: ${n}`);
    if (!SYM.test(String(o.sembol ?? ""))) h.push(`sembol geçersiz: ${n}`);
    if (!piyasa || o.piyasa !== piyasa) h.push(`piyasa uyuşmuyor: ${n}`);
    if (!o.alan || typeof o.alan !== "string") h.push(`alan adı yok: ${n}`);
    if (!(typeof d === "number" ? Number.isFinite(d) : typeof d === "string" && d.trim() && d.length <= 200)) h.push(`değer eksik/bozuk: ${n}`);
    if (typeof o.birim !== "string") h.push(`birim yok: ${n}`);
    if (!o.kaynak || typeof o.kaynak !== "string") h.push(`kaynak belirsiz: ${n}`);
    if (!Number.isFinite(o.ts) || !Number.isFinite(o.guncel)) h.push(`zaman damgası yok: ${n}`);
    else if (o.ts > simdi || o.guncel > simdi) h.push(`zaman damgası gelecekte: ${n}`);
    else if (o.guncel < o.ts) h.push(`güncellenme zamanı veriden eski: ${n}`);
    else if (maxYasMs > 0 && simdi - o.ts > maxYasMs) h.push(`bayat: ${n} ${Math.round((simdi - o.ts) / 6e4)} dk önce`);
    const k = o.sembol + "|" + o.alan;
    if (kv.has(k) && kv.get(k) !== d) h.push(`çelişkili veri: ${k}`);
    kv.set(k, d); ids.add(o.id); paket.push(Object.freeze({ ...o }));
  }
  return h.length ? { ok: false, hatalar: [...new Set(h)] } : { ok: true, paket: Object.freeze(paket) };
}

// Modele giden istem: görev + kurallar + çıktı şeması + kanıt paketi (yalnız gösterim alanları; zaman yerel saatle).
export function istem(paket, gorev, tz, enCok = 8) {
  const z = t => new Date(t).toLocaleString("sv-SE", { timeZone: tz }).slice(0, 16);
  return [gorev,
    "KURALLAR: Yalnız aşağıdaki KANIT PAKETİ'ndeki bilgileri kullan. Her iddiayı en az bir kanıt kimliğine bağla. Pakette olmayan sayı, yüzde, tarih, saat veya sembol yazma;",
    "sayıları paketteki değerle aynı yaz. Al/sat önerisi, hedef fiyat, kesinlik ya da garanti ifadesi, emir veya pozisyon önerisi yazma; yalnız mevcut motorun sonucunu açıkla.",
    `ÇIKTI: yalnız JSON, başka metin yok: {"iddialar":[{"metin":"kısa Türkçe cümle","kanit":["kimlik"]}]} (en çok ${enCok} iddia).`,
    "KANIT PAKETİ: " + JSON.stringify(paket.map(o => ({ id: o.id, sembol: o.sembol, alan: o.alan, deger: o.deger, birim: o.birim, kaynak: o.kaynak, zaman: z(o.ts) })))].join("\n");
}

// Metindeki sayı → olası değerler ("2,1" · "2.1" · "1.234,5" · "1,234.5"); ondalık hane sayısı yuvarlama toleransını belirler.
function sayiAday(s) {
  const t = s.replace("−", "-"), out = [];
  const ekle = (v, dec) => { if (Number.isFinite(v)) out.push({ v, tol: 0.5 * 10 ** -dec + 1e-9, isaret: t.startsWith("-") }); };
  if (/^-?\d+$/.test(t)) ekle(+t, 0);
  else if (t.includes(",") && t.includes(".")) { const dec = t.lastIndexOf(".") > t.lastIndexOf(",") ? "." : ",", n = t.split(dec === "." ? "," : ".").join("").replace(dec, ".");
    ekle(+n, (n.split(".")[1] || "").length); }
  else { const sep = t.includes(",") ? "," : "."; const p = t.split(sep);
    if (p.length === 2) ekle(+(p[0] + "." + p[1]), p[1].length);
    if (p.slice(1).every(x => x.length === 3)) ekle(+p.join(""), 0); }   // binlik ayırıcı yorumu
  return out;
}
const sayilar = d => typeof d === "number" ? [d] : (String(d).match(/-?\d+(?:[.,]\d+)?/g) || []).flatMap(x => sayiAday(x).map(a => a.v));

// AI çıktısını şemaya ve kanıt paketine göre denetle. Dönüş: { ok:true, iddialar:[{metin,kanit}] } | { ok:false, hatalar[] }
export function ciktiDogrula(ham, paket, { tz, enCok = 8 } = {}) {   // enCok: biçim sınırı (sinyal sayısı × 2), piyasa eşiği değil
  if (typeof ham !== "string" || !ham.trim()) return { ok: false, hatalar: ["model çıktısı yok"] };
  let t = ham.trim(); const f = t.match(/^```(?:json)?\s*\n([\s\S]*?)\n?```$/); if (f) t = f[1].trim();
  let j; try { j = JSON.parse(t); } catch { return { ok: false, hatalar: ["çıktı JSON değil (beklenmeyen biçim)"] }; }
  if (!j || typeof j !== "object" || Array.isArray(j) || Object.keys(j).join() !== "iddialar" || !Array.isArray(j.iddialar)) return { ok: false, hatalar: ["şema dışı çıktı: yalnız {iddialar:[…]} beklenir"] };
  if (!j.iddialar.length || j.iddialar.length > enCok) return { ok: false, hatalar: [`iddia sayısı şema dışı: ${j.iddialar.length}`] };
  const byId = new Map(paket.map(o => [o.id, o])), h = [], gun = ts => new Date(ts).toLocaleDateString("en-CA", { timeZone: tz }), saat = ts => new Date(ts).toLocaleTimeString("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit" });
  j.iddialar.forEach((c, i) => {
    const e = `iddia ${i + 1}`;
    if (!c || typeof c !== "object" || Object.keys(c).sort().join() !== "kanit,metin") return h.push(`${e}: şema dışı alan`);
    if (typeof c.metin !== "string" || !c.metin.trim() || c.metin.length > 400) return h.push(`${e}: metin boş ya da çok uzun`);
    if (!Array.isArray(c.kanit) || !c.kanit.length) return h.push(`${e}: kanıt kimliği yok (desteksiz iddia)`);
    const K = c.kanit.map(id => byId.get(id));
    if (K.some(x => !x)) return h.push(`${e}: pakette olmayan kanıt kimliği ${c.kanit.filter(id => !byId.has(id)).map(temiz).join(",")}`);
    let m = c.metin;
    if (YONLENDIRME.test(m)) h.push(`${e}: yönlendirme/kesinlik dili (AI öneri üretemez)`);
    // tarih ve saat: alıntılanan kanıtın zamanıyla aynı olmalı
    m = m.replace(/(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)|(?<!\d)(\d{1,2})[./](\d{1,2})[./](\d{4})(?!\d)/g, (x, y, mo, d, d2, mo2, y2) => {
      const iso = y ? `${y}-${mo}-${d}` : `${y2}-${String(mo2).padStart(2, "0")}-${String(d2).padStart(2, "0")}`;
      if (!K.some(o => gun(o.ts) === iso || o.deger === iso)) h.push(`${e}: tarih kanıtla eşleşmiyor (${x})`); return " ";
    });
    m = m.replace(/(?<![\d:])(\d{1,2}):(\d{2})(?![\d:])/g, (x, a, b) => { const hm = `${a.padStart(2, "0")}:${b}`;
      if (!K.some(o => saat(o.ts) === hm || o.deger === hm)) h.push(`${e}: saat kanıtla eşleşmiyor (${x})`); return " "; });
    // semboller ve büyük harfli terimler
    const SYMS = new Set(K.map(o => o.sembol)), STR = K.filter(o => typeof o.deger === "string").map(o => o.deger.toLocaleUpperCase("tr"));
    m = m.replace(/(?<![\p{L}\d_])[A-ZÇĞİÖŞÜ][A-ZÇĞİÖŞÜ0-9._]{0,14}(?![\p{L}\d_])/gu, tok => {
      const w = tok.replace(/[._]+$/, "");
      if (SINYAL.has(w)) { if (!K.some(o => o.alan === "sinyal" && o.deger === w)) h.push(`${e}: "${w}" alıntılanan sinyal kanıtıyla eşleşmiyor`); }
      else if (!SYMS.has(w) && !TERIM.has(w) && !STR.some(s => s.split(/[^\p{L}\d]+/u).includes(w))) h.push(`${e}: kanıtsız sembol/terim ${temiz(w)}`);
      return " ";
    });
    // sayılar / yüzdeler: alıntılanan kanıtın değerlerinden biriyle (yazılan ondalık hassasiyetinde) eşleşmeli
    m = m.replace(/\/100(?!\d)/g, " ");
    const V = K.flatMap(o => [...sayilar(o.deger), ...sayilar(o.alan), ...(o.etiket ? sayilar(o.etiket) : [])]);   // alan adı/etiketindeki sayı uygulamanın tanımı ("12 ay", "RSI 14")
    for (const x of m.match(/[-−]?\d+(?:[.,]\d+)*/g) || []) {
      const A = sayiAday(x);
      // işaretli yazılan sayı ("−5") işaretiyle eşleşmeli; işaretsiz yazılan, yönü kelimeyle anlatılmış olabilir ("%5 düştü") → mutlak değer
      if (!A.some(a => V.some(v => Math.abs((a.isaret ? v : Math.abs(v)) - a.v) <= a.tol))) h.push(`${e}: sayı kanıtla eşleşmiyor (${x})`);
    }
  });
  return h.length ? { ok: false, hatalar: h } : { ok: true, iddialar: j.iddialar.map(c => ({ metin: c.metin.trim(), kanit: [...c.kanit] })) };
}

// Tek giriş: paket + ham çıktı → { ok, iddialar | hatalar }. Başarısızlık günlüğe yazılır; tekrar sorma YOK.
export function koru(etiket, ham, pk, opt = {}) {
  if (!pk?.ok) { kayit(etiket, pk?.hatalar || "paket yok"); return { ok: false, hatalar: pk?.hatalar || ["paket yok"] }; }
  const v = ciktiDogrula(ham, pk.paket, opt);
  if (!v.ok) kayit(etiket, v.hatalar);
  return v;
}

// Doğrulanmış alanlardan şablon satırı (serbest metin değil): "NVDA: sinyal AL · fiyat $182,4 · RSI 61"
const say = v => typeof v === "number" ? String(v).replace(".", ",") : v;
export function sablon(paket) {
  const G = new Map(); for (const o of paket) (G.get(o.sembol) || G.set(o.sembol, []).get(o.sembol)).push(o);
  return [...G].map(([s, L]) => `${s}: ` + L.map(o => `${o.etiket || o.alan} ${say(o.deger)}${o.birim}`).join(" · ")).join("\n");
}
