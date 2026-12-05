# AGENTS.md — bu depoda kod yazan HER yapay zekâ / geliştirici için zorunlu kurallar

Proje: EAGLE EYE: US IQ — ABD hisse + opsiyon botu (GitHub Actions döngüsü) + PWA sitesi (GitHub Pages). Ayrıntılı harita: `PROJECT.md`.

## Değişmezler (bozan değişiklik kabul edilmez)
1. Opsiyon yalnız ALIM: uzun CALL / uzun PUT. Opsiyon satışı, yazma, kredi spread, açığa satış önerisi YOK (`OPT_LONG_ONLY`).
2. Önce ölç, sonra aç: yeni sinyal canlıya ancak walk-forward (öğrenme/test ayrımı, maliyet sonrası pozitif) geçince girer; geçmeyen "ℹ bilgi" etiketiyle gider.
3. Site = Telegram eşitliği: `sendTG(text, { panel: "tür" })` ile giden her tür sitede `LAB` + `block(feed, "tür", …)` ile görünür; `PUSH_CATS` = `NCATS`. `test/parity.test.mjs`.
4. Gizlilik: depo HERKESE AÇIK. Token/anahtar/abonelik uç noktası/hesap büyüklüğü/pozisyon (Alpaca paper hariç) koda, gist'e, panele yazılmaz. Kullanıcı e-postası hiçbir dış isteğe girmez.
5. Sabitler: 3000 hisse evreni kuralları, `spot/tape.json` (104), açılış öncesi saatleri (07:30–09:29 NY), 15 dk plan (09:45–15:45 NY), site açık tema.
6. Site sürümü: `SITE_V` (panel/index.html) = `panel/sw.js` önbellek adı = `panel/version.json` — her site değişikliğinde üçü birlikte artar.
7. Push sonrası döngü kendini yeniler (scan.yml push yolları + 2 dk HEAD denetimi) — bozma.
8. Site ve kontroller veriyi raw gist URL'lerinden okur; api.github.com yalnız bot (token'lı).
9. Çekirdek özellik sorulmadan kaldırılmaz.
10. Yayın şifresi: `panel.json`, `scan.json`, `fund.json` açık gist'e `bot/seal.mjs` ile (PANEL_KEY varsa) şifreli gider; gist'e yazan/okuyan her kod `publishPanel`/`loadPanel`/`unseal` kullanır, düz yazmaz. Site `openData` ile çözer. Anahtar hiçbir dosyaya yazılmaz. Site arama motoruna kapalı (noindex).

## Değişiklikten sonra (hepsi geçmeden commit yok)
```bash
node tools/check.mjs        # sözdizimi · sürüm eşitliği · satır ortası // tuzağı · sır taraması
npm test                    # eşitlik, web push, sw, motor testleri
JSDOM_DIR=<jsdom@24> node tools/smoke.mjs   # site gerçek veriyle
```
GitHub'da "Kontrol (her push)" iş akışı aynısını koşar; kırmızı = düzelt.
Commit için tek komut: `tools/yayinla.sh "başlık" ["PROJECT.md notu"]` (sürüm artırır, hepsini koşar, düşerse commit atmaz; push'u kullanıcı yapar).

## Yazım kuralları
- Satır ORTASINA `//` yorumu koyma (arkasındaki kodu yutar). Yorum satır sonunda ya da ayrı satırda.
- Yeni `st.*` alanı eklemeden önce `grep -n "st\.<ad>"` (çakışma). Diziler `slice(-N)` ile sınırlı.
- Stop/hedef yönü: AL için stop < fiyat < hedef (`badStop` koruması).
- Paper emirleri nakit sınırını aşmaz (marjin yok).
- Metinler kısa Türkçe, yasal uyarı yok.
