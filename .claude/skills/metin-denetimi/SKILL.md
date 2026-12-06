---
name: metin-denetimi
description: EAGLE EYE US IQ site + Telegram metinleri — başlık, Türkçe, tekrar, açıklama metni ("saçma başlık", "aynı başlık tekrar", "açıklama istemiyorum", kısa kod md).
---
Kurallar (kullanıcı, 12-06):
- Başlıklar özenli Türkçe, Her Kelime Büyük (CSS `text-transform: capitalize`, lang="tr"); kaynakta TAMAMI BÜYÜK başlık yazma (yalnız kısaltma: SPY, NDX, VIX, ETF, RSI…). Sekmeler ve iç sekmeler BÜYÜK HARF (🔒 sekme kilidi).
- Aynı başlık iki kez yok (blok başlığı + kart başlığı tekrarı → kart başlığı `card(x, "")`). Boş blok gizli.
- Açıklayıcı/ölçüm metni ana ekranda yok (Backtest'e); "Temel veri: Yahoo…", "X dk önce" gibi teknik yazılar yok ("güncellendi" yeter).
- Telegram ↔ site aynı başlık (parity testi); "video" gibi kaynak adı başlıkta yok.
- Saat: yalnız "NY hh:mm · IST hh:mm". Emoji: FE0F'li renkli, robot emojisi yasak (🦾).
Denetim: `node tools/check.mjs` → "metin denetimi" maddeleri (tekrar eden h2, tamamı büyük başlık). Yeni blok eklerken başlığı bu kurallarla yaz.
