// ╔══════════════════════════════════════════════════════════════════════════════╗
// ║ 07 · Payday budget and what each payday pays                                 ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ Views: Money > Payday budget (#cutoff), Credit cards (#cards); Today >       ║
// ║ Payday check-ins (#checkin), Free cash (#week)                               ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ Words used in this file:                                                     ║
// ║ - Two paydays a month: "a" mid-month (amount E.cut.pay5) and "b" month-end   ║
// ║   (E.cut.pay20). A line is paid on a, b or split "s". Defaults: CUT_DEF      ║
// ║   (config/paydays.json).                                                     ║
// ║ - Ticked (cutOn): paid from the payday. Unticked: comes out of free cash.    ║
// ║   Ticked by default: the NC_BILL groups and installments.                    ║
// ║ - Set-aside fund (E.cut.fund = "bal" | "even" | "off"): all ticked bills go  ║
// ║   into one fund that both paydays top up.                                    ║
// ║ - Direct: the house share to Mom goes straight from the payday.              ║
// ║ - Net Cash (E.cut.nc): an allowance, half from each payday.                  ║
// ║ - Free cash: what is left of a payday after all of that.                     ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ E.cut = {pay5, pay20, nc, svs ("p" by payday size | "h" half each), fund, on ║
// ║ {lineId: ticked}, when {lineId: a|b|s}}                                      ║
// ╚══════════════════════════════════════════════════════════════════════════════╝
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ What's left each payday (#cutoff)                                            │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ cutRows(): every line plus Installments. buildCut() makes the rows once;     │
// │ renderCut() fills them and then redraws the rest of this file: check-ins,    │
// │ fund, bills, weeks and cards.                                                │
// └──────────────────────────────────────────────────────────────────────────────┘
function cutInit() {
  const c = E.cut && typeof E.cut === 'object' ? E.cut : {};
  E.cut = {
    pay5: isFinite(c.pay5) ? +c.pay5 : 39000,
    pay20: isFinite(c.pay20) ? +c.pay20 : 33500,
    nc: isFinite(c.nc) ? +c.nc : 0,
    svs: c.svs === 'h' ? 'h' : 'p',
    fund: ['off', 'even', 'bal'].includes(c.fund) ? c.fund : 'bal',
    when: { ...(c.when || {}) },
    on: c.on && typeof c.on === 'object' ? { ...c.on } : null,
  };
}
cutInit();
const cutRows = () => {
  const o = OPTS.find((x) => x.id === E.opt) || OPTS[0],
    p = plan(o),
    jan = p.sum[0];
  const r = L.map((l) => ({
    id: l.id,
    n: l.id === 'loan' && E.extra ? l.n + ` (+${peso(E.extra)} extra)` : l.n,
    v: LA(l.id),
  }));
  if (jan) r.push({ id: 'inst', n: 'Installments', d: 'January 2027 amount', v: jan });
  return r;
};
const ncBill = (id) => id === 'inst' || NC_BILL.includes((L.find((l) => l.id === id) || {}).g);
const cutOn = (id) => (E.cut.on ? !!E.cut.on[id] : ncBill(id));
const cutWhen = (id) => E.cut.when[id] || CUT_DEF[id] || 's';
function buildCut() {
  $('cutList').innerHTML = cutRows()
    .map(
      (r) =>
        `<div class="crow" data-cr="${r.id}"><input type="checkbox" data-con="${r.id}" aria-label="Pay ${esc(r.n)}"><span class="nm">${esc(r.n)}${r.d ? `<small>${esc(r.d)}</small>` : ''}</span><span class="am" id="ca-${r.id}"></span><div class="seg" role="group" aria-label="Payday for ${esc(r.n)}">${[
          ['a', 'Mid'],
          ['b', 'End'],
          ['s', 'Split'],
        ]
          .map(([k, t]) => `<button type="button" data-cw="${r.id}" data-cwk="${k}">${t}</button>`)
          .join('')}</div></div>`,
    )
    .join('');
}
function renderCut() {
  const rows = cutRows();
  if (rows.length !== $('cutList').children.length) buildCut();
  for (const [id, k] of [
    ['cp5', 'pay5'],
    ['cp20', 'pay20'],
  ]) {
    const e = $(id);
    if (document.activeElement !== e) e.value = E.cut[k];
  }
  const sv = I.save || 0,
    nc = E.cut.nc || 0,
    out = { a: [], b: [] },
    dir = [];
  let tick = 0,
    trk = 0;
  {
    const e = $('cNC');
    if (document.activeElement !== e) e.value = nc;
  }
  for (const r of rows) {
    const on = cutOn(r.id),
      w = cutWhen(r.id),
      row = document.querySelector(`[data-cr="${r.id}"]`);
    if (!row) continue;
    row.classList.toggle('no', !on);
    row.querySelector('input').checked = on;
    $('ca-' + r.id).textContent = peso(r.v);
    for (const b of row.querySelectorAll('button')) b.classList.toggle('on', b.dataset.cwk === w);
    if (!on) {
      trk += r.v || 0;
      continue;
    }
    if (!r.v) continue;
    tick += r.v;
    if (isDir(r.id)) {
      dir.push(r);
      continue;
    }
    if (w === 's') {
      out.a.push([r.n + ' (half)', r.v / 2]);
      out.b.push([r.n + ' (half)', r.v / 2]);
    } else out[w].push([r.n, r.v]);
  }
  {
    const nx = (h) =>
      PD.find((x) => x.h === h && x.d >= new Date(new Date().toDateString())) || PD[h];
    const f = (x) =>
      `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][x.d.getDay()]} ${x.n} next, one working day before the ${x.h ? 'month-end' : '15th'}`;
    $('cD5').textContent = f(nx(0));
    $('cD20').textContent = f(nx(1));
  }
  const res = {},
    fm = fundMode(),
    dt = dir.reduce((t, r) => t + r.v, 0),
    fs = fm === 'off' ? null : fundSplit(tick - dt),
    nb = rows.filter((r) => cutOn(r.id) && r.v && !isDir(r.id)).length;
  for (const r of dir) {
    const w = cutWhen(r.id),
      n = 'House share to Mom, direct';
    if (w === 's') {
      out.a.push([n + ' (half)', r.v / 2]);
      out.b.push([n + ' (half)', r.v / 2]);
    } else out[w].push([n, r.v]);
  }
  $('cutList').classList.toggle('fund', !!fs);
  for (const b of document.querySelectorAll('#cFund button'))
    b.classList.toggle('on', fm === b.dataset.fm);
  $('cFundT').textContent = fs
    ? `Move ${peso(fs[0])} to the set-aside fund mid-month and ${peso(fs[1])} at month-end, then pay all ${nb} ticked bills from it whenever they're due.${dt ? ` The house share to Mom (${peso(dt)} a month) goes to her directly on payday, outside the fund.` : ''} ${fm === 'bal' ? 'The split is set so both paydays leave about the same.' : 'Half from each payday.'}`
    : 'Each bill comes out of the payday you assign it to.';
  for (const [k, pk, el] of [
    ['a', 'pay5', '5'],
    ['b', 'pay20', '20'],
  ]) {
    const svp = sv * svShare(k === 'b' ? 1 : 0),
      pay = E.cut[pk],
      dk2 = out[k].filter((x) => x[0].startsWith('House share')),
      dv = dk2.reduce((a, x) => a + x[1], 0),
      used = fs ? fs[k === 'a' ? 0 : 1] + dv : out[k].reduce((a, x) => a + x[1], 0),
      left = pay - svp - used - nc / 2;
    res[k] = left;
    $('cR' + el).textContent = (left < 0 ? '−' : '') + peso(Math.abs(left));
    $('cLB' + el).classList.toggle('neg', left < 0);
    $('cB' + el).innerHTML =
      `<div class="pdl"><span>Savings, first (${Math.round((svp / (pay || 1)) * 100)}% of this payday)</span><span>−${peso(svp)}</span></div>` +
      (fs
        ? dk2
            .map(
              ([n, v]) => `<div class="pdl"><span>${esc(n)}</span><span>−${peso(v)}</span></div>`,
            )
            .join('') +
          `<div class="pdl"><span>To the set-aside fund</span><span>−${peso(used - dv)}</span></div>`
        : out[k]
            .sort((x, y) => y[1] - x[1])
            .map(
              ([n, v]) => `<div class="pdl"><span>${esc(n)}</span><span>−${peso(v)}</span></div>`,
            )
            .join('') +
          `<div class="pdl"><span>${out[k].length} bill${out[k].length === 1 ? '' : 's'} in all</span><span>−${peso(used)}</span></div>`) +
      `${nc ? `<div class="pdl nc"><span>Net Cash, half</span><span>−${peso(nc / 2)}</span></div>` : ''}`;
  }
  const m = res.a + res.b;
  $('cRm').textContent = (m < 0 ? '−' : '') + peso(Math.abs(m));
  $('cLBm').classList.toggle('neg', m < 0);
  $('cTick').textContent = peso(tick);
  $('cSv').textContent = peso(sv);
  $('cTrk').textContent = peso(trk);
  for (const b of document.querySelectorAll('#cSvs button'))
    b.classList.toggle('on', (E.cut.svs || 'p') === b.dataset.svs);
  $('cTrk').parentNode.classList.toggle('neg', !!nc && trk > nc);
  const lo =
    res.a < res.b
      ? ['mid-month payday', res.a, 'month-end payday', res.b]
      : ['month-end payday', res.b, 'mid-month payday', res.a];
  try {
    renderCk();
  } catch (e) {}
  try {
    renderFund();
  } catch (e) {
    console.error(e);
  }
  try {
    renderBills();
  } catch (e) {
    console.error(e);
  }
  try {
    renderWk();
  } catch (e) {
    console.error(e);
  }
  try {
    renderCC();
  } catch (e) {
    console.error(e);
  }
  $('cWarn').textContent = [
    lo[1] < 0
      ? `The ${lo[0]} can't cover its bills, savings and half of Net Cash: it's ${peso(-lo[1])} short. ${fs ? 'Lower the savings rate or a bill.' : `Move a bill to the ${lo[2]}, or split it.`}`
      : !fs && Math.abs(res.a - res.b) > 3000
        ? `The ${lo[0]} leaves ${peso(lo[3] - lo[1])} less than the ${lo[2]}. Moving a bill to the ${lo[2]} evens them out.`
        : '',
    nc && trk > nc
      ? `The unticked lines plan ${peso(trk)} a month, ${peso(trk - nc)} more than Net Cash. Either lower them or raise Net Cash.`
      : '',
  ]
    .filter(Boolean)
    .join(' ');
}
const cutSave = () => {
  saveE();
  render();
};
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Payday check-ins (#checkin)                                                  │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ E.chk[paydayId] = {r received, s to savings, m to Mom, f to the fund}. A     │
// │ blank box means "as planned". ckPlan() gets the plan per payday from         │
// │ mcData() (08).                                                               │
// └──────────────────────────────────────────────────────────────────────────────┘
if (!E.chk || typeof E.chk !== 'object') E.chk = {};
const ckId = (k) => CK[+k].id;
const ckPl = (P, k) => {
  const x = P[CK[+k].pk],
    c = CK[+k];
  if (!x || !c.pre || !cutOn('inst')) return x;
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Dec 2026 trial paydays                                                     │
  // ├────────────────────────────────────────────────────────────────────────────┤
  // │ They borrow December 2027's plan; swap in the installments actually        │
  // │ running now.                                                               │
  // └────────────────────────────────────────────────────────────────────────────┘
  try {
    const o = OPTS.find((z) => z.id === E.opt) || OPTS[0],
      p = plan(o),
      dec = p.sum[11] || 0,
      now = instNow(),
      w = cutWhen('inst'),
      sh = fundMode() !== 'off' ? 0.5 : w === 's' ? 0.5 : (w === 'a') === (c.h === 0) ? 1 : 0,
      dd = (now - dec) * sh;
    return Math.abs(dd) < 0.01 ? x : { ...x, fund: x.fund + dd, free: x.free - dd };
  } catch (e) {
    return x;
  }
};
function ckPlan() {
  const d = mcData();
  return d.map((m, k) => ({
    inc: m.inc,
    sv: m.seg[2],
    mom: m.dir || 0,
    fund: m.seg[0] + m.seg[1] - (m.dir || 0),
    nc: m.seg[3],
    free: m.inc - m.tot,
  }));
}
function buildCk() {
  const fm = fundMode() !== 'off';
  $('ckList').innerHTML =
    `<div class="ckr h"><span>Payday</span><span style="text-align:right">Received</span><span style="text-align:right">To savings</span><span style="text-align:right">To Mom, house</span><span style="text-align:right">${fm ? 'To set-aside fund' : 'Bills paid'}</span><span style="text-align:right">Free cash</span></div>` +
    CK.map(
      (x, k) =>
        `<div class="ckr" data-ck="${k}"><span class="dt"><b>${x.n}</b><small>${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][x.d.getDay()]} · ${x.h ? 'month-end' : 'mid-month'}${x.pre ? ' · trial' : ''}</small></span>${['r', 's', 'm', 'f'].map((f) => `<span class="pin"><input type="number" inputmode="decimal" step="0.01" min="0" data-ckf="${f}" aria-label="${x.n} ${f === 'r' ? 'received' : f === 's' ? 'to savings' : f === 'm' ? 'house share sent to Mom' : 'to set-aside fund'}"></span>`).join('')}<span class="fc" id="ckF${k}"></span></div>`,
    ).join('');
}
function renderCk() {
  if (!$('ckList').children.length) buildCk();
  {
    const b = $('sh26'),
      after = new Date() >= new Date(2027, 0, 1);
    b.style.display = after ? '' : 'none';
    b.textContent = CK[0] && CK[0].pre ? 'Hide 2026 trial run' : 'Show 2026 trial run';
  }
  const P = ckPlan(),
    today = new Date(new Date().toDateString());
  let nk = CK.findIndex((x) => x.d >= today);
  if (nk < 0) nk = CK.length - 1;
  const tot = { sv: [0, 0], mom: [0, 0], fund: [0, 0], free: [0, 0] },
    cnt = { sv: 0, mom: 0, fund: 0, free: 0 },
    trial = new Date() < new Date(2027, 0, 1);
  let logged = 0,
    nRows = 0;
  CK.forEach((x, k) => {
    const row = document.querySelector(`[data-ck="${k}"]`);
    if (!row) return;
    const a = E.chk[ckId(k)] || {},
      pl = ckPl(P, k);
    row.classList.toggle('now', k === nk);
    row.classList.toggle('past', x.d < today);
    const pv = { r: pl.inc, s: pl.sv, m: pl.mom, f: pl.fund };
    for (const e of row.querySelectorAll('input')) {
      const f = e.dataset.ckf;
      e.placeholder = MFMT(pv[f]);
      if (document.activeElement !== e) e.value = a[f] != null && a[f] !== '' ? a[f] : '';
    }
    const has = ['r', 's', 'm', 'f'].some((f) => a[f] != null && a[f] !== '');
    const r = a.r != null && a.r !== '' ? +a.r : pl.inc,
      sv = a.s != null && a.s !== '' ? +a.s : pl.sv,
      fd = a.f != null && a.f !== '' ? +a.f : pl.fund,
      mo = a.m != null && a.m !== '' ? +a.m : pl.mom,
      free = r - sv - fd - mo - pl.nc,
      diff = free - pl.free;
    {
      const sf = subsFor(k),
        st = sf.list.reduce((s, e) => s + (+e.x.amt || 0), 0),
        el = $('ckS' + k);
      if (el) {
        el.textContent = sf.list.length ? `Subs ${peso(st)}` : '';
        el.title = sf.list.map((e) => e.x.n + ' ' + peso(+e.x.amt || 0)).join('\n');
      }
    }
    $('ckF' + k).innerHTML =
      `${free < 0 ? '−' : ''}${peso(Math.abs(free))}<small class="${has && Math.abs(diff) >= 1 ? (diff < 0 ? 'up' : 'dn') : ''}">${has ? (Math.abs(diff) < 1 ? 'as planned' : (diff < 0 ? '−' : '+') + peso(Math.abs(diff)) + ' vs plan') : 'plan'}</small>`;
    const inS = trial ? !!x.pre : !x.pre;
    if (!inS) return;
    nRows++;
    if (has) logged++;
    const got = (f) => a[f] != null && a[f] !== '';
    // ┌──────────────────────────────────────────────────────────────────────────┐
    // │ Only what was actually typed counts here                                 │
    // └──────────────────────────────────────────────────────────────────────────┘
    if (got('s')) {
      tot.sv[0] += sv;
      tot.sv[1] += pl.sv;
      cnt.sv++;
    }
    if (got('m')) {
      tot.mom[0] += mo;
      tot.mom[1] += pl.mom;
      cnt.mom++;
    }
    if (got('f')) {
      tot.fund[0] += fd;
      tot.fund[1] += pl.fund;
      cnt.fund++;
    }
    if (got('r')) {
      tot.free[0] += free;
      tot.free[1] += pl.free;
      cnt.free++;
    }
  });
  const n = CK[nk],
    pn = ckPl(P, nk),
    fm = fundMode() !== 'off';
  $('ckNext').innerHTML =
    `<div class="big" style="font-size:28px;margin:2px 0 8px">${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][n.d.getDay()]}, ${MNL[n.i]} ${n.day}${n.pre ? ', 2026' : ''}</div><div class="pdl"><span>Expected take-home</span><span>${peso(pn.inc)}</span></div><div class="pdl"><span>Move to savings</span><span>−${peso(pn.sv)}</span></div>${pn.mom ? `<div class="pdl"><span>Send Mom the house share (direct)</span><span>−${peso(pn.mom)}</span></div>` : ''}<div class="pdl"><span>${fm ? 'Move to the set-aside fund' : 'Bills due from this payday'}</span><span>−${peso(pn.fund)}</span></div>${
      fm
        ? (() => {
            const g = saGroups(n.h),
              o = g.filter((x) => x[0] !== 'Bills').reduce((t, x) => t + x[1], 0);
            return g
              .map(
                (x) =>
                  `<div class="pdl ckSub"><span>${x[0]}</span><span>${peso(x[0] === 'Bills' ? Math.max(0, pn.fund - o) : x[1])}</span></div>`,
              )
              .join('');
          })()
        : ''
    }${pn.nc ? `<div class="pdl"><span>Net Cash</span><span>−${peso(pn.nc)}</span></div>` : ''}<div class="pdl tot"><span>Free cash until the next payday</span><span>${peso(pn.free)}</span></div>`;
  {
    const nx = CK[nk + 1],
      pays =
        typeof ccPaysBetween === 'function'
          ? ccPaysBetween(n.d, nx ? nx.d : new Date(n.d.getTime() + 16 * 864e5))
          : [];
    if (pays.length)
      $('ckNext').innerHTML +=
        `<p class="note" style="margin:10px 0 0">Card payments this period: ${pays.map(([c, d]) => `${c.sh === 'UB' ? 'UnionBank' : 'RCBC'} by ${fd(d)}`).join(', ')}. Pay the full statement balance to avoid interest.</p>`;
  }
  const c = (v, p) => {
    const d = v - p;
    return Math.abs(d) < 1
      ? 'on plan'
      : d < 0
        ? `${peso(-d)} behind plan`
        : `${peso(d)} ahead of plan`;
  };
  $('ckSumH').textContent = trial ? 'So far, December trial run' : 'So far in 2027';
  const tile = (k, lbl) =>
    cnt[k]
      ? `<div><b>${peso(tot[k][0])}</b><span>${lbl} · ${c(tot[k][0], tot[k][1])}</span></div>`
      : `<div><b style="color:var(--mute)">–</b><span>${lbl} · nothing logged yet</span></div>`;
  $('ckSum').innerHTML =
    `<div><b>${logged}</b><span>of ${nRows} paydays logged</span></div>` +
    tile('sv', 'moved to savings') +
    tile('mom', 'sent to Mom for the house') +
    tile('fund', fm ? 'put in the set-aside fund' : 'paid in bills') +
    tile('free', 'free cash, from paydays with take-home logged') +
    (cnt.free && cnt.free > Math.min(cnt.sv, cnt.fund, cnt.mom)
      ? '<p class="note" style="grid-column:1/-1;margin:0">Free cash uses the plan for any box you left blank on those paydays.</p>'
      : '');
}

// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Credit cards (#cards)                                                        │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ CCS (config/cards.json): statement around day sd of each month. Due: dueDay, │
// │ dueMonths months later (UB the 28th of the same month, RCBC the 4th of the   │
// │ next, from the Dec 2026 e-statements). c.due(y, m) is built from those       │
// │ below.                                                                       │
// │ ccBy(): pay two working days before the due date.                            │
// │ E.cc = {mode, b: {card: {s statement, u charges since the statement}},       │
// │ acct}. Also tags statement, due and pay days in the weekly calendar.         │
// └──────────────────────────────────────────────────────────────────────────────┘
if (!E.cc || typeof E.cc !== 'object') E.cc = {};
for (const c of CCS) c.due = (y, m) => new Date(y, m + c.dueMonths, c.dueDay);
const ccBy = (d) => prevWork(prevWork(d));
const ccMode = () => (['due', '23', '26'].includes(E.cc.mode) ? E.cc.mode : 'due');
function ccPayDate(c) {
  const m = ccMode();
  return m === 'due' ? ccBy(c.due(2026, 11)) : new Date(2026, 11, +m);
}
function ccTags(d) {
  const t = [],
    dd = d.getDate(),
    same = (a, b) => +a === +b;
  for (const c of CCS) {
    if (dd === c.sd)
      t.push(
        `<span title="${c.n} statement date (can move a day or two around weekends)">${c.sh} stmt</span>`,
      );
    for (const k of [-1, 0]) {
      const du = c.due(d.getFullYear(), d.getMonth() + k);
      if (same(du, d)) t.push(`<span class="due" title="${c.n} payment due">${c.sh} due</span>`);
      const pb = d < new Date(2027, 0, 1) && du < new Date(2027, 0, 15) ? ccPayDate(c) : ccBy(du);
      if (same(pb, d) && !t.some((x) => x.includes(c.sh + ' pay')))
        t.push(`<span class="pay" title="Pay ${c.n} in full">${c.sh} pay</span>`);
    }
  }
  return t.length ? `<div class="cct">${t.join('')}</div>` : '';
}
function ccPaysBetween(a, b) {
  const r = [];
  for (const c of CCS)
    for (let k = -1; k <= 1; k++) {
      const du = c.due(a.getFullYear(), a.getMonth() + k),
        pb = du < new Date(2027, 0, 15) && du > new Date(2026, 11, 1) ? ccPayDate(c) : ccBy(du);
      if (pb >= a && pb < b && !r.some((x) => x[0] === c && +x[1] === +pb)) r.push([c, pb]);
    }
  return r.sort((x, y) => x[1] - y[1]);
}
const fd = (d) =>
  `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]}, ${MN[d.getMonth()]} ${d.getDate()}`;
function ccBuild() {
  $('ccList').innerHTML = CCS.map(
    (c) =>
      `<div class="ccr"><span class="nm"><b>${c.n}</b><small>Statement ${MN[11]} ${c.sd}, due ${fd(c.due(2026, 11))} · <span id="ccPb-${c.id}"></span>${c.id === 'rc' ? '<br>The Dec statement was paid on Dec 12 from MariBank.' : ''}</small></span>${['s', 'u'].map((f) => `<span class="pin"><input type="number" inputmode="decimal" min="0" step="0.01" data-ccf="${c.id}.${f}" placeholder="0" aria-label="${c.n} ${f === 's' ? 'December statement balance still unpaid' : 'charges since the statement'}"></span>`).join('')}</div>`,
  ).join('');
}
function renderCC() {
  if (!$('ccList').children.length) ccBuild();
  const b = E.cc.b || {},
    v = (c, f) => +(b[c] || {})[f] || 0,
    mode = ccMode(),
    today = new Date(new Date().toDateString());
  for (const e of document.querySelectorAll('[data-ccf]')) {
    const [c, f] = e.dataset.ccf.split('.');
    if (document.activeElement !== e) {
      const x = (b[c] || {})[f];
      e.value = x != null && x !== '' ? x : '';
    }
  }
  for (const x of $('ccPay').children) x.classList.toggle('on', x.dataset.ccp === mode);
  const P = Object.fromEntries(CCS.map((c) => [c.id, ccPayDate(c)]));
  for (const c of CCS) $('ccPb-' + c.id).textContent = 'pay ' + fd(P[c.id]);
  $('ccPayN').textContent =
    mode === 'due'
      ? `Each card is paid two working days before it's due, so the money stays in your account earning interest as long as possible while still posting on time. Dec 24 to 27 and Dec 30 to Jan 3 are holidays and weekends, which pulls both dates earlier.`
      : mode === '23'
        ? 'Dec 23 is the last banking day before Christmas, so both payments post that day, ahead of both due dates.'
        : 'Dec 24 to 27 are holidays and a weekend, so a payment made on Dec 26 may only post on Monday, Dec 28. That is UnionBank’s due date. Pay through the bank’s own app or InstaPay to be safe.';
  const ev = [
    [new Date(2026, 11, 9), 'RCBC statement', 'Dec bill is set', ''],
    [new Date(2026, 11, 10), 'UnionBank statement', 'Dec bill is set', ''],
    [new Date(2026, 11, 12), 'RCBC Dec bill paid', 'from MariBank', ''],
    [new Date(2026, 11, 14), 'Payday', 'mid-month, trial run', ''],
    [new Date(2026, 11, 23), 'Time deposit matures', 'rolls over unless you stop it', ''],
  ];
  for (const c of CCS)
    ev.push([
      P[c.id],
      `Pay ${c.sh === 'UB' ? 'UnionBank' : 'RCBC'}`,
      'in full, incl. charges since',
      'pay',
    ]);
  ev.push(
    [new Date(2026, 11, 28), 'UnionBank due', 'Dec statement', 'due'],
    [new Date(2026, 11, 29), 'Payday', 'month-end, trial run', ''],
    [new Date(2027, 0, 4), 'RCBC due', 'Dec statement', 'due'],
    [new Date(2027, 0, 9), 'RCBC statement', 'January bill', ''],
    [new Date(2027, 0, 10), 'UnionBank statement', 'January bill', ''],
  );
  ev.sort((a, c) => a[0] - c[0]);
  $('ccTl').innerHTML = ev
    .map(
      ([d, t, s2, c]) =>
        `<div class="${c}${d < today ? ' past' : ''}"><b>${MN[d.getMonth()]} ${d.getDate()}</b><span><span style="color:var(--ink)">${t}</span><br>${s2}</span></div>`,
    )
    .join('');
  const st = CCS.reduce((t, c) => t + v(c.id, 's'), 0),
    un = CCS.reduce((t, c) => t + v(c.id, 'u'), 0),
    need = st + un;
  const first = new Date(Math.min(...Object.values(P))),
    acct = Math.min(need, Math.max(0, +E.cc.acct || 0)),
    fromSav = Math.max(0, need - acct);
  const rb = E.rcbc || 0,
    pd = first.getDate(),
    days = 31 - pd + 1,
    adb = rb - (fromSav * days) / 31,
    hx = hexV();
  $('ccHd').textContent =
    mode === 'due' ? 'Paying near the due dates' : `Paying both on Dec ${mode}`;
  $('ccSum').innerHTML =
    `<div class="lead"><b>${peso(need)}</b><span>to clear both cards</span></div>` +
    CCS.map(
      (c) =>
        `<div><b>${peso(v(c.id, 's') + v(c.id, 'u'))}</b><span>${c.sh === 'UB' ? 'UnionBank' : 'RCBC'} on ${fd(P[c.id])}</span></div>`,
    ).join('');
  $('ccSrc').innerHTML = need
    ? `<div class="irow"><label for="ccAcct">From your spending account<small>Cash already there by then, after the Dec 14 payday</small></label><span class="pin"><input type="number" id="ccAcct" inputmode="decimal" min="0" step="100" placeholder="0"></span></div>
<div class="pdl"><span>From savings</span><span>${peso(fromSav)}</span></div>
${fromSav ? `<div class="pdl"><span>RCBC savings after</span><span>${peso(rb - fromSav)}</span></div><p class="note">${rb - fromSav < hx ? `That leaves RCBC savings under the ${peso(hx)} Hexagon minimum.` : `Hexagon looks at December's average daily balance. Taking ${peso(fromSav)} out on Dec ${pd} lowers it by about ${peso((fromSav * days) / 31)}, to roughly ${peso(adb)}, so it stays above ${peso(hx)}.`} Your time deposit also matures Dec 23 if you'd rather use that.</p>` : ''}`
    : '<p class="note" style="margin:0">Type the balances on the left to see how much you need and where it comes from.</p>';
  {
    const e = $('ccAcct');
    if (e && document.activeElement !== e) e.value = E.cc.acct || '';
  }
  const mi = E.miniLeft > 0 ? E.mini : 0;
  $('ccJan').innerHTML =
    `Paying the full balance clears what's been billed and charged so far, but not:<br>• <b>Installments not yet billed.</b> The Mac mini keeps billing ${peso(mi)} a month on RCBC through Dec 2027 (unless you pre-terminate it). The last My Family Shield Plus installment lands on the January statement.<br>• <b>Anything charged after you pay.</b> It goes on the January statements (Jan 9 and 10). UnionBank's is due Jan 28 and RCBC's Feb 4. That includes subscriptions like Apple, Spotify and ChatGPT on RCBC.<br>Paying the full statement balance by the due date means no interest, whichever day you pay.`;
}
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset && t.dataset.ccf) {
    const [c, f] = t.dataset.ccf.split('.'),
      b = { ...(E.cc.b || {}) };
    b[c] = { ...(b[c] || {}) };
    if (t.value === '') delete b[c][f];
    else b[c][f] = Math.max(0, +t.value || 0);
    E.cc = { ...E.cc, b };
    saveE();
    renderCC();
    return;
  }
  if (t.id === 'ccAcct') {
    E.cc = { ...E.cc, acct: t.value === '' ? 0 : Math.max(0, +t.value || 0) };
    saveE();
    renderCC();
  }
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('#ccPay button[data-ccp]');
  if (!b) return;
  E.cc = { ...E.cc, mode: b.dataset.ccp };
  saveE();
  renderCC();
  $('wkGrid').innerHTML = '';
  renderWk();
});
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ What the set-aside fund covers (#fundBox)                                    │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Hidden when fund mode is "off". Lists what goes in (bills, installments,     │
// │ subscriptions, sinking pots) and what doesn't.                               │
// └──────────────────────────────────────────────────────────────────────────────┘
function renderFund() {
  const box = $('fundBox');
  if (!box) return;
  const fm = fundMode();
  box.style.display = fm === 'off' ? 'none' : '';
  if (fm === 'off') return;
  const o = OPTS.find((x) => x.id === E.opt) || OPTS[0],
    p = plan(o),
    rows = cutRows();
  const inn = [],
    out = [];
  let mt = 0;
  for (const r of rows) {
    if (!r.v) continue;
    const on = cutOn(r.id);
    if (isDir(r.id)) {
      if (on) out.push(['House share to Mom', 'sent directly on payday', r.v]);
      continue;
    }
    if (!on) continue;
    if (['tech', 'ppl', 'travel', 'style'].includes(r.id)) {
      inn.push([
        { tech: 'Gadgets', ppl: 'Gifts', travel: 'Travel', style: 'Fashion' }[r.id] || r.n,
        'sinking pot, tracked above',
        r.v,
        0,
        'p',
      ]);
      mt += r.v;
      continue;
    }
    if (r.id === 'inst') {
      const mi = p.mini[0],
        mb = p.mb[0];
      if (mi)
        inn.push([
          `Mac mini, RCBC`,
          `${peso(mi)} a month, ${E.miniLeft} payments left, ends ${mlab(Math.round(E.miniLeft) - 1)}`,
          mi,
          0,
          'i',
        ]);
      if (mb)
        inn.push([
          o.n.replace(/, \d+ months$/, '') + ' MacBook Air',
          `${o.term} months at 0%, ${mlab(p.st)} to ${mlab(p.st + o.term - 1)}`,
          mb,
          0,
          'i',
        ]);
      for (const x of E.lp)
        if (x.left > 0)
          inn.push([
            `${x.n} life plan, ${x.who}`,
            `${peso(x.amt)} a month, ${x.left} payments left, last one ${mlab(x.left - 1)}`,
            x.amt,
            0,
            'i',
          ]);
      mt += r.v;
      continue;
    }
    inn.push([
      r.n,
      r.id === 'subs' ? `${SUBS.filter((x) => !x.off).length} items, listed below` : '',
      r.v,
      0,
      r.id === 'subs' ? 's' : 'b',
    ]);
    mt += r.v;
  }
  if (o.cash && o.price)
    out.push([o.n, 'paid in cash in January, from the mid-month payday', o.price]);
  out.push(['Savings', 'moved first, every payday', I.save || 0]);
  {
    const un = rows.filter((r) => !cutOn(r.id) && r.v).reduce((t, r) => t + r.v, 0);
    out.push(['Food, Grab, shopping and other unticked lines', 'paid from free cash', un]);
  }
  out.push([
    'Card spending',
    'the rest of each card bill: everyday purchases, paid from free cash',
    null,
  ]);
  const f = fundSplit(mt - 0);
  $('fbT').textContent =
    `Everything below is paid out of one fund: bills, installments, subscriptions and the sinking pots. You top it up with ${peso(f[0])} mid-month and ${peso(f[1])} at month-end (January amounts), then pay each bill from it when it's due. When you pay a card bill, only the installment and subscription parts come from the fund.`;
  $('fbInT').textContent = peso(mt) + ' a month';
  const R = ([n, d, v, sub], cls = '') =>
    `<div class="fbr${sub ? ' sub' : ''}${cls}"><span>${esc(n)}${d ? `<small>${esc(d)}</small>` : ''}</span><span>${v == null ? '' : peso(v)}</span></div>`;
  $('fbIn').innerHTML = [
    ['b', 'Bills'],
    ['i', 'Installments', 'January amounts; changes as each one ends'],
    ['s', 'Subscriptions'],
    ['p', 'Sinking pots'],
  ]
    .map(([k, n, d]) => {
      const xs = inn.filter((x) => x[4] === k);
      if (!xs.length) return '';
      return (
        R([n, k === 's' ? xs[0][1] : d || '', xs.reduce((t, x) => t + (x[2] || 0), 0), 0], ' grp') +
        (k === 's' ? '' : xs.map((x) => R([x[0], x[1], x[2], 1])).join(''))
      );
    })
    .join('');
  $('fbOut').innerHTML = out.map((x) => R(x, ' out')).join('');
  const d = mcData();
  $('fbM').innerHTML = MN.map((m, i) => {
    const a = d[i * 2],
      b = d[i * 2 + 1],
      fa = a.seg[0] + a.seg[1] - (a.dir || 0),
      fb = b.seg[0] + b.seg[1] - (b.dir || 0);
    return `<div><b>${m}</b>${peso(fa)} · ${peso(fb)}</div>`;
  }).join('');
}
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Bills checklist, per month                                                   │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ E.paid["YYYY-MM"][itemId] = true. Split bills get a tick per payday          │
// │ (itemId.a / itemId.b).                                                       │
// └──────────────────────────────────────────────────────────────────────────────┘
if (!E.paid || typeof E.paid !== 'object') E.paid = {};
let blM = null;
function blItems(y, m) {
  const rows = cutRows().filter(
      (r) => cutOn(r.id) && r.v && !['tech', 'ppl', 'travel', 'style'].includes(r.id),
    ),
    it = [];
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Utilities split by account                                                 │
  // ├────────────────────────────────────────────────────────────────────────────┤
  // │ Meralco by each meter's share of usage (Room B ~124, Ground Floor ~118, 2A │
  // │ ~82 kWh a month); water evenly.                                            │
  // └────────────────────────────────────────────────────────────────────────────┘
  const SUB = {
    elec: [
      ['rb', 'Room B', 124],
      ['gf', 'Ground Floor', 118],
      ['2a', '2A', 82],
    ],
    water: [
      ['7124', 'Account ···7124', 1],
      ['7099', 'Account ···7099', 1],
      ['1343', 'Account ···1343', 1],
    ],
  };
  for (const r of rows) {
    const w = cutWhen(r.id),
      dir = isDir(r.id);
    if (r.id === 'inst') {
      const o = OPTS.find((x) => x.id === E.opt) || OPTS[0],
        pp = plan(o),
        ix = (y - 2027) * 12 + m,
        mi = ix < 0 ? (E.miniLeft > 0 ? E.mini : 0) : pp.mini[ix] || 0,
        mb = ix < 0 ? 0 : pp.mb[ix] || 0,
        lps = E.lp.filter((x) => (ix < 0 ? x.left > 0 : ix < x.left)),
        parts = w === 's' ? ['a', 'b'] : [w];
      if (!mi && !mb && !lps.length) continue;
      it.push({
        grp: true,
        n: 'Installments',
        d: 'paid from the set-aside fund; Mac ones are inside the card bills',
        v: mi + mb + lps.reduce((t, x) => t + x.amt, 0),
        parts: [],
      });
      if (mi) it.push({ sub: true, id: 'inst-mini', n: 'Mac mini, RCBC', v: mi, parts });
      if (mb)
        it.push({
          sub: true,
          id: 'inst-mb',
          n: o.n.replace(/, \d+ months$/, '') + ' MacBook Air',
          v: mb,
          parts,
        });
      for (const x of lps)
        it.push({
          sub: true,
          id: 'inst-lp-' + x.id,
          n: `${x.n} life plan, ${x.who}`,
          d: `St. Peter ${x.no} · covers the ${MN[(m + 1) % 12]} ${x.day} due date`,
          v: x.amt,
          parts: [''],
        });
      continue;
    }
    if (r.id === 'subs') {
      const act = SUBS.filter((x) => subOn(x, y, m));
      if (!act.length) continue;
      it.push({
        grp: true,
        n: 'Subscriptions',
        d: 'auto-charged on your cards · tick when you see each charge',
        v: act.reduce((t, x) => t + (+x.amt || 0), 0),
        parts: [],
      });
      const td = new Date(new Date().toDateString());
      for (const x of act) {
        const r = subRoute(x, y, m);
        const dd = r ? (r.ch - td) / 864e5 : 99;
        it.push({
          sub: true,
          id: 'sub-' + x.id,
          n: x.n + (x.cancel ? ' · cancelling' : ''),
          d: r ? r.txt : [x.card, 'no charge day yet'].filter(Boolean).join(' · '),
          v: +x.amt || 0,
          parts: [''],
          soon: dd >= 0 && dd <= 7,
          ord: r ? r.ch.getDate() : 99,
        });
      }
      continue;
    }
    if (SUB[r.id]) {
      const t = SUB[r.id].reduce((a, x) => a + x[2], 0);
      it.push({
        grp: true,
        n: r.n,
        d:
          r.id === 'elec'
            ? `${SUB[r.id].length} meters · planned by each one's usage`
            : `${SUB[r.id].length} accounts · planned evenly`,
        v: r.v,
        parts: [],
      });
      for (const [k, n, q] of SUB[r.id])
        it.push({
          sub: true,
          id: r.id + '-' + k,
          n,
          v: (r.v * q) / t,
          parts: w === 's' ? ['a', 'b'] : [w],
        });
      continue;
    }
    it.push({
      id: r.id,
      n: dir ? 'House share to Mom' : r.n,
      d: dir ? 'direct transfer on payday' : r.id === 'inst' ? 'card installments' : '',
      v: r.v,
      parts: w === 's' ? ['a', 'b'] : [w],
    });
  }
  for (const c of CCS) {
    const du = c.due(y, m),
      pb = y === 2026 && m === 11 ? ccPayDate(c) : ccBy(du);
    it.push({
      id: 'cc-' + c.id,
      n: (c.sh === 'UB' ? 'UnionBank' : 'RCBC') + ' card bill',
      d: `${MN[m]} ${c.sd} statement · due ${MN[du.getMonth()]} ${du.getDate()} · pay by ${MN[pb.getMonth()]} ${pb.getDate()}`,
      v: null,
      parts: [''],
    });
  }
  return it;
}
function renderBills() {
  const today = new Date();
  if (!blM) {
    const n = CK.find((x) => x.d >= new Date(today.toDateString())) || CK[0];
    blM = [n.d.getFullYear(), n.d.getMonth()];
  }
  const [y, m] = blM,
    key = y + '-' + String(m + 1).padStart(2, '0'),
    pd = E.paid[key] || {},
    it = blItems(y, m);
  $('blMon').textContent = `${MN[m]} ${y}`;
  $('blPrev').disabled = y === 2026 && m <= 11;
  $('blNext').disabled = y === 2027 && m >= 11;
  const lab = { a: 'Mid', b: 'End', '': 'Paid' };
  let tot = 0,
    done = 0,
    vd = 0,
    vt = 0;
  const gst = {};
  {
    let g = null;
    for (const x of it) {
      if (x.grp) {
        g = x;
        g.kd = 0;
        g.kt = 0;
      } else if (x.sub && g) {
        const o = x.parts.map((p) => !!pd[x.id + (p ? '.' + p : '')]);
        g.kt += o.length;
        g.kd += o.filter(Boolean).length;
      } else g = null;
    }
  }
  $('blList').innerHTML = it
    .map((x) => {
      if (x.grp)
        return `<div class="blr blg${x.kt && x.kd === x.kt ? ' done' : ''}"><span class="nm">${esc(x.n)}<small>${esc(x.d)}</small></span><span class="am">${peso(x.v)}</span><span class="blc">${x.kd} of ${x.kt}</span></div>`;
      const ok = x.parts.map((p) => !!pd[x.id + (p ? '.' + p : '')]);
      tot += ok.length;
      done += ok.filter(Boolean).length;
      if (x.v) {
        vt += x.v;
        vd += (x.v * ok.filter(Boolean).length) / ok.length;
      }
      return `<div class="blr${x.sub ? ' sub' : ''}${ok.every(Boolean) ? ' done' : ''}${x.soon && !ok.every(Boolean) ? ' soon' : ''}"><span class="nm">${esc(x.n)}${x.d ? `<small>${esc(x.d)}</small>` : ''}</span>${x.v ? `<span class="am">${peso(x.v)}</span>` : ''}${x.parts.map((p, i) => `<label title="${x.parts.length > 1 ? (p === 'a' ? 'Half from the mid-month payday' : 'Half from the month-end payday') : 'Paid this month'}"><input type="checkbox" data-bl="${key}|${x.id}${p ? '.' + p : ''}"${ok[i] ? ' checked' : ''}>${x.parts.length > 1 ? lab[p] : ''}</label>`).join('')}</div>`;
    })
    .join('');
  $('blBarIn').style.width = (tot ? (done / tot) * 100 : 0) + '%';
  $('blSum').textContent =
    done === tot && tot
      ? `All ${tot} done for ${MN[m]}.`
      : `${done} of ${tot} done · ${peso(vt - vd)} of the planned bills still to pay this month. Split bills get a tick for each payday.`;
}
document.addEventListener('change', (e) => {
  const t = e.target;
  if (!t.dataset || !t.dataset.bl) return;
  const [k, id] = t.dataset.bl.split('|'),
    o = { ...(E.paid[k] || {}) };
  if (t.checked) o[id] = true;
  else delete o[id];
  E.paid = { ...E.paid, [k]: o };
  saveE();
  renderBills();
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('#blPrev,#blNext');
  if (!b) return;
  let [y, m] = blM;
  m += b.id === 'blNext' ? 1 : -1;
  if (m < 0) {
    m = 11;
    y--;
  }
  if (m > 11) {
    m = 0;
    y++;
  }
  blM = [y, m];
  renderBills();
});
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Free cash, week by week (#week)                                              │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ E.spend["YYYY-MM-DD"] = what was spent that day from free cash (typed, or    │
// │ the total of the logged items in 09).                                        │
// │ Free cash = received - savings - Mom - fund - half of Net Cash, spread       │
// │ evenly over the days until the next payday. Overspending in one week comes   │
// │ out of the next.                                                             │
// │ wkP: which payday period is shown (an index into CK).                        │
// └──────────────────────────────────────────────────────────────────────────────┘
if (!E.spend || typeof E.spend !== 'object') E.spend = {};
const dk = (d) =>
  d.getFullYear() +
  '-' +
  String(d.getMonth() + 1).padStart(2, '0') +
  '-' +
  String(d.getDate()).padStart(2, '0');
let wkP = null;
function wkPeriod(k) {
  const a = CK[k].d,
    b = k < CK.length - 1 ? CK[k + 1].d : new Date(2028, 0, 14);
  const days = [];
  for (let d = new Date(a); d < b; d.setDate(d.getDate() + 1)) days.push(new Date(d));
  return days;
}
function instNote(x) {
  try {
    if (!cutOn('inst') || x.pre) return '';
    const P = PD[x.pk];
    if (!P || P.i === 0) return '';
    const o = OPTS.find((z) => z.id === E.opt) || OPTS[0],
      p = plan(o),
      v = (i) => p.sum[i] || 0,
      d = v(P.i) - v(P.i - 1);
    if (Math.abs(d) < 1) return '';
    return `<span class="wkinst ${d < 0 ? 'up' : 'dn'}">${d < 0 ? `${peso(-d)} a month freed up: an installment ended last month` : `${peso(d)} a month more in installments from this month`}</span>`;
  } catch (e) {
    return '';
  }
}
function renderWk() {
  const today = new Date(new Date().toDateString());
  if (wkP === null) {
    wkP = CK.findIndex((x, k) => x.d <= today && (k === CK.length - 1 || CK[k + 1].d > today));
    if (wkP < 0) wkP = 0;
  }
  const P = ckPlan(),
    a = E.chk[ckId(wkP)] || {},
    pl = ckPl(P, wkP),
    num = (v) => v != null && v !== '';
  const free =
    (num(a.r) ? +a.r : pl.inc) -
    (num(a.s) ? +a.s : pl.sv) -
    (num(a.m) ? +a.m : pl.mom) -
    (num(a.f) ? +a.f : pl.fund) -
    pl.nc;
  const days = wkPeriod(wkP),
    per = free / days.length,
    x = CK[wkP],
    nx = CK[wkP + 1];
  $('wkTitle').textContent =
    `${x.n} to ${nx ? MN[nx.d.getMonth()] + ' ' + (nx.d.getDate() - 1 > 0 ? nx.d.getDate() - 1 : nx.d.getDate()) : 'Jan 13'}`;
  $('wkSub').innerHTML =
    `${days.length} days · ${peso(free)} free cash · about ${peso(per * 7)} a week` + instNote(x);
  $('wkPrev').disabled = wkP === 0;
  $('wkNext').disabled = wkP === CK.length - 1;
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Group into Mon-Sun weeks                                                   │
  // └────────────────────────────────────────────────────────────────────────────┘
  const weeks = [];
  for (const d of days) {
    const w = (d.getDay() + 6) % 7;
    if (!weeks.length || w === 0) weeks.push(Array(7).fill(null));
    weeks[weeks.length - 1][w] = d;
  }
  let carry = 0,
    spentAll = 0,
    budToDate = 0;
  const rows = [];
  for (const wk of weeks) {
    const ds = wk.filter(Boolean),
      bud = per * ds.length,
      sp = ds.reduce((t, d) => t + (+E.spend[dk(d)] || 0), 0),
      avail = bud + Math.min(0, carry),
      left = avail - sp;
    for (const d of ds) {
      spentAll += +E.spend[dk(d)] || 0;
      if (d <= today) budToDate += per;
    }
    rows.push(
      `<div class="wkrow">${wk
        .map((d) => {
          if (!d) return '<div class="wkd off"></div>';
          const k = dk(d),
            v = E.spend[k];
          return `<div class="wkd${+d === +today ? ' today' : ''}"><span class="dn2">${d.getDate() === 1 || +d === +days[0] ? MN[d.getMonth()] + ' ' : ''}${d.getDate()}${+d === +x.d ? '<i>Payday</i>' : ''}</span>${ccTags(d)}<span class="pin"><input type="number" inputmode="decimal" min="0" step="1" data-sp="${k}" placeholder="0" value="${v != null ? v : ''}" aria-label="Spent on ${MN[d.getMonth()]} ${d.getDate()}"></span></div>`;
        })
        .join(
          '',
        )}<div class="wks${left < 0 ? ' neg' : ''}"><b>${left < 0 ? '−' : ''}${peso(Math.abs(left))}</b>left of ${peso(avail)} this week${carry <= -1 ? ` (${peso(-carry)} less after last week's overspend)` : ''}</div></div>`,
    );
    carry = left;
  }
  if (
    !document.activeElement ||
    !document.activeElement.dataset ||
    !document.activeElement.dataset.sp
  )
    $('wkGrid').innerHTML = rows.join('');
  else {
    const ws = document.querySelectorAll('#wkGrid .wks');
    const tmp = document.createElement('div');
    tmp.innerHTML = rows.join('');
    tmp.querySelectorAll('.wks').forEach((n, i) => {
      if (ws[i]) {
        ws[i].className = n.className;
        ws[i].innerHTML = n.innerHTML;
      }
    });
  }
  const left = free - spentAll,
    inP = today >= days[0] && today <= days[days.length - 1];
  $('wkSum').innerHTML =
    `<div class="lead${left < 0 ? ' neg' : ''}"><b>${left < 0 ? '−' : ''}${peso(Math.abs(left))}</b><span>left until ${nx ? nx.n : 'the next payday'}</span></div><div><b>${peso(spentAll)}</b><span>spent so far</span></div><div><b>${peso(per)}</b><span>a day on average</span></div>`;
  $('wkBarS').style.width = Math.min(100, free > 0 ? (spentAll / free) * 100 : 0) + '%';
  $('wkBarT').style.left = Math.min(100, free > 0 && inP ? (budToDate / free) * 100 : 0) + '%';
  $('wkBarT').style.display = inP ? '' : 'none';
  $('wkNote').textContent = inP
    ? spentAll > budToDate
      ? `You're ${peso(spentAll - budToDate)} ahead of the even pace for today. The line marks where you'd be at an even pace.`
      : `You're ${peso(budToDate - spentAll)} under the even pace for today. The line marks where you'd be at an even pace.`
    : 'Free cash comes from the payday check-in when you log one, otherwise from the plan.';
}
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Inputs for this file                                                         │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Week arrows, day amounts, check-in boxes, tick boxes, a/b/split buttons,     │
// │ fund mode, savings split, pay amounts and Net Cash.                          │
// └──────────────────────────────────────────────────────────────────────────────┘
document.addEventListener('click', (e) => {
  const b = e.target.closest('#wkPrev,#wkNext');
  if (!b) return;
  wkP = Math.max(0, Math.min(CK.length - 1, wkP + (b.id === 'wkNext' ? 1 : -1)));
  $('wkGrid').innerHTML = '';
  renderWk();
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (!t.dataset || !t.dataset.sp) return;
  const o = { ...E.spend };
  if (t.value === '') delete o[t.dataset.sp];
  else o[t.dataset.sp] = Math.max(0, +t.value || 0);
  E.spend = o;
  saveE();
  renderWk();
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (!t.dataset || !t.dataset.ckf) return;
  const k = t.closest('[data-ck]').dataset.ck,
    id = ckId(k),
    f = t.dataset.ckf,
    o = { ...(E.chk[id] || {}) };
  if (t.value === '') delete o[f];
  else o[f] = Math.max(0, +t.value || 0);
  E.chk = { ...E.chk, [id]: o };
  saveE();
  renderCk();
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset && t.dataset.con) {
    if (!E.cut.on) {
      const m = {};
      for (const r of cutRows()) m[r.id] = cutOn(r.id);
      E.cut.on = m;
    }
    E.cut.on = { ...E.cut.on, [t.dataset.con]: t.checked };
    cutSave();
  }
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-cw]');
  if (b) {
    E.cut.when = { ...E.cut.when, [b.dataset.cw]: b.dataset.cwk };
    cutSave();
    return;
  }
  const q = e.target.closest('button[data-cq]');
  if (q) {
    const on = {};
    for (const r of cutRows())
      on[r.id] = q.dataset.cq === 'all' ? true : q.dataset.cq === 'none' ? false : ncBill(r.id);
    E.cut.on = on;
    cutSave();
  }
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('#cFund button[data-fm]');
  if (b) {
    E.cut.fund = b.dataset.fm;
    cutSave();
  }
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('#cSvs button[data-svs]');
  if (b) {
    E.cut.svs = b.dataset.svs;
    cutSave();
  }
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'cNC') {
    E.cut.nc = Math.max(0, +t.value || 0);
    cutSave();
    return;
  }
  if (t.id === 'cp5' || t.id === 'cp20') {
    E.cut[t.id === 'cp5' ? 'pay5' : 'pay20'] = Math.max(0, +t.value || 0);
    cutSave();
  }
});
buildCut();
