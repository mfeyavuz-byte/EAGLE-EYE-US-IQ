# Ölçüm ön kaydı · #99 · 2026-12-17 · sonuç GÖRÜLMEDEN yazıldı
Soru: formasyonlar canlıya hisse sonucuyla seçiliyor. Opsiyon fikrini o formasyonun KENDİ opsiyon sonucuna bağlamak işe yarar mı? Yalnız ölçüm: canlı liste, sinyal ve emir değişmez.
Bilinen önyargı: fikir, 14 Aralık raporundaki "ABC CALL opsiyonda −%8,3 (123 fikir)" görüldükten SONRA doğdu. Bu yüzden karar tek formasyona bakmaz, kapının kuralını her gün yalnız geçmişle sınar.

## Kapı (sabit)
- Anahtar: formasyon × yön. O günden önce KAPANMIŞ en az 20 gerçek opsiyon sonucu varsa: ortalama > 0 → al, değilse alma. 20'den azsa mevcut kural sürer ve o kayıt sınanmaz.
- Opsiyon: `research/ta-opt.mjs` ile aynı kontrat, giriş ve çıkış; alış ve satışta %3 maliyet. Veri Şubat 2024'ten.

## Geçme şartı (hepsi)
1. Asıl küme bugün canlıda olan kalıplar. Kapı açık ↔ kapalı farkı dairesel plasebonun %95'inin üstünde.
2. Üç dönemin üçünde de açık olan daha iyi.
3. Kapı açıkken ortalama > 0 ve kapısız hâlden en az 2 puan iyi.
4. Her iki yanda en az 50 kayıt. Yoksa "ölçülemedi" = geçmez.

Tüm formasyonlar ve %6 maliyet satırları bilgidir, kararı değiştirmez. Formasyon tablosunda "kanıtlı kötü" = ortalama < 0 + diğerlerinden kötü (plasebo, 3 dönem, BH).
Eşik sonuçtan sonra değişirse yeni numara ve yeni deneme sayılır. Canlıya alma yalnız kullanıcı onayıyla.

## Sınırlar
- Evren bugünün S&P 500'ü (iyimser). Canlı kalıplar bugünkü hisse ölçümüyle seçildi, o ölçüm 2024 sonrasını da görüyor.
- Fiyat günlük kapanıştan; gerçek alış-satış farkı %3'ten büyük olabilir. Canlı bot çıkışı 15 dakikada bir denetler.
