// Aday hunisi ve giriş anı kaydırma özeti (bist-bot bot/olcum-suz.mjs düzeni).
// Hangi filtrenin sinyalleri elediğini ve gecikmenin getiriden ne kadar sildiğini ölçer.
export function huniOzet(adimlar) {
  if (!Array.isArray(adimlar) || !adimlar.length) return [];
  let prev = adimlar[0].n || 0;
  return adimlar.map((a, i) => {
    const n = Math.max(0, +a.n || 0), elenen = i ? Math.max(0, prev - n) : 0;
    const pay = i && prev > 0 ? +(elenen / prev * 100).toFixed(1) : 0;
    prev = n;
    return { ad: String(a.ad || ""), n, elenen, pay };
  });
}

export const huniMetni = rows => (!rows?.length ? ""
  : "Aday hunisi: " + rows.map((r, i) => (i ? `${r.ad} ${r.n} (−%${r.pay})` : `${r.ad} ${r.n}`)).join(" → "));

// Aynı sinyaller için anlık giriş (r0) ile gecikmiş giriş (r1) farkı
export function girisAni(r0, r1) {
  const d = [];
  for (let i = 0; i < Math.min(r0?.length || 0, r1?.length || 0); i++) {
    if (isFinite(r0[i]) && isFinite(r1[i])) d.push(r1[i] - r0[i]);
  }
  if (!d.length) return null;
  const ort = d.reduce((s, x) => s + x, 0) / d.length;
  const med = [...d].sort((a, b) => a - b)[Math.floor(d.length / 2)];
  return { n: d.length, ort: +ort.toFixed(4), med: +med.toFixed(4) };
}
