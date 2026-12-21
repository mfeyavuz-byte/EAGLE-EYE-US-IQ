// ⚡ #107 HIZLI OPSİYON ÇIKIŞI: paper'da açık karne opsiyonunun dayanağı stop/hedefi geçince ~30 sn döngüsü (fast.mjs) satar; ana tarama (10–20 dk) beklenmez.
// run.mjs izlenecekleri RUNNER_TEMP'e yazar → fast.mjs fiyatı izler, ART ARDA iki okumada geçiş görürse satar (tek hatalı fiyat satmaz) → sonucu yazar → run.mjs fikri kapatır.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
const T = process.env.RUNNER_TEMP || tmpdir();
export const CIKIS = { LISTE: join(T, "eagle_optizle.json"), SONUC: join(T, "eagle_optcikis.json"), TAZE_MS: 120e3 };
const oku = f => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return []; } };
export const izlenecek = book => (book || []).filter(o => o.pq && !o.res && !o.pc && o.occ && (o.stop > 0 || o.target > 0)).map(o => ({ occ: o.occ, sym: o.sym, dir: o.dir, stop: o.stop ?? null, target: o.target ?? null }));
export const izleYaz = (book, f = CIKIS.LISTE) => { try { writeFileSync(f, JSON.stringify(izlenecek(book))); } catch {} };
export const gecti = (o, S) => { const up = o.dir !== "P"; return !(S > 0) ? null : o.stop > 0 && (up ? S <= o.stop : S >= o.stop) ? "STOP" : o.target > 0 && (up ? S >= o.target : S <= o.target) ? "HEDEF" : null; };
// deps: { live(syms) → { SYM: { price, ts } }, taze(q, now) → fiyat | null, close(occ) → emir }. st: süreç belleği (ilk geçiş işareti)
export async function hizliCikis(st, deps, { now = Date.now(), liste = CIKIS.LISTE, sonuc = CIKIS.SONUC } = {}) {
  const bit = new Set(oku(sonuc).map(x => x.occ)), acik = oku(liste).filter(o => !bit.has(o.occ)), ilk = (st.optGec ||= {});
  if (!acik.length) return [];
  const q = await deps.live([...new Set(acik.map(o => o.sym))]).catch(() => ({})), out = [];
  for (const o of acik) {
    const S = deps.taze(q[o.sym], now), w = gecti(o, S);
    if (!w) { if (S > 0) delete ilk[o.occ]; continue; }
    if (ilk[o.occ] !== w) { ilk[o.occ] = w; continue; }
    const r = await deps.close(o.occ).catch(() => null);
    if (r?.id) { out.push({ occ: o.occ, S, why: w, ts: now }); delete ilk[o.occ]; }
  }
  if (out.length) try { writeFileSync(sonuc, JSON.stringify([...oku(sonuc), ...out].slice(-80))); } catch {}
  return out;
}
// Ana döngü: satılanları fikre işle (o.hc = geçiş anı fiyatı → watchIdeas aynı sonuçla kapatır). Dönüş: yeni işlenen sayısı
export function cikisIsle(book, f = CIKIS.SONUC) {
  let n = 0; for (const x of oku(f)) for (const o of book || []) if (o.occ === x.occ && o.pq && !o.res && !o.pc && !(x.ts < Date.parse(o.d))) { o.pc = 1; o.hc = { S: x.S, ts: x.ts }; n++; }
  return n;
}
