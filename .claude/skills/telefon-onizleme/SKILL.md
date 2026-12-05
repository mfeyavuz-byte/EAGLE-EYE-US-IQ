---
name: telefon-onizleme
description: EAGLE EYE US IQ sitesini telefon boyutunda açıp ekran görüntüsüyle göstermek/doğrulamak — "telefonda nasıl görünüyor", "appte görünmüyor", "tasarımı kontrol et".
---
1. Yerel değişiklik: `node .claude/hooks/pv.mjs <scratchpad>` (tek komut: kopya + sunucu + launch.json) → `preview_start {name:"panel-preview"}` (çalışıyorsa preview_stop + start) → `navigate http://localhost:8766/?g=96ad8dc821abd7e50c12ececfba5f8f9&o=mfeyavuz-byte` (gerçek veri; `?g` olmadan "kurulum yok"). Canlı site: `preview_start {url:"https://mfeyavuz-byte.github.io/EAGLE-EYE-US-IQ/"}`.
2. Tek `browser_batch`: `resize_window mobile` → navigate → `wait 4` → `javascript_tool` ile sekme/iç sekme tıkla + hedefe `scrollIntoView` → `computer zoom` (yalnız ilgili bölge, scale ≤ 0.7). Sekme: `document.querySelector('nav button[data-s=market]').click()`; iç sekme `#market .dseg button`.
3. Metin doğrulamada ekran görüntüsü yerine `get_page_text` / `read_page`. Hata: `read_console_messages {onlyErrors: true}`. Seans durumu taklidi: `usState(new Date("…Z"))`.
4. Bitince `resize_window {preset: "desktop"}`. iOS'a özgü (ana ekran PWA, bildirim izni, Telegram Mini App) burada doğrulanamaz — raporda söyle.
