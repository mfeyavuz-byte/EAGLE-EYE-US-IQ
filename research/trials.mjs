// 📒 DENEME DEFTERİ (#86, ml4t backtest-overfitting): her araştırma kaç varyant/kural denediğini yazar → toplam deneme = deflated Sharpe/BH yorumunun paydası.
// Gist abd_trials.json { betik: { d, n } } · gist yoksa yalnız konsola yazar.
import { loadFiles, saveFiles, gistEnabled, READ_FAILED } from "../bot/state.mjs";
export const TRIALS_FILE = "abd_trials.json";
export const trialsTotal = T => Object.values(T || {}).reduce((s, x) => s + (x?.n || 0), 0);
export async function logTrials(name, n) {
  let T = {};
  if (gistEnabled()) { const f = await loadFiles([TRIALS_FILE]).catch(() => READ_FAILED); if (f !== READ_FAILED && f[TRIALS_FILE]) T = f[TRIALS_FILE]; }
  T[name] = { d: new Date().toISOString().slice(0, 10), n };
  if (gistEnabled()) await saveFiles({ [TRIALS_FILE]: T }).catch(() => false);
  const tot = trialsTotal(T); console.log(`📒 Deneme defteri: ${name} ${n} deneme · kayıtlı tüm araştırmalar ${tot} (${Object.keys(T).length} betik)`); return tot;
}
