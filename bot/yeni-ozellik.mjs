// Yeni trader asistanı, risk/korelasyon ve gölge sinyal yardımcıları (ABD).
// Tüm sinyal/korelasyon işlevleri saf ve gölge amaçlıdır; canlı alım-satım kararını kendiliğinden değiştirmez.

const retsOf = (rows, win) => {
  const c = (rows || []).filter(b => b?.close > 0).slice(-(win + 1)).map(b => b.close);
  const r = []; for (let i = 1; i < c.length; i++) r.push(c[i] / c[i - 1] - 1);
  return r;
};
const pearson = (a, b) => {
  const n = Math.min(a.length, b.length); if (n < 15) return null;
  const x = a.slice(-n), y = b.slice(-n);
  const mx = x.reduce((s, v) => s + v, 0) / n, my = y.reduce((s, v) => s + v, 0) / n;
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) { const vx = x[i] - mx, vy = y[i] - my; num += vx * vy; dx += vx * vx; dy += vy * vy; }
  return dx > 0 && dy > 0 ? +(num / Math.sqrt(dx * dy)).toFixed(3) : null;
};

// 1) Portföy korelasyon freni (gölge/ölçüm): yeni hissenin açık pozisyonlarla 60g korelasyonu
export function portKorelasyon(symRows, openRowsMap, { win = 60, esik = 0.75 } = {}) {
  const r0 = retsOf(symRows, win); if (r0.length < 15) return null;
  const list = [];
  for (const [sym, rows] of Object.entries(openRowsMap || {})) {
    const c = pearson(r0, retsOf(rows, win));
    if (c != null) list.push({ sym, c });
  }
  if (!list.length) return null;
  list.sort((a, b) => b.c - a.c);
  const ort = +(list.reduce((s, x) => s + x.c, 0) / list.length).toFixed(3);
  return { n: list.length, ort, max: list[0].c, enYakin: list[0].sym, uyari: ort > esik, carpan: ort > esik ? 0.5 : 1 };
}

// 2) RS 52H erken kırılım gölge etiketi: fiyat henüz 52H zirveyi kırmadan Hisse/SPY oranı 52H zirvede
export function rsZirve52(rows, spyRows, win = 252) {
  const n = Math.min(rows?.length || 0, spyRows?.length || 0); if (n < 60) return null;
  const a = rows.slice(-Math.min(n, win)), b = spyRows.slice(-Math.min(n, win));
  const m = Math.min(a.length, b.length), rs = [];
  for (let i = 0; i < m; i++) if (a[i]?.close > 0 && b[i]?.close > 0) rs.push(a[i].close / b[i].close);
  if (rs.length < 60) return null;
  const rsSon = rs.at(-1), rsMaxOnceki = Math.max(...rs.slice(0, -1));
  const pxSon = a.at(-1).close, pxMaxOnceki = Math.max(...a.slice(0, -1).map(x => x.high || x.close));
  const uzak = +((pxSon / pxMaxOnceki - 1) * 100).toFixed(2);
  return { kirilim: rsSon > rsMaxOnceki && pxSon < pxMaxOnceki, rsYeni: rsSon > rsMaxOnceki, fiyatZirveUzak: uzak };
}

// 3) Ucuz Vega / düşük IV + sıkışma (60–90 DTE, yalnız ALIM opsiyon taraması — gölge)
export function ucuzVegaAday(chain, { ivRank, ttmOn, spot, minDte = 60, maxDte = 90, maxIvr = 20, maxSpread = 0.12 } = {}) {
  if (!ttmOn || !(ivRank >= 0 && ivRank <= maxIvr) || !(spot > 0)) return [];
  return (chain || []).filter(o => {
    const dte = o?.dte ?? 0, bid = +o?.bid || 0, ask = +o?.ask || 0, mid = (bid + ask) / 2;
    const sp = mid > 0 ? (ask - bid) / mid : 1;
    const dlt = Math.abs(+o?.delta || 0);
    return (o?.type === "C" || o?.type === "P") && dte >= minDte && dte <= maxDte && bid > 0 && ask >= bid && sp <= maxSpread && dlt >= 0.4 && dlt <= 0.65;
  }).sort((a, b) => ((a.ask - a.bid) / (a.ask + a.bid)) - ((b.ask - b.bid) / (b.ask + b.bid))).slice(0, 3);
}

