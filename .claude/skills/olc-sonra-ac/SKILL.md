---
name: olc-sonra-ac
description: (BACKTEST + ETİKET + CANLIYA ALMA becerisi) EAGLE EYE US IQ'da yeni sinyal/kural/strateji fikrini ölçme (walk-forward, plasebo, 3 dönem), yeni etiket kuralı ekleme (zs/vk) ve kanıtlanan kuralı onayla canlıya alma (/kural). "Bu sinyali ekle", "şu strateji işe yarar mı", "test et", "kural/etiket ekle", "bu koşulu ölç", "canlıya al", "/kural" isteklerinde kullan. Yalnız ALIM.
---
Kalıp (örnek: research/ped.mjs + ped-research.yml). Seçim varsa ÜÇ PARÇA: eğitim → doğrulama (eşik/varyant/alt grup burada seçilir) → son test YALNIZ RAPOR (örnek: research/intraday.mjs); `trials` yaz:
1. `research/<ad>.mjs`: olayları üret (`<ad>Events`), `<ad>Judge`: kronolojik %60 öğrenme / %40 test; GEÇER = test n≥30, maliyet sonrası ortalama fazla getiri ≥ %0.5, kazanan ≥ %52, öğrenme dönemi de pozitif. `pathToFileURL` ile main; sonucu `abd_<ad>.json` olarak özel gist'e yaz.
2. `.github/workflows/<ad>-research.yml` (haftalık cron + workflow_dispatch), bot/checksetups.mjs'ye STALE:<ad>, scan.yml case'ine tetikleme.
3. Canlı adım: sonuç dosyası yoksa / pass=false → sinyal gönderilmez ya da "ℹ bilgi (ölçümde tutmadı)" etiketli gider. Geçen yön/varyant yalnız o kadar açılır.
4. Opsiyona uygulanıyorsa yalnız ALIM (call/put). Ücretsiz geçmiş opsiyon zinciri yok → opsiyon kuralları spot sinyal üzerinden ölçülür, zincir verisi "bilgi".
5. Hafta sonu araştırma özetine (`researchSummary`) satır; test/more.test.mjs'ye Judge testi.

## Backtest / üç dönem (★ BIST olcum'dan)
- Hızlı kontrol: dönemi 3'e böl; her dönemde isabet %, ortalama getiri (maliyet ≈ %0.1–0.2 gidiş-dönüş düş), SPY'a göre fazla getiri. Üçü aynı yönde ✓ + örneklem dışı test geçti → canlıya aday. Biri ters → "ℹ bilgi".
- **Plasebo kapısı (zorunlu):** `bot/gate.mjs` — `gate(rows,sg)` → pl (etiket karıştırılınca farkın %95'i; gerçek fark aşmalı) + t3 (3 dönem aynı yön); örtüşen günlük getiride `circ=ufuk` (dairesel). Endeks: `sampleP95` (rastgele gün). vkLive/zsLive/ixAgg zaten uygular.
- Hazır ölçümler: research/{etf,ta,ta-opt,hold,rebound,ped,radar,vix,themes,feargreed,news,intraday,premarket,emtia}.mjs + options/backtest.mjs, etf-backtest, research/earnings.mjs. Yenisini yazmadan önce bunlardan birini kopyala.
- Canlı sonuç: `bot/league.mjs` (strateji ligi, 90 gün gerçek) · `bot/verdict.mjs` (ort. R + %90 güven aralığı) · `bot/tune.mjs` (≥40 sonuçta eşik) · `bot/guard.mjs` (son 10 fikir zarardaysa durdur). Site Backtest sekmesi.
- Rapor biçimi: kural · dönem · n · test ort. fazla getiri · kazanan % · karar (canlı / bilgi / kapalı). Canlıya alma kararı kullanıcınındır.

## Yeni etiket kuralı (zs opsiyon · vk hisse) — sırayla, hepsi zorunlu
1. **Tür:** opsiyon fikrini etkiler → `options/zerosum.mjs` (ZS_RULES + `zsTags`) · hisse fikri → `bot/video.mjs` (VK_RULES + `vkEntryTags` girişte bilinen / `vkBarTags` mumdan, `upTo` ile İLERİYE BAKMAZ).
2. **Yön:** kötü beklenen → olumsuz (ZS varsayılan) / `VK_NEG` · iyi beklenen → `ZS_POS` / VK_NEG dışı. Kapı yönü buna göre (zsLive / vkLive + `gate.mjs`). Günlük örtüşen getiri → `gate(rows, sg, 400, 7, ufuk)` dairesel plasebo.
3. **Sözlük eşitliği:** site `ZSL` / `VKL` (panel/index.html) = bot sözlüğü birebir (test denetler); anahtar iki sözlükte çakışmasın.
4. **Bağlam:** zs → `zsCtx(M)` · vk → `tb()` ctx (portfolio.mjs) ya da RS haritası.
5. **Geriye dönük:** vk kuralı `research/vkbf.mjs`'te de hesaplanır (tarihli veri yoksa `vx`'e ekle).
6. **Test:** `test/video.test.mjs` / `test/zerosum.test.mjs` — koşul + ileriye bakmama + kapı. Sonra check + test → yayinla, ISTEKLER.md'ye satır.

## Canlıya alma (ONAYLI — `bot/kural.mjs`)
- Kanıt: zsLive / vkLive (≥ 20 + 20, eşik fark, plasebo %95 üstü — tarih bloğu `circOf`, 3 dönemin ÜÇÜNDE aynı yön; ölçülemeyen = kanıt yetersiz, geçmez). Kanıt tek başına canlıya ALMAZ. Karnede `trialNote`: k kural → ~k×0.05 şans geçişi.
- Kanıtlanan kural bir kez Telegram + telefon: "🔔 Kural kanıtlandı — onayın bekleniyor" (✅ Canlıya al = `/kural KOD ac` · ⛔ Alma = `/kural KOD kapat`) → `st.liveSeen`.
- Canlı = kanıt ∩ (sabit filtre `ZS_ALWAYS` ∪ `st.ruleOn`) − `st.ruleOff` (`gateLive`, `pending`). Kanıt düşerse onay tek başına canlı tutmaz (ℹ️).
- Yayın: `market.zs/vk.{live, pend, off}` · site ✅ canlı · 🔔 onayın bekleniyor · ⛔ kapalı · ℹ️ ölçülüyor · `/kural` listesi aynı.
- Asla elle canlıya alma; karar her zaman karne + kullanıcı.
