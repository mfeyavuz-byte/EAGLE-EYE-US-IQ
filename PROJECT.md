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
- Emtia→hisse kuralı ölçülmedi (yalnız bilgi). Ani hareket: geniş stop gürültüyü çözdü ama 30 dk'da hedef yok (kenar yok, research/burst.mjs); karne birleşik veriyle — açık soru canlı giriş fiyatı (dS ölçülüyor). Geriye dönük eğitim ölçümü canlıya yüklenmiyordu (kök push sonrası vk.bfSt ile).
- İndikatör farkı (TradingView): formüller Wilder/standart; fark çoğunlukla veri kaynağı (IEX tek borsa, düzeltilmiş mum) — örnekle doğrulanmalı.
