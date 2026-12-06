---
name: uzlastir
description: EAGLE EYE US IQ canlı ↔ geriye dönük uzlaştırma — "backtest ile canlı tutmuyor", "karne neden farklı", "kural canlıda çalışmıyor", "ileriye bakma var mı" (kısa kod uz). Kural canlıya alınmadan önce de koş.
---
1. `node tools/uzlastir.mjs` — eğitim kuralları: birleşik karne (vk.split) − canlı pay (vk.lv) = geriye dönük pay; iki tarafta ≥ 10 sonuç ve kenar yönü ters → ⚠. Endeks: canlı yön ↔ karnede ölçülmüş mü.
2. ⚠ varsa sırayla şüphelen: (a) ileriye bakma (vkbf `upTo`, kapanıştan sonra bilinen veri), (b) kayma/spread (canlı gerçek fiyat), (c) rejim değişimi (3 dönem `t3`), (d) küçük örnek.
3. Karar: ⚠ olan kural canlıya ALINMAZ (`gateOk` zaten t3=false'u keser); kullanıcıya tek satır: kural · canlı kenar ↔ geriye dönük kenar · olası neden.
4. "Geriye dönük yok" → hold-research iş akışı (tutuş testi) çalışmış mı: `node tools/live.mjs` bf satırı; bot dosyayı saatte bir yeniden dener.
