# PROJECT.md — EAGLE EYE: US IQ (kısa harita + geliştirme günlüğü)

Kurallar: `AGENTS.md`. Kontrol: `node tools/check.mjs && npm test && node tools/smoke.mjs`. Canlı durum: `node tools/live.mjs`.

## Mimari
- **Döngü** (`.github/workflows/scan.yml`, zincir): `bot/run.mjs` 10 dk (tarama, komutlar, mesajlar) → `bot/idx15.mjs` 15 dk (SPY/QQQ plan) → `bot/cmd.mjs` ~20 sn (Telegram komutları); arka planda `bot/fast.mjs` 30 sn (ani hareket, kurulumlar, panel yayını, endeks kartları). Paylaşım: RUNNER_TEMP `eagle_*.json`. Push → döngü 2 dk içinde yeni kodla yeniden başlar.
- **Durum**: özel gist (st.*). **Yayın** (açık gist 96ad8dc…): `panel.json` (feed, market, health, push, tape) · `scan.json` (3000 hisse) · `histref.json` · `fund.json` (temel veri, günlük). Grafik gist 1840a84…: `h_XX.json` (geçmiş), `ii_XX.json` (gün içi 5 dk).
- **Site** `panel/index.html` (tek dosya PWA) + `panel/sw.js` + `panel/version.json`. Sekmeler: ANA SAYFA (Ana · Tara · Sinyaller) · OPSİYON · PORTFÖY (Model 10 · Trade · Paper · 10X) · PİYASA (Genel · Temalar · Hareketliler · Emtia · Takvim · Mesajlar) · BACKTEST. Tarayıcıda geniş ekranda menü solda, ana ekran uygulamasında altta.
- **Araştırma** (ölç-sonra-aç): `research/*.mjs` + `*-research.yml` + `bot/checksetups.mjs` STALE bayrakları.

## Veri kaynakları
Alpaca (IEX canlı fiyat, SIP günlük mum, paper hesap) · Yahoo (zincir, endeks/emtia, temel veri, yedek mum) · Nasdaq (bilanço tarihi) · Alpaca/Benzinga haber.

