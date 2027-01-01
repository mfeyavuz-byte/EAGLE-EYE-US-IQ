// ⚖️ #107 HAFTALIK HAKEM: iki botun parası tek mesajda (haftalık özete eklenir) + 🔧 BAKIM uyarısı (eskiyen veri/ölçüm/takvim, haftada bir).
// BIST verisi herkese açık bistIQ yayınından yalnız OKUNUR (sanal hesap). Okunamazsa "okunamadı" yazılır, sayı uydurulmaz.
import { shiftDays } from "./model.mjs";
export const BIST_URL = "https://gist.githubusercontent.com/mfeyavuz-byte/1ed22561b2f2803380f3dfb99cda53e7/raw/feybot_paper.json";
export const KRIPTO_URL = "https://raw.githubusercontent.com/mfeyavuz-byte/EAGLE-EYE-kripto-IQ/durum/panel.json";
const P = v => (v == null || !isFinite(v) ? "—" : `${v >= 0 ? "+" : "−"}%${Math.abs(v * 100).toFixed(1)}`), tl = v => `${v >= 0 ? "+" : "−"}${Math.abs(Math.round(v)).toLocaleString("tr-TR")}₺`;
const usd = v => `${v >= 0 ? "+" : "−"}$${Math.abs(Math.round(v)).toLocaleString("en-US")}`;
const uclar = (g, f) => { const a = Object.entries(g).filter(([, x]) => x.n).map(([k, x]) => ({ k, n: x.n, v: f(x) })).sort((x, y) => y.v - x.v); return a.length ? [a[0], a.length > 1 ? a.at(-1) : null] : [null, null]; };
// Son 7 günde kapanan karne sonuçları kaynağa göre (hisse + opsiyon; opsiyon yalnız gerçek fiyatla)
export function abdHafta(st, today) {
  const d0 = shiftDays(today, -7), g = {}; const ek = (k, r) => { const x = (g[k] ||= { n: 0, s: 0 }); x.n++; x.s += r; };
  for (const t of st.tradeBook || []) if (t.res && t.res !== "YOK" && t.ret != null && t.end > d0) ek(t.src, t.ret);
  for (const o of st.optKarne || []) if (o.res && !o.shadow && o.rret != null && o.end > d0) ek(`${o.src} (opsiyon)`, o.rret);
  const [iyi, kotu] = uclar(g, x => x.s / x.n); return { iyi, kotu };
}
export function bistHafta(p, onceki, today) {
  if (!p?.equityLog?.length) return null; const d0 = shiftDays(today, -7), E = p.equityLog, a = [...E].reverse().find(x => x.d <= d0), b = E.at(-1), g = {};
  let pl = 0, n = 0; for (const t of p.trades || []) if (t.close > d0) { n++; pl += t.pnl || 0; const x = (g[t.fut ? "VİOP" : t.setup || "?"] ||= { n: 0, s: 0 }); x.n++; x.s += t.pnl || 0; }
  const [iyi, kotu] = uclar(g, x => x.s), faiz = onceki?.faiz != null && p.intEarned >= onceki.faiz ? p.intEarned - onceki.faiz : null;
  return { getiri: a ? b.eq / a.eq - 1 : null, eq: b.eq, n, pl, faiz, iyi, kotu };
}
export function kriptoHafta(p, today) {
  const E = p?.defter?.kasa?.egri; if (!E?.length) return null;
  const d0 = Date.parse(shiftDays(today, -7) + "T00:00:00Z"), a = [...E].reverse().find(x => x[0] <= d0) || E[0], b = E.at(-1);
  const kap = (p?.defter?.kapali || []).filter(k => k.t1 > d0);
  return { getiri: a?.[1] > 0 ? b[1] / a[1] - 1 : null, eq: b[1], n: kap.length, kaz: kap.filter(k => k.net > 0).length, rej: p?.rej?.durum || null };
}
export function fmtHakem({ paper, paperWk, spy, a, b, k = null }) {
  const L = ["", "⚖️ HAFTALIK HAKEM", `🇺🇸 Paper: hafta ${paper?.equity && paperWk?.eq ? P(paper.equity / paperWk.eq - 1) : "—"} · SPY ${P(spy)}${paper?.led ? ` · toplam gerçekleşen ${Object.entries({ hisse: "Hisse AL", m10: "Model 10", opsiyon: "opsiyon" }).filter(([k]) => paper.led[k]?.n).map(([k, l]) => `${l} ${usd(paper.led[k].pnl)}`).join(", ")}` : ""}`];
  if (a?.iyi) L.push(`   en iyi ${a.iyi.k} ${P(a.iyi.v)} (${a.iyi.n})${a.kotu ? ` · en kötü ${a.kotu.k} ${P(a.kotu.v)} (${a.kotu.n})` : ""}`);
  if (!b) L.push("🇹🇷 Eagle Trader: veri okunamadı");
  else { L.push(`🇹🇷 Eagle Trader: hafta ${P(b.getiri)} · kapanan ${b.n} işlem ${tl(b.pl)}${b.faiz != null ? ` · faiz ${tl(b.faiz)}` : ""}`);
    if (b.iyi) L.push(`   en iyi ${b.iyi.k} ${tl(b.iyi.v)} (${b.iyi.n})${b.kotu ? ` · en kötü ${b.kotu.k} ${tl(b.kotu.v)} (${b.kotu.n})` : ""}`); }
  if (k) L.push(`🪙 kriptoIQ: hafta ${P(k.getiri)} · kasa $${Math.round(k.eq || 0)} · kapanan ${k.n} (${k.kaz} kârlı)${k.rej ? ` · ${k.rej}` : ""}`);
  return L.join("\n");
}
export const bistOku = async (f = fetch) => { try { const r = await f(`${BIST_URL}?t=${Date.now()}`, { signal: AbortSignal.timeout(15e3) }); return r.ok ? await r.json() : null; } catch { return null; } };
export const kriptoOku = async (f = fetch) => { try { const r = await f(`${KRIPTO_URL}?t=${Date.now()}`, { signal: AbortSignal.timeout(15e3) }); return r.ok ? await r.json() : null; } catch { return null; } };
// 💓 Çapraz kalp atışı: diğer botlar sessizce durursa uyarı üretir
export function caprazKalpAtisi(kaynaklar, now = Date.now(), maxSaat = 6) {
  const uyar = [];
  for (const k of kaynaklar || []) {
    if (!k?.ad) continue;
    if (!(k.ts > 0)) { uyar.push({ ad: k.ad, saat: null, metin: `${k.ad} verisi okunamadı` }); continue; }
    const saat = (now - k.ts) / 36e5;
    if (saat > (k.maxSaat || maxSaat)) uyar.push({ ad: k.ad, saat: +saat.toFixed(1), metin: `${k.ad} ${saat.toFixed(1)} saattir güncellenmedi` });
  }
  return uyar;
}

