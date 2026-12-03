# Shelfie ML (Python)

Python trains the models; the app runs them in the browser (no server needed).

```powershell
py -m venv ml/.venv        # or the full path to python.exe
ml/.venv/Scripts/python.exe -m pip install -r ml/requirements.txt
ml/.venv/Scripts/python.exe ml/train_fruit.py
ml/.venv/Scripts/python.exe ml/train_meat.py
```

| Script | Data (real, open) | Model | Output |
|---|---|---|---|
| `train_fruit.py` | Marius & Mugisha 2025, Mendeley Data, doi:10.17632/czz68d9fwj.1 (CC BY 4.0), copy in `data/` | scikit-learn GradientBoostingClassifier | `src/engine/ml/models/fruit_spoilage.json` |
| `train_meat.py` | Wijaya, Sarno & Zulaika 2018, Mendeley Data, doi:10.17632/mwmhh766fc.3 (CC BY 4.0), copy in `data/beef_enose_mendeley/` | scikit-learn GradientBoostingRegressor (bacteria count) | `src/engine/ml/models/meat_tvc.json` |

The script prints held-out accuracy and checks that the exported JSON gives the same answers as scikit-learn.
The app uses each model only inside the range of its training data (`src/engine/ml/adjust.ts`).
Next: more meat data from ComBase (free account at combase.cc) to cover cold temperatures too.
