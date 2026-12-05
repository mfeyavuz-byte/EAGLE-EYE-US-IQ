---
name: bist-esitle
description: BIST projesi (~/Desktop/bist-bot) ile ABD projesi (abd-bot) arasında özellik taşıma — "BIST'teki gibi yap", "bist tarafından ne alabiliriz", "aynısını ABD'ye de yap". Dev dosyaları baştan okumadan eşdeğer yeri bulur.
---
Eşdeğerler (BIST → ABD):
- standalone/index.html (sıkıştırılmış React uygulaması) + standalone/bot.html (site) → panel/index.html (tek site/PWA)
- standalone/sw.js (CACHE feysbot-vN + window.__BUILD) → panel/sw.js (eagle-us-panel-vN = SITE_V)
- bot/run.mjs (tarama+paper+Telegram, trade.yml 30 sn yoklama) → bot/run.mjs + cmd.mjs + fast.mjs + idx15.mjs (scan.yml zinciri)
- tools/check.mjs · tools/smoke.mjs · tools/sw.test.mjs · check.yml → aynı adlar (ABD: sw testi test/sw.test.mjs)
- PROJECT.md (BIST notları) → .claude/skills/proje-hafizasi
- .claude/skills/kod-inceleme → aynı ad
Yöntem: `cd ~/Desktop/bist-bot && git log --oneline -30` → ilgili commit `git show <id> --stat` → yalnız ilgili diff'i oku (`git show <id> -- <dosya> | grep '^+'`). PROJECT.md'de `grep -n "<anahtar>"`. 326 KB'lık index.html'i asla tamamen okuma.
Taşınmış: sağlık, hızlı tarama, lig, ısı haritası, ⭐→bot, bildirim teşhisi, ✈️ Telegram, kalıcı bildirim açma, check/smoke/Kontrol. Taşınmamış (kullanıcıya sor): 90 dk mesaj toplama (qMsg/flushQ), hesaplayıcı (ABD: yalnız opsiyon ALIM K/Z), Elliott/uyumsuzluk (önce ölç), ana sayfa listesi.
ABD kuralları geçerli: opsiyon yalnız alım, ölç-sonra-aç, raw gist, eşitlik testi.
