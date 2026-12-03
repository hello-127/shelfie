# Shelfie - 2-minute pitch video

**Every batch has a story. Shelfie reads it.** - Team Sigma
Record the screens in Chrome at 1280×800 and on a phone (portrait). Before each take, press **Reset demo** on the passport so the state is clean.
All figures on screen are simulated except the three problem numbers (each source is shown on the landing page).

## Script (~260 words, ~2:00)

| # | Time | Voice-over | Screen recording |
|---|------|-----------|------------------|
| 1 | 0:00-0:20 | "Qatar imports around ninety percent of its food. Worldwide, thirteen percent of food is lost before it reaches a shop, and nineteen percent of what reaches us is wasted. For fresh food, heat is the hidden clock: a few hours on a hot quay can cost days of shelf life, and nobody sees it." | Landing page: hero, then scroll to "The problem in 3 numbers" (the cards animate in). |
| 2 | 0:20-0:35 | "Meet Shelfie. Reusable sensors log the temperature and humidity of every pallet, every fifteen minutes. Any phone, at the port, in the warehouse or in the shop, scans the QR sticker..." | Phone: point the camera at the live demo QR on the landing page (or a printed sticker from `/stickers`). The passport opens. |
| 3 | 0:35-0:50 | "...and opens the Shelfie Passport. Chilled chicken from Saudi Arabia: six to eight days left, fresh. Colour, icon and word, in English or Arabic." | Phone: passport quick view, the freshness badge, the days range. Tap العربية once, then back. |
| 4 | 0:50-1:10 | "Get insights shows why. The trip chart, what cut shelf life, and every destination compared. Retailer A needs five days and this batch has them, so it goes to Retailer A and Retailer B." | Desktop: passport, **Get insights**: the full chart, then "What reduced shelf life", then the routing list (Retailer A and B recommended). |
| 5 | 1:10-1:35 | "Now the truck waits three hours at the Abu Samra border with its cooling off. The live sensor reports it, and our AI, trained in Python on real lab data, checks how much bacteria grew. The days left drop, Retailer A is out, Shelfie reroutes to Retailer B, and because the cold chain broke, it will not be donated. AI predicts, the engine decides, a human approves." | Desktop: role *Importer*, **Simulate heat spike**. Hold on the before/after card, the AI bacteria line, the new destination and the toast. Then dashboard: approve in the drawer. |
| 6 | 1:35-1:48 | "Every approval adds up on the impact page: kilograms of food saved, sold at a discount or donated, and the water it took to grow them." | `/impact`: the count-up tiles and the cumulative chart. |
| 7 | 1:48-1:56 | "In Round 2 we pilot with real sensors, one importer and one food rescue partner, and add machine learning that learns from real inspections, on top of the science." | README "Round 2 plan", or a simple title card. |
| 8 | 1:56-2:00 | "Shelfie. Every batch has a story. We are Team Sigma." | Landing hero with the logo (placeholder) and the tagline. |

## 30-second fallback

| Time | Voice-over | Screen |
|------|-----------|--------|
| 0:00-0:08 | "Qatar imports about ninety percent of its food, and heat silently eats its shelf life." | Landing: problem numbers. |
| 0:08-0:18 | "Shelfie: scan the QR, see days left, and see where the batch should go." | Phone scan, then the passport quick view. |
| 0:18-0:26 | "A port delay? The batch turns red and Shelfie reroutes it before it is wasted. A human approves." | Simulate heat spike: before/after card and toast. |
| 0:26-0:30 | "Every batch has a story. Shelfie reads it. Team Sigma." | Landing hero. |

## Checklist before recording
- [ ] `npm run build` passes, and the Vercel URL is open on the laptop and the phone (camera access needs https).
- [ ] Role is *Importer*, **Reset demo** has been pressed, and the language is English.
- [ ] The phone has the QR from the landing page in view (or a sticker printed from `/stickers`).
- [ ] System reduced-motion is off for the recording (animations are part of the story).
