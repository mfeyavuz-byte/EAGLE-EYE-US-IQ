# 🦅 EAGLE-EYE US IQ — Spot + Opsiyon öneri botu (Telegram)

GitHub Actions üzerinde kendi kendine çalışır, sunucu gerekmez. Teknik motor bist-bot'tan alındı
(19 indikatör, `getSignals`); veri ABD için ücretsiz kaynaklardan gelir. Bağımlılık yok (Node 20+).
**Her kural geçmiş veriyle ölçüldü** (`research/`, `options/backtest.mjs`); ölçülmeyen iddia yok.

## Durum
| Faz | İçerik | Durum |
|---|---|---|
| 1 | Veri · motor · spot tarama · Telegram sinyal + komutlar | ✅ |
| 1b | Evren: **S&P 500 + Nasdaq'ın tamamı** (likidite filtreli, haftalık yenilenir) | ✅ |
| 3 | **Opsiyon motoru** (yalnız alım): kendi IV/Greek, oynaklık rejimi, yönetilen işlem simülasyonu, Kelly boyutu | ✅ |
| 5a | **Yön araştırması**: hangi sinyal rastgeleyi geçiyor → AL kuralı yeniden kuruldu | ✅ |
| 5b | Opsiyon geriye dönük testi (Alpaca geçmiş opsiyon fiyatları) | ✅ kod · ⏳ çalıştırma |
| — | Gerçekçi opsiyon karnesi · spot karnesi · haftalık rapor · haberler · olağandışı opsiyon hacmi | ✅ |
| — | Spot çıkış planı · boyut + sektör sınırı · bilanço öncesi opsiyon çıkışı · `/takip` | ✅ |
| 4 | Model portföy (Alpaca paper, `PAPER_TRADE=1` ile açılır) | ✅ |
| 2 | Temel analiz: SEC EDGAR (marj, büyüme, sulandırma) | ⏳ (SEC iletişim bilgisi ister) |

## Spot — ne seçer, neden
Seans boyunca ~10 dk'da bir 1.331 hisse **canlı fiyatla** taranır; **yeni** seçimler gönderilir (günlük kota: 10 AL + 6 SAT,
kalanlar `/sinyaller`). Ortak şart: ort. işlem hacmi ≥ 50M$.

**AL = momentum lideri geri çekilmede** (ufuk ~1 ay):
- 12 aylık momentum (son ay hariç) evrenin **en iyi %20'sinde**
- 52 haftalık zirvenin **%5–%25 altında** (geri çekilme var, çökmüş değil) · 200 günlük ortalamanın üstünde
- fiyat ≥ $10 · teknik motor SAT demiyor · son 10 günde hacimli sert düşüş (≤ −%5, hacim ≥ 3×) yok · sıralama: momentum
- Seviyeler ATR'den: stop 2.5·ATR altı, hedef 5·ATR üstü (R:R 2)
- **Çıkış planı**: stop kırılınca, hedefe ulaşınca ya da **21 işlem günü** dolunca "📕 SPOT ÇIKIŞ" mesajı gelir
- **Boyut**: stop'a kadar portföyün %1'i riske (`RISK_SPOT`), tek hisse en çok %10 (`MAX_POS`);
  aynı gün aynı sektörden en çok 3 sinyal (`SEC_CAP`)

**SAT = teyitli düşüş + zayıf momentum** (spotta çık / girme):
- motor SAT · güven ≥ 80 · ADX ≥ 25 · haftalık trend AŞAĞI · SPY'dan zayıf · RSI ≥ 30 · momentum alt %30

### Neden böyle? (research/ — 300 hisse, Haz 2023–Eki 2026, haftalık, 21 gün ufuk)
Ölçü: hissenin 21 günlük getirisi − aynı gün evrenin ortalaması (piyasanın yönü ölçüden çıkar).
Eğitim (< Mart 2025) ve test (≥ Mart 2025) dönemleri ayrı; yalnızca **ikisinde de tutan** kural alındı.

| Kural (günde ilk 10) | Eğitim | Test |
|---|---|---|
| Eski motor AL'i (BIST'ten gelen) | −%0.5 | −%0.1 |
| **Yeni AL** (momentum lideri geri çekilmede) | **+%2.1** | **+%3.7** |
| SAT (teyitli düşüş + zayıf momentum) — negatif = doğru | −%1.3 | −%1.1 |
| AL adayı + son 10 günde hacimli sert düşüş → **elenir** | −%0.4 (isabet %32) | −%2.2 (isabet %36) |
| **Hayatta kalan yanlılığı temizlenmiş** (o tarihteki S&P 500 üyeleri, 573 hisse): AL ilk 10 | **+%1.5** | **+%2.1** |
| aynı veri: SAT (negatif = doğru; kırpılmış ort. yalnız −%0.1) | −%0.7 | −%0.9 |
| Bilanço sonrası yukarı trend (hacimli +%5 şok) — *eklenmedi, tutarsız* | +%0.5 | +%1.0 (t ≤ 1) |

Dürüst notlar: isabet ~%50, **medyan** fazla getiri yalnız +%0.3 → avantaj büyük kazananlardan gelir;
t-istatistiği ~1–1.5 (güçlü değil); evren bugünün likit hisseleri (hayatta kalan yanlılığı). Canlıda
`/spotkarne` ve haftalık rapor bunu ölçer.

## Opsiyon — yalnız ALIM

> 🔒 **YALNIZ ALIM MODU (varsayılan):** yalnızca **long call** ve **long put**. Hiçbir bacağı satış olan yapı
> önerilmez (put/call satışı, kredili spread, iron condor, borçlu spread dahil). `OPT_LONG_ONLY=0` eski geniş matrisi açar.

Günde 2 kez (10:15 ve 14:00 NY) en iyi fikirler + istek üzerine `/opsiyon SEMBOL`. Karar zinciri:

