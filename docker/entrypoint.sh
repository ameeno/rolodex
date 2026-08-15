#!/bin/sh
# TouchBase container entrypoint: starts the cron daemon (daily digest) and the app.
set -e

# crond does not pass environment variables to jobs, so persist the ones the
# digest needs (SMTP config, timezone, schedule) for the cron wrapper to source.
env | grep -E '^(TOUCHBASE_|DIGEST_|TZ|PATH|HOME)=' > /app/.cronenv || true

# Write the crontab. Schedule is configurable with DIGEST_SCHEDULE
# (default: daily at 08:00 in the container's timezone).
SCHEDULE="${DIGEST_SCHEDULE:-0 8 * * *}"
printf '%s cd /app && . /app/.cronenv && node_modules/.bin/tsx scripts/digest.ts >> /app/data/digest.log 2>&1\n' "$SCHEDULE" > /etc/crontabs/root

# Start the cron daemon in the background.
crond -b -l 2

# Run the app (listens on 0.0.0.0:${PORT}).
exec node_modules/.bin/tsx server/index.ts
