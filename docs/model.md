# Shelfie model: how it works

*"AI predicts, the engine decides, a human approves."* Code: `src/engine/`. Every number is in `src/engine/constants.ts`, with its source.

## 1. Shelf life (`predictShelfLife`)
- **Temperature-time integration.** The relative spoilage rate at temperature T is `r(T) = Q10^((T − Tref)/10)`, where Tref is the product's ideal temperature. Each sensor reading counts for the time until the next reading. Consumed life = Σ `dt_days · r(T) · h` / base shelf life at Tref, where h is the humidity factor. Days left = `(1 − consumed) · base / r(T_storage)`. Storage is assumed to be at the ideal temperature unless a different `storageTempC` is passed.
- **Humidity.** When RH is below the optimal range, the rate rises by 2.5 % per %RH below it, up to ×1.6 (water loss). When RH stays above 98 % and above the optimal maximum for at least 6 h, the rate is ×1.25 (condensation and mould risk). Packaged yogurt has no humidity effect.
- **Gaps.** Time with no readings uses the last seen temperature or ideal + 4 °C, whichever is higher. This covers packing before the first reading and any gap longer than 2 h. Gaps are reported as `data_gap`.
- **Uncertainty.** A seeded Monte Carlo run of 500 draws samples Q10 and the base shelf life from triangular distributions and returns p10/p50/p90 days left. Confidence comes from `(p90 − p10)/p50`: high ≤ 0.75, medium ≤ 1.25, otherwise low. A batch with no readings is always low.
- **Label.** The label uses p10, the conservative estimate: green if p10 ≥ 4 days, yellow if p10 ≥ 1.5 days, red otherwise.
- **Safety gate.** A batch is unsafe if its use-by date has passed, if p90 ≤ 0, or if it had a severe excursion. For produce, severe means above 30 °C for more than 4 h in a row; for yogurt, above 20 °C for more than 2 h. **Unsafe batches are never routed.**

**Strawberry calibration.** Sources: UC Davis Postharvest Technology Center and USDA Handbook 66. Respiration is 6–10, 25–50 and 50–100 ml CO₂/kg/h at 0, 10 and 20 °C. Over 0–20 °C, Q10 = √(R20/R0), which gives 2.24 at the lowest ratio, 3.06 at the midpoint and 4.08 at the highest. UC Davis says deterioration at room temperature is "about 10× faster than at 0 °C", which gives Q10 = √10 ≈ 3.16. The model therefore uses **Q10 ∈ [2.2, 3.1, 4.1]** (min, mode, max) and a **base life of [5, 7, 10] days at 0 °C**. Lettuce and yogurt values are **preview estimates**. Water footprint: the strawberry figure from Mekonnen & Hoekstra (2011) could not be confirmed, so the model uses that paper's global fruit average (962 L/kg), marked **TODO-VERIFY**.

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
- One Q10 over 0–20 °C simplifies the biology: near 0 °C, strawberries are more temperature-sensitive than this Q10 implies, and above about 25 °C less.
- Sensors record **air** temperature. Pulp temperature lags behind it, and the model ignores that lag.
- Spoilage is treated as one quality index. Mould, softening and colour are not modelled separately. A safety gate based on time above a temperature is a heuristic, not a microbiological model.
- Humidity effects and all lettuce and yogurt values are estimates. The strawberry water footprint is unverified.
- Sales history is simulated. The forecast does not model promotions, holidays or Ramadan.
- With the simulated traces, 2–3 h of field heat at about 22 °C uses up more than a day of strawberry life. Most strawberry batches therefore come out yellow, which matches the literature. The simulated shop minimums were lowered to match (Retailer B and C: 1.5 days; discount: 1 day). Retailer A keeps its strict 5-day minimum and rejects every strawberry batch.

## Round 2: ML on top of the science
The physics model stays as the baseline because it explains itself and degrades gracefully. A **gradient-boosting model** (LightGBM/XGBoost) learns the **residual**: actual days to quality failure (from retailer inspections and waste logs) minus the model's prediction. Its features: temperature and RH summary statistics, excursion counts, time since harvest, origin, variety, season, packaging and carrier. Quantile objectives give calibrated p10/p50/p90. The demand side moves to ML on real POS data, adding price, promotions, the calendar and weather. Every routing decision still goes through the same hard safety filters and needs human approval.
