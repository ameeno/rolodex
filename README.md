# Rolodex

A private, thoughtful address book for the people in your life. It runs entirely on
your own computer — no accounts, no cloud, no internet needed. It remembers who your
people are, when you last spoke, what's going on with them, and who you're overdue a
catch-up with.

> Relationships fade by accident, not on purpose. Rolodex's job is to notice before you do.

## Getting started

Requires **Node.js 22+** (Node 24 recommended — the built-in SQLite module is used).

### One command

```bash
npm start
```

That builds the app and starts it. Open **http://localhost:3000** in your browser.
The first launch is pre-loaded with realistic sample data, so every screen looks alive
immediately. Your data is stored locally in `data/rolodex.db`.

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

## What you can do

- **Today** — the landing page. Who to contact (due and overdue, most overdue first)
  with one-click logging straight from the list, birthdays and important dates in the
  next 30 days, reminders due and overdue, a recent-activity feed, and two charts:
  interactions per month and people per circle with overdue counts.
- **People** — a searchable table you can filter by circle and tag. Add, search, edit
  and delete people (including uploading a photo). Click any row for the person's full
  page. Import people from a **CSV** or **vCard (.vcf)** file — pick the file, map the
  columns, preview what will be added; likely duplicates are flagged, never silently
  created.
- **Circles** — your people as a board of four columns (Inner → Close → Wider →
  Distant). Drag a card between columns to change someone's circle; header counts and
  overdue counts update as you go.
- **Calendar** — a month grid of birthdays and important dates. Feb 29 birthdays are
  handled sensibly in non-leap years (shown on Feb 28). Click a day to open that person.
- **Timeline** — everything that's happened across everyone, newest first, filterable by
  person and type.

### Staying in touch

- Every person belongs to a circle with a default check-in cadence:
  **Inner = monthly, Close = quarterly, Wider = every 6 months, Distant = yearly**.
- Any person can override their cadence, or turn check-ins off entirely.
- **Last contacted is never typed by hand** — it's the date of your most recent logged
  interaction, and logging one resets the clock.
- Check-in status is derived — *in touch*, *due soon* (within a week), or *overdue* —
  and shown in the table, on the board, on the person's page and on Today.
- Snooze a person until a date: they stay in your Rolodex but stop nudging you.

From any person's page you can log an interaction (call, message, email, met up,
other), record news, add facts worth remembering, add important dates (birthdays,
anniversaries, work anniversaries, a child's birthday, or something else — with or
without a known year), note gift ideas, set reminders with due dates, and connect
people to each other (partner, parent, child, sibling, colleague, introduced) —
visible from both pages and clickable.

## Technology

- **Vite + React + TypeScript** for the frontend
- **Express + SQLite** (Node's built-in `node:sqlite`) for the local backend, photos
  stored as BLOBs in the same database
- **React Query** for data, **TanStack Table**, **Recharts**, **dnd-kit**, **react-day-picker**,
  **date-fns**, **PapaParse** + **vcf** for import
- **Vitest** for the unit and API integration test suites

## Project layout

```
server/    Express API, SQLite schema, repositories, sample-data seed
shared/    Pure domain logic shared by server and client (cadence, status, dates, import)
src/       React frontend (pages, components, styles)
tests/     Unit and integration tests
data/      Local SQLite database (created on first run, gitignored)
```

## In this build

- Fully local, single-user, no accounts — deliberately no login, no AI, no cloud.
- Sharp, modern look on the brand palette: amber `#ecad0a`, blue `#209dd7`,
  purple `#753991` with grays.
- Photos everywhere; initials-on-color fallback when there's no photo.
