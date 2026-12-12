// 🔔 CANLIYA ALMA (onaylı): karnede kanıtlanan kural bir kez SORULUR, canlıya yalnız /kural KOD ac (✅ Canlıya al) ile geçer · /kural KOD kapat düşürür (karne ölçmeye devam eder)
// Canlı = karne kanıtı ∩ (sabit filtre ∪ kullanıcı onayı) − kapattıkların
import { ZS_RULES, ZS_ALWAYS, ZS_POS } from "../options/zerosum.mjs";
import { VK_RULES, VK_NEG, VK_AUTO } from "./video.mjs";

// 🔐 KULLANICI ONAYLI OTOMATİK CANLI (#93, AGENTS.md "model kendi başına canlıya almaz") — kullanıcı bu aileleri sohbette açıkça onayladı (tarih · istek).
// Bunlar ölçüm kapısını geçtikçe /kural'sız canlı; LİSTEDE OLMAYAN her yeni kural/tür kapıyı geçse de 🔔 ONAY BEKLİYOR → yalnız /kural KOD ac.
// Hepsi /kural KOD kapat ile düşer. Listeye ekleme = kullanıcı kararı (test/phase93 listeyi sabitler).
export const OLAY_RULES = { evpead: "PEAD (kazanç sonrası sürüklenme) CALL", evparab: "Parabolik yükseliş PUT", evnfail: "Haber tepkisi ters", vixher: "VIX ters yapı → endeks CALL",
  vixbitti: "VIX ters yapı bitti → endeks CALL", vixkisa: "VIX ters yapı kısa vade CALL (yarım boyut)", sektor: "Sektör lideri geri çekilmede", tutus: "Orta vade tutuş (momentum lideri)", kontratev: "Kontrat EV seçici", sahte: "Sahte kırılım → PUT (başlık ✅)" };
export const ONAYLI = { ...Object.fromEntries([...VK_AUTO].map(k => [k, k === "lodx" ? "12-12 #84" : "12-12 #86"])), evpead: "12-12 #86", evparab: "12-12 #86", evnfail: "12-12 #86",
  vixher: "12-12 #85", vixbitti: "12-12 #86", vixkisa: "12-13 #92", sektor: "12-12 #86", tutus: "12-11 tutuş", kontratev: "12-12 #87", sahte: "12-13 #92" };
export const RULE_LBL = { ...ZS_RULES, ...VK_RULES, ...OLAY_RULES };
export const ruleOff = st => new Set(st?.ruleOff || []);
export const dropOff = (set, off) => new Set([...set].filter(k => !off.has(k)));
export const ruleOn = st => new Set(st?.ruleOn || []);
export const autoOk = (st, k) => !ruleOff(st).has(k) && (k in ONAYLI || ruleOn(st).has(k));   // olay/seçim aileleri: onaylı ∪ /kural ac − kapat
export const gateLive = (raw, st, always = new Set()) => { const on = ruleOn(st), off = ruleOff(st); return new Set([...raw].filter(k => always.has(k) || (on.has(k) && !off.has(k)))); };
export const pending = (raw, st, always = new Set()) => { const on = ruleOn(st), off = ruleOff(st); return [...raw].filter(k => !always.has(k) && !on.has(k) && !off.has(k)); };

// Site: kurala dokun → son 5 etiketli sonuç [sembol, gün, getiri]
export const ruleEx = (items, keys, tagsOf, retOf = x => x.ret) => Object.fromEntries(keys.map(k => [k, items.filter(x => (tagsOf(x) || []).includes(k) && retOf(x) != null)
  .slice(-5).reverse().map(x => [x.sym, x.d, +(+retOf(x)).toFixed(4)])]).filter(([, v]) => v.length));
// İlk kez kanıtlanan (onay bekleyen) kurallar — bir kez sorulur → st.liveSeen'e işlenir
export function freshLive(st, live, always = new Set()) {
  const seen = new Set(st.liveSeen || []), fresh = [...live].filter(k => !always.has(k) && !seen.has(k));
  if (fresh.length) st.liveSeen = [...seen, ...fresh];
  return fresh;
}

const pct = v => (v == null ? "—" : `${v >= 0 ? "+" : "−"}%${Math.abs(v * 100).toFixed(1)}`);
export const fmtRuleLive = (k, s) => `🔔 Kural kanıtlandı — onayın bekleniyor\n${RULE_LBL[k] || k} — etiketli ${s?.y?.n ?? 0}: ${pct(s?.y?.avg)} ↔ etiketsiz ${s?.n?.n ?? 0}: ${pct(s?.n?.avg)} (plasebo %95 üstü + 3 dönemin üçünde aynı yön)\nOnaylamazsan canlıya geçmez, karne ölçmeye devam eder. ✅ Canlıya al: /kural ${k} ac · ⛔ Alma: /kural ${k} kapat`;

