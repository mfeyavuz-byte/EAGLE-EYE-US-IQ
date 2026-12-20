// YAPAY ZEKÂ YORUM KATMANI (isteğe bağlı) — Claude API ile her sinyale 2-3 cümlelik Türkçe yorum.
// Açmak: repo secret ANTHROPIC_API_KEY. Kapatmak: AI_COMMENT=0. Model: AI_MODEL (varsayılan claude-opus-5-5).
// • SDK (@anthropic-ai/sdk) yalnız gerektiğinde yüklenir; kurulu değilse ya da hata olursa yorum atlanır,
//   bot normal çalışmaya devam eder (yorum hiçbir zaman sinyalin önüne geçmez).
// • Yalnız verilen metrikler kullanılır; fiyat tahmini / kesin al-sat dili yasak (sistem talimatı).
// • Güvenlik reddinde sunucu tarafı yedek model devreye girer (fallbacks: "default").
// 🛡 #96 KANIT KORUMASI: yorum yalnız doğrulanmış kanıt paketinden (bot/ai-koruma.mjs) · her iddia kanıt kimliğine bağlı · veri eksik/bayat/çelişkili
//   ya da sayı/sembol eşleşmezse yorum YOK, çağıran "veri doğrulanamadı" yazar · Model 10 gerekçeleri gösterilmez (aday verisi zaman damgasız).
import { paketKur, koru, istem, CANLI_YAS_DK } from "./ai-koruma.mjs";
export { CANLI_YAS_DK };
export const aiEnabled = () => !!process.env.ANTHROPIC_API_KEY && process.env.AI_COMMENT !== "0";
export const AI_MODEL = process.env.AI_MODEL || "claude-opus-5-5";
export const aiState = { lastErr: null, lastOk: null };                    // /durum ve Model 10 mesajı için (anahtar değeri yok)
const aiFail = e => { aiState.lastErr = String(e?.message || e || "?").replace(/sk-[\w-]+/g, "***").slice(0, 120); };

const SYSTEM = [
  "Sen bir ABD borsası analiz asistanısın. Kullanıcı sana JSON olarak hisse sinyalleri verir.",
  "Her hisse için Türkçe, 2-3 kısa cümlelik bir yorum yaz: sinyalin neden oluştuğunu YALNIZCA verilen metriklerle açıkla",
  "(momentum, zirveye uzaklık, RSI, SPY'a göre güç, stop/hedef, varsa haber başlıkları) ve en önemli riski belirt.",
  "Fiyat tahmini yapma, kesin dil kullanma ('kesin yükselir' gibi), yatırım tavsiyesi verme. Veride olmayan bilgi uydurma.",
  "Biçim: yalnız kullanıcının istediği JSON; her iddia kanıt kimliklerine bağlı. Başka metin ekleme.",
].join(" ");

let _client = null, _Anthropic = null;
async function client() {
  if (_client) return _client;
  const mod = await import("@anthropic-ai/sdk");                     // kurulu değilse fırlatır → çağıran yakalar
  _Anthropic = mod.default;
  _client = new _Anthropic();
  return _client;
}
export function _setClient(c, A = null) { _client = c; _Anthropic = A; }   // testler için

// Kanıt paketi: aiItem alanları → { id, sembol, piyasa, alan, deger, birim, kaynak, ts, guncel }. ts = o hissenin canlı fiyat zamanı (çağırandan).
// Haber başlıkları pakete GİRMEZ: anlamı kodla doğrulanamaz.
const ALANLAR = [["signal", "sinyal", ""], ["price", "fiyat", " $"], ["mom12_pct", "momentum_12ay", "%", "12 ay mom."], ["below_52w_high_pct", "zirveye_uzaklik", "%", "52h zirveye uzaklık"],
  ["rsi14", "rsi14", "", "RSI"], ["rel_strength_vs_spy_60d_pct", "spy_gore_guc_60g", "%", "SPY'a göre 60g"], ["stop", "stop", " $"], ["target", "hedef", " $"],
  ["engine_confidence", "motor_guveni", "/100", "güven"], ["sector", "sektor", ""]];
const ZORUNLU = new Set(["signal", "price"]);   // eksikse paket düşer; diğer alanlar yoksa pakete girmez
export const abdKanit = (items, tsOf = {}) => items.flatMap(it => ALANLAR.filter(([k]) => ZORUNLU.has(k) || it[k] != null).map(([k, alan, birim, etiket]) => ({
  id: `${String(it.sym).toLowerCase()}.${alan}`, sembol: it.sym, piyasa: "ABD", alan, deger: it[k], birim, ts: tsOf[it.sym], guncel: tsOf[it.sym],
  kaynak: k === "sector" ? "evren meta (universe)" : "spot/scan motoru + canlı fiyat (Alpaca/Yahoo)", ...(etiket ? { etiket } : {}) })));

