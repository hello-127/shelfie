# Shelfie - developer guide (read first)

**Shelfie**. Qatar food-security hackathon, Track 1 (Food Security & Supply Resilience).
Round 1 PoC deadline: **5 Dec, 23:59**. Judging: Impact 25 · Technical execution 25 (must WORK) · Innovation 20 · Feasibility 20 · Pitch 10.
Tagline: **"Every batch has a story. Shelfie reads it."** Motto: **"AI predicts, the engine decides, a human approves."**

## Product
Reusable sensors log temperature/humidity of food pallets. A QR passport (GS1 Digital Link) shows the batch history.
A shelf-life model predicts days left (p10/p50/p90 + confidence). A routing engine recommends supermarket / discount shop
(with price) / food rescue partner / blocked-unsafe using days left **on arrival**, each shop's minimum accepted days,
demand forecast, capacity and travel time. FEFO ordering. Impact tracker (kg saved + water footprint). Arabic + English.
Name the product "Shelfie" everywhere. "Thermal passport" is only the batch page: **"Shelfie Passport"**.

## Hard rules
- Simulated data is **always labelled as simulated** (`<SimulatedDataBanner/>` on data pages; footer says it too).
- No real store/charity names: use "Retailer A", "Discount Market B", "Food Rescue Partner A", etc.
- Demo GTINs use the GS1 restricted-circulation prefix `020…` with valid check digits: **demo identifiers, not registered**.
- Engine returns **reason codes + params**, never sentences; the UI translates them.
- Freshness colour is always paired with an icon + word (`<FreshnessBadge/>`).
- Use logical Tailwind props (`ms- me- ps- pe- start- end-`), never `ml-/mr-/left-/right-`. Arabic = `dir="rtl"`.
- Flat design: **no gradients**, generous whitespace, `rounded-2xl` cards, `shadow-soft`.
- No backend, no real auth. TypeScript strict (`noUncheckedIndexedAccess` on).

## Tech stack
Vite 8 + React 19 + TypeScript (strict) + Tailwind v4 (`@tailwindcss/vite`, tokens in `src/styles/index.css` `@theme`)
+ React Router 7 + Framer Motion + Recharts + Zustand (persisted) + i18next/react-i18next + Vitest + qrcode + html5-qrcode
+ lucide-react icons. Deployed on Vercel (`vercel.json` SPA rewrite).
Scripts: `npm run dev` · `npm run build` · `npm test` · `npm run gen:data`.

## Code areas (one area per change; shared files: add, don't restructure)
| Path | Area |
|---|---|
| `src/engine/**` (pure TS logic + tests, no React) | engine |
| `src/features/dashboard/**` | dashboard |
| `src/features/passport/**`, `src/features/scan/**`, `src/features/stickers/**` | passport |
| `src/features/landing/**`, `src/features/impact/**`, `src/i18n/` (setup) | landing + i18n |
| **Shared**: `src/types.ts`, `src/state/store.ts`, `src/components/ui/`, `src/components/layout/`, `src/data/`, `src/App.tsx` routes, `src/styles/`, `scripts/` | core (others may ADD, not restructure) |

Translations: `src/i18n/locales/{en,ar}/{common,dashboard,passport,landing}.json`. Each area edits only its namespace
(common = core). Always add **both** en and ar keys.

## Design tokens (Tailwind classes)
Brand: `burgundy #6B1F2A` (headings, nav) · `coral #F5663A` Orange (accents/charts) · `coral-dark #C0382B` Crimson (primary buttons, links) · `amber #E24A2C` Vermilion
(accents) · `peach #F7D9C4` (soft surfaces) · `cream #FDF6EF` (page bg) · `ink #2A1A1F` (text).
Freshness (separate from brand): `fresh-green #3E8E5E` · `fresh-yellow #E3B23C` · `fresh-red #B23A3A`.
Fonts: Manrope (`font-heading` + `font-body`) · Arabic IBM Plex Sans Arabic (auto when `lang=ar`).
UI kit (`src/components/ui`, import from `../components/ui`): Logo, Card, Button, Badge, FreshnessBadge, StatTile
(count-up), SectionHeader, Tabs, Drawer, EmptyState, SimulatedDataBanner, Page (page transition + stagger), motion variants.
Motion respects `prefers-reduced-motion` (`<MotionConfig reducedMotion="user">` in App + CSS fallback).

