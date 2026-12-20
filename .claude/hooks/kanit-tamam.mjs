#!/usr/bin/env node
// 🧾 KANITSIZ "GEÇTİ" KANCASI (Stop · BIST #305 / ABD #96 · iki depoda birebir aynı). TEK KURAL: son yanıt "test/kontrol geçti" diyorsa,
// AYNI TURDA bir test/kontrol komutu gerçekten koşulmuş olmalı; değilse bitirme engellenir (çıkış 2) ve neden Claude'a yazılır.
// Ne YAPMAZ (sınır): cümlenin anlamını, sayının doğruluğunu, dosya/satır atfını denetlemez; yalnız "geçti" iddiası ↔ koşulan komut eşleşmesi.
// Doğrulanan dayanaklar: Stop girdisinde transcript_path var (tools/istek.mjs aynı alanı okur) · çıkış 2 bitirmeyi engeller (istek.mjs tur aynı yolu
// kullanır). Son yanıt metni kancaya ayrı bir alanla geldiği kurulu sürümde DOĞRULANAMADI → kayıttan okunur; bulunamazsa kanca ENGELLEMEZ (açık kalır).
// stop_hook_active (kanca zaten bir kez engelledi) → tekrar engellemez, döngü olmaz. Codex/Gemini bu kancayı çalıştırmaz (AGENTS.md kuralı geçerli).
import { readFileSync } from "node:fs";

export const IDDIA = /(test(ler|leri|i)?\b[^.\n]{0,60}(geçti|yeşil|başarılı|sorunsuz)|kontrol[^.\n]{0,40}geçti|\b\d+\s*\/\s*\d+\s*(test|geçti|✓)|✅[^\n]{0,20}test|tests? (pass(ed)?|green)|all (tests|checks) pass)/i;
export const KOSU = /(node\s+(--test\b|[^\s;|&]*\.test\.mjs|[^\s;|&]*check[^\s;|&]*\.mjs)|npm\s+(run\s+)?test\b|pytest|vitest|jest|yayinla\.sh)/;

const blok = x => Array.isArray(x?.message?.content) ? x.message.content : [];
const istem = x => x?.type === "user" && !x.isMeta && !x.isCompactSummary &&
  (typeof x.message?.content === "string" || (blok(x).length > 0 && !blok(x).some(b => b.type === "tool_result")));

// Kayıt satırları → { son: son yanıt metni, komutlar: bu turda koşulan komut/kod metinleri }
export function tur(L) {
  let i = L.length - 1; while (i >= 0 && !istem(L[i])) i--;
  const T = L.slice(i + 1), komutlar = T.flatMap(x => x.type === "assistant" ? blok(x).filter(b => b.type === "tool_use").map(b => String(b.input?.command ?? b.input?.code ?? "")) : []);
  const metin = [];
  for (let j = T.length - 1; j >= 0; j--) {
    const x = T[j], b = blok(x);
    if (x.type === "assistant") { if (b.some(q => q.type === "tool_use")) break; metin.unshift(...b.filter(q => q.type === "text").map(q => q.text)); }
    else if (x.type === "user" && b.some(q => q.type === "tool_result")) break;
  }
  return { son: metin.join("\n"), komutlar };
}
export const karar = ({ son, komutlar }) => son && IDDIA.test(son) && !komutlar.some(c => KOSU.test(c)) ? "engelle" : "gec";

if (import.meta.url === `file://${process.argv[1]}`) {
  let inp = {}; try { inp = JSON.parse(readFileSync(0, "utf8") || "{}"); } catch {}
  if (inp.stop_hook_active || !inp.transcript_path) process.exit(0);
  let L; try { L = readFileSync(inp.transcript_path, "utf8").split("\n").filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { process.exit(0); }
  if (karar(tur(L)) === "engelle") {
    console.error("KANCA (kanıt): son yanıt test/kontrol 'geçti' diyor ama bu turda test ya da kontrol komutu koşulmadı. Testi koş ve gerçek çıktıyı göster, ya da 'koşulmadı / bilinmiyor' diye yaz.");
    process.exit(2);
  }
  process.exit(0);
}
