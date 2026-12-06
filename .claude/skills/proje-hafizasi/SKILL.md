---
name: proje-hafizasi
description: EAGLE EYE US IQ proje haritası — bir özelliğin hangi dosyada/değişkende olduğunu dosya keşfi yapmadan bulmak için her kod işine başlarken oku (token tasarrufu).
---
- Dosya → görev: `HARITA.md` (bu klasörde). Yenile: `for f in bot/*.mjs spot/*.mjs options/*.mjs research/*.mjs core/*.mjs data/*.mjs universe/*.mjs tools/*.mjs; do echo "- $f — $(grep -m1 '^//' $f | cut -c4-140)"; done`
- Döngü: scan.yml zinciri → run.mjs (10 dk, tarama+komut) → idx15.mjs (15 dk plan) → cmd.mjs (~20 sn komut, `commandsOnly`); fast.mjs arka planda 30 sn (ani hareket, panel yayını `buildSnapshot`). Paylaşım RUNNER_TEMP: eagle_market/push/signals/health/bars/fav/tgoff.json.
- Durum: özel gist (STATE_FILE: st.*) — st.optKarne (opsiyon karnesi), st.optBook (eski motor), st.tradeBook, st.aim (Model 10), st.pushSubs/vapid, st.fav, st.prefs (prefs.mjs anahtarları). Yayın: açık gist 96ad8dc… panel.json (feed, market, health, push, tape), scan.json, histref.json; grafik gist 1840a84… h_XX/ii_XX.
- Mesaj: `sendTG(text, { panel: "tür" })` → panelRecord + pushPhone (PUSH_CATS) + pushFav (⭐). Site: LAB etiketi + `block(feed, "tür", …)`; bildirim kutusu NCATS.
- Site (panel/index.html): sekmeler hisse(scan/stocks)·opsiyon·port(pAim/pTrade/pPaper)·market·backtest; rotalar #/h/SYM, #/n; `render(p)` 60 sn; SITE_V = sw sürümü.
- Komut ekleme: run.mjs `userCommand` (kişisel) ya da `handleCommands` zinciri; HELP listesine satır.
- Araştırma: research/*.mjs + .github/workflows/*-research.yml + bot/checksetups.mjs STALE bayrağı.
- Kurallar ve kontrol: `kod-inceleme` becerisi.
- **Büyük dosya anahattı** (okumadan önce, tek komut): `grep -nE '^(export )?(async )?function |<!--§|^// ----' bot/run.mjs | cut -c1-90` (aynısı bot/fast.mjs, panel/index.html). Satır numarasıyla `sed -n a,bp` oku.
- **Trade motoru eğitimi kuralları (12-06, başlık böyle; "video" deme):** `bot/video.mjs` (VK, VK_RULES ↔ site VKL, etiket `vkEntryTags`/`vkBarTags`, `scaleOut`, `vkSplit`/`vkLive`/`vkNote`, `numAudit`) · bağlantı: portfolio.mjs `tb` + sonuçlandırma döngüsü + `vk` yayını · run.mjs tarama `rs`/W, Hisse AL notu `vkN`, `/egitim`, `ordersStep`, `ixhStep` · fast.mjs `snap.audit` · site Backtest "🎓 Trade Motoru Eğitimi Kuralları", Tara çipleri Swing/RS ≥ 80, endeks aralıkları `IX_R` + `ixhGet`.
- **Canlıya alma (12-06):** `bot/kural.mjs` (RULE_LBL, freshLive → st.liveSeen, ruleOff/dropOff → st.ruleOff, ruleCmd) · portfolio.mjs zsRaw/vkRaw → bildirim `panel:"kural"` · zsPub/vkPub `off` → site ⛔ · run.mjs `/kural`.
- **Yeni veri/özellik yerleri (12-06):** haber `bot/headlines.mjs` → market.news; terminal `bot/terminal.mjs` (IXQ, X10, COMMOD, EMTIA_FILE); Greek `optGreeks` (optbest.mjs); site `liveDay`, `scanFetch`, `usState`, `secVal`; emtia ölçümü `research/emtia.mjs`.
- Kardeş depolar: `~/Desktop/bist-bot` (bistIQ) · `~/Desktop/kriptopara-bot` (kriptoIQ, 2026-12-06'da buradan taşındı — kripto işi orada yapılır).
