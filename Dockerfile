# TouchBase — self-hosted personal CRM.
# Multi-stage build: frontend + deps in the builder, slim runtime with cron.
#
#   docker build -t touchbase .
#   docker run -d -p 3000:3000 -v touchbase-data:/app/data -e TZ=Europe/London touchbase
# or just: docker compose up -d

# ---- Builder: install deps + build the frontend ----
FROM node:24-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

# ---- Runtime ----
FROM node:24-alpine

ENV NODE_ENV=production \
    PORT=3000 \
    TZ=UTC

WORKDIR /app

# tzdata makes the TZ env var work for the daily digest's local-time dates.
RUN apk add --no-cache tzdata

COPY --from=builder /app/package.json /app/package-lock.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server ./server
COPY --from=builder /app/shared ./shared
COPY --from=builder /app/scripts ./scripts
COPY docker/entrypoint.sh /app/docker/entrypoint.sh
RUN chmod +x /app/docker/entrypoint.sh \
  && mkdir -p /app/data

# The local SQLite database (photos included) lives here — mount a volume.
VOLUME /app/data

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/api/health || exit 1

# Entrypoint modes: "app" (default; also runs its own cron for the digest
# unless RUN_CRON=0) or "digest" — a sidecar that only runs the daily digest
# cron on DIGEST_SCHEDULE, sharing the /app/data volume.
CMD ["sh", "/app/docker/entrypoint.sh"]