1. **Yön**: yalnız spot seçimi (AL → call, SAT → put). Seçim yoksa öneri yok.
   **Kalibre kayma**: ölçülen fazla getirinin **yarısı** (AL: kırpılmış +%1.45/ay → yıllık +0.09; SAT: yıllık −0.07).
2. **Oynaklık**: IV rank (≥20 gün geçmiş) yoksa IV/HV · vade yapısı · skew · beklenen hareket · bilanço tarihi.
   Fiziksel σ = 0.6·(0.9·IV) + 0.4·gerçekleşen; bilanço vade içinde ya da vade yapısı tersse σ ≥ IV.
3. **Adaylar**: vade 35–120 gün (kısa/orta/uzun: ~42/63/95 gün), delta 0.35–0.80, OI ≥ 100, spread ≤ %12;
   gerçekçi dolum (orta + %30 spread). Dayanak fiyatı zincirden (put-call paritesi); IV/Greek'ler kendimiz.
4. **Yönetilen işlem simülasyonu** (`options/sim.mjs`): her aday 2.000 fiyat yolunda **gün gün** yürütülür,
   her gün BS ile değerlenir ve **mesajdaki kurallar aynen** uygulanır (+%100 kâr al · −%50 zarar durdur ·
   vadeye 21 gün kala kapat — kâr hedefi yok; kapatırken de spread ödenir). Yollar: stokastik oynaklık karışımı.
   → önerdiğimiz **işlemin** EV'si, kazanma oranı, ortalama süresi, çıkış nedenleri.
   (Vade-sonu EV'si bunu göstermez: ör. KR call'da vade-sonu +$263, yönetilen +$48 — zarar durdurma çok sık tetiklenir.)
5. **Kelly**: g(f) = E[ln(1 + f·R)] en büyüklenir → f*. Eleme: yönetilen EV ≥ %3 · maks zarar **ve** f* > 0.
   Sıralama: Kelly büyüme hızı (gün başına). **Boyut: ¼ Kelly**, üst sınır hesabın %2'si.
6. **Olağandışı hacim**: hacim ≥ 3× açık pozisyon ve ≥ 1.000 kontrat → `/opsiyon` çıktısında 🔥 (yön kanıtı değil).
7. **Yoğunlaşma**: aynı stratejiden ≤ 3, aynı sektörden ≤ 2, aynı yönden ≤ 4 fikir.

Beklenti: Alımda oynaklık primini sen ödersin, orta ölçekli hisselerin opsiyonları çoğu zaman illikittir →
**fikirler seyrek gelir**. Avantaj yoksa bot "BEKLE" der; bu bilinçli bir tasarımdır.

**Yönetim kuralları** (mesajda dolar tutarıyla):

