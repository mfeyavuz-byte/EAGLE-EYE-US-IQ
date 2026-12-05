---
name: telegram
description: EAGLE EYE US IQ Telegram tarafı — mesaj düzeni/şablonu, komut ekleme/değiştirme, menü düğmesi (Mini App: site Telegram içinde açılır). "komut ekle", "mesaj çok uzun", "telegramda şöyle görünsün", "iPhone'da uygulama" isteklerinde.
---
**Mesaj düzeni:** ilk satır emoji + BÜYÜK başlık + sembol/fiyat; sonra en çok 4–6 kısa satır (seviye · hedef · stop · neden); yasal uyarı yok; "ℹ bilgi" = ölçülmemiş. Aynı metin sitede (`panel: "tür"` → LAB + block). 3900 karakter parçalama `chunks`.
**Komut:** kişisel → run.mjs `userCommand`; genel → `handleCommands`; hızlı cevap cmd.mjs (~20 sn). HELP listesine satır + `DRY_RUN=1 TG_FAKE_CMDS="/komut" node bot/cmd.mjs` ile dene. Kişisel veri (/hesap, /aldim) panele/gist'e açık yazılmaz.
**Mini App:** `setMenuApp(PANEL_URL)` (telegram.mjs) her kod sürümünde bir kez (`st.menuApp`) → sohbetteki "📊 Panel" düğmesi siteyi Telegram içinde açar. Web push Telegram içinde çalışmaz → bildirim için site ayrıca ana ekrana eklenmeli ya da Telegram mesajı yeter.
Mevcut komutlar: `grep -o '"/[a-zçğıöşü]*' bot/cmd.mjs bot/run.mjs | sort -u`.
