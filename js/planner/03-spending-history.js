// ╔══════════════════════════════════════════════════════════════════════════════╗
// ║ 03 · Spending history ("Where it went")                                      ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ Views: Money > Grab and categories (#spend), History (#history)              ║
// ║ Data: TX from data/transactions/, H (Grab totals per year) from              ║
// ║ data/grab-by-year.json                                                       ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ A TX.r row is an array:                                                      ║
// ║   [0] year (0 = 2024)   [1] month*100 + day (0 = no date)                    ║
// ║   [2] category index into TX.c (after your tags)                             ║
// ║   [3] merchant group, TX.g   [4] merchant, TX.m   [5] amount                 ║
// ║   [6] kind, TX.t   [7] source, TX.s                                          ║
// ║   [8] original category and [9] row number: both added on load               ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ Your edits, keyed by row number (so never reorder TX.r):                     ║
// ║ - TC (tags): change a category by "g<group>", "m<merchant>" or "r<row>". A   ║
// ║   row tag beats a merchant tag, which beats a group tag.                     ║
// ║ - HI (items): per row, a new name n, a note and a split into parts.          ║
// ║ Saved in localStorage (TCK, HIK) and in the database doc plan/htags.         ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ Defines:  HY (filters, sort), hist2() (the redraw), applyTags(), flipList()  ║
// ║           (also used by 09)                                                  ║
// ╚══════════════════════════════════════════════════════════════════════════════╝
const HY = { f: { c: null, g: null, m: null }, sort: 'date', all: false, sall: false };
let TC = {};
try {
  TC = JSON.parse(localStorage.getItem(TCK) || '{}') || {};
} catch (e) {
  TC = {};
}
let HI = {},
  hOpen = null;
try {
  HI = JSON.parse(localStorage.getItem(HIK) || '{}') || {};
} catch (e) {
  HI = {};
}
const hr2 = (v) => Math.round(v * 100) / 100;
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Saving tags and splits                                                       │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ The block below waits for the database (dbRef, set in 05) for up to 20       │
// │ seconds, then listens to plan/htags. Changes from another device land here.  │
// │ If the doc doesn't exist yet, local edits are uploaded once.                 │
// └──────────────────────────────────────────────────────────────────────────────┘
function saveHT() {
  try {
    localStorage.setItem(TCK, JSON.stringify(TC));
    localStorage.setItem(HIK, JSON.stringify(HI));
  } catch (e) {}
  if (dbRef)
    dbRef
      .doc('plan/htags')
      .set({
        tags: TC,
        items: HI,
        note: 'History edits. tags: {g<group>|m<merchant>|r<TX row index>: category index}. items: {<TX row index>: {n name, note, split:[{n, amt, c category index}]}}.',
      })
      .catch(() => {});
}
{
  let n = 0;
  const iv = setInterval(() => {
    if (typeof dbRef === 'undefined' || !dbRef) {
      if (++n > 40) clearInterval(iv);
      return;
    }
    clearInterval(iv);
    let first = true;
    dbRef.doc('plan/htags').onSnapshot(
      (sn) => {
        if (sn.metadata && sn.metadata.fromCache && !sn.exists) return;
        if (sn.exists) {
          const d = sn.data() || {};
          TC = JSON.parse(JSON.stringify(d.tags || {}));
          const it = JSON.parse(JSON.stringify(d.items || {}));
          for (const k in it) if (it[k] && !it[k].n && !it[k].note && !it[k].split) delete it[k];
          HI = it;
          try {
            localStorage.setItem(TCK, JSON.stringify(TC));
            localStorage.setItem(HIK, JSON.stringify(HI));
          } catch (e) {}
        } else if (first && (Object.keys(TC).length || Object.keys(HI).length)) saveHT();
        first = false;
        applyTags();
        const a = document.activeElement;
        if (!(a && $('bdB') && $('bdB').contains(a) && /INPUT|SELECT/.test(a.tagName))) hist2();
      },
      () => {},
    );
  }, 500);
}
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Applying tags and splits                                                     │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ hPieces(row): one piece per split part, plus the rest, or just the row       │
// │ itself. applyTags(): sets each row's category r[2] from TC.                  │
// └──────────────────────────────────────────────────────────────────────────────┘
function hPieces(r) {
  const sp = (HI[r[9]] || {}).split;
  if (!Array.isArray(sp) || !sp.length) return [r];
  const out = [];
  let used = 0;
  for (const p of sp) {
    const a = +p.amt || 0;
    if (a <= 0) continue;
    used += a;
    const v = [...r];
    v[2] = p.c === undefined || p.c === '' ? r[2] : +p.c;
    v[5] = a;
    v.src = r;
    v.pn = p.n;
    out.push(v);
  }
  const rest = hr2(r[5] - used);
  if (rest > 0.004) {
    const v = [...r];
    v[5] = rest;
    v.src = r;
    v.rest = 1;
    out.push(v);
  }
  return out;
}
function applyTags() {
  TX.r.forEach((r, i) => {
    r[9] = i;
  });
  for (const r of TX.r) {
    if (r[8] === undefined) r[8] = r[2];
    const k = TC['r' + r[9]] ?? TC['m' + r[4]] ?? TC['g' + r[3]];
    r[2] = k !== undefined ? k : r[8];
  }
}
applyTags();
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Filtering                                                                    │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ txY(): every piece in the chosen year. txF(skip): with the category /        │
// │ merchant group / month filters applied. skip leaves one filter out so its    │
// │ own bar list still shows every option.                                       │
// └──────────────────────────────────────────────────────────────────────────────┘
const txY = () => TX.r.filter((r) => r[0] === +yr - 2024).flatMap(hPieces);
const txF = (skip) =>
  txY().filter(
    (r) =>
      (skip === 'c' || HY.f.c === null || r[2] === HY.f.c) &&
      (skip === 'g' || HY.f.g === null || r[3] === HY.f.g) &&
      (skip === 'm' || HY.f.m === null || Math.floor(r[1] / 100) === HY.f.m + 1),
  );
