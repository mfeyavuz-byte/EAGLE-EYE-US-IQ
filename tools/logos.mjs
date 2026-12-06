// LOGO KAPSAMI (az token): node tools/logos.mjs  → tüm evren (scan.json + bant) için logo kaynaklarını dener, tek satır özet + eksik listesi.
// Site zinciri (panel/index.html LOGO): FMP → Elbstream → baş harf. Anahtar/API gerekmez, yalnız raw gist + herkese açık görsel.
const RAW = "https://gist.githubusercontent.com/mfeyavuz-byte/96ad8dc821abd7e50c12ececfba5f8f9/raw", t = Date.now();
const j = async f => { try { return await (await fetch(`${RAW}/${f}?t=${t}`)).json(); } catch { return null; } };
const [scan, panel] = await Promise.all([j("scan.json"), j("panel.json")]);
if (scan?.enc || panel?.enc) { console.log("🔒 veri şifreli — kapsam için sembol listesi okunamadı"); process.exit(0); }
const syms = [...new Set([...(scan?.rows || []).map(r => r.s), ...(panel?.tape || []).map(r => r.s)])].filter(Boolean).sort();
const SRC = [
  ["FMP", s => `https://financialmodelingprep.com/image-stock/${s.replace(".", "-")}.png`],
  ["Elbstream", s => `https://api.elbstream.com/logos/symbol/${s}`],
];
const ok = async u => { try { const r = await fetch(u, { signal: AbortSignal.timeout(8000) }); return r.ok && (await r.arrayBuffer()).byteLength > 300; } catch { return false; } };
const pool = async (a, n, f) => { const out = []; let i = 0; await Promise.all([...Array(n)].map(async () => { while (i < a.length) { const k = i++; out[k] = await f(a[k]); } })); return out; };
let left = syms; const by = {};
for (const [name, u] of SRC) { const r = await pool(left, 24, s => ok(u(s))); by[name] = left.filter((_, i) => r[i]).length; left = left.filter((_, i) => !r[i]); }
const n = syms.length, have = n - left.length;
console.log(`🖼 Logo: ${have}/${n} (%${((have / n) * 100).toFixed(1)}) · ${Object.entries(by).map(([k, v]) => `${k} ${v}`).join(" · ")} · baş harf ${left.length}`);
if (left.length) console.log("eksik:", left.join(" "));