// /kural → liste · /kural KOD kapat · /kural KOD ac
// ↩️ GERİ ALMA (BIST'ten): onaydan SONRA canlıda son N etiketli sonuç etiketsize göre ters dönerse kural kendiliğinden düşer (bir kez bildirilir)
// Olumlu kural: etiketli ort < etiketsiz ve < 0 · uyarı kuralı: etiketli ort > etiketsiz. Geriye dönük örnek bakılmaz (yalnız canlı sonuç).
export const rulePos = k => (VK_RULES[k] ? !VK_NEG.has(k) : ZS_POS.has(k));
export function ruleDecay(items, k, since, pos, n = 20) {
  const xs = (items || []).filter(x => x.v != null && x.d >= (since || "")).sort((a, b) => (a.d < b.d ? -1 : 1)), has = x => (x.tags || []).includes(k);
  const y = xs.filter(has).slice(-n); if (y.length < n) return null;
  const u = xs.filter(x => !has(x) && x.d >= y[0].d); if (u.length < n) return null;
  const m = a => +(a.reduce((s, x) => s + x.v, 0) / a.length).toFixed(4), a = m(y), b = m(u);
  return { n: y.length, y: a, u: b, bad: pos ? a < b && a < 0 : a > b };
}
export function ruleBack(st, srcs, today) {
  const on = ruleOn(st), off = ruleOff(st), at = (st.ruleOnAt ||= {}), out = [];
  for (const k of [...on]) { if (!at[k]) { at[k] = today; continue; }                 // onay tarihi yoksa ölçüm bugünden başlar
    const r = srcs.map(it => ruleDecay(it, k, at[k], rulePos(k))).find(x => x?.bad);
    if (r) { on.delete(k); off.add(k); delete at[k]; out.push({ k, ...r }); } }
  if (out.length) { st.ruleOn = [...on]; st.ruleOff = [...off]; (st.ruleBackLog ||= []).push(...out.map(r => ({ ...r, d: today }))); st.ruleBackLog = st.ruleBackLog.slice(-30); }
  return out;
}
const sg = v => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2)}`;
export const fmtRuleBack = r => `↩️ Kural geri alındı — ${RULE_LBL[r.k] || r.k}: canlıda son ${r.n} etiketli ort ${sg(r.y)} ↔ etiketsiz ${sg(r.u)} (onaydan sonra ters döndü) · karne ölçmeye devam eder · yeniden: /kural ${r.k} ac`;
export function ruleCmd(st, args, M) {
  const [k, act] = String(args || "").trim().toLocaleLowerCase("tr").split(/\s+/), off = ruleOff(st);
  if (ZS_ALWAYS.has(k) && act) return { changed: false, msg: `🔒 ${RULE_LBL[k]} sabit filtre — kapatılmaz (karşı tarafa verilen kayıp)` };
  if (RULE_LBL[k] && ["kapat", "ac", "aç"].includes(act)) {
    const close = act === "kapat", on = ruleOn(st);
    if (close) { off.add(k); on.delete(k); delete (st.ruleOnAt ||= {})[k]; } else { off.delete(k); on.add(k); (st.ruleOnAt ||= {})[k] = new Date().toISOString().slice(0, 10); }
    st.ruleOff = [...off]; st.ruleOn = [...on];
    return { changed: true, msg: close ? `⛔ ${RULE_LBL[k]} kapatıldı — karne ölçmeye devam eder · geri açmak: /kural ${k} ac` : `✅ ${RULE_LBL[k]} onaylandı — karne kanıtı sürdükçe canlı (kanıt düşerse kendiliğinden ℹ️ · canlıda son 20 sonuç ters dönerse ↩️ geri alınır)` };
  }
  const live = new Set([...(M?.zs?.live || []), ...(M?.vk?.live || [])]), pend = new Set([...(M?.zs?.pend || []), ...(M?.vk?.pend || [])]), wait = new Set(M?.vk?.wait || []);
  const row = c => `${off.has(c) ? "⛔" : live.has(c) ? "✅" : pend.has(c) ? "🔔" : wait.has(c) ? "⏸" : "ℹ️"} ${c} — ${RULE_LBL[c]}`;
  return { changed: false, msg: ["🎛️ KURALLAR (✅ canlı · 🔔 kanıtlandı, onayın bekleniyor · ⏸ kanıt iki ölçümde tutarsız · ⛔ kapalı · ℹ️ ölçülüyor)", "♟ Sıfır Toplam", ...Object.keys(ZS_RULES).map(row),
    "🎓 Trade Motoru Eğitimi", ...Object.keys(VK_RULES).map(row),
    "📰 Olay / seçim aileleri (✅ onaylı ya da /kural ac · ⛔ kapalı · ℹ️ onay yok → kapıyı geçse de canlı değil)", ...Object.keys(OLAY_RULES).map(c => `${autoOk({ ruleOn: [...ruleOn(st)], ruleOff: [...off] }, c) ? "✅" : off.has(c) ? "⛔" : "ℹ️"} ${c} — ${OLAY_RULES[c]}${ONAYLI[c] ? ` (onay ${ONAYLI[c]})` : ""}`), "Kullanım: /kural KOD kapat · /kural KOD ac"].join("\n") };
}
