// ╔══════════════════════════════════════════════════════════════════════════════╗
// ║ 02 · Income and Pay yourself first                                           ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ Views: Money > Income (#money), Savings > Pay yourself first (#pyf, moved    ║
// ║ into #save by app-shell.js)                                                  ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ Defines:                                                                     ║
// ║ - I: income settings. pay (take-home a month), thir (13th month, November),  ║
// ║   bonus and allow (uniform allowance, both September), save (moved to        ║
// ║   savings each month), and thirOn / bonusOn / allowOn switches. Starts from  ║
// ║   I0 (data/defaults/income.json); saved in localStorage (IKEY) and in        ║
// ║   plan/main.                                                                 ║
// ║ - yr: the year History (03) shows.                                           ║
// ║ - incMonths(), instMonths(): money in, and installments, per month of 2027   ║
// ║ - renderInc(): called by render(). bars(): bar-list helper.                  ║
// ╚══════════════════════════════════════════════════════════════════════════════╝
let yr = '2026';
let I = { ...I0 };
try {
  const s = JSON.parse(localStorage.getItem(IKEY) || 'null');
  if (s) for (const k in I0) if (k in s) I[k] = typeof I0[k] === 'boolean' ? !!s[k] : +s[k] || 0;
} catch (e) {}
$('cfM').innerHTML = MO.map((m) => `<span>${m}</span>`).join('');
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Money in                                                                     │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ renderInc(tot): fills the Income section. Year totals, what is left after    │
// │ savings and bills, savings rate, and the month-by-month left-over bars.      │
// └──────────────────────────────────────────────────────────────────────────────┘
function incMonths() {
  return MN.map(
    (_, i) =>
      I.pay +
      (i === 10 && I.thirOn ? I.thir : 0) +
      (i === 8 && I.bonusOn ? I.bonus : 0) +
      (i === 8 && I.allowOn ? I.allow : 0),
  );
}
function renderInc(tot) {
  for (const k of ['pay', 'thir', 'bonus', 'allow']) {
    const e = $('i' + k[0].toUpperCase() + k.slice(1));
    if (document.activeElement !== e) e.value = I[k];
  }
  for (const k of ['thir', 'bonus', 'allow']) {
    const on = I[k + 'On'];
    $('i' + k[0].toUpperCase() + k.slice(1) + 'On').checked = on;
    $('i' + k[0].toUpperCase() + k.slice(1)).disabled = !on;
  }
  const inst = instMonths(),
    ia = inst.reduce((a, b) => a + b, 0) / 12;
  const sv = I.save || 0,
    m = incMonths(),
    inc = m.reduce((a, b) => a + b, 0),
    sp = tot * 12 + ia * 12,
    left = inc - sp - sv * 12;
  $('rInc').textContent = peso(inc);
  $('rSpend').textContent = peso(sp);
  $('rLeft').textContent = (left < 0 ? '−' : '') + peso(Math.abs(left));
  $('rLeftL').textContent =
    left >= 0
      ? 'left over in 2027 after savings and bills'
      : 'short in 2027 after savings and bills';
  $('rLeadBox').classList.toggle('neg', left < 0);
  $('rRate').textContent = inc ? Math.round(((sv * 12) / inc) * 100) + '%' : '–';
  const nm = I.pay - tot - sv - ia;
  $('rMonth').textContent = (nm < 0 ? '−' : '') + peso(Math.abs(nm));
  $('fLeft').textContent = peso(sv);
  renderPyf(tot);
  const lo = m.map((v, i) => v - tot - sv - inst[i]),
    mx = Math.max(...lo.map(Math.abs), 1);
  $('cfH').innerHTML = lo
    .map(
      (v, i) =>
        `<div class="${v < 0 ? 'neg' : ''}" style="height:${(Math.abs(v) / mx) * 100}%" title="${MN[i]}: ${peso(v)} left"></div>`,
    )
    .join('');
}
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Helpers                                                                      │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ instMonths(): installments per month of 2027 for the chosen laptop option    │
// │ (plan() and OPTS are in 04).                                                 │
// └──────────────────────────────────────────────────────────────────────────────┘
function saveI() {
  try {
    localStorage.setItem(IKEY, JSON.stringify(I));
  } catch (e) {}
}
const r500 = (v) => Math.round(v / 500) * 500;
function instMonths() {
  try {
    const o = OPTS.find((x) => x.id === E.opt) || OPTS[0],
      p = plan(o);
    return p.sum.slice(0, 12);
  } catch (e) {
    return Array(12).fill(0);
  }
}
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Pay yourself first                                                           │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Saving slider and % presets, monthly budget after saving, and the savings    │
// │ buckets. Savings fill the buckets in order: Hexagon minimum, then emergency  │
// │ fund, then sinking fund, then long-term. Shows now and Dec 31, 2027.         │
// │ If bills don't fit, bWarn lists the biggest ticked lines that are not fixed. │
// └──────────────────────────────────────────────────────────────────────────────┘
function renderPyf(tot0) {
  const inst = instMonths(),
    ia = inst.reduce((a, b) => a + b, 0) / 12,
    pk = Math.max(...inst),
    tot = tot0 + ia;
  const sv = I.save || 0,
    budget = I.pay - sv,
    gap = budget - tot;
  const s = $('sv');
  if (+s.value !== sv) s.value = sv;
  $('svV').textContent = peso(sv);
  $('svP').innerHTML = [10, 15, 20, 30]
    .map((p) => {
      const v = r500((I.pay * p) / 100);
      return `<button type="button" data-sv="${v}" class="${v === sv ? 'on' : ''}">${p}%<small>${peso(v)}</small></button>`;
    })
    .join('');
  $('svT').textContent = sv
    ? `${peso(sv * svShare(0))} mid-month and ${peso(sv * svShare(1))} at month-end · ${Math.round((sv / (I.pay || 1)) * 100)}% of take-home. Many people aim for at least 20%.`
    : 'Nothing set aside. Pick an amount to save before spending.';
  $('bBudget').textContent = peso(budget);
  $('bPlan').textContent = peso(tot);
  $('bGap').textContent = peso(Math.abs(gap));
  $('bGapL').textContent =
    gap >= 0
      ? 'left each month after savings and bills'
      : 'short each month after savings and bills';
  $('bLeadBox').classList.toggle('neg', gap < 0);
  $('bYear').textContent = peso(sv * 12);
  {
    const st = (E.rcbc || 0) + (E.td || 0) + (E.own || 0);
    $('bNet').textContent = peso(st + sv * 12);
    $('bNetL').textContent =
      `in savings on Dec 31, 2027: ${peso(st)} you have now plus ${peso(sv * 12)} from paydays, before interest`;
  }
  let et = 0;
  for (const l of L) if (E.ess && E.ess[l.id]) et += S[l.id];
  const target = efTarget(),
    have = E.rcbc + E.td + E.own,
    need = Math.max(0, target - Math.max(0, have - hexV()));
  {
    const hex = hexV(),
      sfT = isFinite(E.sfT)
        ? +E.sfT
        : 12 * L.filter((l) => l.g === 'plan').reduce((a, l) => a + S[l.id], 0),
      efT = target;
    for (const [id, v] of [
      ['bkHex', hex],
      ['bkSf', sfT],
    ]) {
      const e = $(id);
      if (document.activeElement !== e) e.value = Math.round(v);
    }
    const fill = (amt, b) => {
      const t = [hex, efT, sfT, Infinity];
      for (let i = 0; i < 4 && amt > 0; i++) {
        const add = Math.min(amt, Math.max(0, t[i] - b[i]));
        b[i] += add;
        amt -= add;
      }
      return b;
    };
    const st = fill(have, [0, 0, 0, 0]),
      en = fill(sv * 12, [...st]);
    let full = -1;
    {
      let b = [...st];
      for (let m = 0; m < 12; m++) {
        b = fill(sv, b);
        if (full < 0 && b[1] >= efT && b[2] >= sfT) full = m;
      }
    }
    const BK = [
      {
        n: 'Hexagon minimum',
        c: 'light-dark(#a3a29b,#6b6a64)',
        d: `Locked: the ${peso(hex)} RCBC needs you to keep for Hexagon. Not counted as emergency money.`,
      },
      {
        n: 'Emergency fund',
        c: 'var(--s1)',
        d: `Target ${peso(efT)}: the next 6 months of essentials and installments, on top of the Hexagon minimum. Don't spend it.`,
      },
      {
        n: 'Sinking fund',
        c: 'var(--s4)',
        d: `Target ${peso(sfT)} a year for known big costs: gadgets, travel, gifts, insurance renewals. Spend from it when they come up.`,
      },
      {
        n: 'Long-term',
        c: 'var(--s3)',
        d: "Everything past the first two. Money you won't need for years.",
      },
    ];
    const tot = en[0] + en[1] + en[2] + en[3] || 1;
    $('bkBar').innerHTML = BK.map((b, i) =>
      en[i]
        ? `<div style="width:${(en[i] / tot) * 100}%;background:${b.c}" title="${b.n} ${peso(en[i])}"></div>`
        : '',
    ).join('');
    $('bkList').innerHTML =
      BK.map(
        (b, i) =>
          `<div class="bkr"><i style="background:${b.c}"></i><span>${b.n}<small>${esc(b.d)}</small></span><span class="n">${peso(st[i])}<small>now</small></span><span class="n"><b>${peso(en[i])}</b><small>Dec 31, 2027</small></span></div>`,
      ).join('') +
      `<p class="note">Where it sits now: RCBC savings ${peso(E.rcbc)} (the Hexagon minimum is part of this), RCBC time deposit ${peso(E.td)} <span class="tdtag">slightly illiquid</span> (30-day via Pulz, 4% gross, rolls over; next maturity ${tdLbl()}), OwnBank ${peso(E.own)}.</p><p class="note">${st[1] >= efT ? 'Your emergency fund is already full from what you have now, so all payday savings go to the next buckets.' : `Payday savings top up the emergency fund first${full >= 0 ? `, and both funds are full by the end of ${MN[full]}` : ''}.`} Sinking fund spending isn't subtracted here.</p>`;
  }
  if (!need) {
    $('bEf').textContent = 'Reached';
    $('bEfL').textContent = `emergency fund target of ${peso(target)} is already covered`;
  } else if (sv) {
    const mo = Math.ceil(need / sv);
    $('bEf').textContent = mo + (mo === 1 ? ' month' : ' months');
    $('bEfL').textContent = `to close the ${peso(need)} emergency fund gap`;
  } else {
    $('bEf').textContent = 'Never';
    $('bEfL').textContent = 'to reach your emergency fund target';
  }
  $('bPlanL').textContent = ia
    ? `bills a month, including ${peso(ia)} of installments on average (peak ${peso(pk)})`
    : 'bills a month';
  if (gap < 0) {
    const flex = L.filter(
      (l) =>
        !['loan', 'net', 'elec', 'water', 'mob'].includes(l.id) &&
        (typeof cutOn !== 'function' || cutOn(l.id)),
    )
      .sort((a, b) => S[b.id] - S[a.id])
      .slice(0, 4);
    $('bWarn').textContent =
      `Bills need ${peso(-gap)} less a month to fit. Biggest ticked lines that aren't fixed: ` +
      flex.map((l) => `${l.n} ${peso(S[l.id])}`).join(', ') +
      '.';
  } else $('bWarn').textContent = '';
}
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Inputs                                                                       │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Each one: update I or E, save, render().                                     │
// └──────────────────────────────────────────────────────────────────────────────┘
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'bkHex' || t.id === 'bkSf') {
    E[t.id === 'bkHex' ? 'hex' : 'sfT'] = Math.max(0, +t.value || 0);
    saveE();
    render();
    return;
  }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'sv') {
    I.save = Math.max(0, +e.target.value || 0);
    saveI();
    render();
  }
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-sv]');
  if (b) {
    I.save = +b.dataset.sv;
    saveI();
    render();
  }
});
document.addEventListener('input', (e) => {
  const t = e.target,
    map = { iPay: 'pay', iThir: 'thir', iBonus: 'bonus', iAllow: 'allow' };
  if (map[t.id]) {
    I[map[t.id]] = Math.max(0, +t.value || 0);
    saveI();
    render();
  }
});
document.addEventListener('change', (e) => {
  const t = e.target,
    map = { iThirOn: 'thirOn', iBonusOn: 'bonusOn', iAllowOn: 'allowOn' };
  if (map[t.id]) {
    I[map[t.id]] = t.checked;
    saveI();
    render();
  }
});

// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Shared with History (03) and the cash log (05)                               │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ bars(rows, highlight): a simple horizontal bar list, [[label, value], ...].  │
// └──────────────────────────────────────────────────────────────────────────────┘
$('hMonL').innerHTML = MO.map((m) => `<span>${m}</span>`).join('');
const bars = (rows, hl) => {
  const mx = Math.max(...rows.map((r) => r[1]));
  return rows
    .map(
      ([k, v]) =>
        `<div class="hb${hl && hl(k) ? ' hl' : ''}"><span class="k" title="${k}">${k}</span><div class="t"><div style="width:${(v / mx) * 100}%"></div></div><span class="v">${peso(v)}</span></div>`,
    )
    .join('');
};
