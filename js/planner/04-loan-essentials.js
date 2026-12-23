// ╔══════════════════════════════════════════════════════════════════════════════╗
// ║ 04 · Loan, emergency fund, installments                                      ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ Views: Savings > Loan and essentials (#loan), Loan payoff (#amort); Money >  ║
// ║ Installments (#inst)                                                         ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ Defines E, the settings object for everything that is not a budget line or   ║
// ║ income. Starts from E0 (data/defaults/loan-essentials.json); saved in        ║
// ║ localStorage (EK) and in plan/main. Later files add their own parts:         ║
// ║   E.cut payday budget, E.chk check-ins, E.cc cards, E.paid bills, E.spend    ║
// ║   daily spend (all 07), E.end (06), E.nw* net worth (06)                     ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ Loan:     LOAN (config/loan.json): LB balance, LR monthly rate, LP payment.  ║
// ║           amSched() gives the payment schedule with extra payments and lump  ║
// ║           sums.                                                              ║
// ║ Savings:  efTarget() = the next 6 months of essentials plus installments.    ║
// ║           hexV() = the Hexagon minimum kept in RCBC (default ₱100,000), not  ║
// ║           counted as emergency money.                                        ║
// ║ Laptop:   OPTS (config/laptop-options.json); plan(o) gives 24 months of Mac  ║
// ║           mini, MacBook and St. Peter life plan payments.                    ║
// ╚══════════════════════════════════════════════════════════════════════════════╝
let E = JSON.parse(JSON.stringify(E0));
try {
  const s = JSON.parse(localStorage.getItem(EK) || 'null');
  if (s) {
    if (typeof s.opt === 'string') E.opt = s.opt;
    if (typeof s.nwH === 'string') E.nwH = s.nwH;
    for (const k of [
      'rcbc',
      'td',
      'own',
      'lump',
      'extra',
      'mini',
      'miniLeft',
      'sfT',
      'hex',
      'nwHV',
      'nwHS',
      'nwO',
    ])
      if (k in s) E[k] = +s[k] || 0;
    if (s.ess && typeof s.ess === 'object') E.ess = { ...s.ess };
    if (s.end && typeof s.end === 'object') E.end = { ...s.end };
    if (s.cut && typeof s.cut === 'object') E.cut = s.cut;
    if (s.chk && typeof s.chk === 'object') E.chk = s.chk;
    if (s.spend && typeof s.spend === 'object') E.spend = s.spend;
    if (s.cc && typeof s.cc === 'object') E.cc = s.cc;
    if (s.paid && typeof s.paid === 'object') E.paid = s.paid;
    if (Array.isArray(s.lumps)) E.lumps = s.lumps;
    if (Array.isArray(s.nwG)) E.nwG = s.nwG;
    if (Array.isArray(s.lp)) E.lp = s.lp;
  }
} catch (e) {}
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ saveE(): save E here and to the database                                     │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Call it after any change to E. savePlan() is defined in 05; before then the  │
// │ database part is skipped.                                                    │
// └──────────────────────────────────────────────────────────────────────────────┘
const saveE = () => {
  try {
    localStorage.setItem(EK, JSON.stringify(E));
  } catch (e) {}
  try {
    savePlan();
  } catch (e) {}
};
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Lump sums and the emergency fund target                                      │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ lumps(): loan lump sums [{a amount, m month number from Jan 2027}].          │
// │ EVD (config/loan.json): the "basics" groups (food, getting around, health).  │
// │ essM(): ticked essentials a month. mandM(k): must-pays in month k            │
// │ (essentials + installments, + basics if E.efB). efTarget(k, n): must-pays    │
// │ for n months from month k.                                                   │
// │ nowK(): months since Jan 2027 (0 before then). tdNext(): next time-deposit   │
// │ roll date.                                                                   │
// └──────────────────────────────────────────────────────────────────────────────┘
function lumps() {
  if (!Array.isArray(E.lumps)) {
    E.lumps = E.lump > 0 ? [{ a: +E.lump, m: 1 }] : [];
    E.lump = 0;
  }
  return E.lumps.filter((x) => +x.a > 0);
}
const lump27 = () =>
  lumps()
    .filter((x) => +x.m <= 12)
    .reduce((t, x) => t + +x.a, 0);
