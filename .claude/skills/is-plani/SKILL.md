---
name: is-plani
description: EAGLE EYE US IQ'da çok maddeli / büyük her istekte (mega mesaj, "hepsini yap", birden çok konu) İLK adım — isteği maddelere böl, her maddeyi doğru skill + dosyaya eşle, en az token ve hatasız sırayla bitir. Token tasarrufunun ana kuralları burada.
---
# İş planı + token tasarrufu
**Böl:** her madde → (skill, dosya, doğrulama). Eşleme: proje-hafizasi `HARITA.md`; site → site-duzenle/ui-bilesen; mesaj → ozellik-ekle/telegram/bildirim-politikasi; sinyal → olc-sonra-ac; opsiyon → opsiyon-motoru; veri → veri-kaynaklari; canlı → canli-durum; öneri → oneri; bitiş → yayinla.
**Önce var mı bak:** `grep -rn "anahtar" bot panel/index.html | head` — çoğu "yeni" istek kısmen mevcut (radar, Greek, tune, guard, news vardı). Varsa bağla, yeniden yazma.
**Okuma kuralları:**
- Dosyayı baştan okuma; `grep -n` → `sed -n a,bp | cut -c1-250`. Dev dosyalar: run.mjs, index.html, fast.mjs.
- Bir şeyi bir kez oku; özetini aklında tut, tekrar okuma.
- Çıktıyı kırp: `| tail -5`, `| head`, `grep -E "✗|Error"`.
**Yazma:** birebir değişiklik `tools/rep.py` (sayı tutmazsa yazmaz); çok parçalı düzenleme tek python betiğinde `assert s.count(old)==1`.
**Doğrulama sırası (ucuzdan pahalıya):** `node tools/check.mjs` → hedefli `node --test test/x.test.mjs` → kuru çalıştırma (bot değiştiyse, küçük SYMBOLS ile) → `tools/yayinla.sh` (hepsi + duman). Tarayıcı ekran görüntüsü yalnız görsel değişiklikte, `zoom` ile bölge, scale ≤ 0.7.
**Konu başına commit:** her bitmiş konu `yayinla` ile ayrı commit (geri almak kolay).
**Rapor:** yapılan · doğrulanan (sayıyla) · doğrulanamayan · kullanıcının tek adımı. Plan listesini metinde tekrar yazma.
