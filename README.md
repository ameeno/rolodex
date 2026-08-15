# Rolodex

A private, local personal CRM. A thoughtful address book for the people in your
life — who they are, when you last spoke, what's going on with them, and when
you're overdue a catch-up.

## Running it

```bash
npm install
npm run dev
```

Then open **http://localhost:5173** in your browser.

The app runs entirely on your machine: one command, no accounts, no cloud. Data
(photos included) lives in a local SQLite file at `data/rolodex.sqlite`, created
and seeded with realistic sample data on first launch.

### Other commands

- `npm test` — run the unit test suite (CRUD for every entity, import parsing,
  cadence/status logic, date arithmetic, gifts and connections).
- `npm run build` — production build of the frontend.
- `npm start` — serve the built app (run `npm run build` first) on port 3001.

## What's inside

Five sections: **Today** (who to contact, upcoming dates, reminders, activity,
charts), **People** (searchable, filterable, add/edit/delete, CSV & vCard
import), **Circles** (a drag-and-drop board), **Calendar** (a month grid of
important dates), and **Timeline** (everything that's happened, filterable).

Every person sits in one of four circles — Inner, Close, Wider, Distant — each
with a default check-in cadence (monthly / quarterly / 6-monthly / yearly) that
can be overridden or switched off per person. Last contacted is always derived
from the interactions you log, and check-in status (in touch / due soon /
overdue) is calculated from it. Snooze a person to stop them nudging you for a
while.

## Note for the VS Code dev container

The dev server listens on port 5173 and the API on port 3001; both are mapped
to the host computer so you can open the app in a browser there.
