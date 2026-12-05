---
name: bildirim-politikasi
description: EAGLE EYE US IQ bildirim/mesaj sıklığı politikası (BIST'ten) — yeni mesaj/uyarı eklerken, "çok mesaj geliyor", "spam", "aynı uyarı tekrar geldi", "bildirim gelmedi" durumlarında.
---
- **Anında** (`sendTG` + telefon, PUSH_CATS): yalnız para doğrudan riskteyse ya da işlem fırsatı zamana bağlıysa — fikir/çıkış, ani hareket, /aldim pozisyon uyarısı, takip stopu, sistem durdu.
- **Toplu**: bilgi niteliğindekiler (emtia dönüşü, tema, 10X değişimi, haber) tek mesajda birleşir; telefon bildirimi yalnız PUSH_CATS'tekiler.
- **Tekrar önleme (zorunlu)**: durum `st`'de; "değişmediyse gönderme"; yön değişimi debounce (aynı yön 2 kontrol üst üste + son bildirimden ≥ 90 dk); NÖTR'e dönüş bildirim üretmez; ilk çalışmada sessiz başla (`sigChanges` kalıbı); yeniden başlatmada `last_q`/`seedFeed` çift mesajı önler.
- `//` satır ortasına asla (BIST'te SAT uyarısı 15 dk'da bir geldi).
- Teşhis: `node tools/live.mjs` (son gönderim + hata nedeni), /durum, /bildirim test. Test: debounce senaryosu `test/*.test.mjs`.
