"""Train the Shelfie "meat out of the cold chain" model (Python + scikit-learn) and export it as JSON for the browser.

Data: "Electronic nose dataset for beef quality monitoring under an uncontrolled environment"
(Wijaya, Sarno & Zulaika, Mendeley Data 2018, doi:10.17632/mwmhh766fc.3, CC BY 4.0; paper: Data in Brief 21 (2018) 2414).
5 real beef samples left unrefrigerated at 29-40 °C for 36 h, logged every minute: temperature, humidity, 9 gas sensors,
plus lab bacteria counts (TVC, log10 CFU/g, measured hourly) and a sensory class (excellent/good/acceptable/spoiled).

Model: GradientBoostingRegressor predicts the bacteria count (TVC) from what the Shelfie sensor measures:
hours out of the cold chain, temperature now, average temperature so far, humidity. "Spoiled" = predicted TVC >= 4.95
(the dataset's sensory panel called it "spoiled" from about 5.0); accuracy is checked against the panel's verdict.
Honest test: leave-one-sample-out (train on 4 beef samples, test on the 5th it never saw, 5 times).

Run:  ml/.venv/Scripts/python.exe ml/train_meat.py
Writes: src/engine/ml/models/meat_tvc.json
"""
import csv
import json
import math
from pathlib import Path

import numpy as np
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.metrics import mean_absolute_error

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "ml" / "data" / "beef_enose_mendeley"
OUT = ROOT / "src" / "engine" / "ml" / "models" / "meat_tvc.json"
SPOILED_TVC = 4.95
STEP = 5  # use every 5th minute (neighbouring minutes are almost identical)
GAS = ["MQ135", "MQ136", "MQ2", "MQ3", "MQ4", "MQ5", "MQ6", "MQ8", "MQ9"]
FEATURES = ["hoursOut", "temperatureC", "meanTempC", "humidityPct"]


def load(path: Path):
    rows = list(csv.DictReader(path.open(newline="", encoding="utf-8")))
    X, Xgas, y, cls = [], [], [], []
    tsum = 0.0
    for i, r in enumerate(rows):
        t = float(r["Temperature"])
        tsum += t
        if i % STEP:
            continue
        base = [float(r["minute"]) / 60, t, tsum / (i + 1), float(r["Humidity"])]
        X.append(base)
        Xgas.append(base + [float(r[g]) for g in GAS])
        y.append(float(r["TVC"]))
        cls.append(r["class"])
    return np.array(X), np.array(Xgas), np.array(y), cls


series = [load(p) for p in sorted(DATA.glob("TS*.csv"))]


def make():
    return GradientBoostingRegressor(n_estimators=120, max_depth=3, learning_rate=0.1, min_samples_leaf=20, random_state=7)


def leave_one_out(use_gas: bool):
    maes, accs = [], []
    for k in range(len(series)):
        tr = [s for i, s in enumerate(series) if i != k]
        Xtr = np.vstack([s[1] if use_gas else s[0] for s in tr])
        ytr = np.concatenate([s[2] for s in tr])
        Xte, yte = (series[k][1] if use_gas else series[k][0]), series[k][2]
        p = make().fit(Xtr, ytr).predict(Xte)
        maes.append(mean_absolute_error(yte, p))
        truth = np.array([c == "spoiled" for c in series[k][3]])  # the sensory panel's verdict
        accs.append(float(np.mean((p >= SPOILED_TVC) == truth)))
    return float(np.mean(maes)), float(np.mean(accs))


mae, acc = leave_one_out(False)
mae_gas, acc_gas = leave_one_out(True)
# Baseline: always predict the average count (no model).
all_y = np.concatenate([s[2] for s in series])
base_mae = float(np.mean(np.abs(all_y - all_y.mean())))
all_sp = np.array([c == "spoiled" for s in series for c in s[3]])
base_acc = float(max(all_sp.mean(), 1 - all_sp.mean()))

# Final model on all 5 samples.
X = np.vstack([s[0] for s in series])
y = np.concatenate([s[2] for s in series])
reg = make().fit(X, y)


def export_tree(tree) -> dict:
    t = tree.tree_

    def node(i: int) -> dict:
        if t.children_left[i] == -1:
            return {"leaf": round(float(t.value[i][0][0]), 6)}
        return {"f": int(t.feature[i]), "thr": round(float(t.threshold[i]), 6), "l": node(t.children_left[i]), "r": node(t.children_right[i])}

    return node(0)


metrics = {
    "maeLogCfu": round(mae, 3),
    "spoiledAccuracy": round(acc, 4),
    "baselineMaeLogCfu": round(base_mae, 3),
    "baselineSpoiledAccuracy": round(base_acc, 4),
    "maeLogCfuWithGasSensors": round(mae_gas, 3),
    "spoiledAccuracyWithGasSensors": round(acc_gas, 4),
    "spoiledTvc": SPOILED_TVC,
    "samples": len(series),
    "rows": int(len(y)),
}
model = {
    "kind": "regression",
    "target": "tvc_log_cfu",
    "features": FEATURES,
    "init": round(float(reg.init_.constant_.ravel()[0]), 6),
    "lr": reg.learning_rate,
    "trees": [export_tree(est[0]) for est in reg.estimators_],
    "metrics": metrics,
    "trainedOn": "Mendeley Data 10.17632/mwmhh766fc.3 (Wijaya, Sarno & Zulaika 2018, CC BY 4.0), scikit-learn GradientBoostingRegressor",
    "ranges": {"meat": {
        "hoursOut": [0.0, float(X[:, 0].max())],
        "temperatureC": [float(X[:, 1].min()), float(X[:, 1].max())],
        "humidityPct": [float(X[:, 3].min()), float(X[:, 3].max())],
    }},
}


def predict_json(x) -> float:
    z = model["init"]
    for tr in model["trees"]:
        n = tr
        while "leaf" not in n:
            n = n["l"] if x[n["f"]] <= n["thr"] else n["r"]
        z += model["lr"] * n["leaf"]
    return z


diff = max(abs(predict_json(x) - p) for x, p in zip(X[:500], reg.predict(X[:500])))
assert diff < 1e-3, f"export mismatch {diff}"
OUT.write_text(json.dumps(model, separators=(",", ":")), encoding="utf-8")
print(json.dumps(metrics, indent=2))
print(f"export check: max difference {diff:.2e}  ->  {OUT.relative_to(ROOT)} ({OUT.stat().st_size // 1024} KB)")
