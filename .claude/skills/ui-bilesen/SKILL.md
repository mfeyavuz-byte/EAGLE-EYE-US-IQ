---
name: ui-bilesen
description: EAGLE EYE US IQ site/uygulama arayüz kalıpları — yeni kart, liste, iç sekme, rozet, grafik, terminal/değerleme ekranı eklerken tek stil için. Sade, şık, açık tema.
---
Kalıplar (panel/index.html, `site-duzenle` ile düzenle):
- Bölüm: `<h2>Başlık</h2>` + `<div class="card">…</div>`; boş: `<div class="empty">ne zaman dolar</div>`; not: `<p class="note">`.
- Satır: `<div class="row" style="grid-template-columns:minmax(0,1fr) auto auto">`; alt yazı `<span class="sub">`; renk `C` (yeşil/yukarı) `P` (kırmızı/aşağı); rozet `<span class="tg">`.
- İstatistik ızgarası: `<div class="stats">${stat(k, v)}…</div>`; çubuk: `.bar` + `.track`.
- İç sekme: Piyasa'da `<!--§anahtar-->` işareti + NM adı; diğerlerinde `dseg(g, [[k, etiket, html]])`; sabit bölüm `.seg[data-g]`.
- Sembol bağlantısı `<a class="sym-l" href="#/h/SYM">`; rota `#/h/` hisse, `#/i/` endeks, `#/n` bildirim.
- Grafik `drawChart(box, head, pts, days, {intra, base, levels, nocur})`; saatler cihaz saatiyle; günlük grafikte bugün `liveDay`.
- Değerleme: `secVal(sym)` sektör içi yüzdelik (fund.json + SCAN sec).
Kurallar: sayılar `tnum`; telefon 375 px'de taşmasın (`telefon-onizleme`); koyu tema yok; yerel değişken adları benzersiz; dakikalık yeniden çizim açık durumu silmesin.
