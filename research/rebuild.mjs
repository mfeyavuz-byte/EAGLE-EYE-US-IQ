// 🧱 HİSSE AL YENİDEN KURULUM + HAYATTA KALAN YANLILIĞI (#79, salt ölçüm)
// İki evren yan yana: "bugün" = bugünün en hacimli N hissesi (eski ölçümler gibi) · "o gün S&P" = her tarihte yalnız O GÜN S&P 500 üyesi olanlar
// (fja05680/sp500 üyelik listesi; sonradan çıkarılan/batanlar dahil — Yahoo'da verisi kalanlar, kapsama raporlanır).
// Ölçülenler (2017+): A dönüş CALL (canlı kural) · B dönüş ∧ 6 ay momentum lideri (o günün ilk %20'si) · C lider rastgele gün · M aylık momentum lideri (ilk 10, 21 gün tut, üyelere karşı).
import { fetchHistory } from "../data/yahoo.mjs";
import { loadUniverse } from "../spot/scan.mjs";
import { series, sigAt, simTrade, rebDay } from "../bot/rebstudy.mjs";
import { gate, circOf, bhKeys } from "../bot/gate.mjs";
import { TRAIN_FROM } from "./period.mjs";

export const PIT_URL = "https://raw.githubusercontent.com/fja05680/sp500/master/sp500_ticker_start_end.csv";
export const RBD = { LEAD_Q: 0.8, LB: 126, M_TOP: 10, M_H: 21 };
export function parsePit(txt, from = TRAIN_FROM) {
  const M = new Map();
  for (const l of String(txt || "").trim().split("\n").slice(1)) { const [t, s, e] = l.split(",").map(x => (x || "").trim()); const end = e || "9999-12-31";
    if (!t || end < from) continue; const k = t.replace(/\./g, "-"); (M.get(k) || M.set(k, []).get(k)).push([s, end]); }
  return M;
}
export const memberAt = (M, sym, d) => (M.get(sym) || []).some(([s, e]) => s <= d && d <= e);
export const qAt = (arr, q) => { if (!arr.length) return Infinity; const a = [...arr].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(q * a.length))]; };
const am = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0), pc = x => (x >= 0 ? "+" : "−") + Math.abs(x * 100).toFixed(2) + "%";