// 🔧 BAKIM: kendiliğinden düzelmeyen eskimeler. Boş liste = mesaj yok. TAKVIM_SON: sitedeki NYSE_OFF listesinin son günü (testte eşitlik kilitli)
export const BAKIM = { TAKVIM_SON: "2027-12-24", OLCUM_GUN: 10, ESLI_GUN: 7 };
const gun = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;
export function bakim(st, today, { env = process.env, paperErr = null, kalp = [] } = {}) {
  const L = [];
  if (gun(today, BAKIM.TAKVIM_SON) < 45) L.push("NYSE tatil listesi bitiyor: sitedeki NYSE_OFF'a yeni yılın günleri eklenmeli");
  if (st.vkBf?.d && gun(st.vkBf.d, today) > BAKIM.OLCUM_GUN) L.push(`Geçmiş ölçümü ${Math.round(gun(st.vkBf.d, today))} gündür yenilenmedi (Tutuş testi iş akışı)`);
  if (st.esli?.d && gun(st.esli.d, today) > BAKIM.ESLI_GUN) L.push("Hisse AL canlı ↔ geçmiş kıyası güncellenmiyor");
  if (paperErr) L.push(`Paper hesabı okunamıyor: ${String(paperErr).slice(0, 80)}`);
  for (const u of kalp || []) if (u?.metin) L.push(u.metin);
  const ek = ["PANEL_KEY", "FINNHUB_KEY"].filter(k => !env[k]); if (ek.length) L.push(`Eksik anahtar (GitHub Secrets): ${ek.join(", ")}`);
  return L;
}

// 💼 PARAM NEREDE (site): paper hesabın dağılımı, Hacim payı, 14 gün içinde vadesi dolan opsiyonlar, en çok kazandıran ve kaybettiren açık pozisyon ($)
export function paraNerede(pos, eq, cash, hacimKal, hacimPay, today) {
  if (!Array.isArray(pos) || !(eq > 0)) return null; const o = pos.filter(p => p.asset_class === "us_option"), h = pos.filter(p => p.asset_class !== "us_option"), top = a => a.reduce((s, p) => s + (+p.market_value || 0), 0);
  const vade = o.map(p => { const m = String(p.symbol).match(/^[A-Z.]{1,6}(\d{2})(\d{2})(\d{2})[CP]\d{8}$/); return m && { s: p.symbol, d: `20${m[1]}-${m[2]}-${m[3]}`, v: Math.round(+p.market_value || 0) }; }).filter(x => x && gun(today, x.d) >= 0 && gun(today, x.d) <= 14).sort((a, b) => (a.d < b.d ? -1 : 1));
  const u = pos.map(p => ({ s: p.symbol, v: Math.round(+p.unrealized_pl || 0) })).sort((a, b) => b.v - a.v), max = Math.round(eq * hacimPay);
  return { nakit: Math.round(cash), hisse: Math.round(top(h)), ops: Math.round(top(o)), nh: h.length, no: o.length, hacim: [Math.max(0, max - Math.round(hacimKal)), max], vade, iyi: u[0]?.v > 0 ? u[0] : null, kotu: u.at(-1)?.v < 0 ? u.at(-1) : null };
}
