// 🌡️ VIX TERS YAPI → ENDEKS CALL (#85, kullanıcı 12-12: "diğer koşularda da iyiyse canlıya al")
// Canlı YALNIZ research/etfdeep.mjs sonucu ok iken (dayanak 2008+ kapı + gerçek opsiyon üç vade, önceden yazılı karar · haftalık yeniden ölçüm).
// Sinyal: tamamlanmış gün VIX ≥ VIX3M → ertesi açılıştan SPY/QQQ/IWM ATM ~30 gün CALL AL, ≤ 10 gün tut, stop 2 ATR. Yalnız ALIM.
// Mesaj: ters yapının ilk günü + sürerse en çok 7 günde bir (spam yok).
export const VIXBW = { FILE: "abd_vixbw.json", V: 1, SYMS: ["SPY", "QQQ", "IWM"], GAP_D: 7, STOP_ATR: 2, H: 10 };
const f2 = x => (x == null ? "—" : (+x).toFixed(2)), pc = x => (x >= 0 ? "+" : "−") + "%" + Math.abs(x * 100).toFixed(1);
// ◐ YARIM BOYUT (kullanıcı 12-13 "yap"): dayanak kapısı ✗ ama gerçek opsiyon KISA vade (~18 g, ≤ 5 g tut) kapıyı geçti → yarım boyut, açık not (3 vadeden biri, sonradan seçim riski)
export const VIXH = { CFG: { lo: 10, hi: 25, t: 18 }, H: 5 };
export const vixHalf = res => !res?.ok && !!res?.opt?.["kısa"]?.ok && res.v >= VIXBW.V;
// bugün mesaj gitmeli mi: ters yapı var · (dün yoktu ya da son mesajdan ≥ GAP_D gün geçti) · ölçüm ok
export function vixBwDue(bw, bw0, lastSent, today, res) {
  if (!bw || !(res?.ok || vixHalf(res)) || !(res.v >= VIXBW.V)) return false;
  if (!bw0) return true;
  return !lastSent || (Date.parse(today) - Date.parse(lastSent)) / 864e5 >= VIXBW.GAP_D;
}
// ters yapı BİTTİ günü (dün VIX ≥ VIX3M, bugün değil) · ayrı ölçüm kararı (okB)
export const vixEndDue = (bw, bw0, res) => !bw && !!bw0 && !!res?.okB && res.v >= VIXBW.V;
export function fmtVixBw(vx, v3, list, res, end = false) {
  const half = !end && vixHalf(res), s = end ? res?.spot?.bitti : res?.spot?.her, o = end ? res?.optB?.taban : half ? res?.opt?.["kısa"] : res?.opt?.taban;
  if (half) return [`🌡️ VIX TERS YAPI — ENDEKS CALL AL (◐ YARIM BOYUT · kısa vade)`,
    `VIX ${f2(vx)} ≥ VIX3M ${f2(v3)} (panik bölgesi) · ~${VIXH.CFG.t} günlük kontrat · ≤ ${VIXH.H} gün tut, stop ${VIXBW.STOP_ATR} ATR`,
    ...list.map(x => `🟢 ${x.sym} CALL AL (yarım) — Giriş ~${f2(x.S)} · Stop ${f2(x.stop)}${x.contract ? `\n   ${x.contract}` : ""}`),
    `Kanıt: gerçek opsiyon kısa vade ${o ? `${o.n} işlem ort ${pc(o.y)} ↔ rastgele ${pc(o.c)} · p ${o.p}` : "—"} · ⚠ dayanak kapısı sınırda (✗), 3 vadeden yalnız kısa geçti`].join("\n");
  return [end ? `🌡️ VIX TERS YAPI BİTTİ — ENDEKS CALL AL (✅ ölçümle kanıtlı)` : `🌡️ VIX TERS YAPI — ENDEKS CALL AL (✅ ölçümle kanıtlı)`,
    end ? `VIX ${f2(vx)} < VIX3M ${f2(v3)} (panik geçiyor) · ≤ ${VIXBW.H} gün tut, stop ${VIXBW.STOP_ATR} ATR` : `VIX ${f2(vx)} ≥ VIX3M ${f2(v3)} (panik bölgesi) · ≤ ${VIXBW.H} gün tut, stop ${VIXBW.STOP_ATR} ATR`,
    ...list.map(x => `🟢 ${x.sym} CALL AL — Giriş ~${f2(x.S)} · Stop ${f2(x.stop)}${x.contract ? `\n   ${x.contract}` : ""}`),
    `Kanıt: 2008+ dayanak ${s ? `${s.n} gün ort ${pc(s.y)} ↔ diğer ${pc(s.c)}` : "—"} · gerçek opsiyon ${o ? `${o.n} işlem ort ${pc(o.y)} ↔ rastgele ${pc(o.c)}` : "—"}`].join("\n");
}

