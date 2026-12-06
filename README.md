# 🦅 EAGLE-EYE US IQ — ABD hisse + opsiyon öneri botu (Telegram + site)

GitHub Actions üzerinde kendi kendine çalışır, sunucu gerekmez. Teknik motor bist-bot'tan alındı (19 indikatör);
veri ücretsiz kaynaklardan gelir. Site (GitHub Pages, `panel/index.html`) Telegram ile aynı bilgiyi gösterir.

**İlkeler**
- **Opsiyonda yalnız ALIM** (long CALL / long PUT). Satış, yazma, spread ve açığa satış yok. Kısa tezler PUT alımına çevrilir.
- **Önce ölç, sonra aç.** Yeni kural önce etiket olarak ölçülür (etiketli ↔ etiketsiz, ≥ 20 + 20 sonuç, plasebo %95, 3 dönem: `bot/gate.mjs`).
  Kanıtlanan kural bir kez sorulur; **canlıya yalnız kullanıcı onayıyla** geçer (`/kural KOD ac`, `/kural KOD kapat`).
- Yatırım tavsiyesi değildir; kişisel kullanım içindir.

Kısa harita ve geliştirme günlüğü: [PROJECT.md](PROJECT.md) · kod kuralları: [AGENTS.md](AGENTS.md).

## Komutlar
Hisse: `/hisse NVDA` · `/sinyaller` · `/degerle` · `/neden` · `/takip` `/birak` `/takiplerim` · `/izle` `/izlebirak`
Opsiyon: `/opsiyon AAPL` · `/opsiyonlar` · `/zincir` · `/seviye` · `/etf` · `/sabah`
Karne: `/karne` · `/spotkarne` · `/fikirkarne` · `/lig` · `/tutus` · `/egitim` · `/sifir` · `/kural` · `/endeks`
Portföy: `/portfoy` · `/trade` · `/haftaozet` · Sistem: `/durum` · `/veri` · `/ayarlar` · `/bildirim` · `/yardim`
> Komutlar ~20 sn'de bir okunur. Mesaj düğmeleri komut gibi işlenir.

## Kurulum
1. **Telegram botu:** @BotFather → `/newbot` → token; @userinfobot → chat ID; kendi botuna `/start`.
   bist-bot ile **aynı token'ı kullanma** (iki bot birbirinin komutlarını yutar).
2. **Gist:** gizli gist (`abd_state.json` içerik `{}`) → ID. Token: yalnız `gist` izni.
3. **Alpaca** (önerilir): ücretsiz Paper hesabı → API anahtarları (toplu mum, canlı IEX fiyatı, takvim, haber, paper işlem).
4. Repo → Settings → Secrets and variables → Actions:

| Secret | Zorunlu |
|---|---|
| `TG_TOKEN`, `TG_CHAT` | ✅ |
| `GH_GIST_TOKEN`, `GIST_ID` | ✅ (yoksa durum ve karneler kaybolur) |
| `ALPACA_KEY_ID`, `ALPACA_SECRET_KEY` | önerilir |
| `ANTHROPIC_API_KEY` | isteğe bağlı (Model 10 yapay zekâ seçimi + kısa yorum; yoksa nicel seçim) |

Değişkenler: `PAPER_TRADE=1` (Alpaca paper model portföy), `AI_MODEL`. İş akışı düşerse Telegram'a 🚨 gelir.

## Yerel kullanım
```bash
npm test                                   # birim testleri
node tools/check.mjs                       # kural/kilit/gizlilik kontrolleri
DRY_RUN=1 FORCE=1 node bot/run.mjs         # Telegram'a göndermeden tam tur
node tools/live.mjs                        # canlı durum (yalnız açık gist)
```

## Veri kaynakları
| Veri | Kaynak | Canlılık |
|---|---|---|
| Anlık hisse fiyatı | Alpaca IEX | gerçek zamanlı (tek borsa) |
| Günlük mumlar | Alpaca SIP (anahtar yoksa Yahoo) | 15 dk gecikmeli |
| Opsiyon zinciri, risksiz faiz, temel veri | Yahoo | ~15 dk gecikmeli |
| Haberler | Alpaca (Benzinga) | gerçek zamanlı |
| Geçmiş opsiyon fiyatları (test) | Alpaca | Şubat 2024'ten beri |

## Sınırlar
- Opsiyon zinciri ~15 dk gecikmeli; emir öncesi canlı fiyatı kontrol et.
- Modeller Avrupa tipi Black-Scholes varsayar; simülasyon IV'yi sabit tutar.
- Araştırma sonuçları geçmişe aittir: hayatta kalan yanlılığı ve rejim değişimi riski vardır.
