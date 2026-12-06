// 🔔 CANLIYA ALMA (onaylı): karnede kanıtlanan kural bir kez SORULUR, canlıya yalnız /kural KOD ac (✅ Canlıya al) ile geçer · /kural KOD kapat düşürür (karne ölçmeye devam eder)
// Canlı = karne kanıtı ∩ (sabit filtre ∪ kullanıcı onayı) − kapattıkların
import { ZS_RULES, ZS_ALWAYS } from "../options/zerosum.mjs";
import { VK_RULES } from "./video.mjs";

export const RULE_LBL = { ...ZS_RULES, ...VK_RULES };
export const ruleOff = st => new Set(st?.ruleOff || []);
export const dropOff = (set, off) => new Set([...set].filter(k => !off.has(k)));
export const ruleOn = st => new Set(st?.ruleOn || []);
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
export function ruleCmd(st, args, M) {
  const [k, act] = String(args || "").trim().toLocaleLowerCase("tr").split(/\s+/), off = ruleOff(st);
  if (ZS_ALWAYS.has(k) && act) return { changed: false, msg: `🔒 ${RULE_LBL[k]} sabit filtre — kapatılmaz (karşı tarafa verilen kayıp)` };
  if (RULE_LBL[k] && ["kapat", "ac", "aç"].includes(act)) {
    const close = act === "kapat", on = ruleOn(st);
    if (close) { off.add(k); on.delete(k); } else { off.delete(k); on.add(k); }
    st.ruleOff = [...off]; st.ruleOn = [...on];
    return { changed: true, msg: close ? `⛔ ${RULE_LBL[k]} kapatıldı — karne ölçmeye devam eder · geri açmak: /kural ${k} ac` : `✅ ${RULE_LBL[k]} onaylandı — karne kanıtı sürdükçe canlı (kanıt düşerse kendiliğinden ℹ️)` };
  }
  const live = new Set([...(M?.zs?.live || []), ...(M?.vk?.live || [])]), pend = new Set([...(M?.zs?.pend || []), ...(M?.vk?.pend || [])]);
  const row = c => `${off.has(c) ? "⛔" : live.has(c) ? "✅" : pend.has(c) ? "🔔" : "ℹ️"} ${c} — ${RULE_LBL[c]}`;
  return { changed: false, msg: ["🎛️ KURALLAR (✅ canlı · 🔔 kanıtlandı, onayın bekleniyor · ⛔ kapalı · ℹ️ ölçülüyor)", "♟ Sıfır Toplam", ...Object.keys(ZS_RULES).map(row),
    "🎓 Trade Motoru Eğitimi", ...Object.keys(VK_RULES).map(row), "Kullanım: /kural KOD kapat · /kural KOD ac"].join("\n") };
}
