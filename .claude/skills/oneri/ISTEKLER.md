# İSTEK DEFTERİ — kullanıcının talimatları + istekleri (geçmişi baştan okumadan öneri vermek için TEK kaynak)
Güncelle: her oturum sonunda yeni istek/karar → ilgili bölüme tek satır; biten → durum ✅ + tarih. Kopya satır açma.

## Kullanıcı profili (her öneride geçerli)
- Çok başarılı trader; grafik/indikatör bilir. İstek: en sade, en şık, en doğru iş; en iyi sonuç veren motor. Türkçe, kısa, token tasarruflu.
- Telefon öncelikli (iPhone, site ana ekranda + Telegram). Odak Telegram'dan uygulamaya kayıyor.
- Push'u kendisi yapar (GitHub Desktop). Sırları kendisi girer.

## Değişmez talimatlar (öneri bunlarla çelişemez)
- Opsiyon yalnız ALIM (CALL/PUT); satış/yazma/spread yok.
- Önce ölç sonra aç (walk-forward); geçmeyen "ℹ bilgi". "Temkinli ol ama kaldırma".
- Çekirdek özellik sorulmadan kaldırılmaz; tekrarları kullanıcı seçer.
- Site = Telegram eşitliği. Açık tema. 3000 evren, tape 104, açılış öncesi saatleri sabit.
- Gizlilik: açık depo; /hesap, kontrat adedi, /aldim panelde yok (Alpaca paper hariç); e-posta dış isteğe girmez.
- API: site/elle yalnız raw gist. Yayın verisi şifreli (PANEL_KEY), site anahtarla açılır. Push sonrası döngü kendini yeniler.
- BIST projesiyle (~/Desktop/bist-bot) özellik eşitliği istenir ("BIST'teki gibi").
- 🔒 KİLİTLER (kullanıcı AÇIKÇA demedikçe değişmez): yazı tipi = The New Money (Mona Sans) · uygulama/site simgesi + üst başlık = kartallı ABD bayraklı logo (borsa binası yalnız Ana Sayfa sekmesinde) · robot emojisi yasak (🦾) · `.claude/kilit.json`.
- Gereksiz açıklama/kaynak yazısı yok ("Temel veri: Yahoo…", "10 dk önce", "TR" saat, boş blok açıklamaları); tekrar eden başlık yok; başlıklar düzenli Türkçe.

## Kararlar
- Tekrarlar (2026-12-06): Piyasa'daki iki sektör görünümü BİRLEŞTİRİLDİ; opsiyon karnesi (Opsiyon+Backtest), SPY/QQQ grafiği ↔ endeks kartları, Model 10 (Portföy+Backtest) KALSIN.
- Emtia: kullanıcının EMTIA SHORT/LONG listesi; ölçüm yalnız Gümüş'te geçti (2026-12-06) → diğerleri bilgi.
- 10X listesi kullanıcınındır (30 sembol), sorulmadan değişmez.
- Sıfır toplam 12 kuralı (12-06): hepsi etiket + karne; canlıya yalnız karne kararıyla (zsLive); spread > %8 baştan canlı (kesinti).
- Bant: aynı 104 sembol, alfabetik akar (12-06). Saat: NY + IST, ayrı TR yok.

