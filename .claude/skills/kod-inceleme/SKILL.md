---
name: kod-inceleme
description: EAGLE EYE US IQ (abd-bot: ABD hisse + opsiyon Telegram botu, GitHub Actions döngüsü, GitHub Pages PWA sitesi) için commit öncesi kod incelemesi ve "fix bugs / genel tarama / uyum kontrolü / son kontroller" istekleri. Kullanıcının kalıcı kurallarını ve geçmişte yaşanan hataları kontrol listesi olarak uygular, tek komutluk kontrolleri koşar, hatayı düzeltir, Türkçe ve kısa raporlar.
---

# Kod inceleme — EAGLE EYE: US IQ

"Temiz" demeden önce §1'deki komutlar GERÇEKTEN çalışmış olmalı. Önce otomatik kontrolleri koş, yalnız düşen yeri oku (token tasarrufu). Büyük dosyaları (bot/run.mjs, panel/index.html) baştan sona okuma: `grep -n` ile yeri bul, `sed -n a,bp` ile parça oku.

## 0. Değişmez kurallar (ihlal = kritik hata)
1. **Opsiyon yalnız ALIM** (uzun CALL / uzun PUT; put almak serbest). Opsiyon satışı, yazma, açığa satış, kredi spread önerisi YOK — mesaj metni, paper emri, site metni dahil. "SAT" yalnız spot çıkışı / elde olanı kapatmak anlamında geçebilir.
2. **Önce ölç, sonra aç**: yeni sinyal canlıya ancak walk-forward (öğrenme/test ayrımı, maliyet sonrası pozitif) geçince girer; geçmeyen "bilgi" etiketiyle gösterilir ya da kapalı kalır (ör. hedge çalışması geçmedi → kapalı). Araştırma iş akışı + `checksetups` STALE bayrağı + sonuç dosyası olmadan canlı sinyal açılmaz.
3. **Çekirdek özellik sorulmadan kaldırılmaz.** "Temkinli ol ama kaldırma": risk kapalı rejimde de CALL fikirleri gelir, yalnız uyarı eklenir.
4. **Site = Telegram eşitliği**: `{ panel: "tür" }` ile giden her tür sitede LAB etiketi + `block(...)` yeriyle görünür; `PUSH_CATS` (bot/telegram.mjs) = `NCATS` (site, + "izle"). `test/parity.test.mjs` geçmeli. Yeni mesaj türü = LAB + block + gerekirse prefs anahtarı + Telegram'da da aynı içerik.
5. **Gizlilik**: depo herkese açık. Token, API anahtarı, VAPID özel anahtarı, push abonelik uç noktası depoya / herkese açık gist'e / panele YAZILMAZ (panelde yalnız uç noktanın 10 karakterlik özeti). Kullanıcının e-postası/adı hiçbir dış isteğe girmez (VAPID `sub`, User-Agent, SEC dahil). Panel `/hesap` tutarı, kontrat adedi, `/aldim` pozisyonlarını göstermez — istisna Alpaca paper (sanal) hesap. Claude anahtar/token girmez; Secrets/Variables'ı kullanıcı ekler. `.claude/` (skill, kanca, ISTEKLER.md) ve CLAUDE.md da AÇIK depoda — oraya da sır/e-posta/hesap bilgisi yazılmaz (check.mjs tarar).
6. **Push sonrası kendini yenileme**: scan.yml `push` yolları (bot data spot options research requests universe package.json scan.yml) + döngüdeki 2 dk'lık `main HEAD ≠ GITHUB_SHA` kontrolü korunur. Yeni kod klasörü eklenirse push yollarına eklenir.
7. **API sınırı**: site ve elle kontroller veriyi raw gist URL'lerinden okur. Elle `curl api.github.com` YAPMA (IP başına saatte 60 → site "bağlantı yok"a düştü).
8. **Sabitler**: açılış öncesi mesaj saatleri (07:30–09:29 NY), 15 dk plan (09:45–15:45 NY), haftalık işler; 3000 hisse evreni (hacim + piyasa değeri; ETF/fon/kripto tröst/tercihli/SPAC hariç, min $0.5M/gün); kayan şerit `spot/tape.json` (104 sembol) değişmez. Site açık tema (koyu tema yok), başlık "EAGLE EYE: US IQ".
9. **Mesajlar**: kısa Türkçe, yasal uyarı yok, çift mesaj yok (yeniden başlatmada `last_q`, `seedMarket`, `seedFeed`).
10. **Teslim**: yalnız commit; push'u kullanıcı GitHub Desktop'tan yapar ("Push origin"; uzak önde ise önce "Pull origin"). Commit öncesi `git fetch` + `git status -sb`. Commit mesajı Türkçe + Co-Authored-By satırı. Sır içeren dosya commit'lenmez.

