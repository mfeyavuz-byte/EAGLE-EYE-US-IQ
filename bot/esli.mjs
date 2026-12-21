// 🔬 #106 CANLI ↔ GEÇMİŞ (Hisse AL), işlem işlem. İki soru: (1) kayıp yalnız erken sayım mı → her canlı alım, geçmişte AYNI YAŞTAKİ alımların ortalamasıyla kıyaslanır
// (2) gün içi sinyal kapanışta da AL mıydı → kapanışta sönen sinyalin sonucu ayrı. Yalnız ölçüm: karar değiştirmez.
import { HZ } from "./tradebook.mjs";
const dayOf = ts => new Date(ts).toISOString().slice(0, 10), av = a => (a.length ? +(a.reduce((s, v) => s + v, 0) / a.length).toFixed(4) : null);
export const YAS_MAX = HZ.m.days;
// Alımın a seans sonraki durumu: kapandıysa sonucu, açıksa o günün kapanışıyla getirisi. Mum yetmiyorsa null
export function durumAt(t, rows, a) {
  const j = rows.findIndex(r => dayOf(r.ts) >= t.d); if (j < 0 || j + a >= rows.length) return null;
  if (t.res && t.res !== "YOK" && t.ret != null && t.end <= dayOf(rows[j + a].ts)) return { k: 1, r: t.ret };
  const c = rows[j + a].close; return c > 0 ? { k: 0, r: c / t.entry - 1 } : null;
}
// Geçmiş (vkbf): yaş → { n, kapali: kapanan pay, win: kapananda isabet, kavg: kapanan ort., avg: açık + kapalı ort. }
export function yasTablo(done, R, max = YAS_MAX) {
  const T = {}; for (let a = 1; a <= max; a++) { const k = [], h = []; for (const t of done) { const x = R[t.sym] && durumAt(t, R[t.sym], a); if (!x) continue; h.push(x.r); if (x.k) k.push(x.r); }
    if (h.length) T[a] = { n: h.length, kapali: +(k.length / h.length).toFixed(3), win: k.length ? +(k.filter(v => v > 0).length / k.length).toFixed(3) : null, kavg: av(k), avg: av(h) }; }
  return T;
}
// Canlı: book (Hisse AL), rowsOf(sym) → bitmiş günlük mumlar, kapanisAL(sym, rows≤d) → "AL" | başka | null
export async function esliKiyas(book, yas, today, rowsOf, kapanisAL = null, { now = Date.now(), gun = 60 } = {}) {
  const S = [], xs = (book || []).filter(t => t.src === "Hisse AL" && t.res !== "YOK" && t.d < today && Date.parse(t.d) >= now - gun * 864e5);
  for (const t of xs) {
    const rows = ((await rowsOf(t.sym)) || []).filter(b => b.close > 0 && dayOf(b.ts) < today), j = rows.findIndex(r => dayOf(r.ts) >= t.d); if (j < 0) continue;
    const a = Math.min(YAS_MAX, rows.length - 1 - j); if (a < 1) continue; const x = durumAt(t, rows, a), g = yas?.[a]; if (!x) continue;
    const al = kapanisAL && dayOf(rows[j].ts) === t.d ? await Promise.resolve(kapanisAL(t.sym, rows.slice(0, j + 1))).catch(() => null) : null;
    S.push({ r: x.r, k: x.k, a, g, son: al == null ? null : al === "AL", gir: rows[j].close / t.entry - 1 });
  }
  if (!S.length) return null;
  const e = S.filter(s => s.g), f = e.map(s => s.r - s.g.avg), m = av(f), sd = f.length > 1 ? Math.sqrt(f.reduce((q, v) => q + (v - m) ** 2, 0) / (f.length - 1)) : 0, K = S.filter(s => s.k), Kg = K.filter(s => s.g?.win != null);
  const grup = b => { const q = S.filter(s => s.son === b); return { n: q.length, avg: av(q.map(s => s.r)), win: q.length ? +(q.filter(s => s.r > 0).length / q.length).toFixed(3) : null }; };
  return { d: today, n: S.length, kapali: K.length, win: K.length ? +(K.filter(s => s.r > 0).length / K.length).toFixed(3) : null, winG: Kg.length ? av(Kg.map(s => s.g.win)) : null,
    avg: av(S.map(s => s.r)), avgG: av(e.map(s => s.g.avg)), fark: m, t: sd > 0 ? +(m / (sd / Math.sqrt(f.length))).toFixed(2) : null, yas: av(S.map(s => s.a)), girKap: av(S.map(s => s.gir)), kapAL: grup(true), kapYok: grup(false) };
}
const P = v => (v == null ? "—" : `${v >= 0 ? "+" : "−"}%${Math.abs(v * 100).toFixed(1)}`), W = v => (v == null ? "—" : `%${Math.round(v * 100)}`);
export const fmtEsli = e => (e?.n ? `🔬 Hisse AL canlı ↔ geçmiş (${e.n} alım, ort. ${Math.round(e.yas)} seans): ${P(e.avg)} ↔ aynı yaşta ${P(e.avgG)}${e.t != null ? ` · ${Math.abs(e.t) >= 2 ? "fark anlamlı" : "fark şans sınırında"}` : ""} · kapananda isabet ${W(e.win)} ↔ ${W(e.winG)}${e.kapAL.n + e.kapYok.n ? ` · kapanışta AL kalan ${e.kapAL.n}: ${P(e.kapAL.avg)}, sönen ${e.kapYok.n}: ${P(e.kapYok.avg)}` : ""}` : "");
