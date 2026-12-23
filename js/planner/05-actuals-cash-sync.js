// ╔══════════════════════════════════════════════════════════════════════════════╗
// ║ 05 · Actuals, cash log, database sync                                        ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ View: Money > Actuals and cash (#actual)                                     ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ Defines:                                                                     ║
// ║ - A: actual spending typed in per month, {"2027-01": {lineId: amount}}       ║
// ║ - C: the cash log, one entry per withdrawal or cash spend                    ║
// ║ - esc(s): HTML-escape. Used by every later file.                             ║
// ║ - dbRef: the account database once connected; null = this browser only       ║
// ║ - savePlan(): saves {S, I, E} to plan/main, 700ms after the last change      ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ Database docs: actuals/<YYYY-MM>, cash/<id>, plan/main                       ║
// ║ Browser copies: AKEY and CKEY (js/constants.js)                              ║
// ╚══════════════════════════════════════════════════════════════════════════════╝
let A = {},
  cur = Math.min(11, new Date().getFullYear() > 2026 ? new Date().getMonth() : 0),
  dbRef = null,
  planLoaded = false;
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Monthly actuals                                                              │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ mk(i): "2027-01"... mAct(i): that month's actual total, or null if nothing   │
// │ is logged. The Cash line comes from the cash log's withdrawals, not from     │
// │ typing.                                                                      │
// │ drawLC(): running total, plan (dashed) vs actual. renderLog(): the table.    │
// └──────────────────────────────────────────────────────────────────────────────┘
const mk = (i) => '2027-' + String(i + 1).padStart(2, '0');
$('mt').innerHTML = MN.map(
  (m, i) => `<button type="button" role="tab" data-m="${i}">${m}</button>`,
).join('');
$('lb').innerHTML = L.map(
  (l) =>
    `<tr><td>${l.n}</td><td id="lp-${l.id}"></td><td><input type="number" inputmode="numeric" min="0" step="1" id="la-${l.id}" aria-label="${l.n} actual"></td><td id="ld-${l.id}"></td></tr>`,
).join('');
const mAct = (i) => {
  const v = A[mk(i)] || {},
    cw = typeof cashW === 'function' ? cashW(i) : null;
  const ks = Object.keys(v).filter((k) => k !== 'cash');
  if (!ks.length && cw === null) return null;
  return ks.reduce((a, k) => a + (+v[k] || 0), 0) + (cw || 0);
};
function drawLC() {
  const svg = $('lc'),
    w = svg.clientWidth || 600,
    hh = 240,
    pl = 56,
    pr = 12,
    pt = 12,
    pb = 26,
    tot = L.reduce((a, l) => a + S[l.id], 0);
  const plan = MN.map((_, i) => tot * (i + 1));
  const act = [];
  let run = 0,
    last = -1;
  for (let i = 0; i < 12; i++) {
    const v = mAct(i);
    if (v !== null) last = i;
  }
  for (let i = 0; i <= last; i++) {
    run += mAct(i) || 0;
    act.push(run);
  }
  const mx = Math.max(plan[11], ...act, 1) * 1.05,
    x = (i) => pl + ((w - pl - pr) * i) / 11,
    y = (v) => pt + (hh - pt - pb) * (1 - v / mx);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => (mx / 1.05) * f);
  let s = ticks
    .map(
      (t) =>
        `<line x1="${pl}" x2="${w - pr}" y1="${y(t)}" y2="${y(t)}" stroke="var(--line)"/><text x="${pl - 8}" y="${y(t) + 4}" text-anchor="end">${t >= 1e3 ? '₱' + Math.round(t / 1e3) + 'k' : '₱0'}</text>`,
    )
    .join('');
  s += MN.map((m, i) =>
    w < 480 && i % 2 ? '' : `<text x="${x(i)}" y="${hh - 6}" text-anchor="middle">${m}</text>`,
  ).join('');
  s += `<polyline fill="none" stroke="var(--g5)" stroke-width="2.5" stroke-dasharray="6 5" points="${plan.map((v, i) => x(i) + ',' + y(v)).join(' ')}"/>`;
  if (act.length) {
    s +=
      `<polyline fill="none" stroke="var(--blue)" stroke-width="3" stroke-linejoin="round" points="${act.map((v, i) => x(i) + ',' + y(v)).join(' ')}"/>` +
      act
        .map(
          (v, i) =>
            `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="var(--blue)"><title>${MN[i]}: ${peso(v)} spent so far</title></circle>`,
        )
        .join('');
  } else
    s += `<text x="${(pl + w) / 2}" y="${hh / 2}" text-anchor="middle" style="font-size:14px">Log your first month below to see the actual line</text>`;
  svg.setAttribute('viewBox', `0 0 ${w} ${hh}`);
  svg.innerHTML = s;
  const n = last + 1,
    pS = tot * n,
    aS = act.length ? act[act.length - 1] : 0,
    d = pS - aS;
  $('tPlan').textContent = peso(pS);
  $('tPlanL').textContent = n ? `planned, Jan–${MN[last]}` : 'planned so far';
  $('tAct').textContent = peso(aS);
  $('tDiff').textContent = peso(Math.abs(d));
  $('tDiffL').textContent = d >= 0 ? 'under plan' : 'over plan';
  $('tDiff').className = d >= 0 ? 'dn' : 'up';
}
function renderLog() {
  for (const b of $('mt').children) {
    const i = +b.dataset.m;
    b.classList.toggle('on', i === cur);
    b.setAttribute('aria-selected', i === cur);
    b.classList.toggle('has', mAct(i) !== null);
  }
  const v = A[mk(cur)] || {};
  let tp = 0,
    ta = 0,
    any = false;
  for (const l of L) {
    const p = S[l.id];
    tp += p;
    $('lp-' + l.id).textContent = peso(p);
    const e = $('la-' + l.id);
    let a = v[l.id];
    if (l.id === 'cash') {
      const cw = cashW(cur);
      a = cw === null ? undefined : cw;
      e.readOnly = true;
      e.title = 'From the cash log below';
    }
    if (document.activeElement !== e) e.value = a === undefined || a === null ? '' : a;
    const d = $('ld-' + l.id);
    if (a === undefined || a === null || a === '') {
      d.textContent = '';
      d.className = '';
    } else {
      any = true;
      ta += +a;
      const df = +a - p;
      d.textContent = (df > 0 ? '+' : df < 0 ? '−' : '') + peso(Math.abs(df));
      d.className = df > 0 ? 'up' : df < 0 ? 'dn' : '';
    }
  }
  $('lfP').textContent = peso(tp);
  $('lfA').textContent = any ? peso(ta) : '';
  const fd = ta - tp;
  $('lfD').textContent = any ? (fd > 0 ? '+' : fd < 0 ? '−' : '') + peso(Math.abs(fd)) : '';
  $('lfD').className = any ? (fd > 0 ? 'up' : 'dn') : '';
  drawLC();
}
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Saving actuals                                                               │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ queue(path, fn): waits 700ms after the last change to a doc before writing   │
// │ it.                                                                          │
// └──────────────────────────────────────────────────────────────────────────────┘
const ro = new ResizeObserver(() => drawLC());
ro.observe($('lc'));
const timers = {};
function queue(path, fn) {
  clearTimeout(timers[path]);
  timers[path] = setTimeout(() => {
    delete timers[path];
    fn();
  }, 700);
}
function saveAct(key) {
  if (dbRef) {
    queue(key, () =>
      dbRef
        .doc('actuals/' + key)
        .set({ v: A[key] || {} })
        .then(() => {
          $('sync').textContent = 'Saved to your account.';
        })
        .catch(() => {
          $('sync').textContent = 'Could not save. Your entries stay in this browser for now.';
        }),
    );
  }
  try {
    localStorage.setItem(AKEY, JSON.stringify(A));
  } catch (e) {}
}
try {
  const s = JSON.parse(localStorage.getItem(AKEY) || 'null');
  if (s && typeof s === 'object') A = s;
} catch (e) {}
document.addEventListener('input', (e) => {
  const t = e.target;
  if (!t.id.startsWith('la-')) return;
  const id = t.id.slice(3),
    k = mk(cur);
  A[k] = { ...(A[k] || {}) };
  if (t.value === '') delete A[k][id];
  else A[k][id] = Math.max(0, +t.value || 0);
  saveAct(k);
  renderLog();
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-m]');
  if (b) {
    cur = +b.dataset.m;
    renderLog();
    renderCash();
  }
});

// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Cash log                                                                     │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Entry: {id, k: "w" withdrawal | "s" spend, amt, d "2027-MM-DD", t time       │
// │ added, note, cat}. CATS (config/buckets.json) are the spend categories.      │
// │ Withdrawals set the Cash line's actual; spends show where the cash went.     │
// │ What is left is "Not accounted for".                                         │
// └──────────────────────────────────────────────────────────────────────────────┘
let C = [],
  cType = 'w',
  cCat = 'Food',
  lastDel = null;
try {
  const s = JSON.parse(localStorage.getItem(CKEY) || 'null');
  if (Array.isArray(s)) C = s;
} catch (e) {}
const saveCLocal = () => {
  try {
    localStorage.setItem(CKEY, JSON.stringify(C));
  } catch (e) {}
};
$('cCats').innerHTML = CATS.map((c) => `<button type="button" data-cc="${c}">${c}</button>`).join(
  '',
);
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const cMonth = (i) => C.filter((e) => typeof e.d === 'string' && e.d.slice(0, 7) === mk(i));
const cashW = (i) => {
  const m = cMonth(i).filter((e) => e.k === 'w');
  return m.length ? m.reduce((a, e) => a + (+e.amt || 0), 0) : null;
};
function defDate() {
  const t = new Date();
  if (t.getFullYear() === 2027 && t.getMonth() === cur)
    return `2027-${String(cur + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  return mk(cur) + '-01';
}
function renderCash() {
  $('cTitle').textContent = 'Cash in ' + MN[cur] + ' 2027';
  const m = cMonth(cur),
    w = m.filter((e) => e.k === 'w').reduce((a, e) => a + (+e.amt || 0), 0),
    s = m.filter((e) => e.k === 's').reduce((a, e) => a + (+e.amt || 0), 0);
  $('cW').textContent = peso(w);
  $('cS').textContent = peso(s);
  $('cU').textContent = peso(Math.max(0, w - s));
  for (const b of $('cType').children) b.classList.toggle('on', b.dataset.ct === cType);
  $('cCats').hidden = cType !== 's';
  for (const b of $('cCats').children) b.classList.toggle('on', b.dataset.cc === cCat);
  const dd = $('cDate');
  if (!dd.value || dd.value.slice(0, 7) !== mk(cur)) dd.value = defDate();
  const list = [...m].sort((a, b) => (b.d + b.t).localeCompare(a.d + a.t));
  $('cList').innerHTML = list.length
    ? list
        .map(
          (e) =>
            `<div class="ce"><span class="dt">${esc(MN[+e.d.slice(5, 7) - 1] + ' ' + +e.d.slice(8, 10))}</span><span>${e.k === 'w' ? 'Withdrawal' : esc(e.cat || 'Other')}${e.note ? `<small>${esc(e.note)}</small>` : ''}</span><span class="am ${e.k === 'w' ? 'w' : ''}">${e.k === 'w' ? '+' : ''}${peso(+e.amt || 0)}</span><button type="button" data-del="${esc(e.id)}" aria-label="Delete entry">×</button></div>`,
        )
        .join('')
    : '<p class="note">Nothing logged for this month yet.</p>';
  const by = {};
  for (const e of m)
    if (e.k === 's') by[e.cat || 'Other'] = (by[e.cat || 'Other'] || 0) + (+e.amt || 0);
  const rows = Object.entries(by).sort((a, b) => b[1] - a[1]);
  if (w > s) rows.push(['Not accounted for', w - s]);
  $('cBreak').innerHTML = rows.length ? bars(rows, (k) => k !== 'Not accounted for') : '';
}
function putCash(e) {
  C = [...C.filter((x) => x.id !== e.id), e];
  saveCLocal();
  if (dbRef)
    dbRef
      .doc('cash/' + e.id)
      .set(e)
      .catch(() => {
        $('cMsg').textContent = 'Could not save to your account. It is kept in this browser.';
      });
  render();
}
function delCash(id) {
  const e = C.find((x) => x.id === id);
  if (!e) return;
  lastDel = e;
  C = C.filter((x) => x.id !== id);
  saveCLocal();
  if (dbRef)
    dbRef
      .doc('cash/' + id)
      .delete()
      .catch(() => {});
  $('cMsg').innerHTML = 'Entry deleted. <button type="button" id="cUndo">Undo</button>';
  render();
}
$('cForm').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const amt = Math.round(+$('cAmt').value || 0),
    d = $('cDate').value;
  if (amt <= 0 || !/^2027-\d\d-\d\d$/.test(d)) {
    $('cMsg').textContent = 'Enter an amount and a 2027 date.';
    return;
  }
  const e = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    k: cType,
    amt,
    d,
    t: new Date().toISOString(),
    note: $('cNote').value.trim().slice(0, 80),
  };
  if (cType === 's') e.cat = cCat;
  const mi = +d.slice(5, 7) - 1;
  if (mi !== cur) {
    cur = mi;
  }
  putCash(e);
  $('cAmt').value = '';
  $('cNote').value = '';
  $('cMsg').textContent = cType === 'w' ? 'Withdrawal added.' : 'Added.';
  $('cAmt').focus();
});
document.addEventListener('click', (e) => {
  const t = e.target;
  const ct = t.closest('button[data-ct]');
  if (ct) {
    cType = ct.dataset.ct;
    renderCash();
    return;
  }
  const cc = t.closest('button[data-cc]');
  if (cc) {
    cCat = cc.dataset.cc;
    renderCash();
    return;
  }
  const dl = t.closest('button[data-del]');
  if (dl) {
    delCash(dl.dataset.del);
    return;
  }
  if (t.id === 'cUndo' && lastDel) {
    const e2 = lastDel;
    lastDel = null;
    putCash(e2);
    $('cMsg').textContent = 'Restored.';
  }
});
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Database sync                                                                │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Connects with window.claude.use("db"). Until it connects (or outside         │
// │ claude.ai), everything is saved in this browser only.                        │
// │                                                                              │
// │ Listens to actuals, cash and plan/main. The first plan/main snapshot loads   │
// │ S, I and E. Later ones come from other devices and are applied unless you    │
// │ are dragging a slider or a save is waiting. applyingRemote stops that change │
// │ from being saved straight back.                                              │
// └──────────────────────────────────────────────────────────────────────────────┘
let applyingRemote = false;
const savePlan = () => {
  if (applyingRemote) return;
  if (dbRef && planLoaded)
    queue('plan', () =>
      dbRef
        .doc('plan/main')
        .set({ S, I, E })
        .catch(() => {}),
    );
};
(async () => {
  const tm = setTimeout(() => {
    if (!dbRef) $('sync').textContent = 'Saving in this browser only.';
  }, 10000);
  let db = null;
  try {
    db = await window.claude?.use?.('db');
  } catch (e) {}
  clearTimeout(tm);
  if (!db) {
    $('sync').textContent = 'Saving in this browser only.';
    return;
  }
  dbRef = db;
  $('sync').textContent = 'Saved to your account, on any device.';
  db.collection('actuals').onSnapshot(
    (q) => {
      for (const d of q.docs) {
        const k = d.id,
          data = d.data();
        if (
          document.activeElement &&
          document.activeElement.id &&
          document.activeElement.id.startsWith('la-') &&
          k === mk(cur)
        )
          continue;
        A[k] = { ...(data.v || {}) };
      }
      renderLog();
    },
    () => {
      $('sync').textContent = 'Could not reach your saved entries.';
    },
  );
  db.collection('cash').onSnapshot(
    (q) => {
      if (q.metadata && q.metadata.fromCache && !q.docs.length) return;
      const remote = q.docs.map((d) => ({ ...d.data(), id: d.id }));
      const ids = new Set(remote.map((x) => x.id));
      const localOnly = C.filter((x) => !ids.has(x.id));
      C = [...remote, ...localOnly];
      for (const x of localOnly)
        db.doc('cash/' + x.id)
          .set(x)
          .catch(() => {});
      saveCLocal();
      renderLog();
      renderCash();
    },
    () => {},
  );
  db.doc('plan/main').onSnapshot(
    (sn) => {
      if (sn.metadata && sn.metadata.fromCache && !sn.exists) return;
      if (sn.exists && !planLoaded) {
        const d = sn.data();
        if (d.S) for (const k in d.S) if (k in S) S[k] = +d.S[k] || 0;
        if (d.I)
          for (const k in I0)
            if (k in d.I) I[k] = typeof I0[k] === 'boolean' ? !!d.I[k] : +d.I[k] || 0;
        if (d.E) {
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
            if (k in d.E) E[k] = +d.E[k] || 0;
          if (typeof d.E.opt === 'string') E.opt = d.E.opt;
          if (typeof d.E.nwH === 'string') E.nwH = d.E.nwH;
          if (d.E.ess) E.ess = { ...d.E.ess };
          if (d.E.end && typeof d.E.end === 'object') E.end = { ...d.E.end };
          if (d.E.cut && typeof d.E.cut === 'object') E.cut = JSON.parse(JSON.stringify(d.E.cut));
          if (d.E.chk && typeof d.E.chk === 'object') E.chk = JSON.parse(JSON.stringify(d.E.chk));
          if (d.E.spend && typeof d.E.spend === 'object')
            E.spend = JSON.parse(JSON.stringify(d.E.spend));
          if (d.E.cc && typeof d.E.cc === 'object') E.cc = JSON.parse(JSON.stringify(d.E.cc));
          if (d.E.paid && typeof d.E.paid === 'object')
            E.paid = JSON.parse(JSON.stringify(d.E.paid));
          if (Array.isArray(d.E.lumps)) E.lumps = JSON.parse(JSON.stringify(d.E.lumps));
          if (Array.isArray(d.E.nwG)) E.nwG = JSON.parse(JSON.stringify(d.E.nwG));
          if (Array.isArray(d.E.lp)) E.lp = JSON.parse(JSON.stringify(d.E.lp));
        }
        render();
      }
      if (!planLoaded) {
        planLoaded = true;
        if (!sn.exists) savePlan();
        return;
      }
      if (sn.exists && !dragStart && !(sn.metadata && sn.metadata.hasPendingWrites)) {
        const d = sn.data();
        if (
          JSON.stringify({ S: d.S, I: d.I, E: d.E }) !== JSON.stringify({ S, I, E }) &&
          !timers.plan
        ) {
          applyingRemote = true;
          try {
            if (d.S) for (const k in d.S) if (k in S) S[k] = +d.S[k] || 0;
            if (d.I)
              for (const k in I0)
                if (k in d.I) I[k] = typeof I0[k] === 'boolean' ? !!d.I[k] : +d.I[k] || 0;
            if (d.E) {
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
                if (k in d.E) E[k] = +d.E[k] || 0;
              if (typeof d.E.opt === 'string') E.opt = d.E.opt;
              if (typeof d.E.nwH === 'string') E.nwH = d.E.nwH;
              if (d.E.ess) E.ess = { ...d.E.ess };
              if (d.E.end) E.end = { ...d.E.end };
              if (d.E.cut) E.cut = JSON.parse(JSON.stringify(d.E.cut));
              if (d.E.chk && typeof d.E.chk === 'object')
                E.chk = JSON.parse(JSON.stringify(d.E.chk));
              if (d.E.spend && typeof d.E.spend === 'object')
                E.spend = JSON.parse(JSON.stringify(d.E.spend));
              if (d.E.cc && typeof d.E.cc === 'object') E.cc = JSON.parse(JSON.stringify(d.E.cc));
              if (d.E.paid && typeof d.E.paid === 'object')
                E.paid = JSON.parse(JSON.stringify(d.E.paid));
              if (Array.isArray(d.E.lumps)) E.lumps = JSON.parse(JSON.stringify(d.E.lumps));
              if (Array.isArray(d.E.nwG)) E.nwG = JSON.parse(JSON.stringify(d.E.nwG));
              if (Array.isArray(d.E.lp)) E.lp = JSON.parse(JSON.stringify(d.E.lp));
            }
            save();
            saveI();
            saveE();
            render();
          } finally {
            applyingRemote = false;
          }
        }
      }
    },
    () => {},
  );
})();