## 1. Komutlar (hepsi koşulmadan "temiz" deme)
```bash
node tools/check.mjs          # sözdizimi (tüm .mjs, site betikleri, sw.js) · JSON · SITE_V = sw sürümü · satır ortası // tuzağı · sır taraması
npm test                      # tüm testler (eşitlik, web push, sw bildirim kutusu dahil)
JSDOM_DIR=<jsdom@24 klasörü> node tools/smoke.mjs   # site GERÇEK veriyle: sekmeler, Tara listesi, şerit, #/h/AAPL, #/n, betik hatası
```
jsdom yoksa scratchpad'e kur: `npm i --prefix <scratchpad>/jd jsdom@24 --no-audit --no-fund --silent`.
Bot kodu değiştiyse kuru çalıştırmalar (her biri `RUNNER_TEMP=$(mktemp -d)`; çıktıda `TypeError|ReferenceError|is not a function` sıfır olmalı):
```bash
DRY_RUN=1 FORCE=1 node bot/run.mjs
SYMBOLS=SPY,QQQ,AAPL,MSFT,NVDA,AMZN,TSLA,META DRY_RUN=1 FORCE=1 node bot/run.mjs   # hızlı (~30 sn, küçük evren) — Yahoo yerelde 429 verirse tam evren dakikalarca sürer
DRY_RUN=1 node bot/idx15.mjs
DRY_RUN=1 FAST_ONCE=1 node bot/fast.mjs
DRY_RUN=1 TG_FAKE_CMDS="/durum;/bildirim test;/hisse AAPL;/opsiyon MSTR" node bot/cmd.mjs
```
İş akışı değiştiyse: `ruby -ryaml -e 'YAML.load_file("…")'`. GitHub'daki "Kontrol (her push)" iş akışı aynı üç kontrolü koşar; kırmızıysa hata notunu (::error::) oku.
Canlı kontrol (yalnız raw): `curl -s "https://gist.githubusercontent.com/mfeyavuz-byte/96ad8dc821abd7e50c12ececfba5f8f9/raw/panel.json?t=$(date +%s)"` → `ts` taze mi, `health` (run/idx/fast/cmd), `market.ver.sha` = son commit mi, `push` (cihaz sayısı + son gönderim).

