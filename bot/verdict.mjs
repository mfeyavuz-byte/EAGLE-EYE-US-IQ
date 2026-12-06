// HAFTALIK KARAR RAPORU — her fikir kaynağı için son 90 günün sonuçları: ortalama R + %90 güven aralığı.
//   alt sınır > 0 → ✅ güçlü (kanıt var) · üst sınır < 0 → ❌ kapatılmalı · arada → ⏳ izle (henüz kanıt yok) · n < 15 → veri az.
// Sezgiyle değil istatistikle karar: küçük örnekte şanslı/şanssız seri yanıltmasın.
// Ayrıca kullanıcının kendi işlemleri (/aldim → /sattim fiyatlı): bot fikri mi, kendi kararı mı → ayrı ayrı sonuç (% getiri).
export const VERDICT = { DAYS: 90, MIN_N: 15, Z: 1.645 };

export function verdictOf(xs, minN = VERDICT.MIN_N) {
  const n = xs.length, m = n ? xs.reduce((a, x) => a + x, 0) / n : null;
  if (n < minN) return { n, m, v: "veri az" };
  const sd = Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (n - 1)), se = sd / Math.sqrt(n);
  const lo = m - VERDICT.Z * se, hi = m + VERDICT.Z * se;
  return { n, m, lo, hi, v: lo > 0 ? "✅ güçlü" : hi < 0 ? "❌ kapat" : "⏳ izle" };
}

// fast: gün içi defter (ani hareket + kurulum) · ta: formasyon + 200 WMA defteri → [{ lab, r: [R] }]
export function verdictGroups({ fast = [], ta = [] }, now = Date.now()) {
  const from = now - VERDICT.DAYS * 864e5, g = {};
  const add = (lab, r) => (g[lab] ||= []).push(r);
  for (const it of fast) if (it.res && it.res !== "geçersiz" && Number.isFinite(it.r) && it.ts >= from)
    add(it.src === "setup" ? `Kurulum ${it.setup} ${it.dir === "C" ? "CALL" : "PUT"}` : `${it.kind === "burst" ? "Ani hareket" : "Dönüş"} ${it.dir === "C" ? "CALL" : "PUT"}`, it.r);
  for (const b of ta) { const t = b.ts ?? Date.parse(b.d + "T20:00:00Z");
    if (b.res && b.res !== "geçersiz" && Number.isFinite(b.r) && t >= from) add(b.src === "wma" ? `200 WMA ${b.name}` : `Formasyon ${b.name} ${b.dir === "C" ? "CALL" : "PUT"}`, b.r); }
  return Object.entries(g).map(([lab, r]) => ({ lab, r }));
}

const sR = x => `${x >= 0 ? "+" : ""}${x.toFixed(2)}R`, sP = x => `${x >= 0 ? "+" : "−"}%${Math.abs(x * 100).toFixed(0)}`;
export function fmtVerdict(groups, mine = []) {
  const L = [`🧮 HAFTALIK KARAR (son ${VERDICT.DAYS} gün · %90 güven aralığı)`];
  const rows = groups.map(g => ({ ...g, ...verdictOf(g.r) })).sort((a, b) => (b.m ?? -9) - (a.m ?? -9));
  if (!rows.length) L.push("Henüz sonuçlanmış fikir yok.");
  for (const x of rows) L.push(`${x.v === "veri az" ? "•" : x.v.split(" ")[0]} ${x.lab}: ${x.n} fikir · ort ${x.m == null ? "—" : sR(x.m)}` +
    (x.lo != null ? ` (${sR(x.lo)} … ${sR(x.hi)}) → ${x.v.split(" ").slice(1).join(" ")}` : ` → veri az (≥ ${VERDICT.MIN_N} gerekli)`));
  const mt = myStats(mine);
  if (mt) L.push("", mt);
  return L.join("\n");
}

// Kullanıcının işlemleri: [{ ret, bot, d }] → özet satırları
export function myStats(trades) {
  const t = (trades || []).filter(x => Number.isFinite(x.ret));
  if (!t.length) return null;
  const line = (lab, a) => a.length ? `${lab}: ${a.length} işlem · ort ${sP(a.reduce((p, x) => p + x.ret, 0) / a.length)} · kazanan %${Math.round(a.filter(x => x.ret > 0).length / a.length * 100)}` : null;
  return ["👤 SENİN İŞLEMLERİN (/aldim → /sattim fiyatlı)", line("Tümü", t), line("🦾 Bot fikriyle", t.filter(x => x.bot)), line("🧠 Kendi kararınla", t.filter(x => !x.bot))].filter(Boolean).join("\n");
}

// /aldim anında: aynı sembol ve yönde son 2 günde bot fikri var mı (gün içi defter, formasyon/200 WMA, tutuş listesi)
export function isBotIdea({ sym, type }, { fast = [], ta = [], holdTxt = "" } = {}, now = Date.now()) {
  const from = now - 2 * 864e5;
  if (fast.some(it => it.sym === sym && it.dir === type && it.ts >= from)) return true;
  if (ta.some(b => b.sym === sym && b.dir === type && (b.ts ?? Date.parse(b.d + "T20:00:00Z")) >= from)) return true;
  return type === "C" && new RegExp(`(^|\\n)(⭐ )?${sym.replace(".", "\\.")} ~`).test(holdTxt || "");
}
