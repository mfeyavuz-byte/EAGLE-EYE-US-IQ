---
name: olc-sonra-ac
description: (BACKTEST becerisi de budur) EAGLE EYE US IQ'da yeni sinyal/kural/strateji fikrini canlıya almadan önce walk-forward ölçüm kalıbı. "Bu sinyali ekle", "şu strateji işe yarar mı", "test et" isteklerinde kullan.
---
Kalıp (örnek: research/ped.mjs + ped-research.yml):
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
