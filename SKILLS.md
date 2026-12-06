# EAGLE EYE: US IQ — Skill listesi

Skill'ler prompttan kendiliğinden seçilir (`.claude/hooks/route.mjs`). İstersen aşağıdaki blokları kopyalayıp prompta yapıştır.

## Kısa kodlar (mesajın ilk kelimesi)
```
fb    → fix bugs + genel tarama + son kontroller + commit
cd    → canlı durum (bot, site, bildirim)
on    → geliştirme + skill önerisi
yay   → kontrolleri koş ve commit'le
tel   → telefonda görünüm kontrolü
bist  → BIST'ten eşdeğerini taşı
karne → opsiyon / paper / strateji karnesi
pd    → paper hesap denetimi
bt    → backtest / ölçüm
/egitim → trade motoru eğitimi kuralları karnesi (uzama, RS, dağıtım günü, fincan-kulp, kademeli kâr)
zs    → sıfır toplam kuralları (spread, VRP, gamma, pin, Kelly…)
eg    → trade motoru eğitimi kuralları karnesi + canlıya alma
gr    → grafik kontrolü (1G … 15Y, endeks/metal, hisse)
md    → metin denetimi (başlık, tekrar, Türkçe)
id    → istek denetimi (komutlarım eksiksiz yapıldı mı)
/kural → canlı kurallar · /kural KOD kapat · /kural KOD ac
/endeks → S&P 500, NASDAQ 100, Russell, altın, gümüş bot sinyali + geçmiş karne
```

## Tüm skill'ler (prompta yapıştır)
```
is-plani: büyük/çok maddeli istek → böl, eşle, token kuralları
kod-inceleme: fix bugs, genel tarama, son kontroller
hata-gunlugu: düzeltilen hatanın kökü kontrol listesine
yayinla: kontrol + test + duman testi → commit
canli-durum: mesaj gelmedi, site güncellenmedi, bot durdu
proje-hafizasi: dosya haritası + büyük dosya anahattı
ozellik-ekle: yeni mesaj türü / özellik / komut (Telegram + site eşit)
olc-sonra-ac: backtest, walk-forward, üç dönem ölçüm, canlıya alma kapısı
opsiyon-motoru: opsiyon fikri, kontrat, stop/hedef, Greek'ler, karne (yalnız ALIM)
paper-denetim: Alpaca paper hesap, nakit, kayıp nedeni
rejim: risk açık/kapalı, VIX, korku-açgözlülük, temkin notu
indikator-esitle: TradingView ile RSI/MACD/ADX farkı
portfoy-modelleri: Model 10, Trade, 10X ADAYLARI, Emtia
bildirim-politikasi: mesaj sıklığı, spam, tekrar önleme
telegram: mesaj düzeni, komut, Mini App menü düğmesi
veri-kaynaklari: veri/haber/temel veri kaynakları ve sınırları
site-duzenle: index.html'de az token'lı birebir düzenleme (rep.py)
ui-bilesen: kart, satır, iç sekme, grafik kalıpları
telefon-onizleme: telefon boyutunda ekran kontrolü
bist-esitle: BIST projesinden özellik taşıma
oneri: istek defterinden (ISTEKLER.md) geliştirme/skill önerisi
logo: hisse/şirket logoları (FMP → Elbstream → baş harf), kapsam: node tools/logos.mjs
sifir-toplam: spread/kayma, pahalı oynaklık, stop avı, gamma, pin, kalabalık, Kelly, aşınma, açılış, haber (yalnız ALIM)
trade-motoru-egitimi: 12 eğitim kuralı, /egitim karnesi (başlıkta "video" yok)
canliya-alma: kanıtlanan kural bir kez sorulur, /kural KOD kapat|ac
etiket-kurali: yeni ölçülen kural ekleme tarifi (zs/vk, sözlük eşitliği, geriye dönük, test)
kenar-haritasi: para nerede kazanılıyor/kaybediliyor (tools/kenar.mjs, kh)
uzlastir: canlı ↔ geriye dönük karne aynı yönde mi (tools/uzlastir.mjs, uz)
kar-atfi: kâr katkısı vade/kaynak, nakitten kötü kovalar, paper kaldıraç (tools/karne.mjs, ka)
grafik: grafik aralıkları ve veri (it, h1, dl, ixh)
metin-denetimi: başlık/tekrar/Türkçe denetimi (check.mjs 📝)
icerik-kural: video/transkript/strateji → ölçülen kural
istek-denetimi: python3 tools/istekler.py [bugün|dün|son N] → defterle eşle
oturum-devri: uzun konuşma → defter + yeni oturum tek satır
```

## 🔒 Kilitler (kullanıcı istemeden değişmez)
```
yazı tipi: The New Money (Mona Sans)
simge/logo: kartallı ABD bayraklı (borsa binası yalnız Ana Sayfa sekmesinde)
robot emojisi yasak → 🦾
```

## Örnek kısa promptlar
```
fb
cd
on site
bt gümüş emtia kuralı
opsiyon fikirleri hep stop oluyor
tel ana sayfa
```
