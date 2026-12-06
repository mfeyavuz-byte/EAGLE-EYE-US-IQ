---
name: grafik
description: EAGLE EYE US IQ grafikleri — "grafik çalışmıyor / açılmıyor / eski", aralık ekleme (1G 1H 1A 3A YTD 1Y 3Y 5Y 10Y 15Y), endeks/metal ve hisse grafik verisi (kısa kod gr).
---
Veri → aralık:
- Hisse: 1G = gün içi 5 dk `ii_XX.json` (grafik gist, `intraOf`) · 1H–Tümü = günlük geçmiş `h_XX.json` gzip (`histOf`, hist.yml her iş günü 22:20 UTC) + son günler scan.json `sp` + canlı fiyat `liveDay`.
- Endeks/metal kartları (`openIx`, `IX_R`): 1G = market.ixq `it` (5 dk, fast.mjs ~2 dk) · 1H = `h1` saatlik 5 gün (saatte bir) · 1A–1Y = `dly` (1 yıl günlük) · 3Y–15Y = panel gist `ixh.json` (run.mjs `ixhStep`, günde bir, Yahoo `1wk`+`15y` — `max` AYLIĞA düşürür) yalnız açılınca iner (`ixhGet`).
- Opsiyon sekmesi SPY/QQQ: `drawIx` (aynı hisse verisi + gamma seviyeleri).
Teşhis sırası: `node tools/live.mjs` (Grafik geçmişi · Endeks geçmişi · 1H satırları) → yaş eskiyse ilgili iş akışı/adım → sitede `drawChart` boş geliyorsa veri < 2 nokta ya da TDZ (açılış satırları betik sonunda).
Çizim: `drawChart(box, head, pts, days, ov)` — `ov.intra` saat ekseni, `ov.rLab` aralık etiketi, `ov.levels` yatay çizgiler. Yeni aralık: dizi + veri kaynağı + test (`IX_R` testi video.test.mjs'de).

- Açılış aralığı: kullanıcı seçmediyse HER grafik 1G (hisse `spD`, endeks `ixR`, SPY/QQQ `ixD` localStorage'da hatırlanır). 1G = 5 dk mum (hisse ii_*.json Alpaca 5Min · endeks/metal ixq.it Yahoo 5m; vadeli için 5d + lastSession).
- Ana sayfa kartı: `ixSpark` (son seans 5 dk + kesikli önceki kapanış) + ▲/▼ % ve puan. Grafiğin altında `ixSigHtml` (bot sinyali + 2008 → geriye dönük karne, research/ixsig.mjs).
