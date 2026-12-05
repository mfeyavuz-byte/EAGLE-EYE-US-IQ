#!/usr/bin/env python3
"""Tam metin değiştir: python3 tools/rep.py DOSYA ADET <<< 'ESKİ\n===>\nYENİ'  (ADET: beklenen geçiş sayısı; uymazsa hiçbir şey yazılmaz)"""
import sys
p, n = sys.argv[1], int(sys.argv[2]); old, new = sys.stdin.read().rstrip('\n').split('\n===>\n', 1)
s = open(p, encoding='utf-8').read(); c = s.count(old)
if c != n: sys.exit(f"HATA: {c} eşleşme (beklenen {n}) — yazılmadı")
if '//' in new and p.endswith(('.html', '.mjs', '.js')) and '\n' not in new.split('//')[-1] and new.split('//')[-1].strip(): print("UYARI: '//' satır ortasında olabilir → /* */ kullan")
open(p, 'w', encoding='utf-8').write(s.replace(old, new)); print(f"tamam: {c} yer")
