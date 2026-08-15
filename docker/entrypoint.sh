#!/bin/sh
# TouchBase container entrypoint.
#
# Modes:
#   app        (default) run the web app. Also starts its own cron daemon for the
#              daily digest (single-container setups) unless RUN_CRON=0.
#   digest     sidecar mode: ONLY the cron daemon that runs the daily digest on
#              DIGEST_SCHEDULE, sharing the /app/data volume with the app.
set -e

MODE="${1:-app}"

# crond does not pass environment variables to jobs, so persist the ones the
# digest needs (SMTP config, timezone, schedule) for the cron wrapper to source.
env | grep -E '^(TOUCHBASE_|DIGEST_|TZ|PATH|HOME)=' > /app/.cronenv || true

SCHEDULE="${DIGEST_SCHEDULE:-0 8 * * *}"

write_crontab() {
  printf '%s cd /app && . /app/.cronenv && node_modules/.bin/tsx scripts/digest.ts >> /app/data/digest.log 2>&1\n' "$SCHEDULE" > /etc/crontabs/root
}

if [ "$MODE" = "digest" ]; then
  # Sidecar: cron only, foreground so the container stays alive.
  write_crontab
  exec crond -f -l 2
fi

# App mode.
if [ "${RUN_CRON:-1}" = "1" ]; then
  write_crontab
  crond -b -l 2
fi

exec node_modules/.bin/tsx server/index.ts