const sumBy = (rows, i) => {
  const o = new Map();
  for (const r of rows) o.set(r[i], (o.get(r[i]) || 0) + r[5]);
  return [...o].sort((a, b) => b[1] - a[1]);
};
const fdate = (r) =>
  r[1] % 100
    ? MN[Math.floor(r[1] / 100) - 1] + ' ' + (r[1] % 100)
    : r[1]
      ? MN[Math.floor(r[1] / 100) - 1]
      : 'Undated';
function cbars(list, names, dim, cap) {
  const sel = HY.f[dim];
  const mx = Math.max(1, ...list.map((x) => x[1]));
  const shown = cap ? list.slice(0, cap) : list;
  return (
    shown
      .map(
        ([k, v]) =>
          `<div class="hb clk${sel === k ? ' sel' : ''}${sel !== null && sel !== k ? ' dim' : ''}" role="button" tabindex="0" data-hf="${dim}" data-hv="${k}" aria-pressed="${sel === k}"><span class="k" title="${esc(names[k])}">${esc(names[k])}</span><div class="t"><div style="width:${(v / mx) * 100}%"></div></div><span class="v">${peso(v)}</span></div>`,
      )
      .join('') || '<p class="note">Nothing here with these filters.</p>'
  );
}
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ flipList(el, render): animated re-render                                     │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Re-renders a list, then slides rows from where they were to where they are   │
// │ now, and fades new rows in. Used here and by 09.                             │
// └──────────────────────────────────────────────────────────────────────────────┘
function flipList(el, render) {
  if (
    !el ||
    !el.children.length ||
    !el.animate ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    render();
    return;
  }
  const sel = '.itr,.ith',
    E = 'cubic-bezier(.45,0,.2,1)',
    key = (n) => {
      if (n.matches('.ith')) return 'd' + n.textContent.slice(0, 24);
      const b = n.querySelector('[data-itopen],[data-hopen]');
      return b ? b.dataset.itopen || 'h' + b.dataset.hopen : null;
    };
  const old = new Map(),
    h0 = el.getBoundingClientRect().height;
  for (const n of el.querySelectorAll(sel)) {
    const k = key(n);
    if (k) old.set(k, n.getBoundingClientRect().top);
  }
  for (const a of el.getAnimations({ subtree: true })) a.cancel();
  render();
  const h1 = el.getBoundingClientRect().height,
    vh = innerHeight;
  for (const n of el.querySelectorAll(sel)) {
    const r = n.getBoundingClientRect();
    if (r.bottom < -40 || r.top > vh + 40) continue;
    const k = key(n);
    if (old.has(k)) {
      const dy = old.get(k) - r.top;
      if (Math.abs(dy) < 1) continue;
      if (Math.abs(dy) > vh)
        n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: E });
      else
        n.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], {
          duration: Math.min(550, 240 + Math.abs(dy) * 0.5),
          easing: E,
        });
    } else
      n.animate(
        [
          { opacity: 0, transform: 'translateY(8px)' },
          { opacity: 1, transform: 'none' },
        ],
        {
          duration: 320,
          easing: E,
          delay: Math.round(Math.min(140, (Math.max(0, r.top) / vh) * 140)),
          fill: 'backwards',
        },
      );
  }
  if (Math.abs(h1 - h0) > 1)
    el.animate(
      [
        { height: h0 + 'px', overflow: 'hidden' },
        { height: h1 + 'px', overflow: 'hidden' },
      ],
      { duration: Math.min(550, 240 + Math.abs(h1 - h0) * 0.5), easing: E },
    );
}
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ One purchase row                                                             │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Tap to open: rename, note, category, split into parts. hEdit(i, fn) changes  │
// │ one row's HI entry, saves, redraws.                                          │
// └──────────────────────────────────────────────────────────────────────────────┘
function hCatOpts(sel, reset) {
  return (
    TX.c
      .map((c, i) => `<option value="${i}"${i === sel ? ' selected' : ''}>${esc(c)}</option>`)
      .join('') + (reset ? `<option value="">${esc(reset)}</option>` : '')
  );
}
function hRow(r) {
  const i = r[9],
    it = HI[i] || {},
    open = hOpen === i,
    split = Array.isArray(it.split) && it.split.length,
    pc = hPieces(r),
    mer = TX.m[r[4]],
    rk = 'r' + i;
  const meta = [it.n ? mer : '', TX.s[r[7]], TX.t[r[6]]].filter(Boolean).join(' · ');
  const tags = split
    ? pc
        .map(
          (p) => `<span class="ittag">${esc(TX.c[p[2]])} ${peso(p[5]).replace(/\.00$/, '')}</span>`,
        )
        .join('')
    : `<span class="ittag${rk in TC ? ' off' : ''}">${esc(TX.c[r[2]])}</span>`;
  let h = `<div class="itr${open ? ' open' : ''}"><button type="button" class="itmain" data-hopen="${i}" aria-expanded="${open}"><span class="tm">${fdate(r)}</span><span class="nm">${esc(it.n || mer)}<small>${esc(meta)}</small>${it.note ? `<em>${esc(it.note)}</em>` : ''}</span><span class="tg">${tags}</span><span class="am">${peso(r[5])}</span></button>`;
  if (open) {
    const orig = TC['m' + r[4]] ?? TC['g' + r[3]] ?? r[8];
    h += `<div class="itx"><label class="f nm">Name<input data-hie="${i}|n" value="${esc(it.n || '')}" placeholder="${esc(mer)}" maxlength="60"></label><label class="f nt">Note<input data-hie="${i}|note" value="${esc(it.note || '')}" maxlength="140" placeholder="What was it for?"></label><label class="f bk">${split ? 'Rest goes to' : 'Category'}<select data-tagk="${rk}">${hCatOpts(r[2], rk in TC ? `Reset to ${TX.c[orig]}` : '')}</select></label><label class="f am">Amount<b>${peso(r[5])}</b></label></div>`;
    if (split) {
      h +=
        `<div class="itsp"><div class="itsph">Split into</div>` +
        it.split
          .map(
            (p, k) =>
              `<div class="itspr"><input data-his="${i}|${k}|n" value="${esc(p.n || '')}" placeholder="What" maxlength="60" aria-label="Part name"><input type="number" inputmode="decimal" step="0.01" min="0" data-his="${i}|${k}|amt" value="${+p.amt || 0}" aria-label="Part amount"><select data-his="${i}|${k}|c" aria-label="Part category">${hCatOpts(p.c === undefined || p.c === '' ? r[2] : +p.c)}</select><button type="button" class="itdel" data-hisd="${i}|${k}" aria-label="Remove part">×</button></div>`,
          )
          .join('');
      const rest = pc.find((p) => p.rest),
        sum = it.split.reduce((t, p) => t + (+p.amt || 0), 0);
      h += `<div class="itsprest">${rest ? `${peso(rest[5])} left over stays in ${esc(TX.c[r[2]])}` : sum > r[5] + 0.004 ? `<span style="color:var(--red)">The parts add up to more than ${peso(r[5])}</span>` : 'Fully split'}</div></div>`;
    }
    h += `<div class="itact"><button type="button" data-hisa="${i}">${split ? '+ Add another part' : 'Split into parts'}</button></div>`;
  }
  return h + `</div>`;
}
function hEdit(i, fn) {
  const o = JSON.parse(JSON.stringify(HI[i] || {}));
  fn(o);
  if (Array.isArray(o.split) && !o.split.length) delete o.split;
  if (Object.keys(o).length) HI[i] = o;
  else delete HI[i];
  saveHT();
  hist2();
}
document.addEventListener('change', (e) => {
  const t = e.target;
  if (!t.dataset) return;
  if (t.dataset.hie) {
    const [i, f] = t.dataset.hie.split('|');
    const v = t.value.trim().slice(0, f === 'note' ? 140 : 60);
    hEdit(i, (o) => {
      if (v) o[f] = v;
      else delete o[f];
    });
    return;
  }
  if (t.dataset.his) {
    const [i, k, f] = t.dataset.his.split('|');
    hEdit(i, (o) => {
      const p = o.split && o.split[+k];
      if (!p) return;
      if (f === 'amt') p.amt = Math.max(0, hr2(+t.value || 0));
      else if (f === 'c') p.c = +t.value;
      else p.n = t.value.trim().slice(0, 60);
    });
  }
});
document.addEventListener('click', (e) => {
  let b;
  if ((b = e.target.closest('[data-hopen]'))) {
    const i = +b.dataset.hopen;
    hOpen = hOpen === i ? null : i;
    hist2();
    return;
  }
  if ((b = e.target.closest('[data-hisa]'))) {
    const i = +b.dataset.hisa,
      r = TX.r[i];
    const rest = (hPieces(r).find((p) => p.rest) || [])[5] || (HI[i] && HI[i].split ? 0 : r[5]);
    hEdit(i, (o) => {
      o.split = [...(o.split || []), { n: '', amt: hr2(rest), c: r[2] }];
    });
    setTimeout(() => {
      const ins = document.querySelectorAll('#bdB .itspr input[data-his$="|n"]');
      const l = ins[ins.length - 1];
      if (l) l.focus();
    }, 50);
    return;
  }
  if ((b = e.target.closest('[data-hisd]'))) {
    const [i, k] = b.dataset.hisd.split('|');
    hEdit(i, (o) => {
      if (o.split) o.split.splice(+k, 1);
    });
  }
});
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ hist2(): redraw the History section                                          │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Year tabs, totals, category / merchant / month bar lists (click to filter),  │
// │ the Grab summary from H, then the breakdown and the purchase list.           │
// └──────────────────────────────────────────────────────────────────────────────┘
function hist2() {
  $('yTabs').innerHTML = ['2024', '2025', '2026']
    .map(
      (y) =>
        `<button type="button" data-y="${y}" class="${y === yr ? 'on' : ''}">${y === '2026' ? '2026 to Dec 12' : y}</button>`,
    )
    .join('');
  const f = txF(),
    t = f.reduce((a, r) => a + r[5], 0),
    anyF = HY.f.c !== null || HY.f.g !== null || HY.f.m !== null;
  const months = HY.f.m !== null ? 1 : yr === '2026' ? 11.4 : 12;
  $('hTot').textContent = peso(t);
  $('hTotL').textContent = anyF
    ? 'total for this selection'
    : yr === '2026'
      ? 'Jan 1 to Dec 12'
      : 'full year';
  $('hAvg').textContent = peso(t / months);
  $('hN').textContent = f.length.toLocaleString('en-US');
  const gi = TX.g.map((n, i) => (n.startsWith('Grab') ? i : -1)).filter((i) => i >= 0),
    gt = f.filter((r) => gi.includes(r[3])).reduce((a, r) => a + r[5], 0);
  $('hGrab').textContent = t ? Math.round((gt / t) * 100) + '%' : '–';
  $('hCat').innerHTML = cbars(sumBy(txF('c'), 2), TX.c, 'c');
  $('hMer').innerHTML = cbars(sumBy(txF('g'), 3), TX.g, 'g', 12);
  const mm = Array(12).fill(0);
  let und = 0;
  for (const r of txF('m')) {
    const mi = Math.floor(r[1] / 100) - 1;
    if (mi >= 0) mm[mi] += r[5];
    else und += r[5];
  }
  const mx = Math.max(1, ...mm);
  $('hMon').innerHTML = mm
    .map(
      (v, i) =>
        `<div class="clk${HY.f.m === i ? ' sel' : ''}${HY.f.m !== null && HY.f.m !== i ? ' dim' : ''}" role="button" tabindex="0" data-hf="m" data-hv="${i}" aria-pressed="${HY.f.m === i}" style="height:${Math.max(v ? 2 : 0, (v / mx) * 100)}%" title="${MN[i]} ${yr}: ${peso(v)}"></div>`,
    )
    .join('');
  $('hMonN').textContent = und
    ? `Plus ${peso(und)} with no date (${TX.r
        .filter((r) => r[0] === +yr - 2024 && !r[1])
        .map((r) => TX.m[r[4]])
        .join(', ')}).`
    : '';
  $('hGr').innerHTML = ['2024', '2025', '2026']
    .map((y) => {
      const x = H.grab[y];
      return `<div><span>${y === '2026' ? '2026 to Dec 12' : y}</span><b>${peso(x.food + x.car)}</b><span>${x.orders} food orders, avg ${peso(x.food / x.orders)} with tips · ${x.rides} rides, ${peso(x.car)}</span></div>`;
    })
    .join('');
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Breakdown                                                                  │
  // ├────────────────────────────────────────────────────────────────────────────┤
  // │ The filters you picked, a bar list one level down (groups, or the          │
  // │ merchants inside one group) with a category picker, then the purchases.    │
  // └────────────────────────────────────────────────────────────────────────────┘
  const parts = [];
  if (HY.f.c !== null) parts.push(['c', TX.c[HY.f.c]]);
  if (HY.f.g !== null) parts.push(['g', TX.g[HY.f.g]]);
  if (HY.f.m !== null) parts.push(['m', MN[HY.f.m] + ' ' + yr]);
  $('bdT').textContent = parts.length
    ? parts.map((x) => x[1]).join(' · ')
    : `Everything in ${yr === '2026' ? '2026 to Dec 12' : yr}`;
  $('bdF').innerHTML =
    parts
      .map(
        ([k, n]) =>
          `<button type="button" data-hx="${k}" aria-label="Remove ${esc(n)}">${esc(n)} ×</button>`,
      )
      .join('') +
    (parts.length > 1 ? '<button type="button" data-hx="all">Clear all</button>' : '');
  $('bdHint').hidden = anyF;
  const g1 = sumBy(f, 3),
    byIdx = HY.f.g !== null || g1.length <= 1 ? 4 : 3,
    split = byIdx === 4 ? sumBy(f, 4) : g1,
    nm = byIdx === 4 ? TX.m : TX.g;
  $('bdSL').textContent =
    byIdx === 4
      ? g1.length === 1
        ? `Inside ${TX.g[g1[0][0]]}`
        : 'By merchant'
      : 'By merchant group';
  const top = split.slice(0, 14),
    rest = split.slice(14),
    smx = Math.max(1, ...top.map((x) => x[1])),
    shown = HY.sall ? split : top;
  const tagSel = (k) => {
    const key = (byIdx === 3 ? 'g' : 'm') + k,
      row = f.find((r) => r[byIdx] === k),
      cur = row ? row[2] : 0,
      orig = row ? row[8] : 0;
    return `<select class="hbtag" data-tagk="${key}" aria-label="Category for ${esc(nm[k])}">${TX.c.map((c, i) => `<option value="${i}"${i === cur ? ' selected' : ''}>${esc(c)}</option>`).join('')}${key in TC ? `<option value="">Reset to ${esc(TX.c[orig])}</option>` : ''}</select>`;
  };
  $('bdS').innerHTML =
    shown
      .map(([k, v]) => {
        const c = f.filter((r) => r[byIdx] === k).length;
        return `<div class="hb${byIdx === 3 ? ' clk' : ''}"${byIdx === 3 ? ` role="button" tabindex="0" data-hf="g" data-hv="${k}"` : ''}><span class="k" title="${esc(nm[k])}">${esc(nm[k])}<small>${c} purchase${c === 1 ? '' : 's'}</small>${tagSel(k)}</span><div class="t"><div style="width:${(v / smx) * 100}%"></div></div><span class="v">${peso(v)}</span></div>`;
      })
      .join('') +
    (rest.length
      ? `${HY.sall ? '' : `<p class="note">Plus ${rest.length} more, ${peso(rest.reduce((a, x) => a + x[1], 0))} together.</p>`}<button type="button" id="bdSAll" class="itmore">${HY.sall ? 'Show top 14' : `Show all ${split.length}`}</button>`
      : '');
  const seen = new Set(),
    uq = [];
  for (const r of f) {
    const o = r.src || r;
    if (!seen.has(o[9])) {
      seen.add(o[9]);
      uq.push(o);
    }
  }
  const rows = uq.sort(HY.sort === 'amt' ? (a, b) => b[5] - a[5] : (a, b) => b[1] - a[1]),
    lim = HY.all ? rows.length : 40;
  for (const b of $('bdSort').children) b.classList.toggle('on', b.dataset.hs === HY.sort);
  flipList($('bdB'), () => {
    $('bdB').innerHTML =
      rows.slice(0, lim).map(hRow).join('') ||
      '<p class="note">Nothing here with these filters.</p>';
  });
  $('bdMore').hidden = rows.length <= 40;
  $('bdMore').textContent = HY.all ? 'Show fewer' : `Show all ${rows.length}`;
  $('bdN').textContent = `${rows.length} purchase${rows.length === 1 ? '' : 's'} · ${peso(t)}`;
}
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Inputs: filters, tags, sort, show all                                        │
// └──────────────────────────────────────────────────────────────────────────────┘
const hset = (dim, v) => {
  HY.f[dim] = HY.f[dim] === v ? null : v;
  HY.all = false;
  hist2();
};
document.addEventListener('change', (e) => {
  const t = e.target;
  if (!t.dataset || t.dataset.tagk === undefined) return;
  const k = t.dataset.tagk;
  if (t.value === '') delete TC[k];
  else TC[k] = +t.value;
  saveHT();
  applyTags();
  hist2();
});
document.addEventListener('click', (e) => {
  const t = e.target;
  if (t.closest && t.closest('select.hbtag')) return;
  if (t.id === 'bdSAll') {
    HY.sall = !HY.sall;
    hist2();
    return;
  }
  const c = t.closest('[data-hf]');
  if (c) {
    hset(c.dataset.hf, +c.dataset.hv);
    if (window.innerWidth < 1100) $('hBd').scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  const x = t.closest('button[data-hx]');
  if (x) {
    if (x.dataset.hx === 'all') HY.f = { c: null, g: null, m: null };
    else HY.f[x.dataset.hx] = null;
    HY.all = false;
    hist2();
    return;
  }
  const so = t.closest('button[data-hs]');
  if (so) {
    HY.sort = so.dataset.hs;
    hist2();
    return;
  }
  if (t.id === 'bdMore') {
    HY.all = !HY.all;
    hist2();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'SELECT') return;
  const c = e.target.closest && e.target.closest('[data-hf]');
  if (c && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    hset(c.dataset.hf, +c.dataset.hv);
    const n = document.querySelector(`[data-hf="${c.dataset.hf}"][data-hv="${c.dataset.hv}"]`);
    if (n) n.focus();
  }
});
