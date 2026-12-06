---
name: canliya-alma
description: EAGLE EYE US IQ — bir kural karnede kanıtlanıp canlıya geçtiğinde kullanıcıya sorma ve kapatma (/kural). Sıfır toplam (zs) + trade motoru eğitimi (vk) kuralları.
---
- Karne kuralı canlıya geçirir (zsLive / vkLive — ≥ 20+20, eşik fark, `bot/gate.mjs` plasebo %95 üstü ve 3 dönemde ters yön yok; geriye dönük örnekte pl/t3 öncelikli); YENİ canlı kural → bir kez Telegram + telefon bildirimi: "kural X canlıya geçti (etiketli … ↔ etiketsiz …) · kapatmak için /kural X kapat".
- Kullanıcı kapatırsa `st.ruleOff` (portfolio.mjs) → canlı kümeden düşer, karne ölçmeye devam eder; `/kural X ac` geri açar · `/kural` liste.
- Asla elle canlıya alma; karar her zaman karne + kullanıcı. Site Backtest tablolarında durum: ✅ canlı · ⛔ kapalı (sen) · ℹ️ ölçülüyor.
