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

// 10) Hafta sonu BTC 48s şok köprüsü (gölge: Pazartesi açılış risk-off baskısı)
export function haftaSonuBtcKoprusu(btcRows, esik = -0.06) {
  const c = (btcRows || []).filter(x => (x?.close ?? x?.c) > 0).map(x => x.close ?? x.c);
  if (c.length < 3) return null;
  const chg = c.at(-1) / c.at(-3) - 1;
  return { sok: chg <= esik, degisimPct: +(chg * 100).toFixed(2), metin: chg <= esik ? `⚠️ Hafta sonu BTC şoku (${(chg * 100).toFixed(1)}%) · açılışta temkin (bilgi)` : null };
}

// 11) Volatilite hedefli pozisyon çarpanı (gölge/ölçüm: 20g gerçekleşen portföy oynaklığı)
export function volHedefCarpan(eqLog, hedefVol = 0.16, win = 20) {
  const eq = (eqLog || []).map(x => +(x?.eq ?? x?.[1] ?? x)).filter(v => v > 0);
  if (eq.length < win + 1) return { carpan: 1, gercekVol: null };
  const sl = eq.slice(-(win + 1)), r = [];
  for (let i = 1; i < sl.length; i++) r.push(Math.log(sl[i] / sl[i - 1]));
  const m = r.reduce((s, v) => s + v, 0) / r.length;
  const v = Math.sqrt(r.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, r.length - 1)) * Math.sqrt(252);
  if (!(v > 0)) return { carpan: 1, gercekVol: 0 };
  return { carpan: +Math.min(1, Math.max(0.35, hedefVol / v)).toFixed(2), gercekVol: +(v * 100).toFixed(1) };
}

// 12) Uzun opsiyon roll / kısmi kâr ölçümü (yalnız LONG CALL / LONG PUT — opsiyon satışı/yazma YOK)
export function uzunRollOlcum(yol, { karEsik = 0.5, deltaEsik = 0.75, rollMaliyet = 0.03 } = {}) {
  if (!Array.isArray(yol) || yol.length < 2) return null;
  const p0 = +yol[0]?.px || 0; if (!(p0 > 0)) return null;
  const tutRet = (+yol.at(-1).px / p0) - 1;
  let kilit = 0, acik = 1, rollSay = 0, baz = p0;
  for (let i = 1; i < yol.length; i++) {
    const px = +yol[i]?.px || 0, dlt = Math.abs(+yol[i]?.delta || 0);
    if (!(px > 0)) continue;
    const r = px / baz - 1;
    if (rollSay === 0 && (r >= karEsik || dlt >= deltaEsik)) {
      kilit += 0.5 * (px / baz) * (1 - rollMaliyet);
      acik = 0.5 * (1 - rollMaliyet);
      baz = px; rollSay++;
    }
  }
  const son = (+yol.at(-1).px / baz) * acik;
  const rollRet = (kilit + son) - 1;
  return { rollSay, tutRet: +tutRet.toFixed(4), rollRet: +rollRet.toFixed(4), fark: +(rollRet - tutRet).toFixed(4) };
}

// 13) Gerçek kayma (slippage) defteri (bps; pozitif = aleyhte kayma)
export function kaymaKaydet(st, { sym, sinyalPx, dolumPx, yon = 1, tarih = new Date().toISOString().slice(0, 10) } = {}) {
  if (!st || !sym || !(sinyalPx > 0) || !(dolumPx > 0)) return null;
  const bps = +((((dolumPx - sinyalPx) / sinyalPx) * (yon < 0 ? -1 : 1)) * 10000).toFixed(1);
  st.kayma = [...(st.kayma || []), { d: tarih, sym, bps }].slice(-400);
  return { d: tarih, sym, bps };
}
export function kaymaKarne(st, obj = false) {
  const L = st?.kayma || [];
  if (!L.length) return obj ? null : "📉 Kayma defteri boş (henüz kaydedilmiş dolum yok).";
  const ort = L.reduce((s, x) => s + x.bps, 0) / L.length;
  const son = L.slice(-30), ort30 = son.reduce((s, x) => s + x.bps, 0) / son.length;
  const kotu = [...L].sort((a, b) => b.bps - a.bps)[0];
  if (obj) return { n: L.length, ort: +ort.toFixed(1), ort30: +ort30.toFixed(1) };
  return `📉 KAYMA KARNESİ (${L.length} işlem)\nOrt. kayma: ${ort >= 0 ? "+" : ""}${ort.toFixed(1)} bps · son ${son.length}: ${ort30 >= 0 ? "+" : ""}${ort30.toFixed(1)} bps\nEn yüksek kayma: ${kotu.sym} ${kotu.bps >= 0 ? "+" : ""}${kotu.bps} bps (${kotu.d})`;
}

// 14) /kiyas SYM1 SYM2 — iki hissenin 1A/3A getiri, oynaklık ve korelasyon kıyası
export function kiyasKomut(aSym, bSym, rowsA, rowsB, sigA = null, sigB = null) {
  const rA = retsOf(rowsA, 60), rB = retsOf(rowsB, 60);
  if (rA.length < 15 || rB.length < 15) return `Kıyas için yeterli veri yok: ${aSym} / ${bSym}`;
  const stat = (rows, r) => {
    const c = rows.filter(x => x?.close > 0).map(x => x.close);
    const g1 = c.length > 21 ? (c.at(-1) / c.at(-22) - 1) * 100 : null;
    const g3 = c.length > 63 ? (c.at(-1) / c.at(-64) - 1) * 100 : null;
    const m = r.reduce((s, v) => s + v, 0) / r.length;
    const vol = Math.sqrt(r.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, r.length - 1)) * Math.sqrt(252) * 100;
    return { son: c.at(-1), g1, g3, vol };
  };
  const A = stat(rowsA, rA), B = stat(rowsB, rB), corr = pearson(rA, rB);
  const f = v => v == null ? "—" : `${v >= 0 ? "+" : ""}${v.toFixed(1)}%`;
  return [
    `⚖️ KIYAS · ${aSym} vs ${bSym}`,
    `• ${aSym}: $${A.son.toFixed(2)} · 1A ${f(A.g1)} · 3A ${f(A.g3)} · oynaklık %${A.vol.toFixed(0)}${sigA?.signal ? ` · ${sigA.signal}` : ""}`,
    `• ${bSym}: $${B.son.toFixed(2)} · 1A ${f(B.g1)} · 3A ${f(B.g3)} · oynaklık %${B.vol.toFixed(0)}${sigB?.signal ? ` · ${sigB.signal}` : ""}`,
    `• 60g korelasyon: ${corr != null ? corr.toFixed(2) : "—"}`
  ].join("\n");
}

