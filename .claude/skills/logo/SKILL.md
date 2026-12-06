---
name: logo
description: EAGLE EYE US IQ hisse/şirket logoları — "logo yok / yanlış / görünmüyor", "tüm hisselere logo", yeni listeye logo ekleme, logo kapsamı. Uygulama simgesi (kartallı logo) DEĞİL — o 🔒 kilitli.
---
**Ayrım:** bu skill HİSSE logoları içindir. Uygulama/site simgesi + üst başlık kartal logosu 🔒 kilitli (`.claude/kilit.json`), dokunma.

Tek yer: `panel/index.html` — `LSRC` (kaynak zinciri) · `lgErr(img)` (sıradaki kaynağa geç) · `LOGO(sym, boy)`.
- Zincir: FMP `image-stock/SYM.png` (nokta → tire) → Elbstream `logos/symbol/SYM` → baş harf (`.lgw::before`). Anahtar yok, sunucu yok, JSON yok.
- Boy: `""` 32px liste (`sRow`) · `"sm"` 22px satır içi · `"lx"` 40px detay başlığı.
- Kullanılan yerler: `symA` (tüm hisse bağlantıları) · `sRow` · tarama `.srow` · arama önerisi · hareketliler `mvRow` · açık/son opsiyon fikirleri · emtia + 10X satırları · `openStock` başlığı. Bant (`.ti`) bilerek logosuz (yoğun).
- Yeni listede hisse gösterirken: `symA(s)` kullan ya da metnin önüne `${LOGO(s, "sm")}` koy.

Kapsam ölçümü (az token, tek satır): `node tools/logos.mjs` → `🖼 Logo: 2985/2998 (%99.6) · FMP … · Elbstream … · baş harf …` + eksik listesi.
- 2026-12-06: FMP 2969 · Elbstream 16 · baş harf 13 (Parqet 0 katkı → zincirden çıkarıldı).
- Yeni kaynak denemek: `tools/logos.mjs` `SRC`'ye ekle → ölç → katkı > 0 ise sitede `LSRC`'ye aynı sırayla ekle. Ölçmeden ekleme (her başarısız deneme = boşa istek).
Dosya okuma YOK: `grep -n "LSRC\|LOGO(" panel/index.html` yeterli.

- Beyaz-şeffaf logolar (V, IBM, UNH, DIS, UBER, BA, BLK, LMT…): site `lgOk` ilk yüklemede pikselleri ölçer (≥ %80 beyaz + şeffaf zemin) → `.lgw.dk` koyu zemin; sonuç cihazda `lgDk` (localStorage). Kapsam ölçümü 'yüklendi mi' yetmez, görünürlüğe de bak.
