// AĞ GÜVENLİĞİ: sinyal (signal) verilmemiş her fetch'e varsayılan zaman aşımı (30 sn). Takılan tek bir bağlantı
// (GitHub, Telegram, ntfy, Yahoo) ani hareket döngüsünü / taramayı dakikalarca dondurmasın. Kendi signal'ı olan çağrılara dokunmaz.
const T = +(process.env.FETCH_TIMEOUT_MS || 30000);
if (!globalThis.__eagleFetch) {
  const raw = globalThis.fetch;
  globalThis.__eagleFetch = raw;
  globalThis.fetch = (u, o = {}) => raw(u, o?.signal ? o : { ...o, signal: AbortSignal.timeout(T) });
}