| Yapı | Kâr al | Zarar durdur | Süre |
|---|---|---|---|
| Long call / put | **yok** (test #4: kâr hedefi koymamak −%6.1 → −%2.8) | primin %50'si | vadeye 21 gün · **vade içinde bilanço varsa bilançodan 1 gün önce** |
| *(OPT_LONG_ONLY=0)* Kredili | maks kârın %50'si | 2× kredi · kısa strike kırılırsa | vadeye 21 gün |
| *(OPT_LONG_ONLY=0)* Borçlu spread | maks kârın %75'i | primin %50'si | vadeye 10 gün |

## Karneler ve rapor
- **`/karne` — opsiyon:** açık fikirler her gün 15:00 NY sonrası **canlı alış/satış** fiyatıyla değerlenir, kural
  tetiklenince **"📕 OPSİYON FİKRİ KAPAT"** mesajı gelir. İki bölüm: *gerçekçi* (kurallarla; simülasyonun tahminiyle
  kıyas) ve *model kalibrasyonu* (vadeye kadar tutulsaydı; POP/EV tahminiyle kıyas).
- **`/spotkarne` — spot:** gönderilen her AL/SAT fiyat ve SPY ile kaydedilir; sinyal yönünde getiri ve SPY'a göre fark.
- **Haftalık rapor:** Cuma 15:30 NY (TR 23:30) — haftanın ve son 30 günün spot sonuçları, opsiyon karnesi, açık fikirler,
  model portföy, takip listesi.
- **Takip listesi (`/takip SEMBOL`):** sahip olduğun hisse için uyarı — bot SAT seçimi verirse, 200 günlük ortalama
  aşağı kırılırsa, takipteki zirvesinden %8 geri çekilirse (`WATCH_TRAIL`).
- **Model portföy (`/portfoy`, `bot/model.mjs`) — her zaman açık, sanal:** $100.000 (`MODEL_CAPITAL`), en çok 15
  pozisyon (`MODEL_SLOTS`), eşit ağırlık; AL seçimleri kalite sırasıyla boş slotlara alınır, stop / hedef / 21 işlem
  günü ile satılır; her işlemde %0.05 maliyet; günlük özsermaye ve SPY kaydı. Telegram:
  - her alım/satımda kısa **işlem** mesajı,
  - **haftalık rapor** her Cuma 15:30 NY sonrası (TR ~23:30),
  - **aylık rapor** yeni ayın ilk işlem günü 10:00 NY sonrası (önceki ay),
  - **3 aylık rapor** Ocak/Nisan/Temmuz/Ekim'in ilk işlem günü (önceki çeyrek).
  Rapor: dönem getirisi, SPY ve fark, en büyük düşüş, kapanan işlemler, en iyi/en kötü, açık pozisyonlar.
- **Opsiyon model portföyleri (`bot/optmodel.mjs`) — üç vade kolu, her biri $25.000, yalnız ALIM:**
  - **Haftalık** (vade 4–10 gün, delta ≈ 0.5): sabah SPY/QQQ CALL çağrıları · vadeden ~1 işlem günü önce çıkış
  - **Aylık** (vade 35–50 gün, delta ≈ 0.6): ETF fırsatları (RSI2 call, aşırı korku call, put) · vadeye 21 gün kala çıkış
  - **3 aylık** (vade 80–110 gün, delta ≈ 0.6): günün spot AL'leri (call) ve SAT'ı (put), likit olanlardan günde en çok
    2 call + 1 put · vadeye 30 gün kala çıkış
  - Ortak: pozisyon başına kolun %10'u (tek kontrat aşarsa %20'ye kadar 1 adet), en çok 8 açık, zarar durdurma −%50,
    kâr hedefi yok (test #4), giriş/çıkış orta ± %30 spread, günde bir canlı zincirle değerleme. İşlem mesajı her
    alım/satımda; kollar haftalık / aylık / 3 aylık **model portföy raporlarına** eklenir; `/portfoy`'da görünür.
- **⏱ 15 dk plan — SPY, QQQ, GLD, SLV (`bot/idx15.mjs` + `bot/plans.mjs`):** 09:45–15:45 NY her çeyrek saatte MUTLAKA mesaj.
  Her sembol: eğilim (VWAP + EMA9/21) ve iki kırılım planı — CALL "son 30 dk tepesi üstü", PUT "son 30 dk dibi altı";
  giriş / hedef (2R) / stop (R = max(ATR5dk, 30 dk aralığının yarısı)); eğilim yönünde kontrat (kapanışa > 90 dk varsa 0DTE).
  Eski yön skoru 60 günlük ölçümde ≈ 0R çıktığı için kaldırıldı.
- **🕐 Saatlik — en hacimli 25 hisse:** 10:30–15:30 NY her saat, tek satır plan (eğilim · CALL > giriş h hedef s stop · PUT <…);
  kıpırdamayan (satın alma bekleyen vb.) hisseler elenir.
- **🎯 Ölçülmüş gün içi kurulumlar (`bot/setups.mjs`, `research/intraday.mjs`):** trend geri çekilmesi, VWAP geri alma, açılış
  düşüşünü sindirme, sektör genişliği itkisi her 5 dk mum kapanışında taranır; yalnız 1 yıllık Alpaca ölçümünü geçenler
  (n ≥ 40, ort ≥ +0.15R, t ≥ 2; gün parçası bazında) anında gönderilir. Ölçüm haftalık + liste eskiyince kendiliğinden.
- **📌 Pozisyon takibi (`bot/mypos.mjs`):** `/aldim SPY 728C 4.50` (isteğe bağlı vade gg.aa, adet, `hedef X`, `stop Y`) →
  seans içinde ~10 dk'da bir izlenir; prim −%50, +%100, dayanak hedef/stop, vade günü kapanışa 30 dk → tek seferlik uyarı.
  `/pozisyonlarim` (anlık değer, K/Z), `/sattim SPY 728C [fiyat]`.
- **⚙️ Ayarlar (`bot/prefs.mjs`):** `/ayarlar` ile her mesaj türü aç/kapat (düğmeli); `/hesap 25000 1` → fikirlerde kontrat sayısı
  (stopta kayıp ≤ hesabın %1'i).
- **🌅 Açılış öncesi hareketliler (`bot/daily.mjs`):** 09:00–09:25 NY, en likit 400 hisse içinde ön piyasada ≥ %3 açılan 8 hisse,
  boşluk yönünde devam planı (giriş/hedef/stop) + haber başlığı.
- **📒 Gün sonu karne:** 16:05 NY sonrası tek mesaj: bugünkü fikirlerin hedef/stop/süre sayısı, net R, sanal hesap K/Z.
- **📊 Piyasa içi + gün tipi + gamma (15 dk mesajında):** S&P'nin en büyük 50 hissesinin VWAP üstü oranı ve son 5 dk yükselen
  sayısı (TICK benzeri), sektör genişliği; gün tipi 10:30 NY'den sonra (trend↑/trend↓/yatay/karışık — ilk saat aralığı ÷ günlük
  ATR ve itki); SPY/QQQ GEX seviyeleri (`bot/gex.mjs`: gamma dönüşü, call duvarı üstte, put duvarı altta; 30 dk önbellek).
- **🧪 Walk-forward araştırma (`research/intraday.mjs`, haftalık + liste eski/biçimi eskiyse otomatik):** 2 yıl Alpaca SIP 5 dk;
  kurulumlar: geri çekilme, VWAP, açılış, sektör genişliği, dünkü tepe/dip kırılımı, boşluk kapanışı, 50 büyük hisse genişliği.
  İlk %60 gün EĞİTİM, son %40 TEST; canlıya yalnız ikisinde de geçen kurulum × yön × ufuk × gün parçası × gün tipi grubu alınır.
  Lojistik olasılık modeli (16 ölçü) testte AUC ≥ 0.55 ve eşik üstü kârlıysa kullanılır; mesajda "olasılık %X".
- **🅰️/🅱️ Vade karşılaştırması:** 0DTE'ye izin varken fikirler sırayla 0DTE / sonraki vade alınır; sanal (paper) karne vade
  grubuna göre (0DTE · 1–3 gün · 4+ gün) gerçek dolumlarla raporlanır.
- **🔄 Aşırı satım → hızlı dönüş (`bot/rebound.mjs`):** 15:30–15:50 NY günde 1; kaliteli (kârlı, nakit üreten), 200g üstü,
  RSI(2) < 5 ve 20g ortalamanın 2 ATR altı → giriş kapanışa yakın, hedef 10g ortalama, stop −2 ATR, en çok 10 gün,
  2–4 hafta call. Ölçüm (`research/rebound.mjs`, 2015 sonrası 100 likit hisse): ort. +%1.04 / 3.8 gün, kazanan %71
  (rastgele gün +%0.27 / 2.5 gün). ⚠ Bugünkü S&P 500 üyeleriyle ölçüldü (hayatta kalan yanlılığı).
- **⚡ Ani hareket / ani dönüş alarmı (`bot/fast.mjs`):** seans boyunca arka planda ~30 sn'de bir, 16 likit opsiyonlu sembolde
  (SPY, QQQ, IWM, NVDA, TSLA, AAPL, MSFT, AMZN, META, GOOGL, AMD, AVGO, NFLX, PLTR, COIN, MU; `FAST_SYMS` ile değişir) 1 dk mumlar.
  Son 5 dk getirisi normal oynaklığın ≥ 3.5σ katı + hacim ≥ 1.8× + 30 dk zirvesi/dibi kırıldı → **anında** CALL/PUT ALIM fikri
  (kontrat, prim, stop = patlamanın yarısı, hedef 2R, zaman stopu 30 dk). Gün dibi/zirvesinden sonraki 30 dk içindeki ters
  patlama "ANİ DÖNÜŞ" diye gelir. Saf V-dönüş kuralı ölçümde kaybettirdi (ort. −0.17R) → kapalı (`FAST_REV=1` ile açılır).
  Ölçüm (19–25 Kasım, gerçek 1 dk veri): 15 alarm, 9 hedef, 3 stop, ort. +1.12R — örneklem küçük, canlı karne şart.
  Sembol başına 20 dk'da 1, tarama başına en güçlü 3, günde en çok 20 alarm.
- **📒 Canlı fikir karnesi (`bot/ideabook.mjs`):** 15 dk fikirleri (60 dk ufuk) ve ani hareket alarmları (30 dk ufuk) kaydedilir,
  ufku dolunca 1 dk mumlarla HEDEF / STOP / SÜRE ve R katı olarak sonuçlanır (aynı mumda ikisi = STOP). Günün ilk 15 dk
  mesajında önceki gün + 7 gün karnesi, haftalık raporda ve `/fikirkarne`'de 7/30 gün. Her süreç kendi Gist dosyasına yazar.
- **📅 Önemli veri günü uyarısı (`bot/macro.mjs`):** Forex Factory haftalık takvimi (USD, yüksek etki: CPI, istihdam, PCE, GDP…)
  + 2026 FOMC yedeği. Sabah mesajında ve 15 dk fikirlerinde o günün verileri; veriye ±45 dk kala 15 dk fikri ve ani hareket
  alarmlarına "sahte kırılım riski" uyarısı.
- **🚪 Çıkış mesajları (`bot/exits.mjs`):** 15 dk fikirleri ve ani hareket alarmları ~30 sn'de bir canlı izlenir; STOP
  (hedefle aynı anda gelirse STOP), HEDEF, ZAMAN STOPU (0DTE 45 dk, diğer 90 dk, ani hareket 30 dk) ya da seans bitimine ≤ 5 dk
  → fikir başına TEK "POZİSYONU KAPAT" mesajı (dayanak, R sonucu, opsiyonun tahmini değeri). Gönderilen çıkışlar Gist'te tutulur.
- **🧾 Alpaca sanal opsiyon işlemi (`bot/optpaper.mjs`):** fikirler paper hesapta piyasa emriyle ALINIR, çıkışta SATILIR (açığa
  satış yok; uç nokta sabit paper-api). Fikir başına $1.000 (`OPT_PAPER_BUDGET`); kapatmak için repo değişkeni `PAPER_OPT=0`.
  Haftalık rapor ve `/fikirkarne`: GERÇEK dolumlarla işlem sayısı, kazanan oranı, ortalama getiri, net K/Z.
- **🎚 Karneye göre eşik ayarı (`bot/tune.mjs`):** günde 1; ≥ 40 sonuçlanmış fikirden sonra 15 dk skor eşiği (3→4.5) ve ani hareket
  σ eşiği (3.5→5) yalnız SIKIYA doğru, ortalaması pozitif ve ≥ 20 fikri olan en düşük eşik seçilir; değişince Telegram'a bildirilir.
- **🎯 Bilanço straddle (`bot/earnings.mjs`):** her gün 15:00–15:50 NY: bugün kapanış sonrası / yarın açılış öncesi açıklayan
  ≥ $20 milyar hisselerde ATM call + put (yalnız alım). Fiyatlanan hareket ≤ 0.8 × son 4 bilançonun ortalama tepkisi ise
  "STRADDLE AL" (paper'da da alınır), tepki günü 10:00 NY'de çıkış mesajı. Takvim: Nasdaq (saat yoksa Yahoo). Geriye dönük
  test: Actions → "Bilanço straddle testi" (`research/earnings.mjs`, Alpaca geçmiş opsiyon fiyatları, 2024-03 sonrası).
- **🔎 Canlı veri denetimi (`bot/liveaudit.mjs`):** her seans günü ilk taramada (09:35 NY sonrası) ve `/veri` ile: Alpaca IEX
  son işlem yaşı (SPY/QQQ ≤ 60 sn), 1 dk mum yaşı (≤ 3 dk), Yahoo fiyat yaşı ve Alpaca ile farkı (≤ %0.10), opsiyon zincirinin
  canlıdan geri kalması (≤ %0.15), canlı VIX vekili (VIXY), tarama kapsamı. Kurallar: zaman damgasız fiyat "canlı" sayılmaz;
  15 dk fikri 5 dk'dan eski fiyatla, ani hareket alarmı 3 dk'dan eski mumla işlem fikri VERMEZ; opsiyon primi canlı dayanak
  fiyatına göre yeniden hesaplanır; gün içi VIX skoru canlı VIXY ile (Yahoo ^VIX 15 dk gecikmeli); sabah tahmini açılışı ön piyasa
  SPY/QQQ canlı fiyatından (ES/NQ vadeli Yahoo'da 10 dk gecikmeli). Her fikir mesajında "Veri: kaynak · yaş" satırı.
- **⚠ Bot durdu uyarısı:** tarama 45 dk'dan uzun çalışmadıysa (zincir koptuysa) yeniden başladığında süreyi bildirir.
- **🧭 Faz 7 — kalite + sektör rotasyonu (`bot/edge.mjs`):** 11 sektör ETF'inin 3 aylık getirisi; zayıf 3 sektördeki AL ve
  güçlü 3 sektördeki SAT, zarar eden / nakit yakıp ROE'si negatif / borç/özsermaye > 300 olan AL sıranın sonuna iner ve
  etiketlenir (silinmez; günlük kota yüzünden pratikte elenir). Geçmiş temel veri ücretsiz değil → geriye dönük test edilemedi.
- **📰 Haber duygusu (`bot/news.mjs`):** sözlük tabanlı başlık puanı; yeni AL/SAT mesajlarında son 48 saatin etiketi (yalnız
  bilgi, kurala girmez). `research/news.mjs` (Actions → "Haber duygusu araştırması") olumlu/olumsuz başlık sonrası 1 ve 5
  günlük SPY'a göre getiriyi ölçer; anlamlı çıkarsa kurala eklenir.
- **💎 Değer (ucuz hisse) portföyü (`bot/value.mjs`) — $100.000:** S&P 500 + ≥ $10 milyar Nasdaq, fiyat ≥ $10.
  Kalite kapıları (değer tuzağına karşı): kârlı (EPS > 0, marj > %5, özsermaye kârlılığı > %8), borç/özsermaye < 200,
  serbest nakit akışı > 0, bot SAT demiyor, 52h zirvenin ≥ %60'ı; ileri F/K 0–40, ileri F/K ≤ 1.15 × F/K (kâr erimesi
  beklenmiyor) ve ≥ 0.5 × F/K (bölünme sonrası bozuk tahmin = veri hatası). **ABD'ye göre ucuzluk — ana ölçü İLERİ F/K:**
  her ölçü KENDİ SEKTÖRÜ içinde yüzdeliklenir (ABD'de sektör F/K'ları çok farklı; ≥ 6 aday yoksa evrenle). Ağırlıklar:
  1/ileri F/K %50 · FCF verimi %15 · 1/(FD/FAVÖK) %15 · 1/F/K %10 · 1/PD/DD %10. Ön eleme de sektör içi ileri F/K'ya göre
  (her sektörün en ucuzları, 80 aday). En ucuz 10 (sektör başına ≤ 2; aynı sektörün farklı adları birleşik), eşit ağırlık; **aylık**
  yeniden dengeleme (yeni ayın ilk işlem günü). Haftalık / aylık / 3 aylık raporlarda ve `/portfoy`'da.
  ⚠ Geçmiş temel veriler ücretsiz olmadığı için **geriye dönük test edilemedi** → canlı karne (SPY'a göre) ile ölçülür.
- **Alpaca paper (isteğe bağlı):** Variables → `PAPER_TRADE` = `1` → aynı AL'leri Alpaca **paper** hesabında braket
  emirle uygular (gerçek dolum); gerçek hesaba dokunmaz (uç nokta sabit `paper-api`).
- **0DTE/1DTE:** eklenmedi — yalnız alımla %90 kâr olasılığı matematiksel olarak mümkün değil (ATM'de başabaş fiyatın
  üstünde → ~%40–45; derin ITM'de ~%50); en iyi ölçülen gün içi kural %55–61 isabet.
- **IV geçmişi:** her gün en likit 250 hisse + SPY/QQQ/IWM için IV30 (Gist `abd_ivhist.json`) → ~20 günde IV rank.

### Komutlar
`/hisse NVDA` (seçim + faktörler + teknik + **son haberler**) · `/opsiyon AAPL` · `/sinyaller` · `/karne` ·
`/spotkarne` · `/takip SEMBOL` · `/birak SEMBOL` · `/takiplerim` · `/portfoy` · `/etf` · `/durum` · `/yardim`
> Komutlar bot çalışırken okunur (seans içinde ~10 dk gecikmeyle).

**Butonlar:** spot sinyal mesajında her hisse için 🔎 butonu (`/hisse`), `/hisse` altında "📊 Opsiyon analizi" ve
"👁 Takip et", opsiyon fikirlerinde 📊, ETF fırsatında "⚡ SPY/QQQ durumu". Tıklama bir komut gibi işlenir.
**Grafik:** `/hisse` son ~6 ayın fiyatı + 50g/200g ortalama + stop/hedef çizgileriyle gelir (quickchart.io; yalnız
herkese açık fiyat verisi gider; `CHARTS=0` kapatır).
**Yapay zekâ yorumu (isteğe bağlı):** `ANTHROPIC_API_KEY` secret'ı eklenirse spot sinyallerine ve `/hisse`'ye
Claude'dan 2-3 cümlelik Türkçe yorum eklenir — yalnız mesajdaki metriklere (ve haber başlıklarına) dayanır, fiyat
tahmini yapmaz. Model: `AI_MODEL` repo değişkeni (varsayılan `claude-opus-5-5`, düşük effort); güvenlik reddinde sunucu
tarafı yedek model. SDK GitHub'da kurulur; kurulum ya da çağrı başarısız olursa bot yorumsuz devam eder. Maliyet: mesaj
başına bir istek (yaklaşık birkaç sent / gün).

## 🌅 Açılış öncesi mesaj — SPY / QQQ gün içi call (`bot/morning.mjs`)
Her işlem günü 07:30–09:29 NY arasında (TR ~15:30–17:30) bir kez: VIX seviyesi/değişimi, ES/NQ vadeli (gece hareketi),
trend (200g), RSI(2), haber başlıkları. Ölçülmüş (`research/premarket.mjs`, açılış→kapanış, 1993–2026, eğitim/test,
SPY ve QQQ) üç yukarı koşul: **VIX > 30** · **VIX dün ≥ +%10 & trend yukarı** · **RSI(2) < 10 & trend yukarı**.
- Skor ≥ 1 → **CALL (gün içi)**: geçmiş isabet SPY %55–56 (skor ≥ 2: %53–61), ort. +7…+20 bp; **HEDEF / STOP** = tahmini
  açılış ± 0.5 × beklenen günlük hareket (VIX/√252; QQQ ×1.25); hiçbiri olmazsa kapanışta çık; ≥ 2 günlük vadeli
  ~0.5 delta call önerilir.
- Skor 0 (günlerin ~%84'ü) → **NÖTR**, işlem önerilmez (gün içi yön geçmişte yazı-tura).
- CALL günlerinde **üç vade seçeneği**: **0DTE** (bugün), **1DTE** (yarın), **haftalık** (~1 hafta), her biri ATM'ye yakın
  (delta ≈ 0.5) kontrat, fiyat (orta + %30 spread), başabaş ve **vadede kâr olasılığı** (log-normal; kontratın IV'si +
  ölçülmüş gün içi avantaj). Yalnız alımda bu olasılık tipik olarak %30–45'tir — %90 değil; mesaj bunu açık yazar.
- **Aşırı korku** (Korku & Açgözlülük < 25) varsa ayrıca **2–3 hafta vadeli call** (delta ≈ 0.6) önerisi ve kâr olasılığı.
- **Sabah put önerilmez**: açılış öncesi bilgiyle düşüş yönünde ölçülmüş avantaj yok (test döneminde zarar). Gün içi
  düşüş sinyalinde ETF modülü ayrıca PUT bildirir.
- `/sabah`: çağrıların karnesi (gün yukarı kapandı mı, hedef/stop görüldü mü). Tatil günleri Alpaca takviminden atlanır.

## 😨 Korku & Açgözlülük endeksi (`spot/feargreed.mjs`)
CNN'in veri uç noktası otomatik istekleri engelliyor (HTTP 418) — engel aşılmaz. Bunun yerine **CNN'in yayımladığı
yöntemle** kendi endeksimiz: günlük geçmişi ücretsiz olan 4 bileşen — S&P 500 / 125g ortalama (momentum), VIX / 50g
ortalama (ters), SPY − TLT 20g getiri (güvenli liman), HYG − IEF 20g getiri (riskli tahvil). Her bileşen son 252 güne
göre yüzdelik sıra, endeks = ortalama (0 aşırı korku … 100 aşırı açgözlülük). Ölçüm (`research/feargreed.mjs`, 2008–2026,
eğitim < 2017 ≤ test):
- **Aşırı korku (< 25) → 5–10 gün yukarı:** 10 gün sonra SPY +%0.62 / +%0.73 (taban +%0.28 / +%0.53), QQQ +%0.76 /
  +%1.01 (taban +%0.50 / +%0.77); yükselen oran tabanla benzer → avantaj ortalamada.
- Aşırı açgözlülük (> 75): iki dönemde tutarsız → **satış/put sinyali olarak kullanılmaz**. 1 günlük etki tutarsız →
  sabah gün içi skoruna katılmaz (yalnız gösterilir).
- Kullanım: ETF modülünde **"😱 AŞIRI KORKU call"** (SPY/QQQ, ≥ 30 gün vade, delta ≈ 0.6): endeks ≥ 50'ye dönünce ya da
  10 işlem günü sonra **KAPAT**. Sabah mesajı, `/etf`, `/durum` ve haftalık raporda endeks + bileşenleri. `FG_ETF=0` kapatır.

## SPY / QQQ kısa vade call ve put (yalnız ALIM — opsiyon satışı yok)
**Call** (`spot/etfsignal.mjs`): kapanış > 200g ortalama **ve** RSI(2) < 5 (güçlü) / < 10 (normal) → **kapanış 5g
ortalamanın üstüne çıkınca** ya da en çok 10 işlem günü sonra çık. Ölçüm (`research/etf.mjs`, eğitim < 2014 ≤ test):
isabet SPY %82 / %78, QQQ %71 / %81; ort. +%0.6–0.8; ~3 gün; günlük getiri tabanın 4–6 katı.
**Put** (zayıf): kapanış < 200g ortalama **ve** RSI(2) > 90 → kapanış 5g ortalamanın **altına inince** çık. Ölçüm: isabet
SPY %72 / %59, QQQ %55 / %63; ort. düşüş +%0.15–0.94 — dört ölçümde pozitif ama call'dan zayıf (`ETF_PUTS=0` kapatır).
Bot 15:30 NY sonrası günde bir kontrol eder; sinyalde canlı zincirden kontrat önerir (vade ≥ `ETF_DTE`=30 gün,
|delta| ≈ `ETF_DELTA`=0.6, likit), çıkış koşulunda **"📕 ETF KAPAT"** gönderir, ETF karnesine yazar.
**Hisse SAT seçimlerinde long put** önerilir (`OPT_PUTS=0` kapatır); her fikir yönetilen işlem simülasyonu + Kelly'den geçer.
Vade/delta seçimi: Actions → **ETF opsiyon geriye dönük test** (14/30/60 gün × delta 0.5/0.7, gerçek opsiyon fiyatları).

## Geriye dönük test ve araştırma
```bash
npm run backtest:signals                  # anahtarsız: geçmiş seçimler → dayanağın 21g getirisi vs taban
npm run backtest:opt                      # .env'de ALPACA anahtarlarıyla: seçimler → gerçek geçmiş opsiyon fiyatları
F_OUT=factors.json node research/factors.mjs && node research/evaluate.mjs factors.json   # faktör araştırması
```
GitHub'da: Actions → **Opsiyon geriye dönük test** → Run workflow (anahtarlar secret'lardan; sonuç iş özetinde).
Opsiyon testi: AL → call, SAT → put (≥35 gün, delta ≈ 0.6), giriş sinyalden sonraki gün kapanışı, canlı kurallarla
çıkış; **kontrol grubu** aynı hisse/gün ters yön; maliyet %0/%3/%6 duyarlılığı; 8 çıkış kuralı varyantı;
**girişteki IV/HV dilimleri** ("ucuz IV'de almak daha mı iyi?"); `min_dte` = 180 ile **LEAPS** modu. Sonuç Telegram'a da gelir.
Hayatta kalan yanlılığına karşı: `F_PIT=sp500_ticker_start_end.csv` ile araştırma her tarihte yalnız o günkü S&P 500
üyelerini kullanır (fja05680/sp500).

**Fikir koruyucu** (`bot/guard.mjs`, ani hareket + kurulum fikirleri): canlı karnede son 10 fikri ekside olan tür 30 gün durur,
sonra ×0.6 adetle yeniden denenir · adet canlı ortalama R'ye göre ×0.6 / ×1 / ×1.3 (küçük örnek sıfıra çekilir) · aynı yönde,
aynı sektörde (ya da 1 dk korelasyon ≥ 0.8) açık fikir varken 2. fikir yarım adet, 3.'sü yok; **lider sektörde** (SPY'dan
≥ %0.5 iyi, ilk 3) 2 tam + 1 yarım. **Varsayım testi:** aynı mumda hedef + stop → stop sayılır; araştırma ters varsayımın
farkını da yazar. **1–2 ay tutuş** (`bot/hold.mjs`, `research/hold.mjs`, Actions → **Tutuş testi**): her tarihte o günün en
likit 150 S&P 500 hissesi, aylık walk-forward; yalnız test geçerse haftalık liste (`/tutus`).

**Teknik formasyonlar** (`bot/ta.mjs`, `research/ta.mjs`, Actions → **Teknik formasyon testi**, Pazar): Elliott (NEoWave kuralları:
2. dalga, 4. dalga, zikzak ABC, flat, daralan üçgen, bitiş diyagonali), düşen trend kırılımı, dipten dönüş (RSI uyumsuzluğu), MA20
geri çekilme; trend kısa vadeli ölçülür (EMA20/50 + dip yapısı). Kesişim: momentum lideri / lider sektör. Yalnız testi geçenler canlıda
(15:30 NY). Aynı iş akışı sinyalleri **gerçek opsiyon fiyatıyla** da test eder (`research/ta-opt.mjs`, Alpaca, %3 maliyet).
**200 haftalık ortalama:** yukarı/aşağı kırılım (haftalık kapanış), ilk geliş, geri test → net öneri + kovalama filtresi (≥ %5 uzakta: bekle).
Formasyon ve 200 WMA fikirleri canlı karnede (`/fikirkarne`) ve 30 gün durdurma korumasında. **Bilanço filtresi:** vadeden önce
bilanço → uyarı, ≤ 5 gün → fikir yok.

**Web paneli** (`panel/`, GitHub Pages): https://mfeyavuz-byte.github.io/EAGLE-EYE-US-IQ/ — Bugün · Hisseler · Piyasa · Karne. Veri:
herkese açık AYRI Gist (`vars.PANEL_GIST_ID`), bot 2 dk'da bir yazar; hesap/pozisyon bilgisi asla yazılmaz.
**Telefon bildirimi (isteğe bağlı):** `secrets.NTFY_TOPIC` → önemli fikirler ntfy uygulamasına da gider.

**Piyasa panosu** (`bot/pazar.mjs`): 24 tema ETF'i (1G/1H/1A/3A; rotasyon `research/themes.mjs` ile ölçüldü, tutarlı değil → bilgi) ·
en çok yükselen/düşen/olağandışı hacim · takvim (makro + büyük bilançolar) · olağandışı opsiyon hacmi (14:30 NY, bilgi) · içeriden toplu
alımlar (OpenInsider; canlı karne: 60 gün sonra SPY'a göre). Sabah mesajında temalar, VIX yönü (`bot/vix.mjs`) ve risk radarı (`bot/radar.mjs`).

**Yerel deneme:** `DRY_RUN=1 FORCE=1 TG_FAKE_CMDS="/hisse AAPL;/durum" node bot/run.mjs` (komutlar) ·
`FORCE_STEPS=gunsonu,donus,formasyon,tutus` (saatli adımlar) · `TA_CFG='{"allow":[...]}'` (formasyon listesi).

## Kurulum
1. **Yeni Telegram botu:** @BotFather → `/newbot` → token. @userinfobot → chat ID. Kendi botuna `/start` yaz.
   ⚠ bist-bot ile **aynı token'ı kullanma** — iki bot aynı token'dan komut okursa birbirinin komutlarını yutar.
2. **Gist:** gist.github.com → dosya `abd_state.json`, içerik `{}` → *secret gist* → URL'deki ID.
   Token: GitHub → Settings → Developer settings → Tokens (classic) → sadece `gist` izni.
3. **Alpaca (şiddetle önerilir):** ücretsiz hesap → Paper → API Keys. Toplu günlük mum (~60 istek), canlı IEX fiyatı,
   tatil takvimi, haberler, geçmiş opsiyon fiyatları.
4. Repo → Settings → Secrets and variables → Actions:

| Secret | Zorunlu |
|---|---|
| `TG_TOKEN`, `TG_CHAT` | ✅ |
| `GH_GIST_TOKEN`, `GIST_ID` | ✅ (yoksa durum, karneler ve IV geçmişi kaybolur) |
| `ALPACA_KEY_ID`, `ALPACA_SECRET_KEY` | önerilir (haberler ve opsiyon testi için gerekli) |
| `ANTHROPIC_API_KEY` | isteğe bağlı (yapay zekâ yorumu) |

Repo **değişkenleri** (Variables): `PAPER_TRADE` = `1` (model portföy), `AI_MODEL` (yorum modeli).
Herhangi bir workflow başarısız olursa Telegram'a 🚨 alarm gelir; tarama her çalışmadan önce birim testlerini koşar.

5. Actions → **EAGLE-EYE US IQ — Spot + Opsiyon** → Run workflow (`force` işaretli) → Telegram'a mesaj düşmeli.

## Yerel kullanım
```bash
npm test                                         # birim testleri
npm run dry                                      # Telegram'a göndermeden tam tarama
DRY_RUN=1 FORCE=1 OPT_FORCE=1 SYMBOLS=AAPL,NVDA,SPY node bot/run.mjs   # opsiyon fikirleri dahil
DRY_RUN=1 FORCE=1 WEEKLY_FORCE=1 node bot/run.mjs                      # haftalık rapor dahil
npm run universe                                 # evreni yeniden kur (spot/universe.json)
```
Ayarlar (env) — spot: `MOM_TOP`, `HI52_MIN`, `HI52_MAX`, `MIN_PRICE_AL`, `MOM_SAT_MAX`, `MIN_CONF_SAT`, `MIN_ADX_SAT`,
`MIN_RSI_SAT`, `MIN_DVOL`, `MAX_AL_DAY`, `MAX_SAT_DAY`, `SEC_CAP`, `RISK_SPOT`, `MAX_POS`, `SPOT_HOLD`, `WATCH_TRAIL`, `CORE_N` · opsiyon: `OPT_EDGE_AL`, `OPT_EDGE_SAT`,
`OPT_DIR_TRUST`, `OPT_MIN_EDGE`, `OPT_ACCOUNT`, `OPT_RISK`, `OPT_KELLY_FRAC`, `OPT_SIM_N`, `OPT_SIM_TOP`, `OPT_MIN_OI`,
`OPT_MAX_SPREAD`, `OPT_SLIP`, `OPT_LONG_ONLY`, `OPT_INV`, `OPT_INV_HARD`, `IV_TOP`.

## Dosyalar
```
core/engine.mjs        teknik motor (bist-bot kopyası)          core/backtest.mjs     eski spot backtest
data/yahoo.mjs         mum + opsiyon zinciri + risksiz faiz     data/alpaca.mjs       toplu mum, canlı fiyat, saat,
data/market.mjs        NY seans saatleri                                              haberler, geçmiş opsiyon mumları
universe/build.mjs     S&P 500 + Nasdaq → likidite → spot/universe.json
spot/scan.mjs          analiz + faktörler + kesitsel momentum sırası + seçim kuralları + tarama
research/factors.mjs   faktör veri seti           research/evaluate.mjs   eğitim/test ayrı kural değerlendirmesi
options/bs.mjs         Black-Scholes, Greek'ler, IV çözücü
options/dist.mjs       log-normal & Student-t dağılım, vade-sonu EV/POP/CVaR, kâr-zarar profili
options/sim.mjs        yönetilen işlem simülasyonu + Kelly
options/chain.mjs      zincir yükleme + kendi IV/delta hesabı + likidite + vade seçimi
options/vol.mjs        HV (C2C, Yang-Zhang), ATM IV, IV30, vade yapısı, skew, beklenen hareket, rejim
options/strategies.mjs aday yapılar                options/flow.mjs   olağandışı opsiyon hacmi
options/engine.mjs     yön → aday → simülasyon → Kelly → seçim
options/backtest.mjs   opsiyon geriye dönük testi (Alpaca)
options/ivhist.mjs     IV30 geçmişi (IV rank)      options/book.mjs   opsiyon karnesi (günlük değerleme, kurallar)
options/format.mjs     Telegram mesajları
bot/run.mjs            ana akış + komutlar + haftalık rapor     bot/spotbook.mjs  spot karnesi + çıkış planı
bot/watch.mjs          takip listesi                             bot/paper.mjs     model portföy (Alpaca paper)
bot/state.mjs          Gist                                      bot/telegram.mjs  Telegram (parçalama, tekrar deneme)
```

## Veri kaynakları (Investing.com kullanılmaz)
| Veri | Kaynak | Canlılık |
|---|---|---|
| Hisse son fiyatı (sinyal anı) | **Alpaca IEX** | gerçek zamanlı (tek borsa) |
| Günlük mumlar (göstergeler) | **Alpaca SIP** (anahtar yoksa Yahoo) | 15 dk gecikmeli; son mum canlı fiyatla güncellenir |
| Opsiyon zinciri, risksiz faiz | **Yahoo** | ~15 dk gecikmeli, gerçek alış/satış |
| Haberler | Alpaca (Benzinga) | gerçek zamanlı |
| Geçmiş opsiyon fiyatları (test) | Alpaca (indicative) | Şubat 2024'ten beri |

**Veri sağlığı** her taramada ölçülür (canlı fiyat gelen hisse sayısı, medyan yaş) ve `/durum`'da görünür; seans içinde
canlı fiyat %50'nin altına düşer ya da 30 dk'dan bayatlarsa Telegram'a **⚠ VERİ UYARISI** gelir (günde 1).
Ayrıca seans içinde her taramada **SPY çapraz kontrolü**: Alpaca canlı fiyatı 5 dk'dan eskiyse ya da Yahoo fiyatından
%0.3'ten fazla saparsa aynı uyarı gelir (log'da her turda yazılır: `Çapraz kontrol SPY: …`).
Tarama ~10 dk'da bir — sinyal, koşul oluştuğu turda (en geç ~10 dk içinde) gelir.

**AL/SAT iyileştirme denemeleri** (o tarihteki S&P 500 üyeleri): kısa vadeli geri çekilmede giriş, RSI filtresi, 50g
ortalama, 6 aylık / birleşik momentum, tepki yükselişinde SAT, çöküş ve hacimli şok kuralları dahil 13 varyant
denendi; hiçbiri mevcut kuralları **iki dönemde birden** geçemedi (bazıları yalnız test döneminde iyi → aşırı uyum
riski) → kurallar değiştirilmedi.

## Veri notları ve sınırlar
- Opsiyon zinciri Yahoo'dan (~15 dk gecikmeli, gerçek alış/satış). **Emir öncesi canlı fiyatı kontrol et.**
- Gerçek zamanlı opsiyon verisi ücretsiz değil (Alpaca OPRA aboneliği ya da aracı kurum verisi).
- Modeller Avrupa tipi BS varsayar; simülasyon IV'yi sabit tutar (IV düşüşü/yükselişi modellenmez).
- Araştırma sonuçları geçmişe aittir; hayatta kalan yanlılığı ve rejim değişimi riski vardır.

> ⚠ Yatırım tavsiyesi değildir. Kişisel kullanım içindir.
