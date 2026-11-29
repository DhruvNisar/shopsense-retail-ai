# Stage 1: Build TypeScript frontend & backend
FROM node:22-alpine AS builder
WORKDIR /build

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Stage 2: Minimal non-root production runtime
FROM node:22-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    PORT=8080

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /build/dist ./dist

RUN mkdir -p /app/data && chown -R node:node /app
USER node

EXPOSE 8080
CMD ["node", "dist/server/server/index.js"]
