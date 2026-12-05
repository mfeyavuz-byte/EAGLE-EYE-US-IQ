---
name: rejim
description: EAGLE EYE US IQ piyasa rejimi / risk katmanı — risk açık-kapalı, VIX, korku-açgözlülük, risk radarı, "temkinli ol" uyarıları. Sinyalleri KALDIRMAZ, yalnız uyarı ekler.
---
Parçalar: `riskOff` (bot/ta.mjs: SPY 200g altı + VIX yüksek) · `bot/radar.mjs` (stres göstergeleri, eşikler önceden sabit, research/radar.mjs ölçer) · `bot/vix.mjs` (VIX yönü) · `spot/feargreed.mjs` · iç yapı `p.internals` (VWAP üstü oranı, 5 dk yükselen).
Kural: "Temkinli ol ama kaldırma" — risk kapalıda CALL fikirleri gelir, mesaja ve siteye temkin notu düşer (`fmtOptBest` başlığı, `warnC`). Yeni rejim filtresi = önce ölç; geçmezse yalnız not.
Yeni gösterge eklerken: research/radar.mjs kalıbı (olay tanımı önceden, örneklem dışı), sonra Piyasa Genel'e kart + /durum satırı.
