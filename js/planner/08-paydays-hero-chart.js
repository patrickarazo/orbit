// ╔══════════════════════════════════════════════════════════════════════════════╗
// ║ 08 · Payday dates, payday chart, first render                                ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ View: Money > 2027 plan, the "2027 payday by payday" chart (#mc)             ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ Defines:                                                                     ║
// ║ - PD: the 24 paydays of 2027, {i month, h 0 mid / 1 end, d Date, day, n "Jan ║
// ║   14"}                                                                       ║
// ║ - CK: the paydays check-ins and Free cash use. That is PD, plus the two Dec  ║
// ║   2026 trial paydays when they are shown (localStorage "show26").            ║
// ║ - prevWork(d): the working day before d                                      ║
// ║ - mcData(): what each payday pays (see below)                                ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ The last lines call hist2() and render(): the first full draw of the page.   ║
// ║ 09 to 11 load after this and hook into render() by wrapping it.              ║
// ╚══════════════════════════════════════════════════════════════════════════════╝
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ 2027 paydays                                                                 │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ One working day before the 15th and before the last day of the month,        │
// │ skipping weekends and the holidays in Proclamation 1427 (HOL27,              │
// │ config/paydays.json; Eid dates not yet proclaimed).                          │
// └──────────────────────────────────────────────────────────────────────────────┘
function prevWork(d) {
  d = new Date(d);
  do {
    d.setDate(d.getDate() - 1);
  } while (
    d.getDay() === 0 ||
    d.getDay() === 6 ||
    HOL27.includes(d.getMonth() + 1 + '-' + d.getDate())
  );
  return d;
}
const PD = MN.flatMap((m, i) =>
  [0, 1].map((h) => {
    const d = prevWork(h ? new Date(2027, i + 1, 0) : new Date(2027, i, 15));
    return { i, h, d, day: d.getDate(), n: m + ' ' + d.getDate() };
  }),
);
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Dec 2026 trial paydays (PRE26, config/paydays.json)                          │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ The last 2026 paydays (Dec 29: Dec 30-31 are holidays) start the check-ins   │
// │ and weekly calendar; what's left carries into 2027. Dates are text in the    │
// │ JSON, turned into Dates here.                                                │
// └──────────────────────────────────────────────────────────────────────────────┘
for (const x of PRE26) x.d = new Date(x.d + 'T00:00:00');
const show26 = () => {
  try {
    return new Date() < new Date(2027, 0, 1) || localStorage.getItem('show26') === '1';
  } catch (e) {
    return new Date() < new Date(2027, 0, 1);
  }
};
let CK = [...(show26() ? PRE26 : []), ...PD.map((x, k) => ({ ...x, id: 'p' + k, pk: k }))];
function setShow26(on) {
  try {
    localStorage.setItem('show26', on ? '1' : '0');
  } catch (e) {}
  CK = [...(show26() ? PRE26 : []), ...PD.map((x, k) => ({ ...x, id: 'p' + k, pk: k }))];
  $('ckList').innerHTML = '';
  wkP = null;
  $('wkGrid').innerHTML = '';
  render();
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('#sh26');
  if (b) setShow26(!(CK[0] && CK[0].pre));
});
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ mcData(): one entry per 2027 payday                                          │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ {seg: [bills, installments, savings, Net Cash], inc income that payday, dir  │
// │ direct transfer, tot sum of seg}. 13th month pay comes on the Nov month-end  │
// │ payday; bonus on the Sep mid-month one; allowance on the Sep month-end one.  │
// └──────────────────────────────────────────────────────────────────────────────┘
function mcData() {
  const o = OPTS.find((x) => x.id === E.opt) || OPTS[0],
    p = plan(o),
    inst = p.sum.slice(0, 12);
  const pay = [E.cut.pay5, E.cut.pay20],
    share = (w, h) => (w === 's' ? 0.5 : (w === 'a') === (h === 0) ? 1 : 0);
  return PD.map(({ i, h }) => {
    const seg = [0, 0, 0, 0];
    const dir = dirAmt(h);
    seg[0] += dir;
    if (fundMode() !== 'off') {
      let bs = 0;
      for (const l of L) if (cutOn(l.id) && !isDir(l.id)) bs += LA(l.id);
      const it = cutOn('inst') ? inst[i] : 0,
        T = bs + it,
        f = T ? fundSplit(T)[h] / T : 0.5;
      seg[0] += bs * f;
      seg[1] += it * f;
    } else {
      for (const l of L)
        if (cutOn(l.id) && !isDir(l.id)) seg[0] += LA(l.id) * share(cutWhen(l.id), h);
      if (cutOn('inst')) seg[1] += inst[i] * share(cutWhen('inst'), h);
    }
    if (h === 0) seg[1] += i === 0 && o.cash ? o.price : 0;
    seg[2] = (I.save || 0) * svShare(h);
    seg[3] = (E.cut.nc || 0) / 2;
    let inc = pay[h];
    if (i === 10 && h === 1 && I.thirOn) inc += I.thir;
    if (i === 8 && h === 0 && I.bonusOn) inc += I.bonus;
    if (i === 8 && h === 1 && I.allowOn) inc += I.allow;
    return { seg, inc, dir, tot: seg.reduce((a, b) => a + b, 0) };
  });
}
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Drawing the chart                                                            │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Three views (#mcV buttons, saved under MCV_KEY): "left" = what each payday   │
// │ has left, "run" = running balance, "mix" = what each payday pays, drawn by   │
// │ drawMix().                                                                   │
// └──────────────────────────────────────────────────────────────────────────────┘
let mcHover = -1;
function drawMix() {
  const svg = $('mcS');
  if (!svg) return;
  const d = mcData(),
    n = d.length,
    w = svg.clientWidth || 800,
    h = svg.clientHeight || 300,
    pl = 52,
    pr = 58,
    pt = 22,
    pb = 30;
  const mx = Math.max(...d.map((x) => Math.max(x.tot, x.inc)), 1) * 1.08,
    y = (v) => pt + (h - pt - pb) * (1 - v / mx),
    cw = (w - pl - pr) / n,
    bw = Math.min(34, cw * 0.62);
  const step = [5000, 10000, 20000, 25000, 50000, 100000].find((s) => mx / s <= 6) || 200000;
  let o = '';
  for (let t = 0; t <= mx; t += step)
    o += `<line x1="${pl}" x2="${w - pr}" y1="${y(t)}" y2="${y(t)}" stroke="var(--line)"/><text x="${pl - 8}" y="${y(t) + 4}" text-anchor="end">${t ? '₱' + t / 1000 + 'k' : '₱0'}</text>`;
  d.forEach((m, k) => {
    const cx = pl + cw * k + cw / 2,
      x0 = cx - bw / 2;
    let acc = 0;
    if (k === mcHover)
      o += `<rect x="${pl + cw * k}" y="${pt}" width="${cw}" height="${h - pt - pb}" fill="var(--fill)" opacity=".55" rx="6"/>`;
    m.seg.forEach((v, j) => {
      if (v <= 0) return;
      const yt = y(acc + v),
        yb = y(acc),
        top = m.seg.slice(j + 1).every((z) => z <= 0),
        gap = acc ? 2 : 0;
      o += top
        ? `<path d="M${x0},${yb - gap}V${Math.min(yb - gap, yt + 4)}a4,4 0 0 1 4,-4h${bw - 8}a4,4 0 0 1 4,4V${yb - gap}Z" fill="${MCS[j].c}"/>`
        : `<rect x="${x0}" y="${yt}" width="${bw}" height="${Math.max(0, yb - yt - gap)}" fill="${MCS[j].c}"/>`;
      acc += v;
    });
    const left = m.inc - m.tot;
    if (left < 0 && (cw >= 40 || k === mcHover))
      o += `<text x="${cx}" y="${y(m.tot) - 6}" text-anchor="middle" style="fill:var(--red);font-weight:600;font-size:11px">−${(Math.abs(left) / 1000).toFixed(1)}k</text>`;
    o += `<text x="${cx}" y="${h - 16}" text-anchor="middle" style="font-size:11px">${PD[k].day}</text>`;
    if (!PD[k].h)
      o += `<text x="${cx + cw / 2}" y="${h - 2}" text-anchor="middle">${MN[PD[k].i]}</text>`;
  });
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Income as a step line: one flat segment per payday                         │
  // └────────────────────────────────────────────────────────────────────────────┘
  o += d
    .map(
      (m, k) =>
        `<line x1="${pl + cw * k + cw / 2 - bw / 2 - 3}" x2="${pl + cw * k + cw / 2 + bw / 2 + 3}" y1="${y(m.inc)}" y2="${y(m.inc)}" stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round"/>`,
    )
    .join('');
  o += `<text x="${w - pr + 8}" y="${y(d[n - 1].inc) + 4}" style="fill:var(--ink);font-weight:500">Income</text>`;
  o += d
    .map(
      (_, k) =>
        `<rect data-mi="${k}" x="${pl + cw * k}" y="${pt}" width="${cw}" height="${h - pt - pb}" fill="transparent"/>`,
    )
    .join('');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.innerHTML = o;
  const shorts = d.map((m, k) => [m.inc - m.tot, k]).filter((x) => x[0] < 0),
    worst = shorts.sort((a, b) => a[0] - b[0])[0];
  $('mcSum').textContent = shorts.length
    ? `${shorts.length} of 24 paydays short · worst ${PD[worst[1]].n}: −${peso(-worst[0])}`
    : 'Every payday covers its bills and savings';
  $('mcL').innerHTML =
    MCS.map((s) => `<span><i style="background:${s.c}"></i>${s.n}</span>`).join('') +
    `<span><i class="lnk" style="background:var(--ink)"></i>Income that payday</span>`;
}
let mcView = localStorage.getItem(MCV_KEY) || 'left';
function drawMC() {
  const svg = $('mcS');
  if (!svg) return;
  for (const b of document.querySelectorAll('#mcV button'))
    b.classList.toggle('on', b.dataset.mv === mcView);
  $('mcN').textContent = MCNOTE[mcView];
  if (mcView === 'mix') return drawMix();
  const d = mcData(),
    n = d.length,
    w = svg.clientWidth || 800,
    h = svg.clientHeight || 300,
    pl = 60,
    pr = 20,
    pt = 22,
    pb = 30;
  let run = 0;
  const lv = d.map((m) => m.inc - m.tot),
    rv = lv.map((v) => (run += v)),
    vals = mcView === 'run' ? rv : lv;
  const lo = Math.min(0, ...vals);
  let hi = Math.max(0, ...vals);
  const ref = Math.max(-lo, [...vals].sort((x, y) => y - x)[1] || 0),
    cap = mcView === 'left' && ref > 0 && hi > ref * 2.5 ? ref * 1.6 : 0;
  if (cap) hi = cap;
  const span = hi - lo || 1,
    top = hi + span * 0.1,
    bot = lo - span * 0.1;
  const y = (v) => pt + ((h - pt - pb) * (top - v)) / (top - bot),
    cw = (w - pl - pr) / n,
    bw = Math.min(34, cw * 0.62),
    y0 = y(0);
  const step =
    [1000, 2000, 5000, 10000, 20000, 25000, 50000, 100000, 200000].find(
      (s) => (top - bot) / s <= 6,
    ) || 500000;
  const k2 = (v) =>
    (v < 0 ? '−' : '') +
    '₱' +
    (Math.abs(v) >= 1000
      ? (Math.abs(v) / 1000).toFixed(Math.abs(v) >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'k'
      : Math.round(Math.abs(v)));
  let o = '';
  for (let t = Math.ceil(bot / step) * step; t <= top; t += step)
    if (t)
      o += `<line x1="${pl}" x2="${w - pr}" y1="${y(t)}" y2="${y(t)}" stroke="var(--line)"/><text x="${pl - 8}" y="${y(t) + 4}" text-anchor="end">${k2(t)}</text>`;
  o += `<text x="${pl - 8}" y="${y0 + 4}" text-anchor="end" style="fill:var(--ink)">₱0</text>`;
  if (mcHover >= 0)
    o += `<rect x="${pl + cw * mcHover}" y="${pt}" width="${cw}" height="${h - pt - pb}" fill="var(--fill)" opacity=".55" rx="6"/>`;
  const worst = vals.indexOf(Math.min(...vals));
  if (mcView === 'left') {
    vals.forEach((v, k) => {
      const cx = pl + cw * k + cw / 2,
        x0 = cx - bw / 2;
      let yv = y(v);
      const hh = Math.abs(yv - y0),
        r = Math.min(4, hh);
      if (!v) return;
      const cut = cap && v > cap;
      if (cut) yv = y(top);
      o +=
        v > 0
          ? `<path d="M${x0},${y0}V${yv + r}a${r},${r} 0 0 1 ${r},-${r}h${bw - 2 * r}a${r},${r} 0 0 1 ${r},${r}V${y0}Z" fill="var(--green)" opacity=".85"/>`
          : `<path d="M${x0},${y0}V${yv - r}a${r},${r} 0 0 0 ${r},${r}h${bw - 2 * r}a${r},${r} 0 0 0 ${r},-${r}V${y0}Z" fill="var(--red)"/>`;
      if (cut)
        o += `<path d="M${x0 - 2},${yv + 14}l${bw / 4 + 1},-5l${bw / 4 + 1},5l${bw / 4 + 1},-5l${bw / 4 + 1},5" stroke="var(--card)" stroke-width="3" fill="none"/><text x="${cx + bw / 2 + 4}" y="${yv + 12}" style="fill:var(--green);font-weight:600;font-size:11px">+${k2(v).slice(1)}</text>`;
      if (v < 0 && (cw >= 44 || k === mcHover || k === worst))
        o += `<text x="${cx}" y="${yv + 14}" text-anchor="middle" style="fill:var(--red);font-weight:600;font-size:11px">${k2(v)}</text>`;
      else if (v > 0 && k === mcHover && !cut)
        o += `<text x="${cx}" y="${yv - 6}" text-anchor="middle" style="fill:var(--green);font-weight:600;font-size:11px">+${k2(v).slice(1)}</text>`;
    });
  } else {
    const xs = vals.map((_, k) => pl + cw * k + cw / 2),
      pts = vals.map((v, k) => `${xs[k]},${y(v)}`);
    o += `<path d="M${xs[0]},${y0}L${pts.join('L')}L${xs[n - 1]},${y0}Z" fill="var(--s1)" opacity=".12"/>`;
    o += `<polyline points="${pts.join(' ')}" fill="none" stroke="var(--s1)" stroke-width="2" stroke-linejoin="round"/>`;
    vals.forEach((v, k) => {
      o += `<circle cx="${xs[k]}" cy="${y(v)}" r="${k === mcHover ? 5.5 : 4}" fill="${v < 0 ? 'var(--red)' : 'var(--s1)'}" stroke="var(--card)" stroke-width="2"/>`;
    });
    const lab = [worst, n - 1, mcHover].filter((k, i, a) => k >= 0 && a.indexOf(k) === i);
    lab.forEach((k) => {
      const v = vals[k];
      o += `<text x="${Math.min(xs[k], w - pr - 30)}" y="${y(v) + (v < 0 ? 18 : -10)}" text-anchor="middle" style="fill:${v < 0 ? 'var(--red)' : 'var(--ink)'};font-weight:600;font-size:11px">${k2(v)}</text>`;
    });
  }
  o += `<line x1="${pl}" x2="${w - pr}" y1="${y0}" y2="${y0}" stroke="var(--ink)" stroke-opacity=".5"/>`;
  d.forEach((m, k) => {
    const cx = pl + cw * k + cw / 2;
    o += `<text x="${cx}" y="${h - 16}" text-anchor="middle" style="font-size:11px">${PD[k].day}</text>`;
    if (!PD[k].h)
      o += `<text x="${cx + cw / 2}" y="${h - 2}" text-anchor="middle">${MN[PD[k].i]}</text>`;
  });
  o += d
    .map(
      (_, k) =>
        `<rect data-mi="${k}" x="${pl + cw * k}" y="${pt}" width="${cw}" height="${h - pt - pb}" fill="transparent"/>`,
    )
    .join('');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.innerHTML = o;
  const shorts = lv.filter((v) => v < 0),
    tot = shorts.reduce((a, b) => a + b, 0);
  if (mcView === 'left') {
    $('mcSum').textContent = shorts.length
      ? `${shorts.length} of 24 paydays short · ₱${Math.round(-tot).toLocaleString()} short in all · worst ${PD[worst].n}: −${peso(-lv[worst])}`
      : 'Every payday covers its bills and savings';
    $('mcL').innerHTML =
      `<span><i style="background:var(--green)"></i>Left over</span><span><i style="background:var(--red)"></i>Short</span>`;
  } else {
    const lo2 = Math.min(...rv);
    $('mcSum').textContent =
      lo2 < 0
        ? `Lowest point −${peso(-lo2)} after ${PD[worst].n} · year ends at ${rv[n - 1] < 0 ? '−' : ''}${peso(Math.abs(rv[n - 1]))}`
        : `Never below zero · year ends at ${peso(rv[n - 1])}`;
    $('mcL').innerHTML =
      `<span><i class="lnk" style="background:var(--s1)"></i>Running balance</span><span><i style="background:var(--red);border-radius:50%"></i>Below zero</span>`;
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('#mcV button[data-mv]');
  if (!b) return;
  mcView = b.dataset.mv;
  localStorage.setItem(MCV_KEY, mcView);
  mcHover = -1;
  drawMC();
});
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Hover tooltip                                                                │
// └──────────────────────────────────────────────────────────────────────────────┘
function mcTip(i, ev) {
  const t = $('mcT');
  if (i < 0) {
    t.style.display = 'none';
    return;
  }
  const D = mcData(),
    m = D[i],
    left = m.inc - m.tot,
    rb = D.slice(0, i + 1).reduce((a, x) => a + x.inc - x.tot, 0);
  t.innerHTML =
    `<b>${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][PD[i].d.getDay()]}, ${MNL[PD[i].i]} ${PD[i].day}, 2027 payday</b><div><span>Income</span><span>${peso(m.inc)}</span></div>` +
    MCS.map((s, j) =>
      m.seg[j]
        ? `<div><span><i style="background:${s.c}"></i>${s.n}</span><span>${peso(m.seg[j])}</span></div>`
        : '',
    ).join('') +
    `<div style="border-top:1px solid var(--line);margin-top:4px;padding-top:4px;font-weight:600"><span>${left < 0 ? 'Short' : 'Left over'}</span><span class="${left < 0 ? 'up' : 'dn'}">${left < 0 ? '−' : ''}${peso(Math.abs(left))}</span></div><div style="color:var(--mute)"><span>Running balance</span><span>${rb < 0 ? '−' : ''}${peso(Math.abs(rb))}</span></div>`;
  t.style.display = 'block';
  const r = $('mc').getBoundingClientRect(),
    tw = t.offsetWidth;
  let x = ev.clientX - r.left + 16;
  if (x + tw > r.width) x = ev.clientX - r.left - tw - 16;
  t.style.left = Math.max(0, x) + 'px';
  t.style.top = '8px';
}
$('mcS').addEventListener('pointermove', (e) => {
  const el = e.target.closest('[data-mi]');
  const i = el ? +el.dataset.mi : -1;
  if (i !== mcHover) {
    mcHover = i;
    drawMC();
  }
  mcTip(i, e);
});
$('mcS').addEventListener('pointerleave', () => {
  mcHover = -1;
  drawMC();
  mcTip(-1);
});
new ResizeObserver(() => drawMC()).observe($('mcS'));
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Start-up: first draw                                                         │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ History year tabs, then the first hist2() and render().                      │
// └──────────────────────────────────────────────────────────────────────────────┘
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-y]');
  if (b) {
    yr = b.dataset.y;
    HY.f = { c: null, g: null, m: null };
    HY.all = false;
    hist2();
  }
});
hist2();
render();
