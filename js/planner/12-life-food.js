// ╔══════════════════════════════════════════════════════════════════════════════╗
// ║ 12 · Life: food                                                              ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ View: Food > Overview (#meals), Places and dishes (#dishes)                  ║
// ║ Data: TX rows in Food & dining (2024 to the end of the history file), then   ║
// ║ food items from LOG (the nightly email sync) after that, plus meals you log. ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ FOOD is the database doc plan/food:                                          ║
// ║   log {id: {d, m, items, where}}, meals you logged (id starts with "l")      ║
// ║   fix {mealId: {items, m}}, items and meal you set on a receipt meal         ║
// ║   items [{n name, s share}]: s 1 mine, 0.5 half, 0 not mine (shared orders)  ║
// ║   est {mealId: {it: [{kcal, p}], why, of}}, Claude's rough guess per item;   ║
// ║   "of" is the item list it was made for, so changed items are guessed again  ║
// ║                                                                              ║
// ║   pic {key: {id, url, kb}}, your photos: "r:" + place, "d:" + place|dish     ║
// ║ RC is the database doc plan/foodrc: r {gmailId: {d, t, pl, tot, it}}, Grab   ║
// ║ food receipts read from Gmail; it = [[qty, name, line amount, options]].     ║
// ║ A receipt joins the meal with its Gmail id, else the same total within a     ║
// ║ day; it gives the meal its items and prices.                                 ║
// ║ Meal ids: "t" + TX row number, "s" + sync item id, "l" + time logged.        ║
// ║ Meal slots m: b breakfast, l lunch, s snack, d dinner, n late night.         ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ The last two } lines close the blocks opened in 10 and 09.                   ║
// ╚══════════════════════════════════════════════════════════════════════════════╝
let FOOD = { log: {}, fix: {}, est: {} },
  RC = { r: {} },
  fdPlK = null,
  fdPo = 'n',
  fdYr = null,
  fdN = 40,
  fdBusy = false,
  fdTried = {},
  fdDv = 'r',
  fdDs = 'n',
  fdDN = 60,
  fdPicKey = null,
  fdLast = null;
