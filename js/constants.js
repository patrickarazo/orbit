// ╔══════════════════════════════════════════════════════════════════════════════╗
// ║ constants.js · names and values the code relies on                           ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ First file of the planner block, so every file can use these.                ║
// ║ Not settings: change these only together with the code that reads them.      ║
// ║ Settings are in config/*.json, starting values in data/defaults/*.json.      ║
// ╚══════════════════════════════════════════════════════════════════════════════╝
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Months                                                                       │
// ├──────────────────────────────────────────────────────────────────────────────┤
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
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Browser storage keys (localStorage)                                          │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Changing a key makes the browser forget what it saved under the old one. The │
// │ database copy is in plan/main and the other docs (see 05).                   │
// │                                                                              │
// │ KEY       the plan S (01)                                                    │
// │ IKEY      income I (02)                                                      │
// │ TCK, HIK  history tags and items (03)                                        │
// │ EK        loan, essentials and payday settings E (04)                        │
// │ AKEY      monthly actuals (05)                                               │
// │ CKEY      cash log (05)                                                      │
// │ MCV_KEY   payday chart view (08)                                             │
// │ LFV_KEY   movies grid or list (11)                                           │
// └──────────────────────────────────────────────────────────────────────────────┘
const KEY = 'budget2027.v1';
const IKEY = 'budget2027.income.v1';
const TCK = 'budget2027.htags.v1',
  HIK = 'budget2027.hitems.v1';
const EK = 'budget2027.loan.v1';
const AKEY = 'budget2027.actuals.v1',
  CKEY = 'budget2027.cash.v1';
const MCV_KEY = 'mcView';
const LFV_KEY = 'lfView';
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Payday chart (08)                                                            │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ MCS: the stacked series, key k, name n, colour c (a CSS variable from        │
// │ base.css).                                                                   │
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
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Free cash items (09)                                                         │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ LIM: items shown before "Show more".                                         │
// └──────────────────────────────────────────────────────────────────────────────┘
const LIM = 8;
