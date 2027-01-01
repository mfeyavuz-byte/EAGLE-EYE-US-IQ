// 🗓 #108 KARAR TAKVİMİ: her ölçüm için "kaç işlemde, hangi sonuçta, ne yapılacak" BAŞTAN yazılı. Eşik dolunca tek mesaj; hiçbir şey kendiliğinden değişmez, karar kullanıcının.
// Ayrıca: 🧯 kaynağa göre hisse risk payı (kaynakCarpan) ve Hacim ↔ Hacim ⚡ gün kümeli kıyas.
import { ucTest } from "./uctest.mjs";
import { gecOzet, GEC } from "./gecikme.mjs";
const av = a => a.reduce((s, v) => s + v, 0) / a.length, r4 = v => +v.toFixed(4), p = v => (v == null ? "—" : `${v >= 0 ? "+" : "−"}%${Math.round(Math.abs(v) * 100)}`);
// Kapanan işlemlerin $ serisinden (kümülatif): < 10 işlem ya da artı ortalama → 1 · eksi → 0,5 · anlamlı eksi (t ≤ −2) → 0,25. Yalnız YENİ paper alımının boyu; açık pozisyon satılmaz.
export function kaynakCarpan(L) {
  const c = L?.cum || []; if (!(L?.n >= 10) || c.length < 10) return 1; const x = c.map((v, i) => v - (i ? c[i - 1] : 0)).slice(L.n > c.length ? 1 : 0), m = av(x);
  if (m >= 0) return 1; const s = Math.sqrt(x.reduce((a, v) => a + (v - m) ** 2, 0) / (x.length - 1)); return !s || m / (s / Math.sqrt(x.length)) <= -2 ? 0.25 : 0.5;
}
// Hacim (normal) ↔ Hacim ⚡: aynı gün açılanlar tek küme (gün ortalaması), gün bloklu yeniden örnekleme ile farkın %90 aralığı
export function hacimKiyas(book, B = 1000) {
  const X = (book || []).filter(o => /^Hacim/.test(o.src) && !o.shadow && o.res && Number.isFinite(o.rret)), a = X.filter(o => !/⚡/.test(o.src)), b = X.filter(o => /⚡/.test(o.src)); if (!a.length || !b.length) return null;
  const D = [...new Set(X.map(o => o.d))], g = D.map(d => [a, b].map(L => L.filter(o => o.d === d).map(o => o.rret))), gort = i => { const y = g.map(x => x[i]).filter(x => x.length).map(av); return y.length ? av(y) : null; };
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, f = [];
  for (let k = 0; k < B; k++) { const s = D.map(() => g[Math.floor(rnd() * g.length)]), u = s.flatMap(x => x[0]), v = s.flatMap(x => x[1]); if (u.length && v.length) f.push(av(u) - av(v)); }
  f.sort((x, y) => x - y); return { n: [a.length, b.length], gun: D.length, ort: [r4(av(a.map(o => o.rret))), r4(av(b.map(o => o.rret)))], gort: [gort(0), gort(1)].map(v => (v == null ? null : r4(v))), ar: f.length ? [r4(f[Math.floor(f.length * 0.05)]), r4(f[Math.floor(f.length * 0.95)])] : null };
}
export function kararlar(st) {
  const bk = st?.optKarne || [], u = ucTest(bk), k = hacimKiyas(bk), g3 = gecOzet(bk)?.k?.[3], e = st?.esli, un = u?.n || 0, ug = u?.gun || 0, kn = k ? Math.min(...k.n) : 0;
  return [
    { id: "hacimpay", ad: "Hacim payı büyüsün mü", n: un, hedef: 100, hazir: un >= 100 && ug >= 30, ek: `${ug}/30 gün`, kural: "En iyi 3 işlem çıkınca da artı ve %95 alt sınır artıysa pay %3'ten %5'e çıkar", sonuc: u && !u.az ? `ortalama ${p(u.avg)}, en iyi 3 çıkınca ${p(u.avg3)}, alt sınır ${p(u.lo)} → ${u.ok ? "şart sağlandı" : "şart sağlanmadı"}` : "" },
    { id: "gecikme", ad: "Hacim gerçek fiyatla da kazandırıyor mu", n: g3?.n || 0, hedef: GEC.KARAR, hazir: (g3?.n || 0) >= GEC.KARAR, kural: "3 dakika sonraki gerçek fiyatla ortalama artı değilse Hacim payı büyütülmez", sonuc: g3 ? `3 dk sonra ${p(g3.gercek)}, karne ${p(g3.karne)} → ${g3.gercek > 0 ? "şart sağlandı" : "şart sağlanmadı"}` : "" },
    { id: "hacimtur", ad: "Pay Hacim'e mi Hacim ⚡'ye mi", n: kn, hedef: 50, hazir: kn >= 50, kural: "Farkın %90 aralığı sıfırı içermiyorsa pay iyi olana kayar", sonuc: k ? `Hacim ${p(k.ort[0])} (${k.n[0]}), Hacim ⚡ ${p(k.ort[1])} (${k.n[1]}), fark aralığı ${p(k.ar?.[0])} … ${p(k.ar?.[1])} → ${k.ar && (k.ar[0] > 0 || k.ar[1] < 0) ? "şart sağlandı" : "fark kanıtlı değil"}` : "" },
    { id: "hisseal", ad: "Hisse AL paper alımı sürsün mü", n: e?.n || 0, hedef: 20, hazir: (e?.n || 0) >= 20, kural: "Canlı sonuç geçmişten anlamlı kötüyse (t ≤ −2) alım durur", sonuc: e?.n ? `canlı ${p(e.avg)}, geçmiş ${p(e.avgG)}${e.t != null ? `, t ${e.t}` : ""}` : "" },
  ];
}
export const fmtKarar = k => [`🗓 KARAR ZAMANI: ${k.ad}`, `${k.n} işlem doldu (hedef ${k.hedef}).`, `Baştan yazılan kural: ${k.kural}.`, k.sonuc && `Sonuç: ${k.sonuc}`, "Karar senin; bot kendiliğinden değiştirmez."].filter(Boolean).join("\n");
export const kararOzet = st => ["🗓 KARAR TAKVİMİ", ...kararlar(st).map(k => `${k.hazir ? "🔔" : "⏳"} ${k.ad}: ${k.n}/${k.hedef}${k.ek ? ` (${k.ek})` : ""}${k.sonuc ? " · " + k.sonuc : ""}`)].join("\n");
export async function kararStep(st, today, send) { const S = (st.kararS ||= {}); let n = 0; for (const k of kararlar(st)) if (k.hazir && !S[k.id] && await send(fmtKarar(k))) { S[k.id] = today; n++; } return n; }
