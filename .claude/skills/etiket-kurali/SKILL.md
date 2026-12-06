---
name: etiket-kurali
description: EAGLE EYE US IQ'ya yeni ölçülen kural (etiket) eklemek — sıfır toplam (opsiyon, zs) ya da trade motoru eğitimi (hisse, vk). "şu kuralı ekle", "bu koşulu ölç", "etiket ekle", video/strateji kuralı koda. Yalnız ALIM; önce ölç sonra aç.
---
Tarif (sırayla, hepsi zorunlu — eksik adım = test/check düşer):
1. **Tür seç:** opsiyon fikrini etkiler → `options/zerosum.mjs` (ZS_RULES + `zsTags`) · hisse fikri → `bot/video.mjs` (VK_RULES + `vkEntryTags` girişte bilinen / `vkBarTags` mumdan, `upTo` ile İLERİYE BAKMAZ).
2. **Yön:** kötü beklenen → olumsuz (varsayılan; ZS) / `VK_NEG`. İyi beklenen → `ZS_POS` / VK_NEG dışı. Canlı kapı yönü buna göre (zsLive / vkLive + `gate.mjs` plasebo/3 dönem — sg yönü aynı). Günlük örtüşen getiri (ör. her gün → 25 gün) ölçüyorsan `gate(rows, sg, 400, 7, ufuk)` dairesel plasebo.
3. **Sözlük eşitliği:** site `ZSL` / `VKL` (panel/index.html) = bot sözlüğü birebir (test denetler). Anahtar iki sözlükte çakışmasın (/kural ikisini birlikte arar).
4. **Bağlam verisi** gerekiyorsa: zs → `zsCtx(M)` (readMarket'ten) · vk → `tb()` ctx (portfolio.mjs) ya da RS haritası (`writeRS`, run.mjs scanPublishStep).
5. **Geriye dönük:** vk kuralı `research/vkbf.mjs`'te de hesaplanmalı (giriş bağlamı tarihli; tarihli veri yoksa `vx`'e ekle → o kural için sayılmaz).
6. **Test:** `test/video.test.mjs` ya da `test/zerosum.test.mjs` — etiket koşulu + ileriye bakmama + canlı kapı.
7. Canlıya geçince kullanıcıya bir kez sorulur (canliya-alma, `/kural KOD kapat|ac`). Elle canlıya ALMA.
8. `node tools/check.mjs && npm test` → yayinla. ISTEKLER.md'ye tek satır.