## Geliştirme günlüğü (son → ilk)
- **2026-12-11** — chainAlive/chainCovered (Actions geçmişi) · yanlış '46 dk çalışmadı' alarmı
- **2026-12-11** — pazar fhCluster/fhInsiders · scan.yml FINNHUB_KEY · bot/almap.mjs edgeMap/distAlt → research/vkbf.mjs (yalnız rapor)
- **2026-12-11** — bot/gapsh.mjs · run.mjs günlük adım · market.gapSh · cd satırı
- **2026-12-11** — tgLeft + FAST.TG_DAY · sonrası site + telefon bildirimi
- **2026-12-11** — ghCount/ghUsage/ghSoft · net.mjs sayar · health.gh + live.mjs · %80'de tick seyrelir
- **2026-12-11** — bot/ghlimit.mjs · panel/tick/1G/saatlik sınırda bekler · state hep dener · yanıt mesajı + kalan istek kayda
- **2026-12-11** — intraday vr/volSlots/nightAdd/encodeNight · intra5 gece adımı (overnight, in_XX) · site inOf/ngSer, day1 gece, drawChart .vb · v86
- **2026-12-11** — optwatch emMove/emRecord/emSettle/emStats · portfolio günlük kapı + emBook · site emTxt + takvim imOf · v85
- **2026-12-11** — site extMovers/extPaint · ext evrenine tema ETF'leri · morning favLine (yalnız ⭐) · v84
- **2026-12-11** — extpx st.extFb + diag.fb · live.mjs Teşhis satırı
- **2026-12-11** — research/pmbreak.mjs · kırılım −0.01R ↔ −0.05R p 0.045 fark < plasebo · boşluk dolumu +%0.60 p 0.0025 ama 3 dönemden biri ✗ · dS −0.12R
- **2026-12-11** — tick.ext (IEX taze, 08–09:30/16–17) · intra5 ie_XX (SIP+IEX 5 dk öncesi/sonrası) · site day1 bugünün öncesi + resmi kapanış referansı · research/warmup.mjs (kenar yok, canlı değil) · ani hareket mesajında açılış öncesi aralık + pmh/pml · v83
- **2026-12-11** — extStep yedek kaynak süzgeç sonrası taze sayıyla kabul (08:00 öncesi IEX = dünkü fiyat)
- **2026-12-11** — tick.json yok/bayat → 2 dk geri çekilme (v82)
- **2026-12-11** — bot/fast.mjs tickStep (tick 30 sn, px 60 sn, tek PATCH) · panel 3 dk · site tick 15 sn, px yalnız pxTs değişince, panel yalnız tick.pts değişince · liste fiyatı + değişim, bant, açık kart · v81
- **2026-12-11** — bot/intra5.mjs (scan.yml döngüsü, 5 dk) + run.mjs ortak damga eagle_intra.json · site ii önbelleği 2 dk · açık hisse kartı + endeks grafiği dakikada bir, veri değiştiyse (ölçüm/gezinme bozulmaz) · v80
- **2026-12-11** — optRec.fill null kaldıysa ertesi gün beklenmez
- **2026-12-11** — cd teşhis satırı · haftalık push teslim özeti · paper kapanmış emirler sayfalı (dolum kaydı) · research/burstfade.mjs (kenar yok) · kısa vade gölgesi (yalnız ölçüm) · içeriden 3 deneme · 1G seans dışı gölge + anlık/gece fiyatı (v79)
- **2026-12-11** — openinsider aralıklı hata sayfası (HTTP 200, 0 satır) → gün işareti yalnız veri gelince, saatte bir yeniden; boş yanıt listeyi ezmez; site güncel toplu alımların tamamı; istek aracı panel üst düzeyini de okur
- **2026-12-10** — Kart başlığı grafiğin son noktasıydı; 1H/1A saatlik (15 dk gecikmeli) ve 1G (10 dk) veri canlı fiyatın gerisindeydi → grafiğin sonuna canlı fiyat (bant → tarama · seans dışı ext) eklenir
- **2026-12-10** — Açılış öncesi bozuk fiyattan çözülen IV/delta derin ITM kontratı 0.6 deltalı gösteriyordu → zincirde saneChain (iç değer altı / IV ATM medyanının 2.5×–0.4× dışı → delta yok, likit değil) + sabah seçicide ±%15 strike bandı
- **2026-12-10** — Açılışta IEX'te işlem görmeyen hisselerin son fiyatı dünden kalıyordu (medyan > 30 dk) → taramada IEX 15 dk'dan eskiyse delayed_sip son işlemi (daha yeniyse) kullanılır; uyarı metni eski hisse sayısını söyler; market.veri teşhis
- **2026-12-10** — ihDiag
- **2026-12-10** — Kapsam, sürüm, reddedilen ve verisi gelmeyen semboller canlı okunur
- **2026-12-10** — Ham mum sayısı + ilk mum saati logda
- **2026-12-10** — Bir geçersiz sembol tüm Alpaca isteğini düşürünce aynı gruptaki SPY/TSLA vb. de gelmiyordu → grup başarısızsa semboller tek tek; reddedilenler logda
- **2026-12-10** — Sonraki sayfa alınamayınca yarım yanıt sessizce tamam sayılıyordu → _part işareti, verisi gelmeyen yeniden denenir; SIP bitişi sayfalar boyunca sabit; Alpaca getJSON zaman aşımı gövde okunana kadar
- **2026-12-10** — iex seans dışını yalnız 08:00–09:30 / 16:00–17:00 veriyordu → saatlik mumlar SIP'ten (15 dk gecikmeli, ücretsiz); günlük güncelleme başlangıcı SPY yerine en son veriden (SPY yoktu → her tur 34 gün çekiliyor, sayfa sınırında kesiliyordu); geçiş sürüm 3
- **2026-12-10** — clearTimeout fetch dönünce çağrılıyordu, yanıt gövdesi süresiz bekleyebiliyordu (tur dakikalarca asılabilir) → finally ile temizlenir
- **2026-12-10** — Saatlik grafik açılış öncesi + kapanış sonrası saatleri de içerir (gün başına 16 nokta); mevcut 22 seans arka planda yeniden çekilir, öncesi/sonrasında da 30 dk'da bir güncellenir; başarısız parça artık 'denendi' sayılmaz; gist yazımı iki parçada
- **2026-12-10** — fieldOk market. önekini tolere eder; #33 canlı alanı ext
- **2026-12-10** — ihPart tavuk-yumurta (hiç tamamlanmıyordu) düzeltildi; seans dışı fiyat Yahoo yetmezse öncesi/sonrasında da Alpaca'ya düşer, her tur market.extDiag yayınlar; grafik ölçümünde cetvel ve mum sayısı kalktı
- **2026-12-10** — Sitede bant + hisse kartı seans dışında son fiyat ve son kapanışa göre % (Yahoo; gece Alpaca overnight yedeği); bot yalnız ⭐ + açık pozisyon ≥ %5 hareketinde Telegram'a bir kez
- **2026-12-10** — İlk tam çekimde Alpaca hız sınırıyla hisselerin çoğu eksik kalmıştı; artık geçmişi olanlar yalnız yeni günü, eksikler turda 500 hisse tam ay çekilir (yeniden deneme + bekleme), tamamlanana kadar seans dışında da sürer
- **2026-12-10** — requests/ yayına eklendi (test okuyordu, CI eski dosyayla düştü, zincir durdu); seans bandında 'yalnız hisse · opsiyon kapalı' kalktı
- **2026-12-10** — Hisse kartı 1H/1A son 22 seansın seans saatlik kapanışlarıyla (ih_XX.json, 30 dk'da bir); endeks/metal 1A da saatlik; 3A+ günlük
- **2026-12-10** — Telegram'a yalnız çıkış/stop, ani hareket, sabah özeti, onaylar; gerisi yalnız app (/ayarlar tgsade ile eski düzen). Tüm grafiklerde fare 2 tık / telefonda 2 parmak ile % ölçüm
- **2026-12-10** — Bot her bildirimi kimlikle kaydeder (14 gün, durumda saklanır, panelde push.log); telefondaki uygulama aldıklarını kaydeder ve Telefon bildirimleri kartında ulaşan/gönderilen, çıkış, gecikme, kaçanları gösterir — Telegram'ı bırakma kararı için
- **2026-12-10** — Tema satırına dokun → ETF'nin en büyük 10 varlığı (ağırlık + günlük değişim) → hisse kartı; ETF adı ve hareketliler satırı karta gider; emtia yön değişimi app bildirimi
- **2026-12-10** — Hacimli ilk 100, 2015→: CALL dipten (canlı kural) + PUT zirveden, rastgele güne karşı plasebo + 3 dönem, yıl yıl, opsiyon model tahmini; 10 seçenek (RSI2, derinlik, VIX, SPY 200G, momentum, stop 3/4 ATR, çıkış 5G/3 gün) ≤2022 seçim + BH, 2023+ son test; canlı kural değişmez
- **2026-12-08** — Son 8 haftada sonuçlanan Hisse AL SPY gerisindeyse zayıf etiketi (ileriye bakmasız); tarih bloğu plasebosu + 3 dönem + son test; uygulansaydı satırı; yalnız ölçüm; VKBF v9
- **2026-12-08** — Ay başına sonuç + aynı sürede SPY; SPY 200G üstü/altı ve dağıtım temkini haftalık tarih bloğu plasebosuyla; SPY'a göre fazla getiri; yalnız ölçüm; VKBF v8
- **2026-12-08** — Canlıda plasebo koşmadı (son aylar sık fikir → blok koşulu); sınama hafta bazında eşli blok bootstrap (35 gün) + 3 dönem, son test ≥ 20 hafta; VKBF v7
- **2026-12-08** — Bileşen ağırlıkları eğitim döneminde, sınama yalnız son testte (≥150 gün, plasebo + 3 dönem), eski güven ≥70 ile kıyas; Telegram karnesi + site ikizi; canlı skor değişmez (onay)
- **2026-12-08** — Tutmak anlamlı iyiyken +%50/+%100 mesajı satış tavsiyesi vermez (ℹ + rakam, kendi pozisyonlarda da); kâr atfında kapatılmış opsiyon kaynakları ayrı, bütçe önerisi yalnız açık kaynaklar; site ikizi testle aynı
- **2026-12-08** — Güven skoru 10 bileşen + kalibrasyon notu; opsiyon kaynak kapısı (p+BH) ve kâr al↔tut eşli bootstrap; paper kâr atfı + model eğrisi; site gün içi kurulum kartı; haftalık istek karnesi; ani hareket 30 sonuç sorusu + /ani kapat|ac (gölge ölçüm); live.mjs --istek; insider doğrulandı
- **2026-12-08** — Eşlenik denetimi: site bhK = gate.bhKeys (test), ortak metinler testte, son test vetosu v3 listede de, sıfır toplam p ✓, live.mjs dağıtım metni
- **2026-12-08** — Codex denetimi: limitOf tavan %3 + 422 kaba adım + dolum izleme · gate p + Benjamini-Hochberg (vk/zs/emtia) · son test vetosu (setupTeOk/modelTeOk, setups v4) · kararlılık etiketi · opsiyon testi sınır satırı · istek defteri (tools/istek.mjs, bot/istek.mjs, yayinla ISTEK zorunlu, /durum + site uyum puanı, hook'lar)
- **2026-12-08** — Karne 9 sonuç %11 isabet −0,89R (dayanak fiyatı); mesaj + bildirim + ölçüm sürer
- **2026-12-08** — Gün içi/straddle sanal emri kapalı (kanıt yok), limit giriş, ↕ ters yön, ✓✗✓ dönem, saatlik grafik geçmişi, açılış öncesi ℹ, kaynak eğrisi, emtia gate v2, dağıtım temkin düzeltmesi
- **2026-12-08** — Telegram /kural: iki ölçümde tutarsız kural ⏸ ile gösterilir (site zaten gösteriyordu). İstek defteri / açık konular güncellendi (vkbf canlıda, gösterge farkı çözüldü).
- **2026-12-08** — `PAPER_SRC` (optpaper): paper emri yalnız kanıtlı kaynakta (karne); gün içi/straddle kapalı · `limitOf` limit giriş · gate `d` (dönem) → `perTxt`, `vkRev` (↕) · `pmKarne` açılış öncesi ℹ · optRecon `by.*.cum` · scan.yml saatlik hist kontrolü · emtia gate + v2 (`STALE:emtia`) · dağıtım "temkin" yalnız kural canlıysa · VKBF_V 4 · live.mjs `--bekle/--alan`
- **2026-12-08** — Geriye dönük sonuç art arda iki koşuda aynı yönde değilse vk kuralı canlıya girmez / onay sorusu gelmez (⏸, Telegram /egitim + site). Onay silinmez; tutarlı olunca kendiliğinden geri gelir. gapdown (v2 +%2.77 ↔ v3 −%1.92) bir sonraki koşuya kadar bekler.
- **2026-12-08** — İki ölçüm tutarlılığı (`vkStable`/`bfDir`/`bfKey`, `st.vkBfPrev`): geriye dönük kanıtı koşudan koşuya yön değiştiren vk kuralı canlıya girmez / sorulmaz (⏸ vk.wait); onay silinmez. Kök: gapdown v2 +%2.77 ↔ v3 −%1.92 (aynı kod).
- **2026-12-07** — Paper opsiyon turları kaynağa ayrılır: opsiyon karnesi · gün içi (ani hareket / kurulum) · diğer (straddle / eski) — isabet, ort, K/Z. 19 turun 15'i karne dışıydı; kayıp kaynağı görünür.
- **2026-12-07** — ruleBack: onaydan sonra canlıda son 20 etiketli ters dönerse kural düşer + Telegram. pairBoot: gölge çıkışlarda hafta bloğu eşli bootstrap (anlamlı / şans payında). rr3 + verim etiketleri yalnız ölçüm (vkbf v3 yeniden koşar). tools/indcheck.mjs: 9 hisse TradingView ile birebir.
- **2026-12-07** — BIST'ten: `ruleBack`/`fmtRuleBack` (kural.mjs, `st.ruleOnAt`) canlı kural geri alma · `pairBoot`/`pbTxt` (gate.mjs) gölge çıkış anlamlılığı · VK `rr3` + `verim` etiketleri (`rrOf`, `effRatio`, bir kezlik `vkMig` 3) · `VKBF_V` = 3 (checksetups + vkBfDue) · `tools/indcheck.mjs` TradingView gösterge denetimi.
- **2026-12-07** — Aynı fikrin paper turu (gerçek dolum) ile karne sonucu yan yana: giriş kayması, çıkış farkı, geç kapanış. /portfoy, site paper kartı, tools/karne. İlk turda hesaplanır (günlük kapıya takılmaz).
- **2026-12-07** — Karne ↔ paper uzlaştırma (`optRecon`/`fmtRecon`, optpaper.mjs): aynı fikrin paper turu ile karne sonucu kontrat bazında — giriş kayması, çıkış farkı, geç kapanış → market.paper.rec, /portfoy, site paper kartı, tools/karne.
- **2026-12-07** — Karar, kapı, Kelly ve lig yalnız gerçek opsiyon fiyatıyla (rret). Vadede kesin içsel değer, süre çıkışında aynı günün zincir işareti; ertesi günün zinciri artık gerçek sayılmaz. Model ortalaması yalnız bilgi satırı. Bir kezlik geçmiş düzeltmesi (rretMig).
- **2026-12-07** — Opsiyon karnesi gerçek fiyata bağlandı: `val = rret` (optStats, lig, zs kapısı, Kelly, sönüm, kâr alma ölçümü) · `realExit` (vadede içsel değer kesin, süre çıkışında aynı günün zincir işareti) · ertesi günün zinciri artık yazılmaz (optwatch late yalnız paper kapatır, günde bir) · bir kezlik `rretMig` (geç yazılmış değerler silinir, vadede kapananlar içsel değerle) · model ortalaması `all.est` yalnız bilgi.
- **2026-12-07** — Canlıya yüklenen vkbf dosyası 12-06 eski kodundan (pl/t3 yok) → 6476 örneğe rağmen hiçbir kural kapıda değerlendirilemiyordu. vkbf/ixsig v2; checksetups v < 2 → tutuş testi yeniden; canlı yükleyici eski biçimi saatte bir yeniler.
- **2026-12-07** — Geriye dönük ölçüm canlıya yüklendi (6476 fikir) ama v1 biçiminde (pl/t3 yok → kapı ölçemez): vkbf/ixsig çıktısı v2, checksetups v < 2 → STALE:hold (yeniden koşar), `vkBfDue` eski biçimde saatte bir yeniler.
- **2026-12-07** — Kök: 12-06 eski kodu dosya yokken yüklemeyi denedi, başarısız olsa da günü işaretledi; saatlik yeniden deneme işaretin arkasındaydı → NY günü bitene kadar hiç denenmedi. vkBfDue: yüklü değilse saatte bir, yüklüyse günde bir.
- **2026-12-07** — Kök: geriye dönük eğitim ölçümü 12-06'dan beri canlıya yüklenmedi (eski kod başarısız yüklemede gün işaretini koyuyordu, yeniden deneme işaretin arkasındaydı) → `vkBfDue`. Braket uyumu `bracketLegs` (held stop açık listede yok). Gerçekleşen defter kendi günlük bayrağıyla (`paperRD`).
- **2026-12-07** — Açık emir listesi 'held' stop bacağını getirmiyordu (canlıda stoplu 0/15 · hedefli 15/15). Artık status=all&nested=true ile dolmuş braket alımının canlı bacakları okunuyor (bracketLegs); okunamazsa önceki değer korunur.
- **2026-12-07** — paper.bk 0/15 kökü: açık emir listesi bacakları iç içe döndürüyordu (nested=true + düzleştirme); stoplu/hedefli ayrımı Telegram + sitede. paperR artık paperMD'ye bağlı değil (paperRD).
- **2026-12-07** — Codex denetimi → P0+P1+P2
- **2026-12-07** — Codex denetimi: `gateOk` ölçülemeyen = geçmez, `circOf` tarih bloğu plasebosu (vkSplit/zsSplit), ixAgg plasebo zorunlu · `research/intraday.mjs` üç parça (eğitim/doğrulama/son test yalnız rapor, `trials`, setups v3) · vkbf dağıtım eşiği seçim ↔ son test · paper `safeSell`/`sellQty`/`cancelLegs` (açığa satış yok), `modelLedger` + `fmtLedger` (market.paper.led), `bracketOk` (paper.bk), Sharpe erken etiketi · `trialNote` (/egitim, /sifir, site) · `options/engine.mjs` LONG_ONLY sabit + koşulsuz red (check) · ideabook `dS` giriş farkı · AGENTS.md ortak katman · README yayına dahil.
- **2026-12-07** — Gemini denetimi → dürüst değerlendirme
- **2026-12-07** — Gemini denetimi: kural canlıya geçişi onaylı (`bot/kural.mjs` gateLive/pending, st.ruleOn, market.zs/vk.pend, site 🔔) · vkbf/ixsig sessiz geçmez (exit 1) + `vk.bfSt` (cd nedeni gösterir) · paper `pendingOf`/`paperState.est` (bekleyen emir iki tarafta) · `tierOf` · `research/burst.mjs` ani hareket otopsisi · vkbf dağıtım günü tetiklenme oranı + takip günü silmesiz varyant · ixsig 5/10 gün ufku (`kisa`, ℹ) · README sadeleşti · etiket-kurali + canliya-alma → olc-sonra-ac.
- **2026-12-07** — 4 kaynak → yalnız ALIM
- **2026-12-07** — Öneri seti 4 (4 kaynak → yalnız ALIM): vk etiketleri onay2/stoch20/yatay/korku, `shadowExits` (r3/gs/mh), `confCalib`, `elenSum` (st.elen ← oi spread/bilanço), zs PUT tarafı ada/direnc200/sqzrisk/yakit/vixdon (`zsBars`, yahoo `si`), paper `scaleTier`/`perfMetrics`/`mechOk`. Site Backtest + paper kartı, /egitim + /portfoy eşit. Piyasa sekmesi Nasdaq tarzı simge.
- **2026-12-06** — Sosnoff BPR kuralı: freeOf/freeCash üç modelde
- **2026-12-06** — Kök: Alpaca paper nakit −$63k (%66 kaldıraç) — üç model tek hesapta yalnız `cash`e bakıyordu, seans dışı piyasa emri dolana kadar nakitten düşmüyor → `paper.mjs` freeOf/freeCash (nakit · non_marginable_buying_power · varlık × PAPER_GROSS 0.9 − uzun değer) üç modelde.
- **2026-12-06** — BIST'ten 8 madde; geriye dönük dosyalar artık saatte bir yeniden okunur
- **2026-12-06** — BIST'ten: plasebo + 3 dönem kapısı (`bot/gate.mjs` gate/gateOk/sampleP95 → vkLive, zsLive, ixAgg), squeeze (vk), orb (zs, fast cand), erken uyarı `breadthAt` (run scanPublishStep → market.breadth; vkbf out.ew, dairesel plasebo), vk.lv (canlı pay), tools/pano.mjs + kenar/uzlastir/karne, favori mini grafik. Kök: vkBf/ixsig bt günlük tek deneme → saatlik.
- **2026-12-06** — Öneri seti 3: /endeks (site = Telegram), ALt varyantı (ölçüldü, pasifi geçmiyor → ℹ), dağıtım günü 5/6/7 geriye dönük seçim → VK.DIST_N, ana sayfa kart rozeti AL/SAT + VIX temkin, VIX altında rejim, haftalık özet satırları.
- **2026-12-06** — Kök: Yahoo vadeli range=1d boş → 5d + lastSession. Endeks sinyali: canlı (ixSigStep, MOM_CUTS kapalı) + research/ixsig.mjs (2008 →, eğitim/test, pasif tutuşa karşı; tutuş iş akışında). Kartlar BIST gibi ▲▼ % + puan + 5 dk çizgi. Hisse/endeks grafikleri varsayılan 1G (5 dk), seçim hatırlanır, geçmiş yalnız gerekince iner. FMP beyaz-şeffaf logolar → lgOk piksel denetimi + koyu zemin.
- **2026-12-06** — XAU/XAG gün içi (vadeli 5d + lastSession) · endeks/metal bot sinyali + geriye dönük eğitim (bot/ixsig.mjs, research/ixsig.mjs, haftalık) · ana sayfa kartı gün içi çizgi · grafikler 1G açılır · beyaz logolar koyu zemin.
- **2026-12-06** — Kök: hist.yml zamanlı hiç çalışmadı (GitHub cron) + yedek 8 gün bekliyordu → histDue (son kapanış), checksetups STALE:hist, yedek cron, aynı gün atlama. research/vkbf.mjs: son ~1 yıl Hisse AL yeniden oynatılır, ileriye bakmadan etiketlenir (abd_vkbf.json, haftalık tutuş iş akışında) → canlı karneyle birleşir. Düzeltmeler: ret2 gölgeyle eziliyordu (ret3/ret4), oi opsiyon karnesi zs etiketsizdi, dağıtım günü IBD %5 silme şartı. Skill etiket-kurali, canli-durum eşikleri.
- **2026-12-06** — Grafik geçmişi zamanlı hiç çalışmamıştı (GitHub cron) → son kapanış kuralı (histDue) + checksetups yedeği + yedek cron · eğitim kuralları geriye dönük ölçüm (research/vkbf.mjs, haftalık) · sektör RS, ATR iz süren stop, makro olay, ucuz IV etiketleri · veri bekçisi · /kural düğmeleri · Backtest katlanır + kural örnekleri · ret2 ezilmesi ve opsiyon karnesi etiket boşluğu düzeltildi.
- **2026-12-06** — Öneriler deftere (karar bekliyor)
- **2026-12-06** — Hepsini kur: istek-denetimi (tools/istekler.py), trade-motoru-egitimi, metin-denetimi (+check 📝), grafik, icerik-kural, canliya-alma (bot/kural.mjs, st.ruleOff/liveSeen, site ⛔ + Backtest bloğu, bildirim türü kural), oturum-devri · route.mjs: eg/gr/md/id + 'bugün'ün 'bug' sayılması düzeltildi · CLAUDE.md izin kuralı
- **2026-12-06** — Canlı doğrulandı: ixh.json 6/6 (784 hafta), 1H 6/6, sayı denetimi temiz, 3Y/10Y/15Y gerçek veriyle çiziliyor.
- **2026-12-06** — Kripto işi artık kriptopara-bot deposunda; kardeş depo notu proje-hafizasi'nda.
- **2026-12-06** — Kullanıcı isteği: video kuralları başlığı olmasın.
- **2026-12-06** — bot/video.mjs saf fonksiyonlar + test/video.test.mjs; canlıya yalnız vkLive (≥20+20, ≥0.5 puan) → not, silme yok. Yahoo max → 15y haftalık (max aylık düşürüyor).
- **2026-12-06** — LOGO(sym, boy) + lgErr zinciri; symA her bağlantıya logo ekler. Parqet ölçüldü (0 katkı) → çıkarıldı.
- **2026-12-06** — Sekmeler (alt/yan menü + iç sekmeler) US IQ ile birebir; check.mjs sekme kilidini denetler. Açılış satırları betiğin sonuna taşındı (NYSE_OFF TDZ).
- **2026-12-06** — Sıfır toplam katmanı + kilitler + site düzeni (logo/isim, canlı sinyaller, BIST tipi sol menü, anında güncelleme), emtia eşleştirme düzeltmesi
- **2026-12-06** — Hız: grafik geçmişi gzip+base64, SW önbelleği (eagle-us-hist), pointerdown ön yükleme; histOf eski taramayı beklemeden çizer.
- **2026-12-06** — Gizlilik: PANEL_KEY secret'ı varsa açık gist'teki panel/tarama/temel veri şifreli; site anahtarı bir kez sorar; noindex. Secret eklenene kadar yayın düz (kırılma yok).
- **2026-12-06** — Skill'ler, kancalar (prompt yönlendirici, oturum başı durum, önizleme) ve istek defteri depoya alındı; CLAUDE.local.md → CLAUDE.md; SKILLS.md.
- **2026-12-06** — Sektör görünümü birleşti; Haberler (FT/WSJ/Bloomberg/BBC RSS, yalnız başlık); en iyi opsiyon listesinde Δ ve günlük Θ; Telegram menü düğmesi siteyi açar (Mini App); research/emtia.mjs + emtia-research.yml (ilk ölçüm: yalnız Gümüş geçti); sektör içi değerleme yüzdeliği; hist.yml her iş günü 22:20 UTC.
- **2026-12-06** — Seans içinde günlük grafik: bugünün noktası eklenir, grafik tarama dosyasını bekler (geçmiş haftalık yazıldığı için son günler eksik kalıyordu), endeks günlüğünde bugün canlı. Üst çubuk: NY saati + piyasa durumu (NYSE tatil/erken kapanış).
- **2026-12-06** — tools/yayinla.sh + tools/rep.py (BIST'ten): her iş tek komutla doğrulanıp commit'lenir; düşerse commit yok.
- **2026-12-06** — Ana sayfa: kaydırılabilir endeks kartları (S&P 500 · NDX · Russell 2000 · VIX · XAUUSD · XAGUSD, dokun → canlı grafik `#/i/KOD`) + S&P 500 ilk 100 (piyasa değeri + hacim). Logo: borsa cephesi. Sekme başlıkları büyük harf, tarayıcıda sol menü. Piyasa iç sekmeleri; EMTİA (13 emtia, vekil yönü, bağlı hisseler, kullanıcının EMTIA SHORT/LONG listesi ⭐, yön dönünce "ℹ bilgi" mesajı `panel: "emtia"`). Portföy → 10X ADAYLARI (30 hisse, motor sinyali değişince Telegram + telefon `panel: "x10"`). Hisse sayfası: tam ad, sektör altta, F/K · ileri F/K · PD/DD · piyasa değeri · gün ve 52 hafta aralığı (`fund.json`). Grafik saatleri cihaz saatiyle. Veri denetimi → Backtest. 1G/uzun grafik boş kalma hatası (histref hazır olmadan açılıyordu) düzeltildi. Kendiliğinden güncelleme (`version.json`). Ani hareket stopu: patlamanın tamamı + en az 15 dk gürültüsü (canlı karne 9 fikir / 8 stop). Paper nakit koruması (üç model aynı hesapta marjine giriyordu: nakit −$62.9K). `AGENTS.md`, bu dosya.
- **2026-12-05** — Site hızı (önbellekten anında açılış, tarama dosyası arka planda), web push teşhisi, bildirim kodu korunuyor, ✈️ Telegram, kalıcı bildirim açma, tools/check · smoke · live, Kontrol iş akışı.
- **2026-12-03/04** — Sistem sağlığı, hızlı tarama (mum önbelleği), strateji ligi, ⭐ izleme bildirimi, Model 10 paper, bilanço kayması testi, sektör ısı haritası, hafta sonu araştırma özeti, 3000 hisse evreni, SPY/QQQ canlı grafik, isim EAGLE EYE: US IQ.
- Daha önce: opsiyon karnesi, tutuş, dönüş, TA formasyonları, açılış öncesi, 15 dk plan, kayan şerit, bildirim kutusu, paper, Model 10.

## Bilinen açık konular
- Dağıtım günü rejimi: eşik 5/6/7 → son 1 yılın %71/%59/%44 günü temkin; geriye dönük seçim 6 (takip günü silmesi etkisiz). Olumsuz kural yalnız karne + onayla canlı.
- Emtia→hisse kuralı ölçülmedi (yalnız bilgi). Ani hareket: geniş stop gürültüyü çözdü ama 30 dk'da hedef yok (kenar yok, research/burst.mjs); TERSİ de kenar yok (research/burstfade.mjs, 12-11: −0.13R ↔ rastgele +0.10R); karne birleşik veriyle — açık soru canlı giriş fiyatı (dS ölçülüyor). 12-08: 30 sonuçta kenar yoksa bir kez sorulur (book.aniAsk); /ani kapat → gölge fikir (muted, mesaj/paper/çıkış yok, karnede sayılır). Geriye dönük eğitim ölçümü canlıya yüklenmiyordu (kök push sonrası vk.bfSt ile).
- İndikatör farkı (TradingView): ÇÖZÜLDÜ — tools/indcheck.mjs 9 hisse birebir (RSI/MACD/ADX/BB/SMA); bilinen fark ATR (basit ↔ Wilder), Stoch RSI %K=1