const hexV = () => (isFinite(E.hex) && E.hex !== undefined ? +E.hex : 100000);
function essM() {
  let t = 0;
  for (const l of L) if (E.ess && E.ess[l.id]) t += S[l.id] || 0;
  return t;
}
function nowK() {
  const d = new Date();
  return d.getFullYear() < 2027 ? 0 : Math.min(24, (d.getFullYear() - 2027) * 12 + d.getMonth());
}
function instArr() {
  const o = OPTS.find((x) => x.id === E.opt) || OPTS[0],
    p = plan(o);
  return Array.from({ length: 30 }, (_, i) => p.sum[i] || 0);
}
function basicsM() {
  return EVD.reduce((t, g) => t + g[1].reduce((a, id) => a + (S[id] || 0), 0), 0);
}
function mandM(k = nowK(), ia) {
  ia = ia || instArr();
  return essM() + (ia[k] || 0) + (E.efB ? basicsM() : 0);
}
function efTarget(k = nowK(), n = 6) {
  const ia = instArr();
  let t = 0;
  for (let j = k; j < k + n; j++) t += mandM(j, ia);
  return t;
}
function efHave() {
  return Math.max(0, (+E.rcbc || 0) + (+E.td || 0) + (+E.own || 0) - hexV());
}
function tdNext() {
  const t = new Date(new Date().toDateString());
  let d = new Date(2026, 11, 23);
  while (d < t) d.setDate(d.getDate() + 30);
  return d;
}
const tdLbl = () => {
  const d = tdNext();
  return (
    MN[d.getMonth()] + ' ' + d.getDate() + (d.getFullYear() !== 2027 ? ', ' + d.getFullYear() : '')
  );
};
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Housing loan (Pag-IBIG)                                                      │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Terms from config/loan.json. BASE = the as-is payoff. The full payment goes  │
// │ to Pag-IBIG; S.loan is only your share of it.                                │
// └──────────────────────────────────────────────────────────────────────────────┘
const LB = LOAN.balance,
  LR = LOAN.annualRate / 12,
  LP = LOAN.payment;
function amort(bal, pay) {
  let m = 0,
    int = 0;
  while (bal > 0.005 && m < 600) {
    const i = bal * LR;
    int += i;
    bal = bal + i - pay;
    m++;
  }
  return { m, int };
}
const BASE = amort(LB, LP);
const ym = (m) => {
  const d = new Date(2027, 0 + m - 1, 1);
  return d.toLocaleString('en-US', { month: 'short', year: 'numeric' });
};
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Loan and essentials section                                                  │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Essentials checkboxes and lump-sum presets are built once. renderLoan()      │
// │ fills the emergency-fund meter and the payoff figures.                       │
// └──────────────────────────────────────────────────────────────────────────────┘
$('eList').innerHTML = L.map(
  (l) =>
    `<label class="chk"><input type="checkbox" id="e-${l.id}"><span>${l.n}</span><span id="ev-${l.id}"></span></label>`,
).join('');
$('pPre').innerHTML = [
  [0, 1, 0, 'None'],
  [100000, 1, 0, '₱100k in Jan'],
  [100000, 12, 0, '₱100k in Dec'],
  [0, 1, 5000, '+₱5k a month'],
]
  .map(
    ([a, m, b, n]) =>
      `<button type="button" data-pl="${a}" data-pm="${m}" data-pe="${b}">${n}</button>`,
  )
  .join('');
