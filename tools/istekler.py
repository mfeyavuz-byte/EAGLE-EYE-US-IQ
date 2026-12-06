#!/usr/bin/env python3
# İSTEK DENETİMİ (az token): bu projenin Claude Code oturum kayıtlarından kullanıcının isteklerini çıkarır.
# Kullanım: python3 tools/istekler.py [GÜN]  — GÜN: "bugün" (varsayılan, İstanbul saati) · "dün" · YYYY-MM-DD · "son N" (son N istek)
# Çıktı: numaralı, kısaltılmış istek listesi (yapıştırmalar [YAPIŞTIRMA: ilk 80 karakter] olur). Eşleştirme: .claude/skills/oneri/ISTEKLER.md.
import json, glob, os, re, sys
from datetime import datetime, timedelta, timezone

TZ = timezone(timedelta(hours=3))                                   # İstanbul
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
proj = os.path.expanduser("~/.claude/projects/" + re.sub(r"[^A-Za-z0-9]", "-", root))
arg = " ".join(sys.argv[1:]).strip() or "bugün"
now = datetime.now(TZ)
if arg.isdigit(): arg = "son " + arg                                  # "30" → son 30 istek
last_n = int(arg.split()[1]) if arg.startswith("son ") and arg.split()[-1].isdigit() else None
try: day = None if last_n else (now.date() if arg == "bugün" else (now - timedelta(days=1)).date() if arg == "dün" else datetime.strptime(arg, "%Y-%m-%d").date())
except ValueError: sys.exit('Kullanım: python3 tools/istekler.py [bugün | dün | YYYY-MM-DD | son N | N]')

rows = []
for f in glob.glob(proj + "/*.jsonl"):
    for line in open(f, encoding="utf-8", errors="ignore"):
        try: d = json.loads(line)
        except Exception: continue
        if d.get("type") != "user" or d.get("isMeta"): continue
        c = d.get("message", {}).get("content")
        t = c if isinstance(c, str) else " ".join(x.get("text", "") for x in (c or []) if isinstance(x, dict) and x.get("type") == "text")
        t = (t or "").strip()
        if not t or t.startswith("<") or t.startswith("This session is being continued") or t in ("Try again",): continue
        try: ts = datetime.fromisoformat(d["timestamp"].replace("Z", "+00:00")).astimezone(TZ)
        except Exception: continue
        if day and ts.date() != day: continue
        t = re.sub(r"<pasted_content[^>]*>\s*(.{0,80}).*?</pasted_content[^>]*>", lambda m: "[YAPIŞTIRMA: " + m.group(1).replace("\n", " ") + "…]", t, flags=re.S)
        rows.append((ts, re.sub(r"\s+", " ", t)))
rows = sorted(set(rows))
if last_n: rows = rows[-last_n:]
print(f"📋 {len(rows)} istek · {arg}")
for i, (ts, t) in enumerate(rows, 1):
    print(f"{i:>2}. {ts:%H:%M} {t if len(t) <= 400 else t[:400] + ' …[uzun: ' + str(len(t)) + ' karakter]'}")
