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
