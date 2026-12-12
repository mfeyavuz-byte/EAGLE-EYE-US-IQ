// 🧾 TEK KARAR PANOSU (#88): tüm ölçüm kararları bir tabloda — ne kanıtlandı (canlı), ne geçmedi, ne bekliyor. Site (Backtest) = pazar Telegram'ı.
// Kaynak: araştırma sonuç dosyaları (gist) + yayındaki eğitim kuralları (market.vk.live). Kural değiştirmez, yalnız gösterir.
const ok = (b, d) => (b ? "✅" : d ? "⏸" : "⏳");
export function kararRows(F, M) {
  const k = F.abd_kontrat_json, e = F.abd_evx_json, v = F.abd_vixbw_json, h = F.abd_hold_json, live = M?.vk?.live || [];
  const r = (lab, s, why, d) => ({ lab, s, why, d: d || null });
  return [
    r("🎯 Kontrat seçimi (EV / IV / hücre)", ok(!!k?.use, k?.d), k?.use ? `canlı: ${k.use}${k.cell ? ` (${k.cell})` : ""} · kontrat seçim farkı (aynı sinyal, taban kontrata göre) — sinyalin kârı değil` : k ? "taban kontrat kaldı" : "ölçüm bekleniyor", k?.d),
    r("📈 PEAD CALL", ok(e?.pead?.ok, e?.d), e?.pead?.why || "ölçüm bekleniyor", e?.d),
    r("🧨 Parabolik uzama PUT", ok(e?.parab?.ok, e?.d), e?.parab?.why || "ölçüm bekleniyor", e?.d),
    r("📰 Haber tepkisi ters", ok(e?.nfail?.ok, e?.d), e?.nfail?.why || "ölçüm bekleniyor", e?.d),
    r("🌡️ VIX ters yapı CALL", ok(v?.ok, v?.d), v?.why || "ölçüm bekleniyor", v?.d),
    r("🌡️ VIX ters yapı bitti CALL", ok(v?.okB, v?.d), v?.whyB || "ölçüm bekleniyor", v?.d),
    r("🏆 Sektör lideri geri çekilmede", ok(v?.sec?.ok, v?.d), v?.sec ? (v.sec.ok ? "süzgeç + opsiyon geçti" : "süzgeç/opsiyon geçmedi") : "ölçüm bekleniyor", v?.d),
    r("🧭 1–2 ay momentum lideri", ok(!!h?.use, h?.d), h ? `${h.use ? "canlı" : "kapalı"}${h.ff?.s ? ` · FF alfa t ${h.ff.s.ta}${Math.abs(h.ff.s.ta) >= 2 ? " (anlamlı)" : " (faktör kaynaklı)"}` : ""}` : "ölçüm bekleniyor", h?.d),
    r("🎓 Eğitim kuralları", live.length ? "✅" : "⏸", live.length ? `canlı ${live.length}: ${live.slice(0, 6).join(", ")}` : "kapı + BH geçen yok", M?.vk?.bf?.d || null),
  ];
}
export const KARAR_FILES = ["abd_kontrat.json", "abd_evx.json", "abd_vixbw.json", "abd_hold.json"];
export const fmtKarar = rows => (rows?.length ? ["🧾 KARAR PANOSU (ölç → kanıtlanırsa canlı)", ...rows.map(x => `${x.s} ${x.lab}: ${x.why}${x.d ? ` · ${x.d}` : ""}`), "✅ canlı · ⏸ geçmedi · ⏳ ölçüm bekleniyor"].join("\n") : null);
