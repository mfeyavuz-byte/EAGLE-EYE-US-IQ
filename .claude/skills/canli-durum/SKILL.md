---
name: canli-durum
description: EAGLE EYE US IQ canlı durum — "mesaj gelmedi", "workflowlar çalışıyor mu", "site güncellenmedi", "push ettim çalıştı mı", "bot durdu mu" sorularında ÖNCE bunu kullan. Tek komut, yalnız raw gist (API sınırı yok).
---
1. Push sonrası TEK komut: `node tools/live.mjs --bekle <kısa sha> --alan vk.bf,vk.wait,paper.bk,paper.rec --istek` (canlıya geçene dek dakikada bir bakar, sonra alanları + istek defteri raporunu yazar — ✅ olmayan maddeye "yapıldı" deme; elle tekrar sorgu yok). Normal: `node tools/live.mjs` → veri yaşı, süreç kalp atışları (run/idx/fast/cmd), canlı bot sürümü vs origin vs yerel, push bekleyen commit, bildirim cihaz sayısı + son gönderim, son feed mesajı.
2. Yorum: kalp atışı >30 dk (seansta idx >25) = döngü durmuş → kullanıcıya Actions → "ABD tarama" → Run workflow de. Canlı sürüm ≠ origin → 2 dk bekle (döngü kendini yeniler). Push bekleyen commit → "GitHub Desktop → Push origin". Bildirim ⚠403 → sitede 🔔 yeniden abone ol.
3. `curl api.github.com` KULLANMA. Kod okumaya ancak çıktı bir hataya işaret ederse geç. Cevap 3–5 satır Türkçe.
4. Çıktının son iki satırı terminal verisi: endeks kartı 6/6, ana sayfa 100/100, 10X, emtia 13, temel veri (hisse sayısı) ve grafik geçmişi tarihi (son kapanış yazılmadıysa ⚠, hist.yml iş günü 22:20 UTC). Boş olan → ilgili adım (fast `ixStep`, run `fundStep`/`x10Step`/`emtiaStep`) — 10X/temel veri kapalı piyasada 6 sa / günde bir dolar, bunu söyle.
5. Eskime eşikleri (veri bekçisi, `bot/liveaudit.mjs` staleLines — her seans 09:35 NY denetim mesajında): grafik geçmişi < son kapanış − 1 iş günü (`histDue`) · endeks geçmişi > 3 gün · geriye dönük eğitim ölçümü (abd_vkbf) > 9 gün · seansta tarama yayını > 30 dk. Hafta sonu normal: histDue Cuma'yı bekler.
6. GitHub cron bu depoda ATLANIR (hist.yml hiç zamanlı çalışmadı, 12-06): her günlük/haftalık iş için yedek = `bot/checksetups.mjs` STALE:* (tarama zinciri başında tetikler). Yeni zamanlı iş eklerken oraya da ekle.
