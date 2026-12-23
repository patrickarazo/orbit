// ╔══════════════════════════════════════════════════════════════════════════════╗
// ║ 10 · Today view                                                              ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ View: Today > Today (#today)                                                 ║
// ║                                                                              ║
// ║ Opens a second { block, which closes at the end of 11-life-movies.js. That   ║
// ║ lets 10 and 11 share goApp, isCinema and renderToday. data/movies/*.json     ║
// ║ load in between (MV0, MVC0, POSTERS).                                        ║
// ╚══════════════════════════════════════════════════════════════════════════════╝
{
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Jumping to other views                                                     │
  // ├────────────────────────────────────────────────────────────────────────────┤
  // │ goItem(day, id): opens a purchase in the Free cash list, in the right      │
  // │ payday period.                                                             │
  // └────────────────────────────────────────────────────────────────────────────┘
  const goApp = (v, s) => {
    if (window.APP) window.APP.go(v, s);
  };
  const periodOf = (date) =>
    CK.findIndex((x, i) => x.d <= date && (i === CK.length - 1 || CK[i + 1].d > date));
  function goItem(d, id) {
    const items = dayItems(d),
      j = items.findIndex((x) => x.id === id);
    const k = periodOf(new Date(d + 'T12:00:00'));
    if (k < 0) return goApp('today', 'week');
    wkP = k;
    renderWk();
    lastP = wkP;
    selDay = d;
    openIt = j >= 0 ? d + '|' + j : null;
    showAll = false;
    renderItems();
    goApp('today', 'itList');
  }
  const isCinema = (x) =>
    !!x.mv || (x.b === 'ent' && /cinema|theat|snacktime|imax/i.test(String(x.src || '')));
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ renderToday()                                                              │
  // ├────────────────────────────────────────────────────────────────────────────┤
  // │ Greeting, spent today, left this payday period (same sum as Free cash in   │
  // │ 07), a per-day pace, the next payday, the latest purchases and the last    │
  // │ movie watched.                                                             │
  // └────────────────────────────────────────────────────────────────────────────┘
  function renderToday() {
    const el = $('tdLeft');
    if (!el) return;
    const today = new Date(new Date().toDateString()),
      tk = dk(today);
    $('tdD').textContent = today.toLocaleDateString('en-PH', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
    const h = new Date().getHours();
    $('tdH').textContent = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    const k = periodOf(today),
      spT = +E.spend[tk] || 0,
      nT = dayItems(tk).length;
    $('tdNow').textContent = peso(spT);
    $('tdNowS').textContent = nT
      ? `${nT} purchase${nT > 1 ? 's' : ''} logged from free cash and funds`
      : 'Nothing logged yet today';
    if (k < 0) {
      const nx = CK.find((x) => x.d > today);
      el.textContent = '–';
      $('tdLeftS').textContent = "The first payday period hasn't started yet.";
      $('tdPer').textContent = '–';
      $('tdPerS').textContent = '';
      $('tdPay').textContent = nx ? nx.n : '–';
      $('tdPayS').textContent = nx ? `in ${Math.round((nx.d - today) / 864e5)} days` : '';
      return;
    }
    const P = ckPlan(),
      a = E.chk[ckId(k)] || {},
      pl = ckPl(P, k),
      num = (v) => v != null && v !== '';
    const free =
      (num(a.r) ? +a.r : pl.inc) -
      (num(a.s) ? +a.s : pl.sv) -
      (num(a.m) ? +a.m : pl.mom) -
      (num(a.f) ? +a.f : pl.fund) -
      pl.nc;
    const days = wkPeriod(k),
      per = free / days.length;
    let spent = 0,
      before = 0,
      bud = 0;
    for (const d of days) {
      const v = +E.spend[dk(d)] || 0;
      spent += v;
      if (d < today) before += v;
      if (d <= today) bud += per;
    }
    const left = free - spent,
      dl = days.filter((d) => d >= today).length,
      nx = CK[k + 1];
    el.textContent = (left < 0 ? '−' : '') + peso(Math.abs(left));
    el.classList.toggle('neg', left < 0);
    $('tdLeftS').textContent = `of ${peso(free)} for this payday period · ${peso(spent)} spent`;
    const bar = $('tdBar'),
      bi = bar.querySelector('i'),
      be = bar.querySelector('em');
    bi.style.width = Math.min(100, free > 0 ? (spent / free) * 100 : 100) + '%';
    bi.classList.toggle('neg', left < 0);
    be.hidden = false;
    be.style.left = Math.min(100, free > 0 ? (bud / free) * 100 : 0) + '%';
    const pace = (free - before) / Math.max(1, dl);
    $('tdPer').textContent = pace > 0 ? peso(pace) : peso(0);
    $('tdPer').classList.toggle('neg', pace <= 0);
    $('tdPerS').textContent =
      pace > 0
        ? `a day for the ${dl} day${dl > 1 ? 's' : ''} left, today included. ${spT > pace ? `Today is ${peso(spT - pace)} over that.` : `${peso(pace - spT)} still free today.`}`
        : `The period's free cash is used up. Anything more comes from savings or the next payday.`;
    if (nx) {
      const n = Math.round((nx.d - today) / 864e5);
      $('tdPay').textContent = nx.n.replace(/, 20\d\d$/, '');
      $('tdPayS').textContent =
        n === 0
          ? 'Today. Log the check-in.'
          : `in ${n} day${n > 1 ? 's' : ''} · ${nx.d.toLocaleDateString('en-PH', { weekday: 'long' })}`;
    } else {
      $('tdPay').textContent = '–';
      $('tdPayS').textContent = '';
    }
    // ┌──────────────────────────────────────────────────────────────────────────┐
    // │ Latest 6 purchases across the daily log (cinema ones open Life)          │
    // └──────────────────────────────────────────────────────────────────────────┘
    const all = [];
    for (const d of Object.keys(LOG.days || {})) for (const x of dayItems(d)) all.push({ d, x });
    all.sort((p, q) => (q.d + (q.x.t || '')).localeCompare(p.d + (p.x.t || '')));
    $('tdRec').innerHTML = all.length
      ? all
          .slice(0, 6)
          .map(({ d, x }) => {
            const mv = isCinema(x),
              pc = pieces(x),
              tag = pc.length > 1 ? pc.map((p) => bName(p.b)).join(' + ') : bName(x.b);
            return `<button type="button" class="tdi${mv ? ' mv' : ''}" ${mv ? `data-golife="${esc(x.id)}"` : `data-goit="${d}|${esc(x.id)}"`}><span class="tm">${d === tk ? 'Today' : wd(d) + ' ' + +d.slice(8)}<br>${esc(t12(x.t))}</span><span class="nm">${esc(mv && x.mv && x.mv.movie ? x.mv.movie : x.src || 'Item')}<small>${esc(mv && x.mv ? [x.mv.branch, x.mv.tix ? x.mv.tix + ' ticket' + (x.mv.tix > 1 ? 's' : '') : ''].filter(Boolean).join(' · ') : [x.what, x.note].filter(Boolean).join(' · ') || x.via || '')}</small></span><span class="tg">${esc(mv ? 'Life · Movies' : tag)}</span><span class="am">${peso(+x.amt || 0)}</span></button>`;
          })
          .join('')
      : '<p class="note" style="margin:0">Nothing logged yet. The nightly email sync fills this in.</p>';
    // ┌──────────────────────────────────────────────────────────────────────────┐
    // │ Life card: the last movie watched                                        │
    // └──────────────────────────────────────────────────────────────────────────┘
    const es = lifeEntries().list,
      y = String(today.getFullYear()),
      ly = es.filter((e) => e.d.slice(0, 4) === y),
      last = es[0];
    $('tdLife').innerHTML = last
      ? `<div class="tdpost">${posterHtml(last, `data-golife="${esc(last.id)}"`)}<div><span class="lbl2">Last watched</span><h4 style="margin:6px 0 2px;font-size:20px;font-weight:600;letter-spacing:-.02em">${esc(last.title)}</h4><div class="lfmeta">${dLbl(last.d)} · ${esc(last.br)}${last.tix === 1 ? ' · Solo' : ` · ${last.tix} tickets`}</div>${starHtml(last.id)}</div></div><p class="note">${ly.length ? `${ly.length} movie${ly.length > 1 ? 's' : ''} in ${y}, ${peso(ly.reduce((t, e) => t + e.paid, 0)).replace(/\.00$/, '')} including snacks.` : `No movies logged in ${y} yet.`}</p>`
      : '<p class="note" style="margin:0">No movies yet.</p>';
  }
