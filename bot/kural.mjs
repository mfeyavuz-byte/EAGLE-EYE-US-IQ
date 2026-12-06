// 🔔 CANLIYA ALMA: karnede kanıtlanan kural bir kez sorulur · kullanıcı /kural KOD kapat ile canlıdan düşürür (karne ölçmeye devam eder)
import { ZS_RULES, ZS_ALWAYS } from "../options/zerosum.mjs";
import { VK_RULES } from "./video.mjs";

export const RULE_LBL = { ...ZS_RULES, ...VK_RULES };
export const ruleOff = st => new Set(st?.ruleOff || []);
export const dropOff = (set, off) => new Set([...set].filter(k => !off.has(k)));

// Site: kurala dokun → son 5 etiketli sonuç [sembol, gün, getiri]
export const ruleEx = (items, keys, tagsOf, retOf = x => x.ret) => Object.fromEntries(keys.map(k => [k, items.filter(x => (tagsOf(x) || []).includes(k) && retOf(x) != null)
  .slice(-5).reverse().map(x => [x.sym, x.d, +(+retOf(x)).toFixed(4)])]).filter(([, v]) => v.length));
// İlk kez canlıya geçen kurallar (bir kez) → st.liveSeen'e işlenir
export function freshLive(st, live, always = new Set()) {
  const seen = new Set(st.liveSeen || []), fresh = [...live].filter(k => !always.has(k) && !seen.has(k));
  if (fresh.length) st.liveSeen = [...seen, ...fresh];
  return fresh;
}

const pct = v => (v == null ? "—" : `${v >= 0 ? "+" : "−"}%${Math.abs(v * 100).toFixed(1)}`);
export const fmtRuleLive = (k, s) => `🔔 KURAL CANLIYA GEÇTİ\n${RULE_LBL[k] || k} — etiketli ${s?.y?.n ?? 0}: ${pct(s?.y?.avg)} ↔ etiketsiz ${s?.n?.n ?? 0}: ${pct(s?.n?.avg)}\nKarar senin: ⛔ Kapat düğmesi ya da /kural ${k} kapat (karne ölçmeye devam eder)`;

// /kural → liste · /kural KOD kapat · /kural KOD ac
export function ruleCmd(st, args, M) {
  const [k, act] = String(args || "").trim().toLocaleLowerCase("tr").split(/\s+/), off = ruleOff(st);
  if (ZS_ALWAYS.has(k) && act) return { changed: false, msg: `🔒 ${RULE_LBL[k]} sabit filtre — kapatılmaz (karşı tarafa verilen kayıp)` };
  if (RULE_LBL[k] && ["kapat", "ac", "aç"].includes(act)) {
    const close = act === "kapat";
    if (close) off.add(k); else off.delete(k);
    st.ruleOff = [...off];
    return { changed: true, msg: close ? `⛔ ${RULE_LBL[k]} kapatıldı — karne ölçmeye devam eder · geri açmak: /kural ${k} ac` : `✅ ${RULE_LBL[k]} açıldı — karnede kanıtlıysa canlı` };
  }
  const live = new Set([...(M?.zs?.live || []), ...(M?.vk?.live || [])]);
  const row = c => `${off.has(c) ? "⛔" : live.has(c) ? "✅" : "ℹ️"} ${c} — ${RULE_LBL[c]}`;
  return { changed: false, msg: ["🎛️ KURALLAR (✅ canlı · ⛔ kapalı · ℹ️ ölçülüyor)", "♟ Sıfır Toplam", ...Object.keys(ZS_RULES).map(row),
    "🎓 Trade Motoru Eğitimi", ...Object.keys(VK_RULES).map(row), "Kullanım: /kural KOD kapat · /kural KOD ac"].join("\n") };
}
