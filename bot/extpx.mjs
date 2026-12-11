// 🌙 SEANS DIŞI FİYAT (#33) — açılış öncesi (04:00–09:30) · kapanış sonrası (16:00–20:00) · gece (21:00–04:00, 23/5 işlem) son fiyatı
// tüm evren için 10 dk'da bir → panel gist ext.json (yalnız site). Kaynak: Yahoo v7 (öncesi/sonrası; gece alanı varsa o) — gece Yahoo boşsa
// Alpaca overnight → boats → delayed_sip beslemesi. Değişim = son NORMAL seans kapanışına göre. BOT DAR: yalnız ⭐ listen + açık pozisyonun ≥ %5 hareketi Telegram'a, bir kez.
import { extQuotesY } from "../data/yahoo.mjs";
import { extSnap } from "../data/alpaca.mjs";
import { sessionOf, nyParts } from "../data/market.mjs";

export const EXT = { EVERY_MS: 10 * 60e3, ALERT: 0.05, MIN_N: 50, STALE_MS: 3 * 3600e3 };
export const EXT_SES = new Set(["oncesi", "sonrasi", "gece"]);
export const EXT_LAB = { oncesi: "🌅 Açılış öncesi", sonrasi: "🌆 Kapanış sonrası", gece: "🌙 Gece seansı" };
const r4 = x => Math.round(x * 1e4) / 1e4, rp = p => +p.toFixed(p >= 1 ? 2 : 4);

// saf: Yahoo { px, ref } + (gece) Alpaca { SYM: { p, t } } → yayın { ts, k, src, n, s: { SYM: [fiyat, değişim, zaman(dk)] } } · bu seansa ait olmayan / eski fiyat atılır
export function buildExt(Y, A, k, now, srcA = null) {
  const s = {}, minT = now - EXT.STALE_MS; let nY = 0, nA = 0;
  for (const [sym, x] of Object.entries(Y?.px || {})) {
    const ref = Y.ref?.[sym];
    if (!(ref > 0) || x.t < minT || (k === "gece" ? x.k !== "gece" : x.k === "gece")) continue;
    s[sym] = [rp(x.p), r4(x.p / ref - 1), Math.round(x.t / 60e3)]; nY++;
  }
  for (const [sym, x] of Object.entries(A || {})) {
    const ref = Y?.ref?.[sym] ?? x.ref;
    if (s[sym] || !(ref > 0) || !(x.t >= minT)) continue;
    s[sym] = [rp(x.p), r4(x.p / ref - 1), Math.round(x.t / 60e3)]; nA++;
  }
  const src = [nY ? "Yahoo" : null, nA ? `Alpaca ${srcA}${srcA === "overnight" ? " (gösterge, 15 dk gecikmeli olabilir)" : srcA === "delayed_sip" ? " (15 dk gecikmeli)" : ""}` : null].filter(Boolean).join(" + ");
  return { ts: now, k, src: src || "—", n: nY + nA, s };
}
// saf: izlenen semboller (⭐ + açık pozisyon) için eşik aşan hareket → tek mesaj (aynı gün + seans içinde sembol başına bir kez)
export function extAlerts(E, watch, sent, key) {
  const out = [];
  for (const [sym, why] of Object.entries(watch || {})) {
    const x = E?.s?.[sym];
    if (!x || Math.abs(x[1]) < EXT.ALERT || sent[key + sym]) continue;
    sent[key + sym] = 1;
    out.push(`${x[1] >= 0 ? "🟢" : "🔴"} ${sym} ${x[1] >= 0 ? "+" : "−"}%${Math.abs(x[1] * 100).toFixed(1)} → $${x[0]} (son kapanışa göre) · ${why}`);
  }
  return out.length ? [`${EXT_LAB[E.k]} — sert hareket`, ...out, "ℹ️ seans dışı likidite düşük, spread geniş · opsiyon 09:30'da açılır"].join("\n") : null;
}
// gönderim kaydını bugüne indir (dünün anahtarları atılır)
const keepToday = (sent, d) => Object.fromEntries(Object.entries(sent || {}).filter(([k]) => k.startsWith(d)));

// #50 yedeği: öncesi/sonrasında Yahoo yetmeyince Alpaca denendi mi, sonuç (src null = yedek de yetmedi)
export const extFbTxt = (d, a) => { const f = d?.fb; return !f ? " · yedek hiç gerekmedi" : ` · ${d.a && d.k !== "gece" ? "⚠ şu an " : "son "}yedek ${f.src || "yetmedi"} [${f.a}] ${f.k} (${a(f.ts)})`; };
export async function extStep(st, syms, { now = Date.now(), publish, send, watch = {} } = {}) {
  const S = sessionOf(new Date(now));
  if (!EXT_SES.has(S.k) || (st.extTs && now - st.extTs < EXT.EVERY_MS)) return false;
  st.extTs = now;
  const Y = await extQuotesY(syms).catch(() => ({ px: {}, ref: {} }));
  // Yahoo bu seansın fiyatını yeterince vermediyse (gece alanı yok / sunucudan erişim yok) → Alpaca: gece overnight → boats → 15 dk gecikmeli SIP · öncesi/sonrası iex → SIP
  let A = null, srcA = null; const tried = [];
  if (Object.values(Y.px).filter(x => x.k === S.k && x.t > now - EXT.STALE_MS).length < EXT.MIN_N)
    for (const f of S.k === "gece" ? ["overnight", "boats", "delayed_sip"] : ["iex", "delayed_sip"]) {
      const a = await extSnap(syms, f).catch(() => null), e = a ? buildExt(Y, a, S.k, now, f) : null; tried.push(`${f}:${a ? Object.keys(a).length : "×"}/${e?.n ?? 0}`);
      if (e?.n >= EXT.MIN_N) { A = a; srcA = f; break; }                       // yalnız bu seansın TAZE fiyatı sayılır (08:00 öncesi IEX = dünkü fiyat → SIP'e geç)
    }
  const E = buildExt(Y, A, S.k, now, srcA);
  const diag = { ts: now, k: S.k, y: Object.keys(Y.px).length, ref: Object.keys(Y.ref || {}).length, a: tried.join(" "), n: E.n };   // canlı teşhis (cd okur)
  if (tried.length && S.k !== "gece") st.extFb = { ts: now, k: S.k, a: diag.a, src: srcA };   // öncesi/sonrasında Yahoo yetmedi → yedek denendi (gece Alpaca zaten olağan)
  if (st.extFb) diag.fb = st.extFb;
  console.log(`[🌙 seans dışı] ${S.lab} · ${E.n} hisse · ${E.src} · Yahoo ${diag.y}/${diag.ref}${tried.length ? " · Alpaca " + diag.a : ""}`);
  diag.pub = E.n && publish ? !!(await publish(E)) : false;
  st.extDiag = diag;
  const d = nyParts(new Date(now)).date;
  st.extSent = keepToday(st.extSent, d);
  const msg = extAlerts(E, watch, st.extSent, d + S.k + ":");
  if (msg && send) await send(msg);
  return E;
}
