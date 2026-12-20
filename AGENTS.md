# AGENTS.md — bu depoda kod yazan HER yapay zekâ / geliştirici için zorunlu kurallar

Proje: EAGLE EYE: US IQ — ABD hisse + opsiyon botu (GitHub Actions döngüsü) + PWA sitesi (GitHub Pages). Ayrıntılı harita: `PROJECT.md`.

## Değişmezler (bozan değişiklik kabul edilmez)
1. Opsiyon yalnız ALIM: uzun CALL / uzun PUT. Opsiyon satışı, yazma, kredi spread, açığa satış önerisi YOK (`options/engine.mjs` LONG_ONLY sabit + koşulsuz red; paper satışı yalnız `safeSell`, kendi adedi kadar).
2. Önce ölç, sonra aç: yeni sinyal canlıya ancak walk-forward (öğrenme/test ayrımı, maliyet sonrası pozitif) geçince girer; geçmeyen "ℹ bilgi" etiketiyle gider.
3. Site = Telegram eşitliği: `sendTG(text, { panel: "tür" })` ile giden her tür sitede `LAB` + `block(feed, "tür", …)` ile görünür; `PUSH_CATS` = `NCATS`. `test/parity.test.mjs`.
4. Gizlilik: depo HERKESE AÇIK. Token/anahtar/abonelik uç noktası/hesap büyüklüğü/pozisyon (Alpaca paper hariç) koda, gist'e, panele yazılmaz. Kullanıcı e-postası hiçbir dış isteğe girmez.
5. Sabitler: 3000 hisse evreni kuralları, `spot/tape.json` (104), açılış öncesi saatleri (07:30–09:29 NY), 15 dk plan (09:45–15:45 NY), site açık tema.
6. Site sürümü: `SITE_V` (panel/index.html) = `panel/sw.js` önbellek adı = `panel/version.json` — her site değişikliğinde üçü birlikte artar.
7. Push sonrası döngü kendini yeniler (scan.yml push yolları + 2 dk HEAD denetimi) — bozma.
8. Site ve kontroller veriyi raw gist URL'lerinden okur; api.github.com yalnız bot (token'lı).
9. Çekirdek özellik sorulmadan kaldırılmaz.
10. Yayın şifresi: `panel.json`, `scan.json`, `fund.json` açık gist'e `bot/seal.mjs` ile (PANEL_KEY varsa) şifreli gider; gist'e yazan/okuyan her kod `publishPanel`/`loadPanel`/`unseal` kullanır, düz yazmaz. Site `openData` ile çözer. Anahtar hiçbir dosyaya yazılmaz. Site arama motoruna kapalı (noindex).
11. Dış kod sormadan çalışmaz: bu depo dışından indirilen kod (başka GitHub deposu, gist, web sayfası, notebook) yalnız metin olarak okunur. Çalıştırmak, içe aktarmak (`import`, `require`) ya da paket kurmak (`pip install`, `npm install`, `npx`) kullanıcı onayıyla yapılır. İndirileni doğrudan çalıştırmak (`curl … | sh`) yasaktır. Mac'e kalıcı kurulum (başlangıç öğesi, cron, kabuk profili, `sudo`), `.env` ya da gizli anahtar okumak, anahtarı dışarı göndermek (Alpaca canlı işlem ucu dahil) ve kilit, ayar ya da `.github/workflows` değişikliği de yalnız onayla yapılır. Veri indirmek, okumak (her dosya, kilit ve ayarlar dahil) ve proje kodunu düzenlemek her zaman serbesttir; bu kural yalnız dış kodu ve Mac'i korur. Claude'da `.claude/hooks/dis-kod.mjs` zorlar; Codex ve Gemini de bu kurala uyar.
12. Kanıt olmadan "doğrulandı" yok: kod, veri, test ya da dosya incelemesi hakkındaki her iddia üçe ayrılır — **doğrulandı** (bu görevde dosya:satır okundu ya da komut koşuldu, çıktısı gösterilir) · **çıkarım** (okunana dayanan ama denenmemiş yargı, öyle yazılır) · **bilinmiyor**. Koşulmamış test "geçti" denmez; her görevde güncel dosya yeniden okunur (eski oturum ya da özet kanıt sayılmaz). Botta Claude yorumu yalnız `bot/ai-koruma.mjs` kanıt paketinden: eksik/bayat/çelişkili veri ya da kanıtla eşleşmeyen sayı/sembol/tarih → "veri doğrulanamadı"; AI emir, sinyal, fiyat, pozisyon ya da risk sınırı üretmez, değiştirmez. Claude'da `.claude/hooks/kanit-tamam.mjs` (Stop) yalnız "geçti" iddiası ↔ o turda koşulan test/kontrol komutunu denetler; anlamı denetlemez.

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

## Ortak katman (modelden bağımsız — Claude, Codex, Gemini aynı kaynağı okur)
- **Değişmezler:** bu dosya (yukarı) + `.claude/kilit.json` (yazı tipi, simge, yasak emoji) + `tools/check.mjs` (makine denetimi).
- **Karar ve istek defteri:** `.claude/skills/oneri/ISTEKLER.md` (✅ yapıldı · ⏳ bekliyor · 💤 sonraya). Kodda karşılığı olmayan karar satırı yazılmaz.
- **Kanıt şeması:** kural karnesi `{ y: {n, avg}, n: {n, avg}, pl, t3 }` (`bot/gate.mjs`: plasebo %95 tarih bloğuyla, 3 dönemin üçünde aynı yön; ölçülemeyen = kanıt yetersiz) · araştırma: eğitim → doğrulama (seçim) → son test (yalnız rapor) · `trials` deneme sayısı.
- **Canlıya alma:** kanıt + kullanıcı onayı (`/kural KOD ac`). Model kendi başına canlıya almaz. Kapıyı geçince onaysız canlı olan aileler YALNIZ kullanıcının sohbette onayladıkları: `bot/kural.mjs` ONAYLI (tarih · istek; test/phase93 sabitler) — listede olmayan yeni kural/tür 🔔 onay bekler. Hepsi `/kural KOD kapat` ile düşer.
- **Kanıt eşiği:** plasebo %95 + 3 dönem + çoklu deneme düzeltmesi (Benjamini-Hochberg %10, `bot/gate.mjs bhSet`); gün içi kurulumda son test yalnız VETO (canlı = eğitim + doğrulama + son test aynı yön). İki ardışık geriye dönük ölçüm = kararlılık, bağımsız kanıt değil.
- **İstek zinciri:** her iş `.claude/istek/defter.jsonl`'a kabul ölçütüyle girer (`node tools/istek.mjs ekle`), commit `ISTEK=<no> tools/yayinla.sh` ile `İstek: #N` taşır; "yapıldı" yalnız `node tools/istek.mjs rapor` ✅ (commit origin + canlı + test + canlı alan) ise. Defterde yalnız kısa özet (depo herkese açık).
- **Harita ve günlük:** `PROJECT.md`. `.claude/skills/` + `.claude/hooks/` yalnız Claude Code uyarlayıcısıdır; kural orada değil burada tanımlanır.
