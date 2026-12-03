# Shelfie model: how it works

*"AI predicts, the engine decides, a human approves."* Code: `src/engine/`. Every number is in `src/engine/constants.ts`, with its source.

## 1. Shelf life (`predictShelfLife`)
- **Temperature-time integration.** Each product has a rate model r(T), relative to its ideal temperature Tref. **Tomato, lettuce, yogurt:** `r(T) = Q10^((T − Tref)/10)`. **Chicken:** the square-root (Ratkowsky 1982) bacterial growth model, `r(T) = ((T − Tmin)/(Tref − Tmin))²`, with 0 below Tmin. **Tomato chilling injury:** below 8 °C the rate is ×3. Each sensor reading counts for the time until the next reading. Consumed life = Σ `dt_days · r(T) · h` / base shelf life at Tref, where h is the humidity factor. Days left = `(1 − consumed) · base / r(T_storage)`. Storage is assumed to be at the ideal temperature unless a different `storageTempC` is passed.
- **Humidity.** When RH is below the optimal range, the rate rises by 2.5 % per %RH below it, up to ×1.6 (water loss). When RH stays above 98 % and above the optimal maximum for at least 6 h, the rate is ×1.25 (condensation and mould risk). Packaged yogurt has no humidity effect.
- **Gaps.** Time with no readings uses the last seen temperature or ideal + 4 °C, whichever is higher. This covers packing before the first reading and any gap longer than 2 h. Gaps are reported as `data_gap`.
- **Uncertainty.** A seeded Monte Carlo run of 500 draws samples the model parameters (Q10 or Tmin) and the base shelf life from triangular distributions and returns p10/p50/p90 days left. Confidence comes from `(p90 − p10)/p50`: high ≤ 0.75, medium ≤ 1.25, otherwise low. A batch with no readings is always low.
- **Label.** The label uses p10, the conservative estimate: green if p10 ≥ 4 days, yellow if p10 ≥ 1.5 days, red otherwise.
- **Safety gate.** A batch is unsafe if its use-by date has passed, if p90 ≤ 0, or if it had a severe excursion. For produce, severe means above 30 °C for more than 4 h in a row; for yogurt, above 20 °C for more than 2 h. **Unsafe batches are never routed.**

**Chicken (chilled, use-by).** Square-root model with Tmin ∈ [−9, −7, −5] °C (literature range for spoilage bacteria such as *Pseudomonas* on poultry), base life [7, 9, 12] days at 0 °C, use-by 10 days. Severe excursion: above 8 °C for more than 4 h. Water footprint 4,325 L/kg (Mekonnen & Hoekstra 2012). At 20 °C this model spoils chicken 10–25× faster than at 0 °C.

**Tomato (best-before).** Ideal 10 °C, Q10 ∈ [1.9, 2.2, 2.6], base life [6, 9, 13] days, chilling injury below 8 °C (×3), RH optimum 85–95 % (UC Davis, USDA Handbook 66). Water footprint 214 L/kg. Lettuce and yogurt values are **preview estimates**.

**Food rescue and use-by.** Chicken may go to Food Rescue Partner A only if the cold chain was never broken (no `temp_excursion`/`severe_excursion`) and at least 1 day remains before the use-by date on arrival.

## 2. Demand (`forecastDemand`)
The forecast is additive Holt-Winters with a damped trend and a 7-day season (Qatar weekend). Smoothing parameters are chosen by grid search on one-step-ahead error. The ~80 % interval is ±1.28·σ·√(1+(h−1)α²). With less than two weeks of history the model falls back to a flat weekly mean.

## 3. Routing (`routeBatch`)
1. **Days on arrival** = days left − travel days. The last mile is assumed to run at the ideal temperature; `lastMileTempC` changes this.
2. **Hard filters**, each with a reason code and params: the batch is safe (`batch_unsafe`), **p10** on arrival ≥ the shop's minimum (`below_min_days {needed, onArrival}`), there is capacity left (`no_capacity`), and the use-by rules hold (`use_by_not_accepted`, `use_by_before_arrival`).
3. **Score** = 0.4 · sell-through + 0.3 · tier + 0.15 · capacity fit + 0.15 · travel. Sell-through is forecast demand over the days on arrival (capped at 7) divided by the offered kg plus half the current stock. Tier preference: supermarket 1 > grocery 0.85 > restaurant 0.75 > discount 0.5 > rescue 0.1.
4. **Allocation.** Outlets take the batch in score order, each up to its free capacity and its sellable demand, so a batch can be split. Anything left goes to the food rescue partner. A safe batch with no feasible outlet is held as `blocked` with `no_feasible_destination`.
5. **Discount price.** A markdown table on p50 days on arrival sets the price: ≥4 d → 80 %, ≥2 d → 70 %, ≥1 d → 50 %, otherwise 40 % of full price.
6. **Output.** Every destination gets a status (`recommended`, `possible` or `rejected`) and reason codes. The UI translates the codes.

