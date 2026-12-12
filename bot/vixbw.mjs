// 🌡️ VIX TERS YAPI → ENDEKS CALL (#85, kullanıcı 12-12: "diğer koşularda da iyiyse canlıya al")
// Canlı YALNIZ research/etfdeep.mjs sonucu ok iken (dayanak 2008+ kapı + gerçek opsiyon üç vade, önceden yazılı karar · haftalık yeniden ölçüm).
// Sinyal: tamamlanmış gün VIX ≥ VIX3M → ertesi açılıştan SPY/QQQ/IWM ATM ~30 gün CALL AL, ≤ 10 gün tut, stop 2 ATR. Yalnız ALIM.
// Mesaj: ters yapının ilk günü + sürerse en çok 7 günde bir (spam yok).
export const VIXBW = { FILE: "abd_vixbw.json", V: 1, SYMS: ["SPY", "QQQ", "IWM"], GAP_D: 7, STOP_ATR: 2, H: 10 };
const f2 = x => (x == null ? "—" : (+x).toFixed(2)), pc = x => (x >= 0 ? "+" : "−") + "%" + Math.abs(x * 100).toFixed(1);
// bugün mesaj gitmeli mi: ters yapı var · (dün yoktu ya da son mesajdan ≥ GAP_D gün geçti) · ölçüm ok
export function vixBwDue(bw, bw0, lastSent, today, res) {
  if (!bw || !res?.ok || !(res.v >= VIXBW.V)) return false;
  if (!bw0) return true;
  return !lastSent || (Date.parse(today) - Date.parse(lastSent)) / 864e5 >= VIXBW.GAP_D;
}
export function fmtVixBw(vx, v3, list, res) {
  const s = res?.spot?.her, o = res?.opt?.taban;
  return [`🌡️ VIX TERS YAPI — ENDEKS CALL AL (✅ ölçümle kanıtlı)`,
    `VIX ${f2(vx)} ≥ VIX3M ${f2(v3)} (panik bölgesi) · ≤ ${VIXBW.H} gün tut, stop ${VIXBW.STOP_ATR} ATR`,
    ...list.map(x => `🟢 ${x.sym} CALL AL — Giriş ~${f2(x.S)} · Stop ${f2(x.stop)}${x.contract ? `\n   ${x.contract}` : ""}`),
    `Kanıt: 2008+ dayanak ${s ? `${s.n} gün ort ${pc(s.y)} ↔ diğer ${pc(s.c)}` : "—"} · gerçek opsiyon ${o ? `${o.n} işlem ort ${pc(o.y)} ↔ rastgele ${pc(o.c)}` : "—"}`].join("\n");
}