// 4) /hesap SEMBOL GİRİŞ STOP [RİSK%] — pozisyon boyutlayıcı (yalnız ALIM: stop < giriş)
export function hesapKomut(args, equity = 100000) {
  const [sym0, g0, s0, r0] = String(args || "").trim().split(/\s+/);
  const sym = (sym0 || "").toUpperCase(), g = +String(g0 || "").replace(",", "."), s = +String(s0 || "").replace(",", ".");
  const riskPct = r0 ? Math.min(5, Math.max(0.1, +String(r0).replace(",", "."))) : 1;
  if (!sym || !(g > 0) || !(s > 0) || s >= g) return "Kullanım: /hesap NVDA 140 132 [risk%]\n(AL için stop < giriş olmalı; varsayılan risk %1)";
  const eq = equity > 0 ? equity : 100000, riskUsd = eq * (riskPct / 100), diff = g - s;
  const qty = Math.floor(riskUsd / diff), tutar = qty * g, pay = (tutar / eq) * 100;
  return [
    `🧮 POZİSYON HESABI · ${sym}`,
    `Giriş $${g} · Stop $${s} (mesafe −%${((diff / g) * 100).toFixed(1)})`,
    `Risk %${riskPct} ($${Math.round(riskUsd).toLocaleString("en-US")}) → ${qty} adet · $${Math.round(tutar).toLocaleString("en-US")} (portföy %${pay.toFixed(1)})`,
    `Hedefler: 2R $${(g + 2 * diff).toFixed(2)} · 3R $${(g + 3 * diff).toFixed(2)}`
  ].join("\n");
}

// 5) Seviyeye %1 kala ön bildirim
export function yaklasmaUyari(items, pxOf, esik = 0.01) {
  const out = [];
  for (const it of items || []) {
    const px = +pxOf?.(it.sym); if (!(px > 0) || !(it.seviye > 0)) continue;
    const f = Math.abs(px - it.seviye) / it.seviye;
    if (f > 0 && f <= esik) out.push({ sym: it.sym, tip: it.tip || "seviye", seviye: it.seviye, px, uzakPct: +(f * 100).toFixed(2), metin: `🔔 ${it.sym} ${it.tip || "seviye"} ($${it.seviye}) yaklaştı: $${px} (%${(f * 100).toFixed(2)})` });
  }
  return out;
}

