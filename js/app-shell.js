// ╔══════════════════════════════════════════════════════════════════════════════╗
// ║ app-shell.js · views, sidebar, tab bar, #links                               ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ Runs before the planner block. It takes the <section>s that index.html       ║
// ║ already has and moves them into five views: Today, Money, Life, Food and     ║
// ║ Savings.                                                                     ║
// ║                                                                              ║
// ║ - Sidebar on wide screens (Mac), bottom tab bar on phones (900px or less).   ║
// ║ - Every #link click switches to the right view, then scrolls to the section. ║
// ║ - Remembers the last view in localStorage "appView".                         ║
// ║ - Scroll-spy lights up the section chip you are looking at.                  ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ Defines:  window.APP.go(target, section) and APP.view()                      ║
// ║ Fires:    an "appview" event on every view change (11-life-movies.js         ║
// ║           listens)                                                           ║
// ║ Edit:     the list V below to move a section to another view.                ║
// ╚══════════════════════════════════════════════════════════════════════════════╝
(() => {
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ View icons (inline SVG)                                                    │
  // └────────────────────────────────────────────────────────────────────────────┘
  const I = {
    today:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>',
    money:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="2.5" y="6" width="19" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.8"/><path d="M6 9.5v5M18 9.5v5" stroke-linecap="round"/></svg>',
    life: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M3 9h18M8 4.5 10 9M14 4.5 16 9" stroke-linecap="round"/><path d="m10.5 12.5 4 2.2-4 2.2z" fill="currentColor" stroke="none"/></svg>',
    food: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3v7.5M4.5 3v5a2.5 2.5 0 0 0 5 0V3M7 10.5V21"/><path d="M17 21V3c-2.2 1-3.5 3.6-3.5 7 0 1.7 1.2 3 3.5 3"/></svg>',
    savings:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.5 12 4l9 5.5"/><path d="M5 10v7.5M9.7 10v7.5M14.3 10v7.5M19 10v7.5M3 20h18"/></svg>',
  };
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Views and their sections                                                   │
  // ├────────────────────────────────────────────────────────────────────────────┤
  // │ V = [viewId, label, [[sectionElementId, label], ...]]. Order here is the   │
  // │ order in the sidebar and the chips.                                        │
  // └────────────────────────────────────────────────────────────────────────────┘
  const V = [
    [
      'today',
      'Today',
      [
        ['today', 'Today'],
        ['week', 'Free cash'],
        ['checkin', 'Payday check-ins'],
      ],
    ],
    [
      'money',
      'Money',
      [
        ['plan', '2027 plan'],
        ['money', 'Income'],
        ['cutoff', 'Payday budget'],
        ['sinking', 'Sinking funds'],
        ['end', 'Where 2027 ends up'],
        ['spend', 'Grab and categories'],
        ['inst', 'Installments'],
        ['actual', 'Actuals and cash'],
        ['cards', 'Credit cards'],
        ['history', 'History'],
      ],
    ],
    ['life', 'Life', [['life', 'Movies']]],
    [
      'food',
      'Food',
      [
        ['meals', 'Overview'],
        ['dishes', 'Places and dishes'],
      ],
    ],
    [
      'savings',
      'Savings',
      [
        ['networth', 'Net worth'],
        ['health', 'Money health'],
        ['save', 'Pay yourself first'],
        ['loan', 'Loan and essentials'],
        ['amort', 'Loan payoff'],
      ],
    ],
  ];
  const $ = (id) => document.getElementById(id);
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Pay yourself first moves out of Income into Savings                        │
  // └────────────────────────────────────────────────────────────────────────────┘
  const pyf = $('pyf');
  if (pyf) {
    $('saveW').appendChild(pyf);
    pyf.querySelector('h2')?.remove();
    const w = $('money')?.querySelector('.wrap');
    if (w) {
      w.classList.remove('g2');
      w.classList.add('solo');
    }
  }
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Build the chrome                                                           │
  // ├────────────────────────────────────────────────────────────────────────────┤
  // │ Sidebar + view containers (#v-today, #v-money, ...) + bottom tab bar. The  │
  // │ page's sections are physically moved into their view; the footer goes into │
  // │ Money.                                                                     │
  // └────────────────────────────────────────────────────────────────────────────┘
  const app = document.createElement('div');
  app.id = 'app';
  app.innerHTML =
    `<aside id="sb" aria-label="Planner"><div class="brand"><b>Planner</b><small>pat · 2027</small></div><div class="sbl">Views</div>` +
    V.map(
      ([v, n, ss]) =>
        `<a class="sbv" href="#${v}" data-v="${v}">${I[v]}<span>${n}</span></a><div class="sbsw" data-sv="${v}"><ul>${ss.length > 1 ? ss.map(([id, t]) => `<li><a href="#${id}" data-s="${id}">${t}</a></li>`).join('') : ''}</ul></div>`,
    ).join('') +
    `<div class="sbft">Saved to your account, on any device.</div></aside><main id="vw"><div id="vchips"></div></main>`;
  const first = document.body.querySelector('section.band,header.band');
  document.body.insertBefore(app, first);
  const main = $('vw');
  for (const [v, , ss] of V) {
    const d = document.createElement('div');
    d.className = 'view';
    d.id = 'v-' + v;
    d.dataset.v = v;
    for (const [id] of ss) {
      const el = $(id);
      if (el) d.appendChild(el);
    }
    main.appendChild(d);
  }
  const ft = document.querySelector('footer.band');
  if (ft) $('v-money').appendChild(ft);
  const tb = document.createElement('nav');
  tb.id = 'tb';
  tb.setAttribute('aria-label', 'Views');
  tb.innerHTML = V.map(
    ([v, n]) => `<a href="#${v}" data-v="${v}">${I[v]}<span>${n}</span></a>`,
  ).join('');
  document.body.appendChild(tb);
  const old = $('jn');
  if (old) old.remove();
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Switching views and scrolling                                              │
  // ├────────────────────────────────────────────────────────────────────────────┤
  // │ secOf(id): which view a view id or section id lives in.                    │
  // │ scrollToEl(): eased scroll that stops if you scroll yourself.              │
  // │ setView(v): shows one view, remembers scroll per view, updates the title.  │
  // │ go(target, section): what every link calls.                                │
  // └────────────────────────────────────────────────────────────────────────────┘
  const secOf = (id) => {
    for (const [v, , ss] of V) if (v === id || ss.some((s) => s[0] === id)) return v;
    const el = $(id);
    const vw = el && el.closest('.view');
    return vw ? vw.dataset.v : null;
  };
  const rm = () => matchMedia('(prefers-reduced-motion: reduce)').matches,
    phone = () => matchMedia('(max-width:900px)').matches;
  let cur = null,
    lock = 0;
  const pos = {};
  const ez = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function scrollToEl(el, smooth) {
    const off = phone() ? 58 : 12,
      to = Math.max(0, el.getBoundingClientRect().top + scrollY - off),
      from = scrollY,
      d = to - from;
    if (!smooth || rm() || Math.abs(d) < 2) {
      scrollTo(0, to);
      return;
    }
    const dur = Math.min(900, Math.max(380, 260 + Math.abs(d) * 0.12)),
      t0 = performance.now();
    lock = 1;
    const step = (now) => {
      const t = Math.min(1, (now - t0) / dur);
      scrollTo(0, from + d * ez(t));
      if (t < 1 && lock) requestAnimationFrame(step);
      else {
        lock = 0;
        spy();
      }
    };
    requestAnimationFrame(step);
  }
  function setView(v) {
    if (v === cur) return false;
    if (cur) pos[cur] = scrollY;
    const prev = cur;
    cur = v;
    document.querySelectorAll('.view').forEach((x) => {
      const on = x.dataset.v === v;
      x.classList.toggle('on', on);
      x.classList.remove('in');
      if (on && prev && !rm()) {
        void x.offsetWidth;
        x.classList.add('in');
      }
    });
    document.querySelectorAll('[data-v]').forEach((a) => {
      if (a.tagName !== 'A') return;
      const on = a.dataset.v === v;
      a.classList.toggle('on', on);
      if (on) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    document.querySelectorAll('.sbsw').forEach((w) => w.classList.toggle('on', w.dataset.sv === v));
    const ss = V.find((x) => x[0] === v)[2];
    $('vchips').innerHTML =
      ss.length > 1
        ? `<div>${ss.map(([id, t]) => `<a href="#${id}" data-s="${id}">${t}</a>`).join('')}</div>`
        : '';
    try {
      localStorage.setItem('appView', v);
    } catch (e) {}
    document.title = V.find((x) => x[0] === v)[1] + ' · 2027 planner';
    requestAnimationFrame(() => {
      dispatchEvent(new Event('resize'));
      dispatchEvent(new CustomEvent('appview', { detail: v }));
    });
    return true;
  }
  function go(target, sec, smooth = true) {
    const v = secOf(target) || 'today',
      changed = setView(v);
    const s = sec || (target !== v ? target : null);
    if (s && $(s)) {
      requestAnimationFrame(() => scrollToEl($(s), !changed && smooth));
    } else {
      scrollTo(0, changed ? pos[v] || 0 : 0);
    }
    history.replaceState(null, '', '#' + (s || v));
    setTimeout(spy, 60);
  }
  window.APP = { go, view: () => cur };
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Scroll-spy                                                                 │
  // ├────────────────────────────────────────────────────────────────────────────┤
  // │ Marks the section whose top is above 30% of the screen as current, and     │
  // │ keeps its chip in view on phones.                                          │
  // └────────────────────────────────────────────────────────────────────────────┘
  function spy() {
    if (lock || !cur) return;
    const ss = V.find((x) => x[0] === cur)[2];
    if (ss.length < 2) return;
    const y = innerHeight * 0.3;
    let id = ss[0][0];
    for (const [sid] of ss) {
      const el = $(sid);
      if (el && el.getBoundingClientRect().top <= y) id = sid;
    }
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4)
      id = ss[ss.length - 1][0];
    document
      .querySelectorAll('a[data-s]')
      .forEach((a) => a.classList.toggle('on', a.dataset.s === id));
    const c = document.querySelector('#vchips a.on');
    if (c && phone()) {
      const box = $('vchips'),
        l = c.offsetLeft - box.clientWidth / 2 + c.offsetWidth / 2;
      if (Math.abs(box.scrollLeft - l) > 4)
        box.scrollTo({ left: l, behavior: rm() ? 'auto' : 'smooth' });
    }
  }
  let tk = 0;
  addEventListener(
    'scroll',
    () => {
      if (!tk) {
        tk = 1;
        requestAnimationFrame(() => {
          tk = 0;
          spy();
        });
      }
    },
    { passive: true },
  );
  addEventListener(
    'wheel',
    () => {
      lock = 0;
    },
    { passive: true },
  );
  addEventListener(
    'touchstart',
    () => {
      lock = 0;
    },
    { passive: true },
  );
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Links                                                                      │
  // ├────────────────────────────────────────────────────────────────────────────┤
  // │ Every in-page link (href="#...") works across views. The browser's own     │
  // │ back/forward (hashchange) goes through go() too.                           │
  // └────────────────────────────────────────────────────────────────────────────┘
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
    const id = a.getAttribute('href').slice(1);
    if (!id) return;
    const v = V.find((x) => x[0] === id);
    if (v) {
      e.preventDefault();
      go(id);
      return;
    }
    if (secOf(id)) {
      e.preventDefault();
      go(id, id);
    }
  });
  addEventListener('hashchange', () => {
    const id = location.hash.slice(1);
    if (id && secOf(id)) go(id, V.some((x) => x[0] === id) ? null : id, false);
  });
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Start-up                                                                   │
  // ├────────────────────────────────────────────────────────────────────────────┤
  // │ Open the view named in the URL #hash, else the last one used, else Today.  │
  // └────────────────────────────────────────────────────────────────────────────┘
  let start = location.hash.slice(1),
    sv = null;
  try {
    sv = localStorage.getItem('appView');
  } catch (e) {}
  if (start && secOf(start)) {
    setView(secOf(start));
    if (!V.some((x) => x[0] === start))
      setTimeout(() => {
        const el = $(start);
        if (el) scrollToEl(el, false);
      }, 400);
  } else setView(sv && V.some((x) => x[0] === sv) ? sv : 'today');
})();
