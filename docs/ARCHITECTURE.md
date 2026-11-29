# ShopSense Architecture & Security Specification

## 1. System Overview

ShopSense is a full-stack retail operations platform built with **React 19 + TypeScript + Vite 6** on the frontend and **Express + Node.js** on the backend, sharing pure validation and deterministic triage domain modules via `shared/`.

```text
[ Browser / Counter Tablet (React + Vite) ]
       │  (Same-Origin HTTPS / Signed HttpOnly Cookie)
       ▼
[ Express Server (Cloud Run / Node 22 Non-Root) ]
  ├── Helmet CSP + Permissions-Policy + Production CORS Lock
  ├── Prototype-Pollution Filter + 512 KB Payload Guard
  ├── Proxy-Safe Sliding-Window Rate Limiter (API / Auth / AI)
  ├── scrypt + timingSafeEqual Optional Shop Passcode Lock
  ├── Deterministic Triage Engine (shared/triage.ts)
  ├── Google Gemini AI (gemini-flash-latest)
  │     ├── <user_input> Delimiter Isolation (Anti-Prompt-Injection)
  │     ├── Bounded LRU + TTL Cache (3 min, SHA-256 key)
  │     └── Single Transient Retry + Deterministic Offline Fallback
  └── Atomic Temp-File Persistence (data/shopsense-store.json)
```

## 2. Stock Triage Engine (`shared/triage.ts`)

1. **Expired / Near-Expiry Clearance**: Items past expiry or within `expiryWarningDays` are ranked by `urgency` (`critical`, `high`, `medium`) with actionable clearance suggestions.
2. **Excess Capital Alert**: Stock above `max(round(maxStock * excessStockMultiplier), minThreshold * 3)` is flagged to free working capital.
3. **Restock Alerts**: Items at or below `minThreshold` compute exact supplier reorder quantities targeting `max(maxStock, minThreshold * 2)`.
4. **Smart Combos**: Habit-based pairings prioritize moving clearance/excess stock alongside daily staples.

## 3. Security & Privacy Controls

- **Zero Exposed Secrets**: `GEMINI_API_KEY` and `SESSION_SECRET` stay strictly server-side.
- **Session Integrity**: `shopsense_sid` cookie signed with HMAC-SHA256 (`HttpOnly`, `SameSite=Lax`, `Secure` in production) isolates per-browser `My Shop` ledgers.
- **Optional Passcode Lock**: 4–8 digit passcode hashed with 16-byte random salt (`crypto.scryptSync`) and verified via `crypto.timingSafeEqual`; enforces `HTTP 423 Locked` on `My Shop` writes when locked.
- **CSV Formula Neutralization**: `sanitizeCsvCell()` prefixes leading `=`, `+`, `-`, `@`, `\t`, `\r` before exporting `.csv` reports.
- **LLM Prompt-Injection Defense**: Untrusted shop, item, and advisor text is escaped (`</?user_input>`) and fenced inside `<user_input>...</user_input>` with strict system instructions.
