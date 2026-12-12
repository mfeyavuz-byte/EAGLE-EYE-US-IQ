// 🧭 İKİ EVREN (#81): hisse seçen her ölçüm "bugünün evreni" (iyimser: sonradan büyüyenler geçmişte de var) ve
// "o gün S&P üyeleri" (fja05680/sp500 nokta-zaman listesi) ile yan yana koşar · KARAR o gün S&P sonucuna göre.
// Sınır: liste yalnız S&P 500 (büyük şirket); küçük hisselerde nokta-zaman liste yok (ücretli: Norgate/CRSP) → küçük hisse sonuçları "evren yanlılığı olası" notuyla.
export { PIT_URL, parsePit, memberAt } from "./rebuild.mjs";
import { PIT_URL, parsePit } from "./rebuild.mjs";
export async function loadPit(from) { const t = await fetch(PIT_URL).then(r => (r.ok ? r.text() : "")).catch(() => ""); const M = parsePit(t, from); return M.size >= 400 ? M : null; }
// fark büyükse uyarı: bugünün evreni o gün S&P'nin ≥ 2 katı kenar gösteriyorsa yanlılık
export const biasWarn = (now, pit) => (Number.isFinite(now) && Number.isFinite(pit) && now > 0 && now >= 2 * Math.max(pit, 0) ? "⚠ evren yanlılığı: kenarın çoğu bugünün evreninden" : null);
