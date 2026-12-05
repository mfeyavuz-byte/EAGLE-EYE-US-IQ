---
name: opsiyon-motoru
description: EAGLE EYE US IQ opsiyon motoru (yalnız ALIM) — opsiyon fikri, vade/strike seçimi, stop/hedef, Greek'ler, piyango filtresi, opsiyon karnesi, ani hareket (fast) fikirleri üzerinde çalışırken ya da "opsiyon fikirleri kötü", "stop çok yakın", "neden bu kontrat" sorularında kullan.
---
**Değişmez:** yalnız uzun CALL / uzun PUT. Satış, yazma, kredi spread YOK.
Harita:
- Seçim/sıralama `bot/optbest.mjs` (vade kolları intra/idx/swing/long, sektör başına 2, `learnAdj` kendi karnesi, `optGreeks` Δ/Θ).
- Zincir + Greek `options/chain.mjs`, `options/bs.mjs`; IV rank `options/ivhist.mjs`; piyango `isLottery` (optbook.mjs).
- Karne `bot/optbook.mjs` (opsiyon üzerinden sonuç, theta dahil) → `st.optKarne`; izleme `optwatch.mjs`.
- Ani hareket `bot/fast.mjs` (stop = patlamanın tamamı + σ·√15 gürültü) · koruyucu `guard.mjs` (son 10 fikir zarardaysa tür durur, sonra küçük adetle deneme) · eşik `tune.mjs` (≥40 sonuçta σ eşiği sıkılaşır).
Kontrol sırası (az token):
1. Karne: `node tools/live.mjs` + site Backtest → strateji ligi (`league.mjs`), haftalık karar (`verdict.mjs`).
2. Sorun türü → yer: stop/hedef `fast.mjs`/`exits.mjs`; seçim `optbest.mjs`; kontrat `chain.mjs`; sonuç ölçümü `optbook.mjs`.
3. Kural değişikliği = önce ölç (`olc-sonra-ac`). Opsiyon geçmişi ücretsiz yok → spot sinyal + BS ile ölç, gerçek zincir "bilgi".
Tuzaklar: AL için stop < fiyat < hedef (`badStop`); 0DTE/piyango önerme; opsiyon yalnız 09:30–16:00 ET; paper nakit sınırı (`optpaper.mjs`).
