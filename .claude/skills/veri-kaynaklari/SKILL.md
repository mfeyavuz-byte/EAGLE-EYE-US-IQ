---
name: veri-kaynaklari
description: EAGLE EYE US IQ veri kaynakları ve sınırları başvurusu (BIST'ten) — yeni veri gerekirse, "veri yanlış/gecikmeli", temel veri, haber kaynağı sorularında; yeni kaynak eklemeden önce oku.
---
| Veri | Kaynak | Not |
|---|---|---|
| Canlı fiyat | Alpaca IEX (`data/alpaca.mjs`) | tek borsa, hacim eksik; piyasa saati/tatil `clock` |
| Günlük mum | Alpaca SIP (15 dk gecikmeli) / Yahoo yedek | `dailyCache`, `mergeBars` (çift gün yok) |
| Opsiyon zinciri, endeks, emtia vadeli, kripto | Yahoo (`data/yahoo.mjs`, anahtarsız) | ^GSPC ^NDX ^RUT ^VIX GC=F SI=F; kırılgan → hata = boş |
| Endeks/metal uzun geçmiş | Yahoo `fetchChart(y, "1wk", "15y")` → ixh.json (günde bir) · ⚠ `range=max` haftalığı AYLIĞA düşürür (15 yılda 63 nokta) | `ixWeekly` |
| Yeni siparişler (ISM yerine) | FRED `fredgraph.csv?id=AMTMNO` (anahtarsız, aylık) | `ordersStep` → market.orders |
| Temel veri (F/K, PD/DD, ileri F/K, 52h) | Yahoo `valuationQuotes` → fund.json (günde bir, 16:20 sonrası) | |
| Bilanço tarihi | Nasdaq (`data/nasdaq.mjs`) | |
| Haber duygusu | Alpaca/Benzinga + `bot/news.mjs` sözlük | |
| Ciddi haber başlıkları | FT · WSJ (Dow Jones) · Bloomberg · BBC RSS (`bot/headlines.mjs`) | yalnız başlık+bağlantı, 30 dk |
| Grafik geçmişi | research/history.mjs → h_XX (iş günü 22:20 UTC) + ii_XX gün içi 5 dk (run, ~9 dk) | |
Yayın: açık gist 96ad8dc… (panel/scan/histref/fund.json), grafik gist 1840a84…; durum özel gist. **Şifre:** PANEL_KEY (GitHub secret) varsa panel/scan/fund şifreli (gzip + AES-256-GCM, `bot/seal.mjs`), düz yalnız status.json (sağlık/sürüm) + histref + grafikler (piyasa verisi). Yerelde ayrıntı için `PANEL_KEY=… node tools/live.mjs` (kullanıcı girer). Site/elle kontrol yalnız **raw** URL (api.github.com IP başına 60/sa).
Gizlilik: dış isteklere e-posta/ad yok (User-Agent genel).