function renderLoan() {
  let et = 0;
  for (const l of L) {
    const on = !!E.ess[l.id];
    $('e-' + l.id).checked = on;
    $('ev-' + l.id).textContent = peso(S[l.id]);
    if (on) et += S[l.id];
  }
  $('eTot').textContent = peso(et);
  const target = efTarget(),
    have = E.rcbc + E.td + E.own;
  for (const [id, k] of [
    ['bRcbc', 'rcbc'],
    ['bTd', 'td'],
    ['bOwn', 'own'],
  ]) {
    const e = $(id);
    if (document.activeElement !== e) e.value = E[k];
  }
  const hx = hexV(),
    haveE = Math.max(0, have - hx),
    mm = mandM(),
    cov = mm ? haveE / mm : 0;
  $('efCov').textContent = cov.toFixed(1) + ' months';
  $('efBar').style.width = Math.min(100, (haveE / (target || 1)) * 100) + '%';
  $('efM').classList.toggle('low', haveE < target);
  $('efTxt').textContent =
    `Target ${peso(target)} (the next 6 months of essentials plus installments still running). You have ${peso(have)}; leaving out the ${peso(hx)} Hexagon minimum, ${peso(haveE)} counts as emergency money, ` +
    (haveE >= target
      ? `${peso(haveE - target)} above the target.`
      : `${peso(target - haveE)} short.`);
  $('tdSub').textContent =
    `Slightly illiquid · 30-day via Pulz, 4% gross · next maturity ${tdLbl()}`;
  $('pExtra').value = E.extra;
  renderLs();
  $('pExtraV').textContent = peso(E.extra);
  {
    const you = S.loan || 0,
      fam = Math.max(0, LP - you);
    $('pExtraT').innerHTML =
      `New monthly payment <b>${peso(LP + E.extra)}</b>` +
      (E.extra
        ? ` (₱15,911 + ${peso(E.extra)}). If the extra comes from you: your share <b>${peso(you + E.extra)}</b>, family stays at ${peso(fam)}.`
        : `. Your share ${peso(you)}, family ${peso(fam)}.`);
  }
  {
    const L0 = lumps();
    for (const b of $('pPre').children)
      b.classList.toggle(
        'on',
        +b.dataset.pe === E.extra &&
          (+b.dataset.pl
            ? L0.length === 1 && +L0[0].a === +b.dataset.pl && +L0[0].m === +b.dataset.pm
            : !L0.length),
      );
  }
  const rs = amSched(LB, LP + E.extra, lumps()),
    r = { m: rs.length, int: rs.reduce((t, x) => t + x.i, 0) };
  $('lnBase').textContent = BASE.m + ' months';
  $('pSaved').textContent = peso(BASE.int - r.int);
  $('pMonths').textContent = r.m;
  $('pMonthsL').textContent = `months left (${BASE.m - r.m} fewer)`;
  $('pDone').textContent = r.m ? ym(r.m) : 'now';
  $('cbA').style.width = '100%';
  $('cbAv').textContent = BASE.m + ' mo';
  $('cbB').style.width = (r.m / BASE.m) * 100 + '%';
  $('cbBv').textContent = r.m + ' mo';
  const l27 = lump27(),
    after = have - l27;
  $('pWarn').textContent =
    l27 > 0 && after < target
      ? `The 2027 lump sums would leave ${peso(Math.max(0, after))} in savings, below your ${peso(target)} emergency fund target.`
      : '';
  if (typeof renderAm === 'function')
    try {
      renderAm();
    } catch (e) {
      console.error(e);
    }
}

// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Loan payoff chart (#amort)                                                   │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ amSched(balance, payment, lumps): one row a month {m, i interest, p          │
// │ principal, l lump, b balance after}.                                         │
// │ renderAm(): balance line (dashed = as is), yearly principal/interest bars,   │
// │ hover tooltips. Redraws on resize.                                           │
// └──────────────────────────────────────────────────────────────────────────────┘
const LORIG = LOAN.original,
  LSTART = new Date(LOAN.start + 'T00:00:00');
function amSched(bal, pay, ls) {
  ls = ls || [];
  const r = [];
  let m = 0;
  while (bal > 0.005 && m < 600) {
    let l = 0;
    for (const x of ls) if (+x.m === m + 1) l += +x.a || 0;
    l = Math.min(l, bal);
    bal -= l;
    const i = bal * LR,
      pp = Math.min(bal, Math.max(0, pay - i));
    bal -= pp;
    r.push({ m: m + 1, i, p: pp, l, b: bal });
    m++;
    if (bal <= 0.005) break;
  }
  return r;
}
const amDate = (m) => new Date(2027, m - 1, 1),
  amLbl = (m) => {
    const d = amDate(m);
    return MN[d.getMonth()] + ' ' + d.getFullYear();
  };