## İstek geçmişi (durum)
- ✅ Bildirim (web push) çalışıyor, teşhis /durum + panel (12-05)
- ✅ Site hızı: önbellekten anında açılış (12-05) · kendiliğinden güncelleme version.json (12-06)
- ✅ Ana sayfa: endeks kartları (SPX NDX RUT VIX XAU XAG, dokun → grafik) + S&P 500 ilk 100 (12-06)
- ✅ Sol menü (site), alt menü (uygulama), büyük harf sekmeler, borsa logosu, Piyasa iç sekmeleri (12-06)
- ✅ 10X ADAYLARI + sinyal değişim uyarısı · EMTİA eşleştirme + ölçüm (12-06)
- ✅ Hisse sayfası: tam ad, sektör, F/K, ileri F/K, PD/DD, gün/52h aralığı, sektör içi yüzdelik (12-06)
- ✅ Günlük grafik: seansta bugün, tarama beklemesi, geçmiş her iş günü (12-06) · cihaz saatli grafik
- ✅ Üst çubuk: NY saati + PİYASA AÇIK/KAPALI (12-06)
- ✅ Haberler FT/WSJ/Bloomberg/BBC (bilgi) · Δ/Θ opsiyon listesinde · Telegram Mini App düğmesi (12-06)
- ✅ Ani hareket stopu genişletildi; paper nakit koruması (12-06)
- ✅ Skill seti + yayinla (commit) + hooks + AGENTS.md/PROJECT.md (12-06)
- ✅ Sektör tekrarı birleşti; P1–P3; skill A–E; oneri + is-plani (12-06)
- ✅ Prompttan otomatik skill yönlendirme (UserPromptSubmit kancası) + kısa kodlar fb/cd/on/yay/tel/bist/karne/pd/bt + oturum başı tek satır canlı durum (12-06)
- ✅ Skill/kanca dosyaları depoda (.claude + CLAUDE.md, CLAUDE.local.md birleşti) + SKILLS.md kopyalanabilir liste (12-06)
- ✅ Gizlilik: yayın şifreli (PANEL_KEY, AES-256-GCM + gzip), sitede anahtar ekranı, noindex; depo açık kalır (gizli depo = Pro + Actions kotası botu durdurur) (12-06)
- ✅ Hız: şifreli yayın gzip ile %60 küçük; grafik geçmişi gzip (508→186 KB), servis çalışanı önbelleği (tekrar açılış ~12 ms), dokunuşta ön yükleme, grafik taramayı beklemez (12-06)
- ✅ Sıfır toplam katmanı (options/zerosum.mjs, 12 kural, /sifir, Backtest tablosu) + skill sifir-toplam + kısa kod zs (12-06)
- ✅ Kilit kancası (yazı tipi/simge/robot emojisi) + check.mjs kilitleri; kartal logosu geri; Portföy 📈; iç sekme "Genel piyasa görünümü" (12-06)
- ✅ Ana sayfa: logo (FMP) + şirket adı + küçük sektör; Sinyaller canlı AL/SAT listesi; akış tür başına 8 gün; tekrar başlık/açıklama temizliği; emtia listesi düzeltildi (GOLD→B) + korelasyon denetimi + Çelik/Tarım; "Emtialardan etkilenen hisseler" (12-06)
- ✅ Sol menü BIST gibi (başlık+bant altında); anında güncelleme (sayfa HTTP önbelleğini atlar, açılışta beklemeden sürüm denetimi); emoji FE0F (iPhone renkli) (12-06)
- ✅ CLAUDE.md/SKILLS.md: sifir-toplam + kilit satırları (kullanıcı onayladı, 12-06)
- ✅ Video önerileri 1–12 (12-06): hepsi ölçüm etiketi + karne (bot/video.mjs, /egitim, Backtest "🎓 Trade Motoru Eğitimi Kuralları"; kullanıcı: "video kuralları" başlığı OLMAZ); canlıya yalnız vkLive (≥ 20+20, ≥ 0.5 puan) → not düşer, fikir silinmez · RS 1–99 + Swing profili çipi (float verisi yok) · kademeli kâr alma gölge · sayı denetçisi (Sistem sağlığı) · yeni siparişler FRED AMTMNO (ISM lisanslı)
- ⏳ PANEL_KEY secret kullanıcı ekleyecek (eklenene kadar yayın düz)
- ✅ 2026-12-07 İndikatör farkı TradingView: tools/indcheck.mjs (BIST'ten) — 9 hisse RSI · MACD · sinyal · ADX · Bollinger · SMA50/200 birebir; bilinen fark ATR (basit ↔ Wilder), Stoch RSI %K=1, MFI hacim
- ⏳ Ani hareket — kenar yok: geniş stop gürültü stoplarını bitirdi (research/burst.mjs, 7 gün: eski stop 4/17 ↔ yeni 1/17) ama 30 dk'da 0/17 hedef (ort. −0.09R). Düzeltme: karne ZATEN birleşik Yahoo 1 dk ile sonuçlanıyor (IEX stop hipotezi yanlıştı); açık fark canlı GİRİŞ fiyatı (IEX) → her fikirde `dS` ölçülüyor (karne '🔍 Giriş farkı'). 0.3R üstü çıkarsa giriş verisi değişikliği önerilecek
- ✅ 2026-12-08 Geriye dönük eğitim ölçümü canlıda (v3, 6443 fikir): kök = başarısız gün işareti + eski biçim; plasebo/3 dönem/eşli bootstrap dolu, iki ölçüm tutarlılığı kapısı
- 💤 Sonraya: New Money özellikleri (tema, hareketliler, takvim, akış, içeriden alım) — çoğu Piyasa'da var; içeriden alım VAR (Telegram + site "İçeriden toplu alımlar" + market.ins, 12-08 doğrulandı)

- ✅ 2026-12-06 Sekme içi başlıklar US IQ yazısı (900) + Her Kelime Büyük (🔒 başlık kilidi) · endeks/metal grafikleri 1G 1H 1A 3A YTD 1Y 3Y 5Y 10Y 15Y (ixh.json 15 yıl haftalık)
- ✅ 2026-12-06 Sekme başlıkları = US IQ yazısı (Mona Sans 900, -0.2px, 🔒 sekme kilidi) · tüm evrene hisse logosu (%99.6, FMP → Elbstream → baş harf, skill `logo`).

- ✅ 2026-12-06 kriptoIQ (panel/kripto, commit 14fa427) ayrı depoya taşındı: ~/Desktop/kriptopara-bot (docs/ + kendi skill/kanca/kilitleri); abd-bot'tan silindi.
- 💤 2026-12-06 kriptoIQ şimdilik BAĞLANMAYACAK (GitHub/Pages yok) — kullanıcı açana kadar kripto önerisi verme.
- ✅ 2026-12-06 "Hepsini kur": 8 skill (istek-denetimi + tools/istekler.py, trade-motoru-egitimi, metin-denetimi + check 📝, grafik, icerik-kural, canliya-alma, oturum-devri) · kısa kodlar eg/gr/md/id · CLAUDE.md izin kuralı · 🔔 kanıtlanan kural bir kez sorulur, /kural KOD kapat|ac (bot/kural.mjs, st.ruleOff/liveSeen, site ⛔).
- ✅ 2026-12-06 Öneri seti 2 (P serisi tamamı, 9fe4593): grafik geçmişi her gün garanti (cron hiç çalışmıyordu) · eğitim kuralları geriye dönük (research/vkbf.mjs) · veri bekçisi · /kural düğmeleri · makro olay + ucuz IV (zs) · sektör RS + ATR iz süren stop (vk) · Backtest katlanır + örnekler · skill etiket-kurali + canli-durum eşikleri. Kullanıcı: PANEL_KEY / TradingView örneği şimdilik YAPILMAYACAK.
- ✅ 2026-12-06 XAU/XAG 1G + fiyat (Yahoo vadeli 1d boş → 5d + son seans) · endeks/metal bot sinyali grafiğin altında + 2008 → geriye dönük eğitim (research/ixsig.mjs; hiçbir yön pasif tutuşu iki dönemde geçmedi → ℹ bilgi) · ana sayfa kartları BIST gibi (gün içi çizgi + ▲▼ % ve puan) · her grafik kullanıcı seçmediyse 1G (5 dk mum, seçim hatırlanır) · beyaz-şeffaf logolar koyu zeminde (13 büyük şirket görünmüyordu).
- 📌 Kural (12-06): grafik açılışı varsayılan 1G; kullanıcı başka aralık seçerse cihazda hatırlanır.
- ✅ 2026-12-06 Öneri seti 3 (hepsi): /endeks komutu · endeks AL trend filtreli varyant (ölçüldü: pasifi geçmiyor → ℹ) · dağıtım günü eşiği 5/6/7 geriye dönük seçilir (VK.DIST_N) · kart rozeti AL/SAT + VIX temkin · VIX grafiğinin altında piyasa rejimi · haftalık özete canlı/kapalı kurallar + endeks sinyalleri.
- ✅ 2026-12-06 BIST'ten 8 madde: plasebo %95 + 3 dönem kapısı (bot/gate.mjs; vk/zs/endeks; erken uyarıda dairesel plasebo) · TTM sıkışma (vk squeeze) · ORB (zs orb, ani hareket) · erken uyarı genişlik (market.breadth, ℹ; vkbf ew ölçer) · favori 22 seans mini grafik · araçlar kenar/uzlaştır/karne + skill kenar-haritasi/uzlastir/kar-atfi · kök: geriye dönük dosyalar gün içinde ilk okumada yoksa ertesi güne kadar okunmuyordu → saatlik yeniden deneme. Sonra: BIST salt okuma denetimi (rapor, değişiklik yok).
- 📋 2026-12-06 4 kaynak (Sosnoff · Stockton · Big Short · Tendler, Gemini özeti) değerlendirildi. Elendi: prim satışı, açığa satış/short kapıları, ETF short hedge, pressing/covering, sympathy short, POP ≥ %70 (opsiyon ALIMINDA ulaşılamaz). ✅ Yapıldı: alım gücü tavanı (paper freeOf: nakit · nakit temelli alım gücü · brüt %90 → nakit −$63k kökü). Bekleyen öneri seti 4 (karar kullanıcıda): S1 korku dönüşü etiketi · S2 performans metrikleri (faiz üstü, Sharpe/Sortino, ROC) · S3 güven kalibrasyonu · S4 elenen fikir karnesi · S5 2 kapanış onayı · S6 Slow Stoch 20 dönüşü · S7 SMA200 eğimi yatay rejim · S8 3:1 R:R / gap altı stop gölgeleri · S9 MACD histogram zayıflama gölge çıkışı · S10 ölçekleme merdiveni (paper) · S11 açığa satış oranı ≥ %20 (veri) · S12 mekanik uyum bayrağı (paper).
- ✅ 2026-12-07 Öneri seti 4 (hepsi) + PUT tarafı (kullanıcı: açığa satış yok ama PUT var → short tezleri PUT alımına): S1 korku dönüşü (vk korku + zs vixdon) · S2 paper metrikleri · S3 güven kalibrasyonu · S4 elenen fikir karnesi · S5 onay2 · S6 stoch20 · S7 yatay · S8 3R + gap dibi gölge · S9 MACD gölge · S10 merdiven · S11 açığa satış (sqzrisk/yakit) · S12 mekanik uyum · ada dönüşü · direnc200. Yerinde: call skew = kalaba, implied move = bil. Kullanıcı kararı bekleyen: sektör ETF PUT'u ile koruma (paper'da), PUT pozisyonunda kademeli kapama (opsiyon fiyat yolu gerekir). Ayrıca: Model 10 'nicel seçim' metni kalktı · Piyasa sekmesi simgesi Nasdaq tarzı N.
- ✅ 2026-12-07 Gemini denetimi (kullanıcı: hepsini yap, dürüst değerlendirme): kural canlıya geçişi ONAYLI (kanıt + /kural KOD ac; st.ruleOn, gateLive/pending, 🔔 site + /kural) · vkbf/ixsig sessiz geçmez (SPY yok / fikir yok / yazılamadı → exit 1) + bot vk.bfSt · paper bekleyen emir iki tarafta düşülür (pendingOf + est, freeOf pend) + eşzamanlı test · kademe site seans dışında da · açılış özeti ⏳ satırları (BEKLEYEN.md yerine tek kaynak) · istekler.py 'N' · README sadeleşti (373 → 60 satır) · etiket-kurali + canliya-alma → olc-sonra-ac. Ölçüldü: dağıtım günü 5/6/7 (gün %71/%59/%44, seçilen 6; takip günü silmesi etkisiz), endeks 5/10 gün ufku (hepsi ℹ, kenar yok), ani hareket otopsisi (research/burst.mjs). Yapılmadı (gerekçeli): SDK kaldırma (Model 10 anahtar varsa kullanır), araştırma iş akışlarını birleştirme (cron gecikmesini çözmez, tek hata hepsini durdurur; STALE yedeği var).
- ✅ 2026-12-07 Codex denetimi (kullanıcı: hepsi): P0 kapı ölçülemezse GEÇMEZ (gateOk t3 === true + pl) + tarih bloğu plasebosu (circOf: piyasa geneli etiketler) · ixAgg plasebo zorunlu · gün içi kurulumlar ÜÇ PARÇA (eşik/alt grup/model doğrulamada, son test yalnız rapor, setups v3) · dağıtım günü eşiği ilk 2/3'te seçilir, son 1/3 rapor · paper satışı yalnız safeSell (kendi adedi ∧ serbest adet, açığa satış yok) + Hisse AL Model 10 lotunu almaz. P1 deneme defteri (trialNote: k kural → ~k×0.05 şans geçişi; intraday trials) · model defteri (modelLedger: Hisse AL / Model 10 / Opsiyon gerçekleşen + açık, hesap toplamı ayrı, Sharpe < 60 gün 'erken') · yalnız ALIM kalıcı (LONG_ONLY sabit + koşulsuz red + check) · README yayına dahil. P2 'mekanik uyum' → 'dolum kayması ≤ %1' + bracketOk (braket açık %) · AGENTS.md ortak katman · ani hareket giriş farkı dS. Düzeltilen hükmüm: modeller arası çakışma koruması zaten vardı (açığa satış riski dar yarış durumuydu).
- ✅ 2026-12-07 Push kontrolleri: braket tespiti (held stop bacağı → bracketLegs, canlıda 15/15) · gerçekleşen defter kendi bayrağı · geriye dönük ölçüm kökü (başarısız gün işareti → vkBfDue) + eski biçim v2 yeniden koşturma · opsiyon karnesi GERÇEK fiyata bağlandı (rret; vadede içsel değer; model yalnız bilgi) · karne ↔ paper uzlaştırma (optRecon).
- ✅ 2026-12-07 BIST'ten (kullanıcı: hepsini yap): ↩️ canlı kural geri alma (onaydan sonra son 20 etiketli ters → düşer, ruleBack) · 🔁 eşli bootstrap gölge çıkışlarda (pairBoot, hafta bloğu) · rr3 (R:R ≥ 3 — Hisse AL hep 2R olduğundan 0 etiket, karşılığı 3R hedef gölgesi) + verim (Kaufman ER ≥ 0,3; 0,5 tetiklenmiyordu 1/120) etiketleri — ÖNCE ÖLÇ (vkbf v3) · tools/indcheck.mjs · bitiş kancası ABD'de zaten vardı (öneri hatamdı)
- ✅ 2026-12-08 İki ölçüm tutarlılığı (kullanıcı: evet ekle): geriye dönük kanıt art arda iki koşuda aynı yönde değilse kural canlıya girmez / sorulmaz (⏸), onay silinmez — gapdown bir sonraki koşuya kadar bekler

