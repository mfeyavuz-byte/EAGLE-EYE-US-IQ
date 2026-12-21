// 🧪 #107 UÇ KAZANÇ TESTİ (Hacim): kâr birkaç büyük işleme mi bağlı? En iyi 3 çıkınca ortalama, ortanca, gün bloklu bootstrap alt sınırı.
// pay: Hacim'e ayrılan toplam pay (açıkta en çok 15 fikir → işlem başı pay/15). Yalnız ölçüm; pay (optpaper HACIM_PAY) kullanıcı onayı olmadan değişmez.
export const UC = { MIN: 20, ACIK: 15, PAY: [0.03, 0.05, 0.08], B: 1000 };
const av = a => a.reduce((s, v) => s + v, 0) / a.length, r4 = v => +v.toFixed(4);
export function ucTest(book) {
  const xs = (book || []).filter(o => /^Hacim/.test(o.src) && !o.shadow && o.res && Number.isFinite(o.rret)).map(o => ({ d: o.d, r: o.rret })).sort((a, b) => (a.d < b.d ? -1 : 1));
  if (xs.length < UC.MIN) return xs.length ? { n: xs.length, az: 1 } : null;
  const s = xs.map(x => x.r).sort((a, b) => b - a), G = Object.values(xs.reduce((o, x) => ((o[x.d] ||= []).push(x.r), o), {}));
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, bs = [];
  for (let i = 0; i < UC.B; i++) { const a = []; for (let k = 0; k < G.length; k++) a.push(...G[Math.floor(rnd() * G.length)]); bs.push(av(a)); }
  bs.sort((a, b) => a - b); const avg3 = av(s.slice(3)), lo = bs[Math.floor(UC.B * 0.05)];
  const pay = UC.PAY.map(p => { let e = 1, tepe = 1, dd = 0; for (const g of G) { e *= 1 + g.reduce((q, r) => q + r, 0) * p / UC.ACIK; tepe = Math.max(tepe, e); dd = Math.min(dd, e / tepe - 1); } return { p, r: r4(e - 1), dd: r4(dd) }; });
  return { n: xs.length, gun: G.length, avg: r4(av(s)), med: r4((s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2), avg3: r4(avg3), lo: r4(lo), ok: avg3 > 0 && lo > 0, pay };
}
const P = v => `${v >= 0 ? "+" : "−"}%${Math.abs(v * 100).toFixed(1)}`;
export const fmtUc = u => (!u ? "" : u.az ? `🧪 Hacim uç testi: ${u.n} sonuç, en az ${UC.MIN} gerek` : `🧪 Hacim uç testi (${u.n} işlem, ${u.gun} gün): ortalama ${P(u.avg)} · en iyi 3 çıkınca ${P(u.avg3)} · ortanca ${P(u.med)} · %95 alt sınır ${P(u.lo)} → ${u.ok ? "kâr birkaç işleme bağlı değil" : "kâr birkaç büyük işleme bağlı"} · pay ${u.pay.map(x => `%${x.p * 100}: hesap ${P(x.r)}, düşüş ${P(x.dd)}`).join(" | ")}`);
