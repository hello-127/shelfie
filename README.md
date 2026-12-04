# Shelfie

**Every batch has a story. Shelfie reads it.**
*AI predicts, the engine decides, a human approves.*

Shelfie tells importers where each batch of fresh food should go, using its temperature history. Qatar imports most of
its food, and a few hours on a hot quay can cost days of shelf life without anyone seeing it. Reusable sensors log the
temperature and humidity of each pallet. A QR sticker (GS1 Digital Link) opens the batch's **Shelfie Passport**, a shelf-life
model predicts the days left, and a routing engine recommends a supermarket, a discount shop (with a price), a food rescue
partner, or blocking an unsafe batch. A person approves each decision, and an impact page counts the kilograms saved and
their water footprint. The app works in English and Arabic (RTL).

**Live demo:** `https://<your-vercel-url>` *(placeholder - add after the Vercel deploy)*

> **Prototype. All data is simulated.** Store and partner names are placeholders (Retailer A, Food Rescue Partner A...).
> Demo GTINs use the GS1 restricted-circulation prefix `020` and are not registered.
> **The logo is a placeholder** (`src/components/ui/Logo.tsx` + `public/favicon.svg`).

## Try it in 2 minutes
1. Landing page: scan the live demo QR with a phone, or click it.
2. Passport (`/p/SHF-CHI-001`, chilled chicken), role *Importer*: press **Simulate heat spike**. This adds a 3 h unplugged delay
   at the Abu Samra border (up to 31 °C inside). The AI bacteria check scores the hot hours, the days left drop, the plan changes
   from Retailer A to Retailer B, and a toast explains why (the cold chain is now broken, so no donation). **Reset demo** undoes the spike.
3. Click **Get insights** for the full chart, the explanation and a comparison of every destination.
4. Dashboard (Importer): batches in FEFO order. Open one: Shelfie pre-fills the best split across shops; tick more shops or
   change the kg (it warns about kg with no shop), then **send requests**.
5. Switch "Viewing as" to *Shop / Retailer* (or *Food rescue partner*): **Accept** or **Decline** each request. A decline makes
   Shelfie re-plan the rest without that shop. **Impact** counts only accepted food.
6. **Foods**: the team's 10-category food matrix (which of temperature, humidity, vibration and ethylene matter).
7. Use the header buttons to switch to العربية or change the role.

## Run it
```bash
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest: engine + GS1
npm run build      # type-check + production build
ml/.venv/Scripts/python.exe ml/train_fruit.py   # retrain the Python ML models
ml/.venv/Scripts/python.exe ml/train_meat.py
npm run gen:data   # regenerate simulated data (overwrites the calibrated products.json, see docs/model.md)
```

## Tech stack
Vite, React 19, TypeScript (strict), Tailwind CSS v4, React Router 7, Framer Motion, Recharts, Zustand (persisted),
i18next (English and Arabic RTL), qrcode, html5-qrcode, lucide-react and Vitest. There is no backend. The app is deployed on Vercel as an SPA.

## The model in 5 lines
1. **Shelf life:** temperature-time integration. Chicken uses the square-root (Ratkowsky) bacterial growth model,
   `rate = ((T-Tmin)/(Tref-Tmin))^2`; tomatoes use Q10 (`rate = Q10^((T-Tideal)/10)`) plus a chilling-injury penalty below 8 °C; humidity penalties for both.
2. **Uncertainty:** a seeded Monte Carlo run (500 draws of the model parameters and base life) gives a p10/p50/p90 for days left and a confidence level. The label uses p10.
3. **Safety gate:** severe heat exposure, or an expired use-by date, marks a batch unsafe. Unsafe batches are never routed.
4. **Demand:** Holt-Winters with a 7-day season per shop and product.
5. **Routing:** hard filters (p10 days on arrival ≥ the shop's minimum, capacity, use-by rules), then a score (sell-through,
   tier, capacity, travel), a split allocation, a discount price from a markdown table, and leftovers to food rescue. The engine returns
   reason codes, and the UI translates them. Full details are in [`docs/model.md`](docs/model.md).

## AI models (Python)
Two scikit-learn gradient-boosting models, trained in Python on **real open data** and run in the browser, feed the shelf-life prediction:
- **Fruit spoilage** (10,995 real cold-storage readings, Mendeley, CC BY 4.0): chance that stored tomatoes go bad from temperature and humidity.
  94 % accurate on unseen data (tomatoes 97 %). Speeds up the shelf-life clock in risky storage; also the passport's *AI storage check*.
- **Meat bacteria** (5 real beef samples at 29–40 °C, hourly lab counts, Mendeley, CC BY 4.0): bacteria growth when the cold chain breaks.
  Error 0.07 log CFU/g on unseen samples (0.86 without a model). Replaces the formula for hot spells, so the days left and the route change.

Outside the data each model learned, the science formula decides. See [`ml/README.md`](ml/README.md) and [`docs/model.md`](docs/model.md).

## Data sources
- Chicken: square-root growth model (Ratkowsky et al. 1982) with literature Tmin for spoilage bacteria; 10-day use-by.
- Tomato Q10, ideal 10 °C and chilling injury: UC Davis Postharvest Technology Center and USDA Agriculture Handbook 66.
- Food categories and factors: fresh-food research matrix (`src/data/foodMatrix.ts`).
- Shape of the simulated cold-chain traces: Abdella, Brecht & Uysal (2021), arXiv:2103.12895.
- Water footprint: Mekonnen & Hoekstra (2011), chicken 4,325 L/kg, tomato 214 L/kg.
- Landing page figures: FAO SDG 12.3.1a Food Loss Index (13.3 % lost before retail, 2023), UNEP Food Waste Index
  Report 2024 (19 % wasted), and Qatar National Food Security Strategy 2018-2023 (~90 % imported; an older estimate, flagged on the page).
- Batches, sensors, shops, sales and partners are **simulated** (`scripts/generate-data.ts`, seed 20261205).

## Round 2 plan
- **Pilot:** 2-3 importers, one warehouse and one food rescue partner, with real reusable sensors on chicken and tomato pallets.
- **ML on top of the science:** gradient boosting learns the error of the Q10 model from inspection and waste logs, and
  quantile objectives give calibrated p10/p50/p90. Demand moves to ML on real POS data (price, promotions, Ramadan, weather).
- **Integrations:** GS1 EPCIS events from importer and warehouse systems, sensor gateways (LoRaWAN or cellular), and a
  backend with real roles and audit logs.
- **More products:** finish lettuce and yogurt (currently previews), then dairy and meat with use-by rules.
- **Real logo and brand**, with an accessibility audit together with Arabic-speaking warehouse staff.

## Repository map
`src/engine` (pure TS model + tests) · `src/features/{landing,dashboard,passport,scan,stickers}` · `src/data` (simulated
JSON, GS1 helpers, heat-spike demo) · `src/i18n/locales/{en,ar}` · `docs/` (model, video script). Conventions: `CONTRIBUTING.md`.