const amYM = (n) => {
  const y = Math.floor(n / 12),
    mo = n % 12;
  return (
    (y ? y + (y > 1 ? ' years' : ' year') : '') +
    (y && mo ? ' ' : '') +
    (mo ? mo + (mo > 1 ? ' months' : ' month') : '')
  );
};
let amMove = null;
function renderAm() {
  const sv = $('amS');
  if (!sv || !sv.clientWidth) return;
  const LS = lumps(),
    base = amSched(LB, LP, []),
    ex = LS.length || E.extra,
    cur = ex ? amSched(LB, LP + E.extra, LS) : base;
  const n = cur.length,
    nb = base.length,
    last = cur[n - 1] || { m: 0 };
  $('amDone').textContent = n ? 'Paid off ' + amLbl(n) : 'Paid off';
  $('amLeft').textContent =
    `${n} payments left, about ${amYM(n)}${ex ? `, ${amYM(nb - n)} sooner than as is (${amLbl(nb)})` : ''}.`;
  const paidP = ((LORIG - LB) / LORIG) * 100;
  $('amPaid').style.width = paidP + '%';
  $('amPaidT').textContent =
    `${Math.round(paidP)}% of the ₱1,458,000 principal is paid off so far.`;
  const ti = cur.reduce((t, x) => t + x.i, 0),
    tb = base.reduce((t, x) => t + x.i, 0);
  $('amInt').textContent = peso(ti) + (ex ? ` (${peso(tb - ti)} less)` : '');
  $('amTot').textContent = peso(cur.reduce((t, x) => t + x.i + x.p + x.l, 0));
  const you = S.loan || 0;
  $('amYou').textContent = peso(you);
  $('amFam').textContent = peso(Math.max(0, LP - you));
  $('amNote').textContent =
    `Your share only decides who pays; the full ${peso(LP)} goes to Pag-IBIG either way, so raising your share doesn't change the payoff date. Only paying more than ${peso(LP)} a month, or a lump sum, shortens it.`;
  $('amSum').textContent = `${amLbl(1)} to ${amLbl(n)}`;
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Balance chart                                                              │
  // └────────────────────────────────────────────────────────────────────────────┘
  const w = sv.clientWidth,
    h = sv.clientHeight || 300,
    pl = 60,
    pr = 16,
    pt = 14,
    pb = 28,
    N = nb,
    X = (m) => pl + ((w - pl - pr) * m) / N,
    top = LB,
    Y = (v) => pt + (h - pt - pb) * (1 - v / top);
  let o = '';
  for (const v of [0, 250000, 500000, 750000, 1000000]) {
    o += `<line x1="${pl}" x2="${w - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${pl - 8}" y="${Y(v) + 4}" text-anchor="end" fill="var(--mute)" style="font-size:11px">${v >= 1e6 ? '₱1M' : '₱' + v / 1000 + 'k'}</text>`;
  }
  for (let m = 1; m <= N; m++) {
    const d = amDate(m);
    if (d.getMonth() === 0 && (d.getFullYear() - 2027) % (N > 96 ? 2 : 1) === 0)
      o += `<text x="${X(m - 1)}" y="${h - 8}" text-anchor="middle" fill="var(--mute)" style="font-size:11px">${d.getFullYear()}</text>`;
  }
  const path = (s) => 'M' + X(0) + ',' + Y(LB) + s.map((x) => 'L' + X(x.m) + ',' + Y(x.b)).join('');
  if (ex) {
    o += `<path d="${path(base)}" fill="none" stroke="var(--mute)" stroke-width="2" stroke-dasharray="4 4"/>`;
  }
  o += `<path d="${path(cur)}L${X(n)},${Y(0)}L${X(0)},${Y(0)}Z" fill="var(--blue)" opacity=".10"/><path d="${path(cur)}" fill="none" stroke="var(--blue)" stroke-width="2"/>`;
  o += `<circle cx="${X(n)}" cy="${Y(0)}" r="5" fill="var(--blue)" stroke="var(--card)" stroke-width="2"/><text x="${Math.min(X(n), w - pr - 4)}" y="${Y(0) - 12}" text-anchor="${X(n) > w - 120 ? 'end' : 'middle'}" style="font-size:12px;font-weight:600" fill="var(--ink)">${amLbl(n)}</text>`;
  o += `<line id="amX" y1="${pt}" y2="${h - pb}" stroke="var(--mute)" stroke-width="1" style="display:none"/>`;
  sv.onmouseleave = () => {
    $('amT').style.display = 'none';
    const l = $('amX');
    if (l) l.style.display = 'none';
  };
  sv.innerHTML = o;
  sv.setAttribute('viewBox', `0 0 ${w} ${h}`);
  $('amL').innerHTML = ex
    ? `<span><i class="lnk" style="background:var(--blue)"></i>With your extra payments</span><span><i class="lnk" style="background:var(--mute)"></i>As is, ${amLbl(nb)}</span>`
    : '';
  amMove = (ev) => {
    const r = sv.getBoundingClientRect(),
      m = Math.round(((ev.clientX - r.left - pl) / (w - pl - pr)) * N);
    const t = $('amT');
    if (m < 1 || m > N) {
      t.style.display = 'none';
      $('amX').style.display = 'none';
      return;
    }
    const c = cur[m - 1],
      b = base[m - 1];
    $('amX').setAttribute('x1', X(m));
    $('amX').setAttribute('x2', X(m));
    $('amX').style.display = '';
    t.innerHTML =
      `<b>${amLbl(m)} · payment ${m}</b>` +
      (c
        ? `<div><span>Balance after</span><span>${peso(c.b)}</span></div><div><span><i style="background:var(--s1)"></i>Principal</span><span>${peso(c.p)}</span></div><div><span><i style="background:var(--s2)"></i>Interest</span><span>${peso(c.i)}</span></div>`
        : `<div><span>Already paid off</span><span></span></div>`) +
      (ex && b
        ? `<div style="color:var(--mute)"><span>As is</span><span>${peso(b.b)}</span></div>`
        : '');
    t.style.display = 'block';
    const tw = t.offsetWidth;
    let x = ev.clientX - r.left + 16;
    if (x + tw > r.width) x = ev.clientX - r.left - tw - 16;
    t.style.left = Math.max(0, x) + 'px';
    t.style.top = '10px';
  };
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Yearly bars                                                                │
  // └────────────────────────────────────────────────────────────────────────────┘
  const ys = {};
  for (const x of cur) {
    const y = amDate(x.m).getFullYear();
    (ys[y] = ys[y] || { p: 0, i: 0, l: 0 }).p += x.p + x.l;
    ys[y].i += x.i;
    ys[y].l += x.l;
  }
  const yk = Object.keys(ys),
    yv = $('amY'),
    W = yv.clientWidth || 600,
    H = yv.clientHeight || 200,
    ql = 60,
    qb = 24,
    qt = 8,
    mx = Math.max(...yk.map((k) => ys[k].p + ys[k].i)),
    bw = Math.min(36, (W - ql - 8) / yk.length - 4),
    YY = (v) => qt + (H - qt - qb) * (1 - v / mx);
  let q = '';
  for (const f of [0, 0.5, 1]) {
    const v = mx * f;
    q += `<line x1="${ql}" x2="${W - 8}" y1="${YY(v)}" y2="${YY(v)}" stroke="var(--line)"/><text x="${ql - 8}" y="${YY(v) + 4}" text-anchor="end" fill="var(--mute)" style="font-size:11px">₱${Math.round(v / 1000)}k</text>`;
  }
  yk.forEach((k, j) => {
    const cx = ql + ((W - ql - 8) * (j + 0.5)) / yk.length,
      a = ys[k],
      y1 = YY(a.p),
      y2 = YY(a.p + a.i);
    q += `<g data-amy="${k}"><rect x="${cx - bw / 2 - 3}" y="${qt}" width="${bw + 6}" height="${H - qt - qb}" fill="transparent"/><path d="M${cx - bw / 2},${YY(0)}V${y1 + 1}H${cx + bw / 2}V${YY(0)}Z" fill="var(--s1)"/><path d="M${cx - bw / 2},${y1 - 1}V${y2 + 4}Q${cx - bw / 2},${y2} ${cx - bw / 2 + 4},${y2}H${cx + bw / 2 - 4}Q${cx + bw / 2},${y2} ${cx + bw / 2},${y2 + 4}V${y1 - 1}Z" fill="var(--s2)"/>${yk.length <= 14 || j % 2 === 0 ? `<text x="${cx}" y="${H - 6}" text-anchor="middle" fill="var(--mute)" style="font-size:11px">${k}</text>` : ''}</g>`;
  });
  yv.innerHTML = q;
  yv.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const y27 = ys[2027];
  $('amYs').textContent = y27
    ? `2027: ${Math.round((y27.i / (y27.p + y27.i)) * 100)}% of what you pay is interest`
    : '';
  yv.onmousemove = (ev) => {
    const g = ev.target.closest('[data-amy]'),
      t = $('amYT');
    if (!g) {
      t.style.display = 'none';
      return;
    }
    const k = g.dataset.amy,
      a = ys[k];
    t.innerHTML = `<b>${k}</b><div><span><i style="background:var(--s1)"></i>Principal${a.l ? ` (incl. ${peso(a.l)} lump sum)` : ''}</span><span>${peso(a.p)}</span></div><div><span><i style="background:var(--s2)"></i>Interest</span><span>${peso(a.i)}</span></div>`;
    t.style.display = 'block';
    const r = yv.getBoundingClientRect(),
      tw = t.offsetWidth;
    let x = ev.clientX - r.left + 16;
    if (x + tw > r.width) x = ev.clientX - r.left - tw - 16;
    t.style.left = Math.max(0, x) + 'px';
    t.style.top = '0px';
  };
  yv.onmouseleave = () => {
    $('amYT').style.display = 'none';
  };
}
document.addEventListener('mousemove', (e) => {
  if (amMove && e.target.closest && e.target.closest('#amS')) amMove(e);
});
addEventListener('resize', () => renderAm());
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.id && t.id.startsWith('e-')) {
    E.ess = { ...E.ess, [t.id.slice(2)]: t.checked };
    saveE();
    render();
  }
});
document.addEventListener('input', (e) => {
  const t = e.target,
    m = { bRcbc: 'rcbc', bTd: 'td', bOwn: 'own', pExtra: 'extra' };
  if (m[t.id]) {
    E[m[t.id]] = Math.max(0, +t.value || 0);
    saveE();
    render();
  }
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-pl]');
  if (b) {
    E.lump = 0;
    E.lumps = +b.dataset.pl ? [{ a: +b.dataset.pl, m: +b.dataset.pm }] : [];
    E.extra = +b.dataset.pe;
    $('lsList').innerHTML = '';
    saveE();
    render();
  }
});
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Lump sums list                                                               │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Each lump sum shows what it saves on its own: the schedule is run once with  │
// │ it and once without.                                                         │
// └──────────────────────────────────────────────────────────────────────────────┘
function renderLs() {
  lumps();
  const ls = E.lumps,
    el = $('lsList'),
    foc =
      document.activeElement &&
      document.activeElement.closest &&
      document.activeElement.closest('#lsList');
  const opts = Array.from({ length: 84 }, (_, k) => k + 1);
  if (!foc || el.children.length !== ls.length * 2)
    el.innerHTML = ls
      .map(
        (x, j) =>
          `<div class="lsr"><span class="pin"><input type="number" inputmode="numeric" min="0" step="10000" data-lsa="${j}" value="${+x.a || ''}" placeholder="Amount" aria-label="Lump sum ${j + 1} amount"></span><select data-lsmo="${j}" aria-label="Lump sum ${j + 1} month">${MN.map((n, k) => `<option value="${k}"${(+x.m - 1) % 12 === k ? ' selected' : ''}>${n}</option>`).join('')}</select><select data-lsy="${j}" aria-label="Lump sum ${j + 1} year">${[2027, 2028, 2029, 2030, 2031, 2032, 2033].map((y) => `<option value="${y}"${2027 + Math.floor((+x.m - 1) / 12) === y ? ' selected' : ''}>${y}</option>`).join('')}</select><button type="button" class="lsx" data-lsx="${j}" aria-label="Remove lump sum ${j + 1}">×</button></div><div class="lse" id="lsE${j}"></div>`,
      )
      .join('');
  const all = lumps(),
    full = amSched(LB, LP + E.extra, all),
    fi = full.reduce((t, x) => t + x.i, 0);
  ls.forEach((x, j) => {
    const e = $('lsE' + j);
    if (!e) return;
    if (!(+x.a > 0)) {
      e.textContent = 'Type an amount to see its effect.';
      return;
    }
    if (full.length && +x.m > full.length) {
      e.textContent = `The loan is already paid off by ${amLbl(full.length)}, so this one isn't needed.`;
      return;
    }
    const wo = amSched(
        LB,
        LP + E.extra,
        all.filter((y) => y !== x),
      ),
      wi = wo.reduce((t, y) => t + y.i, 0);
    e.innerHTML = `Saves <b>${peso(wi - fi)}</b> in interest and ends the loan ${wo.length - full.length} months sooner.`;
  });
  const t = all.reduce((a, x) => a + +x.a, 0);
  $('lsTot').textContent = t ? peso(t) + ' in all' : '';
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('#lsAdd,[data-lsx]');
  if (!a) return;
  lumps();
  if (a.id === 'lsAdd') {
    const last = E.lumps[E.lumps.length - 1];
    E.lumps = [...E.lumps, { a: 0, m: last ? Math.min(84, +last.m + 12) : 12 }];
  } else {
    E.lumps = E.lumps.filter((_, j) => j !== +a.dataset.lsx);
  }
  $('lsList').innerHTML = '';
  saveE();
  render();
  if (a.id === 'lsAdd') {
    const i = document.querySelector('#lsList [data-lsa]:last-of-type');
    const ins = document.querySelectorAll('#lsList [data-lsa]');
    ins.length && ins[ins.length - 1].focus();
  }
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (!t.dataset || t.dataset.lsa === undefined) return;
  lumps();
  const j = +t.dataset.lsa;
  E.lumps = E.lumps.map((x, k) => (k === j ? { ...x, a: Math.max(0, +t.value || 0) } : x));
  saveE();
  render();
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (!t.dataset || (t.dataset.lsmo === undefined && t.dataset.lsy === undefined)) return;
  lumps();
  const j = +(t.dataset.lsmo ?? t.dataset.lsy),
    r = t.closest('.lsr'),
    mo = +r.querySelector('[data-lsmo]').value,
    y = +r.querySelector('[data-lsy]').value;
  E.lumps = E.lumps.map((x, k) => (k === j ? { ...x, m: (y - 2027) * 12 + mo + 1 } : x));
  saveE();
  render();
});

// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Installments: life plans, laptop options (#inst)                             │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ OPTS (config/laptop-options.json). Each option: price, and either term       │
// │ (months at 0%) with a start month, or cash:true. start "after" waits until   │
// │ the Mac mini installment ends.                                               │
// │ E.mini / E.miniLeft: the Mac mini payment and payments left.                 │
// │ E.lp: St. Peter life plans [{id, n plan, who, no contract number, amt a      │
// │ month, left payments left from Jan 2027, day due day}]. Each payment covers  │
// │ the next month's due date.                                                   │
// │ plan(o) -> {mini[24], mb[24], lp[24], sum[24], st, ml}: monthly amounts from │
// │ Jan 2027; sum is all of them together.                                       │
// │ instNow(): what is being paid a month right now, before January 2027.        │
// └──────────────────────────────────────────────────────────────────────────────┘
if (!('mini' in E)) E.mini = 4167;
if (!('miniLeft' in E)) E.miniLeft = 10;
if (!E.opt) E.opt = 'none';
const mlab = (i) => MN[i % 12] + ' ' + (2027 + Math.floor(i / 12));
$('tlx').innerHTML = Array.from(
  { length: 24 },
  (_, i) =>
    `<span>${i % 3 === 0 ? MN[i % 12][0] + (i % 12 === 0 ? "'" + String(27 + i / 12) : '') : ''}</span>`,
).join('');
function plan(o) {
  const ml = Math.max(0, Math.round(E.miniLeft)),
    mini = Array.from({ length: 24 }, (_, i) => (i < ml ? E.mini : 0));
  let st = o.start === 'after' ? ml : o.start || 0;
  const mb = Array.from({ length: 24 }, (_, i) =>
    o.term && i >= st && i < st + o.term ? o.price / o.term : 0,
  );
  const lp = Array.from({ length: 24 }, (_, i) =>
      E.lp.reduce((t, x) => t + (i < x.left ? x.amt : 0), 0),
    ),
    sum = mini.map((v, i) => v + mb[i] + lp[i]);
  return { mini, mb, lp, sum, st, ml };
}
const lpNow = () => E.lp.reduce((t, x) => t + (x.left > 0 ? x.amt : 0), 0);
const instNow = () => (E.miniLeft > 0 ? +E.mini || 0 : 0) + lpNow();
function renderInst() {
  const tot = L.reduce((a, l) => a + S[l.id], 0),
    normal = I.pay - tot - (I.save || 0),
    have = E.rcbc + E.td + E.own;
  let et = 0;
  for (const l of L) if (E.ess[l.id]) et += S[l.id];
  const target = efTarget();
  for (const [id, k] of [
    ['mAmt', 'mini'],
    ['mLeft', 'miniLeft'],
  ]) {
    const e = $(id);
    if (document.activeElement !== e) e.value = E[k];
  }
  renderLp();
  const now = instNow(),
    run = [
      ...(E.miniLeft > 0 ? [['Mac mini', E.miniLeft]] : []),
      ...E.lp.filter((x) => x.left > 0).map((x) => [x.n, x.left]),
    ];
  $('kNow').textContent = peso(now);
  $('kNowT').textContent = run.length
    ? `${run.map(([n, l]) => `${n} to ${mlab(l - 1)}`).join(', ')}.${normal > 0 ? ` That's ${Math.round((now / normal) * 100)}% of what's left in a normal month after planned spending.` : ''}`
    : 'Nothing committed.';
  if (!$('opts').children.length)
    $('opts').innerHTML = OPTS.map(
      (o) =>
        `<label class="opt"><input type="radio" name="opt" value="${o.id}" id="o-${o.id}"><span><b>${o.n}</b><small>${o.d}</small></span><span class="r" id="or-${o.id}"></span></label>`,
    ).join('');
  for (const o of OPTS) {
    const p = plan(o),
      peak = Math.max(...p.sum);
    $('or-' + o.id).innerHTML = o.cash
      ? `${peso(o.price)}<small>once, from savings</small>`
      : o.term
        ? `${peso(o.price / o.term)}<small>a month · peak ${peso(peak)}</small>`
        : `${peso(0)}<small>peak ${peso(peak)}</small>`;
    $('o-' + o.id).checked = E.opt === o.id;
  }
  const o = OPTS.find((x) => x.id === E.opt) || OPTS[0],
    p = plan(o),
    sum = p.sum,
    peak = Math.max(...sum);
  const mx = Math.max(peak, 1);
  $('tl').innerHTML = sum
    .map(
      (v, i) =>
        `<div class="c" title="${mlab(i)}: ${peso(v)}">${p.mini[i] ? `<i class="a" style="height:${(p.mini[i] / mx) * 100}%"></i>` : ''}${p.mb[i] ? `<i class="b" style="height:${(p.mb[i] / mx) * 100}%"></i>` : ''}${p.lp[i] ? `<i class="l" style="height:${(p.lp[i] / mx) * 100}%"></i>` : ''}</div>`,
    )
    .join('');
  $('kPeak').textContent = peso(peak);
  $('kShare').textContent = normal > 0 ? Math.round((peak / normal) * 100) + '%' : '–';
  let last = -1;
  sum.forEach((v, i) => {
    if (v > 0) last = i;
  });
  $('kFree').textContent = last < 0 ? 'now' : mlab(last + 1);
  const remain = sum.reduce((a, b) => a + b, 0);
  $('kTotal').textContent = peso(remain);
  const after = have - (o.cash ? o.price : 0);
  $('kCash').textContent = peso(after);
  $('kCashL').textContent = o.cash ? 'savings after paying cash' : 'savings, untouched';
  $('kWarn').textContent =
    o.cash && after < target
      ? `Paying cash would take savings below your ${peso(target)} emergency fund target.`
      : o.id === 'wait13'
        ? 'Waiting keeps only one Mac installment running at a time, but the current 0% promo will have ended.'
        : '';
  const items = [];
  if (E.miniLeft > 0)
    items.push(
      `<div class="end"><span><i class="dot" style="background:var(--g4)"></i>Mac mini · ${peso(E.mini)} a month</span><span>ends ${mlab(E.miniLeft - 1)}</span></div>`,
    );
  if (o.term)
    items.push(
      `<div class="end"><span><i class="dot" style="background:var(--blue)"></i>${o.n.replace(/, \d+ months|, then.*$/, '')} · ${peso(o.price / o.term)} a month</span><span>${mlab(p.st)} to ${mlab(p.st + o.term - 1)}</span></div>`,
    );
  for (const x of E.lp)
    if (x.left > 0)
      items.push(
        `<div class="end"><span><i class="dot" style="background:var(--s4)"></i>${x.n} life plan · ${peso(x.amt)} a month</span><span>ends ${mlab(x.left - 1)}</span></div>`,
      );
  if (o.cash)
    items.push(
      `<div class="end"><span>${o.n} · paid once</span><span>${peso(o.price)} from savings</span></div>`,
    );
  $('ends').innerHTML =
    items.join('') || '<div class="end"><span>No installments</span><span></span></div>';
}
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ St. Peter life plans card                                                    │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ One row per plan in E.lp, built once; the payments-left box is the only      │
// │ thing to edit. Shows what is left to pay and when the money frees up.        │
// └──────────────────────────────────────────────────────────────────────────────┘
function renderLp() {
  if ($('lpList').children.length !== E.lp.length)
    $('lpList').innerHTML = E.lp
      .map(
        (x) =>
          `<div class="irow"><label for="lp-${x.id}">${x.n}<small>${x.who} · ${x.no}</small><small id="lpd-${x.id}"></small></label><input type="number" id="lp-${x.id}" data-lp="${x.id}" inputmode="numeric" step="1" min="0" max="24" aria-label="${x.n} payments left"></div>`,
      )
      .join('');
  for (const x of E.lp) {
    const e = $('lp-' + x.id);
    if (document.activeElement !== e) e.value = x.left;
    $('lpd-' + x.id).textContent = x.left
      ? `${peso(x.amt)} a month · ${peso(x.amt * x.left)} left · last payment ${mlab(x.left - 1)}`
      : 'Fully paid';
  }
  const mx = Math.max(0, ...E.lp.map((x) => x.left));
  $('lpT').textContent = peso(E.lp.reduce((t, x) => t + x.amt * x.left, 0));
  $('lpN').textContent = mx
    ? `${peso(lpNow())} a month now. All of it is free from ${mlab(mx)}.`
    : 'Both plans are fully paid.';
}
document.addEventListener('change', (e) => {
  if (e.target.name === 'opt') {
    E.opt = e.target.value;
    saveE();
    render();
  }
});
document.addEventListener('input', (e) => {
  const t = e.target,
    m = { mAmt: 'mini', mLeft: 'miniLeft' };
  if (t.dataset && t.dataset.lp) {
    const left = Math.min(24, Math.max(0, Math.round(+t.value || 0)));
    E.lp = E.lp.map((x) => (x.id === t.dataset.lp ? { ...x, left } : x));
    saveE();
    render();
    return;
  }
  if (m[t.id]) {
    E[m[t.id]] = Math.max(0, +t.value || 0);
    saveE();
    render();
  }
});
