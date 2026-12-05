---
name: hata-gunlugu
description: EAGLE EYE US IQ'da bir hata düzeltildiğinde (her "fix", "bozuk", "çalışmıyor" düzeltmesinden sonra) kökü tek satırla kod-inceleme kontrol listesine ve PROJECT.md'ye ekle — aynı hata bir daha yapılmasın.
---
Düzeltme commit'inden ÖNCE:
1. Kök neden tek cümle (belirti değil): ör. "geçmiş haftalık yazılıyordu, grafik tarama dosyası inmeden açılınca eski kalıyordu".
2. `.claude/skills/kod-inceleme/SKILL.md` §2 listesine `- **Kısa ad**: kök → koruma (dosya/fonksiyon)` satırı (varsa güncelle, kopya ekleme).
3. Mümkünse koruma: test (`test/*.test.mjs`) ya da `tools/check.mjs` kuralı — elle hatırlamaya bırakma.
4. `tools/yayinla.sh "…" "…"` notuna kökü yaz (PROJECT.md günlüğüne düşer).