## 2. Geçmiş hatalardan kontrol listesi
- **Stop yanlış tarafta** (MOM varyantı): AL için stop < fiyat < hedef. `holdStop`, `badStop` korumaları addOpt/addTrade'de durmalı.
- **`.catch` promise olmayan değerde** (earnWeek): getter async olmalı.
- **Anahtar çakışması** (optBook ↔ optKarne): yeni st alanı eklerken `grep -n "st\.<ad>"` ile çakışma ara. Gölge (shadow) kayıtlar gerçek sayıya girmez.
- **TDZ / gölgeleme** sitede: yerel `p1` globali gölgeledi → yeni yerel adları benzersiz seç.
- **Günde bir kapılı adıma yeni hesap eklemek** (`st.tbDay`): o gün kapı geçildiyse yeni alan ertesi güne kalır → bağımsız hesabı kendi günlük bayrağıyla (`st.vkRegD`) yaz.
- **Türkçe metinde `\b`** (route.mjs): JS `\b` ü/ş/ç/ğ/ı/ö'yü harf saymaz → "bugün" `\bbug\b`'a uyar · `(?![a-zçğıöşü])` kullan.
- **GitHub cron'a güvenme**: hist.yml zamanlı hiç çalışmadı → günlük işin yedeği `checksetups.mjs` STALE + yedek cron + tarihi `histDue` (çalışma günü değil, kapsadığı seans).
- **Ortak alanı ezme**: `t.ret2` tradebook'un ölçülen çıkışı; gölgeler `ret3` (kademeli) / `ret4` (ATR iz). Yeni alan adı açmadan önce `grep -n "\.ret2"`.
- **Karne etiketi kaynağı**: opsiyon karnesine giden her yol (`oi`, hacim, ani hareket) `zs` etiketi taşımalı; yoksa kural yalnız bir kaynaktan ölçülür.
- **Yöntem eksik uygulama**: IBD dağıtım günü %5 yükselişle silinir — kural eklerken asıl tanımın tüm şartları.
- **Yahoo vadeli (GC=F, SI=F) `range=1d` gün içi BOŞ döner** → 5d çek + `lastSession` (≥ 45 dk boşluk = seans arası, 5 dk adıma oturt).
- **`analyze` canlıda MOM_CUTS ile hisse seçimi uygular** (stop/hedef 2.5/5 ATR'ye döner) → endeks/metal için `setMomCuts(null)` + geri yükle; yoksa canlı ↔ geriye dönük seviyeler ayrışır.
- **Logo "yüklendi" ≠ görünür**: FMP'nin bazı logoları şeffaf zeminde BEYAZ → `lgOk` piksel denetimi + `.lgw.dk` koyu zemin.
- **Yahoo `range=max` aralığı küçültür**: `1wk` + `max` aylık döner → uzun geçmişte açık aralık ver (`15y`); yeni veri çekişinde nokta aralığını doğrula.
- **Açılış çizimi sessiz düştü** (bant boş): ilk `render(c)` betikte AŞAĞIDA tanımlı `const` (NYSE_OFF/usState) kullandı → `catch {}` yuttu, veri aynı diye yeniden çizilmedi. Açılış/`load()` satırları betiğin EN SONUNDA kalır.
- **Yeniden başlatmada boş site / çift mesaj**: `seedMarket`, `seedFeed`, `last_q`; runner bitmeden son mesajlar hemen yayınlanır.
- **Satır ortası `//` yorumu** arkasındaki kodu yutar (BIST'te SAT uyarısı her 15 dk geldi) → yorum satır sonunda ya da ayrı satırda. `tools/check.mjs` tarar.
- **Site dakikalık yeniden çizim** açık durumu siler: veri değişmediyse (`last.ts === p.ts`) çizme; kullanıcının o an kullandığı içerik (ör. 🔔 bildirim kodu `PUSH_OUT`) globalde tutulup yeniden çizimde geri basılır.
- **Web push**: aes128gcm + VAPID testleri; yük ≤ 3000 bayt; 404/410 aboneliği temizler; anahtar değişince site eski aboneliği yeniler; son gönderim sonucu (`last`, hata nedeniyle) panelde `push` ve `/durum`'da. Bildirime dokununca: sw `eagle-us-open/open.json` kalıcı istek bırakır, site açılınca/öne gelince `openPending()` okur; `activate` bu önbelleği silmez.
- **Sürüm**: her site değişikliğinde `SITE_V` ve sw `eagle-us-panel-vN` ve `panel/version.json` birlikte artar (telefon kapat-aç ile kendini günceller) (check.mjs + test zorunlu kılar).
- **Grafik adresi**: `histOf`/`intraOf` önce `hrefReady()` bekler (yoksa 1G/uzun grafik boş kalır).
- **Paper**: üç model (Hisse AL, Model 10, opsiyon) aynı Alpaca hesabında → her alımda nakit sınırı (marjin yok).
- **Terminal verisi** (`bot/terminal.mjs`): ixq (fast ~2 dk), home/x10/emtia (run), fund.json (günde bir). Emtia yalnız bilgi.
- **Günlük grafik eski kaldı** (2026-12-06): geçmiş (h_XX) haftalık yazılıyordu, son günler scan.json'dan; hisse tarama dosyası inmeden açılınca grafik 30 Kasım'da bitti + seansta dünün noktası canlı fiyatla eziliyordu → `histOf` taramayı bekler (`scanFetch`), `liveDay` bugünü ekler, hist.yml her iş günü.
- **Tekrar eden görünüm**: aynı veriyi iki yerde gösterme (Piyasa'da iki sektör tablosu vardı) — yeni bölümden önce `grep -n "<h2>"` ile benzerini ara, birleştir.
- **Yayın şifresi** (2026-12-06): gist'e giden veri `publishPanel` (sealFiles) dışında yazılmaz; yeni yayın dosyası kişisel/fikir içeriyorsa `SEAL.FILES`'a ekle; site okurken `openData`. Bot↔site biçimi test/seal.test.mjs korur. Kilitliyken site API yedeğine düşmez.
- **Kurallar dosyaları**: `AGENTS.md` (her yapay zekâ), `PROJECT.md` (harita + günlük) — her özellikte günlüğe satır ekle.
- **Yarış**: run → idx15 → cmd sıralı, fast.mjs arka planda; paylaşım RUNNER_TEMP `eagle_*.json` ile. Yeni runner'da dosya yokken okuyan taraf sessiz geçmeli. Gist'e yazan süreç başkasının alanını ezmemeli; durum dizileri `slice(-N)` ile kırpılır (gist sınırı).
- **Zaman**: NY saat dilimi, tatil/erken kapanış, hafta sonu (kapalı yol), 23/5 gece seansı (opsiyon yalnız 09:30–16:00 ET).
- **Opsiyon**: vade/strike geçerli, likidite, IV rank/IV-HV uyarısı, piyango filtresi, gerçek zincir fiyatı.
- **Hızlı tarama**: önbellekli günlük mum + bugünün mumu (`mergeBars`) çift gün üretmez; motor değişince önbellekli ve önbelleksiz çıktı aynı olmalı.
- **Toplu regex düzenleme** (2026-12-06): metin için yazılan regex değişken adını da yer (` TR` → `const TR =` silindi) → yalnız metin/şablon parçasında değiştir, sonra `node tools/check.mjs`.
- **Site akışı** (2026-12-06): panel akışı yalnız 36 saat tutuyordu → haftalık mesajlar (orta vade, değer, içeriden) düşüp Sinyaller boş kaldı; tür başına son mesaj 8 gün tutulur. Sinyal listesi eski mesaja değil canlı taramaya (SCAN.sig) bağlı.
- **Yeni ticker** (2026-12-06): kod sahibi değişebilir (GOLD artık Gold.com, Barrick = B) → emtia listesine eklerken fund.json adını kontrol et; çalışırken 60 g korelasyon (ρ < 0.3) düşürür.
- **Günlük tek okuma** (2026-12-06): "günde bir yükle" bayrağı (st.xD = today) dosya YOKKEN de konursa haftalık sonuç ertesi güne kadar görünmez → bayrağı yalnız başarılı okumada koy, yoksa saatlik yeniden dene.
- **Paylaşılan hesap nakdi** (2026-12-06): aynı Alpaca hesabında birden çok model → yalnız `cash` yetmez (bekleyen emir düşmez) → her alım `freeCash()` (paper.mjs) üzerinden; yeni alıcı eklersen de.
- **Sessiz araştırma işi** (2026-12-07): araştırma betiği veri yokken / yazamayınca exit 0 → iş yeşil, sonuç canlıya hiç ulaşmaz (vkbf 12-06'dan beri) → gist'e yazan her betik veri yok / yazılamadı durumunda `process.exit(1)`; canlı tarafı yükleme durumunu yayınlasın (vk.bfSt), cd 'bekleniyor'u sorun say.
- **Söz ≠ kod** (2026-12-07): defterde "kural bir kez sorulur" yazıp kodda kendiliğinden canlıya alma → her karar satırı için kodda karşılığını test et (gateLive testi).
- **Ölçülemeyen = geçti** (2026-12-07): kapıda `null` (plasebo/3 dönem hesaplanamadı) başarı sayılıyordu → kanıt metriği yoksa sonuç "kanıt yetersiz", geçiş YOK (gateOk testi).
- **Testte seçim** (2026-12-07): eşik/alt grup/varyant son test setinde seçilirse test bağımsız değildir → eğitim → doğrulama (seçim) → son test (yalnız rapor); deneme sayısı (`trials`) yazılır.
- **Düz karıştırma + kümelenme** (2026-12-07): aynı güne düşen / örtüşen ufuklu kayıtlarda etiket düz karıştırılırsa şans aralığı dar çıkar → `circOf` ile dairesel (tarih bloğu) plasebo. Sentetik testte tam periyodik etiket (i % 2) dairesel plaseboyu yanıltır → düzensiz desen kullan.
- **Ortak hesapta satış** (2026-12-07): `DELETE /positions` diğer modelin lotunu da kapatır, sonra onun satışı açığa satış olur → satış yalnız `safeSell` (kendi adedi ∧ serbest adet).
- **Başarısızlıkta gün işareti** (2026-12-07): yükleme başarısızken `xD = today` yazılırsa yeniden deneme o gün hiç çalışmaz (vkbf 12-06'dan beri yüklenmedi) → işaret yalnız başarıda; deneme koşulu 'yüklü değil VEYA yeni gün' (`vkBfDue`). Durum kaydı da aynı kapının ARKASINA konmaz.
- **Günlük kapıya yeni alan** (2026-12-08, 3 kez): `st.xD !== today` kapılı hesaba yeni alan eklenince koşula `|| !st.x?.yeni` eklenmezse push günü alan boş yayınlanır → diff'te kapılı bloğa giren her yeni alan için koşulu kontrol et.
- **Açık emir ≠ braket bacağı** (2026-12-07): Alpaca 'held' stop bacağını `status=open` listesinde vermez → braket uyumu ana alımın bacaklarından (`status=all&nested=true`, `bracketLegs`).
- **Eski biçim sonuç dosyası** (2026-12-07): kapı/şema değişince eski araştırma dosyası (vkbf v1: pl/t3 yok) yüklenir ama hiçbir kural değerlendirilemez → şema değişikliğinde çıktı `v` artar, `checksetups` `v <` yeni ise STALE ile yeniden koşturur, canlı yükleyici eski biçimde saatte bir yeniler (`vkBfDue`).
- **Model fiyatı karar verdi** (2026-12-07): opsiyon karnesi `rret ?? ret` ile gerçek fiyat yoksa Black-Scholes'a (sabit IV, günlük mumun tepesinde hedef) düşüyordu → karne +2.27× ↔ paper 19 işlemde 1 isabet. Üstelik 'gerçek' değer çıkıştan 1–5 gün SONRAKİ zincirden yazılıyordu. Kural: karar/kapı/Kelly/lig yalnız `rret`; gerçek = optwatch anlık kapanış · vadede kesin içsel değer · vade öncesi süre çıkışında aynı günün işareti (`realExit`); model yalnız `est` bilgi satırı.

- **Testler ortak geçici dosya paylaştı** (2026-12-20, #100): paralel test süreçleri `eagle_ghcount.json`'u birbirinin altından sildi → rastgele kırmızı → scan.yml test adımında zincir ~6,7 saat durdu. Testler yalnız `npm test` ile koşar (`--import test/ayri-temp.mjs` süreç başına klasör).
- **Kanıtsız "yapıldı"** (2026-12-08, Codex + kullanıcı): "≤1 saat", "prim +%1" gibi doğrulanmamış iddia → kullanıcı yanıldı. Kural: sayı/davranış iddiası yalnız test ya da canlı çıktıyla; iş durumu yalnız `node tools/istek.mjs rapor` ile ("kodda var, canlıda doğrulanmadı" ≠ "yapıldı").
- **Uç değer testi** (2026-12-08): limitOf testi yalnız $1+ primle yazıldı, $0.20'de +%25 kaçtı → sınır/tavan içeren her fonksiyonda uç değer döngüsü (en küçük, adım sınırı, en büyük) yaz.
- **Çoklu deneme** (2026-12-08): yeni canlı kural ailesi eklerken `bhSet` (gate.mjs) şart; tek tek %95 plasebo yetmez.

- 2026-12-10 CI testi yerelde geçip canlıda düştü, zincir durdu: testin okuduğu `requests/duyuru.json` yayinla.sh `git add` listesinde yoktu → commit'e girmedi. Kural: test/kodun okuduğu her dosya commit'te olmalı; yayinla "commit dışında kalan" uyarısı verirse push etme.

- 2026-12-10 Tavuk-yumurta bayrağı: "devam et" koşulu (`st.ihPart`) yalnız adımın KENDİSİ çalışınca konuyordu → eski durumda hiç çalışmadı (saatlik 794 hissede takıldı). Yeni bayrak koşulunda `undefined` = çalıştır (`!== false`). Seans dışı adımlar canlı teşhisi (`market.extDiag`) yayınlar; günlük okunamıyorsa kök neden tahmin edilmez.

- 2026-12-11 Zaman aşımı yalnız başlığa kadar: `clearTimeout` fetch dönünce çağrılıyordu, `r.json()` gövdesi süresiz bekleyebiliyordu (yerelde Yahoo yavaşlayınca tur dakikalarca asıldı) → zaman aşımı `finally` ile gövde okunduktan sonra temizlenir.

- 2026-12-11 Yarım sayfa = tamam: `intradayBars` sonraki sayfa alınamayınca yarım sonucu sessizce döndürdü, hourly grubu "tamam" saydı → alfabetik sondaki semboller (SPY, TSLA, TSM, XOM…) hiç gelmedi. Kural: çok sayfalı çekişte yarım yanıt işaretlenir (`_part`), verisi gelmeyen "denendi" sayılmaz; sayfa sorgusu sayfalar boyunca aynı kalır (bitiş zamanı bir kez). Ayrıca güncelleme başlangıcını tek sembole (SPY) bağlama: o sembol yoksa her tur tam geçmiş çekilip sayfa sınırında kesilir.

- 2026-12-10 Ücretsiz IEX ≠ piyasa: IEX işlemlerin ~%2–3'ü → açılışta küçük hisselerin "canlı" fiyatı dünden kalır (medyan yaş > 30 dk uyarısı). Tarama için eski IEX fiyatı 15 dk gecikmeli SIP ile tamamlanır (`liveQuotes(…, { fill: true })`); hızlı döngü (30 sn) yalnız IEX.

- 2026-12-10 Bozuk kotasyon = sahte delta: açılış öncesi derin ITM kotasyonundan çözülen IV/delta (QQQ 647.92 iken 455C ~$268 → delta ~0.6) sabah "korku CALL"ına girdi. Kaynakta (`saneChain`, options/chain.mjs): prim iç değerin altında ya da IV ATM medyanının 2.5×/0.4× dışında → delta boş, likit değil; tüm delta seçicileri korunur.

- 2026-12-10 Kart fiyatı ≠ liste: kart başlığı grafiğin SON NOKTASI; 1H/1A saatlik veri (SIP, 15 dk gecikmeli, 30 dk'da bir) ve 1G (10 dk) canlı fiyatın gerisinde → "karta girince fiyat değişiyor". Kural: gecikmeli grafik verisinin sonuna canlı fiyat eklenir (`liveTail` · `livePx`: bant → tarama · seans dışı ext). Yeni grafik kaynağı eklerken başlık fiyatını listeyle karşılaştır.

- 2026-12-11 Kaynak "200 + hata sayfası": openinsider aralıklı "Unable to select tables" döner (HTTP 200) → ayrıştırıcı 0 satır, gün işareti önceden konduğu için o gün tekrar yok, site boş liste. Kural: dış kaynakta 0 satır = başarısız say; işaret/yazım yalnız veri gelince, saatte bir yeniden dene.

- 2026-12-11 Günlük kapıda `!("x" in obj)` yetmez: alan `null` olarak yazılmışsa hesap ertesi güne kalır (paper.rec.fill) → `obj.x == null`.

- 2026-12-11 Yedek kaynak "yeterli" kararı ham satır sayısıyla verildi: IEX 08:00 öncesi 2973 eski (dünkü) fiyat döndürdü → SIP denenmedi, tazelik süzgeci sonrası 0 → açılış öncesi dosyası 40 dk bayat. Kural: yedeği SÜZGEÇTEN SONRAKİ kullanılabilir sayıyla kabul et.

- 2026-12-11 Tüm gist yazmaları 403 (15:33Z'den itibaren panel + durum + 1G donuk, sağlık 30+ dk eski): yazma kodu yalnız durum kodunu basıyordu → neden (yetki ↔ birincil/ikincil sınır) görülemedi, 403 alan süreçler 30 sn'de bir denemeye devam etti. Kural: her GitHub yazımı `ghFail` (bot/ghlimit.mjs: mesaj + kalan + bekleme kaydı, sınırsa ortak geri çekilme) · yeni yazma kaynağı eklerken (tick, ie, in) saatlik yazma bütçesini hesapla (ikincil sınır ~500/saat, okumalar dahil birincil 5000/saat).

- 2026-12-11 '⚠️ BOT 46 DK ÇALIŞMADI' yanlış alarmı: boşluk ölçümü yalnız gist'teki st.lastRunTs'e bakıyordu → GitHub yazamayınca (403) bot çalışırken 'durdu' dendi. Kural: sağlık/boşluk kararı tek kaynağa dayanmaz; yazma hatası ↔ süreç durması ayrılır (chainAlive: Actions geçmişi).

- 2026-12-11 Opsiyon ölçümünde 21 canlı fikrin hepsi 'dolmadı': `it.tstop` DAKİKA (capStop) iken zaman damgası sanıldı → çıkış < giriş, Alpaca 400. Kural: alan birimini (dk/ms/sn) kaynağında doğrula; ölçümde 0 sonuç = hata say, 'dolmadı' deme.

- 2026-12-11 aniopt uzun ölçüm 30 sn'de çöktü (add is not defined): python ile satır sonuna `// yorum` eklenirken satırın devamı (`, rnd = …, add = …`) yoruma girdi; check.mjs `, ad = ` kalıbını görmüyordu → kalıp genişletildi (yalnız kodlu satırlarda). Kural: otomatik düzenlemede yorumu ayrı satıra yaz; araştırma betiğini push öncesi kuru (sahte anahtar) çalıştır.

- **Var olan dosyanın üstüne yazma** (2026-12-12): yeni modül `bot/macro.mjs` adıyla yazıldı, aynı adlı ESKİ dosya (veri günleri: run/fast/idx15 kullanıyor) silindi → `git checkout` + yeni ad `rejim2.mjs`. Yeni dosya yazmadan önce `ls`/`git ls-files` ile var mı bak.
- **Canlı ↔ araştırma argüman farkı** (2026-12-12): canlı `vkBarTags(..., vix=null)` çağrılıyordu → korku etiketleri araştırmada ölçülüp canlıda HİÇ çıkmadı. Ortak fonksiyonun canlı çağrısını araştırma çağrısıyla argüman argüman karşılaştır (test/lookahead.test.mjs).
- **Betikle düzenlemede dosya kesildi** (2026-12-12): python `open(p,'w').write(open(p).read())` → önce 'w' açılıp dosya sıfırlandı. Okuma ve yazmayı ayrı satırda yap; sonra `node --check`.

- 2026-12-12 Haber ölçümü 450 başlıkta kaldı: tek istekte çok sembol + sayfa tavanı + 429'da null → döngü sessizce kırıldı. Kural: sayfalı veri çekişinde geri çekilip yeniden dene + parça (sembol×yıl) + çekilen adedi yazdır; sınırsız yeniden deneme yok (art arda 3 hatada kapanır).
- 2026-12-12 Canlıya geçen seçici çağrı sayısını katladı (EV: fikir başına 9 zincir) → yeni çok-adaylı seçicide aynı veriyi kısa süreli belleğe al.

- 2026-12-12 Devre kesici gölgesi +%114 milyar bastı: binlerce örtüşen işlem her biri hesabın %10'u sayılıp bileşiklendi (gizli 30×+ kaldıraç). Kural: portföy simülasyonunda ağırlık = min(boyut, 1/eşzamanlı açık işlem); çıktıda toplam değil yıllık bileşik; testte "300 eşzamanlı işlem" sınır vakası.

- 2026-12-13 Ölü kod taraması yanlış pozitif: `(?<![\w$.])ad` kalıbı `...ad()` yayma çağrısını saymadı → kullanılan 4 dışa aktarım "ölü" göründü (3ü silinip geri alındı, staleLines "bağlı değil" sanıldı). Kural: silmeden/rapordan önce her adayı `grep -rn "\bad\b"` ile elle doğrula; geriye bakışta `.` yalnız `obj.ad` için hariç tutulur, `...` değil.

## 3. Rapor (Türkçe, kısa)
1. Ne koşuldu + sayılar ("check 145 madde, 189 test, duman 11/11, 4 kuru çalıştırma temiz").
2. Bulunan hatalar: neden + düzeltme + nasıl doğrulandı (dosya:satır).
3. Doğrulanamayanlar açıkça (ör. "telefonda gerçek bildirimle denenmedi").
4. Commit kimliği + kullanıcının yapacağı tek adım (Push origin / Telegram'da bir komut).
