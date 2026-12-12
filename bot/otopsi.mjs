// 🔬 KAYIP OTOPSİSİ (#86, tradermonty signal-postmortem) — opsiyon karnesindeki kayıplar NEDEN kaybetti? Site (kanıt karnesi altında) = pazar Telegram'ı.
// Sıra (ilk tutan sınıf): boşluk (stop açılışta aşıldı) · piyasa (SPY aynı dönemde ≥ %2 ters) · stop dar (stop sonrası 10 günde giriş fiyatı geri alındı)
//   · yanlış yön (dayanak ≥ %1 ters) · zaman/oynaklık (dayanak doğru ya da yatay, opsiyon yine kaybetti → theta/IV)
export const OTO = { N: 60, SPY: 0.02, U: 0.01, AFTER: 10 };
export const OTO_LAB = { bosluk: "boşlukla stop", piyasa: "piyasa ters", dar: "stop dar (sonra döndü)", yon: "yanlış yön", zaman: "zaman/oynaklık (theta, IV)" };
export const OTO_TIP = { bosluk: "gece riski: bilanço/haber öncesi küçük tut", piyasa: "rejim/QQQ kapısına bak", dar: "stop mesafesi (ATR katı) ölçülmeli", yon: "sinyal kalitesi: süzgeç adayları", zaman: "vade uzat ya da ITM (vega/theta payı küçük)" };
const dOf = b => new Date(b.ts).toISOString().slice(0, 10), at = (r, d) => { let i = -1; for (let k = 0; k < (r || []).length; k++) if (dOf(r[k]) <= d) i = k; return i; };
export function classify(o, rows, spy) {
  const sg = o.dir === "P" ? -1 : 1, u = o.S > 0 && o.Sx > 0 ? sg * (o.Sx / o.S - 1) : null, ie = at(rows, o.end);
  if (o.res === "STOP" && ie >= 0 && sg * (rows[ie].open - o.stop) < 0) return "bosluk";
  const a = at(spy, o.d), b = at(spy, o.end); if (a >= 0 && b > a && sg * (spy[b].close / spy[a].close - 1) <= -OTO.SPY) return "piyasa";
  if (o.res === "STOP" && ie >= 0 && rows.slice(ie + 1, ie + 1 + OTO.AFTER).some(x => sg * (x.close - o.S) > 0)) return "dar";
  if (u != null && u <= -OTO.U) return "yon";
  return "zaman";
}
// karne → son N kayıp sınıflaması (getiri = gerçek fiyat rret, yoksa ret)
export async function otopsi(karne, rowsOf, spy) {
  const L = (karne || []).filter(o => o.res && !o.shadow && o.end && (o.rret ?? o.ret) < 0).slice(-OTO.N), C = {};
  for (const o of L) { const k = classify(o, (await rowsOf(o.sym).catch(() => null)) || [], spy || []); (C[k] ||= { n: 0, s: 0 }).n++; C[k].s += o.rret ?? o.ret; }
  return { n: L.length, cls: Object.entries(C).map(([k, v]) => ({ k, n: v.n, avg: +(v.s / v.n).toFixed(4) })).sort((a, b) => b.n - a.n) };
}
export const fmtOto = O => (O?.n ? `🔬 Kayıp otopsisi (son ${O.n} opsiyon kaybı): ${O.cls.map(c => `${OTO_LAB[c.k]} %${Math.round(c.n / O.n * 100)}`).join(" · ")}\n   En çok: ${OTO_LAB[O.cls[0].k]} → ${OTO_TIP[O.cls[0].k]}` : null);