const FD_SLOT = { b: 'Breakfast', l: 'Lunch', s: 'Snack', d: 'Dinner', n: 'Late night' };
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Store names and kinds of food                                                │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ fdBrand: "McDonald's - Marcos Highway (with McCafé)" -> "McDonald's".        │
// │ fdKind: the first rule whose pattern matches the store or the dishes.        │
// └──────────────────────────────────────────────────────────────────────────────┘
const fdBrand = (m) => {
  const s = String(m || '')
    .replace(/\s*\[.*$/, '')
    .replace(/\s*\((foodpanda|with mccaf[eé])\)/gi, '')
    .split(' - ')[0]
    .trim();
  const fix = [
    [/^mcdonald/i, "McDonald's"],
    [/^kfc/i, 'KFC'],
    [/^starbucks/i, 'Starbucks'],
    [/^bonchon/i, 'BonChon'],
    [/^krispy kreme/i, 'Krispy Kreme'],
    [/^grab$/i, 'GrabFood, store not named'],
  ];
  for (const [re, n] of fix) if (re.test(s)) return n;
  return s || 'Unknown';
};
const FD_KINDS = [
  ['Fried chicken', /kfc|popeyes|chick chicken|chickenjoy|bonchon|frankie|drizzled|fried chicken|wings/i],
  ['Pizza and pasta', /pizza|shakey|greenwich|yellow cab|angel'?s|pasta/i],
  ['Japanese and Asian', /panda express|marugame|udon|yaki|tokyo tokyo|thai|mango tree|fried rice|takoyaki|rice rocket|chowking|ramen|sushi|korean|dimsum|bowl/i],
  ['Filipino', /tapa|lugaw|binalot|pares|kuya j|sisig|dapo|via mare|conti|amber|inasal|lechon|sinigang|adobo|silog|kare/i],
  ['Sweets and snacks', /krispy|dunkin|red ribbon|dairy queen|potato giant|cr[eê]pe|brownies|snacktime|donut|bake|takoyaki/i],
  ['Coffee and milk tea', /starbucks|coffee|kopi|caf[eé]|tea\b|tea |brew|serenitea|coco|teaza|tealive|kurimi|yi fang|highlands|pickup|dropitea|bubba|cocol|palpitate/i],
  ['Burgers and fast food', /mcdonald|mcdo|jollibee|burger|whopper|wendy|tropical hut|army navy|subway|fries/i],
];
const fdKind = (e) => {
  for (const [k, re] of FD_KINDS) if (re.test(e.brand)) return k;
  for (const [k, re] of FD_KINDS) if (e.what && re.test(e.what)) return k;
  return e.home ? 'Home cooking' : 'Other';
};
const fdSlot = (t) => {
  if (!/^\d\d:\d\d$/.test(t || '')) return '';
  const h = +t.slice(0, 2) + +t.slice(3) / 60;
  return h < 5 ? 'n' : h < 10.5 ? 'b' : h < 15 ? 'l' : h < 17.5 ? 's' : h < 22 ? 'd' : 'n';
};
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ fdMeals(): every meal, newest first                                          │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ History rows up to the last history date, then sync items after it, so a     │
// │ purchase is never counted twice. Tips are added to the total, not counted    │
// │ as meals. Your fixes and logged meals are applied last.                      │
// └──────────────────────────────────────────────────────────────────────────────┘
const fdSplit = (w) =>
  String(w || '')
    .split(/,\s*(?=[^\s])/)
    .map((n) => n.trim())
    .filter(Boolean)
    .map((n) => ({ n, s: 1 }));
const fdOf = (items) => items.map((x) => x.n).join('|');
function fdMeals() {
  const fi = TX.c.indexOf('Food & dining'),
    tip = TX.t.indexOf('Tip'),
    out = [],
    tips = {};
  const date = (r) =>
    2024 + r[0] + '-' + String(Math.floor(r[1] / 100)).padStart(2, '0') + '-' + String(r[1] % 100).padStart(2, '0');
  let last = '';
  for (const r of TX.r) {
    if (r[2] !== fi || !r[1]) continue;
    const d = date(r);
    if (r[6] === tip) {
      tips[d.slice(0, 4)] = (tips[d.slice(0, 4)] || 0) + r[5];
      continue;
    }
    if (d > last) last = d;
    out.push({ id: 't' + r[9], d, t: '', m: TX.m[r[4]], amt: r[5] });
  }
  for (const d of Object.keys(LOG.days || {})) {
    if (d <= last) continue;
    for (const x of dayItems(d)) {
      const amt = pieces(x).reduce((t, p) => t + (p.b === 'food' ? p.amt : 0), 0);
      if (!(amt > 0)) continue;
      if (/^grab$/i.test(x.src || '') && (amt <= 100 || /tip/i.test(x.what || ''))) {
        tips[d.slice(0, 4)] = (tips[d.slice(0, 4)] || 0) + amt;
        continue;
      }
      out.push({ id: 's' + (x.id || d + (x.t || '') + amt), d, t: x.t || '', m: x.src || 'Food', amt, what: x.what || '' });
    }
  }
  for (const [id, l] of Object.entries(FOOD.log || {}))
    out.push({ id, d: l.d, t: '', m: l.where || 'Home', amt: 0, what: l.what, items: l.items, slot: l.m, home: true });
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Join Grab receipts (RC) to meals                                           │
  // └────────────────────────────────────────────────────────────────────────────┘
  const byD = {},
    used = new Set(),
    rcs = RC.r || {};
  for (const [id, r] of Object.entries(rcs)) (byD[r.d] = byD[r.d] || []).push([id, r]);
  const near = (d, n) => dk(new Date(new Date(d + 'T12:00').getTime() + n * 864e5));
  for (const e of out) {
    if (e.home) continue;
    let hit = e.id[0] === 's' && rcs[e.id.slice(1)] ? [e.id.slice(1), rcs[e.id.slice(1)]] : null;
    if (!hit)
      for (const d of [e.d, near(e.d, -1), near(e.d, 1)]) {
        hit = (byD[d] || []).find(([id, r]) => !used.has(id) && Math.abs(r.tot - e.amt) < 1.01);
        if (hit) break;
      }
    if (!hit) continue;
    used.add(hit[0]);
    e.rc = hit[1];
    if (!e.t && hit[1].t) e.t = hit[1].t;
    if (Array.isArray(hit[1].it) && hit[1].it.length) e.items = hit[1].it.map((x) => ({ n: x[1], s: 1 }));
  }
  for (const e of out) {
    const f = (FOOD.fix || {})[e.id];
    if (f) {
      if (f.items) e.items = f.items;
      else if (f.what) e.what = f.what;
      if (f.m) e.slot = f.m;
    }
    if (!Array.isArray(e.items)) e.items = fdSplit(e.what);
    const px = {};
    if (e.rc) for (const [q, n, a] of e.rc.it || []) px[norm(n)] = { q: +q || 1, p: (+a || 0) / (+q || 1) };
    e.items = e.items.map((x) => ({ ...x, ...(px[norm(x.n)] || {}) }));
    e.what = e.items.map((x) => x.n).join(', ');
    e.shared = e.items.some((x) => x.s < 1);
    if (!e.slot) e.slot = fdSlot(e.t);
    e.brand = e.home ? e.m : fdBrand(e.m);
    e.kind = fdKind(e);
    const s = (FOOD.est || {})[e.id];
    if (s && Array.isArray(s.it) && s.of === fdOf(e.items)) {
      const sum = (k) => Math.round(e.items.reduce((t, x, i) => t + ((s.it[i] || {})[k] || 0) * x.s, 0));
      e.est = { kcal: sum('kcal'), p: sum('p'), why: s.why };
    }
  }
  out.sort((a, b) => (b.d + b.t).localeCompare(a.d + a.t));
  return { list: out, tips, last };
}
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ renderFood()                                                                 │
// └──────────────────────────────────────────────────────────────────────────────┘
const fdBars = (vals, labs) => {
  const mx = Math.max(1, ...vals);
  return [
    vals.map((v, i) => `<div style="height:${(v / mx) * 100}%" title="${labs[i]}: ${v}"></div>`).join(''),
    labs.map((l) => `<span>${l}</span>`).join(''),
  ];
};
const fdHb = (rows, fmt) => {
  const mx = Math.max(1, ...rows.map((r) => r[1]));
  return rows
    .map(
      ([k, v, sub], i) =>
        `<div class="hb${i === 0 ? ' hl' : ''}"><span class="k" title="${esc(k)}">${esc(k)}${sub ? `<small>${sub}</small>` : ''}</span><div class="t"><div style="width:${(v / mx) * 100}%"></div></div><span class="v">${fmt(v)}</span></div>`,
    )
    .join('');
};
function renderFood() {
  const box = $('fdList');
  if (!box) return;
  const { list, tips } = (fdLast = fdMeals());
  const P = (v) => peso(Math.round(v)).replace(/\.00$/, '');
  const years = [...new Set(list.map((e) => e.d.slice(0, 4)))].sort().reverse();
  if (!fdYr || (fdYr !== 'all' && !years.includes(fdYr))) fdYr = years[0] || 'all';
  $('fdY').innerHTML = $('fdDY').innerHTML =
    years
      .slice(0, 3)
      .map((y) => `<button type="button" data-fdy="${y}" class="${fdYr === y ? 'on' : ''}">${y}</button>`)
      .join('') + `<button type="button" data-fdy="all" class="${fdYr === 'all' ? 'on' : ''}">All</button>`;
  const L1 = list.filter((e) => fdYr === 'all' || e.d.slice(0, 4) === fdYr),
    ord = L1.filter((e) => !e.home),
    spent = ord.reduce((t, e) => t + e.amt, 0),
    tip = fdYr === 'all' ? Object.values(tips).reduce((t, v) => t + v, 0) : tips[fdYr] || 0;
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Tiles                                                                      │
  // └────────────────────────────────────────────────────────────────────────────┘
  const now = new Date(),
    first = L1.length ? L1[L1.length - 1].d : dk(now),
    endD = fdYr === 'all' || +fdYr === now.getFullYear() ? now : new Date(+fdYr, 11, 31),
    startD = fdYr === 'all' ? new Date(first + 'T00:00') : new Date(+fdYr, 0, 1),
    weeks = Math.max(1, (endD - startD) / 6048e5);
  const count = (key, arr) => {
    const o = {};
    for (const e of arr) o[e[key]] = (o[e[key]] || 0) + 1;
    return Object.entries(o).sort((a, b) => b[1] - a[1]);
  };
  const places = count('brand', ord),
    kinds = count('kind', L1);
  $('fdK').innerHTML =
    `<div class="card"><span class="lbl2">Orders</span><b>${ord.length}</b><small>about ${(ord.length / weeks).toFixed(1)} a week${L1.length > ord.length ? ` · ${L1.length - ord.length} logged meals` : ''}</small></div>` +
    `<div class="card"><span class="lbl2">Spent on food</span><b>${P(spent + tip)}</b><small>${ord.length ? `${P(spent / ord.length)} an order` : ''}${tip ? ` · ${P(tip)} in rider tips` : ''}</small></div>` +
    `<div class="card"><span class="lbl2">Usual spot</span><b class="fdsm">${esc(places[0] ? places[0][0] : '–')}</b><small>${places[0] ? `${places[0][1]} of ${ord.length} orders` : ''}${places[1] ? ` · then ${esc(places[1][0])}` : ''}</small></div>` +
    `<div class="card"><span class="lbl2">Mostly</span><b class="fdsm">${esc(kinds[0] ? kinds[0][0] : '–')}</b><small>${kinds[0] ? `${Math.round((kinds[0][1] / L1.length) * 100)}% of meals` : ''}${kinds[1] ? ` · then ${esc(kinds[1][0].toLowerCase())}` : ''}</small></div>`;
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Orders by month (by year for All)                                          │
  // └────────────────────────────────────────────────────────────────────────────┘
  let vals, labs;
  if (fdYr === 'all') {
    labs = [...years].reverse();
    vals = labs.map((y) => ord.filter((e) => e.d.startsWith(y)).length);
  } else {
    labs = MO;
    vals = MO.map((_, i) => ord.filter((e) => +e.d.slice(5, 7) === i + 1).length);
  }
  const top = vals.indexOf(Math.max(...vals));
  [$('fdB').innerHTML, $('fdBM').innerHTML] = fdBars(vals, labs);
  $('fdB').style.gridTemplateColumns = $('fdBM').style.gridTemplateColumns = `repeat(${labs.length},minmax(0,1fr))`;
  $('fdBN').textContent = ord.length
    ? `Busiest: ${fdYr === 'all' ? labs[top] : MNL[top]}, ${vals[top]} orders.`
    : 'No orders yet.';
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Kinds, places, days, meal times                                            │
  // └────────────────────────────────────────────────────────────────────────────┘
  const pct = (v) => Math.round((v / Math.max(1, L1.length)) * 100) + '%';
  $('fdC').innerHTML = fdHb(kinds.slice(0, 8), pct);
  $('fdP').innerHTML = fdHb(
    places.slice(0, 8).map(([k, v]) => [k, v, P(ord.filter((e) => e.brand === k).reduce((t, e) => t + e.amt, 0))]),
    (v) => v + '×',
  );
  const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    wv = WD.map(() => 0);
  for (const e of L1) wv[(new Date(e.d + 'T00:00').getDay() + 6) % 7]++;
  const wt = wv.indexOf(Math.max(...wv));
  [$('fdW').innerHTML, $('fdWM').innerHTML] = fdBars(wv, WD);
  $('fdWN').textContent = L1.length ? `Most on ${['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'][wt]}.` : '';
  const sl = L1.filter((e) => e.slot),
    sc = Object.keys(FD_SLOT).map((k) => [FD_SLOT[k], sl.filter((e) => e.slot === k).length]);
  $('fdTC').hidden = !sl.length;
  $('fdT').innerHTML = fdHb(
    sc.filter((r) => r[1]),
    (v) => v + '×',
  );
  renderFdNutri(list);
  renderDishes(list);
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Meals list, grouped by month                                               │
  // └────────────────────────────────────────────────────────────────────────────┘
  let html = '',
    lastM = '';
  const byM = {};
  for (const e of L1) {
    const m = e.d.slice(0, 7);
    byM[m] = byM[m] || [0, 0];
    byM[m][0]++;
    byM[m][1] += e.amt;
  }
  for (const e of L1.slice(0, fdN)) {
    const m = e.d.slice(0, 7);
    if (m !== lastM) {
      lastM = m;
      html += `<div class="lfm">${MNL[+m.slice(5) - 1]} ${m.slice(0, 4)}<span>${byM[m][0]} meals · ${P(byM[m][1])}</span></div>`;
    }
    const s = e.est;
    html +=
      `<div class="lfr fdr" role="button" tabindex="0" data-fdm="${esc(e.id)}"><div class="lfdt"><b>${+e.d.slice(8)}</b><span>${wd(e.d)}</span></div><div class="fdrm">${fdThumb(e)}<div><h4>${esc(e.brand)}</h4>` +
      `<div class="lfmeta">${[e.slot ? FD_SLOT[e.slot] : '', t12(e.t), e.home ? 'Logged' : ''].filter(Boolean).map(esc).join(' · ')}</div>` +
      (e.items.length
        ? `<div class="lffood">${e.items.map((x) => (x.s === 1 ? esc(x.n) : x.s ? `${esc(x.n)} (half)` : `<span class="fdsh">${esc(x.n)}</span>`)).join(', ')}</div>`
        : '') +
      `<div class="lfc"><span>${esc(e.kind)}</span>${e.shared ? '<span>Shared</span>' : ''}${s ? `<span class="k" title="${esc(s.why || '')}">~${s.kcal} kcal · ${s.p} g protein${e.shared ? ' for you' : ''}</span>` : ''}</div>` +
      `</div></div><div class="lfrt"><span class="am">${e.amt ? P(e.amt) : ''}</span></div></div>`;
  }
  box.innerHTML = html || '<p class="note">No meals in this period.</p>';
  $('fdMore').hidden = L1.length <= fdN;
  $('fdMore').textContent = `Show more (${L1.length - fdN} left)`;
}
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Nutrition: last 14 days, from Claude's rough estimates                       │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Only meals with dishes can be estimated: synced receipts and logged meals.   │
// └──────────────────────────────────────────────────────────────────────────────┘
function renderFdNutri(list) {
  const days = [],
    now = new Date();
  for (let i = 13; i >= 0; i--) days.push(dk(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)));
  const inR = list.filter((e) => e.d >= days[0] && e.d <= days[13]),
    kc = days.map((d) => inR.filter((e) => e.d === d && e.est).reduce((t, e) => t + e.est.kcal, 0)),
    pr = days.map((d) => inR.filter((e) => e.d === d && e.est).reduce((t, e) => t + e.est.p, 0));
  const est = inR.filter((e) => e.est),
    noDish = inR.filter((e) => !e.what).length;
  const mx = Math.max(1, ...kc);
  $('fdNB').innerHTML = kc
    .map((v, i) => `<div style="height:${(v / mx) * 100}%" title="${days[i]}: ~${v} kcal, ${pr[i]} g protein"></div>`)
    .join('');
  $('fdNM').innerHTML = days.map((d) => `<span>${+d.slice(8)}</span>`).join('');
  const dd = kc.filter((v) => v > 0).length;
  $('fdNN').textContent = est.length
    ? `About ${Math.round(kc.reduce((t, v) => t + v, 0) / Math.max(1, dd)).toLocaleString()} kcal and ${Math.round(pr.reduce((t, v) => t + v, 0) / Math.max(1, dd))} g protein a day from ${est.length} meal${est.length > 1 ? 's' : ''} with dishes.${noDish ? ` ${noDish} order${noDish > 1 ? 's have' : ' has'} no dishes yet: tap to add them.` : ''} Portions vary, so treat these as a trend. Shared an order? Tap it and mark what you ate.`
    : 'Estimates appear for meals with dishes: new receipts from the sync, and meals you log or fix.';
  fdEstimate(list);
}
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ fdEstimate(): ask Claude for missing estimates                               │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Uses SMP (window.claude.use("sample"), set up in 06). Up to 12 meals from    │
// │ the last 60 days per call, each meal tried once per page load.               │
// └──────────────────────────────────────────────────────────────────────────────┘
async function fdEstimate(list) {
  if (fdBusy || !SMP || !dbRef || !window.APP || APP.view() !== 'food') return;
  const from = dk(new Date(Date.now() - 60 * 864e5));
  const need = list.filter((e) => e.items.length && !e.est && e.d >= from && !fdTried[e.id]).slice(0, 12);
  if (!need.length) return;
  fdBusy = true;
  need.forEach((e) => (fdTried[e.id] = 1));
  $('fdMsg').textContent = `Estimating ${need.length} meal${need.length > 1 ? 's' : ''}…`;
  try {
    const r = await SMP.json(
      `You estimate nutrition for meals eaten in the Philippines. For each meal, estimate every item in its list separately, in the same order (standard Philippine portions of that chain or dish; "w/ Drink" means a regular soft drink or iced tea; an item that is only an add-on or size, such as "Large" or "Extra Gravy", gets just its extra calories). Meals:\n${need.map((e) => JSON.stringify({ id: e.id, place: e.brand, items: e.items.map((x) => String(x.n).slice(0, 80)) })).join('\n')}\nReply with JSON only: {"meals":[{"id": string, "items": [{"kcal": number, "protein_g": number}], "basis": "under 15 words"}]}`,
      { modelTier: 'default' },
    );
    const est = { ...(FOOD.est || {}) };
    for (const x of (r && r.meals) || []) {
      const e = need.find((n) => n.id === x.id);
      if (!e || !Array.isArray(x.items) || x.items.length !== e.items.length) continue;
      est[e.id] = {
        it: x.items.map((i) => ({ kcal: Math.max(0, Math.round(+i.kcal || 0)), p: Math.max(0, Math.round(+i.protein_g || 0)) })),
        why: String(x.basis || '').slice(0, 120),
        of: fdOf(e.items),
      };
    }
    FOOD = { ...FOOD, est };
    saveFood();
    $('fdMsg').textContent = '';
  } catch (e) {
    $('fdMsg').textContent =
      e && e.code === 'rate_limited'
        ? 'Too many estimates at once. They will try again next time you open Food.'
        : 'Could not get estimates just now. They will try again next time you open Food.';
  }
  fdBusy = false;
  renderFood();
}
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Photos                                                                       │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ One photo per place and per dish, reused on every order: yours (FOOD.pic),   │
// │ else a bundled Grab menu photo (FDPICS, data/food/photos.json, files in      │
// │ food-photos/). A meal shows the photo of its first item that is yours, else  │
// │ the place's photo, else the place's initials.                                │
// └──────────────────────────────────────────────────────────────────────────────┘
const fdKeyR = (b) => 'r:' + norm(b),
  fdKeyD = (b, n) => 'd:' + norm(b) + '|' + norm(n),
  fdPic = (k) => ((FOOD.pic || {})[k] || {}).url || FDPICS[k] || '';
const fdInit = (t) =>
  esc(
    String(t)
      .replace(/[^A-Za-z0-9 ]/g, '')
      .split(/\s+/)
      .filter((w) => /^[A-Za-z]/.test(w) && !/^(pc|pcs|w)$/i.test(w))
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || '?',
  );
function fdThumb(e) {
  let u = '';
  for (const x of e.items) if (!u && x.s > 0) u = fdPic(fdKeyD(e.brand, x.n));
  u = u || fdPic(fdKeyR(e.brand));
  return u
    ? `<img class="fdth" src="${esc(u)}" alt="" loading="lazy" decoding="async">`
    : `<span class="fdth">${fdInit(e.brand)}</span>`;
}
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ renderDishes(): Places and dishes (#dishes)                                  │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Every place (all years) or every dish (receipts with items, logged meals),   │
// │ sorted by times ordered or A to Z. Dishes you marked "Not mine" are left     │
// │ out.                                                                         │
// └──────────────────────────────────────────────────────────────────────────────┘
function renderDishes(list) {
  if (!list) return;
  if (!$('fdD')) return;
  const P = (v) => peso(Math.round(v)).replace(/\.00$/, ''),
    by = {};
  for (const e of list) {
    if (fdYr !== 'all' && e.d.slice(0, 4) !== fdYr) continue;
    if (fdDv === 'r') {
      if (e.home) continue;
      const k = fdKeyR(e.brand),
        o = (by[k] = by[k] || { k, n: e.brand, c: 0, amt: 0, last: '', sub: e.kind, pl: e.brand });
      o.c++;
      o.amt += e.amt;
      if (e.d > o.last) o.last = e.d;
    } else
      for (const x of e.items) {
        if (!x.s) continue;
        const k = fdKeyD(e.brand, x.n),
          o = (by[k] = by[k] || { k, n: x.n, c: 0, amt: 0, last: '', sub: e.brand, pl: e.brand });
        o.c += x.q || 1;
        o.amt += (x.p || 0) * (x.q || 1) * (x.s === 0.5 ? 0.5 : 1);
        if (x.p && e.d >= (o.pd || '')) {
          o.pd = e.d;
          o.p = x.p;
        }
        if (e.d > o.last) o.last = e.d;
      }
  }
  const rows = Object.values(by).sort((a, b) =>
    fdDs === 'a' ? a.n.localeCompare(b.n) : fdDs === 'p' ? b.amt - a.amt || b.c - a.c : b.c - a.c || b.last.localeCompare(a.last),
  );
  const miss = rows.filter((o) => !fdPic(o.k)).length;
  $('fdDV')
    .querySelectorAll('button')
    .forEach((b) => b.classList.toggle('on', b.dataset.dv === fdDv));
  $('fdDS')
    .querySelectorAll('button')
    .forEach((b) => b.classList.toggle('on', b.dataset.ds === fdDs));
  $('fdDN').textContent =
    (fdDv === 'r'
      ? `${rows.length} places you ordered from ${fdYr === 'all' ? 'since 2024' : 'in ' + fdYr}.`
      : `${rows.length} dishes${fdYr === 'all' ? '' : ' in ' + fdYr}, from receipts since Dec 14, 2026 and meals you log. Older receipts only have the place.`) +
    ` Add one photo each and it shows on every order. ${miss ? `${miss} still need one; start with the top few.` : 'All have photos.'}`;
  $('fdD').innerHTML = rows
    .slice(0, fdDN)
    .map((o) => {
      const u = fdPic(o.k);
      return (
        `<div class="pt"><button type="button" class="pimg" data-fdpl="${esc(o.pl)}" aria-label="Open ${esc(o.pl)}">` +
        (u ? `<img src="${esc(u)}" alt="" loading="lazy" decoding="async">` : `<span class="fdtile">${fdInit(o.n)}</span>`) +
        `</button><span class="pn">${o.c}×</span><div class="ptm"><b title="${esc(o.n)}">${esc(o.n)}</b><small title="${esc(o.sub)}">${esc(o.sub)}</small><small>${o.amt ? P(o.amt) + ' · ' : ''}last ${dLbl(o.last)}${o.last.slice(0, 4) === String(new Date().getFullYear()) ? '' : ', ' + o.last.slice(0, 4)}</small></div>` +
        `<div class="pact${u ? ' has' : ''}"><button type="button" data-fdpic="${esc(o.k)}">${u ? 'Change photo' : 'Add photo'}</button>${u ? `<button type="button" class="rm" data-fdprm="${esc(o.k)}">Remove</button>` : ''}</div></div>`
      );
    })
    .join('');
  $('fdDMore').hidden = rows.length <= fdDN;
  $('fdDMore').textContent = `Show more (${rows.length - fdDN} left)`;
}
$('fdDV').addEventListener('click', (e) => {
  const b = e.target.closest('[data-dv]');
  if (!b) return;
  fdDv = b.dataset.dv;
  fdDN = 60;
  renderDishes(fdLast.list);
});
$('fdDS').addEventListener('click', (e) => {
  const b = e.target.closest('[data-ds]');
  if (!b) return;
  fdDs = b.dataset.ds;
  renderDishes(fdLast.list);
});
$('fdDMore').addEventListener('click', () => {
  fdDN += 120;
  renderDishes(fdLast.list);
});
$('fdD').addEventListener('click', (e) => {
  let b;
  if ((b = e.target.closest('[data-fdpl]'))) return fdPlOpen(b.dataset.fdpl);
  if ((b = e.target.closest('[data-fdprm]'))) {
    const pic = { ...(FOOD.pic || {}) },
      old = pic[b.dataset.fdprm];
    delete pic[b.dataset.fdprm];
    FOOD = { ...FOOD, pic };
    saveFood();
    renderFood();
    if (old && old.id && ASSETS) ASSETS.delete(old.id).catch(() => {});
  } else if ((b = e.target.closest('[data-fdpic]'))) {
    if (!ASSETS) return ($('fdDMsg').textContent = 'Adding a photo works when Orbit is open on claude.ai.');
    fdPicKey = b.dataset.fdpic;
    $('fdFile').value = '';
    $('fdFile').click();
  }
});
$('fdFile').addEventListener('change', async (ev) => {
  const f = ev.target.files && ev.target.files[0],
    k = fdPicKey;
  fdPicKey = null;
  if (!f || !k || !ASSETS) return;
  $('fdDMsg').textContent = 'Adding the photo…';
  try {
    const blob = await shrink(f, 400, 400),
      a = await ASSETS.upload(blob),
      old = (FOOD.pic || {})[k];
    FOOD = {
      ...FOOD,
      pic: { ...(FOOD.pic || {}), [k]: { id: a.id, url: a.url, kb: Math.round((a.sizeBytes || blob.size) / 1024) } },
    };
    saveFood();
    renderFood();
    if (old && old.id && old.id !== a.id) ASSETS.delete(old.id).catch(() => {});
    $('fdDMsg').textContent = '';
    if (!$('fdPl').hidden) fdPlRender();
  } catch (e) {
    $('fdDMsg').textContent = "Couldn't add that picture. Try a JPEG or PNG.";
  }
});
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Place page (#fdPl)                                                           │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Opens from a place or dish card: the place photo, totals, and every item     │
// │ ordered there with times ordered, latest unit price, the change since the    │
// │ first price on record and a small price line. Prices need receipts (RC).     │
// └──────────────────────────────────────────────────────────────────────────────┘
const fdPlX = new Set();
function fdPlOpen(pl) {
  fdPlK = pl;
  fdPlX.clear();
  fdPlRender();
  $('fdPl').hidden = false;
}
const fdSpark = (pts) => {
  if (pts.length < 2) return '';
  const v = pts.map((x) => x[1]),
    mn = Math.min(...v),
    mx = Math.max(...v),
    W = 72,
    H = 22;
  const xy = pts
    .map((x, i) => `${((i / (pts.length - 1)) * W).toFixed(1)},${(H - 2 - (mx > mn ? ((x[1] - mn) / (mx - mn)) * (H - 4) : (H - 4) / 2)).toFixed(1)}`)
    .join(' ');
  return `<svg class="fdsp" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><polyline points="${xy}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
};
function fdPlRender() {
  const pl = fdPlK,
    P = (v) => peso(Math.round(v)).replace(/\.00$/, ''),
    ms = ((fdLast && fdLast.list) || []).filter((e) => !e.home && e.brand === pl).sort((a, b) => a.d.localeCompare(b.d));
  if (!ms.length) return;
  const u = fdPic(fdKeyR(pl));
  $('fdPlP').innerHTML = u ? `<img src="${esc(u)}" alt="">` : `<span class="fdtile">${fdInit(pl)}</span>`;
  $('fdPlN').textContent = pl;
  const spent = ms.reduce((t, e) => t + e.amt, 0),
    withRc = ms.filter((e) => e.rc).length;
  $('fdPlS').textContent = `${ms[0].kind} · ${ms.length} order${ms.length > 1 ? 's' : ''}, ${P(spent)} · first ${dLbl(ms[0].d)}, ${ms[0].d.slice(0, 4)}, last ${dLbl(ms[ms.length - 1].d)}, ${ms[ms.length - 1].d.slice(0, 4)}${withRc < ms.length ? ` · ${ms.length - withRc} order${ms.length - withRc > 1 ? 's' : ''} without a receipt` : ''}`;
  const by = {};
  for (const e of ms)
    for (const x of e.items) {
      const k = norm(x.n),
        o = (by[k] = by[k] || { n: x.n, c: 0, last: '', pts: [], amt: 0 });
      o.c += x.q || 1;
      o.last = e.d;
      o.n = x.n;
    }
  for (const r of Object.values(RC.r || {}))
    if (fdBrand(r.pl) === pl)
      for (const [q, n, a, op] of r.it || []) {
        const k = norm(n),
          o = (by[k] = by[k] || { n, c: 0, last: r.d, pts: [], amt: 0 });
        if (+a > 0) o.pts.push([r.d, +a / (+q || 1), op ? String(op).split(', ').length : 0, op || '']);
        o.amt += +a || 0;
      }
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Like-for-like prices                                                       │
  // ├────────────────────────────────────────────────────────────────────────────┤
  // │ Grab prices an item's paid choices (a sundae, a milk swap, extra sauce)    │
  // │ into its line. So only orders with the fewest choices count. With one      │
  // │ choice (often the drink), only the most common size counts; with more,     │
  // │ only the most common exact set of choices (o.with). The rest are kept as   │
  // │ o.extra and listed under the history. Sizes in the item name (Iced Latte   │
  // │ Large) are separate items already.                                         │
  // └────────────────────────────────────────────────────────────────────────────┘
  for (const o of Object.values(by)) {
    o.pts.sort((a, b) => a[0].localeCompare(b[0]));
    const mn = Math.min(...o.pts.map((x) => x[2]));
    let keep = o.pts.filter((x) => x[2] === mn);
    o.with = '';
    if (mn === 1) {
      const sz = (x) =>
        ((x[3] || '').match(/\b(small|medium|large|tall|grande|venti|trenta|jumbo|xl|family|party|solo|\d+\s?ml|\d+\s?oz|\d+\s?-?\s?pcs?)\b/i) || [''])[0].toLowerCase();
      const g = {};
      for (const x of keep) (g[sz(x)] = g[sz(x)] || []).push(x);
      const best = Object.values(g).sort((a, b) => b.length - a.length || b[b.length - 1][0].localeCompare(a[a.length - 1][0]))[0];
      if (Object.keys(g).length > 1) o.with = sz(best[0]) ? 'size ' + sz(best[0]) : 'no size choice';
      keep = best;
    } else if (mn > 1) {
      const g = {};
      for (const x of keep) (g[x[3]] = g[x[3]] || []).push(x);
      const best = Object.values(g).sort((a, b) => b.length - a.length || b[b.length - 1][0].localeCompare(a[a.length - 1][0]))[0];
      keep = best;
      o.with = best[0][3];
    }
    o.extra = o.pts.filter((x) => !keep.includes(x));
    o.pts = keep;
  }
  const rows = Object.values(by).map((o) => {
    const f = o.pts[0],
      l = o.pts[o.pts.length - 1];
    o.p = l ? l[1] : 0;
    o.ch = f && l ? l[1] - f[1] : 0;
    o.pc = f && f[1] ? o.ch / f[1] : 0;
    o.since = f ? f[0] : '';
    return o;
  });
  rows.sort((a, b) =>
    fdPo === 'a' ? a.n.localeCompare(b.n) : fdPo === 's' ? b.amt - a.amt || b.c - a.c : fdPo === 'p' ? Math.abs(b.pc) - Math.abs(a.pc) || b.c - a.c : b.c - a.c || a.n.localeCompare(b.n),
  );
  $('fdPlO')
    .querySelectorAll('button')
    .forEach((b) => b.classList.toggle('on', b.dataset.po === fdPo));
  $('fdPlI').innerHTML =
    rows
      .map((o) => {
        const k = fdKeyD(pl, o.n),
          du = fdPic(k),
          ch = Math.round(o.ch);
        const chg = [];
        for (let i = 0; i < o.pts.length; i++)
          if (!i || Math.abs(o.pts[i][1] - o.pts[i - 1][1]) >= 0.5) chg.push([o.pts[i][0], o.pts[i][1], i ? o.pts[i][1] - o.pts[i - 1][1] : 0]);
        const kk = norm(o.n),
          can = chg.length > 1 || o.extra.length > 0,
          open = fdPlX.has(kk) && can;
        return (
          `<div class="fdpi${can ? ' can' : ''}${open ? ' open' : ''}"${can ? ` data-fdx="${esc(kk)}" role="button" tabindex="0" aria-expanded="${open}"` : ''}><button type="button" class="fdth" data-fdpic="${esc(k)}" aria-label="${du ? 'Change' : 'Add'} photo for ${esc(o.n)}">${du ? `<img src="${esc(du)}" alt="">` : '+'}</button>` +
          `<div><b>${esc(o.n)}</b><small>${o.c ? o.c + '× · ' : ''}${o.amt ? P(o.amt) + ' in all · ' : ''}last ${dLbl(o.last)}, ${o.last.slice(0, 4)}</small></div>` +
          `<div class="fdpp">${o.p ? `<b>${P(o.p)}</b>${chg.length > 1 ? `<small class="fdnc">${chg.length - 1} change${chg.length > 2 ? 's' : ''} ▾</small>` : o.extra.length ? `<small class="fdnc">${o.extra.length} other order${o.extra.length > 1 ? 's' : ''} ▾</small>` : ''}${o.pts.length > 1 ? `<small class="${ch > 0 ? 'up' : ch < 0 ? 'dn' : ''}">${ch ? (ch > 0 ? '+' : '−') + P(Math.abs(ch)) + ` (${Math.round(Math.abs(o.pc) * 100)}%)` : 'No change'} since ${MN[+o.since.slice(5, 7) - 1]} ${o.since.slice(0, 4)}</small>` : '<small>One price so far</small>'}` : '<small>No price yet</small>'}</div>` +
          `<div class="fdspw">${fdSpark(o.pts)}</div>` +
          (open
            ? `<div class="fdhist">${chg
                .slice()
                .reverse()
                .map(
                  ([d, v, c]) =>
                    `<div><span>${dLbl(d)}, ${d.slice(0, 4)}</span><span>${P(v)}</span><span class="${c > 0 ? 'up' : c < 0 ? 'dn' : ''}">${c ? (c > 0 ? '+' : '−') + P(Math.abs(c)) : 'First price'}</span></div>`,
                )
                .join('')}${o.with ? `<p>Prices with: ${esc(o.with)}</p>` : ''}${
                o.extra.length
                  ? `<p>Left out, because the choices differ and Grab adds their cost to the price:</p>${o.extra
                      .slice(-6)
                      .reverse()
                      .map(([d, v, , op]) => `<div class="x"><span>${dLbl(d)}, ${d.slice(0, 4)}<small>${esc(op)}</small></span><span>${P(v)}</span><span></span></div>`)
                      .join('')}${o.extra.length > 6 ? `<p>and ${o.extra.length - 6} more.</p>` : ''}`
                  : ''
              }</div>`
            : '') +
          `</div>`
        );
      })
      .join('') ||
    `<p class="note">No items yet. Use Read past Grab receipts to fill in what you ordered here.</p>`;
}
$('fdPlX').addEventListener('click', () => ($('fdPl').hidden = true));
$('fdPl').addEventListener('click', (e) => {
  if (e.target.id === 'fdPl') return ($('fdPl').hidden = true);
  const x = !e.target.closest('[data-fdpic]') && e.target.closest('[data-fdx]');
  if (x) {
    const k = x.dataset.fdx;
    fdPlX.has(k) ? fdPlX.delete(k) : fdPlX.add(k);
    return fdPlRender();
  }
  const o = e.target.closest('[data-po]');
  if (o) {
    fdPo = o.dataset.po;
    return fdPlRender();
  }
  const b = e.target.closest('[data-fdpic]') || (e.target.closest('#fdPlP') && { dataset: { fdpic: fdKeyR(fdPlK) } });
  if (!b) return;
  if (!ASSETS) return;
  fdPicKey = b.dataset.fdpic;
  $('fdFile').value = '';
  $('fdFile').click();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('fdPl').hidden) $('fdPl').hidden = true;
  const x = (e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('[data-fdx]');
  if (x && e.target === x) {
    e.preventDefault();
    x.click();
  }
});
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Read past Grab receipts                                                      │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Through window.claude.use("mcp") and the Gmail connector (call() from 09):   │
// │ pages through every GrabFood e-receipt, reads the ones not in RC yet, and    │
// │ saves every 20. No Claude usage: it is plain Gmail reading. Safe to stop     │
// │ and run again; it picks up where it left off.                                │
// └──────────────────────────────────────────────────────────────────────────────┘
let fdRcBusy = false;
const FD_MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
function fdParseRc(m) {
  const body = String(m.plaintextBody || '');
  if (!/Vehicle type:\s*GrabFood/i.test(body)) return null;
  const it = [];
  let cur = null;
  for (const line of body.split('\n')) {
    const c = line
      .split('|')
      .map((x) => x.trim())
      .filter(Boolean);
    if (!c.length) continue;
    if (/^Subtotal$/i.test(c[0])) break;
    const q = c[0].match(/^(\d+)x\s+(.+)$/);
    if (q && c[1] && /₱/.test(c[1])) {
      cur = [+q[1], q[2].slice(0, 80), num(c[1].replace(/[^\d.,]/g, '')), ''];
      it.push(cur);
    } else if (cur && c.length === 1 && !/₱|Description|Payment|TOTAL/i.test(c[0]))
      cur[3] = (cur[3] ? cur[3] + ', ' : '') + c[0].slice(0, 40);
  }
  const tot = body.match(/TOTAL \(INCL\. TAX\)\s*\|\s*₱\s*([\d,]+(?:\.\d{1,2})?)/i),
    pl = body.match(/Pick up location:\s*([^|\n]+?)\s*\|/i),
    pt = body.match(/Pick-up time:\s*(\d\d?) (\w{3}) (\d\d) (\d\d:\d\d)/i);
  if (!tot) return null;
  let d = m.internalDate ? mDate(+m.internalDate) : '',
    t = m.internalDate ? mTime(+m.internalDate) : '';
  if (pt && FD_MON[pt[2].toLowerCase()]) {
    d = '20' + pt[3] + '-' + String(FD_MON[pt[2].toLowerCase()]).padStart(2, '0') + '-' + pt[1].padStart(2, '0');
    t = pt[4];
  }
  return { d, t, pl: pl ? pl[1].slice(0, 80) : '', tot: num(tot[1]), it: it.slice(0, 30) };
}
async function fdReadReceipts() {
  if (fdRcBusy) return;
  const S = $('fdRcS');
  if (!MC) {
    try {
      MC = await window.claude?.use?.('mcp');
    } catch (e) {
      MC = null;
    }
  }
  if (!MC || !dbRef) return (S.textContent = 'This works when Orbit is open on claude.ai with your personal Gmail connected.');
  fdRcBusy = true;
  $('fdRcB').disabled = true;
  S.textContent = 'Looking for your Grab receipts in Gmail…';
  const r = { ...(RC.r || {}) },
    skip = { ...(RC.skip || {}) };
  let n = 0,
    tok = '',
    pages = 0;
  const save = () =>
    dbRef
      .doc('plan/foodrc')
      .set(JSON.parse(JSON.stringify({ r, skip, at: new Date().toISOString() })))
      .catch(() => {});
  try {
    do {
      const res = await call('search_threads', {
        query: 'from:no-reply@grab.com subject:E-Receipt "enjoyed your food"',
        pageSize: 50,
        view: 'THREAD_VIEW_MINIMAL',
        ...(tok ? { pageToken: tok } : {}),
      });
      tok = res.nextPageToken || '';
      pages++;
      const ids = [];
      for (const th of res.threads || [])
        for (const m of th.messages || [])
          if (m && m.id && !r[m.id] && !skip[m.id] && /enjoyed your food/i.test(m.snippet || '')) ids.push(m.id);
      for (let i = 0; i < ids.length; i += 4) {
        const got = await Promise.all(
          ids.slice(i, i + 4).map((id) => call('get_message', { messageId: id, messageFormat: 'PLAIN_TEXT' }).catch(() => null)),
        );
        got.forEach((m, j) => {
          const id = ids[i + j],
            x = m && fdParseRc(m);
          if (x) r[id] = x;
          else if (m) skip[id] = 1;
          n++;
        });
        S.textContent = `Reading receipts… ${n} new, ${Object.keys(r).length} in all.`;
        await save();
      }
    } while (tok && pages < 60);
    await save();
    S.textContent = `Done. ${Object.keys(r).length} receipts read${n ? `, ${n} new` : ''}${Object.keys(skip).length ? `, ${Object.keys(skip).length} couldn't be read` : ''}.`;
  } catch (e) {
    await save();
    S.textContent = `Stopped after ${n} receipts (${String((e && (e.message || e.code)) || e).slice(0, 80)}). Run it again to continue.`;
  }
  fdRcBusy = false;
  $('fdRcB').disabled = false;
}
$('fdRcB').addEventListener('click', fdReadReceipts);
function saveFood() {
  if (dbRef)
    dbRef
      .doc('plan/food')
      .set(JSON.parse(JSON.stringify(FOOD)))
      .catch(() => {});
}
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Log a meal, or fix a receipt meal                                            │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ The same sheet: a new meal saves to FOOD.log, a receipt meal to FOOD.fix.    │
// └──────────────────────────────────────────────────────────────────────────────┘
let fdKey = null,
  fdSl = '';
const FD_SH = [
  [1, 'Mine'],
  [0.5, 'Half'],
  [0, 'Not mine'],
];
const fdRow = (x) =>
  `<div class="fdit"><input type="text" maxlength="80" autocomplete="off" placeholder="e.g. Chicken adobo with rice" value="${esc(x.n)}" aria-label="Item"><div class="seg">${FD_SH.map(([v, l]) => `<button type="button" data-s="${v}" class="${x.s === v ? 'on' : ''}">${l}</button>`).join('')}</div><button type="button" class="fdx" aria-label="Remove item">×</button></div>`;
const fdItems = () =>
  [...$('fdShI').querySelectorAll('.fdit')]
    .map((r) => ({
      n: r.querySelector('input').value.trim().slice(0, 80),
      s: +(r.querySelector('.seg .on') || { dataset: { s: 1 } }).dataset.s,
    }))
    .filter((x) => x.n);
$('fdShI').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const r = b.closest('.fdit');
  if (b.classList.contains('fdx')) {
    r.remove();
    if (!$('fdShI').children.length) $('fdShI').innerHTML = fdRow({ n: '', s: 1 });
  } else r.querySelectorAll('.seg button').forEach((x) => x.classList.toggle('on', x === b));
});
$('fdShA').addEventListener('click', () => {
  $('fdShI').insertAdjacentHTML('beforeend', fdRow({ n: '', s: 1 }));
  $('fdShI').lastElementChild.querySelector('input').focus();
});
const fdSetSlot = (m) => {
  fdSl = m;
  $('fdShM')
    .querySelectorAll('button')
    .forEach((b) => b.classList.toggle('on', b.dataset.m === m));
};
function fdOpen(id) {
  const e = id ? fdMeals().list.find((x) => x.id === id) : null;
  if (id && !e) return;
  fdKey = id;
  const logged = !e || e.home;
  $('fdShH').textContent = e ? (e.home ? 'Edit meal' : 'What did you have?') : 'Log a meal';
  $('fdShS').textContent = e && !e.home ? `${e.brand} · ${dLbl(e.d)}, ${e.d.slice(0, 4)}${e.amt ? ' · ' + peso(e.amt).replace(/\.00$/, '') : ''}` : '';
  $('fdShS').hidden = !$('fdShS').textContent;
  $('fdShI').innerHTML = (e && e.items.length ? e.items : [{ n: '', s: 1 }]).map(fdRow).join('');
  $('fdShHint').textContent =
    e && !e.home
      ? 'One line per item. Shared the order? Mark what you ate, so only your share counts.'
      : 'One line per item. Mark Half or Not mine for anything you shared.';
  $('fdShD').value = e ? e.d : dk(new Date());
  $('fdShD').disabled = !logged;
  $('fdShW').value = e && e.home ? (e.m === 'Home' ? '' : e.m) : '';
  document.querySelector('#fdSh .fdnew').hidden = !logged;
  $('fdShR').hidden = !e || (!e.home && !(FOOD.fix || {})[id]);
  $('fdShR').textContent = e && !e.home ? 'Reset' : 'Delete';
  fdSetSlot(e ? e.slot || '' : fdSlot(new Date().toTimeString().slice(0, 5)));
  $('fdSh').hidden = false;
  setTimeout(() => $('fdShI').querySelector('input').focus(), 60);
}
const fdClose = () => {
  $('fdSh').hidden = true;
  fdKey = null;
};
$('fdShM').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-m]');
  if (b) fdSetSlot(b.dataset.m);
});
$('fdShC').addEventListener('click', fdClose);
$('fdSh').addEventListener('click', (e) => {
  if (e.target.id === 'fdSh') fdClose();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('fdSh').hidden) fdClose();
});
$('fdShR').addEventListener('click', () => {
  const log = { ...(FOOD.log || {}) },
    fix = { ...(FOOD.fix || {}) };
  delete log[fdKey];
  delete fix[fdKey];
  FOOD = { ...FOOD, log, fix };
  saveFood();
  fdClose();
  renderFood();
});
$('fdShF').addEventListener('submit', (e) => {
  e.preventDefault();
  const items = fdItems().slice(0, 20);
  if (!items.length) return $('fdShI').querySelector('input').focus();
  if (fdKey && fdKey[0] !== 'l') {
    FOOD = { ...FOOD, fix: { ...(FOOD.fix || {}), [fdKey]: { items, ...(fdSl ? { m: fdSl } : {}) } } };
  } else {
    const id = fdKey || 'l' + Date.now(),
      v = { d: $('fdShD').value || dk(new Date()), items };
    if (fdSl) v.m = fdSl;
    const w = $('fdShW').value.trim().slice(0, 60);
    if (w) v.where = w;
    FOOD = { ...FOOD, log: { ...(FOOD.log || {}), [id]: v } };
  }
  saveFood();
  fdClose();
  renderFood();
});
$('fdAdd').addEventListener('click', () => fdOpen(null));
$('fdList').addEventListener('click', (e) => {
  const r = e.target.closest('[data-fdm]');
  if (r) fdOpen(r.dataset.fdm);
});
$('fdList').addEventListener('keydown', (e) => {
  const r = e.target.closest('[data-fdm]');
  if (r && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    fdOpen(r.dataset.fdm);
  }
});
const fdYClick = (e) => {
  const b = e.target.closest('button[data-fdy]');
  if (!b) return;
  fdYr = b.dataset.fdy;
  fdN = 40;
  fdDN = 60;
  renderFood();
};
$('fdY').addEventListener('click', fdYClick);
$('fdDY').addEventListener('click', fdYClick);
$('fdMore').addEventListener('click', () => {
  fdN += 60;
  renderFood();
});
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ Loading and live updates                                                     │
// ├──────────────────────────────────────────────────────────────────────────────┤
// │ Re-renders on plan/food changes, when you open Life, and when the sync doc   │
// │ changes (09 calls renderFood after renderItems).                             │
// └──────────────────────────────────────────────────────────────────────────────┘
addEventListener('appview', (e) => {
  try {
    if (e.detail === 'food') renderFood();
  } catch (x) {}
});
{
  let n = 0;
  const iv = setInterval(() => {
    if (dbRef) {
      clearInterval(iv);
      dbRef.doc('plan/foodrc').onSnapshot(
        (sn) => {
          if (sn.metadata && sn.metadata.fromCache && !sn.exists) return;
          RC = sn.exists ? JSON.parse(JSON.stringify(sn.data())) : { r: {} };
          if (!RC.r) RC.r = {};
          const n = Object.keys(RC.r).length;
          if (!fdRcBusy) $('fdRcS').textContent = n ? `${n} receipts read. Run again to add new ones.` : '';
          try {
            renderFood();
            if (!$('fdPl').hidden) fdPlRender();
          } catch (e) {}
        },
        () => {},
      );
      dbRef.doc('plan/food').onSnapshot(
        (sn) => {
          if (sn.metadata && sn.metadata.fromCache && !sn.exists) return;
          FOOD = sn.exists ? JSON.parse(JSON.stringify(sn.data())) : { log: {}, fix: {}, est: {} };
          try {
            renderFood();
          } catch (e) {}
        },
        () => {},
      );
    } else if (++n > 120) clearInterval(iv);
  }, 500);
}
try {
  renderFood();
} catch (e) {}
// ┌──────────────────────────────────────────────────────────────────────────────┐
// │ End of the blocks opened in 10 and 09                                        │
// └──────────────────────────────────────────────────────────────────────────────┘
}
}