- ✅ 2026-12-08 Öneriler (kullanıcı: hepsini yap): 🚦 paper kaynak kapısı (gün içi + straddle sanal emri KAPALI, sinyal/mesaj sürer; karne açık) · limit giriş (prim +%1, opsiyon adımı) · vkbf kapsam teşhisi (veri gelmeyen > %10 → yazılmaz) · dönem detayı ✓✗✓ + ↕ beklenenin tersi (ters kurala çevrilmez) · saatlik grafik geçmişi kontrolü (döngü + hist concurrency) · açılış öncesi ℹ karne satırı · paper kaynak başına kümülatif $ eğrisi · live.mjs --bekle/--alan · günlük kapı kuralı (ozellik-ekle + kod-inceleme) · VKBF_V 4
- ✅ 2026-12-08 Gemini denetimi: dağıtım günü "temkin" yalnız etiketti (kural canlı değil) → "eşik üstü ℹ"; emtia→hisse ölçülüyordu ama plasebo/3 dönem yoktu → eklendi, gümüş dahil hiçbiri geçmiyor (v2, STALE:emtia ile otomatik yeniden koşu). ✅ ani hareket ℹ bilgi (kullanıcı: indir, telefon bildirimi AÇIK kalsın): FAST_INFO + karne satırı; R dayanak fiyatından → kayıp opsiyon uygulaması değil, hareketin kendisi

