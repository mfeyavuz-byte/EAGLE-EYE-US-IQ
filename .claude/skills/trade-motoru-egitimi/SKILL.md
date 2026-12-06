---
name: trade-motoru-egitimi
description: EAGLE EYE US IQ trade motoru eğitimi kuralları (12 kural: uzama, yeniden giriş, gap down, bilanço yakın, dağıtım günü, yeni siparişler, RS, swing profili, HA + UT Bot, fincan-kulp, kademeli kâr, sayı denetçisi) — /egitim, kısa kod eg. Başlık her yerde "Trade Motoru Eğitimi Kuralları" ("video" deme).
---
Değişmez: yalnız hisse ALIMI (uzun) · kural fikri SİLMEZ · önce etiket + karne, sonra canlı (vkLive: ≥ 20 + 20 sonuç, ≥ 0.5 puan fark, plasebo %95 + 3 dönem — gate.mjs) · olumsuz kural ℹ️ not, olumlu ✅ not.
Harita (tek dosya, saf fonksiyonlar): `bot/video.mjs`
- `VK` eşikler · `VK_RULES` 16 etiket (+ squeeze, onay2 2 kapanış, stoch20 Yavaş Stokastik destekte, yatay SMA200 [olumsuz], korku VIX dönüşü — vix satırları `vkBarTags` 4. parametre) (site `VKL` birebir — test/video.test.mjs) · `VK_NEG` uyarı kuralları.
- Giriş anı `vkEntryTags` (bilonce, yenigiris, rs80, swing, pmi) → portfolio.mjs `tb` · mum `vkBarTags` (uzama, gapdown, dagitim, utha, fincan; girişin kapanışına kadar, ileriye bakmaz) → sonuçlandırma döngüsü (`t.vb`).
- `scaleOut` kademeli kâr gölgesi → `t.ret2` · `vkSplit`/`vkLive` → market.vk { split, so, live, reg } · `vkNote` → Hisse AL satırı `vkN` · `fmtVkKarne` → /egitim.
- Gölge çıkışlar `shadowExits` (25 iş günü dolunca bir kez, `t.sx`): r3 hedef 3R · gs gap dibi stop · mh MACD zayıflama → `vkSplit.sx` · güven kalibrasyonu `confCalib` (Hisse AL `conf`, vkbf `calib`) → market.calib · elenen opsiyon fikri `elenSum` (st.elen) → market.elen.
- RS + swing: run.mjs `scanPublishStep` (`rsScore`/`rsRank`/`swingProfile`) → scan satırı `rs` + bayrak W + RUNNER_TEMP eagle_rs.json · dağıtım günü `st.vkReg` (günde bir, `st.vkRegD`) · yeni siparişler `ordersStep` (FRED AMTMNO) · sayı denetçisi `numAudit` → fast.mjs `snap.audit`.
Site: Backtest "🎓 Trade Motoru Eğitimi Kuralları" · Tara çipleri Swing profili / RS ≥ 80 · Sistem sağlığı "Sayı denetimi".
Yeni kural: VK_RULES + site VKL + etiket fonksiyonu + test; canlıya ASLA elle alma (olc-sonra-ac "Canlıya alma" bölümüıcıya sorar).
Kontrol: `node --test test/video.test.mjs` · canlı `node tools/live.mjs` (Eğitim kuralları satırı).
