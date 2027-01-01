// 📋 İSTEK ZİNCİRİ — saf fonksiyonlar. ORTAK KOD: BIST ve ABD reposunda BİREBİR aynı (tools/istek.mjs + tools/istek-lib.mjs); repoya özgü her şey .claude/istek/ayar.json.
// Zincir: kullanıcının SÖZÜ (zaman damgası + yerel tam metin) → kabul ölçütü → kapsam → commit (İstek: #N) → kanıt (test / canlı alan) → ONAY (yalnız kullanıcı mesajı).
export const SURUM = "2026-12-08.3";
export const DURUM = { acik: "⏳ yapılıyor", teslim: "🟡 teslim (onay bekliyor)", onay: "✅ onaylandı", bilincli: "⚠️ bilinçli farklı", kullanicida: "👤 kullanıcıda", iptal: "iptal", dogrulanmamis: "◻ doğrulanmamış (zincir öncesi)" };
// eski ABD kaydı: "tamam" modelin kendi beyanıydı → teslim (onay sayılmaz)
export const norm = x => ({ ...x, durum: x.durum === "tamam" ? "teslim" : x.durum, kapsam: x.kapsam || [], test: x.test || [], canli: x.canli || [], kabul: x.kabul || [] });
export const inKapsam = (f, K = [], serbest = []) => [...serbest, ...K].some(k => k.endsWith("/") || k.endsWith("*") ? f.startsWith(k.replace(/\*$/, "")) : f === k);
// değişen dosyalar + dosya başına değişen satırlar → { disi: kapsam dışı, hassas: [{ kat, yer }] }
export function kapsamDenetim(dosyalar, satirlar, K, ayar = {}) {
  const H = ayar.hassas || {}, disi = dosyalar.filter(f => !inKapsam(f, K, ayar.serbest || [])), hassas = [], sahipli = new Set(Object.values(H).flatMap(h => h.dosya || []));   /* bir bölgenin dosyası başka bölgenin satır taramasına girmez (bayraklar.json açıklamasındaki "plasebo" ölçüm kapısı değildir) */
  for (const [kat, h] of Object.entries(H)) { const re = h.satir ? new RegExp(h.satir) : null;
    for (const f of dosyalar) if ((h.dosya || []).includes(f)) hassas.push({ kat, yer: f, dosya: f });
    if (re) for (const [f, L] of Object.entries(satirlar || {})) if (!sahipli.has(f) && !(ayar.hassasHaric || []).includes(f) && L.some(l => re.test(l))) hassas.push({ kat, yer: f + " (satır)", dosya: f }); }
  return { disi, hassas };
}
// Hassas onay: dosyayı KAPSAMINDA tutan isteğin SÖZÜ (kullanıcının gerçek mesajı) o bölgenin anahtar sözünü içermeli — model "--hassas" yazarak geçemez
export const hassasSozOk = (metin, kat, ayar = {}) => !!metin && !!ayar.hassas?.[kat] && new RegExp(ayar.hassas[kat].soz, "i").test(metin);
// Onay yalnız kullanıcı mesajından: teslimden sonra, "#N" ya da "N" + onay sözü
export const onayMesaji = (metin, id) => new RegExp(`(^|[^0-9])#?${id}([^0-9]|$)`).test(metin) && /(^|[^a-zçğıöşü])(onay|onaylıyorum|tamam|oldu|evet|doğru)([^a-zçğıöşü]|$)/i.test(metin);
// Kısa geçiş mesajları (devam vb.) eşleme gerektirmez
export const gecis = t => t.length <= 12 && /^(devam|tamam|ok|evet|hayır|fb cd|cd|fb|yay|on)\b/i.test(t.trim());
// Satır: ✅ onay + kanıt · 🟡 teslim + tam makine kanıtı · ⚠ eksik
export function degerle(x, { commits = [], originde = true, testOk = true, canliOk = true } = {}) {
  const ek = [];
  if (!x.kabul?.length) ek.push("kabul ölçütü");
  if (["teslim", "onay", "acik"].includes(x.durum)) {
    if (!commits.length) ek.push("commit"); else if (!originde) ek.push("push bekliyor");
    if (!(x.test?.length || x.canli?.length)) ek.push("doğrulama yolu");
    if (!testOk) ek.push("test düştü / yok");
    if (!canliOk) ek.push("canlı alan boş");
  }
  const isaret = x.durum === "onay" && !ek.length ? "✅" : x.durum === "teslim" && !ek.length ? "🟡" : ["teslim", "onay"].includes(x.durum) ? "⚠" : DURUM[x.durum]?.split(" ")[0] || "?";
  return { isaret, eksik: ek };
}
// Kabul ölçütü zorunlu (2026-12-13, abd-bot düzeni): boş / yalnız boşluk / tek kelime "tamam" gibi ölçütsüz kabul geçmez
export const kabulGecerli = K => Array.isArray(K) && K.length > 0 && K.every(k => String(k || "").trim().length >= 6);
// Paralel worktree (2026-12-13): yeni no = bütün çalışma kopyalarındaki defterlerin en büyüğü + 1 (iki oturum aynı numarayı almaz)
export const yeniId = defterler => 1 + Math.max(0, ...defterler.flat().map(x => +x?.id || 0));
// ZİNCİR ÖNCESİ TARAMA (2026-12-13): eski maddeler kodla eşlendi → teslim (test metni test kaynağında) · bilincli / iptal (gerekçeli) · doğrulanmamış (kod var test yok / kanıt yok)
export function eskiDegerle(x, testSrc = "") {
  if (x.durum === "teslim") { const yok = (x.test || []).filter(t => !testSrc.includes(t)); return { isaret: x.test?.length && !yok.length ? "🟡" : "⚠", eksik: yok.length ? ["test bulunamadı: " + yok.join(" | ")] : x.test?.length ? [] : ["test"] }; }
  if (["bilincli", "iptal"].includes(x.durum)) return { isaret: DURUM[x.durum].split(" ")[0], eksik: x.not ? [] : ["gerekçe"] };
  return { isaret: "◻", eksik: [x.kod?.length ? "test (kod var)" : "kanıt"] };
}
export function eskiOzet(E, testSrc = "") { const o = { n: E.length, teslim: 0, bilincli: 0, iptal: 0, acik: 0, kodVar: 0, kanitsiz: 0, bozuk: 0 };
  for (const x of E) { const { isaret } = eskiDegerle(x, testSrc);
    if (x.durum === "teslim") isaret === "🟡" ? o.teslim++ : o.bozuk++; else if (x.durum in o) o[x.durum]++; else if (x.kod?.length) o.kodVar++; else o.kanitsiz++; }
  return o; }
// Uyum puanı: yalnız ✅ (kullanıcı onaylı) ve 🟡 (makine doğruladı) sayılır; payda = zincirdeki iş (acik/teslim/onay)
export function puan(sat) { const n = sat.filter(s => ["acik", "teslim", "onay"].includes(s.durum)).length, on = sat.filter(s => s.isaret === "✅").length, ma = sat.filter(s => s.isaret === "🟡").length;
  return { n, on, ma, p: n ? +((on + ma) / n).toFixed(3) : null }; }

/* uygulamanın kullanıcı mesajının başına eklediği <system-reminder> blokları (bağlı oturum notu) sözü gizlemesin (2026-12-13) */
export const sozTemiz = t => String(t || "").replace(/^(\s*<system-reminder>[^]*?<\/system-reminder>)+/, "").trim();