## Logo rule
`src/components/ui/Logo.tsx` = final brand mark (`public/brand/shelfie-mark-*.webp`) + "Shelfie" wordmark (Manrope, burgundy).
Always use `<Logo/>` / `<LogoMark/>`; never inline another logo. Favicons: `public/favicon-32.png`, `apple-touch-icon.png`.

## Data model (`src/types.ts`)
- `ProductProfile` {id, name{en,ar}, gtin, idealTempC, baseShelfLifeDaysAt0C{min,mode,max}, q10{min,mode,max},
  humidityOptimal[min,max], dateType 'best_before'|'use_by', waterFootprintLPerKg, status 'full'|'preview', sources[]}
- `Reading` {t ISO, tempC, rh} every 15 min · `BatchEvent` {t, type, place?} (place is a code, translate it)
- `Batch` {id, gtin, lot, productId, origin (ISO country), packedAt, quantityKg, pallets, importerId, plannedDestinationId?,
  connectivity 'live'|'store_and_forward', stage 'in_transit'|'at_port'|'warehouse'|'dispatched', readings[], events[], scenario?}
- `Destination` {id, name{en,ar}, type 'supermarket'|'discount'|'restaurant'|'grocery'|'rescue', minDaysOnArrival,
  capacityKg, currentStockKg, travelHours, salesHistory{productId: [{date, kg}]}, acceptsUseBy, priceFactor?}
- Engine results: `ShelfLifeResult`, `DemandForecast`, `RouteOption`, `RoutingResult`, `ImpactSummary`, `Alert`, `ReasonCode{code, params}`.

## Engine API (`src/engine/index.ts`, currently STUBS returning mock values)
`predictShelfLife(readings, product, opts)` · `forecastDemand(dest, productId, horizon)` · `routeBatch(batch, ctx)` ·
`fefoSort(items)` · `computeImpact(approved)` · `evaluateAlerts(batch, product)` (warning hook, unused yet).

## Simulated data (`src/data/*.json`, from `scripts/generate-data.ts`, seed 20261205)
Simulated "now" = `meta.json.anchor` (2026-12-04T06:00Z): use it, not `Date.now()`, for days-left maths.
- 4 products: chilled chicken (full, use_by 10 d, square-root growth model) + tomato (full, Q10 + chilling injury <8 °C),
  lettuce + yogurt (preview). Params in `src/engine/constants.ts`.
- 17 batches: SHF-CHI-001..008, SHF-TOM-009..015, SHF-LET-016, SHF-YOG-017. Traces: pre-cool, transit, Qatar stress (port/border
  delay, door-open, reefer failure). Unsafe: CHI-008, TOM-015. Live in-transit: CHI-001, CHI-002, TOM-009.
- 8 destinations: Retailer A/B/C (min 5/3/2 d), Discount Market A/B (min 1), Restaurant A (1.5), Grocery A (2),
  Food Rescue Partner A (0.5; use_by only if cold chain intact and >= 1 d to use-by). Travel 1-8 h. 56 days sales/product, Thu-Sat peak + noise.
- Accessors: `src/data/index.ts` (`products`, `batches`, `destinations`, `getBatch`, `getBatchByGs1`, `allBatches` incl. shipped…), GS1 helpers in `src/data/gs1.ts`.

## State (`src/state/store.ts`, Zustand persisted to localStorage `shelfie-state-v1`, try/catch storage)
role, language, approvals{batchId → {destinationId, decision, approvedAt, role}}, scanEvents[], destinationOverrides{destId → Partial<Destination>},
watchlist[], donationResponses[], supplyOrders[], shippedBatches[]; actions setRole, setLanguage, approve, clearApproval, addScanEvent, setDestinationOverride, toggleWatch, addDonationResponse, placeOrder, respondToOrder, shipOrder, resetDemo.
Roles: supplier, importer, warehouse, retailer, rescue, public. No real auth.

