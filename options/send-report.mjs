#!/usr/bin/env node
// Geriye dönük test raporunu (out.txt TAM METİN + önizleme) site Backtest'e yazar (#91: Telegram'a GÖNDERMEZ — kullanıcı kararı 12-12).
// Dosya yok / boş / yazılamadı → çıkış kodu 1 (iş akışı kırmızı görünür; sessiz başarı yok).
import { readFileSync, existsSync } from "node:fs";
import { btSave } from "../bot/btrapor.mjs";
const file = process.argv[2] || "out.txt";
if (!existsSync(file)) { console.error(`::error::Rapor dosyası yok: ${file}`); process.exit(1); }
const r = await btSave(process.env.BT_INFO || file, readFileSync(file, "utf8"));
if (!r.ok) { console.error(`::error::Rapor Backtest'e yazılamadı: ${r.why}`); process.exit(1); }
console.log(`Rapor site Backtest'e yazıldı (Telegram'a gönderilmez): ${r.rep.f} · ${r.rep.len} karakter${r.rep.cut ? " · ⚠ KESİLDİ" : ""}`);
