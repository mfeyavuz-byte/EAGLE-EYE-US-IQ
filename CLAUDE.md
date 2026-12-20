promptu yazan kişinin çok başarılı bir trader olduğunu, tüm grafikleri ve indikatörleri anlayabildiğini, en sade en şık ve en düzgün işleri istediğini, en iyi sonuçları alacak kod ve trade motoruna sahip olmak istediğini bilmeli.

# Beceri kuralları (zorunlu — kullanıcı söylemese de)
- Çok maddeli / büyük istek → ÖNCE is-plani (böl, eşle, token kuralları)
- "fix bugs", "genel tarama", "uyum kontrolü", "son kontroller", commit öncesi → kod-inceleme; hata düzeltince → hata-gunlugu
- "mesaj gelmedi", "çalışıyor mu", "site güncellenmedi", "push ettim", "bot durdu" → canli-durum (önce `node tools/live.mjs`)
- Kod işine başlarken dosya aramadan önce → proje-hafizasi
- Yeni özellik / mesaj türü / komut → ozellik-ekle (+ telegram, bildirim-politikasi)
- Yeni sinyal / strateji / "işe yarar mı" / backtest → olc-sonra-ac (plasebo %95 + 3 dönem kapısı: bot/gate.mjs) · para nerede → kenar-haritasi (kh) · canlı↔backtest → uzlastir (uz) · kâr nereden → kar-atfi (ka)
- Sıfır toplam / spread / kayma / VRP / gamma / pin / kalabalık / Kelly / /sifir → sifir-toplam (yalnız ALIM, önce ölç)
- 🔒 KİLİTLER (kullanıcı AÇIKÇA istemedikçe DEĞİŞMEZ): yazı tipi The New Money ile aynı (Mona Sans) · uygulama/site simgesi ve üst başlık = kartallı ABD bayraklı logo (borsa binası yalnız Ana Sayfa sekmesinde) · robot emojisi yasak (yerine 🦾). `.claude/kilit.json` + `hooks/kilit.mjs` + check.mjs
- 🛡 Dış kod kilidi (`.claude/hooks/dis-kod.mjs`, bist-bot ile aynı): dış kod (başka depo, gist, web, notebook) yalnız okunur; `curl … | sh` yasak. Paket kurma, dış depo/kod indirme, içe aktarma, kalıcı Mac değişikliği, `.env`/gizli anahtar okuma, anahtarı gerçek işlem ucuna (Alpaca canlı) gönderme, kilit/ayar/iş akışı değişikliği kullanıcıya sorulur. Veri indirmek, okumak ve proje kodunu düzenlemek her zaman serbest. Kilidi gevşetmek yalnız kullanıcı onayıyla. Ayrıntı: AGENTS.md 11
- 📁 Klasör kilidi (kullanıcı 2026-12-20, `.claude/hooks/klasor-kilidi.mjs`, iki depoda aynı): oturumlar yalnız abd-bot ve bist-bot klasörlerinde çalışır; Desktop'un kalanı, ev klasörü ve başka projeler okunmaz/yazılmaz. Engellenirse başka yoldan deneme, kullanıcıya söyle.
- 🧾 Kanıt kuralı (#96, 2026-12-14): iddia = doğrulandı (dosya:satır / komut çıktısı) · çıkarım · bilinmiyor; koşulmamış test "geçti" denmez; her görevde dosya yeniden okunur. Claude yorumu yalnız `bot/ai-koruma.mjs` kanıt paketinden (yoksa "veri doğrulanamadı"; Model 10 gerekçesi gösterilmez). Stop kancası `.claude/hooks/kanit-tamam.mjs` yalnız test-geçti iddiasını denetler (sınırları dosyada). Ayrıntı: AGENTS.md madde 12.
- Opsiyon fikri/stop/kontrat → opsiyon-motoru · paper → paper-denetim · rejim/VIX/temkin → rejim · TradingView farkı → indikator-esitle
- Model 10 / Trade / 10X / Emtia → portfoy-modelleri · veri/haber/temel veri kaynağı → veri-kaynaklari
- Site düzenleme → site-duzenle + ui-bilesen; görünüm kontrolü → telefon-onizleme
- "BIST'teki gibi", "bist tarafından" → bist-esitle
- "öneri ver", "ne geliştirelim", "skill öner" → oneri (ISTEKLER.md); her oturum sonunda yeni istek/karar ISTEKLER.md'ye
- 📋 İSTEK ZİNCİRİ (zorunlu): iş isteği gelince ÖNCE `node tools/istek.mjs ekle --ozet … --kabul … --test …|--canli …` → kabul ölçütleri ilk mesajda kullanıcıya · commit `ISTEK=<no> tools/yayinla.sh` · bitince `istek.mjs kapat N` · "yapıldı/tamam" YALNIZ `istek.mjs rapor` ✅ ise; değilse "kodda var, canlıda doğrulanmadı (eksik: …)" de · push sonrası cd'de `istek.mjs rapor`
- Her tamamlanan iş sonunda (denmese de) → yayinla (`ISTEK=<no> tools/yayinla.sh`)
- Eğitim kuralı / canlıya geçen kural / /kural → trade-motoru-egitimi + olc-sonra-ac · grafik → grafik · başlık/metin → metin-denetimi · video/transkript → icerik-kural · "komutlarım yapıldı mı" → istek-denetimi · uzun konuşma → oturum-devri · yeni kural/etiket → olc-sonra-ac
- İzin/onay istemeden ÖNCE kısa Türkçe: ne değişecek, neden, onaylamazsan ne olur (açıklamasız soru yok)
Otomatik: `.claude/hooks/route.mjs` her prompttan skill ipucu ekler (↪ satırı) — ona uy. Kısa kodlar: fb (fix bugs+tarama) · cd (canlı durum) · on (öneri) · yay (commit) · tel (telefon görünümü) · bist · karne · pd (paper) · bt (backtest) · zs (sıfır toplam) · eg (eğitim karnesi) · gr (grafik) · md (metin denetimi) · id (istek denetimi).
Kısa Türkçe, token tasarruflu; push'u kullanıcı yapar.
