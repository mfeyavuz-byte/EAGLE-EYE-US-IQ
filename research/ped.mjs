// 🧪 BİLANÇO SONRASI KAYMA testi — bilançodan sonraki tepki günü sert hareket (≥ %5) eden hisse, sonraki 20 işlem gününde
// aynı yönde devam ediyor mu? (SPY'a göre fazla getiri). S&P 500'ün en likit 200 hissesi, 2016 sonrası, Nasdaq bilanço tarihleri.
// İleriye dönük doğrulama: olaylar tarih sırasına dizilir; ilk %60 öğrenme, son %40 hiç görülmeden test.
// Geçme şartı (yön başına): test ortalaması SPY'dan ≥ +%0.5, kazanan ≥ %52, test örneği ≥ 30. Sonuç Gist'e (abd_ped.json) → canlı bot
// yalnız geçen yönde fikir verir (yalnız ALIM: yukarı → CALL, aşağı → PUT).
import { fetchHistory } from "../data/yahoo.mjs";
import { reportDates } from "../data/nasdaq.mjs";
import { loadUniverse } from "../spot/scan.mjs";
import { holdUniverse } from "../bot/hold.mjs";
import { saveFiles, gistEnabled } from "../bot/state.mjs";
import { nyParts } from "../data/market.mjs";
import { pathToFileURL } from "node:url";
import { TRAIN_FROM, SPLIT_FROM, warmFrom } from "./period.mjs";

export const PED_FILE = "abd_ped.json";
export const PED = { MOVE: 0.05, HOLD: 20, N: +(process.env.PED_N || 200), MIN_EDGE: 0.005, MIN_WIN: 0.52, MIN_TEST: 30, FROM: TRAIN_FROM };
const day = ts => nyParts(new Date(ts)).date;

// Saf: tek hisse olayları. rows/spy: günlük mumlar · dates: bilanço tarihleri
export function pedEvents(rows, spy, dates) {
  const ds = rows.map(r => day(r.ts)), sm = new Map(spy.map(r => [day(r.ts), r.close])), out = [];
  for (const D of dates) {
    const i = ds.indexOf(D); if (i < 1 || i + 1 + PED.HOLD >= rows.length) continue;
    // tepki günü: D ya da D+1 (açıklama saati bilinmediği için büyük hareket eden gün)
    const a = rows[i].close / rows[i - 1].close - 1, b = rows[i + 1].close / rows[i].close - 1, k = Math.abs(b) > Math.abs(a) ? i + 1 : i, m = k === i ? a : b;
    if (Math.abs(m) < PED.MOVE) continue;
    const e = rows[k], x = rows[k + PED.HOLD], s0 = sm.get(ds[k]), s1 = sm.get(ds[k + PED.HOLD]);
    if (!s0 || !s1) continue;
    const dir = m > 0 ? 1 : -1, ret = dir * (x.close / e.close - 1), spyR = dir * (s1 / s0 - 1);
    out.push({ d: ds[k], dir, ret, ex: ret - spyR });
  }
  return out;
}
export function pedJudge(ev) {
  const res = {};
  for (const [k, dir] of [["up", 1], ["dn", -1]]) {
    const xs = ev.filter(e => e.dir === dir).sort((a, b) => (a.d < b.d ? -1 : 1)), c = Math.floor(xs.length * 0.6);
    const st = a => (a.length ? { n: a.length, ex: +(a.reduce((s, e) => s + e.ex, 0) / a.length).toFixed(4), win: +(a.filter(e => e.ex > 0).length / a.length).toFixed(3) } : { n: 0, ex: null, win: null });
    const tr = st(xs.slice(0, c)), te = st(xs.slice(c));
    res[k] = { train: tr, test: te, pass: te.n >= PED.MIN_TEST && te.ex >= PED.MIN_EDGE && te.win >= PED.MIN_WIN && tr.ex > 0 };
  }
  return res;
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const U = loadUniverse(), syms = holdUniverse(U, PED.N), spy = await fetchHistory("SPY", PED.FROM).catch(() => []), ev = [];
  for (const s of syms) {
    const [rows, dates] = await Promise.all([fetchHistory(s, PED.FROM).catch(() => []), reportDates(s).catch(() => [])]);
    if (rows.length > 300 && dates.length) ev.push(...pedEvents(rows, spy, dates.filter(d => d >= PED.FROM)));
  }
  const r = pedJudge(ev), P = x => (x == null ? "—" : `${x >= 0 ? "+" : "−"}%${Math.abs(x * 100).toFixed(1)}`);
  const line = (lab, v) => `${lab}: öğrenme ${v.train.n} olay ort ${P(v.train.ex)} · TEST ${v.test.n} olay ort ${P(v.test.ex)}, kazanan %${Math.round((v.test.win ?? 0) * 100)} → ${v.pass ? "GEÇTİ ✅" : "geçmedi"}`;
  console.log(["SONUÇ", "ÖZET", `🧪 Bilanço sonrası kayma testi (${syms.length} hisse, ${ev.length} olay, 20 gün, SPY'a göre)`, line("Yukarı (CALL)", r.up), line("Aşağı (PUT)", r.dn)].join("\n"));
  if (gistEnabled()) console.log((await saveFiles({ [PED_FILE]: { d: new Date().toISOString().slice(0, 10), n: ev.length, ...r } })) ? "Gist'e yazıldı" : "Gist'e yazılamadı");
}
