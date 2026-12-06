---
name: paper-denetim
description: EAGLE EYE US IQ Alpaca paper (sanal) hesap denetimi — "paper kötü gidiyor", "neden kaybetti", "nakit eksi", "emir gitmedi" sorularında. Üç model aynı hesapta.
---
Modeller (tek Alpaca paper hesabı): Hisse AL `bot/paper.mjs` · Model 10 `bot/aimpaper.mjs` · opsiyon `bot/optpaper.mjs`. Her alım `freeCash()` ile sınırlı (nakit · nakit temelli alım gücü · brüt tavan PAPER_GROSS 0.9 — bekleyen emir dahil) — nakit eksiyse yeni alım yok, mevcut pozisyonlar kendi stop/vadesiyle çözülür.
Sosnoff katmanı: `scaleTier` (Hisse AL son 100 sonuç → kademe ×0.5/×1/×1.5, risk çarpanı) · `perfMetrics` (günlük varlık → faiz üstü, Sharpe, Sortino, düşüş, ROC; st.paperM günde bir) · `mechOk` mekanik uyum (dolum fikir fiyatına ≤ %1) → market.paper.m/mu/tier + /portfoy.
Hızlı teşhis:
1. Site Portföy → Paper kartı (hesap değeri, nakit, açık pozisyonlar; paper rakamları gösterilebilir — gerçek hesap DEĞİL).
2. Kayıp kaynağı ayrımı: kısa vadeli opsiyonlarda theta erimesi (vade < 10 gün, OTM) · stop'suz tutulan spot · marjin. Pozisyon başına giriş/şimdi/vade tablosu çıkar.
3. Kural sorunu ise `opsiyon-motoru` / `olc-sonra-ac`; uygulama hatası ise ilgili paper dosyası (emir tipi, miktar, nakit, saat kapısı).
Rapor: 3–5 satır — ne kaybettirdi (sayıyla), neden, tek düzeltme önerisi. Kullanıcının gerçek hesabı/pozisyonu (/hesap, /aldim) panele yazılmaz.
