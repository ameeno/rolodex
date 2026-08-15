# TouchBase

A private, thoughtful address book for the people in your life. It runs entirely on
your own computer — no accounts, no cloud, no internet needed. It remembers who your
people are, when you last spoke, what's going on with them, and who you're overdue a
catch-up with.

> Relationships fade by accident, not on purpose. TouchBase's job is to notice before you do.

## Getting started

Requires **Node.js 22+** (Node 24 recommended — the built-in SQLite module is used).

### One command

```bash
npm start
```

That builds the app and starts it. Open **http://localhost:3000** in your browser.
The first launch is pre-loaded with realistic sample data, so every screen looks alive
immediately. Your data is stored locally in `data/touchbase.db`.

### Development mode (with hot reload)

```bash
npm run dev
```

Starts the API (port 3000) and the Vite dev server (port 5173) together — open
**http://localhost:5173**.

### Tests

```bash
npm test        # runs the full unit + integration test suite
npm run typecheck
```

## Staying in the loop when the app is closed

TouchBase is fully local by design, so it can't push to a cloud inbox. Instead:

1. **Daily digest on the command line** — `npm run digest` prints who to contact,
   upcoming dates and due reminders (works with any notification tool):

   ```bash
   npm run digest
   ```

2. **Optional email digest** — configure your own SMTP (e.g. a Gmail app password)
   and `npm run digest` will also email the summary:

   ```bash
   export TOUCHBASE_SMTP_HOST=smtp.gmail.com
   export TOUCHBASE_SMTP_PORT=587
   export TOUCHBASE_SMTP_USER=you@gmail.com
   export TOUCHBASE_SMTP_PASS=your-app-password
   export TOUCHBASE_DIGEST_TO=you@gmail.com
   npm run digest
   ```

3. **Schedule it** with your OS scheduler — daily at 8am on Linux/macOS:

   ```
   0 8 * * * cd /path/to/touchbase && npm run digest
   ```

   (Windows: Task Scheduler running the same command.) Since it's your own machine and
   your own mail account, no data ever touches a third party.

### Backups

```bash
npm run backup      # writes a consistent snapshot to backups/touchbase-<timestamp>.db
```

## What you can do

- **Today** — the landing page. Who to contact (due and overdue, most overdue first)
  with one-click logging straight from the list, birthdays and important dates in the
  next 30 days, reminders due and overdue, a recent-activity feed, and two charts.
- **People** — a searchable table you can filter by circle and tag. Add, search, edit
  and delete people (including uploading a photo — downscaled automatically). Click any
  row for the person's full page. Import people from a **CSV** or **vCard (.vcf)** file
  — pick the file, map the columns, preview what will be added (a downloadable CSV
  template is right there in the import dialog); likely duplicates are flagged, never
  silently created.
- **Circles** — your people as a board of four columns (Inner → Close → Wider →
  Distant). Drag a card between columns to change someone's circle; sort each column by
  name, last contacted or check-in status; header counts and overdue counts update as
  you go.
- **Calendar** — a month grid of birthdays and important dates. Feb 29 birthdays are
  handled sensibly in non-leap years (shown on Feb 28). Click a day with one person to
  open them; a day with several opens a day view listing everyone.
- **Timeline** — everything that's happened across everyone, newest first, filterable
  by person and type.

### Staying in touch

- Every person belongs to a circle with a default check-in cadence:
  **Inner = monthly, Close = quarterly, Wider = every 6 months, Distant = yearly**.
- Any person can override their cadence, or turn check-ins off entirely.
- **Last contacted is never typed by hand** — it's the date of your most recent logged
  interaction, and logging one resets the clock (and can create a follow-up reminder).
- Check-in status is derived — *in touch*, *due soon* (within a week), or *overdue* —
  and shown everywhere.
- Snooze a person until a date, and see birthday countdown chips on their page.

From any person's page you can log an interaction (call, message, email, met up,
other) — editable afterwards — record and edit news, add and edit facts worth
remembering, add important dates, note gift ideas, set reminders with **due dates,
repeats and snoozing**, and connect people to each other. Deletes can be **undone**
from a toast, and tag colors/renames/merges live in the tag manager.

