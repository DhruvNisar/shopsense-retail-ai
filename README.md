# ShopSense — Smart Retail Operations & Hyperlocal Promo AI

**Repository:** https://github.com/DhruvNisar/shopsense-retail-ai  
ShopSense helps independent local businesses (kirana stores, bakeries, pharmacies, neighborhood groceries) prevent silent expiry losses, catch low stock early, record 1-click counter sales, consult a grounded AI Counter Advisor, and convert near-expiry or overstocked batches into localized WhatsApp broadcasts and printable PNG counter signboards.

---

## 1. Problem Statement & Solution

Local retailers manage fast-moving staples alongside short-shelf-life perishables using paper registers or static spreadsheets. Two costly failure modes happen daily:
1. **Unnoticed Expiry & Overstock Tie-Up:** Fresh batches expire before discounts are launched, while excess slow movers lock up cash.
2. **Stockouts & Zero Marketing Bandwidth:** Retailers lack quick math-backed supplier reorder quantities and struggle to draft clean bilingual/regional promotional messages and posters.

**ShopSense** converts inventory ledgers into **deterministic 3-bucket triage**, **AI-grounded retail recommendations**, and **1-click multilingual promos + PNG signboards** across **English**, **Hindi**, and **Marathi**.

---

## 2. How Each Core Requirement Is Addressed

| Requirement | ShopSense Implementation | Key Modules |
|---|---|---|
| **1. Strict Inventory Input & Validation** | Manual modal entry, supplier bill / structured CSV paste import, 1-click Counter Sale (`−1`) & Quick Restock (`+5`), Indian `₹` formatting & calendar-exact `DD/MM/YYYY` / `YYYY-MM-DD` validation (including leap years). Rejects negative/NaN bounds, empty names, impossible dates, oversized payloads (`413`), prototype-pollution keys (`__proto__`), XSS tags, CSV formula prefixes (`=`, `+`, `-`, `@`), and `<user_input>` prompt injection delimiters. | [`shared/validation.ts`](shared/validation.ts), [`src/lib/format.ts`](src/lib/format.ts), [`src/components/ProductModal.tsx`](src/components/ProductModal.tsx) |
| **2. Deterministic + AI Stock Triage (3 Exact Buckets)** | Pure rule-based engine classifies stock into **Clearance Priorities**, **Restock Alerts**, and **Smart Product Combos**, enriched server-side by Google Gemini (`gemini-flash-latest` via `@google/genai`) with TTL caching and instant deterministic fallback. Includes an interactive AI Counter Advisor (`POST /api/advisor`). | [`shared/triage.ts`](shared/triage.ts), [`server/gemini.ts`](server/gemini.ts), [`src/pages/StockIntelligencePage.tsx`](src/pages/StockIntelligencePage.tsx) |
| **3. Hyperlocal Promo Studio & PNG Signboards** | Generates localized WhatsApp Broadcasts and In-store Signboards across **English, Hindi, and Marathi**, multiple retail tones, strict anti-hallucination price/offer guards, 1-click Copy, and Canvas-rendered **Download PNG Counter Poster**. | [`src/pages/PromoStudioPage.tsx`](src/pages/PromoStudioPage.tsx), [`src/lib/posterCanvas.ts`](src/lib/posterCanvas.ts), [`server/gemini.ts`](server/gemini.ts) |
| **4. Security, Stateless Passcode Lock & WCAG 2.1 AA** | Helmet CSP (`frameAncestors: 'none'`), `Permissions-Policy`, production CORS lock, HMAC-signed `HttpOnly` session & stateless `scrypt` **Shop Passcode Lock** (`423 Locked` API guard, redacted locked workspace payloads, focus-trapped lock overlay), sliding-window rate limits (`429` + `Retry-After`), lazy code-split routes & locales (`en`/`hi`/`mr`), `#main-content` skip landmarks, `prefers-reduced-motion`, and Light/Dark AA contrast themes. | [`server/security.ts`](server/security.ts), [`server/app.ts`](server/app.ts), [`src/components/PinLockOverlay.tsx`](src/components/PinLockOverlay.tsx), [`src/styles/tokens.css`](src/styles/tokens.css) |

---

## 3. System Architecture & Environment Variables

```
React 19 + Vite 6 + TypeScript (Lazy Route Chunks + On-Demand EN/HI/MR Locales)
├── src/pages/          # Overview, Inventory, Stock Intelligence, Promo Studio, Reports, Settings
├── src/components/     # PinLockOverlay, PasscodeCard, ProductModal, BillPasteDrawer, ConfirmDialog
├── shared/             # Deterministic triage engine, strict validation, domain types
└── server/             # Express + Helmet API (api/index.ts serverless adapter, HMAC/scrypt security, Gemini AI, Firestore/JSON storage)
```

| Variable | Required | Purpose |
|---|:---:|---|
| `SESSION_SECRET` | Yes (Prod) | 32+ char key for HMAC-SHA256 session and stateless passcode unlock cookies |
| `GEMINI_API_KEY` | Optional | Server-side Google Gemini API key (gracefully falls back to deterministic rules when omitted) |
| `GEMINI_MODEL` | Optional | Gemini model override (defaults to `gemini-flash-latest`) |
| `ALLOWED_ORIGIN` | Optional (Prod) | Comma-separated allowed CORS origins in production |
| `FIREBASE_PROJECT_ID` / `CLIENT_EMAIL` / `PRIVATE_KEY` | Optional | Optional Firestore persistence (falls back to atomic JSON storage) |
| `SHOPSENSE_STORE_FILE` | Optional | Override local store file path (used by isolated integration tests) |

---

## 4. Quick Start & Verification

```bash
cp .env.example .env
npm install
npm run dev          # Frontend: http://localhost:5173 | API: http://localhost:8080
```

Run full automated checks:

```bash
npm run typecheck    # Strict TypeScript check (client + server)
npm run lint         # ESLint across src, server, shared, api, tests
npm test             # Node/TSX unit, integration, security & accessibility tests (25/25 passing)
npm run build        # Production Vite client + Express server build
npm audit --omit=dev # Zero production vulnerabilities
```
