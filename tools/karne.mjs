// 💰 KÂR ATFI (BIST karne): kâr nereden geliyor, ne nakitte durmaktan kötü? node tools/karne.mjs
// Kaynak yayın: trades (hisse vadeleri) · league (kaynak) · optk (opsiyon vade/kaynak) · paper (Alpaca sanal hesap).
// Katkı = işlem sayısı × ortalama (toplam % / ×) · nakit = 0 getiri: ortalaması < 0 olan kova nakitten kötü → ilk sorgulanacak.
import { loadPanel, pc, rr } from "./pano.mjs";
const M = (await loadPanel()).market || {};
const atf = (title, rows, f) => { const R = rows.filter(r => r.n > 0 && r.avg != null).map(r => ({ ...r, c: r.n * r.avg })).sort((a, b) => b.c - a.c); if (!R.length) return;
  const tot = R.reduce((s, r) => s + r.c, 0); console.log(`\n${title} · toplam katkı ${f(tot)}`);
  for (const r of R) console.log(`  ${r.avg < 0 ? "🔴 nakitten kötü" : "🟢"} ${r.k}: ${r.n} × ${f(r.avg)} = ${f(r.c)}${r.n < 20 ? " · küçük örnek" : ""}`); };
console.log("💰 KÂR ATFI — katkı sırasıyla (nakit = 0)");
atf("Hisse vadeleri (işlem başı %)", Object.values(M.trades || {}).map(x => ({ k: x.lab, n: x.n, avg: x.avg })), pc);
atf("Hisse kaynakları", (M.league?.stock || []).map(x => ({ k: x.src, n: x.n, avg: x.avg })), pc);
atf("Opsiyon vadeleri (prim ×)", Object.entries(M.optk?.hz || {}).map(([k, x]) => ({ k, n: x.n, avg: x.avg })), rr);
atf("Opsiyon kaynakları (prim ×)", Object.entries(M.optk?.src || {}).map(([k, x]) => ({ k, n: x.n, avg: x.avg })), rr);
atf("Gün içi (R)", (M.league?.r || []).map(x => ({ k: x.src, n: x.n, avg: x.avg })), rr);
const P = M.paper; if (P?.equity) { const lev = P.cash < 0 ? -P.cash / P.equity : 0;
  console.log(`\n🧪 Alpaca sanal hesap: varlık $${Math.round(P.equity).toLocaleString("en-US")} · nakit ${P.cash < 0 ? "−" : ""}$${Math.abs(Math.round(P.cash)).toLocaleString("en-US")} · gün ${P.day >= 0 ? "+" : "−"}$${Math.abs(Math.round(P.day)).toLocaleString("en-US")}${lev > 0 ? ` · ⚠ kaldıraç %${Math.round(lev * 100)} (nakit eksi → paper-denetim)` : ""}`); }
if (P?.rec?.n) console.log(`🔍 Karne ↔ paper ${P.rec.n} eşleşen: paper ${(P.rec.pr * 100).toFixed(0)}% ↔ karne ${P.rec.kr == null ? "—" : (P.rec.kr * 100).toFixed(0) + "%"} · giriş kayması ${(P.rec.es * 100).toFixed(0)}% · geç ${P.rec.gec}`);
const m = P?.m; for (const [k, g] of Object.entries(P?.led || {})) console.log(`📒 ${{ hisse: "Hisse AL", m10: "Model 10", opsiyon: "Opsiyon" }[k] || k}: ${g.n} işlem · gerçekleşen $${g.pnl} · açık $${g.unreal}`);
if (m) console.log(`📏 Hesap toplamı ${m.n} gün${m.n < 60 ? " (Sharpe erken)" : ""}: getiri ${pc(m.ret)} ↔ risksiz ${pc(m.rf)} · faiz üstü ${pc(m.ex)} · Sharpe ${m.sharpe ?? "—"} · Sortino ${m.sortino ?? "—"} · düşüş ${pc(m.mdd)}${m.roc != null ? ` · ROC ${pc(m.roc)}` : ""}${P.mu?.n ? ` · dolum kayması ≤ %1: %${Math.round(P.mu.ok / P.mu.n * 100)}` : ""}${P?.tier ? ` · kademe ${P.tier.tier}` : ""}`);
for (const [k, l] of [["bf", "geriye dönük"], ["lv", "canlı"]]) { const a = M.calib?.[k]?.filter(x => x.n); if (a?.length) console.log(`🎚️ Güven kalibrasyonu (${l}): ${a.map(x => `${x.lo}+ ${x.n} · %${Math.round(x.win * 100)} · ${pc(x.avg)}`).join(" | ")}`); }
if (M.elen?.by) for (const [k, x] of Object.entries(M.elen.by)) console.log(`📓 Elenen (${k}): ${x.n} · isabet %${Math.round(x.win * 100)} · ${pc(x.avg)}`);
