# Ölçüm ön kaydı · #97 · 2026-12-16 · sonuç GÖRÜLMEDEN yazıldı
Amaç: "neyi, nasıl, neye göre" ölçtüğümüzü sabitlemek. Yalnız ölçüm: canlı sinyal, boyut ve emir değişmez. Canlıya alma = kapı + kullanıcı onayı.
Bilinen önyargı: risk varyantları (FREN, REJ, ISI) canlı sanal hesaptaki −%24,8 görüldükten SONRA seçildi. Bu yüzden karar 2017+ verisinden çıkar, son haftalardan değil.

## Neyi
Canlı "Hisse AL": aday `analyze` + `pickOf` (spot/scan.mjs, canlı kodun kendisi), günde en çok 10, sektör başına 3.

## Nasıl
- Sinyal gün kapanışında, giriş ERTESİ AÇILIŞTA. Stop 2,5 ATR, hedef 5 ATR, 21 işlem günü.
- Boşlukla stop altına açılış: açılış fiyatından çıkılır. Aynı gün stop ve hedef: stop sayılır. Maliyet yön başına %0,05.
- Boyut canlıyla aynı: işlem riski %1, tek pozisyon ≤ %10, toplam ≤ %90.
- Dönem 2017-01-01 → bugün. Karar evreni: O GÜN S&P 500 üyeleri. "Bugünün evreni" yalnız yanlılığı göstermek için yazılır.

## Neye göre
1. Rastgele portföy: aynı gün, aynı sayıda, aynı likit havuzdan rastgele hisse; aynı stop, hedef ve boyut (200 deneme). Taban bunun %95'ini geçmezse "seçim kenarı yok".
2. SPY: beta düzeltilmiş alfa.
3. Varyant ↔ taban: günlük getiri farkı, 21 günlük blok bootstrap.

## Varyantlar ve eşikler (sabit)
| Aile | Kod | Tanım |
|---|---|---|
| Sinyal | STG2 | Önceki gün kapanış > SMA50 > SMA150 > SMA200, SMA200 20 gün öncekinden yüksek (BIST #308) |
| Sinyal | SKER | Aday sırası: 20 günlük verimlilik oranı (BIST SKER) |
| Sinyal | KES15 | 52H yakınlık + 12-1 momentum bileşik sırasında ilk %15 (BIST #304) |
| Sinyal | RSI63 | RSI ≥ 63 ise alma (BIST geç giriş süzgeci) |
| Sinyal | RR3 | Hedef 7,5 ATR, R:R 3 (BIST RR3) |
| Sinyal | SEK | 60 günlük getirisi medyan üstü sektör önce (BIST sektör önceliği) |
| Sinyal | BE1 | Zirve +1R olunca stop girişe, ertesi günden itibaren (BIST BE1) |
| Sinyal | UZ8 | 20 günlük ortalamanın > %8 üstündeyse alma (BIST UZ8) |
| Sinyal | Z52 | 52 hafta zirvesine %5'ten yakın hisseler de aday |
| Risk | GARCH | Boyut çarpanı = %2,5 ÷ GARCH günlük σ, 0,5–1,5 (BIST #301) |
| Risk | FREN | Hesap zirveden −%10 → boyut ½, −%15 → ¼ |
| Risk | REJ | SPY < 50 günlük ort. ya da VIX > 25 → boyut ½ |
| Risk | ISI | Açık toplam risk (stopa kadar) ≤ hesabın %6'sı |
| Risk | POS5 | Tek pozisyon ≤ %5 |

- **Sinyal geçer:** BH (%10) ∧ değişen işlem ≥ 30 ∧ 3 dönemin 3'ü aynı yön ∧ yılların ≥ %60'ı tabandan iyi ∧ en kötü düşüş ≤ taban + 3 puan.
- **Risk geçer:** Sharpe farkı BH (%10) ∧ yılların ≥ %60'ında Sharpe daha iyi ∧ en kötü düşüş tabandan ≥ %10 (göreli) küçük ∧ yıllık getiri kaybı ≤ %20 (göreli).
- Ölçülemeyen = geçmedi. Parametre sonuçtan sonra değişirse yeni ad + yeni deneme.

## Sınırlar
- O gün S&P listesi yalnız büyük şirketleri kapsar; canlı evren 3000 hisse. Verisi olmayan batık hisseler eksik kalır (kapsama raporda).
- Canlı tarama gün içi çalışır ve kalite/sektör sırası ekler (`rankEdge`); burada kapanış verisi ve canlı `quality` (momentum) sırası var.
- Temettü ve nakit faizi dahil değil.
- Fiyatlar bölünmeye göre düzeltilmiş: bugünün büyük kazananları geçmişte $10 altında görünür. Hunide "fiyat ≥ 10" satırı bu yüzden yorumlanmaz.
- Kod, küçük bir örneklemde (111 + 57 hisse) çalışıyor mu diye denendi ve o çıktı görüldü; tanım ve eşikler ondan sonra DEĞİŞMEDİ.

## SONUÇ · 2026-12-16 · koşu 49882521221 · commit 23d6377 (eşikler değişmedi)
Veri: S&P üyeliği 719 hisse, fiyatı bulunan 585 (eksik 134 → sonuç hâlâ biraz iyimser olabilir).

| | Yıllık | Sharpe | En kötü düşüş |
|---|---|---|---|
| Taban (o gün S&P) | +%5,2 | 0,34 | −%38,6 |
| Rastgele portföy ort. (200) | +%6,1 | 0,47 | −%28,4 |
| SPY | +%12,1 | 0,72 | −%34,1 |
| Taban (bugünün evreni, karar değil) | +%24,5 | 0,91 | −%40,0 |

- Seçim kenarı KANITLANMADI: taban getiride rastgelenin %34'lük, Sharpe'ta %21'lik diliminde.
- 14 varyantın 14'ü kapıdan geçmedi (STG2, SKER, KES15, RSI63, RR3, SEK, BE1, UZ8, Z52, GARCH, FREN, REJ, ISI, POS5).
- Eşiğe en yakın ISI (açık risk ≤ %6): düşüş −%24,8, yıllık +%5,7; p 0,287, yıl 5/10 → geçmedi.
- Huni: "hacimli şok yok" ve "zirveye %5+ uzak" işe yarıyor; momentum süzgeci fark yaratmıyor.
- Canlıyla uyum sağlanmadı: son bir ayda simülatör 6 kapanan işlem ort +%3,1; canlı kayıt zararda. Evren farkı (500 ↔ 3000) olası neden, doğrulanmadı.