- ✅ 2026-12-08 Codex denetimi (kullanıcı: hepsini yap, çok iyi inşa et): istek zinciri kuruldu → bundan sonra her istek `.claude/istek/defter.jsonl` (#N, kabul ölçütü, test/canlı alan), durum `node tools/istek.mjs rapor`. Limit tavanı %3 · çoklu deneme düzeltmesi (BH %10) · son test vetosu · kararlılık etiketi
- ✅ 2026-12-08 Eşlenik denetimi (#10): site BH ikizi ↔ gate.bhKeys test ile eşit · Telegram/site metinleri aynı kaynaktan (test) · son test vetosu eski (v3) listede de canlıda · sıfır toplam satırlarında p ✓ (Telegram + site) · live.mjs dağıtım metni
- ✅ 2026-12-08 Ek öneriler #11–#20 (kullanıcı: hepsini eksiksiz yap): 🧩 güven skoru bileşenleri kapıda + güven sayısı yanında kalibrasyon notu · 🧪 opsiyon kaynak kapısı (p + BH, bütçe yalnız öneri) · 🎯 kâr al ↔ tut eşli bootstrap · 💸 paper kâr atfı + model eğrisi · 📋 haftalık özette istek karnesi · ⚡ site gün içi kurulum kartı (veto sonrası) · 🔕 ani hareket: 30 sonuçta kenar yoksa bir kez sor, /ani kapat|ac (kapalıyken gölge ölçüm) · 🧰 live.mjs --istek · insider zaten var (doğrulandı). Canlı alanlar push + günlük kapı/vkbf v5 sonrası dolar.
- ✅ 2026-12-08 #21 kâr al mesajları ölçüme bağlı (tut ↔ kâr al eşli bootstrap anlamlı kötüyse satış tavsiyesi yok, ℹ + rakam; /aldim pozisyonları da) · #22 kâr atfı opsiyon kaynak kırılımı, kapatılmış kaynak ayrı, bütçe önerisi yalnız açık kaynaklar (site ikizi testle birebir).
- ✅ 2026-12-08 #23 Yeni güven skoru ölçümü: bileşen ağırlıkları eğitimde, sınama yalnız son testte (≥ 150 gün, plasebo + 3 dönem), eski güven ≥ 70 ile kıyas. Canlı skor değişmez — kanıt çıkarsa kullanıcı onayı. (12-08 bileşen ölçümü: yalnız Stokastik RSI kanıtlı; MA/ADX/PA/MOM AL yönündeyken ters)
- ✅ 2026-12-08 #23 sonucu: yeni skor son testte kanıt vermedi (haftalık bootstrap p 0,35, dönem ✓✓✗) → canlı skor değişmedi. #24 Hisse AL aylık karne + piyasa ortamı (SPY 200G, dağıtım; haftalık tarih bloğu plasebosu) + SPY'a göre fazla getiri — yalnız ölçüm.
- ✅ 2026-12-08 #24 sonucu: Hisse AL Haziran'dan beri SPY'ın gerisinde (son 150 gün fikir başına −1,9 puan); SPY 200G / dağıtım açıklamıyor (momentum seçimi dönemi). #25 sinyal sağlığı ölçümü (son 56 gün sonuçlanan fikir SPY gerisinde → zayıf; plasebo + 3 dönem + son test) — yalnız ölçüm, kanıt = öneri.
- ✅ 2026-12-08 #25 sonucu: sinyal sağlığı ters çalıştı (zayıf dönem +%1,2 ↔ sağlıklı −%0,6, p 0,75) → canlı değişmez; ters kural veri gözetleme olur, önerilmez.
- ✅ 2026-12-10 #26 Dönüş adayları kapsamlı ölçüm (kullanıcı: hacimli ilk 100, CALL dipten + PUT zirveden, kapsamlı, stop geniş olabilir ama stopsuz işlem YOK): research/rebound.mjs + bot/rebstudy.mjs, haftalık (hold-research vkbf işi), abd_reb.json → market.reb, Telegram + site aynı metin. Opsiyon = model tahmini.
- ✅ 2026-12-10 #27 Hareketliler satırı + tema ETF adı → hisse kartı; tema satırı → ETF'nin en büyük 10 varlığı (Yahoo topHoldings, haftalık, market.etfH) → kart; emtia yön değişimi app bildirimine eklendi (PUSH_CATS + NCATS).
- ✅ 2026-12-10 #28 Kullanıcı: "app yeterince geliştiyse Telegram'ı bıraksak mı" → karar: şimdi bırakma, ölç. Bildirim teslim ölçümü kuruldu (bot kimlikli gönderim kaydı push.log ↔ telefondaki uygulamanın aldıkları; Backtest → Telefon bildirimleri). Telegram'ı bırakma ölçütü: çıkışlarda %99+ teslim (4 hafta) + PANEL_KEY ile app'ten komut + push düşerse Telegram yedeği.
- ✅ 2026-12-10 #29 Telegram sade (kullanıcı onayladı): Telegram'a yalnız çıkış, opsiyon stop uyarısı (ouyari), ani hareket, sabah özeti, onay düğmeli kural, tek seferlik duyuru, komut cevapları/arıza/hesap mesajları (etiketsiz); diğerleri yalnız app (akış + bildirim). /ayarlar tgsade → eski düzen.
- ✅ 2026-12-10 #30 Grafik ölçümü: tüm grafiklerde fare 2 tık / telefonda 2 parmak → iki nokta arası % (eskiden yeniye), fark, tarih, süre, mum.
- ✅ 2026-12-10 #31 Grafik çözünürlüğü (kullanıcı değişiklik isteyebilir): 1G 5 dk · 1H + 1A seans saatlik kapanış (10:00…16:00 NY, ih_XX.json, 30 dk'da bir; endekste Yahoo 60m 1 ay) · 3A/6A/1Y/5Y/Tümü günlük kapanış · endeks 3Y+ haftalık.
- ✅ 2026-12-10 #33 Seans dışı fiyat (kullanıcı: gece seansı fiyatı yalnız sitede, bot dar): ext.json 10 dk'da bir (Yahoo öncesi/sonrası; gece Yahoo yoksa Alpaca overnight→boats→delayed_sip), bant + hisse kartı son kapanışa göre; bot yalnız ⭐ + /aldim pozisyonları ≥ %5 → Telegram bir kez. Sonraki aday: 1G grafiğinde seans dışı bölge.
- ✅ 2026-12-10 #35 1H/1A saatlik grafiğe seans dışı saatler (kullanıcı: çizgi yeterli, tüm evren): 05:00–20:00 NY saatlik kapanış, gün başına 16 nokta; mevcut 22 seans arka planda yeniden çekilir (geçiş durumu gist'te), öncesi/sonrasında da 30 dk'da bir; gece seansı (20:00–04:00) iex'te yok → grafikte yok, fiyatı bant/kartta.
- ✅ 2026-12-10 #36 'Veri bayat' uyarısı (kullanıcı Telegram'dan): açılışta IEX'te işlem görmeyen küçük hisselerin son fiyatı dünkü kalıyordu → tarama IEX 15 dk'dan eskiyse 15 dk gecikmeli SIP (delayed_sip) daha yeni ise onu kullanır; market.veri canlı teşhis.
- ✅ 2026-12-10 #37 Sabah 'Aşırı korku CALL' QQQ 455C hatası: bozuk açılış öncesi kotasyonundan sahte delta → zincirde saneChain (iç değer altı / IV aykırı → delta yok) + pickTenor ±%15 strike bandı.
## Tekrarlayan şikâyet kalıpları (önleyici öneri kaynağı)
- "Bildirim gelmedi" → push teşhisi, kalp atışı. · "Site yavaş/güncellenmedi" → önbellek, sürüm, raw. · "Grafik bozuk" → veri hazır olmadan çizim.
- "Opsiyon fikirleri stop oluyor" → stop genişliği, theta, eşik. · "Paper kötü" → marjin, theta erimesi.
- "Tekrar eden özellik" → yeni bölüm eklerken benzerini ara.
