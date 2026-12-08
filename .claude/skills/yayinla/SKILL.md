---
name: yayinla
description: EAGLE EYE US IQ'da bir iş bitince (özellik, düzeltme, "fix bugs" sonrası) KENDİLİĞİNDEN commit'le — "commit et", "bitir", "yayınla", "kaydet" denmese de her tamamlanan iş sonunda kullan. Tek komut: site sürümünü artırır, tüm kontrolleri koşar, biri düşerse commit atmaz. Push'u kullanıcı yapar.
---

# Yayınla (BIST'ten taşındı)

Her tamamlanan iş = bir commit. Tek komut:
```bash
ISTEK=4,5 tools/yayinla.sh "emoji + kısa Türkçe başlık · madde · madde" "PROJECT.md günlüğü için tek satır not"
# ISTEK zorunlu: istek no(ları) → kabul ölçütü + doğrulama yolu (test/canlı alan) yoksa COMMIT YOK; commit'e "İstek: #4 #5" satırı, .claude/istek/rapor.json yazılır. İstekle ilgisiz bakım: ISTEK=-
```
Betik sırasıyla:
1. `panel/index.html` değiştiyse ve sürüm elle artırılmadıysa `SITE_V` + sw `eagle-us-panel-vN` + `panel/version.json` birlikte +1.
2. `tools/check.mjs` → `npm test` → site değiştiyse jsdom duman testi (`~/.cache/eagle-jsdom`, yoksa kurar) → iş akışı YAML. **Biri düşerse çıkar, commit YOK** → hatayı düzelt, yeniden koş.
3. Not verildiyse PROJECT.md günlüğünün en üstüne `- **tarih** — not`.
4. Yalnız kod yollarını ekler (bot spot options research core data universe panel tools test .github AGENTS.md PROJECT.md CLAUDE.md .claude .gitignore package.json). `.env` ve .gitignore'dakiler (launch.json, panelprev, settings.local.json) ASLA eklenmez. Skill/kanca dosyaları depodadır (check.mjs sır + e-posta tarar).
5. Commit (Co-Authored-By satırıyla) → `git fetch` → `git status -sb` (ahead N = kullanıcı Push origin yapacak; behind = önce Pull origin).

Önce:
- Bot kodu değiştiyse kuru çalıştırmalar (kod-inceleme §1) — betik bunları koşmaz (ağ/uzun).
- Yalnız denemek için: `NOCOMMIT=1 tools/yayinla.sh "x"`.

Sonra kullanıcıya tek satır: commit kimliği + "GitHub Desktop → Push origin". Push'tan sonra döngü 2 dk'da kendini yeniler; doğrulama `canli-durum`.
