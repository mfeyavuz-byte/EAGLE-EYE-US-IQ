// KOMUT YÖNLENDİRİCİ (UserPromptSubmit kancası): kullanıcının yazdığı metinden hangi skill'lerin kullanılacağını bulur ve
// Claude'a TEK satır ipucu olarak ekler — kısa promptla doğru skill, gereksiz keşif yok. Kısa kodlar (fb, cd, yay…) da burada.
import { readFileSync } from "node:fs";
let p = ""; try { p = JSON.parse(readFileSync(0, "utf8")).prompt || ""; } catch {}
const t = p.toLocaleLowerCase("tr").trim();
const KISA = {
  fb: ["fix bugs + genel tarama + son kontroller", "kod-inceleme", "hata-gunlugu", "yayinla"],
  cd: ["canlı durum (bot/site/bildirim)", "canli-durum"],
  on: ["geliştirme + skill önerisi", "oneri"],
  yay: ["kontrolleri koş ve commit'le", "yayinla"],
  tel: ["telefonda görünüm kontrolü", "telefon-onizleme"],
  bist: ["BIST'ten eşdeğerini taşı", "bist-esitle"],
  karne: ["opsiyon/paper/strateji karnesi özeti", "opsiyon-motoru", "paper-denetim", "olc-sonra-ac"],
  pd: ["paper hesabı denetimi", "paper-denetim"],
  bt: ["backtest / walk-forward ölçüm", "olc-sonra-ac"],
  zs: ["sıfır toplam kuralları (spread, VRP, gamma, pin, kalabalık, Kelly…)", "sifir-toplam", "opsiyon-motoru"],
  eg: ["trade motoru eğitimi kuralları karnesi (/egitim)", "trade-motoru-egitimi", "olc-sonra-ac"],
  gr: ["grafik kontrolü (aralıklar, endeks/metal, hisse)", "grafik"],
  md: ["metin denetimi (başlık, tekrar, Türkçe)", "metin-denetimi"],
  id: ["istek denetimi: komutlarım eksiksiz yapıldı mı", "istek-denetimi"],
};
const KUR = [
  [/fix|(^|[^a-zçğıöşü])bugs?(?![a-zçğıöşü])|hata|bozuk|çalışmıyor|düzelt|genel tarama|uyum kontrol|son kontrol/, ["kod-inceleme", "hata-gunlugu"]],
  [/gelmedi|çalışıyor mu|güncellenmedi|push ettim|durdu|canlı durum|workflow/, ["canli-durum"]],
  [/öneri|öner\b|ne geliştir|fikir ver|skill öner/, ["oneri"]],
  [/backtest|ölç|test et|işe yarar|strateji|sinyal ekle|walk.?forward|karne/, ["olc-sonra-ac"]],
  [/sıfır toplam|sifir toplam|zero.?sum|karşı taraf|piyasa yapıcı|\bvrp\b|iv\/hv|spread|kayma|stop av|\bgex\b|gamma|\bpin\b|kalabalık|put.?call|çarpıklık|skew|kelly|aşınma|09:45|haber kovala|\/sifir/, ["sifir-toplam", "opsiyon-motoru"]],
  [/komutlar\S* (yapıldı|eksiksiz)|eksik iş|istek denet/, ["istek-denetimi"]],
  [/eğitim kural|trade motoru eğitim|\/egitim|uzama|dağıtım günü|fincan|\brs ?80\b|swing profil|kademeli kâr/, ["trade-motoru-egitimi"]],
  [/canlıya (geç|al)|\/kural|kural\S* (kapat|aç)/, ["olc-sonra-ac"]],
  [/kural ekle|etiket ekle|bu koşulu ölç|kural(ı|ını) koda/, ["olc-sonra-ac"]],
  [/kenar harita|para nerede|nerede kaybed|en kötü (fikir|tür)|\bkh\b/, ["kenar-haritasi"]],
  [/uzlaştır|canlı (ile|ve|↔) (backtest|geriye)|backtest\S* tutmuyor|ileriye bak|\buz\b/, ["uzlastir"]],
  [/kâr atf|kar atf|kâr nereden|nakitte (dur|kal)|portföy neden düş|\bka\b/, ["kar-atfi"]],
  [/grafik\S* (çalışmıyor|açılmıyor|eski|yok|boş)|\b(1g|1h|ytd|15y)\b|aralık/, ["grafik"]],
  [/saçma başlık|aynı başlık|başlık tekrar|metin denet|açıklama istemiyorum|türkçe(si)? (yanlış|bozuk)/, ["metin-denetimi"]],
  [/video|transkript|strateji yapıştır|kitap özet|bunu inceleyerek/, ["icerik-kural"]],
  [/yeni oturum|oturum devr|konuşma uzadı|bağlam doldu/, ["oturum-devri"]],
  [/(hisse|şirket|tüm|evren)\S* logo|logo\S* (yok|eksik|yanlış|görünmüyor|kapsam)|logolar/, ["logo"]],
  [/yazı tipi|font|simge|ikon|icon|logo|\u{1F916}|emoji/u, ["site-duzenle"]],
  [/opsiyon|kontrat|\bcall\b|\bput\b|strike|theta|delta|greek|ani hareket|stop/, ["opsiyon-motoru"]],
  [/paper|alpaca|nakit|marjin/, ["paper-denetim"]],
  [/rejim|\bvix\b|risk|korku|temkin|radar/, ["rejim"]],
  [/tradingview|indikatör|\brsi\b|macd|\badx\b/, ["indikator-esitle"]],
  [/model ?10|10x|emtia|trade portföy|portföy/, ["portfoy-modelleri"]],
  [/bildirim|spam|çok mesaj|uyarı|push gel/, ["bildirim-politikasi"]],
  [/telegram|komut|mini ?app|menü düğme/, ["telegram"]],
  [/veri|kaynak|haber|f\/k|pd\/dd|temel|yahoo|bilanço/, ["veri-kaynaklari"]],
  [/site|uygulama|\bapp\b|sekme|tasarım|kart|ekran|görün|logo|grafik|başlık|menü/, ["site-duzenle", "ui-bilesen"]],
  [/telefonda|iphone|nasıl görünüyor|mobil/, ["telefon-onizleme"]],
  [/bist/, ["bist-esitle"]],
  [/ekle|yeni özellik|gelsin|göster/, ["ozellik-ekle"]],
  [/commit|yayınla|bitir|kaydet/, ["yayinla"]],
];
const out = new Set(); let not = "";
const k = KISA[t.split(/\s+/)[0]];
if (k) { not = `kısa kod "${t.split(/\s+/)[0]}" = ${k[0]}`; k.slice(1).forEach(s => out.add(s)); }
for (const [re, s] of KUR) if (re.test(t)) s.forEach(x => out.add(x));
const big = p.length > 350 || out.size >= 5 || (t.match(/ayrıca|\n/g) || []).length >= 2;
if (big) out.add("is-plani");
if (!out.size) process.exit(0);
const kod = [...out].some(s => !["canli-durum", "oneri", "telefon-onizleme"].includes(s));
const L = [...out]; if (big) L.unshift(L.splice(L.indexOf("is-plani"), 1)[0]);
if (/yazı tipi|font|simge|ikon|icon|logo|\u{1F916}/u.test(t)) console.log("🔒 Kilit: yazı tipi (The New Money · Mona Sans), kartallı simge/logo ve yasak robot emojisi .claude/kilit.json + hooks/kilit.mjs ile korunur — kullanıcı AÇIKÇA istemedikçe değiştirme.");
console.log(`↪ Otomatik yönlendirme${not ? " (" + not + ")" : ""}: skill → ${L.slice(0, 8).join(", ")}${kod ? " · kod değişirse bitişte yayinla" : ""}. Yalnız ilgili olanı yükle.`);
if (kod) console.log("📋 İstek zinciri: işe başlamadan `node tools/istek.mjs ekle --ozet … --kabul … --test …` → kabul ölçütlerini ilk mesajda kullanıcıya yaz · commit ISTEK=<no> ile · \"yapıldı\" yalnız `istek.mjs rapor` ✅ ise (yoksa: kodda var, canlıda doğrulanmadı).");
