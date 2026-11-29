# ShopSense — Smart Retail Operations & Hyperlocal Promo AI

ShopSense helps independent local businesses (kirana stores, bakeries, neighborhood groceries) manage daily stock, record counter sales in 1 click, consult a grounded AI Counter Advisor, and convert near-expiry or surplus inventory into multilingual WhatsApp campaigns and downloadable PNG counter posters.

## Core Capabilities

1. **Counter Inventory & Strict Validation**: Full CRUD, 1-click Counter Sale (`−1`) and Quick Restock (`+5`), supplier CSV/bill paste import, INR (`₹`) currency formatting, Indian date validation (`DD/MM/YYYY` and `YYYY-MM-DD`), and synchronized client + server validation with CSV formula-injection neutralization.
2. **AI-Driven Stock Triage & Counter Advisor**: Deterministic triage engine (`shared/triage.ts`) for **Clearance Priorities**, **Restock Alerts**, and **Smart Product Combos**, enhanced by Google Gemini (`gemini-flash-latest` via `@google/genai`) with TTL response caching and deterministic fallback.
3. **Hyperlocal Promo Studio & PNG Signboards**: Multilingual WhatsApp Broadcast and In-store Signboard generation (**English**, **Hindi**, **Marathi**) with strict anti-hallucination price/offer guardrails plus Canvas-rendered **PNG Counter Poster** download.
4. **Full 3-Language UI (`EN | हिं | म`), Light/Dark Theme & 3 Store Presets**: Instant 1-click store presets (**Kirana**, **Bakery**, **Pharmacy**) in Demo mode, **Dark/Light** theme switcher, and isolated **My Shop** ledgers backed by atomic JSON persistence (`data/shopsense-store.json`) or optional Firestore.
5. **Security & Reliability**: Helmet CSP, `Permissions-Policy`, `Strict-Origin` Referrer Policy, production CORS lock, HMAC-signed `HttpOnly` session cookies, optional `scrypt` Shop Passcode Lock (`timingSafeEqual`), prototype-pollution payload filtering, LLM `<user_input>` prompt-injection delimiter escaping, proxy-safe sliding-window rate limiting (`429` + `Retry-After`), `512 KB` payload cap (`413`), and multi-stage non-root `Dockerfile`. See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md).

## Quick Start

```bash
npm install
npm run dev
```

- Frontend (dev): `http://localhost:5173`
- Backend API (dev): `http://localhost:8080`
- Tests & Checks:
  ```bash
  npm run typecheck
  npm test
  npm run build
  ```
