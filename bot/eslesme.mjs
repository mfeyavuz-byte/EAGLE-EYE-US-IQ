// İşlem bazında eşleştirilmiş fark (bist-bot bot/eslesme.mjs karşılığı).
// Aynı işlem (sembol + giriş günü) taban ↔ aday koşuda eşlenir; değişen işlem 0 ise sonuç geçersiz.
export const ESL = { P: 0.05, DONEM: 3, MIN: 20, PLASEBO: 95 };

const tohum = s => { let x = (s >>> 0) || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; };

export const islemOzet = L => (L || []).filter(m => m?.sym && m.open).map(m => [m.sym, m.open, m.close || "", +(m.pnl || 0), +(m.notional || 0)]);

export function eslestir(taban, aday, { n = 2000, seed = 20261220 } = {}) {
  if (!Array.isArray(taban) || !Array.isArray(aday)) return null;
  const k = x => x[0] + "|" + x[1], B = new Map(taban.map(x => [k(x), x])), X = new Map(aday.map(x => [k(x), x]));
  const K = [...new Set([...B.keys(), ...X.keys()])], d = []; let yalnizTaban = 0, yalnizAday = 0, farkli = 0;
  for (const key of K) {
    const b = B.get(key), x = X.get(key);
    if (b && x && b[2] === x[2] && b[3] === x[3] && b[4] === x[4]) continue;
    if (!x) yalnizTaban++; else if (!b) yalnizAday++; else farkli++;
    d.push([(x || b)[1], (x?.[3] || 0) - (b?.[3] || 0)]);
  }
  const E = { toplam: K.length, degisen: d.length, yalnizTaban, yalnizAday, farkli };
  if (!d.length) return { ...E, gecersiz: true };
  d.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const v = d.map(x => x[1]), top = v.reduce((a, b) => a + b, 0), r = tohum(seed); let ust = 0, alt = 0;
  for (let i = 0; i < n; i++) { let s = 0; for (const x of v) s += r() < 0.5 ? -x : x; if (s >= top) ust++; if (s < top) alt++; }
  const c = Math.ceil(v.length / 3), donem = [0, 1, 2].map(i => v.slice(i * c, (i + 1) * c).reduce((a, b) => a + b, 0));
  return { ...E, gecersiz: false, top: +top.toFixed(2), ort: +(top / v.length).toFixed(2), p: +((ust + 1) / (n + 1)).toFixed(4), yuzdelik: +(alt / n * 100).toFixed(1), donem: donem.map(z => +z.toFixed(2)), donemPoz: donem.filter(z => z > 0).length };
}

export const islemKanit = e => !!e && !e.gecersiz && e.top > 0 && e.p < ESL.P && e.yuzdelik >= ESL.PLASEBO && e.donemPoz === ESL.DONEM && e.degisen >= ESL.MIN;
export const islemTers = e => !!e && !e.gecersiz && e.top < 0 && e.donem.filter(x => x < 0).length >= 2;
export const islemMetni = e => (!e ? "işlem eşleşmesi yok"
  : e.gecersiz ? `⊘ GEÇERSİZ: ${e.toplam} işlemin hiçbiri değişmedi`
  : `işlem: ${e.degisen}/${e.toplam} değişti (taban ${e.yalnizTaban} · aday ${e.yalnizAday} · farklı ${e.farkli}) · fark ${e.top >= 0 ? "+" : ""}${e.top} · p=${e.p} · plasebo %${e.yuzdelik} · dönem ${e.donemPoz}/3`);
