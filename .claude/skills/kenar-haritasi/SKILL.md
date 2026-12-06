---
name: kenar-haritasi
description: EAGLE EYE US IQ kenar haritası — "para nerede kazanılıyor / kaybediliyor", "hangi kaynak/kural işe yarıyor", "en iyi ve en kötü fikir türleri", "neyi kapatmalıyız" (kısa kod kh). Tek komut, yalnız yayın verisi.
---
1. `node tools/kenar.mjs` — lig (hisse · opsiyon · R), opsiyon vadesi/IV kovası, sıfır toplam + eğitim kuralı kenarları (plasebo, 3 dönem), endeks sinyali ↔ pasif. Kazandıran üstte.
2. Oku: n < 20 = "küçük örnek" → karar YOK, yalnız izle. Kural kenarı = etiketli − etiketsiz (olumsuz kuralda ters). ✅ = canlı.
3. Rapor (en çok 6 satır): en güçlü 2 kenar · en kötü 2 kayıp · 1 karar önerisi (kapat/izle/ölç). Kaldırma önerme: "temkinli ol ama kaldırma" → kötü tür `paused`/ℹ bilgi.
4. Kayıp türün nedeni için → `kar-atfi` (katkı) ve `uzlastir` (canlı ↔ geriye dönük). Yeni kural fikri → `etiket-kurali`.