### Power-user extras

- **⌘K / Ctrl+K** — global search across names, companies, emails, notes and tags.
- **Dark mode** — toggle in the sidebar; remembers your choice (defaults to your OS).
- **Toasts** on every action, with **Undo** for deletes.

## Self-hosting with Docker

The repo ships a production-ready **Dockerfile** (multi-stage, Node 24 Alpine) plus a
**docker-compose.yml** with two containers: the app and a small **digest sidecar** that
runs the daily digest on a schedule — so you get the daily email even if you never open
the browser.

### Quick start (docker compose — recommended)

```bash
docker compose up -d
```

Open **http://<docker-host>:3000**. The sidecar runs the digest daily at 08:00
(container-local time, from `TZ`); change it with `DIGEST_SCHEDULE` (cron syntax,
e.g. `0 9 * * 1` for Mondays at 9am).

### Without compose (single container)

```bash
docker build -t touchbase .
docker run -d \
  --name touchbase \
  -p 3000:3000 \
  -v touchbase-data:/app/data \
  -e TZ=Europe/London \
  touchbase
```

This also starts its own cron for the digest (`RUN_CRON=1` is the default; set
`RUN_CRON=0` when you use the compose sidecar so you don't get two digests).

### The database — mount it however you like

The SQLite file (people, photos, everything) lives at `/app/data`:

- **Named volume** (default in compose): `touchbase-data:/app/data` — Docker-managed.
- **Host bind mount**: uncomment `- ./touchbase-data:/app/data` in the compose file
  (and comment out the named volume) — the `.db` file is then right on your host,
  easy to inspect or copy for backups.

### The digest sidecar & SMTP

```yaml
digest:
  build: .
  command: ['sh', '/app/docker/entrypoint.sh', 'digest']   # cron-only sidecar
  environment:
    - DIGEST_SCHEDULE=0 8 * * *
    - TOUCHBASE_SMTP_HOST=smtp.gmail.com                    # your own SMTP account
    - TOUCHBASE_SMTP_PORT=587
    - TOUCHBASE_SMTP_USER=you@gmail.com
    - TOUCHBASE_SMTP_PASS=your-app-password                 # Gmail: app password
    - TOUCHBASE_SMTP_FROM=you@gmail.com
    - TOUCHBASE_DIGEST_TO=you@gmail.com
  volumes:
    - touchbase-data:/app/data                              # reads live data
```

It shares the app's database volume, so the digest always reflects current data
(SQLite WAL + a busy timeout make the two containers' access safe). Without SMTP
variables the digest just logs to `/app/data/digest.log`.

**Testing emails locally**: an optional commented-out **mailpit** service in the
compose captures SMTP and shows the emails in a web UI at
http://localhost:8025 — point `TOUCHBASE_SMTP_HOST=mailpit` / port `1025` to try
the digest before wiring a real account.

### Backups

```bash
docker exec touchbase npm run backup      # snapshot -> /app/backups (mount a volume there to keep it)
```

## Technology

- **Vite + React + TypeScript** for the frontend
- **Express + SQLite** (Node's built-in `node:sqlite`) for the local backend, photos
  stored as BLOBs in the same database
- **React Query** for data, **TanStack Table**, **Recharts**, **dnd-kit**, **react-day-picker**,
  **date-fns**, **PapaParse** + **vcf** for import, **nodemailer** for optional email digests
- **Vitest** for the unit and API integration test suites

## Project layout

```
server/    Express API, SQLite schema, repositories, sample-data seed
shared/    Pure domain logic shared by server and client (cadence, status, dates, import)
src/       React frontend (pages, components, styles)
scripts/   backup + digest CLIs, browser walkthroughs
tests/     Unit and integration tests
data/      Local SQLite database (created on first run, gitignored)
backups/   Database snapshots (npm run backup, gitignored)
```

## In this build

- Fully local, single-user, no accounts — deliberately no login, no AI, no cloud.
- Sharp, modern look on the brand palette: amber `#ecad0a`, blue `#209dd7`,
  purple `#753991` with grays, in light and dark.
- Photos everywhere; initials-on-color fallback when there's no photo.