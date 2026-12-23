// ╔══════════════════════════════════════════════════════════════════════════════╗
// ║ 06 · Year end, net worth, money health                                       ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ Views: Money > Where 2027 ends up (#end); Savings > Net worth (#networth),   ║
// ║ Money health (#health)                                                       ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ - Where 2027 ends up: start balances + money in - money out, month by month  ║
// ║ - Net worth: a balance sheet now and on Dec 31, 2027, with a monthly chart   ║
// ║ - Money health: three summary tiles, emergency fund, everyday spending, tech ║
// ║                                                                              ║
// ║ renderEnd(), renderNW() and renderHealth() are called from render().         ║
// ╚══════════════════════════════════════════════════════════════════════════════╝
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Where 2027 ends up (#end)                                                    │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ endItems(): every item, each with a monthly series m[12]. Unticking hides it │
// │ from the totals. Unticked items are kept in E.end; the income switches reuse │
// │ I.thirOn and the others.                                                     │
// │ renderEnd(): month-end balances, kept in NWB for the net worth chart.        │
// └──────────────────────────────────────────────────────────────────────────────┘
if (!E.end || typeof E.end !== 'object') E.end = {};
const offE = (k) => !!E.end[k];
function endItems() {
  const o = OPTS.find((x) => x.id === E.opt) || OPTS[0],
    p = plan(o),
    inst = p.sum.slice(0, 12);
  const st = [
    { k: 'st-rcbc', n: 'RCBC savings', v: E.rcbc },
    { k: 'st-td', n: 'RCBC time deposit', v: E.td },
    { k: 'st-own', n: 'OwnBank', v: E.own },
  ];
  const inc = [
    {
      k: 'in-pay',
      n: 'Take-home pay',
      d: peso(I.pay) + ' × 12',
      v: I.pay * 12,
      m: MN.map(() => I.pay),
    },
    {
      k: 'in-thir',
      n: '13th month pay',
      d: 'November',
      v: I.thir,
      m: MN.map((_, i) => (i === 10 ? I.thir : 0)),
      flag: 'thirOn',
    },
    {
      k: 'in-bonus',
      n: 'Bonus',
      d: 'September',
      v: I.bonus,
      m: MN.map((_, i) => (i === 8 ? I.bonus : 0)),
      flag: 'bonusOn',
    },
    {
      k: 'in-allow',
      n: 'Uniform allowance',
      d: 'September',
      v: I.allow,
      m: MN.map((_, i) => (i === 8 ? I.allow : 0)),
      flag: 'allowOn',
    },
  ];
  const out = [];
  for (const g of Object.keys(G)) {
    const ls = L.filter((l) => l.g === g);
    if (ls.length)
      out.push({
        grp: G[g].n,
        items: ls.map((l) => ({
          k: 'sp-' + l.id,
          n: l.n,
          d: peso(S[l.id]) + ' × 12',
          v: S[l.id] * 12,
          m: MN.map(() => S[l.id]),
        })),
      });
  }
  const extra = [];
  const it = inst.reduce((a, b) => a + b, 0);
  if (it)
    extra.push({
      k: 'x-inst',
      n: 'Installments due in 2027',
      d: [
        p.mini[0] ? 'Mac mini' : '',
        o.term ? o.n.replace(/,.*$/, '') : '',
        p.lp[0] ? 'St. Peter life plans' : '',
      ]
        .filter(Boolean)
        .join(', '),
      v: it,
      m: inst,
    });
  if (o.cash)
    extra.push({
      k: 'x-buy',
      n: o.n,
      d: 'Paid once in January',
      v: o.price,
      m: MN.map((_, i) => (i ? 0 : o.price)),
    });
  lumps()
    .filter((x) => +x.m <= 12)
    .forEach((x, j) =>
      extra.push({
        k: 'x-lump' + j,
        n: 'Loan lump sum',
        d: MN[x.m - 1] + ', from savings',
        v: +x.a,
        m: MN.map((_, i) => (i === x.m - 1 ? +x.a : 0)),
      }),
    );
  if (E.extra)
    extra.push({
      k: 'x-extra',
      n: 'Extra loan payments',
      d: peso(E.extra) + ' × 12',
      v: E.extra * 12,
      m: MN.map(() => E.extra),
    });
  if (extra.length) out.push({ grp: 'Installments and loan extras', items: extra });
  return { st, inc, out };
}
const incOn = (x) => (x.flag ? !!I[x.flag] : !offE(x.k));
function buildEnd() {
  const { st, inc, out } = endItems();
  const row = (x, on) =>
    `<label class="chk${on ? '' : ' no'}"><input type="checkbox" data-end="${x.k}"${x.flag ? ` data-flag="${x.flag}"` : ''}${on ? ' checked' : ''}><span>${esc(x.n)}${x.d ? `<small>${esc(x.d)}</small>` : ''}</span><span>${peso(x.v)}</span></label>`;
  const sum = (arr, f) => arr.filter(f).reduce((a, x) => a + x.v, 0);
  let h =
    `<div class="egrid"><div class="egrp"><span>Money you start with, Jan 1</span><span>${peso(sum(st, (x) => !offE(x.k)))}</span></div>` +
    st.map((x) => row(x, !offE(x.k))).join('');
  h +=
    `<div class="egrp"><span>Money in</span><span>+${peso(sum(inc, incOn))}</span></div>` +
    inc.map((x) => row(x, incOn(x))).join('');
  for (const g of out) {
    h +=
      `<div class="egrp"><span>${esc(g.grp)}</span><span>−${peso(sum(g.items, (x) => !offE(x.k)))}</span></div>` +
      g.items.map((x) => row(x, !offE(x.k))).join('');
  }
  $('endList').innerHTML = h + '</div>';
}
function renderEnd() {
  const keep =
    document.activeElement && document.activeElement.dataset
      ? document.activeElement.dataset.end
      : null;
  buildEnd();
  if (keep) {
    const e = document.querySelector(`[data-end="${keep}"]`);
    if (e) e.focus();
  }
  const { st, inc, out } = endItems();
  const start = st.filter((x) => !offE(x.k)).reduce((a, x) => a + x.v, 0);
  const mon = MN.map(() => 0);
  let tin = 0,
    tout = 0;
  for (const x of inc)
    if (incOn(x)) {
      tin += x.v;
      x.m.forEach((v, i) => (mon[i] += v));
    }
  for (const g of out)
    for (const x of g.items)
      if (!offE(x.k)) {
        tout += x.v;
        x.m.forEach((v, i) => (mon[i] -= v));
      }
  let b = start;
  const bal = mon.map((v) => (b += v)),
    end = bal[11],
    low = Math.min(...bal),
    li = bal.indexOf(low);
  NWB = { start, bal };
  $('yEnd').textContent = (end < 0 ? '−' : '') + peso(Math.abs(end));
  $('yLeadBox').classList.toggle('neg', end < 0);
  $('fEnd').textContent = (end < 0 ? '−' : '') + peso(Math.abs(end));
  $('yStart').textContent = peso(start);
  $('yIn').textContent = '+' + peso(tin);
  $('yOut').textContent = '−' + peso(tout);
  const ch = end - start;
  $('yChange').textContent = (ch < 0 ? '−' : '+') + peso(Math.abs(ch));
  $('yChangeL').textContent = ch >= 0 ? 'more than you start with' : 'less than you start with';
  $('yChange').className = ch >= 0 ? 'dn' : 'up';
  let et = 0;
  for (const l of L) if (E.ess && E.ess[l.id]) et += S[l.id];
  {
    const mm = mandM(12);
    $('yEf').textContent = mm ? (Math.max(0, end - hexV()) / mm).toFixed(1) : '–';
    $('yEfL').textContent =
      `months of essentials and installments covered at year end, not counting the Hexagon minimum (target 6, ${peso(efTarget(12))})`;
  }
  $('yLow').textContent = (low < 0 ? '−' : '') + peso(Math.abs(low));
  $('yLowL').textContent = `lowest month-end balance (${MN[li]})`;
  const hi = Math.max(...bal, start),
    lo = Math.min(...bal, start),
    base = lo > 0 ? Math.max(0, lo - (hi - lo || hi * 0.1) * 1.5) : lo,
    span = hi - base || 1;
  $('ebH').innerHTML =
    bal
      .map(
        (v, i) =>
          `<div class="${v < start ? 'neg' : ''}" style="height:${Math.max(2, ((v - base) / span) * 100)}%" title="End of ${MN[i]}: ${peso(v)}"></div>`,
      )
      .join('') +
    `<p class="capline" style="bottom:${((start - base) / span) * 100}%"><span>start ${peso(start)}</span></p>`;
  const sv12 = (I.save || 0) * 12,
    spare = ch - sv12;
  try {
    renderNW();
  } catch (e) {
    console.error(e);
  }
  $('yNote').textContent =
    `Red months end below what you started with. The change is ${peso(sv12)} set aside on paydays${spare < 0 ? `, minus ${peso(-spare)} where spending runs past your take-home` : `, plus ${peso(spare)} left over`}. Rent and credit card purchases aren't in the plan yet, so the real figure will be lower.`;
}
$('ebM').innerHTML = MO.map((m) => `<span>${m}</span>`).join('');
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Net worth series                                                             │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ nwSeries(): 13 points, Jan 1 then each month end. The house is left out,     │
// │ counted as your share or counted whole (E.nwH = "out" / "share" / "full").   │
// │ House value E.nwHV defaults to the loan amount; gadgets are E.nwG.           │
// └──────────────────────────────────────────────────────────────────────────────┘
let NWB = null;
function nwSeries() {
  if (!NWB) return null;
  const mode = E.nwH || 'out',
    hv = E.nwHV === undefined || E.nwHV === '' || E.nwHV === null ? LORIG : +E.nwHV || 0,
    hs =
      (isFinite(+E.nwHS) && E.nwHS !== undefined && E.nwHS !== null && E.nwHS !== ''
        ? +E.nwHS
        : Math.round(((S.loan || 0) / LP) * 100)) / 100,
    oth =
      Array.isArray(E.nwG) && E.nwG.length
        ? E.nwG.reduce((t, x) => t + (+x.v || 0), 0)
        : +E.nwO || 0;
  const f = mode === 'full' ? 1 : mode === 'share' ? hs : 0,
    sch = amSched(LB, LP + (+E.extra || 0), lumps());
  const mini = (k) => (+E.mini || 0) * Math.max(0, (+E.miniLeft || 0) - k);
  const pt = (k) => {
    const cash = k ? NWB.bal[k - 1] : NWB.start,
      lb = k ? (sch[k - 1] ? sch[k - 1].b : 0) : LB;
    const a = { cash, oth, house: hv * f },
      l = { mini: mini(k), loan: lb * f };
    const A = a.cash + a.oth + a.house,
      Lb = l.mini + l.loan;
    return { a, l, A, L: Lb, n: A - Lb };
  };
  return { mode, f, hv, pts: Array.from({ length: 13 }, (_, k) => pt(k)) };
}

// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Money health (#health)                                                       │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Three tiles: kept for good, months covered if pay stopped, free to spend     │
// │ after basics. Then the emergency fund (target steps down as installments     │
// │ end), everyday spending vs 2026 pace, and tech in 2027.                      │
// └──────────────────────────────────────────────────────────────────────────────┘
function mhFree(k) {
  const d = mcData(),
    a = d[2 * k],
    b = d[2 * k + 1];
  return a && b ? a.inc + b.inc - a.tot - b.tot : 0;
}
function renderHealth() {
  if (!$('mhK')) return;
  const P = (v) => (v < 0 ? '−' : '') + peso(Math.abs(v)),
    k = nowK(),
    kk = Math.min(k, 11),
    ia = instArr();
  const sv = I.save || 0,
    pay = I.pay || 0,
    yr = sv * 12,
    pots = POTS.filter((id) => cutOn(id)).reduce((t, id) => t + (S[id] || 0), 0);
  const have = efHave(),
    mm = mandM(k, ia),
    cov = mm ? have / mm : 0,
    tgt = efTarget(k),
    m3 = efTarget(k, 3);
  const free = mhFree(kk),
    bas = basicsM(),
    disc = free - bas;
  const st = (c, lbl) => `<span class="mhst ${c}"><i></i>${lbl}</span>`,
    oth0 = L.filter(
      (l) => !cutOn(l.id) && !isDir(l.id) && !EVD.some((g) => g[1].includes(l.id)),
    ).reduce((t, l) => t + (S[l.id] || 0), 0),
    sl0 = disc - oth0;
  $('mhK').innerHTML =
    `<div class="card mht"><span class="lbl">Kept for good in 2027</span><div class="big">${P(yr)}</div>${st(sv / (pay || 1) >= 0.2 ? '' : 'warn', `${Math.round((sv / (pay || 1)) * 100)}% of take-home`)}<div class="sub">${P(sv)} a month saved first. The sinking pots (${P(pots)} a month for gadgets, gifts, travel and fashion) don't count: that money is meant to be spent.</div></div>` +
    `<div class="card mht"><span class="lbl">Must-pays covered if pay stopped</span><div class="big">${cov.toFixed(1)}<small>months</small></div>${st(cov >= 6 ? '' : cov >= 3 ? 'warn' : 'bad', cov >= 6 ? 'Fully covered' : cov >= 3 ? 'Past 3 months, aim for 6' : 'Under 3 months')}<div class="sub">${P(have)} emergency money (savings minus the ${P(hexV())} Hexagon minimum) ÷ ${P(mm)} a month of bills and running installments${E.efB ? ', food and transport' : ''}.</div></div>` +
    `<div class="card mht"><span class="lbl">Free to spend after basics</span><div class="big">${P(disc)}<small>a month</small></div>${st(sl0 >= 4000 ? '' : sl0 >= 0 ? 'warn' : 'bad', sl0 >= 4000 ? 'Comfortable' : sl0 >= 0 ? 'Thin' : `Plan runs ${P(-sl0)} short`)}<div class="sub">${mlab(kk)}: ${P(free)} free cash after bills, installments and savings, minus ${P(bas)} planned for food, getting around and health. Family support, shopping and the other free-cash lines need ${P(oth0)} of what's left.</div></div>`;
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Emergency fund                                                             │
  // └────────────────────────────────────────────────────────────────────────────┘
  const steps = [];
  for (let j = k; j <= Math.max(k, 24); j += 3) {
    const v = efTarget(j);
    if (!steps.length || Math.abs(v - steps[steps.length - 1][1]) > 0.5) steps.push([j, v]);
  }
  const floor = efTarget(30),
    hi = Math.max(...steps.map((x) => x[1])) || 1;
  const need3 = Math.max(0, m3 - have),
    need = Math.max(0, tgt - have),
    mo = (n) => (sv ? Math.ceil(n / sv) : 0);
  $('mhEF').innerHTML =
    `<h3>Emergency fund</h3><p class="note" style="margin:0">Six months of what you can't skip. It includes installments still running, so the target steps down as each one ends.</p>
 <div class="seg" role="group" aria-label="What the target covers"><button type="button" data-efb="0" class="${E.efB ? '' : 'on'}">Bills and installments</button><button type="button" data-efb="1" class="${E.efB ? 'on' : ''}">Plus food, rides, health</button></div>
 <div class="mhfig"><div><span>3-month milestone</span><b>${P(m3)}</b></div><div><span>6-month target</span><b>${P(tgt)}</b></div><div><span>You have</span><b>${P(have)}</b></div></div>
 <div class="mhbar ${have < tgt ? 'low' : ''}"><div style="width:${Math.min(100, (have / (tgt || 1)) * 100)}%"></div><i style="left:${Math.min(100, (m3 / (tgt || 1)) * 100)}%" title="3-month milestone"></i></div>
 <div class="mhbl"><span>₱0</span><span>3 months</span><span>6 months</span></div>
 <p class="mhnote">${have >= tgt ? `<b>Fully funded</b>, ${P(have - tgt)} above the target.` : have >= m3 ? `<b>Past the 3-month milestone.</b> ${P(need)} to go${sv ? `, about ${mo(need)} months of your savings` : ''}.` : `<b>${P(need3)} to the 3-month milestone</b>${sv ? `, about ${mo(need3)} months of your savings` : ''}, then ${P(tgt - m3)} more for six.`}</p>
 <div style="margin-top:12px">${steps.map(([j, v]) => `<div class="mhstep ${j === k ? 'now' : ''}"><span>From ${mlab(j)}</span><i style="width:${(v / hi) * 100}%"></i><span class="n">${P(v)}</span></div>`).join('')}${Math.abs(floor - steps[steps.length - 1][1]) > 0.5 ? `<div class="mhstep"><span>After</span><i style="width:${(floor / hi) * 100}%"></i><span class="n">${P(floor)}</span></div>` : ''}</div>
 ${E.rcbc === 300000 && E.td === 50000 && !E.own ? `<p class="mhnote" style="color:var(--ink)"><b>Check these balances.</b> They're still the starting numbers the planner came with, so the fund may look healthier than it is.</p>` : ''}<p class="mhnote">Balances come from <a href="#loan">Loan and essentials</a> (RCBC savings ${P(+E.rcbc || 0)}, time deposit ${P(+E.td || 0)}, other ${P(+E.own || 0)}). If those aren't today's numbers, update them there and this redraws.</p>`;
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Everyday split                                                             │
  // └────────────────────────────────────────────────────────────────────────────┘
  const nm = (id) => (L.find((l) => l.id === id) || {}).n || id,
    others = L.filter(
      (l) =>
        !cutOn(l.id) && !isDir(l.id) && !EVD.some((g) => g[1].includes(l.id)) && (S[l.id] || 0) > 0,
    ),
    oth = others.reduce((t, l) => t + S[l.id], 0);
  const rows = EVD.map(([n, ids]) => {
    const p = ids.reduce((t, id) => t + (S[id] || 0), 0),
      o = ids.reduce((t, id) => t + ((L.find((l) => l.id === id) || {}).o || 0), 0);
    return { n, ids, p, o };
  });
  const bo = rows.reduce((t, r) => t + r.o, 0),
    slack = free - bas - oth,
    slackR = free - bo - oth,
    food = rows[0],
    fair = Math.max(0, free - oth - rows[1].p - rows[2].p - 4500);
  $('mhDay').innerHTML =
    `<h3>Everyday spending</h3><p class="note" style="margin:0 0 10px">Free cash a month split into the basics, the other things you've planned from it, and slack. The Grab caps sit inside food and getting around, not on top.</p>
 <div class="mhr hd"><span></span><span class="n">Plan</span><span class="n">2026 pace</span></div>
 ${rows.map((r) => `<div class="mhr"><span>${r.n}<small>${r.ids.map(nm).join(', ')}</small></span><span class="n">${P(r.p)}</span><span class="n ${r.o > r.p * 1.1 ? 'up' : ''}">${P(r.o)}</span></div>`).join('')}
 <div class="mhr"><span>Other things paid from free cash<small>${others.map((l) => esc(l.n)).join(', ') || 'None'}</small></span><span class="n">${P(oth)}</span><span class="n"></span></div>
 <div class="mhr tot"><span>Slack, unplanned<small>Free cash ${P(free)} a month (${mlab(kk)}) minus all of the above</small></span><span class="n" style="${slack < 0 ? 'color:var(--red)' : ''}">${P(slack)}</span><span class="n" style="${slackR < 0 ? 'color:var(--red)' : ''}">${P(slackR)}</span></div>
 <p class="mhnote">${food.o > food.p * 1.2 ? `<b>Food is the gap.</b> 2026 ran ${P(food.o)} a month on food against ${P(food.p)} planned. At 2026 pace the slack is ${P(slackR)}. ` : ''}${fair > 0 ? `To keep about ${P(4500)} of slack, food can take up to <b>${P(fair)}</b> a month with everything else as planned.` : `<b>The plan doesn't balance yet:</b> even with food at zero, the other lines use up the free cash. Something has to give: a bigger take-home share for free cash (lower savings or sinking pots), or smaller other lines.`} Set amounts with the GrabFood and dining sliders in <a href="#spend">Grab and categories</a>.</p>`;
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Tech in 2027                                                               │
  // └────────────────────────────────────────────────────────────────────────────┘
  const mini = ia
      .slice(0, 12)
      .reduce((t, v, i) => t + ((+E.miniLeft || 0) > i ? +E.mini || 0 : 0), 0),
    mbs = plan(OPTS.find((x) => x.id === E.opt) || OPTS[0]).mb.slice(0, 12),
    mb = mbs.reduce((t, v) => t + v, 0),
    gp = cutOn('tech') ? (S.tech || 0) * 12 : 0,
    tt = mini + mb + gp,
    pct = pay ? (tt / (pay * 12)) * 100 : 0;
  const dft = (L.find((l) => l.id === 'tech') || {}).p || 2250,
    cur = S.tech || 0,
    opts = [
      [dft, 'Keep ' + P(dft).replace(/\.00$/, '')],
      [1000, '₱1,000'],
      [0, 'Pause'],
    ];
  const seg = [
    [
      mini,
      'var(--s1)',
      'Mac mini installments',
      `${Math.min(12, +E.miniLeft || 0)} payments left in 2027`,
    ],
    [
      mb,
      'var(--s5)',
      'MacBook installments',
      mb ? `${mbs.filter((v) => v > 0).length} payments in 2027` : 'None in 2027',
    ],
    [gp, 'var(--s4)', 'Gadgets pot', `${P(cur)} a month`],
  ];
  $('mhTech').innerHTML =
    `<h3>Tech in 2027</h3><p class="note" style="margin:0">Everything going to devices next year, in one line.</p>
 <div class="mhfig" style="margin-top:12px;grid-template-columns:1fr 1fr"><div><span>Total for 2027</span><b>${P(tt)}</b></div><div><span>Share of take-home</span><b>${pct.toFixed(1)}%</b></div></div>
 <div class="mhsb">${seg
   .filter((x) => x[0] > 0)
   .map(
     (x) =>
       `<div style="width:${(x[0] / (tt || 1)) * 100}%;background:${x[1]}" title="${x[2]} ${P(x[0])}"></div>`,
   )
   .join('')}</div>
 ${seg.map((x) => `<div class="mhr"><span><i style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${x[1]};margin-right:6px"></i>${x[2]}<small>${x[3]}</small></span><span class="n">${P(x[0])}</span><span></span></div>`).join('')}
 <h3 style="font-size:14px;margin:14px 0 0">Gadgets pot while the MacBook is billing</h3>
 <div class="seg" role="group" aria-label="Gadgets pot a month">${opts.map(([v, l]) => `<button type="button" data-tp="${v}" class="${cur === v ? 'on' : ''}">${l}</button>`).join('')}</div>
 <p class="mhnote">${cur < dft ? `Saves ${P((dft - cur) * 12)} in 2027. It lands in free cash${cutOn('tech') ? '' : ''}; to keep it for good instead, raise savings in <a href="#money">Income and savings</a> by ${P(dft - cur)}.` : `With the MacBook and Mac mini both billing, the pot mostly sits unused. A smaller pot frees ${P((dft - 1000) * 12)} a year at ₱1,000.`}</p>`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('#health [data-efb],#health [data-tp]');
  if (!b) return;
  if (b.dataset.efb !== undefined) {
    E.efB = b.dataset.efb === '1';
    saveE();
    render();
  } else set('tech', +b.dataset.tp);
});
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Net worth section (#networth)                                                │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Current / non-current assets and liabilities, the bars, and the line chart   │
// │ with hover.                                                                  │
// └──────────────────────────────────────────────────────────────────────────────┘
function renderNW() {
  const d = nwSeries();
  if (!d || !$('nwS')) return;
  const p0 = d.pts[0],
    pe = d.pts[12],
    sg = (v) => (v < 0 ? '−' : '') + peso(Math.abs(v));
  $('nwEA').textContent = peso(p0.A);
  $('nwEL').textContent = peso(p0.L);
  $('nwEN').textContent = sg(p0.n);
  $('nwEN').classList.toggle('neg', p0.n < 0);
  $('nwEE').innerHTML =
    `Dec 31, 2027: <b>${sg(pe.n)}</b> · ${pe.n >= p0.n ? 'up' : 'down'} ${peso(Math.abs(pe.n - p0.n))}`;
  {
    const need = d.f && !d.hv;
    $('nwAsk').style.display = need || p0.n < 0 ? '' : 'none';
    $('nwAsk').innerHTML = need
      ? `<b>One thing missing: the house value.</b> You've chosen to count ${d.f < 1 ? `your ${Math.round(d.f * 100)}% share of ` : ''}the house, so its loan (${peso(p0.l.loan)}) is already in what you owe, but the house itself isn't in what you own yet. That's why the number is red. Type a rough selling value in <a href="#nwHV">House value</a> and it balances out.`
      : p0.n < 0
        ? `Your net worth is below zero because the house loan is bigger than the value you entered for the house plus your savings. That's common early in a home loan, and it rises every month as the loan shrinks and savings grow.`
        : '';
    $('nwHrow').classList.toggle('need', !!need);
  }
  {
    const hx = Math.min(hexV(), E.rcbc || 0),
      cash = (E.rcbc || 0) + (E.own || 0),
      td = E.td || 0,
      gad = p0.a.oth,
      hs = p0.a.house,
      ln = p0.l.loan,
      mn = p0.l.mini,
      pc = d.f < 1 ? ` (${Math.round(d.f * 100)}%)` : '';
    const cs =
        amSched(LB, LP, [])
          .slice(0, 12)
          .reduce((t, x) => t + x.p, 0) * d.f,
      curL = Math.min(ln, cs),
      ncL = Math.max(0, ln - curL);
    const CA = cash + td,
      NCA = hs + gad,
      CL = mn + curL,
      NCL = ncL,
      TA = CA + NCA,
      TL = CL + NCL,
      nm = (E.nwG || []).filter((x) => +x.v > 0).length;
    $('nwLQ').textContent = sg(CA - CL);
    $('nwRU').textContent = CL ? (CA / CL).toFixed(1) + '×' : '–';
    const R = (n, v, sub) =>
        `<div class="bsr"><span>${n}${sub ? `<small>${sub}</small>` : ''}</span><span>${peso(v)}</span></div>`,
      OPN = (() => {
        try {
          return JSON.parse(localStorage.getItem('nwOpen') || '{}');
        } catch (e) {
          return {};
        }
      })(),
      G = (k, n, v, rows) =>
        `<details class="bsg" data-bk="${k}"${OPN[k] !== false ? ' open' : ''}><summary><span>${n}</span><span>${peso(v)}</span></summary><div class="bsb">${rows}</div></details>`,
      T = (n, v, c) =>
        `<div class="bst"><span>${n}</span><span${c ? ` class="${c}"` : ''}>${v < 0 ? '−' : ''}${peso(Math.abs(v))}</span></div>`;
    $('nwOwn').innerHTML =
      G(
        'ca',
        'Current assets',
        CA,
        R(
          'Cash and cash equivalents',
          cash,
          `RCBC savings ${peso(E.rcbc || 0)}, incl. the ${peso(hx)} Hexagon maintaining balance${E.own ? `; OwnBank ${peso(E.own)}` : ''}`,
        ) +
          R(
            'Short-term investments',
            td,
            `RCBC time deposit via Pulz, 30 days at 4% gross, matures ${tdLbl()}`,
          ),
      ) +
      G(
        'nca',
        'Non-current assets',
        NCA,
        (d.f
          ? R(
              'Property',
              hs,
              `House, your ${Math.round(d.f * 100)}% share, at ${d.hv === LORIG && (E.nwHV === undefined || E.nwHV === '' || E.nwHV === null) ? 'the ₱1,458,000 loan amount (a floor)' : 'your estimate of ' + peso(d.hv)}`,
            )
          : R('Property', 0, 'House left out')) +
          R(
            'Equipment',
            gad,
            nm ? `${nm} gadget${nm > 1 ? 's' : ''} at low-end resale value` : 'Add gadgets below',
          ),
      ) +
      T('Total assets', TA);
    $('nwOwe').innerHTML =
      G(
        'cl',
        'Current liabilities',
        CL,
        R(
          'Card installments',
          mn,
          mn
            ? `Mac mini, RCBC 0%: ${+E.miniLeft || 0} × ${peso(+E.mini || 0)}, all due within 12 months`
            : '',
        ) +
          (d.f
            ? R('House loan, current portion', curL, `Principal due in the next 12 months${pc}`)
            : ''),
      ) +
      G(
        'ncl',
        'Non-current liabilities',
        NCL,
        d.f
          ? R('House loan, net of current portion', ncL, `Pag-IBIG, 6.25%${pc}`)
          : R('House loan', 0, 'Left out with the house'),
      ) +
      T('Total liabilities', TL) +
      `<div class="bseq">${T('Net worth (equity)', TA - TL, TA - TL < 0 ? 'neg' : 'pos')}<small>Total assets minus total liabilities</small></div>`;
    $('nwEA').textContent = '';
    $('nwEL').textContent = '';
    const mx = Math.max(TA, TL) || 1,
      bar = (lab, segs) =>
        `<div class="nwbar"><span>${lab}</span><div class="t">${segs.map(([n, v, c]) => (v ? `<div style="width:${(v / mx) * 100}%;background:${c}" title="${n} ${peso(v)}"></div>` : '')).join('')}</div></div>`;
    $('nwBars').innerHTML =
      bar('Assets', [
        ['Current assets', CA, 'var(--s1)'],
        ['Non-current assets', NCA, 'light-dark(#7fb3ef,#2d5f9a)'],
      ]) +
      bar('Liab.', [
        ['Current liabilities', CL, 'var(--s2)'],
        ['Non-current liabilities', NCL, 'light-dark(#f6b48f,#8a4220)'],
      ]) +
      `<div class="nwleg"><span><i style="background:var(--s1)"></i>Current assets</span><span><i style="background:light-dark(#7fb3ef,#2d5f9a)"></i>Non-current assets</span><span><i style="background:var(--s2)"></i>Current liabilities</span><span><i style="background:light-dark(#f6b48f,#8a4220)"></i>Non-current liabilities</span></div>`;
  }
  for (const b of document.querySelectorAll('#nwHm button'))
    b.classList.toggle('on', (E.nwH || 'out') === b.dataset.nwh);
  $('nwHrow').style.display = d.f ? '' : 'none';
  $('nwHVs').textContent =
    E.nwHV === undefined || E.nwHV === '' || E.nwHV === null
      ? 'Using the ₱1,458,000 Pag-IBIG loan amount (Feb 2023) as a floor. Not a market value; type your own estimate to replace it.'
      : 'Your estimate. Clear the box to go back to the ₱1,458,000 loan amount.';
  renderGad();
  setFold();
  {
    const nG = (E.nwG || []).filter((x) => +x.v > 0),
      gt = nG.reduce((t, x) => t + +x.v, 0);
    $('nwSetS').textContent =
      (d.f ? `House ${peso(d.hv)} · ${Math.round(d.f * 100)}% yours` : 'House left out') +
      ` · Gadgets ${peso(gt)}${nG.length ? ` (${nG.length})` : ''}`;
  }
  $('nwSrow').style.display = d.mode === 'share' ? '' : 'none';
  for (const [id, v] of [
    ['nwHV', E.nwHV === undefined || E.nwHV === '' || E.nwHV === null ? LORIG : E.nwHV],
    [
      'nwHS',
      isFinite(+E.nwHS) && E.nwHS !== undefined && E.nwHS !== ''
        ? E.nwHS
        : Math.round(((S.loan || 0) / LP) * 100),
    ],
  ]) {
    const e = $(id);
    if (document.activeElement !== e) e.value = v;
  }
  $('nwNote').textContent =
    d.mode === 'out'
      ? 'The house and its loan are left out, so this is the money side only. Pick "My share" or "Whole" to count them; the loan shrinking then lifts your net worth each month.'
      : d.hv
        ? 'House value is held flat; only the loan balance moves.'
        : 'Add a house value, otherwise only the loan counts and net worth looks lower than it is.';
  $('nwSum').textContent = `${sg(p0.n)} → ${sg(pe.n)}`;
  const sv = $('nwS'),
    w = sv.clientWidth || 700,
    h = sv.clientHeight || 260,
    pl = 64,
    pr = 16,
    pt = 16,
    pb = 28,
    v = d.pts.map((x) => x.n),
    hi = Math.max(...v),
    lo = Math.min(...v, 0 > hi ? hi : Math.min(...v)),
    pad = (hi - lo) * 0.15 || Math.abs(hi) * 0.1 || 1000,
    top = hi + pad,
    bot = lo - pad,
    X = (k) => pl + ((w - pl - pr) * k) / 12,
    Y = (x) => pt + ((h - pt - pb) * (top - x)) / (top - bot);
  let o = '';
  const step = Math.pow(10, Math.floor(Math.log10((top - bot) / 4)));
  const st = [1, 2, 2.5, 5, 10].map((m) => m * step).find((m) => (top - bot) / m <= 5);
  for (let g = Math.ceil(bot / st) * st; g <= top; g += st)
    o += `<line x1="${pl}" x2="${w - pr}" y1="${Y(g)}" y2="${Y(g)}" stroke="var(--line)"/><text x="${pl - 8}" y="${Y(g) + 4}" text-anchor="end" fill="var(--mute)" style="font-size:11px">${g < 0 ? '−' : ''}₱${Math.abs(g) >= 1e6 ? (Math.abs(g) / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M' : Math.round(Math.abs(g) / 1000) + 'k'}</text>`;
  if (bot < 0 && top > 0)
    o += `<line x1="${pl}" x2="${w - pr}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--mute)"/>`;
  ['Jan 1', ...MN.slice(0, 11).map((m, i) => MN[i + 1] + ' 1'), 'Dec 31'].forEach((t, k) => {
    if (k % 2 === 0 || k === 12)
      o += `<text x="${X(k)}" y="${h - 8}" text-anchor="${k === 0 ? 'start' : k === 12 ? 'end' : 'middle'}" fill="var(--mute)" style="font-size:11px">${k === 0 ? 'Jan 1' : k === 12 ? 'Dec 31' : MN[k - 1]}</text>`;
  });
  const path = v.map((x, k) => (k ? 'L' : 'M') + X(k) + ',' + Y(x)).join('');
  o += `<path d="${path}L${X(12)},${h - pb}L${X(0)},${h - pb}Z" fill="var(--blue)" opacity=".08"/><path d="${path}" fill="none" stroke="var(--blue)" stroke-width="2"/>`;
  v.forEach((x, k) => {
    o += `<circle cx="${X(k)}" cy="${Y(x)}" r="${k === 0 || k === 12 ? 5 : 0}" fill="var(--blue)" stroke="var(--card)" stroke-width="2"/><rect data-nwk="${k}" x="${X(k) - (w - pl - pr) / 24}" y="${pt}" width="${(w - pl - pr) / 12}" height="${h - pt - pb}" fill="transparent"/>`;
  });
  o += `<line id="nwX" y1="${pt}" y2="${h - pb}" stroke="var(--mute)" style="display:none"/><circle id="nwD" r="5" fill="var(--blue)" stroke="var(--card)" stroke-width="2" style="display:none"/>`;
  sv.setAttribute('viewBox', `0 0 ${w} ${h}`);
  sv.innerHTML = o;
  sv.onmousemove = (ev) => {
    const r = ev.target.closest && ev.target.closest('[data-nwk]'),
      t = $('nwT');
    if (!r) {
      t.style.display = 'none';
      return;
    }
    const k = +r.dataset.nwk,
      q = d.pts[k];
    $('nwX').setAttribute('x1', X(k));
    $('nwX').setAttribute('x2', X(k));
    $('nwX').style.display = '';
    $('nwD').setAttribute('cx', X(k));
    $('nwD').setAttribute('cy', Y(q.n));
    $('nwD').style.display = '';
    t.innerHTML = `<b>${k === 0 ? 'Jan 1, 2027' : 'End of ' + MN[k - 1] + ' 2027'}</b><div><span>You own</span><span>${peso(q.A)}</span></div><div><span>You owe</span><span>−${peso(q.L)}</span></div><div style="border-top:1px solid var(--line);margin-top:4px;padding-top:4px;font-weight:600"><span>Net worth</span><span>${sg(q.n)}</span></div>`;
    t.style.display = 'block';
    const R = $('nwC').getBoundingClientRect(),
      tw = t.offsetWidth;
    let x = ev.clientX - R.left + 16;
    if (x + tw > R.width) x = ev.clientX - R.left - tw - 16;
    t.style.left = Math.max(0, x) + 'px';
    t.style.top = '8px';
  };
  sv.onmouseleave = () => {
    $('nwT').style.display = 'none';
    $('nwX').style.display = 'none';
    $('nwD').style.display = 'none';
  };
}
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Gadget resale estimates                                                      │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Asks Claude (window.claude.use("sample")) for a low-end resale price for     │
// │ each gadget you list. The answer goes into E.nwG[j].v with a note.           │
// └──────────────────────────────────────────────────────────────────────────────┘
let SMP = null;
const GBUSY = {};
(async () => {
  try {
    SMP = await claude.use('sample');
  } catch (e) {
    SMP = null;
  }
  if (SMP && $('nwGL')) {
    $('nwGL').innerHTML = '';
    renderGad();
  }
})();
async function estGad(j) {
  const g = (E.nwG || [])[j];
  if (!SMP || !g || !(g.n || '').trim() || GBUSY[j]) return;
  GBUSY[j] = 1;
  $('nwGL').innerHTML = '';
  renderGad();
  const today = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  try {
    const r = await SMP.json(
      `You estimate second-hand resale values in the Philippines. Item: "${String(g.n).slice(0, 120)}". Give a conservative LOW-END quick-sale price in Philippine pesos for this item used, in good working condition, sold on Carousell or Facebook Marketplace in the Philippines around ${today}. Account for its age and any newer models released since. If the item is too vague to price, give your best low estimate for the most common version and say what you assumed. Reply with JSON only: {"php": number, "basis": "one short sentence on the assumption, under 20 words"}`,
      { modelTier: 'default' },
    );
    const v = Math.max(0, Math.round(+r.php || 0));
    const ng = [...(E.nwG || [])];
    if (ng[j] && ng[j].n === g.n) {
      ng[j] = {
        ...ng[j],
        v,
        note: `Claude's estimate, ${today}: ${String(r.basis || '').slice(0, 160)} Not live prices; adjust if you know better.`,
      };
      E.nwG = ng;
      saveE();
    }
  } catch (e) {
    const ng = [...(E.nwG || [])];
    if (ng[j])
      ng[j] = {
        ...ng[j],
        note:
          e && e.code === 'rate_limited'
            ? 'Too many estimates at once. Try again in a minute.'
            : e && e.code === 'not_granted'
              ? 'Estimates are turned off for this page.'
              : 'Could not get an estimate. Try again, or type a value.',
      };
    E.nwG = ng;
  }
  delete GBUSY[j];
  $('nwGL').innerHTML = '';
  render();
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-ge]');
  if (b) estGad(+b.dataset.ge);
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (!t.dataset || t.dataset.gn === undefined) return;
  const j = +t.dataset.gn,
    g = (E.nwG || [])[j];
  if (g && (g.n || '').trim() && !(+g.v > 0)) estGad(j);
});
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Net worth inputs                                                             │
// └──────────────────────────────────────────────────────────────────────────────┘
function setFold() {
  const d = document.querySelector('.setg');
  if (!d || d.dataset.init) return;
  d.dataset.init = 1;
  try {
    d.open = !!JSON.parse(localStorage.getItem('nwOpen') || '{}').set;
  } catch (e) {}
}
function renderGad() {
  const g = Array.isArray(E.nwG) ? E.nwG : [],
    el = $('nwGL');
  if (!el) return;
  const foc =
    document.activeElement &&
    document.activeElement.closest &&
    document.activeElement.closest('#nwGL');
  if (!foc || el.children.length !== g.length)
    el.innerHTML = g
      .map(
        (x, j) =>
          `<div class="gdr"><input type="text" data-gn="${j}" value="${esc(x.n || '')}" placeholder="Item, e.g. iPhone 15 Pro 256GB" aria-label="Item ${j + 1} name"><span class="pin"><input type="number" inputmode="numeric" min="0" step="500" data-gv="${j}" value="${+x.v || ''}" placeholder="Value" aria-label="Item ${j + 1} value"></span><button type="button" class="gest" data-ge="${j}"${SMP ? '' : ' hidden'}>${GBUSY[j] ? 'Estimating…' : 'Estimate'}</button><button type="button" class="lsx" data-gx="${j}" aria-label="Remove item ${j + 1}">×</button>${x.note ? `<small>${esc(x.note)}</small>` : ''}</div>`,
      )
      .join('');
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('#nwGAdd,[data-gx]');
  if (!a) return;
  const g = Array.isArray(E.nwG) ? [...E.nwG] : [];
  if (a.id === 'nwGAdd') g.push({ n: '', v: 0 });
  else g.splice(+a.dataset.gx, 1);
  E.nwG = g;
  $('nwGL').innerHTML = '';
  saveE();
  render();
  if (a.id === 'nwGAdd') {
    const ins = document.querySelectorAll('#nwGL [data-gn]');
    ins.length && ins[ins.length - 1].focus();
  }
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (!t.dataset || (t.dataset.gn === undefined && t.dataset.gv === undefined)) return;
  const j = +(t.dataset.gn ?? t.dataset.gv),
    g = [...(E.nwG || [])];
  g[j] = {
    ...g[j],
    ...(t.dataset.gn !== undefined
      ? { n: t.value, note: '' }
      : {
          v: Math.max(0, +t.value || 0),
          note:
            g[j] && g[j].note
              ? g[j].note.replace(/ Not live prices; adjust if you know better\.$/, '') +
                ' (edited)'
              : '',
        }),
  };
  E.nwG = g;
  saveE();
  render();
});
document.addEventListener(
  'toggle',
  (e) => {
    const t = e.target;
    if (!t.dataset || !t.dataset.bk) return;
    try {
      const o = JSON.parse(localStorage.getItem('nwOpen') || '{}');
      o[t.dataset.bk] = t.open;
      localStorage.setItem('nwOpen', JSON.stringify(o));
    } catch (x) {}
  },
  true,
);
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-nwh]');
  if (!b) return;
  E.nwH = b.dataset.nwh;
  saveE();
  render();
});
document.addEventListener('input', (e) => {
  const t = e.target,
    m = { nwHV: 'nwHV', nwHS: 'nwHS' };
  if (!m[t.id]) return;
  E[m[t.id]] = t.value === '' ? '' : Math.max(0, +t.value || 0);
  saveE();
  render();
});
addEventListener('resize', () => {
  try {
    renderNW();
  } catch (e) {}
});
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Where 2027 ends up: ticking items, then the first build                      │
// └──────────────────────────────────────────────────────────────────────────────┘
document.addEventListener('change', (e) => {
  const t = e.target;
  if (!t.dataset || !t.dataset.end) return;
  if (t.dataset.flag) {
    I[t.dataset.flag] = t.checked;
    saveI();
  } else {
    const n = { ...E.end };
    if (t.checked) delete n[t.dataset.end];
    else n[t.dataset.end] = true;
    E.end = n;
    saveE();
  }
  render();
});
buildEnd();
