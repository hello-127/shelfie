# Shelfie

**Every batch has a story. Shelfie reads it.** - by Team Sigma

Shelfie turns cold-chain sensor data into decisions for fresh food in Qatar: a QR "Shelfie Passport" (GS1 Digital Link)
shows each batch's temperature history, a shelf-life model predicts days left, and a routing engine recommends
supermarket, discount shop, food rescue partner or block. *AI predicts, the engine decides, a human approves.*

> Prototype. **All data is simulated**; store and partner names are placeholders. Demo GTINs are not registered.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build
npm test
npm run gen:data   # regenerate deterministic simulated data
```

Stack: Vite, React, TypeScript, Tailwind, React Router, Framer Motion, Recharts, Zustand, i18next (English / Arabic RTL).
See `CLAUDE.md` for architecture and conventions.