if (import.meta.url === `file://${process.argv[1]}`) {
  const txt = await fetch(PIT_URL).then(r => (r.ok ? r.text() : "")).catch(() => "");
  const PIT = parsePit(txt); if (PIT.size < 400) { console.error("❌ üyelik listesi alınamadı"); process.exit(1); }
  const U = loadUniverse(), NOW = Object.entries(U.meta || {}).filter(([, m]) => m?.dv > 0).sort((a, b) => b[1].dv - a[1].dv).slice(0, +(process.env.RB_N || 500)).map(([s]) => s);
  const NOWS = new Set(NOW), all = [...new Set([...NOW, ...PIT.keys()])].slice(0, +(process.env.RB_LIMIT || 1e9)), D = {};
  for (let q = 0; q < all.length; q += 8) await Promise.all(all.slice(q, q + 8).map(async s => {
    const rows = (await fetchHistory(s, "2015-06-01").catch(() => [])).filter(b => b.close > 0 && b.high > 0 && b.low > 0);
    if (rows.length >= 260) D[s] = { rows, S: series(rows), d: rows.map(b => rebDay(b.ts)) }; }));
  const removed = [...PIT].filter(([, v]) => v.every(([, e]) => e < "9999")).map(([k]) => k);
  const cov = `üyelik ${PIT.size} hisse · verisi olan ${[...PIT.keys()].filter(k => D[k]).length} · sonradan çıkarılan ${removed.length}, verisi olan ${removed.filter(k => D[k]).length}`;
  // gün başına 6 ay getiri kesiti (iki evren)
  const X = { now: new Map(), pit: new Map() }, inU = (u, s, d) => (u === "now" ? NOWS.has(s) : memberAt(PIT, s, d));
  for (const [s, x] of Object.entries(D)) for (let i = RBD.LB; i < x.rows.length; i++) { const d = x.d[i]; if (d < TRAIN_FROM) continue;
    const r6 = x.S.c[i] / x.S.c[i - RBD.LB] - 1; for (const u of ["now", "pit"]) if (inU(u, s, d)) (X[u].get(d) || X[u].set(d, []).get(d)).push([s, r6, i]); }
  const L = ["SONUÇ", `🧱 Hisse AL yeniden kurulum · 2017+ · ${cov}`], P = [];
  for (const u of ["now", "pit"]) {
    const thr = new Map([...X[u]].map(([d, a]) => [d, qAt(a.map(z => z[1]), RBD.LEAD_Q)])), A = [], R = [];
    for (const [s, x] of Object.entries(D)) { let busy = -1;
      for (let i = 210; i < x.rows.length - 1; i++) { const d = x.d[i]; if (d < TRAIN_FROM || !inU(u, s, d)) continue;
        const lead = i >= RBD.LB && x.S.c[i] / x.S.c[i - RBD.LB] - 1 >= thr.get(d), ts = x.rows[i].ts;
        if (i % 7 === 0) { const t = simTrade(x.rows, x.S, i, "C"); if (t) R.push({ t: ts, v: t.r, lead }); }
        if (i > busy && sigAt(x.S, i, "C")) { const t = simTrade(x.rows, x.S, i, "C"); if (t) { busy = t.j; A.push({ t: ts, v: t.r, lead }); } } } }
    const g = (a, b) => { const rows = [...a.map(z => ({ ...z, tag: 1 })), ...b.map(z => ({ ...z, tag: 0 }))].sort((p, q) => p.t - q.t);
      const r = gate(rows, 1, 400, 11, circOf(rows.map(z => z.t), 10)), diff = am(a.map(z => z.v)) - am(b.map(z => z.v)); return { ...r, diff }; };
    const line = (k, lab, a, b, vs) => { const r = g(a, b); P.push([u + k, r.p]);
      L.push(`${r.pl != null && r.diff > r.pl && r.t3 ? "✅" : "·"} [${u === "now" ? "bugünün evreni" : "o gün S&P"}] ${lab}: n ${a.length} · ort ${pc(am(a.map(z => z.v)))} · ${vs} ${pc(am(b.map(z => z.v)))} · fark ${pc(r.diff)} · plasebo ${pc(r.pl ?? 0)} · p ${r.p ?? "?"} · 3 dönem ${(r.d || []).map(z => (z == null ? "?" : z ? "✓" : "✗")).join("")}`); };
    line("A", "A dönüş CALL", A, R, "rastgele");
    line("B", "B dönüş ∧ momentum lideri", A.filter(z => z.lead), R, "rastgele");
    line("B2", "B2 lider dönüşü ↔ lider olmayan dönüş", A.filter(z => z.lead), A.filter(z => !z.lead), "lider olmayan");
    line("C", "C yalnız lider (rastgele gün)", R.filter(z => z.lead), R.filter(z => !z.lead), "lider olmayan");
    // M: aylık momentum lideri (ilk 10, 21 işlem günü) − üyelerin ortalaması
    const days = [...X[u].keys()].sort(), mon = days.filter((d, k) => k === 0 || d.slice(0, 7) !== days[k - 1].slice(0, 7)), M = [];
    for (const d of mon) { const a = X[u].get(d).map(([s, r6, i]) => { const x = D[s]; return x.rows[i + RBD.M_H] ? [r6, x.S.c[i + RBD.M_H] / x.S.c[i] - 1] : null; }).filter(Boolean).filter(z => Math.abs(z[1]) < 2);
      if (a.length < 50) continue; const top = [...a].sort((p, q) => q[0] - p[0]).slice(0, RBD.M_TOP); M.push({ d, v: am(top.map(z => z[1])) - am(a.map(z => z[1])) }); }
    const per = [["2017–2019", "2017", "2020"], ["2020–2022", "2020", "2023"], ["2023+", "2023", "9999"]].map(([n, a, b]) => `${n} ${pc(am(M.filter(z => z.d >= a && z.d < b).map(z => z.v)))}`);
    const sd = Math.sqrt(am(M.map(z => (z.v - am(M.map(y => y.v))) ** 2))), tt = M.length > 2 ? am(M.map(z => z.v)) / (sd / Math.sqrt(M.length)) : 0;
    L.push(`${tt >= 2 && per.every(z => !z.includes("−")) ? "✅" : "·"} [${u === "now" ? "bugünün evreni" : "o gün S&P"}] M aylık momentum lideri (ilk ${RBD.M_TOP}) − üyeler: ${M.length} ay · ort ${pc(am(M.map(z => z.v)))}/ay · t ${tt.toFixed(2)} · ${per.join(" · ")} · kazanan ay %${Math.round(M.filter(z => z.v > 0).length / Math.max(1, M.length) * 100)}`);
  }
  const ok = new Set(bhKeys(P)); L.push(`BH çoklu deneme (${P.length} test): geçen ${[...ok].join(", ") || "yok"}`);
  console.log(L.join("\n") + "\n(yalnız rapor · canlıya geçiş YOK)");
}
