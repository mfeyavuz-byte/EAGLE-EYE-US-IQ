---
name: site-duzenle
description: EAGLE EYE US IQ sitesi (panel/index.html, tek dosya, büyük) ve bot/run.mjs gibi dev dosyalarda az token'lı güvenli düzenleme. Dosyayı baştan okuma; grep ile yeri bul, tools/rep.py ile birebir değiştir (eşleşme sayısı tutmazsa yazmaz).
---

1. Bul (az çıktı): `grep -n "ARANAN" panel/index.html | cut -c1-160 | head` → `sed -n a,bp panel/index.html`.
2. Değiştir (beklenen eşleşme sayısı tutmazsa dosyaya dokunmaz; satır ortası `//` uyarısı verir):
```bash
python3 tools/rep.py panel/index.html 1 <<'X'
ESKİ METİN
===>
YENİ METİN
X
```
Site kuralları:
- Bölümler `<!--§anahtar-->` işaretleriyle; iç sekmeler `dseg(g, parts)` (seçim `localStorage "seg_"+g`).
- Yeni mesaj türü: `LAB` + `block(feed,"tür",…)` + bildirimse `NCATS` (= bot `PUSH_CATS`) → `test/parity.test.mjs`.
- Dakikalık yeniden çizim açık içeriği silmesin: kullanıcı girdisi globalde (`PUSH_OUT` örneği), `ts` aynıysa çizme.
- Grafik verisi: `histOf`/`intraOf` önce `hrefReady()`. Saatler cihaz saatiyle.
- Yerel değişken adlarını benzersiz seç (TDZ/gölgeleme). Açık tema; koyu tema yok.
- Veri yalnız raw gist URL'lerinden; api.github.com yok.
- Bitince sürümü elle artırma — `yayinla` artırır. Görünüm kontrolü: `telefon-onizleme`.
