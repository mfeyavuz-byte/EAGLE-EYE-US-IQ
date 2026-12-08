---
name: ozellik-ekle
description: EAGLE EYE US IQ'ya yeni mesaj türü / özellik / komut eklerken (Telegram + site + bildirim eşitliğiyle) izlenecek eksiksiz tarif. "X ekle", "sitede de göster", "telegramdan da gelsin" isteklerinde kullan.
---
Sıra (hepsi tek geçişte, Python `s.count(a)==1` ile tam metin düzenleme):
1. Bot: mesajı `sendTG(text, { panel: "<tür>" })` ile gönder; tekrar koruması (st.<x>Day/Ts) ve NY saati; gerekiyorsa prefs.mjs'ye anahtar (kullanıcı kapatabilsin).
2. Site: `LAB` içine `<tür>: "…"`, uygun sekmede `block(feed, "<tür>", "Başlık", "boşken metin")`. Veri gerekiyorsa `writeMarket({...})` → site `MK.x`.
3. Telefon: önemliyse PUSH_CATS (bot/telegram.mjs) VE NCATS (site) — ikisine birden. ⭐ izleme için FAV_CATS.
4. Komut: `/komut` → HELP satırı; sitede aynı içerik.
5. Yeni sinyal ise önce `olc-sonra-ac`; geçmezse "bilgi" etiketi.
6. Site değiştiyse SITE_V ve sw `eagle-us-panel-vN` +1.
7. Günlük kapılı adım (`if (st.xD !== today) {...}`) içine yeni alan eklersen koşula `|| !st.<yeniAlan>` ekle — yoksa push günü hesaplanmaz, site/Telegram bir gün boş kalır (paperR, optRec, cum üç kez yaşandı).
8. Test: ilgili test/*.test.mjs'ye kısa test; sonra `kod-inceleme` §1 komutları. Gizlilik: hesap/pozisyon/anahtar panele yazılmaz.
