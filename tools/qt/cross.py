# 🔬 qtmath çapraz kontrolü (#88): bizim JS çıktılarımız ↔ 51bodila/quant-trading-math (gerçek imzalar, 2026-12-12 kaynaktan okundu)
import json, sys
import numpy as np
import importlib, pkgutil, types
import qtmath
# işlevler alt modüllerde (level01…level10) → tek ad alanında topla
qm = types.SimpleNamespace()
for m in pkgutil.iter_modules(qtmath.__path__):
    if m.name.startswith("level"):
        for k, f in vars(importlib.import_module(f"qtmath.{m.name}")).items():
            if callable(f) and not k.startswith("_"): setattr(qm, k, f)
v = json.load(open(sys.argv[1]))
rows = []
def cmp(name, js, py, tol):
    d = abs(float(js) - float(py)); rows.append((name, float(js), float(py), d, d <= tol))
p = v["psr"]; cmp("PSR (olasılıksal Sharpe)", p["js"], qm.probabilistic_sharpe_ratio(p["sr"], p["sr0"], p["n"], p["sk"], p["ku"]), 0.01)
p = v["dsr"]; cmp("DSR (deflated Sharpe, 30 deneme)", p["js"], qm.deflated_sharpe_ratio(p["sr"], p["trials"], p["srStd"], p["n"], p["sk"], p["ku"]), 0.01)
p = v["emax"]; cmp("Beklenen en iyi Sharpe (30 deneme)", p["js"], qm.expected_max_sharpe(p["trials"], (1 / p["n"]) ** 0.5), 0.002)
p = v["garch"]; f = qm.garch_forecast(p["w"], p["a"], p["b"], p["next"], p["h"]); cmp("GARCH 20g oynaklık tahmini (yıllık)", p["js"], float(np.sqrt(np.mean(f) * 252)), 0.002)
p = v["lw"]; cmp("Ledoit-Wolf daraltma yoğunluğu", p["js"], qm.ledoit_wolf_intensity(np.array(p["Z"])), 0.05)
cmp("PCA ilk bileşen payı", p["pc1"], float(qm.pca_explained_variance(np.array(p["C"]))[0]), 0.005)
p = v["hmm"]; f = qm.hmm_filter(p["r"], p["P"], p["means"], p["stds"], p["init"])
for i, k in enumerate([170, 100, len(p["r"]) - 1]): cmp(f"HMM ileri filtre P(stres) gün {k}", p["js"][i], f[k][1], 0.005)
p = v["kelly"]; cmp("Kelly (p 0.45, b 2.2)", p["js"], qm.kelly_bet_fraction(p["p"], p["b"]), 1e-9)
p = v["ols"]; b = qm.ols_factor_loadings(np.array(p["y"]), np.array(p["X"]))
for i, lab in enumerate(["FF alfa", "β1", "β2", "β3"]): cmp(f"OLS {lab}", p["js"][i], b[i], 1e-6)
print("SONUÇ")
print(f"🔬 qtmath çapraz kontrolü · {sum(r[4] for r in rows)}/{len(rows)} eşleşti")
for n, a, b2, d, ok in rows: print(f"{'✅' if ok else '❌'} {n}: bizim {a:.5f} · qtmath {b2:.5f} · fark {d:.5f}")
sys.exit(0 if all(r[4] for r in rows) else 2)