// 6) Kişisel işlem günlüğü & disiplin karnesi (plan ↔ fomo/erken/haber)
export const ETIKETLER = ["plan", "fomo", "erken", "haber"];
export function gunlukEkle(st, raw, today = new Date().toISOString().slice(0, 10)) {
  const p = String(raw || "").trim().split(/\s+/);
  const sym = (p[0] || "").toUpperCase(), ret = +String(p[1] || "").replace(",", ".").replace("%", ""), tag = (p[2] || "plan").toLowerCase().replace(/^#/, "");
  if (!sym || !Number.isFinite(ret) || !ETIKETLER.includes(tag)) return `Kullanım: /gunluk ekle NVDA +4.5 plan\nEtiketler: ${ETIKETLER.join(", ")}`;
  st.gunluk = [...(st.gunluk || []), { d: today, sym, ret: +ret.toFixed(2), tag }].slice(-500);
  return `📓 Kaydedildi: ${sym} ${ret >= 0 ? "+" : ""}${ret.toFixed(2)}% (#${tag})`;
}
export function gunlukKarne(st) {
  const L = st?.gunluk || []; if (!L.length) return "📓 Günlük boş. Ekle: /gunluk ekle NVDA +4.5 plan (etiketler: plan, fomo, erken, haber)";
  const by = {}; for (const x of L) { (by[x.tag] ||= []).push(x.ret); }
  const sat = Object.entries(by).map(([k, a]) => {
    const win = Math.round(a.filter(v => v > 0).length / a.length * 100);
    const ort = a.reduce((s, v) => s + v, 0) / a.length;
    return `• #${k}: ${a.length} işlem · isabet %${win} · ort ${ort >= 0 ? "+" : ""}${ort.toFixed(2)}%`;
  });
  return [`📓 İŞLEM GÜNLÜĞÜ (${L.length} kayıt)`, ...sat].join("\n");
}

// 7) Aylık birleşik özet (gerçek K/Z + kayma + otopsi)
export function aylikBirlesikOzet({ ay, abd, bist, otopsi } = {}) {
  const L = [`📅 AYLIK BİRLEŞİK ÖZET · ${ay || ""}`];
  if (abd) L.push(`🇺🇸 ABD Paper: ${abd.pnl >= 0 ? "+" : "−"}$${Math.abs(Math.round(abd.pnl || 0)).toLocaleString("en-US")}${abd.es != null ? ` · giriş kayması %${(abd.es * 100).toFixed(1)}` : ""}${abd.xg != null ? ` · çıkış farkı %${(abd.xg * 100).toFixed(1)}` : ""}`);
  if (bist) L.push(`🇹🇷 BIST Eagle: işlem ${bist.islem >= 0 ? "+" : "−"}${Math.abs(Math.round(bist.islem || 0)).toLocaleString("tr-TR")}₺ · faiz +${Math.round(bist.faiz || 0).toLocaleString("tr-TR")}₺`);
  if (otopsi) L.push(otopsi);
  return L.join("\n");
}

// 8) Tek sabah brifingi (≤ 10 satır)
export function sabahBrifing({ rejim, acikRisk, makro, kararlar = [], ulke = "ABD" } = {}) {
  const hazir = kararlar.filter(k => k.hazir);
  return [
    `☀️ SABAH BRİFİNGİ (${ulke})`,
    rejim ? `🌐 Rejim: ${rejim}` : "",
    acikRisk ? `🛡️ Açık risk: ${acikRisk}` : "",
    makro?.length ? `📅 Bugün makro: ${makro.join(" · ")}` : "📅 Bugün kritik makro yok",
    hazir.length ? `🔔 Hazır karar (${hazir.length}): ${hazir.map(k => k.ad).join(" · ")}` : "🗓 Hazır bekleyen karar yok"
  ].filter(Boolean).join("\n");
}

// 9) /karar inline butonları (≤ 64 bayt callback) ve durum kaydı
export function kararButonlari(kararlar = [], durum = {}) {
  return kararlar.filter(k => k.hazir && !durum[k.id]).slice(0, 4).map(k => [
    { text: `✅ Onayla: ${k.ad.slice(0, 18)}`, data: `/karar onayla ${k.id}`.slice(0, 64) },
    { text: "⏸ Beklet", data: `/karar beklet ${k.id}`.slice(0, 64) }
  ]);
}
export function kararAksiyon(st, args, list, today = new Date().toISOString().slice(0, 10)) {
  const [act, id] = String(args || "").trim().split(/\s+/);
  if (!/^(onayla|beklet)$/i.test(act || "") || !id) return null;
  const k = (list || []).find(x => x.id === id); if (!k) return `Karar bulunamadı: ${id}`;
  st.kararDurum = { ...(st.kararDurum || {}), [id]: { durum: act.toLowerCase(), d: today } };
  return `${act.toLowerCase() === "onayla" ? "✅ Onay kaydedildi" : "⏸ Beklemeye alındı"}: ${k.ad} (${today})`;
}
