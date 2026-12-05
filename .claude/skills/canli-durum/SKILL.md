---
name: canli-durum
description: EAGLE EYE US IQ canlı durum — "mesaj gelmedi", "workflowlar çalışıyor mu", "site güncellenmedi", "push ettim çalıştı mı", "bot durdu mu" sorularında ÖNCE bunu kullan. Tek komut, yalnız raw gist (API sınırı yok).
---
1. `node tools/live.mjs` → veri yaşı, süreç kalp atışları (run/idx/fast/cmd), canlı bot sürümü vs origin vs yerel, push bekleyen commit, bildirim cihaz sayısı + son gönderim, son feed mesajı.
2. Yorum: kalp atışı >30 dk (seansta idx >25) = döngü durmuş → kullanıcıya Actions → "ABD tarama" → Run workflow de. Canlı sürüm ≠ origin → 2 dk bekle (döngü kendini yeniler). Push bekleyen commit → "GitHub Desktop → Push origin". Bildirim ⚠403 → sitede 🔔 yeniden abone ol.
3. `curl api.github.com` KULLANMA. Kod okumaya ancak çıktı bir hataya işaret ederse geç. Cevap 3–5 satır Türkçe.
4. Çıktının son iki satırı terminal verisi: endeks kartı 6/6, ana sayfa 100/100, 10X, emtia 13, temel veri (hisse sayısı) ve grafik geçmişi tarihi (>4 gün = ⚠, hist.yml iş günü 22:20 UTC). Boş olan → ilgili adım (fast `ixStep`, run `fundStep`/`x10Step`/`emtiaStep`) — 10X/temel veri kapalı piyasada 6 sa / günde bir dolar, bunu söyle.