`fefoSort` puts unsafe batches first, then sorts by lowest p50. `computeImpact` defines its metrics in `impact.ts`. `evaluateAlerts` is implemented and tested but not wired into the UI yet.

## Limits (be honest in the pitch)
- One Q10 per product simplifies the biology. The chicken Tmin is a literature range, not fitted to our own data yet (ComBase poultry data needs a free account: next step).
- Sensors record **air** temperature. Pulp temperature lags behind it, and the model ignores that lag.
- Spoilage is treated as one quality index. Mould, softening and colour are not modelled separately. A safety gate based on time above a temperature is a heuristic, not a microbiological model.
- Humidity effects and all lettuce and yogurt values are estimates. 
- Sales history is simulated. The forecast does not model promotions, holidays or Ramadan.
- The ML spoilage model (section 4) only learned 22–27 °C storage rooms. Transit readings are usually colder, so the app says when a batch is outside that range and keeps the formula.

## 4. Machine learning (Python)
**Fruit spoilage model** (`ml/train_fruit.py`). Python + scikit-learn `GradientBoostingClassifier` (150 small trees, depth 3) trained on a real open dataset: *A Multi-Parameter Dataset for ML Based Fruit Spoilage Prediction in an IoT-Enabled Cold Storage System* (Marius & Mugisha 2025, Mendeley Data, doi:10.17632/czz68d9fwj.1, CC BY 4.0), 10,995 sensor readings of banana, orange, pineapple and tomato labelled Good/Bad. Inputs: fruit type, temperature, humidity (what the Shelfie sensor measures). On a 20 % held-out test set: **93.6 % accuracy, AUC 0.98, tomato 97.0 %**, vs 51.5 % for always guessing the most common label. The trees are exported to JSON (`src/engine/ml/models/fruit_spoilage.json`, export checked to 1e-7) and run in the browser (`src/engine/ml/gbm.ts`) as the passport's **AI storage check**. The JSON also stores the training range, and the app says when a batch is outside it. Retrain: `ml/.venv/Scripts/python.exe ml/train_fruit.py`.

**Meat model** (`ml/train_meat.py`). Python + scikit-learn `GradientBoostingRegressor` trained on *Electronic nose dataset for beef quality monitoring under an uncontrolled environment* (Wijaya, Sarno & Zulaika 2018, Mendeley Data, doi:10.17632/mwmhh766fc.3, CC BY 4.0): 5 real beef samples left at 29–40 °C for 36 h, logged every minute, with hourly lab bacteria counts (TVC) and a sensory verdict. Inputs: hours out of the cold chain, temperature, average temperature so far, humidity. Output: bacteria count (log CFU/g). Leave-one-sample-out test (train on 4 samples, test on the unseen 5th): **mean error 0.07 log CFU/g** (0.86 with no model) and **80 % correct spoiled/not spoiled** vs the sensory panel (61 % by guessing). Adding the 9 gas sensors did not help, which supports a temperature + humidity sensor.

## 5. How the ML models change the shelf life (`src/engine/ml/adjust.ts`)
The formula is the baseline. A model only takes over for readings **inside its training range** (tree models cannot extrapolate):
- **Chicken, hot spells ≥ 29 °C** (cooling broken): the meat model predicts the bacteria growth, and the share of the bacteria budget used (from the start count up to 4.95 log, where the panel said "spoiled") **replaces** the formula's estimate for those hours. The real data shows a lag phase: bacteria need a few hours before growing fast, which the formula ignores. In the heat-spike demo the AI says the 1.8 h hot spell used 4 % of the shelf life where the formula alone says 24 %. Reason code `ml_meat_bacteria` shows both numbers. The rule-based safety gates (above 8 °C for 4 h, use-by, broken cold chain = no donation) are unchanged and still decide safety.
- **Tomato, storage at 22–27 °C and 71–95 % RH:** the fruit model's chance of going bad speeds up the clock by ×(1 + 2·p). Reason code `ml_fruit_risk` when p ≥ 10 %.

## Round 2: ML on top of the science
The physics model stays as the baseline because it explains itself and degrades gracefully. A **gradient-boosting model** (LightGBM/XGBoost) learns the **residual**: actual days to quality failure (from retailer inspections and waste logs) minus the model's prediction. Its features: temperature and RH summary statistics, excursion counts, time since harvest, origin, variety, season, packaging and carrier. Quantile objectives give calibrated p10/p50/p90. The demand side moves to ML on real POS data, adding price, promotions, the calendar and weather. Every routing decision still goes through the same hard safety filters and needs human approval.