// 15) Uzun opsiyon pasif limit giriş (bid-mid) gölge ölçümü: kovalamadan girişin dolum ve getiriye etkisi (yalnız ALIM)
export function limitGirisOlcum(kayitlar, { pay = 0.5, maksSpread = 0.15 } = {}) {
  const L = (kayitlar || []).filter(x => x?.bid > 0 && x?.ask >= x.bid && x?.cikis > 0 && x?.kovalaPx > 0);
  if (!L.length) return null;
  let dol = 0, kovTop = 0, limTop = 0, tasarrufBps = 0;
  for (const x of L) {
    const mid = (x.bid + x.ask) / 2, sp = mid > 0 ? (x.ask - x.bid) / mid : 1;
    const limPx = x.bid + (x.ask - x.bid) * pay;
    const kovRet = x.cikis / x.kovalaPx - 1;
    kovTop += kovRet;
    const doldu = sp <= maksSpread && (x.sonraLow > 0 ? x.sonraLow <= limPx : x.kovalaPx <= limPx);
    if (doldu) {
      dol++;
      limTop += x.cikis / limPx - 1;
      tasarrufBps += ((x.kovalaPx - limPx) / x.kovalaPx) * 10000;
    }
  }
  return {
    n: L.length, dol, dolumOran: +(dol / L.length).toFixed(2),
    kovalaOrt: +(kovTop / L.length).toFixed(4),
    limitOrt: dol ? +(limTop / dol).toFixed(4) : null,
    tasarrufBps: dol ? +(tasarrufBps / dol).toFixed(1) : null
  };
}

// 16) Hacim opsiyonları için canlı pasif limit (bid-mid) özeti (yalnız ALIM, gölge)
export function hacimLimitOzet(book) {
  const rows = (book || [])
    .filter(o => /^Hacim/.test(o?.src) && !o.shadow && o.res && Number.isFinite(o.rret) && o.prem > 0)
    .map(o => {
      const bid = o.bid > 0 ? o.bid : (o.mid > 0 && o.sp > 0 ? +(o.mid * (1 - o.sp / 2)).toFixed(4) : null);
      const ask = o.ask > 0 ? o.ask : (o.mid > 0 && o.sp > 0 ? +(o.mid * (1 + o.sp / 2)).toFixed(4) : null);
      return { bid, ask, kovalaPx: o.gk?.[3] > 0 ? o.gk[3] : o.prem, cikis: o.prem * (1 + o.rret), sonraLow: o.gl > 0 ? o.gl : (o.gd?.l > 0 ? o.gd.l : null) };
    });
  return limitGirisOlcum(rows);
}
export const fmtLimitOzet = r => {
  if (!r?.n) return "";
  const p = v => v == null ? "—" : `${v >= 0 ? "+" : "−"}%${Math.round(Math.abs(v) * 100)}`;
  return `🎯 Pasif limit (bid-mid, gölge): ${r.dol}/${r.n} dolum (%${Math.round(r.dolumOran * 100)}) · limit ${p(r.limitOrt)} ↔ kovalama ${p(r.kovalaOrt)}${r.tasarrufBps != null ? ` · tasarruf ${r.tasarrufBps} bps` : ""}`;
};

// 17) Hacim opsiyonlarında spread ve güçlü hacim (volX) kırılımı (yalnız ölçüm)
export function hacimKirilim(book, fastIdeas = []) {
  const H = (book || []).filter(o => /^Hacim/.test(o?.src) && !o.shadow && o.res && Number.isFinite(o.rret));
  const oz = (arr, field) => arr.length ? {
    n: arr.length,
    win: +(arr.filter(x => x[field] > 0).length / arr.length).toFixed(2),
    avg: +(arr.reduce((s, x) => s + x[field], 0) / arr.length).toFixed(4)
  } : null;
  const spread = {
    dar: oz(H.filter(o => o.sp != null && o.sp <= 0.05), "rret"),
    orta: oz(H.filter(o => o.sp != null && o.sp > 0.05 && o.sp <= 0.08), "rret"),
    genis: oz(H.filter(o => o.sp != null && o.sp > 0.08), "rret")
  };
  const F = (fastIdeas || []).filter(x => x?.res && Number.isFinite(x.r) && x.volX >= 2.26);
  const ozR = arr => arr.length ? {
    n: arr.length,
    win: +(arr.filter(x => x.r > 0).length / arr.length).toFixed(2),
    avgR: +(arr.reduce((s, x) => s + x.r, 0) / arr.length).toFixed(2)
  } : null;
  const hacim = {
    standart: ozR(F.filter(x => x.volX < 3.08)),
    guclu: ozR(F.filter(x => x.volX >= 3.08))
  };
  if (!spread.dar && !spread.orta && !spread.genis && !hacim.standart && !hacim.guclu) return null;
  return { spread, hacim };
}
