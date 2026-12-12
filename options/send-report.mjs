#!/usr/bin/env node
// Geriye dönük test raporunu (out.txt'nin SONUÇ / ÖZET bölümü) site Backtest'e yazar (#91: Telegram'a GÖNDERMEZ — kullanıcı kararı 12-12).
import { readFileSync } from "node:fs";
import { btSave } from "../bot/btrapor.mjs";
const file = process.argv[2] || "out.txt";
const ok = await btSave(process.env.BT_INFO || file, readFileSync(file, "utf8"));
console.log(ok ? "Rapor site Backtest'e yazıldı (Telegram'a gönderilmez)." : "⚠️ Rapor Backtest'e yazılamadı.");
