# Shelfie ML (Python)

Python trains the models; the app runs them in the browser (no server needed).

```powershell
py -m venv ml/.venv        # or the full path to python.exe
ml/.venv/Scripts/python.exe -m pip install -r ml/requirements.txt
ml/.venv/Scripts/python.exe ml/train_fruit.py
```

| Script | Data (real, open) | Model | Output |
|---|---|---|---|
| `train_fruit.py` | Marius & Mugisha 2025, Mendeley Data, doi:10.17632/czz68d9fwj.1 (CC BY 4.0), copy in `data/` | scikit-learn GradientBoostingClassifier | `src/engine/ml/models/fruit_spoilage.json` |

The script prints held-out accuracy and checks that the exported JSON gives the same answers as scikit-learn.
Next: `train_chicken.py` on ComBase poultry growth data (free account at combase.cc needed to export).