// 🏆 SEKTÖR LİDERİ GERİ ÇEKİLMEDE (#86, kullanıcı: "birkaç büyük vuruşu tespit ettir") — araştırma (research/etfdeep.mjs) ve canlı AYNI özellik kodu
// Aylık ilk işlem günü: 12 sektör ETF'inden 126 gün getirisi en yüksek 3 · yalnız ölçümde kanıtlanan özellik süzgecinden geçenlere ~45 gün CALL (≤ 21 gün tut)
export const SEC = { SYMS: ["XLK", "XLF", "XLE", "XLV", "XLY", "XLI", "XLP", "XLU", "XLB", "XLC", "XLRE", "SMH"], K: 3, LB: 126, H: 21 };
const atr14 = (r, i) => { if (i < 15) return null; let s = 0; for (let k = i - 13; k <= i; k++) s += Math.max(r[k].high - r[k].low, Math.abs(r[k].high - r[k - 1].close), Math.abs(r[k].low - r[k - 1].close)); return s / 14; };
// r: ETF günlük, i: gün · sr/j: SPY günlük ve aynı gün indeksi · vx: o gün VIX kapanışı · bw: o gün ters yapı mı
export function secFeat(r, i, sr, j, vx = null, bw = null) {
  const c = r[i].close, sm = n => (i >= n - 1 ? r.slice(i - n + 1, i + 1).reduce((a, b) => a + b.close, 0) / n : null), A = atr14(r, i);
  return { "21 gün getiri yüksek": r[i - 21] ? c / r[i - 21].close - 1 : null, "126 gün getiri yüksek": r[i - 126] ? c / r[i - 126].close - 1 : null,
    "52h tepeye yakın": c / Math.max(...r.slice(Math.max(0, i - 251), i + 1).map(b => b.close)) - 1,
    "SPY'a göre 63 gün güçlü": j >= 63 && r[i - 63] ? c / r[i - 63].close - sr[j].close / sr[j - 63].close : null,
    "oynaklık (ATR%) yüksek": A ? A / c : null, "50g ort. üstünde uzaklık": sm(50) ? c / sm(50) - 1 : null,
    "SPY 200g üstü": j >= 199 ? (sr[j].close > sr.slice(j - 199, j + 1).reduce((a, b) => a + b.close, 0) / 200 ? 1 : 0) : null,
    "VIX yüksek": vx, "VIX ters yapı": bw == null ? null : bw ? 1 : 0 };
}
// sec = ölçüm sonucu { ok, keys, th: { özellik: { m, up, bin } } } → süzgeç
export const secPass = (f, sec) => !!sec?.ok && sec.keys.length > 0 && sec.keys.every(k => { const t = sec.th[k], v = f[k]; if (v == null) return false; const hi = t.bin ? v === 1 : v > t.m; return t.up ? hi : !hi; });
export const secDue = (st, today, firstOfMonth) => firstOfMonth && st.secM !== today.slice(0, 7);
export function fmtSec(list, sec) {
  const s = sec?.spot, o = sec?.opt;
  return [`🏆 SEKTÖR LİDERİ GERİ ÇEKİLMEDE — CALL AL (✅ ölçümle kanıtlı)`, `Süzgeç: ${sec.keys.join(" + ")} DEĞİL (lider ama tepeden/ortalamadan uzaklaşmamış) · ≤ ${SEC.H} gün tut`,
    ...list.map(x => `🟢 ${x.sym} CALL AL — Giriş ~${f2(x.S)} · Stop ${f2(x.stop)}${x.contract ? `\n   ${x.contract}` : ""}`),
    `Kanıt: 2017+ test ${s ? `${s.n} işlem ort ${pc(s.y)} ↔ diğer ${pc(s.c)}` : "—"} · opsiyon 2024+ ${o ? `${o.n} işlem ort ${pc(o.y)} ↔ ${pc(o.c)}` : "—"}`].join("\n");
}
