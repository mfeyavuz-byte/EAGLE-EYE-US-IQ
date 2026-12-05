---
name: portfoy-modelleri
description: EAGLE EYE US IQ model portföyleri ve terminal listeleri — Model 10 (nicel, API anahtarsız haftalık yenileme), Trade portföyü, 10X ADAYLARI (sinyal değişim uyarısı), EMTİA eşleştirme (ölçüm etiketi). Bunlarla ilgili her istekte.
---
- **Model 10** `bot/aimodel.mjs`: ileri F/K + momentum + büyüme (PEG) puanı, sektör başına 3; ANTHROPIC_API_KEY yoksa nicel ilk 10 (anahtar gerekmez). Pazartesi yenilenir; paper `aimpaper.mjs`. Geçmiş EPS tahmini ücretsiz yok → backtest yapılamaz, ölçüsü canlı karne (SPY'a karşı).
- **Trade** `bot/tradebook.mjs` · **Değer** `bot/value.mjs`.
- **10X** `bot/terminal.mjs` `X10` (kullanıcının listesi, sorulmadan değişmez) → run.mjs `x10Step` (tarama sonrası; kapalıyken 6 sa'te bir) → market.x10 + motor sinyali değişince `panel: "x10"` mesajı (ilk çalışmada sessiz).
- **Emtia** `COMMOD` (kullanıcının EMTIA SHORT/LONG listesi `u`) → `emtiaStep` 30 dk → market.emtia; yön dönünce `panel: "emtia"`. Ölçüm `research/emtia.mjs` (haftalık, abd_emtia.json): geçen ✅ ölçüldü, diğeri ℹ bilgi. Canlı emir yok.
- Site: Portföy (Model 10 · Trade · Paper · 10X), Piyasa → Emtia. Liste değişikliği = kullanıcı kararı.
