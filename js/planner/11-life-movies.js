// ╔══════════════════════════════════════════════════════════════════════════════╗
// ║ 11 · Life: movie log                                                         ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ View: Life > Movies (#life)                                                  ║
// ║ Data: MV0 movies, MVC0 cinema counter charges, POSTERS bundled poster files  ║
// ║ (posters/), all from data/movies/                                            ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ LIFE is the database doc plan/life:                                          ║
// ║   rate   {entryId: 1-5 stars}                                                ║
// ║   poster {title: {id, url, kb}}, your uploaded posters                       ║
// ║   ident  {chargeKey: {title, tix, kind, with}}, counter charges you named    ║
// ║   queue  {title: {title, y, at}}, posters waiting for a TMDB lookup          ║
// ║                                                                              ║
// ║ Title keys are norm(title): lower case, letters and digits only.             ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ Runs inside the blocks opened in 10 and 09; 12 closes them.                  ║
// ╚══════════════════════════════════════════════════════════════════════════════╝
let LIFE = { rate: {}, poster: {} },
  lfYr = null,
  lfView = (() => {
    try {
      return localStorage.getItem(LFV_KEY) || 'grid';
    } catch (e) {
      return 'grid';
    }
  })(),
  pupKey = null,
  ASSETS;
(async () => {
  try {
    ASSETS = await window.claude?.use?.('assets');
  } catch (e) {
    ASSETS = null;
  }
})();
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Posters                                                                      │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ pSrc(title): your uploaded poster, else the bundled file, else none (a       │
// │ coloured tile from pHue).                                                    │
// └──────────────────────────────────────────────────────────────────────────────┘
const pSrc = (t) => {
  const k = norm(t),
    c = (LIFE.poster || {})[k];
  if (c && c.id)
    return /^\/_blob\//.test(c.url || '') ? c.url : '/_blob/' + encodeURIComponent(c.id);
  return POSTERS[k] || '';
};
const pHue = (t) => {
  let h = 0;
  for (const ch of norm(t)) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
};
const posterHtml = (e, attr) => {
  const src = pSrc(e.title),
    h = pHue(e.title);
  return (
    `<button type="button" class="pimg" ${attr} aria-label="${esc(e.title)}">` +
    (src
      ? `<img src="${esc(src)}" alt="" loading="lazy" decoding="async">`
      : `<span class="ptc" style="background:linear-gradient(160deg,hsl(${h} 16% 30%),hsl(${(h + 40) % 360} 20% 13%))"><b>${esc(e.title)}</b><span>${esc((e.br || '').replace(/\s*\(.*\)/, ''))} · ${e.d.slice(0, 4)}</span></span>`) +
    `</button>`
  );
};
const lfMsg = (t) => {
  const m = $('lfMsg');
  if (m) m.textContent = t || '';
};
const norm = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
const dDiff = (a, b) =>
  Math.abs((new Date(a + 'T12:00:00') - new Date(b + 'T12:00:00')) / 864e5);
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ lifeEntries(): one movie list from three places                              │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ MV0 + movie tickets found in the daily log (items with mv) + counter charges │
// │ you named. Cinema charges with no movie yet stay in cc. The same movie       │
// │ within a day is merged; nth counts rewatches.                                │
// └──────────────────────────────────────────────────────────────────────────────┘
function lifeEntries() {
  const list = MV0.map((r) => ({ ...r, id: 'r' + r.d + r.t.replace(':', '') }));
  const cc = MVC0.map((c) => ({ ...c }));
  for (const d of Object.keys(LOG.days || {}))
    for (const x of dayItems(d)) {
      if (x.mv) {
        const mv = x.mv;
        let sd = d,
          st = '';
        const s = String(mv.show || ''),
          iso = s.match(/(\d{4}-\d\d-\d\d)(?:[ T](\d\d?:\d\d))?/);
        if (iso) {
          sd = iso[1];
          st = iso[2] || '';
        } else {
          const p = Date.parse(s);
          if (isFinite(p)) {
            const q = new Date(p);
            sd = dk(q);
            st =
              String(q.getHours()).padStart(2, '0') +
              ':' +
              String(q.getMinutes()).padStart(2, '0');
          }
        }
        if (st && st.length === 4) st = '0' + st;
        const title = mv.movie || x.src || 'Movie',
          fd = Array.isArray(mv.food)
            ? mv.food.map((f) =>
                typeof f === 'string'
                  ? f
                  : [f.qty ? f.qty + 'x' : '', f.n || f.name || ''].join(' ').trim(),
              )
            : mv.food
              ? [String(mv.food)]
              : [];
        const e = {
          id: x.id,
          d: sd,
          t: st,
          title,
          br: mv.branch || '',
          hall: mv.hall || '',
          tix: +mv.tix || 1,
          kind: mv.kind || '',
          tk: +mv.ticket || 0,
          seats: Array.isArray(mv.seats) ? mv.seats.join(', ') : String(mv.seats || ''),
          food: fd,
          fa: +mv.foodAmt || 0,
          paid: +x.amt || 0,
          ref: { d, id: x.id },
        };
        const m = list.find(
          (o) =>
            norm(o.title) === norm(title) && dDiff(o.d, sd) <= 1 && (!o.t || !st || o.t === st),
        );
        if (m) {
          m.ref = e.ref;
          m.id = m.id;
        } else list.push(e);
      } else if (isCinema(x)) {
        if (!cc.some((c) => c.d === d && Math.abs(c.paid - (+x.amt || 0)) < 1))
          cc.push({
            d,
            m: x.src || 'Cinema',
            note: x.note || '',
            paid: +x.amt || 0,
            ref: { d, id: x.id },
          });
      }
    }
  const idn = LIFE.ident || {};
  for (let i = cc.length - 1; i >= 0; i--) {
    const c = cc[i],
      k = ccKey(c),
      x = idn[k];
    c.key = k;
    if (x && x.title) {
      cc.splice(i, 1);
      list.push({
        id: 'c' + norm(k),
        d: c.d,
        t: '',
        title: x.title,
        br: c.m.replace(/^SM Cinema SM /, 'SM ').replace(/^Ayala Cinema /, 'Ayala Malls '),
        hall: '',
        tix: +x.tix || 1,
        kind: x.kind || '',
        tk: 0,
        seats: '',
        food: [],
        fa: 0,
        paid: c.paid,
        with: x.with || '',
        ck: k,
        ref: c.ref,
      });
    }
  }
  list.sort((a, b) => (b.d + b.t).localeCompare(a.d + a.t));
  cc.sort((a, b) => b.d.localeCompare(a.d));
  const seen = {};
  for (const e of [...list].reverse()) {
    const n = norm(e.title);
    seen[n] = (seen[n] || 0) + 1;
    e.nth = seen[n];
  }
  return { list, cc };
}
const ccKey = (c) => c.d + '|' + Math.round(c.paid) + '|' + norm(c.m);
const starHtml = (id) => {
  const r = +(LIFE.rate || {})[id] || 0;
  return `<div class="lfst" role="group" aria-label="Your rating">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-lfr="${esc(id)}|${n}" class="${n <= r ? 'on' : ''}" aria-label="${n} star${n > 1 ? 's' : ''}" aria-pressed="${n <= r}">★</button>`).join('')}</div>`;
};
const ENT = () => TX.c.indexOf('Entertainment & events');
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ renderLife()                                                                 │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Year tabs, four stat cards, the list or the poster grid (saved under         │
// │ LFV_KEY), monthly spend vs the Entertainment line, and the counter charges.  │
// └──────────────────────────────────────────────────────────────────────────────┘
function renderLife() {
  const box = $('lfList');
  if (!box) return;
  const { list, cc } = lifeEntries();
  const years = [...new Set([...list, ...cc].map((e) => e.d.slice(0, 4)))].sort().reverse();
  if (!lfYr || (lfYr !== 'all' && !years.includes(lfYr))) lfYr = years[0] || 'all';
  $('lfY').innerHTML =
    years
      .slice(0, 3)
      .map(
        (y) =>
          `<button type="button" data-lfy="${y}" class="${lfYr === y ? 'on' : ''}">${y}</button>`,
      )
      .join('') +
    `<button type="button" data-lfy="all" class="${lfYr === 'all' ? 'on' : ''}">All</button>`;
  $('lfV')
    .querySelectorAll('button')
    .forEach((b) => b.classList.toggle('on', b.dataset.lfv === lfView));
  const inY = (e) => lfYr === 'all' || e.d.slice(0, 4) === lfYr,
    L1 = list.filter(inY),
    C1 = cc.filter(inY);
  const P = (v) => peso(v).replace(/\.00$/, ''),
    paid = L1.reduce((t, e) => t + e.paid, 0),
    ctr = C1.reduce((t, e) => t + e.paid, 0),
    tot = paid + ctr,
    food = L1.reduce((t, e) => t + e.fa, 0),
    tix = L1.reduce((t, e) => t + e.tix, 0),
    solo = L1.filter((e) => e.tix === 1).length;
  const now = new Date(),
    months =
      lfYr === 'all'
        ? Math.max(1, new Set([...L1, ...C1].map((e) => e.d.slice(0, 7))).size)
        : +lfYr === now.getFullYear()
          ? now.getMonth() + 1
          : 12,
    bud = +(S && S.ent) || 2000;
  const br = {};
  for (const e of L1) {
    const k = e.br || 'Other';
    br[k] = (br[k] || 0) + 1;
  }
  const topB = Object.entries(br).sort((a, b) => b[1] - a[1])[0];
  const dc = L1.filter((e) => /director/i.test(e.kind + e.hall)).length,
    imax = L1.filter((e) => /imax/i.test(e.kind + e.hall)).length;
  $('lfK').innerHTML =
    `<div class="card"><span class="lbl2">Movies</span><b>${L1.length}</b><small>${tix} ticket${tix !== 1 ? 's' : ''} · ${solo} solo</small></div>` +
    `<div class="card"><span class="lbl2">At the cinema</span><b>${P(tot)}</b><small>${lfYr === 'all' ? '' : `about ${P(tot / months)} a month against the ${P(bud)} Entertainment budget`}</small></div>` +
    `<div class="card"><span class="lbl2">Snacks</span><b>${P(food)}</b><small>${paid ? Math.round((food / paid) * 100) : 0}% of booked spend · popcorn on ${L1.filter((e) => /popcorn|combo|treat/i.test(e.food.join(' '))).length} of ${L1.length}</small></div>` +
    `<div class="card"><span class="lbl2">Usual spot</span><b style="font-size:clamp(20px,2vw,24px);line-height:1.25">${esc(topB ? topB[0] : '–')}</b><small>${topB ? `${topB[1]} of ${L1.length} visits` : ''}${dc ? ` · Director's Club ${dc}×` : ''}${imax ? ` · IMAX ${imax}×` : ''}</small></div>`;
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ List by month                                                              │
  // └────────────────────────────────────────────────────────────────────────────┘
  let html = '',
    lastM = '';
  const byM = {};
  for (const e of L1) {
    const m = e.d.slice(0, 7);
    byM[m] = (byM[m] || 0) + e.paid;
  }
  for (const e of L1) {
    const m = e.d.slice(0, 7);
    if (m !== lastM) {
      lastM = m;
      html += `<div class="lfm">${MNL[+m.slice(5) - 1]} ${m.slice(0, 4)}<span>${P(byM[m])}</span></div>`;
    }
    const kind = /director/i.test(e.kind + e.hall)
      ? "Director's Club"
      : /imax/i.test(e.kind + e.hall)
        ? 'IMAX'
        : /4dx/i.test(e.kind)
          ? '3D · 4DX'
          : '';
    const hist = e.d >= '2024-01-01' && e.d <= '2026-12-12';
    const link = e.ref
      ? `<button type="button" class="lnk" data-goit="${e.ref.d}|${esc(e.ref.id)}">In Money</button>`
      : hist
        ? `<button type="button" class="lnk" data-lfh="${e.d.slice(0, 7)}">In History</button>`
        : '';
    html +=
      `<div class="lfr" id="lf-${esc(e.id)}"><div class="lfdt"><b>${+e.d.slice(8)}</b><span>${wd(e.d)}</span></div><div><h4>${esc(e.title)}</h4><div class="lfmeta">${[e.br, e.hall, t12(e.t)].filter(Boolean).map(esc).join(' · ')}</div>` +
      `<div class="lfc">${kind ? `<span class="k">${kind}</span>` : ''}<span>${e.with ? esc(e.with) : e.tix === 1 ? 'Solo' : e.tix + ' tickets'}</span>${e.ck ? '<span>Paid at the counter</span>' : ''}${e.seats ? `<span>Seat${/[,-]/.test(e.seats) ? 's' : ''} ${esc(e.seats)}</span>` : ''}${e.nth > 1 ? `<span>Seen ${e.nth === 2 ? 'twice' : e.nth + ' times'}</span>` : ''}</div>` +
      (e.food && e.food.length
        ? `<div class="lffood">${esc(e.food.join(', '))}${e.fa ? ` · ${P(e.fa)}` : ''}</div>`
        : '') +
      `</div><div class="lfrt"><span class="am">${P(e.paid)}<small>${e.tk ? `${P(e.tk)} tickets` : ''}</small></span>${starHtml(e.id)}${link}${e.ck ? `<button type="button" class="lnk" data-cci="${esc(e.ck)}">Edit details</button>` : ''}</div></div>`;
  }
  if (lfView === 'grid') {
    const g = [],
      by = {};
    for (const e of L1) {
      const k = norm(e.title);
      if (!by[k]) {
        by[k] = { ...e, n: 0 };
        g.push(by[k]);
      }
      by[k].n++;
    }
    html =
      `<div class="pg">` +
      g
        .map((e) => {
          const k = norm(e.title),
            own = !!(LIFE.poster || {})[k],
            has = !!pSrc(e.title);
          return `<div class="pt">${posterHtml(e, `data-lfgo="${esc(e.id)}"`)}${e.n > 1 ? `<span class="pn">${e.n}×</span>` : ''}<div class="ptm"><b title="${esc(e.title)}">${esc(e.title)}</b><small>${dLbl(e.d)}${lfYr === 'all' ? ', ' + e.d.slice(0, 4) : ''} · ${esc((e.br || '').replace(/^SM City |^SM /, 'SM ').replace(/\s*\(.*\)/, ''))}</small>${starHtml(e.id)}</div><div class="pact${has ? ' has' : ''}">${has ? '' : (LIFE.queue || {})[k] ? '<span class="q">Queued</span>' : `<button type="button" data-pq="${esc(e.title)}|${e.d.slice(0, 4)}">Find poster</button>`}<button type="button" data-pup="${esc(e.title)}">${has ? 'Change poster' : 'Upload'}</button>${own ? `<button type="button" class="rm" data-prm="${esc(e.title)}">${POSTERS[k] ? 'Use original' : 'Remove'}</button>` : ''}</div></div>`;
        })
        .join('') +
      `</div>`;
  }
  {
    const miss = [];
    const seen = {};
    for (const e of list) {
      const k = norm(e.title);
      if (seen[k]) continue;
      seen[k] = 1;
      if (!pSrc(e.title)) miss.push(e);
    }
    const q = Object.keys(LIFE.queue || {}).length,
      m = miss.filter((e) => !(LIFE.queue || {})[norm(e.title)]).length;
    $('lfQ').innerHTML =
      lfView === 'grid' && (q || m)
        ? `<span>${q ? `${q} poster${q > 1 ? 's' : ''} queued for the next TMDB lookup.` : `${m} movie${m > 1 ? 's' : ''} without a poster.`}</span>${m ? `<button type="button" data-pqall="1">Find all ${m} missing</button>` : ''}`
        : '';
  }
  box.innerHTML = html || '<p class="note" style="margin:0">No movies in this period.</p>';
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Month bars                                                                 │
  // └────────────────────────────────────────────────────────────────────────────┘
  const bw = $('lfB');
  if (lfYr === 'all') {
    bw.closest('.card').hidden = true;
  } else {
    bw.closest('.card').hidden = false;
    const mm = Array(12).fill(0);
    for (const e of [...L1, ...C1]) mm[+e.d.slice(5, 7) - 1] += e.paid;
    const mx = Math.max(bud * 1.25, ...mm),
      over = mm.filter((v) => v > bud).length;
    bw.innerHTML =
      mm
        .map(
          (v, i) =>
            `<div class="${v > bud ? 'over' : ''}" style="height:${(v / mx) * 100}%" title="${MN[i]} ${lfYr}: ${P(v)}"></div>`,
        )
        .join('') + `<em style="bottom:${(bud / mx) * 100}%"></em>`;
    $('lfBM').innerHTML = MN.map((m) => `<span>${m[0]}</span>`).join('');
    $('lfBN').textContent =
      `Tickets, snacks and counter charges. The dashed line is the ${P(bud)} Entertainment budget; ${over ? `${over} month${over > 1 ? 's' : ''} went over (red).` : 'no month went over.'}`;
  }
  $('lfCC').innerHTML = C1.length
    ? C1.map(
        (c) =>
          `<button type="button" class="ccr" data-cci="${esc(c.key)}"><span>${esc(c.m)}<small>${dLbl(c.d)}${+c.d.slice(0, 4) !== now.getFullYear() ? ', ' + c.d.slice(0, 4) : ''}${c.note ? ' · ' + esc(c.note) : ''}</small>${/snack/i.test(c.m + c.note) ? '' : '<em>Add the movie</em>'}</span><span>${P(c.paid)}</span></button>`,
      ).join('')
    : '<p class="note" style="margin:0">None.</p>';
}
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Clicks                                                                       │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Open in Money or History, stars, year and view, poster queue, upload or      │
// │ remove a poster, open the sheet.                                             │
// └──────────────────────────────────────────────────────────────────────────────┘
document.addEventListener('click', (e) => {
  let b;
  if ((b = e.target.closest('[data-goit]'))) {
    const [d, id] = b.dataset.goit.split('|');
    goItem(d, id);
    return;
  }
  if ((b = e.target.closest('[data-golife]'))) {
    const id = b.dataset.golife,
      { list } = lifeEntries(),
      hit = list.find((x) => x.id === id || (x.ref && x.ref.id === id));
    if (hit && lfYr !== 'all' && hit.d.slice(0, 4) !== lfYr) {
      lfYr = hit.d.slice(0, 4);
      renderLife();
    }
    if (hit && lfView !== 'list') {
      lfView = 'list';
      renderLife();
    }
    goApp('life', hit ? 'lf-' + hit.id : 'life');
    if (hit)
      setTimeout(() => {
        const r = $('lf-' + hit.id);
        if (r) {
          r.classList.remove('flash');
          void r.offsetWidth;
          r.classList.add('flash');
        }
      }, 350);
    return;
  }
  if ((b = e.target.closest('[data-lfy]'))) {
    lfYr = b.dataset.lfy;
    renderLife();
    return;
  }
  if ((b = e.target.closest('[data-pq]'))) {
    const [t, y] = b.dataset.pq.split('|');
    LIFE = {
      ...LIFE,
      queue: { ...(LIFE.queue || {}), [norm(t)]: { title: t, y: +y, at: Date.now() } },
    };
    saveLife();
    renderLife();
    return;
  }
  if ((b = e.target.closest('[data-pqall]'))) {
    const q = { ...(LIFE.queue || {}) };
    for (const x of lifeEntries().list) {
      const k = norm(x.title);
      if (!pSrc(x.title) && !q[k])
        q[k] = { title: x.title, y: +x.d.slice(0, 4), at: Date.now() };
    }
    LIFE = { ...LIFE, queue: q };
    saveLife();
    renderLife();
    return;
  }
  if ((b = e.target.closest('[data-cci]'))) {
    openSheet(b.dataset.cci);
    return;
  }
  if ((b = e.target.closest('[data-lfv]'))) {
    lfView = b.dataset.lfv;
    try {
      localStorage.setItem(LFV_KEY, lfView);
    } catch (x) {}
    renderLife();
    return;
  }
  if ((b = e.target.closest('[data-lfgo]'))) {
    const id = b.dataset.lfgo;
    lfView = 'list';
    renderLife();
    goApp('life', 'lf-' + id);
    setTimeout(() => {
      const r = $('lf-' + id);
      if (r) {
        r.classList.remove('flash');
        void r.offsetWidth;
        r.classList.add('flash');
      }
    }, 350);
    return;
  }
  if ((b = e.target.closest('[data-pup]'))) {
    if (!ASSETS) {
      lfMsg('Adding a poster works when the planner is open on claude.ai.');
      return;
    }
    pupKey = b.dataset.pup;
    $('lfFile').value = '';
    $('lfFile').click();
    return;
  }
  if ((b = e.target.closest('[data-prm]'))) {
    const k = norm(b.dataset.prm),
      old = (LIFE.poster || {})[k];
    const pp = { ...(LIFE.poster || {}) };
    delete pp[k];
    LIFE = { ...LIFE, poster: pp };
    saveLife();
    renderLife();
    renderToday();
    if (old && old.id && ASSETS) ASSETS.delete(old.id).catch(() => {});
    lfMsg('Poster removed.');
    return;
  }
  if ((b = e.target.closest('[data-lfh]'))) {
    const [y, m] = b.dataset.lfh.split('-');
    yr = y;
    HY.f = { c: ENT(), g: null, m: +m - 1 };
    HY.all = false;
    hist2();
    goApp('money', 'hBd');
    return;
  }
  if ((b = e.target.closest('[data-lfr]'))) {
    const [id, n] = b.dataset.lfr.split('|');
    const r = { ...(LIFE.rate || {}) };
    if (+r[id] === +n) delete r[id];
    else r[id] = +n;
    LIFE = { ...LIFE, rate: r };
    renderLife();
    renderToday();
    saveLife();
  }
});
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ "Which movie" sheet                                                          │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Name a cinema counter charge. It is saved in LIFE.ident and becomes a movie. │
// └──────────────────────────────────────────────────────────────────────────────┘
let shKey = null,
  shKind = '';
function openSheet(k) {
  const { cc, list } = lifeEntries(),
    c = cc.find((x) => x.key === k) || list.find((x) => x.ck === k),
    x = (LIFE.ident || {})[k] || {};
  if (!c) return;
  shKey = k;
  shKind = x.kind || '';
  $('lfShS').textContent =
    `${c.m || c.br} · ${dLbl(c.d)}, ${c.d.slice(0, 4)} · ${peso(c.paid).replace(/\.00$/, '')}`;
  $('lfShT').value = x.title || '';
  $('lfShN').value = x.tix || '';
  $('lfShW').value = x.with || '';
  $('lfShR').hidden = !x.title;
  $('lfShK')
    .querySelectorAll('button')
    .forEach((b) => b.classList.toggle('on', b.dataset.k === shKind));
  $('lfSh').hidden = false;
  setTimeout(() => $('lfShT').focus(), 60);
}
const closeSheet = () => {
  $('lfSh').hidden = true;
  shKey = null;
};
$('lfShK').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-k]');
  if (!b) return;
  shKind = b.dataset.k;
  $('lfShK')
    .querySelectorAll('button')
    .forEach((x) => x.classList.toggle('on', x === b));
});
$('lfShC').addEventListener('click', closeSheet);
$('lfSh').addEventListener('click', (e) => {
  if (e.target.id === 'lfSh') closeSheet();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('lfSh').hidden) closeSheet();
});
$('lfShR').addEventListener('click', () => {
  const id = { ...(LIFE.ident || {}) };
  delete id[shKey];
  LIFE = { ...LIFE, ident: id };
  saveLife();
  closeSheet();
  renderLife();
  renderToday();
});
$('lfShF').addEventListener('submit', (e) => {
  e.preventDefault();
  const t = $('lfShT').value.trim().slice(0, 80);
  if (!t) {
    $('lfShT').focus();
    return;
  }
  const v = { title: t };
  const n = Math.round(+$('lfShN').value || 0);
  if (n > 0) v.tix = Math.min(20, n);
  if (shKind) v.kind = shKind;
  const w = $('lfShW').value.trim().slice(0, 60);
  if (w) v.with = w;
  LIFE = { ...LIFE, ident: { ...(LIFE.ident || {}), [shKey]: v } };
  saveLife();
  closeSheet();
  renderLife();
  renderToday();
  lfMsg(`${t} added to your movies. Use Add poster on its card for a poster.`);
});
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Saving and poster uploads                                                    │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ shrink(file, W, H): turns a picked image into a W x H JPEG (400x600, about   │
// │ 40-80 KB; Food photos are 400x400) before it is stored with                  │
// │ window.claude.use("assets").                                                 │
// └──────────────────────────────────────────────────────────────────────────────┘
function saveLife() {
  if (dbRef)
    dbRef
      .doc('plan/life')
      .set(JSON.parse(JSON.stringify(LIFE)))
      .catch(() => {});
}
async function shrink(file, W = 400, H = 600) {
  const bm = await createImageBitmap(file),
    c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const r = Math.max(W / bm.width, H / bm.height),
    w = bm.width * r,
    h = bm.height * r;
  g.drawImage(bm, (W - w) / 2, (H - h) / 2, w, h);
  bm.close && bm.close();
  return await new Promise((ok, no) =>
    c.toBlob((b) => (b ? ok(b) : no(new Error('encode'))), 'image/jpeg', 0.84),
  );
}
$('lfFile').addEventListener('change', async (ev) => {
  const f = ev.target.files && ev.target.files[0],
    t = pupKey;
  pupKey = null;
  if (!f || !t || !ASSETS) return;
  lfMsg('Adding the poster for ' + t + '…');
  try {
    const blob = await shrink(f),
      a = await ASSETS.upload(blob),
      k = norm(t),
      old = (LIFE.poster || {})[k];
    LIFE = {
      ...LIFE,
      poster: {
        ...(LIFE.poster || {}),
        [k]: { id: a.id, url: a.url, kb: Math.round((a.sizeBytes || blob.size) / 1024) },
      },
    };
    saveLife();
    renderLife();
    renderToday();
    if (old && old.id && old.id !== a.id) ASSETS.delete(old.id).catch(() => {});
    lfMsg(`Poster added for ${t} (${Math.round((a.sizeBytes || blob.size) / 1024)} KB).`);
  } catch (e) {
    lfMsg(
      e && e.message && /unsupported/i.test(e.code || '')
        ? e.message
        : "Couldn't add that picture. Try a JPEG or PNG.",
    );
  }
});
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Hooks into earlier code                                                      │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Money -> Life: an open cinema purchase in "Where it went" gets a "See in     │
// │ Life" button. renderItems() is wrapped to also redraw Today and Life. Then   │
// │ the live sync of plan/life and the first draw.                               │
// └──────────────────────────────────────────────────────────────────────────────┘
{
  const _ir = itemRow;
  itemRow = function (d, j, x) {
    let h = _ir(d, j, x);
    if (isCinema(x) && openIt === d + '|' + j)
      h = h.replace(
        '<div class="itact">',
        `<div class="itact"><button type="button" data-golife="${esc(x.id)}">See in Life</button>`,
      );
    return h;
  };
}
{
  const _ri = renderItems;
  renderItems = function () {
    _ri.apply(this, arguments);
    try {
      renderToday();
    } catch (e) {}
    try {
      renderLife();
    } catch (e) {}
  };
}
addEventListener('appview', (e) => {
  try {
    if (e.detail === 'today') renderToday();
    if (e.detail === 'life') renderLife();
  } catch (x) {}
});
{
  let n = 0;
  const iv = setInterval(() => {
    if (dbRef) {
      clearInterval(iv);
      dbRef.doc('plan/life').onSnapshot(
        (sn) => {
          if (sn.metadata && sn.metadata.fromCache && !sn.exists) return;
          LIFE = sn.exists ? JSON.parse(JSON.stringify(sn.data())) : { rate: {}, poster: {} };
          if (LIFE.queue)
            for (const k in LIFE.queue)
              if ((LIFE.poster || {})[k] || POSTERS[k]) delete LIFE.queue[k];
          if (!LIFE.rate) LIFE.rate = {};
          if (!LIFE.poster) LIFE.poster = {};
          try {
            renderLife();
            renderToday();
          } catch (e) {}
        },
        () => {},
      );
    } else if (++n > 120) clearInterval(iv);
  }, 500);
}
try {
  renderToday();
  renderLife();
} catch (e) {}