// items: [{ sym, signal, ...metrikler }] · veri: { ts: {SYM: canlı fiyat zamanı}, maxYasMs (yalnız seans içi tanımlı), bayat (dataHealth sorunu) }.
// Dönüş: { SYM: "kanıtla eşleşen yorum" } — boşsa çağıran güvenli yanıt yazar (aiState.lastErr = teknik neden). Asla fırlatmaz, tekrar sormaz.
export async function aiComments(items, veri = {}) {
  if (!aiEnabled() || !items?.length) return {};
  const simdi = Date.now(), TZ = "America/New_York", enCok = Math.max(8, 2 * items.length);
  const pk = paketKur(abdKanit(items, veri.ts), { simdi, maxYasMs: veri.maxYasMs, bayat: veri.bayat, piyasa: "ABD" });
  if (!pk.ok) { koru("AI yorum", null, pk); aiFail("veri doğrulanamadı: " + pk.hatalar[0]); return {}; }   // AI'a hiç sorulmaz
  try {
    const c = await client();
    const r = await c.beta.messages.create({
      model: AI_MODEL,
      max_tokens: 4000,                                              // düşünme + kısa yorumlar için pay
      output_config: { effort: "low" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      messages: [{ role: "user", content: istem(pk.paket, "Her sinyalin neden oluştuğunu ve en önemli riskini hisse başına 1-2 kısa iddiayla Türkçe açıkla.", TZ, enCok) }],
    });
    if (r.stop_reason === "refusal") { console.error("[AI] yorum reddedildi:", r.stop_details?.category ?? "?"); aiFail("model reddetti"); return {}; }
    const text = (r.content || []).filter(b => b.type === "text").map(b => b.text).join("\n");
    const v = koru("AI yorum", text, pk, { tz: TZ, enCok });
    if (!v.ok) { aiFail("AI çıktısı doğrulanamadı: " + v.hatalar[0]); return {}; }
    const S = new Map(pk.paket.map(o => [o.id, o.sembol])), out = {};
    for (const c of v.iddialar) {
      const ss = new Set(c.kanit.map(id => S.get(id)));
      if (ss.size !== 1) { koru("AI yorum", "", { ok: false, hatalar: ["bir iddia birden çok hisseye bağlı"] }); aiFail("AI çıktısı doğrulanamadı: bir iddia birden çok hisseye bağlı"); return {}; }
      const k = [...ss][0]; out[k] = out[k] ? out[k] + " " + c.metin : c.metin;
    }
    aiState.lastOk = Date.now();
    return out;
  } catch (e) { aiFail(e);
    const A = _Anthropic;
    if (A && e instanceof A.RateLimitError) console.error("[AI] hız sınırı — yorum atlandı");
    else if (A && e instanceof A.AuthenticationError) console.error("[AI] API anahtarı geçersiz — yorum atlandı");
    else if (A && e instanceof A.APIError) console.error(`[AI] API hatası ${e.status} — yorum atlandı`);
    else console.error("[AI] yorum atlandı:", e?.message || e);
    return {};
  }
}

// Sinyal için kısa, kişisel veri içermeyen metrik özeti
export const aiItem = (a, extra = {}) => ({
  sym: a.sym, signal: a.signal, price: a.price,
  mom12_pct: a.mom12 != null ? Math.round(a.mom12 * 100) : undefined,
  below_52w_high_pct: a.hi52 != null ? Math.round((1 - a.hi52) * 100) : undefined,
  rsi14: a.rsi, rel_strength_vs_spy_60d_pct: a.rs60, stop: a.stopLoss, target: a.target1,
  engine_confidence: a.confidence, ...extra,
});

// 🧠 Model portföy seçimi: aday tablosundan 10 hisse + tek cümle gerekçe. Dönüş: [{ sym, why }] | null (anahtar yok/hata). Asla fırlatmaz.
export async function aiPick(pool, n = 10) {
  if (!aiEnabled() || !pool?.length) return null;
  try {
    const c = await client();
    const r = await c.beta.messages.create({
      model: AI_MODEL, max_tokens: 3000, output_config: { effort: "medium" },
      betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
      system: ["Sen bir ABD hisse portföy analistisin. Sana ileri F/K (fpe), beklenen EPS büyümesi (gr), 12 ay momentum (mom12),",
        "200 gün ortalamasına uzaklık (a200) ve sektör içeren aday listesi verilir. Bu adaylardan TAM " + n + " hisse seç:",
        "(gr = gelecek yıl / bu yıl EPS tahmini büyümesi; %60 üstü tek seferlik etki olabilir, temkinli yorumla) büyümesine göre makul değerli, momentumu güçlü, sektörel olarak dengeli (bir sektörden en çok 3). YALNIZCA verilen sayılara dayan,",
        "veri uydurma. Biçim: her satır 'SEMBOL: tek kısa Türkçe gerekçe'. Başka metin yazma."].join(" "),
      messages: [{ role: "user", content: JSON.stringify(pool.map(x => ({ sym: x.sym, sec: x.sec, fpe: +x.fpe.toFixed(1), gr: +x.gr.toFixed(3), mom12: +x.mom12.toFixed(3), a200: +x.a200.toFixed(3) }))) }],
    });
    if (r.stop_reason === "refusal") { aiFail("model reddetti"); return null; }
    const text = (r.content || []).filter(b => b.type === "text").map(b => b.text).join("\n"), out = [];
    for (const line of text.split("\n")) { const m = line.match(/^\s*[-*\d.)\s]*\**\s*([A-Z][A-Z.\-]{0,9})\s*\**\s*:\s*(.+)$/); if (m) out.push({ sym: m[1], why: null }); }   // 🛡 #96: gerekçe gösterilmez (aday verisi zaman damgasız → kanıt paketi kurulamaz); seçim mevcut strateji
    if (out.length) aiState.lastOk = Date.now(); else aiFail("cevap biçimi okunamadı");
    return out;
  } catch (e) { aiFail(e); console.error("[AI] model portföy seçimi atlandı:", e?.message || e); return null; }
}
