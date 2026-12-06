---
name: kar-atfi
description: EAGLE EYE US IQ kâr atfı — "kâr nereden geliyor", "hangi vade/kaynak para kaybettiriyor", "nakitte dursam daha mı iyiydi", "portföy neden düştü" (kısa kod ka). Tek komut, yalnız yayın verisi.
---
1. `node tools/karne.mjs` — katkı = işlem × ortalama; hisse vadeleri, hisse kaynakları, opsiyon vadeleri/kaynakları, gün içi R, Alpaca sanal hesap (kaldıraç uyarısı).
2. 🔴 "nakitten kötü" = ortalama < 0. ≥ 20 örnekli 🔴 → öneri: o tür `paused` (otomatik durdurma) ya da ℹ bilgi; < 20 → izle. Silme önerme.
3. Paper'da nakit eksi / kaldıraç → `paper-denetim`. Opsiyon türü kaybı → `opsiyon-motoru`. Kural kaynaklı mı → `kenar-haritasi`.
4. Rapor en çok 5 satır: toplam katkıyı taşıyan 2 kova · nakitten kötü kovalar · tek öneri.
