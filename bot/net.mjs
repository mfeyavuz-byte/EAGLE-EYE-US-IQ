// AĞ GÜVENLİĞİ: sinyal (signal) verilmemiş her fetch'e varsayılan zaman aşımı (30 sn). Takılan tek bir bağlantı
// (GitHub, Telegram, ntfy, Yahoo) ani hareket döngüsünü / taramayı dakikalarca dondurmasın. Kendi signal'ı olan çağrılara dokunmaz.
import { ghCount } from "./ghlimit.mjs";
const T = +(process.env.FETCH_TIMEOUT_MS || 30000);
if (!globalThis.__eagleFetch) {
  const raw = globalThis.fetch;
  globalThis.__eagleFetch = raw;
  globalThis.fetch = (u, o = {}) => { if (String(u?.url || u).startsWith("https://api.github.com/")) ghCount(o?.method || "GET");   // 📊 saatlik GitHub bütçesi
    return raw(u, o?.signal ? o : { ...o, signal: AbortSignal.timeout(T) }); };
}
