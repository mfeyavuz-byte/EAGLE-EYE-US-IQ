// 🛰️ RİSK RADARI (BIST botundaki radarın ABD karşılığı) — piyasa geneli stres göstergeleri, eşikler ÖNCEDEN sabit (standart değerler).
// Günlük kapanışlar (Yahoo), tarih hizalı. Her gösterge eşiği aştıysa ⚠️. research/radar.mjs, alarmların SPY'da sonraki 20 günde
// ≥ %7 düşüşü önceden haber verip vermediğini 2010 sonrası ölçer → abd_radar.json. Ölçüm "işe yarıyor" demedikçe yalnız BİLGİ.
export const RADAR_FILE = "abd_radar.json";
export const RADAR_SYMS = ["SPY", "HYG", "IEF", "^MOVE", "^VIX", "^VIX3M", "KRE", "RSP", "^TNX", "^IRX", "UUP"];
const ch = (a, i, n) => (a?.[i] > 0 && a?.[i - n] > 0 ? a[i] / a[i - n] - 1 : null);
const pct = x => `${x >= 0 ? "+" : "−"}%${Math.abs(x * 100).toFixed(1)}`;

// S: { SYM: [kapanış] } (aynı tarih dizisine hizalı, eksik = null) · i: gün → [{ k, n, v, a }]
export function radarAt(S, i) {
  const I = [], add = (k, n, v, a) => I.push({ k, n, v, a: !!a });
  const cr = ch(S.HYG, i, 20) != null && ch(S.IEF, i, 20) != null ? (1 + ch(S.HYG, i, 20)) / (1 + ch(S.IEF, i, 20)) - 1 : null;
  if (cr != null) add("CREDIT", "Kredi (HYG/IEF, 20g)", pct(cr), cr <= -0.02);
  const mv = S["^MOVE"]?.[i], mv20 = ch(S["^MOVE"], i, 20);
  if (mv > 0) add("MOVE", "Tahvil oynaklığı (MOVE)", `${mv.toFixed(0)}${mv20 != null ? ` (20g ${pct(mv20)})` : ""}`, mv > 130 || (mv20 != null && mv20 >= 0.25));
  const vx = S["^VIX"]?.[i], v3 = S["^VIX3M"]?.[i];
  if (vx > 0 && v3 > 0) add("TERM", "VIX vade yapısı (VIX/VIX3M)", (vx / v3).toFixed(2), vx >= v3);
  const kr = ch(S.KRE, i, 20) != null && ch(S.SPY, i, 20) != null ? (1 + ch(S.KRE, i, 20)) / (1 + ch(S.SPY, i, 20)) - 1 : null;
  if (kr != null) add("BANKS", "Bölgesel bankalar (KRE/SPY, 20g)", pct(kr), kr <= -0.08);
  const br = ch(S.RSP, i, 20) != null && ch(S.SPY, i, 20) != null ? (1 + ch(S.RSP, i, 20)) / (1 + ch(S.SPY, i, 20)) - 1 : null;
  if (br != null) add("BREADTH", "Genişlik (eşit ağırlık/SPY, 20g)", pct(br), br <= -0.03);
  const tn = S["^TNX"]?.[i], tn20 = S["^TNX"]?.[i - 20];
  if (tn > 0 && tn20 > 0) add("RATES", "10 yıllık faiz (20g)", `%${tn.toFixed(2)} (${tn - tn20 >= 0 ? "+" : ""}${(tn - tn20).toFixed(2)})`, tn - tn20 >= 0.5);
  const ir = S["^IRX"]?.[i];
  if (tn > 0 && ir > 0) add("CURVE", "Getiri eğrisi (10y − 3ay)", `${(tn - ir >= 0 ? "+" : "")}${(tn - ir).toFixed(2)}`, tn - ir < 0);
  const ud = ch(S.UUP, i, 20);
  if (ud != null) add("DOLLAR", "Dolar (UUP, 20g)", pct(ud), ud >= 0.03);
  return I;
}
export function fmtRadar(items, stats) {
  if (!items?.length) return null;
  const n = items.filter(x => x.a).length, k = n >= 3 ? "3" : n >= 2 ? "2" : n >= 1 ? "1" : "0", s = stats?.byCount?.[k];
  const hot = items.filter(x => x.a && stats?.ind?.[x.k]?.ok);                     // ölçümde güvenilir çıkan göstergelerden alarm verenler
  const verdict = hot.length ? `⚠️ DİKKAT — ${hot.map(x => `${x.n.split(" (")[0]} (geçmişte düşüş riski ×${stats.ind[x.k].lift})`).join(", ")} · küçük pozisyon, CALL'larda temkin`
    : n ? "bilgi (alarm veren göstergeler ölçümde güvenilir değil)" : "sakin";
  return [`🛰️ RİSK RADARI: ${n}/${items.length} alarm → ${verdict}`,
    `   ${items.filter(x => x.a).map(x => `⚠️ ${x.n} ${x.v}`).join(" · ") || "alarm yok"}` + (s?.n ? `\n   Geçmişte ${k === "3" ? "3+" : k} alarmlı günlerden sonra 20 günde ≥%7 düşüş: %${Math.round(s.p * 100)} (normal %${Math.round(stats.base * 100)})` : "")].join("\n");
}
