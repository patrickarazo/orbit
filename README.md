# Orbit

pat's personal app for money and life. Not a fixed budget, more a guide that pulls you back on track.
It runs as a Claude artifact (https://claude.ai/artifact/EkDibPu7EpXUBb72MGuBFe). There is no build step:
the files in this repo are exactly the files the artifact serves.

## The four views

| View | Sections (element ids) | Code |
|---|---|---|
| **Today** | `today`, `week` (Free cash), `checkin` (Payday check-ins) | `10-today.js`, `07-payday-budget.js`, `09-itemized-email-sinking.js` |
| **Money** | `plan`, `money` (Income), `cutoff` (Payday budget), `sinking`, `end`, `spend`, installments, actuals and cash, credit cards, history | `01` to `09` in `js/planner/` |
| **Life** | `life` (Movies) | `11-life-movies.js`, `data/movies/`, `posters/` |
| **Savings** | `networth`, `health`, `save` (Pay yourself first), `loan`, `amort` | `04-loan-essentials.js`, `06-year-end-networth-health.js`, `02-income-savings.js` |

Which section sits in which view is set by the list `V` at the top of `js/app-shell.js`.

## Where things live

```
index.html                 page markup for every section, plus the loader at the bottom
styles/
  base.css                 colours (light and dark), type, cards, charts, shared controls
  finish.css, inputs.css   card finish and form controls
  section-nav.css          the floating section nav
  app-shell.css            sidebar (Mac), tab bar (iPhone), view switching
  today.css, life.css      view-specific styles
js/
  money-inputs.js          shows money fields as 12,345.67 (runs first, in <head>)
  app-shell.js             builds the sidebar, tab bar and views, handles #links
  details-anim.js          smooth open and close for fold-out groups
  planner/01 ... 11        the planner itself, in the order it runs (see the first line of each file)
data/
  transactions/
    lookups.json           TX.c categories, TX.g merchant groups, TX.m merchants, TX.t kinds, TX.s sources
    rows.json              TX.r: every 2024-2026 purchase, one row per line (layout at the top of 03)
  history-by-category.json H: 2024-2026 totals by category and month (cat, mon, mer, grab, src, tot, n)
  movies/
    watched.json           MV0: movies watched, one per line
    counter.json           MVC0: cinema charges paid at the counter (no movie name)
    posters.json           POSTERS: title key -> file in posters/
posters/                   movie poster images
```

## Reading the code

Each JS file starts with a double-line box (`╔═ ... ═╗`): the view and sections it draws, the
shared names it defines, and where its data is saved. Single-line boxes (`┌─ ... ─┐`) mark the
parts inside a file. They are plain `//` comments; keep them up to date when the code changes.

## How the scripts load (read before moving code)

The files in `js/planner/` and `data/` were one script, and they still share variables
(`S`, `I`, `E`, `TX`, `CK`, `render()` and so on). The loader at the bottom of `index.html`
fetches them and runs them **together as one block, in the order listed in `MAIN`**. So:

- A new file must be added to `MAIN` in `index.html`, in the right place.
- Code that runs straight away can only use things defined above it (or function declarations anywhere).
- Load order: `money-inputs.js`, then `app-shell.js`, then the planner block, then `details-anim.js`.

## Data files

The data is plain JSON (no comments allowed), so each file is described here instead.
Lists hold one item per line, so a change touches only its own lines.
In `index.html`'s `MAIN`, a data entry like `['H','data/history-by-category.json']` turns the
file into `const H=...;` in its place in the block; `TX` is `lookups.json` with `rows.json` added as `TX.r`.
A new data file needs its own `MAIN` entry. The nightly email sync does not touch these files:
it writes only the database docs below.

## Saved data (do not rename)

- Account database docs: `plan/main`, `plan/subs`, `plan/spendsync`, `plan/life`, `actuals/*`, `cash/*`.
  The nightly email sync writes `plan/spendsync`.
- Browser keys: `budget2027.v1`, `budget2027.income.v1`, `budget2027.loan.v1`, `budget2027.cash.v1`,
  `budget2027.htags.v1`, `budget2027.hitems.v1`, `appView`, `mcView`, `lfView`, `show26`.
- Tags and splits on past purchases are keyed by each row's position in `TX.r`.
  Only ever append rows to the end of `data/transactions/rows.json`; never sort, remove or reorder them
  (which is also why rows are not split by year: they are not in year order).

## Publishing

Changes go live by publishing the changed files to the same artifact (Claude does this with
`publish_files`, patch mode, so only changed files are sent). Commit here first, then publish.
