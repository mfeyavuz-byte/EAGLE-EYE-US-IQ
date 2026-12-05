---
name: oneri
description: EAGLE EYE US IQ için geliştirme / skill önerisi isteğinde ("öneri ver", "ne geliştirelim", "skill öner", "app/site/motor/bot için fikir") — konuşma geçmişini taramadan, İSTEK DEFTERİ + canlı durum + karneden en iyi önerileri hızlı çıkarır. Her oturum sonunda defteri de günceller.
---
# Öneri (az token)
1. Oku (yalnız bunlar): `ISTEKLER.md` (bu klasör) → `PROJECT.md` "Bilinen açık konular" → `node tools/live.mjs` (canlı sorun var mı). Gerekirse site Backtest karnesi (lig/verdict) — kod okuma YOK.
2. Aday üret, 4 eksende: **Trade motoru** (karnede kaybettiren tür, ölçülmemiş kural, eksik çıkış) · **Bot/Telegram** (spam, eksik uyarı, komut) · **Site/App** (telefon, hız, tekrar, eksik ekran) · **Süreç/skill** (tekrarlayan hata, token kaybı).
3. Süz: değişmez talimatlarla çelişen (opsiyon satışı, ölçülmeden canlı, özellik kaldırma, gizlilik) → ele. Zaten ✅ olan → ele. Kullanıcının "sonraya" dediği → ayrı satırda hatırlat.
4. Sırala: P1 = para/doğruluk etkisi (yanlış sinyal, kaçan uyarı, bozuk veri) · P2 = trader verimi (yeni ekran, daha az dokunuş) · P3 = güzellik/ileri.
5. Yaz (her madde tek satır): `P1 · [eksen] öneri — neden (kanıt: karne/şikâyet/veri) — iş: küçük/orta/büyük`. En çok 12 madde + "Önce bunu yap" tek satır.
6. Kullanıcı karar verince → `ISTEKLER.md` Kararlar/İstek geçmişi'ne satır (tarihli). İş bitince ✅.
Skill önerisi istenirse: tekrarlayan iş adımı (3+ kez yapılan) → skill; tek seferlik → skill değil. Mevcut skill varsa yenisini açma, genişlet.
