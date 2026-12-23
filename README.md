# Orbit

pat's personal app for money and life. Not a fixed budget, more a guide that pulls you back on track.
It runs as a Claude artifact (https://claude.ai/artifact/EkDibPu7EpXUBb72MGuBFe). There is no build step:
the files in this repo are exactly the files the artifact serves.

## The five views

| View | Sections (element ids) | Code |
|---|---|---|
| **Today** | `today`, `week` (Free cash), `checkin` (Payday check-ins) | `10-today.js`, `07-payday-budget.js`, `09-itemized-email-sinking.js` |
| **Money** | `plan`, `money` (Income), `cutoff` (Payday budget), `sinking`, `end`, `spend`, installments, actuals and cash, credit cards, history | `01` to `09` in `js/planner/` |
| **Life** | `life` (Movies) | `11-life-movies.js`, `data/movies/`, `posters/` |
| **Food** | `meals` (Overview), `dishes` (Places and dishes) | `12-life-food.js`, db doc `plan/food` |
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
  constants.js             names the code relies on: month names, browser storage keys, payday chart series
  app-shell.js             builds the sidebar, tab bar and views, handles #links
  details-anim.js          smooth open and close for fold-out groups
  planner/01 ... 12        the planner itself, in the order it runs (see the first line of each file)
config/                    settings: reference values that rarely change (see "Three kinds of values")
  plan-lines.json          G line groups, L budget lines, AVG order costs, pre Grab cap presets, DIRECT
  paydays.json             CUT_DEF which payday pays each bill, NC_BILL, HOL27 holidays, PRE26 Dec 2026 paydays
  cards.json               CCS credit cards: statement day, due day and month offset
  loan.json                LOAN housing loan terms, EVD essentials groups
  laptop-options.json      OPTS MacBook options
  buckets.json             FUNDS, SHORT bucket names, POTS sinking pots, CATS cash categories, SRV Gmail source
data/
  defaults/                starting values; your edits save to the database, not here
    income.json            I0 income
    loan-essentials.json   E0 loan, essentials and payday settings, and the St. Peter life plans (E0.lp)
    subscriptions.json     SUBS0 subscriptions list
  grab-2026-by-month.json  HF, HC: 2026 GrabFood and GrabCar per month
  transactions/
    lookups.json           TX.c categories, TX.g merchant groups, TX.m merchants, TX.t kinds, TX.s sources
    rows.json              TX.r: every 2024-2026 purchase, one row per line (layout at the top of 03)
  grab-by-year.json        H.grab: Grab totals per year (food, orders, car, rides) for History
  movies/
    watched.json           MV0: movies watched, one per line
    counter.json           MVC0: cinema charges paid at the counter (no movie name)
    posters.json           POSTERS: title key -> file in posters/
posters/                   movie poster images
```

## Reading the code

Each JS file starts with a double-line box (`╔═══╗`): the view and sections it draws, the
shared names it defines, and where its data is saved. Single-line boxes (`┌───┐`) mark the
parts inside a file, and smaller ones sit inside functions. They are plain `//` comments; keep
them up to date when the code changes.

Every comment goes inside a box: no loose `//` lines and no comments at the end of a code line.
Every box is the same width and its right border ends at column 83, whatever the indent. Text that
doesn't fit wraps inside the box, never past the border.

Text never sits in a border line. The title goes on the first line inside the box, with a divider
between it and the details (a box with only a title has no divider):

```
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Title                                                                        │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ What this part does.                                                         │
// └──────────────────────────────────────────────────────────────────────────────┘
```

The JS is formatted with Prettier (`.prettierrc`). Prettier can't format `09` to `12` on
their own, because their `{ }` blocks span files (see the boxes at the top of 09 and 10).

## How the scripts load (read before moving code)

The files in `js/planner/` and `data/` were one script, and they still share variables
(`S`, `I`, `E`, `TX`, `CK`, `render()` and so on, plus everything in `js/constants.js` and `config/`). The loader at the bottom of `index.html`
fetches them and runs them **together as one block, in the order listed in `MAIN`**. So:

- A new file must be added to `MAIN` in `index.html`, in the right place.
- Code that runs straight away can only use things defined above it (or function declarations anywhere).
- Load order: `money-inputs.js`, then `app-shell.js`, then the planner block (`constants.js`, `config/`,
  `data/`, then `js/planner/` 01 to 11), then `details-anim.js`.

## Three kinds of values

Keep each new value in the right place:

1. **Your data** (things the app lets you edit): saved in the database docs below. Only the
   starting values live in the repo, in `data/defaults/`. History that never changes (receipts,
   2026 totals) is also in `data/`.
2. **Settings** (reference values that change once in a while: lines, paydays, holidays, cards,
   loan terms, options): `config/*.json`. Edit these to change how the planner is set up.
3. **Constants** (names the code depends on: month names, storage keys, chart series):
   `js/constants.js`. Change these only together with the code that reads them.

Code never holds a number or list that belongs in 1 or 2.

## Data and config files

The data is plain JSON (no comments allowed), so each file is described here instead.
Lists hold one item per line, so a change touches only its own lines.
In `index.html`'s `MAIN`, a data entry like `['H','data/grab-by-year.json']` turns the
file into `const H=...;` in its place in the block; `TX` is `lookups.json` with `rows.json` added as `TX.r`.
Files in `config/` and `data/defaults/` hold one object whose keys are the names the code uses,
listed in `MAIN` as a plain path: `{"G":...,"L":...}` becomes `const {G,L}=...;`. JSON has no
dates or functions, so dates are text (`"2026-12-14"`) turned into dates in the code that uses them
(PRE26 in 08, LOAN.start in 04), and each card's due rule is `dueDay` plus `dueMonths` (07).
A new data or config file needs its own `MAIN` entry. The nightly email sync does not touch these files:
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
