---
name: istek-denetimi
description: EAGLE EYE US IQ — "bugünkü komutlarım yapıldı mı", "son N komutum eksiksiz mi", "eksik iş var mı" sorularında (kısa kod id). Konuşmayı taramadan oturum kaydından istekleri çıkarır, istek defteriyle eşleştirir.
---
0. ÖNCE `node tools/istek.mjs rapor --hepsi --test` → defterdeki her istek: kabul ölçütü · commit (origin + canlı sürüm) · test adı (koşar) · canlı alan. ✅ yalnız hepsi tamamsa. ⚠ eksik olanı adıyla söyle, aynı turda tamamla.
1. Defter dışında kalmış (sessizce düşmüş) istekleri bul: `python3 tools/istekler.py` (bugün, İstanbul saati) · `… dün` · `… 2026-12-06` · `… son 17` → numaralı istek listesi (yapıştırmalar kısaltılmış).
2. Her isteği maddelere böl → `.claude/istek/defter.jsonl` + `.claude/skills/oneri/ISTEKLER.md` ile eşleştir; deftere hiç girmemiş istek = ❌ → `istek.mjs ekle` ile ekle (✅ / ⚠️ bilinçli farklı / ⏳ kullanıcıda / ❌ eksik). Kuşkulu maddede tek grep ile kodda doğrula (ör. `grep -n "IX_R" panel/index.html`).
3. ❌ varsa aynı turda tamamla (is-plani), sonra yayinla. Rapor: ✅ satırları gruplu tek liste · ⚠️ ve ⏳ ayrı · ❌ → yapılan iş.
4. Yapıştırılan uzun içerik (video/transkript) istenen işe göre: öneri istendiyse öneri verildi mi; kurulum istendiyse kod var mı.
Not: kayıtlar `~/.claude/projects/<proje>/` altında; dosya yolu araçta hesaplanır, depoya kişisel veri yazılmaz.
