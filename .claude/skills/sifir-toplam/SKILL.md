---
name: sifir-toplam
description: EAGLE EYE US IQ sıfır toplam katmanı (options/zerosum.mjs) — "sıfır toplam", "karşı taraf / piyasa yapıcı", VRP / pahalı oynaklık, spread / kayma, stop avı, GEX / gamma rejimi, pin, kalabalık / put-call / çarpıklık, bilinçli ↔ kumar hacmi, Kelly boyutu, sinyal aşınması, 09:45 açılış penceresi, haber kovalamaca, /sifir isteklerinde. Yalnız ALIM; önce ölç sonra aç.
---
**Değişmez:** yalnız uzun CALL / PUT. Kural fikri SİLMEZ (spread hariç) → "ℹ️ bilgi" + geri sıra. Yeni kural = önce etiket + karne, sonra canlı.

Harita (tek dosya, saf fonksiyonlar): `options/zerosum.mjs`
- `ZS` eşikler · `ZS_RULES` 19 etiket (+ orb · 4 kaynak PUT tarafı: ada dönüşü, direnc200 düşen 200g altında PUT, sqzrisk açığa satış ≥ %20 PUT'ta olumsuz, yakit CALL'da olumlu, vixdon korku dönüşünde CALL — `zsBars` günlük mum + `qualityStats.si` önbellek st.siC; call skew = kalaba, implied move = bil zaten var) (site `ZSL` ile birebir — test/zerosum.test.mjs denetler) · `ZS_ALWAYS` = spread (kesinti, baştan canlı).
- `zsTags(fikir, ctx)` → etiketler · `zsSplit(kitap)` etiketli↔etiketsiz · `zsLive(split, gap)` (≥ 20 + 20 örnek, ≥ 5 puan / 0.2R fark) · `zsApply` · `fmtZs` · `fmtZsKarne` (/sifir).
- Bağlam `zsCtx(readMarket())`: idxp.SPY/QQQ { gs gamma rejimi, pc, skew, pinK, pinDte } (bot/idx15.mjs `idxPanel` → `gexRegime`, `chainStats`) · news (bot/headlines.mjs) · zs.decay.
Bağlantılar:
1 vrp → run.mjs `pickOpt` (IV/HV ≥ 1.4 ve kural canlı → ITM Δ0.7) · ITM gölge türü her fikirde ölçülür (`VARS.ITM`).
2 spread → portfolio.mjs `oi` (> %8 kontrat yok) · fast.mjs (fikir yok) · kayma `paperFill` → `e.slip` → karne `OK.slip`.
3 av → fast.mjs `huntStop` (1 dk ATR, önceki gün tepe/dip `st.lv`, yuvarlak sayı) · `avLv/avStop` kayıtlı.
4 gex · 7 kalaba · 9 pin · 11 acilis · 12 haber → `zsTags` (fast.mjs + optBest).
5 bil → earnings.mjs `straddleEdge` (medyan) · 6 kumar → optflow.mjs `flowKind` (`fk`) → "Hacim" karnesi etiketli.
8 Kelly → `kellyFrac(ok.src[k])` (¼, tavan %5, yüzde — kontrat adedi panelde YOK) · 10 aşınma → `decayW` (yarı/yarı) → ctx.decay.
Yayın: portfolio.mjs `zsPub` → `MK.zs { live, split, fsplit, decay, kel, log }` · günlük GEX/PC/çarpıklık günlüğü `st.zsLog` (15:30 NY sonrası).
Site: Opsiyon satırında ♟ etiketleri + Kelly + ℹ️ bilgi · Backtest "♟ Sıfır toplam kuralları" · hacim satırında ♟ bilinçli/kumar. Telegram: /sifir, /opsiyonlar.
Kontrol: `node --test test/zerosum.test.mjs` · `node tools/check.mjs` (yalnız ALIM taraması) · canlı: `node tools/live.mjs`.
Yeni kural eklerken: ZS_RULES + site ZSL + zsTags + test; canlıya ASLA elle alma (zsLive karar verir).
