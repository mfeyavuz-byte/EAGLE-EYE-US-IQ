---
name: indikator-esitle
description: EAGLE EYE US IQ indikatörlerinin TradingView ile birebir karşılaştırılması — "RSI/MACD/ADX TradingView'den farklı" şikâyetinde. Kullanıcıdan tek örnek (sembol + tarih + TV değeri) yeterli.
---
1. Formüller `core/engine.mjs` (RSI Wilder 14, MACD 12/26/9 EMA, ADX Wilder 14, ATR Wilder). Önce formül doğru mu: tek sembolde `node -e` ile hesapla.
2. Fark kaynakları sırayla: **veri** (Alpaca IEX tek borsa ↔ TV birleşik; düzeltilmiş/düzeltilmemiş kapanış; bugünün yarım mumu) → **ısınma** (Wilder için ≥ 250 mum gerekir) → **zaman dilimi**.
3. Karşılaştır: aynı günlük mumları Yahoo (`fetchHistory`, düzeltilmemiş) ile hesapla; TV değerine ±0.5 içinde mi. Tutmuyorsa hangi adımda saptığını (mum, ortalama türü) tek satırla raporla.
4. Düzeltme gerekirse yalnız veri/ısınma; formül değişikliği tüm araştırmaları etkiler → `olc-sonra-ac` ile yeniden ölç.
