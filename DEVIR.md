# Devir notu (2026-12-21, son build #107)

**Çalışma:** bot GitHub Actions'ta kendi kendine çalışır (`scan.yml`), Mac kapalı olabilir. Site `panel/index.html`, veri site gist'inde `panel.json`.

**Tek kontrol:** `node tools/live.mjs --istek`

**Paper kuralları (yalnız opsiyon ALIMI)**
- Hacim önce: kendi payı hesabın %3'ü (`HACIM_PAY`). Diğer kaynak ancak ≥ 10 gerçek sonuç ve artı ortalamayla alır, yoksa yalnız karnede ölçülür.
- Çıkış: stop/hedef hızlı döngüde (~30 sn, iki okuma) · süre dolunca aynı seansın son 45 dakikasında · vade günü kapanışa 90 dakika kala.
- Hisse AL freni: canlı sonuç geçmişten anlamlı kötüyse paper alımı durur, sinyaller sürer.

| Kendiliğinden gelen | Ne zaman |
|---|---|
| ⚖️ Haftalık hakem (iki bot) | Cuma kapanış sonrası haftalık özetin içinde |
| 🔧 Bakım gerekiyor | Pazartesi seansta, yalnız eskiyen bir şey varsa |
| 🧪 Hacim uç testi, 🎯 stop kalitesi, 💼 Param Nerede | Sitede |

**Elle yapılacaklar**
- GitHub Secrets: `PANEL_KEY`, `FINNHUB_KEY`
- 2028 NYSE tatilleri: `panel/index.html` `NYSE_OFF` ve `bot/hakem.mjs` `TAKVIM_SON`
- Hacim payını büyütmek: uç testi "bağlı değil" derse, kullanıcı onayıyla `PAPER_HACIM_PAY`

**Yeni iş:** `node tools/istek.mjs ekle …` → `ISTEK=<no> tools/yayinla.sh "mesaj"` → `git push`.
