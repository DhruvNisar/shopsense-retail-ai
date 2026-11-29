# ShopSense — Run & Cloud Run Deployment Guide

## 1. Local Development

```bash
npm install
cp .env.example .env
# Add your GEMINI_API_KEY in .env (optional: app also works offline via verified rules)
npm run dev
```

- Web UI: `http://localhost:5173`
- API + Static Host: `http://localhost:8080` (`GET /api/health`)

## 2. Quality & Security Checks

```bash
npm audit --omit=dev
npm run lint
npm run typecheck
npm test
npm run build
```

## 3. Deploy to Google Cloud Run

ShopSense ships with a hardened multi-stage non-root [Dockerfile](./Dockerfile) (`node:22-alpine`, `USER node`):

```bash
gcloud run deploy shopsense \
  --source . \
  --region asia-south1 \
  --allow-unauthenticated \
  --set-env-vars "NODE_ENV=production,GEMINI_MODEL=gemini-flash-latest,ALLOWED_ORIGIN=https://your-service.run.app" \
  --set-secrets "GEMINI_API_KEY=GEMINI_API_KEY:latest,SESSION_SECRET=SESSION_SECRET:latest"
```
