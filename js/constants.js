// ╔═ constants.js · names and values the code relies on ════════════════════════╗
// ║ Runs first in the planner block, so every file can use these.                ║
// ║ Not settings: change these only together with the code that reads them.     ║
// ║ Settings live in config/*.json, starting values in data/defaults/*.json.     ║
// ╚══════════════════════════════════════════════════════════════════════════════╝
// ┌─ Months ─────────────────────────────────────────────────────────────────────┐
// │ MN: Jan...Dec. MNL: January...December. MO: J F M ... (chart labels).        │
// └──────────────────────────────────────────────────────────────────────────────┘
const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MNL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const MO = MN.map((m) => m[0]);
// ┌─ Browser storage keys (localStorage) ────────────────────────────────────────┐
// │ The database copy is in plan/main and friends (see 05). Changing a key here  │
// │ makes the browser forget what it saved under the old one.                   │
// └──────────────────────────────────────────────────────────────────────────────┘
const KEY = 'budget2027.v1'; // the plan S (01)
const IKEY = 'budget2027.income.v1'; // income I (02)
const TCK = 'budget2027.htags.v1',
  HIK = 'budget2027.hitems.v1'; // history tags and items (03)
const EK = 'budget2027.loan.v1'; // loan, essentials and payday settings E (04)
const AKEY = 'budget2027.actuals.v1',
  CKEY = 'budget2027.cash.v1'; // actuals and cash log (05)
const MCV_KEY = 'mcView'; // payday chart view (08)
const LFV_KEY = 'lfView'; // movies grid or list (11)
// ┌─ Payday chart (08) ──────────────────────────────────────────────────────────┐
// │ MCS: the stacked series, key k, name n, colour c (CSS variable from base.css) │
// │ MCNOTE: the note under the chart for each view.                              │
// └──────────────────────────────────────────────────────────────────────────────┘
const MCS = [
  { k: 'bill', n: 'Bills', c: 'var(--s1)' },
  { k: 'inst', n: 'Installments', c: 'var(--s4)' },
  { k: 'sav', n: 'Fixed savings', c: 'var(--s5)' },
  { k: 'nc', n: 'Net Cash', c: 'var(--s3)' },
];
const MCNOTE = {
  left: 'Each bar is what one payday has left after its bills, installments, fixed savings and half of Net Cash. Up is money left over; down is a shortfall you need to cover from savings or the other payday.',
  run: 'What you would have if every payday’s leftover carries to the next one, starting from zero in January. Below the line means the year so far has paid out more than it took in.',
  mix: 'What each payday pays: bills, installments, fixed savings and Net Cash, with that payday’s take-home as the black tick.',
};
// ┌─ Itemized spend (09) ────────────────────────────────────────────────────────┐
// └──────────────────────────────────────────────────────────────────────────────┘
const LIM = 8; // items shown before "Show all"
