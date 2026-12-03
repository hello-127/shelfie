"""Train the Shelfie fruit spoilage model (Python + scikit-learn) and export it as JSON for the browser.

Data: "A Multi-Parameter Dataset for ML Based Fruit Spoilage Prediction in an IoT-Enabled Cold Storage System"
(Marius & Mugisha, Mendeley Data, 2025, DOI 10.17632/czz68d9fwj.1), licence CC BY 4.0. Real sensor readings.

Model: GradientBoostingClassifier = many small yes/no trees, each one fixing the mistakes of the ones before.
Inputs: fruit type + temperature + humidity (the two things the Shelfie sensor measures). Output: chance of "Bad".

Run:  ml/.venv/Scripts/python.exe ml/train_fruit.py
Writes: src/engine/ml/models/fruit_spoilage.json (read by src/engine/ml/gbm.ts predictGbm).
"""
import csv
import json
import math
from pathlib import Path

import numpy as np
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.metrics import accuracy_score, roc_auc_score
from sklearn.model_selection import train_test_split

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "ml" / "data" / "fruit_spoilage_mendeley.csv"
OUT = ROOT / "src" / "engine" / "ml" / "models" / "fruit_spoilage.json"
SEED = 7

# 1. Read the CSV (fruit, temperature, humidity, label).
rows = []
with DATA.open(newline="", encoding="utf-8") as f:
    for r in csv.DictReader(f):
        rows.append((r["Fruit"].strip(), float(r["Temp"]), float(r["Humid (%)"]), r["Class"].strip().lower() == "bad"))
fruits = sorted({r[0] for r in rows})
features = [f"fruit={x}" for x in fruits] + ["temperatureC", "humidityPct"]


def encode(fruit: str, t: float, h: float) -> list[float]:
    return [1.0 if fruit == x else 0.0 for x in fruits] + [t, h]


X = np.array([encode(f, t, h) for f, t, h, _ in rows])
y = np.array([int(bad) for *_, bad in rows])
fruit_col = np.array([r[0] for r in rows])

# 2. Hold out 20 % of the rows the model never sees, to measure honest accuracy.
X_tr, X_te, y_tr, y_te, f_tr, f_te = train_test_split(X, y, fruit_col, test_size=0.2, random_state=SEED, stratify=y)
clf = GradientBoostingClassifier(n_estimators=150, max_depth=3, learning_rate=0.1, random_state=SEED)
clf.fit(X_tr, y_tr)

p_te = clf.predict_proba(X_te)[:, 1]
pred = (p_te >= 0.5).astype(int)
majority = max(y_te.mean(), 1 - y_te.mean())
metrics = {
    "accuracy": round(accuracy_score(y_te, pred), 4),
    "auc": round(roc_auc_score(y_te, p_te), 4),
    "baselineAccuracy": round(float(majority), 4),
    "nTrain": int(len(y_tr)),
    "nTest": int(len(y_te)),
}
for fr in fruits:
    m = f_te == fr
    metrics[f"accuracy_{fr.lower()}"] = round(accuracy_score(y_te[m], pred[m]), 4)

# 3. Export the trees to the same JSON format the TypeScript engine reads.
#    sklearn: raw score = init + lr * sum(leaf values); go left when x <= threshold. Same rule as predictGbm.
def export_tree(tree) -> dict:
    t = tree.tree_

    def node(i: int) -> dict:
        if t.children_left[i] == -1:
            return {"leaf": round(float(t.value[i][0][0]), 6)}
        return {"f": int(t.feature[i]), "thr": round(float(t.threshold[i]), 6), "l": node(t.children_left[i]), "r": node(t.children_right[i])}

    return node(0)


prior = float(y_tr.mean())
init = math.log(prior / (1 - prior))
model = {
    "kind": "binary",
    "target": "class",
    "features": features,
    "categories": {"fruit": fruits},
    "init": round(init, 6),
    "lr": clf.learning_rate,
    "trees": [export_tree(est[0]) for est in clf.estimators_],
    "metrics": metrics,
    "trainedOn": "Mendeley Data 10.17632/czz68d9fwj.1 (Marius & Mugisha 2025, CC BY 4.0), scikit-learn GradientBoostingClassifier",
    # Range of the training data per fruit: outside it the model is guessing, so the app says so.
    "ranges": {
        fr: {
            "temperatureC": [float(X[fruit_col == fr, -2].min()), float(X[fruit_col == fr, -2].max())],
            "humidityPct": [float(X[fruit_col == fr, -1].min()), float(X[fruit_col == fr, -1].max())],
        }
        for fr in fruits
    },
}

# 4. Check the export: re-predict in plain Python from the JSON and compare with sklearn.
def predict_json(x: list[float]) -> float:
    z = model["init"]
    for tr in model["trees"]:
        n = tr
        while "leaf" not in n:
            n = n["l"] if x[n["f"]] <= n["thr"] else n["r"]
        z += model["lr"] * n["leaf"]
    return 1 / (1 + math.exp(-z))


diff = max(abs(predict_json(list(x)) - p) for x, p in zip(X_te[:500], p_te[:500]))
assert diff < 1e-3, f"export mismatch {diff}"

OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(json.dumps(model, separators=(",", ":")), encoding="utf-8")
print(json.dumps(metrics, indent=2))
print(f"export check: max difference {diff:.2e}  ->  {OUT.relative_to(ROOT)} ({OUT.stat().st_size // 1024} KB)")
