// 📐 FAMA-FRENCH 5 FAKTÖR + MOMENTUM (#88, Ken French veri kütüphanesi, günlük, ücretsiz ZIP) — "getiri alfa mı, faktör mü?"
// ZIP: merkezi dizinden okunur (zlib inflateRaw, ek kütüphane yok) · yüzde → ondalık · OLS + t (örtüşmeyen pencereler)
import { inflateRawSync } from "node:zlib";
const BASE = "https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/ftp/";
export const FF = { F5: "F-F_Research_Data_5_Factors_2x3_daily_CSV.zip", MOM: "F-F_Momentum_Factor_daily_CSV.zip", KEYS: ["mkt", "smb", "hml", "rmw", "cma", "mom"] };
export function unzipFirst(buf) {
  const b = Buffer.from(buf); let e = b.length - 22; while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--; if (e < 0) return null;
  const cd = b.readUInt32LE(e + 16); if (b.readUInt32LE(cd) !== 0x02014b50) return null;
  const m = b.readUInt16LE(cd + 10), cs = b.readUInt32LE(cd + 20), off = b.readUInt32LE(cd + 42), n = b.readUInt16LE(off + 26), x = b.readUInt16LE(off + 28), data = b.subarray(off + 30 + n + x, off + 30 + n + x + cs);
  return (m === 8 ? inflateRawSync(data) : data).toString("latin1");
}
// "YYYYMMDD, a, b, …" satırları · ilk başlık satırına göre sütun adları
export function parseFF(txt) {
  const out = new Map(); let cols = null;
  for (const l of String(txt || "").split(/\r?\n/)) { const c = l.split(",").map(s => s.trim());
    if (!cols && c[0] === "" && c.length > 1) { cols = c.slice(1).map(s => s.toLowerCase().replace("mkt-rf", "mkt")); continue; }
    if (cols && /^\d{8}$/.test(c[0])) { const d = `${c[0].slice(0, 4)}-${c[0].slice(4, 6)}-${c[0].slice(6)}`, o = {}; cols.forEach((k, i) => { const v = +c[i + 1]; if (Number.isFinite(v) && v > -99) o[k] = v / 100; }); out.set(d, o); }
    else if (cols && out.size && c[0] === "") break; }   // yıllık tablo başlamadan dur
  return out;
}
export async function loadFF() {
  const get = async f => { const r = await fetch(BASE + f, { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(`FF ${r.status}`); return unzipFirst(await r.arrayBuffer()); };
  const [a, m] = await Promise.all([get(FF.F5), get(FF.MOM)]), A = parseFF(a), M = parseFF(m), out = new Map();
  for (const [d, v] of A) if (M.has(d)) out.set(d, { ...v, mom: M.get(d).mom });
  return out;
}
// pencere [d0, d1) bileşik faktör getirisi (gün d0 hariç, d1 dahil: kapanıştan kapanışa)
export function ffWin(F, ds, i0, i1) { const o = { rf: 0, mkt: 0, smb: 0, hml: 0, rmw: 0, cma: 0, mom: 0 }, g = {}; let n = 0;
  for (let i = i0 + 1; i <= i1; i++) { const v = F.get(ds[i]); if (!v) continue; n++; for (const k in o) g[k] = (g[k] ?? 1) * (1 + (v[k] ?? 0)); }
  if (!n) return null; for (const k in o) o[k] = g[k] - 1; return o; }
// OLS: y ~ 1 + X · β, t, R²
export function ols(y, X) {
  const n = y.length, k = (X[0]?.length || 0) + 1; if (n < k + 5) return null;
  const Z = X.map(r => [1, ...r]), A = Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) => Z.reduce((s, z) => s + z[i] * z[j], 0))), v = Array.from({ length: k }, (_, i) => Z.reduce((s, z, t) => s + z[i] * y[t], 0));
  const inv = Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) => (i === j ? 1 : 0))), M = A.map(r => [...r]);
  for (let c = 0; c < k; c++) { let p = c; for (let r = c + 1; r < k; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; if (Math.abs(M[p][c]) < 1e-12) return null;
    [M[c], M[p]] = [M[p], M[c]]; [inv[c], inv[p]] = [inv[p], inv[c]]; const d = M[c][c]; for (let j = 0; j < k; j++) { M[c][j] /= d; inv[c][j] /= d; }
    for (let r = 0; r < k; r++) if (r !== c) { const f = M[r][c]; for (let j = 0; j < k; j++) { M[r][j] -= f * M[c][j]; inv[r][j] -= f * inv[c][j]; } } }
  const b = inv.map(r => r.reduce((s, x, j) => s + x * v[j], 0)), e = Z.map((z, t) => y[t] - z.reduce((s, x, j) => s + x * b[j], 0)), s2 = e.reduce((s, x) => s + x * x, 0) / (n - k);
  const my = y.reduce((s, x) => s + x, 0) / n, tss = y.reduce((s, x) => s + (x - my) ** 2, 0);
  return { b, t: b.map((x, i) => x / Math.sqrt(Math.max(1e-18, s2 * inv[i][i]))), r2: tss > 0 ? 1 - e.reduce((s, x) => s + x * x, 0) / tss : null, n };
}
// seri [{ i0, i1, r }] (dates indeksleri) → alfa (pencere başı) + faktör yükleri
export function ffAlpha(F, ds, ser, keys = FF.KEYS) {
  const Y = [], X = []; for (const s of ser) { const w = ffWin(F, ds, s.i0, s.i1); if (!w || !Number.isFinite(s.r)) continue; Y.push(s.r - w.rf); X.push(keys.map(k => w[k])); }
  const o = ols(Y, X); if (!o) return null;
  return { n: o.n, a: +o.b[0].toFixed(4), ta: +o.t[0].toFixed(2), r2: o.r2 != null ? +o.r2.toFixed(2) : null, be: Object.fromEntries(keys.map((k, i) => [k, +o.b[i + 1].toFixed(2)])), tb: Object.fromEntries(keys.map((k, i) => [k, +o.t[i + 1].toFixed(1)])) };
}
export const fmtFF = (lab, r) => (r ? `${lab}: alfa ${r.a >= 0 ? "+" : "−"}%${Math.abs(r.a * 100).toFixed(2)}/dönem (t ${r.ta}${Math.abs(r.ta) >= 2 ? " ✓ anlamlı" : " · anlamsız"}) · piyasa β ${r.be.mkt} · küçük ${r.be.smb} · değer ${r.be.hml} · kârlılık ${r.be.rmw} · yatırım ${r.be.cma} · momentum ${r.be.mom} · R² ${r.r2} · ${r.n} dönem` : `${lab}: veri yok`);
