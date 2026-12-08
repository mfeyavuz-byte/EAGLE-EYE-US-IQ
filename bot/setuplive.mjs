// CANLI KURULUM SEÇİMİ — research/intraday.mjs'in WALK-FORWARD ölçümünü (eğitim + örneklem dışı test) geçen kurulumlar
// (Gist: abd_setups.json) canlıda gönderilir. Kayıt: kurulum × yön × ufuk × gün parçası × gün tipi grubu.
// Liste yoksa / boşsa HİÇBİR kurulum gönderilmez. Ölçüm her hafta (ve liste eskiyince) kendiliğinden yenilenir.
import { loadUniverse } from "../spot/scan.mjs";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { predLogit } from "./setups.mjs";

export const SETUPS_FILE = "abd_setups.json";
// 🛑 Son test vetosu (2026-12-08): canlı kurulum = eğitim + doğrulama + son testte (≥ 10 sonuç) aynı yön · model = doğrulama + son test AUC ≥ 0.52 ve eşik üstü ort > 0
export const SETUP_TE = { N: 10, MODEL_N: 20, AUC: 0.52 };
export const setupTeOk = a => a?.te?.n >= SETUP_TE.N && a.te.m > 0;
export const modelTeOk = (aucTe, te) => aucTe >= SETUP_TE.AUC && te?.n >= SETUP_TE.MODEL_N && te.m > 0;
// Site kartı + haftalık özet için tek özet (#16): canlı (veto sonrası) ↔ veto edilen · model kararı · tarih — Telegram ile aynı süzgeç
export function setupsSum(su) {
  if (!su?.d) return null;
  const nm = a => ({ name: a.name, dir: a.dir, hor: a.hor, part: a.part, dtg: a.dtg, m: a.m, te: a.te || null });
  const live = (su.allow || []).filter(setupTeOk), veto = [...(su.veto || []), ...(su.allow || []).filter(a => !setupTeOk(a))];
  return { d: su.d, v: su.v || null, days: su.days || null, trials: su.trials || null, live: live.map(nm), veto: veto.map(nm),
    model: su.model ? { use: !!(su.model.use && modelTeOk(su.model.aucTe, { n: su.model.testN, m: su.model.testAvgR })), auc: su.model.auc ?? null, aucTe: su.model.aucTe ?? null } : null };
}
export const partOf = mins => (mins < 690 ? "sabah" : mins < 840 ? "öğle" : "öğleden sonra");
// Gün tipi → işlem yönüne göre grup: trend yönünde "lehte", trende karşı "aleyhte", "yatay", diğer "karışık"
export const dtGroup = (dt, dir) => (dt === "trend↑" ? (dir === "C" ? "lehte" : "aleyhte") : dt === "trend↓" ? (dir === "P" ? "lehte" : "aleyhte") : dt === "yatay" ? "yatay" : "karışık");

// Piyasa içi genişlik için S&P 500'ün en büyük 50 hissesi (dolar hacmine göre) — araştırma ve canlı AYNI liste
let _mem = null;
export function membersList() {
  if (_mem) return _mem;
  const U = loadUniverse();
  return (_mem = Object.entries(U.meta || {}).filter(([, m]) => m?.idx === "SP500" && m.dv > 0).sort((a, b) => b[1].dv - a[1].dv).slice(0, 50).map(([s]) => s));
}
export const MEMBERS = membersList();

// (Eski biçim, testlerde kullanılıyor) satırlar → izinli liste

// Bu kurulum şu an gönderilebilir mi? (gün parçası ve gün tipi eşleşmeli) En iyi (en yüksek test ortalaması) | null
// Eski biçim (v3) liste de canlıda aynı kuralla süzülür: araştırma yeniden koşana dek son testte tutmayan kurulum mesaj üretmez
export function allowedFor(allow, name, dir, mins, dt = "erken") {
  const p = partOf(mins), g = dtGroup(dt, dir);
  return (allow || []).filter(setupTeOk).filter(a => a.name === name && a.dir === dir && (a.part === "tümü" || a.part === p) && (!a.dtg || a.dtg === "tümü" || a.dtg === g))
    .sort((a, b) => b.m - a.m)[0] || null;
}

// Model varsa ve kullanılıyorsa olasılık + eşik kararı. Dönüş: { p, ok }
export function modelCheck(model, x) {
  if (!model?.use || !model.w?.length || !x || !modelTeOk(model.aucTe, { n: model.testN, m: model.testAvgR })) return { p: null, ok: true };   // son test vetosu eski dosyada da (model yoksa süzme yok)
  const p = predLogit(model.w, x);
  return { p, ok: model.thr == null || p >= model.thr };
}

export const SETUP_LABEL = {
  PULLBACK: { C: "trend içi geri çekilmeden dönüş", P: "düşüş trendinde tepkiden dönüş" },
  RECLAIM: { C: "VWAP geri alındı", P: "VWAP kaybedildi" },
  FLUSH: { C: "açılış düşüşü sindirildi", P: "açılış yükselişi silindi" },
  BREADTH: { C: "sektör genişliği yukarı döndü", P: "sektör genişliği aşağı döndü" },
  PDH: { C: "dünkü tepe kırıldı", P: "dünkü dip kırıldı" },
  GAP: { C: "aşağı boşluk kapandı (dünkü kapanış geri alındı)", P: "yukarı boşluk kapandı" },
  INTERNAL: { C: "büyük hisselerde genişlik yukarı döndü", P: "büyük hisselerde genişlik aşağı döndü" },
  DIV: { C: "RSI pozitif uyumsuzluk (daha düşük dip, güçlenen RSI)", P: "RSI negatif uyumsuzluk (daha yüksek tepe, zayıflayan RSI)" },
};

// Piyasa içi özet (ani hareket süreci her 5 dk yazar, 15 dk mesajı okur — aynı makine)
export const INTERNALS_FILE = join(process.env.RUNNER_TEMP || tmpdir(), "eagle_internals.json");
export function readInternals(now = Date.now(), maxAge = 12 * 60e3) {
  try { const o = JSON.parse(readFileSync(INTERNALS_FILE, "utf8")); return now - o.ts <= maxAge ? o : null; } catch { return null; }
}
export function fmtInternals(o) {
  if (!o) return null;
  const pc = x => (x == null ? "—" : "%" + Math.round(x * 100));
  const dt = { "trend↑": "trend günü ↑", "trend↓": "trend günü ↓", yatay: "yatay gün", karışık: "karışık gün", erken: "gün tipi 10:30'da belli olur" }[o.dt] || o.dt;
  return `📊 Piyasa içi: 50 büyük hissenin ${pc(o.mb)}'i VWAP üstünde${o.up ? ` · son 5 dk ${o.up.u}/${o.up.n} yükseldi` : ""} · sektörler ${pc(o.br)} · ${dt}`;
}