## Routes (`src/App.tsx`)
`/` landing · `/dashboard` · `/01/:gtin/10/:batch` passport (GS1 Digital Link) · `/p/:batchId` short alias · `/scan` ·
`/stickers` · `/impact` · `*` not found. Browser title "Shelfie". Footer "Shelfie prototype - simulated data". No team name in the product or docs.

## Changelog (1-3 lines per change, newest last)
- foundation: scaffold, tokens, UI kit, placeholder logo, i18n split, store, types, engine stubs, seeded data,
  stub routes. Build + tests green. Bundle >500 kB (data JSON): consider lazy routes later.
- passport/scan/stickers: mobile-first passport (quick view, mini + full charts, Get insights with explanation,
  all-destination routing, watchlist), role views, scan-event logging + warehouse flags. `/scan` lazy html5-qrcode + manual
  fallback. `/stickers` A4 print (12/page) + PNG per sticker. EN+AR in `passport.json`, incl. all engine reason codes.
- engine: stubs replaced. Q10 + humidity + seeded Monte Carlo shelf life (strawberry calibrated from UC Davis/HB66; products.json
  synced from `engine/constants.ts`), Holt-Winters demand, split routing with status + reason codes, FEFO, impact, alerts (uncalled).
  Only optional fields/params added to types/API. Docs: `docs/model.md`. Note: `npm run gen:data` would overwrite calibrated products.json.
- dashboard: role views (importer FEFO + drawer w/ approve/override, warehouse, retailer live-editable profile, rescue
  accept/decline) + Impact page at `src/features/dashboard/ImpactPage.tsx`; EN+AR `dashboard.json` (reason codes under `reason.*`).
  `/impact` in App.tsx now imports the dashboard ImpactPage. Engine reason codes need matching `reason.*` keys.
- demo polish: landing (hero, live demo QR for `SHF-STR-001`, 3 cited problem numbers, 5 steps, 4 roles); heat-spike
  demo on the passport (importer, in_transit + live): `src/data/demo.ts` + `store.heatSpikes`, re-run engine, `evaluateAlerts` toast;
  `resetDemo` keeps role + language. Dashboard reasons now read `passport:reasons.*` (single source). Arabic: batch = "دفعة",
  lot = "رقم التشغيلة". AA contrast: primary = `bg-coral-dark` (#b8411b), green text = `text-fresh-green-ink`, muted text ≥ `text-ink/70`.
  Lazy routes. README + `docs/video-script.md`. Problem figures: FAO SDG 12.3.1a (13%), UNEP FWI 2024 (19%), Qatar NFSS (~90%, older).
- products + foods: strawberries replaced by chicken + tomato; `/foods` page from the team food matrix
  (`src/data/foodMatrix.ts`, 10 categories x 4 factors) + passport "What shortens its life" card. ML: `src/engine/ml/` (GBM JSON
  inference, `kinetics.model = ml` hook); Python training planned in `ml/`.
- ML: Python (`ml/`, scikit-learn) trains 2 models on real CC BY data (Mendeley fruit spoilage; beef e-nose TVC), exported
  to JSON; `src/engine/ml/adjust.ts` feeds them into `predictShelfLife` only inside their training range (reasons `ml_fruit_risk`,
  `ml_meat_bacteria`). Chicken heat spike = 3 h at 31 °C. Windows blocks pandas DLLs (Smart App Control): scripts use csv + numpy.
- approvals: `Approval.parts[]` = per-shop requests (pending/accepted/declined). Drawer `SplitEditor` (pre-filled engine
  split, multi-shop, kg edit, unassigned-kg warning); `ShopRequests` inbox in Retailer + Rescue views; declined shops are excluded
  from that batch's routing (re-plan); Impact counts accepted parts only.
- brand: final logo (S-ribbon mark) in header, hero, favicons, sticker PNG; Manrope font; palette from brand board
  (Orange/Vermilion/Crimson/Burgundy/Ivory), primary buttons Crimson for AA contrast.
- suppliers: new Supplier role (`src/data/suppliers.ts`: Supplier A/B/C, product lists). Distributor orders from the dashboard
  (`SupplierOrders`); supplier accepts and ships (`SupplierView`), which creates the batch (next id, demo GTIN, simulated 8 h
  live trace) + passport QR sticker; it joins every list as In transit. Stored in `supplyOrders` / `shippedBatches`.
