// ╔══════════════════════════════════════════════════════════════════════════════╗
// ║ 09 · Daily purchases, email check, sinking funds, subs                       ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ Views: Today > Free cash items (#itList); Money > Sinking funds (#sinking)   ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ Opens a { block that only closes at the very end of 11-life-movies.js. So 10 ║
// ║ and 11 can see its names (dayItems, pieces, bName, LOG...).                  ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ LOG is the database doc plan/spendsync (the nightly email sync writes it     ║
// ║ too):                                                                        ║
// ║   {days: {"YYYY-MM-DD": {items: [...], auto, manual}}, lastCheck}            ║
// ║ An item: {id, src name, amt, b bucket, t "HH:MM", via, what, url, note,      ║
// ║ split: [{n, amt, b}], manual, mv movie details}                              ║
// ║                                                                              ║
// ║ A bucket is a line id (food, shop, tech...) or a fund (FUNDS: sink, emer).   ║
// ║ FUNDS, SHORT names, POTS and SRV come from config/buckets.json.              ║
// ╚══════════════════════════════════════════════════════════════════════════════╝
{
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Buckets and helpers                                                        │
  // ├────────────────────────────────────────────────────────────────────────────┤
  // │ BKT: every bucket you can put an item in. Dates and times are Manila time  │
  // │ (+8h). guess(): picks a bucket from the merchant name.                     │
  // └────────────────────────────────────────────────────────────────────────────┘
  const BKT = [
    ...L.filter((l) => ['grab', 'day', 'plan'].includes(l.g)).map((l) => ({
      id: l.id,
      n: SHORT[l.id] || l.n.replace(/\s*\(.*\)$/, ''),
    })),
    ...FUNDS,
  ];
  const bName = (id) => (BKT.find((b) => b.id === id) || { n: 'Unsorted' }).n;
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ offFree(bucket)                                                            │
  // ├────────────────────────────────────────────────────────────────────────────┤
  // │ An item comes out of free cash unless its bucket is a fund or a line set   │
  // │ aside on payday.                                                           │
  // └────────────────────────────────────────────────────────────────────────────┘
  const offFree = (b) =>
    FUNDS.some((f) => f.id === b) || (!!b && L.some((l) => l.id === b) && cutOn(b));
  const mDate = (ms) => new Date(+ms + 8 * 3600e3).toISOString().slice(0, 10);
  const mTime = (ms) => new Date(+ms + 8 * 3600e3).toISOString().slice(11, 16);
  const t12 = (t) => {
    if (!t || !/^\d\d:\d\d$/.test(t)) return '';
    let h = +t.slice(0, 2);
    const ap = h < 12 ? 'AM' : 'PM';
    h = h % 12 || 12;
    return h + ':' + t.slice(3) + ' ' + ap;
  };
  const num = (s) => +String(s).replace(/,/g, '');
  const r2 = (v) => Math.round(v * 100) / 100;
  const dLbl = (k) => MN[+k.slice(5, 7) - 1] + ' ' + +k.slice(8, 10);
  const wd = (k) =>
    ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(k + 'T12:00:00').getDay()];
  let LOG = { days: {} },
    MC = null,
    busy = false,
    addDay = null,
    selDay = null,
    showAll = false,
    openIt = null,
    lastP = null;
  function guess(src, merch) {
    const t = (src + ' ' + (merch || '')).toLowerCase();
    if (/grabmart|grocer|supermarket|savemore|sm market|puregold|robinsons supermarket/.test(t))
      return 'groc';
    if (/grabcar|grabtaxi|grabbike|grabexpress|grab express|justgrab|grabshare/.test(t))
      return 'car';
    if (/grabfood|grab/.test(t)) return 'food';
    if (/angkas/.test(t)) return 'angkas';
    if (/starbucks/.test(t)) return 'sbux';
    if (/mercury|watsons|southstar|rose pharmacy|salon|clinic/.test(t)) return 'health';
    if (/cinema|netflix|spotify|steam|playstation/.test(t)) return 'ent';
    if (/jollibee|mcdo|restaurant|cafe|coffee/.test(t)) return 'dine';
    return 'shop';
  }
  const dayItems = (d) => {
    const x = LOG.days[d];
    return x && Array.isArray(x.items) ? x.items : [];
  };
  const pieces = (x) => {
    const sp = Array.isArray(x.split) ? x.split.filter((p) => +p.amt > 0) : [];
    const used = sp.reduce((t, p) => t + (+p.amt || 0), 0);
    const rest = r2((+x.amt || 0) - used);
    return [
      ...sp.map((p) => ({ b: p.b || x.b, amt: +p.amt || 0, n: p.n })),
      ...(rest > 0.004 ? [{ b: x.b, amt: rest, rest: 1 }] : []),
    ];
  };
  const fcTotal = (items) =>
    r2(
      items.reduce((t, x) => t + pieces(x).reduce((u, p) => u + (offFree(p.b) ? 0 : p.amt), 0), 0),
    );
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Saving the day log                                                         │
  // └────────────────────────────────────────────────────────────────────────────┘
  async function saveLog() {
    if (!dbRef) return;
    try {
      await dbRef.doc('plan/spendsync').set(JSON.parse(JSON.stringify(LOG)));
    } catch (e) {}
  }
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ commitDay(d)                                                               │
  // ├────────────────────────────────────────────────────────────────────────────┤
  // │ You changed the list for day d: the list becomes the day's total,          │
  // │ E.spend[d] (see 07).                                                       │
  // └────────────────────────────────────────────────────────────────────────────┘
  function commitDay(d) {
    const items = dayItems(d),
      tot = fcTotal(items),
      sp = { ...E.spend };
    if (!items.length) {
      delete sp[d];
      delete LOG.days[d];
    } else {
      sp[d] = tot;
      LOG.days[d] = { ...(LOG.days[d] || {}), items, auto: tot };
      delete LOG.days[d].manual;
    }
    E.spend = sp;
    saveE();
    saveLog();
    renderWk();
  }
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ "Check email now"                                                          │
  // ├────────────────────────────────────────────────────────────────────────────┤
  // │ Through window.claude.use("mcp") and the Gmail connector SRV: looks for    │
  // │ Grab receipts and MariBank debit and QR alerts from the last 4 days and    │
  // │ keeps the last 3. It reads the amounts and drops a MariBank charge that    │
  // │ matches a Grab receipt. A day whose total you typed yourself keeps your    │
  // │ total.                                                                     │
  // └────────────────────────────────────────────────────────────────────────────┘
  function unwrap(r) {
    let p = r && typeof r === 'object' && 'payload' in r ? r.payload : r;
    if (typeof p === 'string') {
      try {
        p = JSON.parse(p);
      } catch (e) {}
    }
    if (p && p.structuredContent) p = p.structuredContent;
    if (p && Array.isArray(p.content)) {
      const t = p.content.find((c) => c && c.type === 'text');
      if (t) {
        try {
          p = JSON.parse(t.text);
        } catch (e) {}
      }
    }
    return p && typeof p === 'object' ? p : {};
  }
  async function call(tool, input) {
    return unwrap(await MC.callTool(SRV, tool, input));
  }
  const kind = (m) => {
    const subj = String(m.subject || ''),
      snd = String(m.sender || '');
    if (/grab\.com/i.test(snd)) return /E-?Receipt/i.test(subj) ? 'grab' : null;
    if (/maribank/i.test(snd))
      return /Debit Card Transaction|QR/i.test(subj) && !/Bi[lI]l Payment|Transfer/i.test(subj)
        ? 'mari'
        : null;
    return null;
  };
  function parse(m, k) {
    const txt = String(m.plaintextBody || m.snippet || '')
      .replace(/\|/g, ' ')
      .replace(/[ \t]+/g, ' ');
    const ts = m.internalDate ? +m.internalDate : Date.parse(m.date),
      url = /^https:\/\//.test(m.viewUrl || '') ? m.viewUrl : '';
    if (k === 'grab') {
      const a = txt.match(/TOTAL(?:\s*\(INCL\. TAX\))?\s*(?:₱|PHP|P)\s*([\d,]+(?:\.\d{1,2})?)/i);
      if (!a) return null;
      const g = (re) => ((txt.match(re) || [])[1] || '').trim();
      const vt = g(/Vehicle type:\s*([A-Za-z]+)/i) || 'Grab',
        pu = g(/Pick up location:\s*([^\n]+?)\s*(?:\n|$)/i),
        dr = g(/Drop off location:\s*([^\n]+?)\s*(?:\n|$)/i),
        pay = g(/Payment Method:\s*([^\n]+?)\s*(?:\n|$)/i);
      const what = [...txt.matchAll(/\b\d+x\s+([^\n₱]+?)\s+₱/g)]
        .map((x) => x[1].trim())
        .slice(0, 4)
        .join(', ');
      const food = /food|mart/i.test(vt);
      return {
        src: food ? pu || vt : pu && dr ? pu + ' → ' + dr : vt,
        amt: num(a[1]),
        grab: 1,
        vt,
        via: vt + (pay ? ' · ' + pay : ''),
        what: food ? what : '',
        t: mTime(ts),
        url,
      };
    }
    if (k === 'mari') {
      const a = txt.match(/Amount:\s*PHP\s*([\d,]+(?:\.\d{1,2})?)/i);
      if (!a) return null;
      const mm = txt.match(/Merchant:\s*([^\n]+?)(?:\s+Please\b|\n|$)/i);
      return {
        src: mm ? mm[1].trim() : 'MariBank purchase',
        amt: num(a[1]),
        merch: mm ? mm[1] : '',
        card: 1,
        via: /QR/i.test(m.subject || '') ? 'MariBank QR' : 'MariBank debit card',
        t: mTime(ts),
        url,
      };
    }
    return null;
  }
  async function checkMail() {
    if (busy) return;
    const S = $('itMailS'),
      B = $('itMailB');
    if (!MC) {
      try {
        MC = await window.claude?.use?.('mcp');
      } catch (e) {
        MC = null;
      }
    }
    if (!MC) {
      S.textContent =
        'Email check works when the planner is open on claude.ai with your personal Gmail connected.';
      return;
    }
    busy = true;
    B.disabled = true;
    S.textContent = 'Checking your email…';
    {
      const r = $('itMailR');
      if (r) {
        r.className = 'itres run';
        r.textContent = 'Checking…';
      }
    }
    try {
      const now = Date.now(),
        days = [0, 1, 2].map((i) => mDate(now - i * 864e5));
      if (dbRef) {
        try {
          const sn = await dbRef.doc('plan/spendsync').get();
          if (sn.exists) {
            LOG = JSON.parse(JSON.stringify(sn.data()));
            if (!LOG.days) LOG.days = {};
          }
        } catch (e) {}
      }
      const r = await call('search_threads', {
        query: '(from:no-reply@grab.com OR from:alerts@maribank.com.ph) newer_than:4d',
        pageSize: 50,
        view: 'THREAD_VIEW_MINIMAL',
      });
      const msgs = [];
      for (const t of r.threads || []) {
        let ms = t.messages || [];
        if ((+t.messageCount || ms.length) > ms.length) {
          try {
            const th = await call('get_thread', { threadId: t.id, messageFormat: 'MINIMAL' });
            if (th.messages) ms = th.messages;
          } catch (e) {}
        }
        msgs.push(...ms);
      }
      const seen = new Set(),
        by = {};
      for (const d of days) by[d] = [];
      for (const m of msgs) {
        if (!m || !m.id || seen.has(m.id)) continue;
        seen.add(m.id);
        const k = kind(m);
        if (!k) continue;
        const ts = m.internalDate ? +m.internalDate : Date.parse(m.date);
        if (!isFinite(ts)) continue;
        const d = mDate(ts);
        if (!(d in by)) continue;
        const known = dayItems(d).find((x) => x.id === m.id);
        let p = null;
        if (known && known.via) {
          p = {
            ...known,
            grab: /grab/i.test(known.via) ? 1 : 0,
            card: /maribank/i.test(known.via) ? 1 : 0,
            merch: known.src,
          };
        } else {
          try {
            p = parse(
              {
                ...m,
                ...(await call('get_message', { messageId: m.id, messageFormat: 'PLAIN_TEXT' })),
              },
              k,
            );
          } catch (e) {
            p = parse(m, k);
          }
        }
        if (p && isFinite(p.amt) && p.amt > 0) by[d].push({ ...p, id: m.id });
      }
      for (const d of days) {
        const g = by[d].filter((x) => x.grab).map((x) => x.amt);
        by[d] = by[d].filter((x) => {
          if (!x.card || !/grab/i.test(x.merch || '')) return true;
          const i = g.indexOf(x.amt);
          if (i < 0) return true;
          g.splice(i, 1);
          return false;
        });
      }
      const kept = [];
      let added = 0,
        addAmt = 0;
      const sp = { ...E.spend };
      for (const d of days) {
        const found = by[d];
        if (!found.length) continue;
        const old = dayItems(d),
          rec = LOG.days[d],
          cur = sp[d];
        const items = [...old.filter((x) => x.manual)];
        for (const f of found) {
          const o = old.find((x) => x.id === f.id);
          if (!o) {
            added++;
            addAmt += f.amt;
          }
          const it = {
            ...(o || {}),
            id: f.id,
            src: o && o.src ? o.src : f.src,
            amt: f.amt,
            b: o && o.b ? o.b : guess(f.vt || f.src, f.merch),
          };
          for (const k of ['t', 'via', 'what', 'url']) if (f[k]) it[k] = f[k];
          items.push(it);
        }
        items.sort((a, b) => String(a.t || '99').localeCompare(String(b.t || '99')));
        const tot = fcTotal(items),
          own = cur != null && cur !== '' && !(rec && !rec.manual && +cur === +rec.auto);
        if (own) {
          kept.push(d);
          LOG.days[d] = { ...(rec || {}), items, manual: true };
        } else {
          LOG.days[d] = { auto: tot, items };
          sp[d] = tot;
        }
      }
      LOG.lastCheck = {
        at: Date.now(),
        added,
        amt: Math.round(addAmt * 100) / 100,
        seen: seen.size,
      };
      E.spend = sp;
      saveE();
      await saveLog();
      renderWk();
      mailRes();
      const at = new Date().toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' });
      let msg = added ? `${added} new purchase${added > 1 ? 's' : ''} added.` : 'Nothing new.';
      if (kept.length) msg += ` ${kept.map(dLbl).join(', ')} kept the total you typed.`;
      S.textContent = msg + ' Checked ' + at + '.';
    } catch (e) {
      const c = String((e && (e.code || e.name || e.message)) || '');
      mailRes(true);
      S.textContent = /not_connected|authz|denied|consent|permission/i.test(c)
        ? "Couldn't reach your personal Gmail. Check that it's still connected in Claude."
        : "Couldn't check your email just now. Try again in a minute.";
    }
    busy = false;
    B.disabled = false;
  }

  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Sinking pots                                                               │
  // ├────────────────────────────────────────────────────────────────────────────┤
  // │ POTS: lines that build up each payday and can be spent from later:         │
  // │ gadgets, gifts, travel, fashion. Balance = paid in so far - items charged  │
  // │ to it.                                                                     │
  // └────────────────────────────────────────────────────────────────────────────┘
  const shareOf = (id, h) => {
    const w = cutWhen(id);
    return w === 's' ? 0.5 : (w === 'a') === (h === 0) ? 1 : 0;
  };
  function renderPots() {
    const el = $('itPots');
    if (!el) return;
    const today = new Date(new Date().toDateString()),
      start = CK[0] ? dk(CK[0].d) : '2026-12-14';
    const ps = POTS.filter((id) => cutOn(id) && L.some((l) => l.id === id));
    if (!ps.length) {
      el.innerHTML = '';
      return;
    }
    el.innerHTML =
      '<div class="poth">Sinking pots</div>' +
      ps
        .map((id) => {
          let inn = 0;
          for (const x of CK) if (x.d <= today) inn += (S[id] || 0) * shareOf(id, x.h);
          let out = 0;
          for (const d in LOG.days)
            if (d >= start)
              for (const it of dayItems(d))
                for (const p of pieces(it)) if (p.b === id) out += p.amt;
          const left = inn - out;
          return `<div class="potr"><span class="nm">${esc(bName(id))}</span><label class="potin"><input type="number" inputmode="numeric" min="0" step="100" data-pot="${id}" value="${S[id] || 0}" aria-label="${esc(bName(id))} a month"><small>/mo</small></label><span class="am${left < 0 ? ' neg' : ''}">${left < 0 ? '−' : ''}${peso(Math.abs(left)).replace(/\.00$/, '')}<small>left</small></span></div>`;
        })
        .join('');
  }
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (!t.dataset || !t.dataset.pot) return;
    set(t.dataset.pot, +t.value || 0);
    saveE();
    renderWk();
  });
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Free cash items list (#itList)                                             │
  // ├────────────────────────────────────────────────────────────────────────────┤
  // │ itemRow(): one item; tap to open and rename, change bucket, split or       │
  // │ delete. renderItems(): totals, day chips, rows (LIM at first, then "Show   │
  // │ more"), add-item form.                                                     │
  // └────────────────────────────────────────────────────────────────────────────┘
  const opts = (sel) => {
    const fc = BKT.filter((b) => !offFree(b.id)),
      fd = BKT.filter((b) => offFree(b.id));
    const o = (b) =>
      `<option value="${b.id}"${b.id === sel ? ' selected' : ''}>${esc(b.n)}</option>`;
    return `<optgroup label="From free cash">${fc.map(o).join('')}</optgroup><optgroup label="From a fund or set-aside">${fd.map(o).join('')}</optgroup>`;
  };
  function itemRow(d, j, x) {
    const key = d + '|' + j,
      open = openIt === key,
      pc = pieces(x),
      split = Array.isArray(x.split) && x.split.length;
    const meta = [t12(x.t), x.via || (x.manual ? 'Added by you' : ''), x.what]
      .filter(Boolean)
      .join(' · ');
    const tags = split
      ? pc
          .map(
            (p) =>
              `<span class="ittag${offFree(p.b) ? ' off' : ''}">${esc(bName(p.b))} ${peso(p.amt).replace(/\.00$/, '')}</span>`,
          )
          .join('')
      : `<span class="ittag${offFree(x.b) ? ' off' : ''}">${esc(bName(x.b))}</span>`;
    let h = `<div class="itr${open ? ' open' : ''}"><button type="button" class="itmain" data-itopen="${key}" aria-expanded="${open}"><span class="tm">${esc(t12(x.t))}</span><span class="nm">${esc(x.src || 'Item')}<small>${esc([x.via || (x.manual ? 'Added by you' : ''), x.what].filter(Boolean).join(' · '))}</small>${x.note ? `<em>${esc(x.note)}</em>` : ''}</span><span class="tg">${tags}</span><span class="am">${peso(+x.amt || 0)}</span></button>`;
    if (open) {
      h += `<div class="itx"><label class="f nm">Name<input data-ite="${key}|src" value="${esc(x.src || '')}" maxlength="60"></label><label class="f nt">Note<input data-ite="${key}|note" value="${esc(x.note || '')}" maxlength="140" placeholder="What was it for?"></label><label class="f bk">${split ? 'Rest goes to' : 'Charge to'}<select data-ite="${key}|b">${opts(x.b)}</select></label><label class="f am">Amount${x.manual ? `<input type="number" inputmode="decimal" step="0.01" min="0" data-ite="${key}|amt" value="${+x.amt || 0}">` : `<b>${peso(+x.amt || 0)}</b>`}</label></div>`;
      if (split) {
        h +=
          `<div class="itsp"><div class="itsph">Split into</div>` +
          x.split
            .map(
              (p, k) =>
                `<div class="itspr"><input data-its="${key}|${k}|n" value="${esc(p.n || '')}" placeholder="What" maxlength="60" aria-label="Part name"><input type="number" inputmode="decimal" step="0.01" min="0" data-its="${key}|${k}|amt" value="${+p.amt || 0}" aria-label="Part amount"><select data-its="${key}|${k}|b" aria-label="Part bucket">${opts(p.b || x.b)}</select><button type="button" class="itdel" data-itsd="${key}|${k}" aria-label="Remove part">×</button></div>`,
            )
            .join('');
        const rest = pc.find((p) => p.rest);
        h += `<div class="itsprest">${rest ? `${peso(rest.amt)} left over stays in ${esc(bName(x.b))}` : x.split.reduce((t, p) => t + (+p.amt || 0), 0) > (+x.amt || 0) + 0.004 ? `<span style="color:var(--red)">The parts add up to more than ${peso(+x.amt || 0)}</span>` : 'Fully split'}</div></div>`;
      }
      h += `<div class="itact"><button type="button" data-itsa="${key}">${split ? '+ Add another part' : 'Split into parts'}</button>${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">Open email</a>` : ''}${x.manual ? `<button type="button" class="itdel" data-itdel="${key}">Remove</button>` : ''}</div>`;
    }
    return h + `</div>`;
  }
  function mailRes(fail) {
    const r = $('itMailR');
    if (!r) return;
    if (fail) {
      r.className = 'itres bad';
      r.textContent = "Couldn't check";
      return;
    }
    const c = LOG && LOG.lastCheck;
    if (!c) {
      r.className = 'itres';
      r.textContent = '';
      return;
    }
    const d = new Date(c.at),
      td = new Date(),
      same = d.toDateString() === td.toDateString(),
      at =
        (same ? '' : MN[d.getMonth()] + ' ' + d.getDate() + ', ') +
        d.toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' });
    r.className = 'itres ' + (c.added ? 'new' : 'ok');
    r.textContent = c.added ? `${c.added} new · ${peso(c.amt)} · ${at}` : `Nothing new · ${at}`;
    r.title = `Last email check: ${at}. Looked at ${c.seen || 0} Grab and MariBank emails from the last 3 days.`;
  }
  function renderItems() {
    try {
      mailRes();
    } catch (e) {}
    const box = $('itList');
    if (!box || wkP === null) return;
    if (!$('itPots').contains(document.activeElement)) renderPots();
    try {
      renderSinking();
    } catch (e) {}
    if (box.contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName))
      return;
    if (lastP !== wkP) {
      lastP = wkP;
      selDay = null;
      showAll = false;
      openIt = null;
      addDay = null;
    }
    const days = wkPeriod(wkP).map(dk),
      withItems = days.filter((d) => dayItems(d).length),
      todayK = dk(new Date());
    if (selDay && !days.includes(selDay)) selDay = null;
    // ┌──────────────────────────────────────────────────────────────────────────┐
    // │ Totals                                                                   │
    // └──────────────────────────────────────────────────────────────────────────┘
    let fc = 0;
    const fund = {},
      byB = {};
    for (const d of selDay ? [selDay] : days)
      for (const x of dayItems(d))
        for (const p of pieces(x)) {
          if (offFree(p.b)) fund[p.b] = (fund[p.b] || 0) + p.amt;
          else {
            fc += p.amt;
            byB[p.b] = (byB[p.b] || 0) + p.amt;
          }
        }
    $('itTot').innerHTML =
      `<div class="ittg"><div class="ittl"><span>From free cash</span><b>${peso(fc)}</b></div>${Object.entries(
        byB,
      )
        .sort((a, b) => b[1] - a[1])
        .map(([b, v]) => `<div><span>${esc(bName(b))}</span><span>${peso(v)}</span></div>`)
        .join('')}</div>` +
      (Object.keys(fund).length
        ? `<div class="ittg"><div class="ittl"><span>From pots and funds</span><b>${peso(Object.values(fund).reduce((a, b) => a + b, 0))}</b></div>${Object.entries(
            fund,
          )
            .map(([b, v]) => `<div><span>${esc(bName(b))}</span><span>${peso(v)}</span></div>`)
            .join('')}</div>`
        : '');
    // ┌──────────────────────────────────────────────────────────────────────────┐
    // │ Day chips                                                                │
    // └──────────────────────────────────────────────────────────────────────────┘
    $('itChips').innerHTML = withItems.length
      ? `<button type="button" class="chip${selDay ? '' : ' on'}" data-itday="">All</button>` +
        withItems
          .slice()
          .reverse()
          .map(
            (d) =>
              `<button type="button" class="chip${selDay === d ? ' on' : ''}" data-itday="${d}" aria-pressed="${selDay === d}">${wd(d)} ${+d.slice(8)}<small>${peso(dayItems(d).reduce((t, x) => t + (+x.amt || 0), 0)).replace(/\.\d\d$/, '')}</small></button>`,
          )
          .join('')
      : '';
    // ┌──────────────────────────────────────────────────────────────────────────┐
    // │ Rows                                                                     │
    // └──────────────────────────────────────────────────────────────────────────┘
    const show = selDay ? [selDay] : withItems.slice().reverse();
    if (addDay && !show.includes(addDay)) show.unshift(addDay);
    let html = '',
      count = 0,
      hidden = 0;
    for (const d of show) {
      const items = dayItems(d),
        typed = E.spend[d];
      const diff = items.length && typed != null && typed !== '' && +typed !== fcTotal(items);
      let rows = '';
      for (const [j, x] of items.entries()) {
        if (!showAll && !selDay && count >= LIM) {
          hidden++;
          continue;
        }
        count++;
        rows += itemRow(d, j, x);
      }
      if (!rows && addDay !== d) continue;
      html += `<div class="itday"><div class="ith"><span>${wd(d)}, ${dLbl(d)}</span>${diff ? `<small>day box says ${peso(+typed)}</small>` : ''}<button type="button" class="itadd" data-itadd="${d}" aria-label="Add an item on ${dLbl(d)}">+</button></div>${rows}`;
      if (addDay === d)
        html += `<form class="itform" data-itform="${d}"><input name="n" placeholder="What, where" maxlength="60" aria-label="What"><input name="a" type="number" inputmode="decimal" step="0.01" min="0" placeholder="₱" aria-label="Amount"><select name="b" aria-label="Charge to">${opts('shop')}</select><button type="submit">Add</button><button type="button" class="itcancel" data-itcancel="1">Cancel</button></form>`;
      html += '</div>';
    }
    if (hidden)
      html += `<button type="button" class="itmore" data-itmore="1">Show ${hidden} more</button>`;
    else if (showAll && count > LIM)
      html += `<button type="button" class="itmore" data-itmore="0">Show less</button>`;
    if (!html) html = `<p class="note" style="margin:0">Nothing logged this period yet.</p>`;
    if (!selDay && !addDay && days.includes(todayK) && !withItems.includes(todayK))
      html =
        `<div class="itday"><div class="ith"><span>Today</span><button type="button" class="itadd" data-itadd="${todayK}" aria-label="Add an item today">+</button></div></div>` +
        html;
    flipList(box, () => {
      box.innerHTML = html;
    });
  }
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (!t.dataset) return;
    if (t.dataset.ite) {
      const [d, j, f] = t.dataset.ite.split('|');
      const it = [...dayItems(d)];
      if (!it[+j]) return;
      const x = { ...it[+j] };
      if (f === 'amt') x.amt = Math.max(0, r2(+t.value || 0));
      else if (f === 'b') x.b = t.value;
      else {
        const v = t.value.trim().slice(0, f === 'note' ? 140 : 60);
        if (v) x[f] = v;
        else if (f === 'note') delete x.note;
      }
      it[+j] = x;
      LOG.days[d] = { ...LOG.days[d], items: it };
      t.blur();
      commitDay(d);
      return;
    }
    if (t.dataset.its) {
      const [d, j, k, f] = t.dataset.its.split('|');
      const it = [...dayItems(d)];
      if (!it[+j]) return;
      const x = { ...it[+j], split: [...(it[+j].split || [])] };
      const p = { ...x.split[+k] };
      if (f === 'amt') p.amt = Math.max(0, r2(+t.value || 0));
      else if (f === 'b') p.b = t.value;
      else p.n = t.value.trim().slice(0, 60);
      x.split[+k] = p;
      it[+j] = x;
      LOG.days[d] = { ...LOG.days[d], items: it };
      t.blur();
      commitDay(d);
    }
  });
  document.addEventListener('click', (e) => {
    let b;
    if ((b = e.target.closest('[data-itsa]'))) {
      const [d, j] = b.dataset.itsa.split('|');
      const it = [...dayItems(d)];
      if (!it[+j]) return;
      const x = { ...it[+j], split: [...(it[+j].split || [])] };
      const rest = (pieces(x).find((p) => p.rest) || { amt: 0 }).amt;
      x.split.push({ n: '', amt: r2(rest), b: x.b });
      it[+j] = x;
      LOG.days[d] = { ...LOG.days[d], items: it };
      commitDay(d);
      setTimeout(() => {
        const ins = document.querySelectorAll('.itspr input[data-its$="|n"]');
        const l = ins[ins.length - 1];
        if (l) l.focus();
      }, 50);
      return;
    }
    if ((b = e.target.closest('[data-itsd]'))) {
      const [d, j, k] = b.dataset.itsd.split('|');
      const it = [...dayItems(d)];
      if (!it[+j]) return;
      const x = { ...it[+j], split: [...(it[+j].split || [])] };
      x.split.splice(+k, 1);
      if (!x.split.length) delete x.split;
      it[+j] = x;
      LOG.days[d] = { ...LOG.days[d], items: it };
      commitDay(d);
    }
  });
  document.addEventListener('click', (e) => {
    const T = e.target;
    let b;
    if ((b = T.closest('[data-itday]'))) {
      const v = b.dataset.itday;
      selDay = v && selDay !== v ? v : null;
      openIt = null;
      renderItems();
      return;
    }
    if ((b = T.closest('[data-itmore]'))) {
      showAll = b.dataset.itmore === '1';
      renderItems();
      return;
    }
    if ((b = T.closest('[data-itopen]'))) {
      openIt = openIt === b.dataset.itopen ? null : b.dataset.itopen;
      renderItems();
      return;
    }
    if ((b = T.closest('[data-itadd]'))) {
      addDay = addDay === b.dataset.itadd ? null : b.dataset.itadd;
      renderItems();
      const f = document.querySelector('.itform input');
      if (f) f.focus();
      return;
    }
    if ((b = T.closest('[data-itdel]'))) {
      const [d, j] = b.dataset.itdel.split('|');
      const it = [...dayItems(d)];
      it.splice(+j, 1);
      LOG.days[d] = { ...(LOG.days[d] || {}), items: it };
      openIt = null;
      commitDay(d);
    }
  });
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-itcancel]')) {
      addDay = null;
      renderItems();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && addDay && e.target.closest && e.target.closest('.itform')) {
      addDay = null;
      e.target.blur();
      renderItems();
    }
  });
  document.addEventListener('submit', (e) => {
    const f = e.target.closest('[data-itform]');
    if (!f) return;
    e.preventDefault();
    const d = f.dataset.itform,
      a = r2(+f.a.value || 0);
    if (a <= 0) {
      f.a.focus();
      return;
    }
    const now = new Date(),
      t =
        d === dk(now)
          ? String(now.getHours()).padStart(2, '0') +
            ':' +
            String(now.getMinutes()).padStart(2, '0')
          : '';
    const it = [
      ...dayItems(d),
      {
        id: 'm' + Date.now().toString(36),
        src: f.n.value.trim().slice(0, 60) || 'Item',
        amt: a,
        b: f.b.value,
        manual: true,
        ...(t ? { t } : {}),
      },
    ];
    LOG.days[d] = { ...(LOG.days[d] || {}), items: it };
    addDay = null;
    document.activeElement && document.activeElement.blur();
    commitDay(d);
  });

  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Sinking funds section (#sinking)                                           │
  // ├────────────────────────────────────────────────────────────────────────────┤
  // │ potStat(id): in, out, left and the items charged to a pot.                 │
  // │ renderSinking(): the main set-aside fund tile plus one ring tile per pot.  │
  // └────────────────────────────────────────────────────────────────────────────┘
  function potStat(id) {
    const today = new Date(new Date().toDateString()),
      start = CK[0] ? dk(CK[0].d) : '2026-12-14';
    let inn = 0;
    for (const x of CK) if (x.d <= today) inn += (S[id] || 0) * shareOf(id, x.h);
    const used = [];
    for (const d in LOG.days)
      if (d >= start)
        for (const it of dayItems(d))
          for (const p of pieces(it))
            if (p.b === id) used.push({ d, ...it, src: p.n || it.src, amt: p.amt });
    used.sort((a, b) => (b.d + (b.t || '')).localeCompare(a.d + (a.t || '')));
    const out = used.reduce((t, x) => t + (+x.amt || 0), 0),
      yout = used.filter((x) => x.d < '2028').reduce((t, x) => t + (+x.amt || 0), 0);
    return { inn, out, left: inn - out, used, yout };
  }
  function saGroups(hh) {
    const g = { b: 0, i: 0, s: 0, p: 0 };
    for (const r of cutRows()) {
      if (!r.v || !cutOn(r.id) || isDir(r.id)) continue;
      const v = hh == null ? r.v : r.v * shareOf(r.id, hh);
      if (r.id === 'inst') g.i += v;
      else if (r.id === 'subs') g.s += v;
      else if (POTS.includes(r.id)) g.p += v;
      else g.b += v;
    }
    return [
      ['Bills', g.b],
      ['Installments', g.i],
      ['Subscriptions', g.s],
      ['Sinking pots', g.p],
    ].filter((x) => x[1] > 0);
  }
  function renderSinking() {
    const el = $('sfTiles');
    if (!el || el.contains(document.activeElement)) return;
    let bills = 0,
      n = 0;
    const grp = saGroups();
    for (const r of cutRows())
      if (r.v && cutOn(r.id) && !isDir(r.id)) {
        bills += r.v;
        n++;
      }
    const f = fundSplit(bills),
      pp = POTS.filter((id) => cutOn(id)).reduce((t, id) => t + (S[id] || 0) / 2, 0);
    let html = `<div class="card sft sfmain"><div class="sfmh"><span class="sfk">Main fund</span><h3>Set-aside fund</h3><div class="big">${peso(bills).replace(/\.00$/, '')}<small style="font-size:13px;color:var(--mute);font-weight:400"> a month</small></div><div class="sub">${n} lines. Top it up with ${peso(f[0]).replace(/\.00$/, '')} mid-month and ${peso(f[1]).replace(/\.00$/, '')} at month-end, then pay each bill when it's due.</div></div><div class="sfgrp">${grp.map((g) => `<div><span>${g[0]}</span><b>${peso(g[1]).replace(/\.00$/, '')}</b><i><em style="width:${bills ? Math.round((g[1] / bills) * 100) : 0}%"></em></i><small>${bills ? Math.round((g[1] / bills) * 100) : 0}% of the fund</small></div>`).join('')}</div></div><div class="sfph"><h3>Sinking pots</h3><span>Inside the set-aside fund, for planned wants. Spend from them in "Where it went".</span></div>`;
    for (const id of POTS) {
      const on = cutOn(id),
        st = potStat(id),
        yr = (S[id] || 0) * 12,
        yu = st.yout,
        pct =
          st.inn > 0 ? Math.min(100, Math.max(0, (st.left / st.inn) * 100)) : st.out > 0 ? 0 : 100,
        neg = st.left < 0;
      const P = (v) => peso(v).replace(/\.00$/, ''),
        K = (v) => {
          v = Math.abs(v);
          return (
            '₱' +
            (v >= 10000
              ? (v / 1000).toFixed(v >= 100000 ? 0 : 1).replace(/\.0$/, '') + 'k'
              : Math.round(v).toLocaleString('en-PH'))
          );
        };
      const stt = neg ? ['bad', 'Pause'] : pct < 50 ? ['warn', 'Running low'] : ['ok', 'On track'],
        C = 2 * Math.PI * 26,
        ring = neg ? 1 : pct / 100;
      const yp = yr > 0 ? Math.min(100, (yu / yr) * 100) : 0,
        now = new Date(),
        pace =
          now.getFullYear() < 2027
            ? 0
            : Math.min(100, ((now - new Date(2027, 0, 1)) / (365 * 864e5)) * 100);
      html +=
        `<div class="card sft pot ${stt[0]}"><div class="poth2"><h3>${esc(bName(id))}</h3>${on ? `<span class="pbadge">${stt[1]}</span>` : ''}</div>` +
        (on
          ? `<div class="pbody"><svg class="pring" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26" class="trk"/><circle cx="32" cy="32" r="26" class="val" stroke-dasharray="${(C * ring).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 32 32)"/><text x="32" y="36" text-anchor="middle">${neg ? '0' : Math.round(pct)}%</text></svg><div class="pnum"><div class="big">${P(Math.abs(st.left))}<small> ${neg ? 'over' : 'left'}</small></div><div class="pmeta"><span>In ${K(st.inn)}</span><span>Spent ${K(st.out)}</span></div></div></div>${neg ? `<div class="pnote">Covered by free cash until the next top-up.</div>` : ''}${yr ? `<div class="pyear"><div class="pyl"><span>2027</span><span>${K(yu)} of ${K(yr)}</span></div><div class="pyb" title="Spent this year against the year's amount. The tick is an even pace for today."><i style="width:${yp}%"></i><b style="left:${pace}%"></b></div></div>` : ''}`
          : `<div class="sub">Not set aside on payday. Tick it in the payday budget to fund it.</div>`) +
        `<label class="sfin"><input type="number" inputmode="numeric" min="0" step="100" data-pot="${id}" value="${S[id] || 0}" aria-label="${esc(bName(id))} a month"> a month, half each payday</label>` +
        (st.used.length
          ? `<div class="sfl">${st.used
              .slice(0, 3)
              .map(
                (x) =>
                  `<div><span>${dLbl(x.d)} · ${esc(x.src || 'Item')}</span><span>${peso(+x.amt || 0)}</span></div>`,
              )
              .join('')}</div>`
          : '') +
        `</div>`;
    }
    el.innerHTML = html;
  }

  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Subscriptions list (plan/subs)                                             │
  // ├────────────────────────────────────────────────────────────────────────────┤
  // │ Edits SUBS (defined in 01). saveSubs() writes plan/subs and sets the       │
  // │ Subscriptions line S.subs to the monthly total.                            │
  // └────────────────────────────────────────────────────────────────────────────┘
  let subsReady = false;
  function saveSubs() {
    if (dbRef)
      dbRef
        .doc('plan/subs')
        .set({ items: JSON.parse(JSON.stringify(SUBS)) })
        .catch(() => {});
    const v = subMonthly();
    if (!E.cut.on.subs) {
      E.cut.on = { ...E.cut.on, subs: true };
      saveE();
    }
    if (S.subs !== v) set('subs', v);
    else render();
  }
  function renderSubs() {
    const el = $('subList');
    if (!el) return;
    const ae = document.activeElement;
    if (el.contains(ae) && /INPUT|SELECT/.test(ae.tagName)) return;
    const mo = subMonthly(),
      ord = (d) =>
        d +
        (d % 10 === 1 && d !== 11
          ? 'st'
          : d % 10 === 2 && d !== 12
            ? 'nd'
            : d % 10 === 3 && d !== 13
              ? 'rd'
              : 'th');
    $('subTot').textContent = `${peso(mo).replace(/\.00$/, '')} a month set aside`;
    el.innerHTML = SUBS.map((x, i) => {
      const fq = x.every === 'y' ? 'y' : x.until ? 'u' : 'm',
        amt = +x.amt || 0;
      const per =
        fq === 'y'
          ? `${peso(amt / 12)} a month set aside, so ${MN[(+x.mon || 1) - 1]}'s charge is covered`
          : fq === 'u'
            ? `not in the monthly total; one-off charges until ${MN[+String(x.until).slice(5) - 1] || ''} ${String(x.until).slice(0, 4)}`
            : '';
      return `<div class="subr${x.off ? ' off' : ''}"><span class="nm"><input data-sf="${i}|n" value="${esc(x.n)}" aria-label="Name">${x.cancel ? '<span class="subtag">Cancelling</span>' : ''}<span class="subfq"><select data-sf="${i}|freq" aria-label="How often"><option value="m"${fq === 'm' ? ' selected' : ''}>Monthly</option><option value="y"${fq === 'y' ? ' selected' : ''}>Yearly</option><option value="u"${fq === 'u' ? ' selected' : ''}>Ends on</option></select>${fq === 'y' ? `<select data-sf="${i}|mon" aria-label="Renewal month">${MN.map((m, k) => `<option value="${k + 1}"${(+x.mon || 1) === k + 1 ? ' selected' : ''}>${m}</option>`).join('')}</select>` : ''}${fq === 'u' ? `<input type="month" data-sf="${i}|until" value="${esc(x.until || '')}" aria-label="Last month">` : ''}</span><input class="subnote" data-sf="${i}|note" value="${esc(x.note || '')}" placeholder="Add a note" aria-label="Note">${per ? `<small>${esc(per)}</small>` : ''}</span><span class="cd"><span class="subbill"><label>Bills on the<input data-sf="${i}|day" type="text" inputmode="numeric" maxlength="2" value="${x.day || ''}" placeholder="?" aria-label="Billing day of the month" class="subday"></label><input data-sf="${i}|card" value="${esc(x.card || '')}" placeholder="Card or account" aria-label="Card"></span>${(() => {
        const n = new Date();
        let r = x.day ? subRoute(x, n.getFullYear(), n.getMonth()) : null;
        if (r && r.ch < new Date(n.toDateString()))
          r = subRoute(
            x,
            n.getMonth() === 11 ? n.getFullYear() + 1 : n.getFullYear(),
            (n.getMonth() + 1) % 12,
          );
        return r
          ? `<small><b>Next: ${esc(r.txt.replace(/^(Charged|Debited) /, ''))}</b>${r.cover ? '<br>' + esc(r.cover) : ''}</small>`
          : '<small class="warnx">Add the billing day to see which payday covers it</small>';
      })()}</span><span class="am"><input type="number" inputmode="decimal" min="0" step="1" data-sf="${i}|amt" value="${amt}" aria-label="${esc(x.n)} amount"></span><span class="ac"><button type="button" class="${x.cancel ? 'on' : ''}" data-sc="${i}" aria-pressed="${!!x.cancel}" title="Mark it as one you plan to cancel">${x.cancel ? 'Cancelling' : 'Keeping'}</button><button type="button" class="${x.off ? 'offb' : ''}" data-so="${i}" aria-pressed="${!!x.off}" title="Turn off once it's no longer charged">${x.off ? 'Stopped' : 'Active'}</button><button type="button" data-sd="${i}" title="Remove" aria-label="Remove ${esc(x.n)}">×</button></span></div>`;
    }).join('');
  }
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (!t.dataset || !t.dataset.sf) return;
    const [i, f] = t.dataset.sf.split('|');
    const x = SUBS[+i];
    if (!x) return;
    if (f === 'freq') {
      delete x.every;
      delete x.until;
      if (t.value === 'y') {
        x.every = 'y';
        x.mon = x.mon || new Date().getMonth() + 1;
      }
      if (t.value === 'u') {
        const d = new Date();
        x.until = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      }
    } else if (f === 'mon') x.mon = +t.value;
    else if (f === 'until') x.until = t.value || undefined;
    else if (f === 'day') x.day = Math.min(31, Math.max(0, Math.round(+t.value || 0)));
    else if (f === 'amt') x.amt = Math.max(0, Math.round((+t.value || 0) * 100) / 100);
    else x[f] = t.value.trim().slice(0, f === 'note' ? 120 : 60);
    t.blur();
    saveSubs();
    renderSubs();
  });
  document.addEventListener('click', (e) => {
    let b;
    if ((b = e.target.closest('[data-sc]'))) {
      const x = SUBS[+b.dataset.sc];
      x.cancel = !x.cancel;
      saveSubs();
      renderSubs();
      return;
    }
    if ((b = e.target.closest('[data-so]'))) {
      const x = SUBS[+b.dataset.so];
      x.off = !x.off;
      saveSubs();
      renderSubs();
      return;
    }
    if ((b = e.target.closest('[data-sd]'))) {
      const x = SUBS[+b.dataset.sd];
      if (x) {
        SUBS.splice(+b.dataset.sd, 1);
        saveSubs();
        renderSubs();
      }
      return;
    }
    if (e.target.closest('#subAdd')) {
      SUBS.push({ id: 's' + Date.now().toString(36), n: 'New subscription', amt: 0, card: '' });
      saveSubs();
      renderSubs();
      const ins = document.querySelectorAll('#subList [data-sf$="|n"]');
      const l = ins[ins.length - 1];
      if (l) {
        l.focus();
        l.select();
      }
    }
  });
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Subscriptions: sync from the database once the plan has loaded             │
  // └────────────────────────────────────────────────────────────────────────────┘
  {
    let tr = 0;
    const iv2 = setInterval(() => {
      if (dbRef && planLoaded) {
        clearInterval(iv2);
        dbRef.doc('plan/subs').onSnapshot(
          (sn) => {
            if (sn.metadata && sn.metadata.fromCache && !sn.exists) return;
            if (sn.exists && Array.isArray(sn.data().items))
              SUBS = JSON.parse(JSON.stringify(sn.data().items));
            else if (!subsReady) {
              subsReady = true;
              saveSubs();
            }
            subsReady = true;
            renderSubs();
            if (S.subs !== subMonthly()) set('subs', subMonthly());
            else render();
          },
          () => {},
        );
      } else if (++tr > 120) clearInterval(iv2);
    }, 500);
  }
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Hooks into earlier code                                                    │
  // ├────────────────────────────────────────────────────────────────────────────┤
  // │ render() is wrapped so it also redraws Sinking funds and Subscriptions.    │
  // │ renderWk() (07) is wrapped so it also redraws the items list.              │
  // └────────────────────────────────────────────────────────────────────────────┘
  {
    const _r = render;
    render = function () {
      if (planLoaded && E.cut && E.cut.on && !('style' in E.cut.on)) {
        E.cut.on = { ...E.cut.on, style: true };
        try {
          saveE();
        } catch (e) {}
      }
      _r.apply(this, arguments);
      try {
        renderSinking();
        renderSubs();
      } catch (e) {}
    };
  }
  const _rw = renderWk;
  renderWk = function () {
    _rw.apply(this, arguments);
    try {
      renderItems();
      renderSinking();
    } catch (e) {}
  };
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Start-up                                                                   │
  // ├────────────────────────────────────────────────────────────────────────────┤
  // │ Email button, connector handle, live sync of plan/spendsync, first draw.   │
  // └────────────────────────────────────────────────────────────────────────────┘
  $('itMailB').addEventListener('click', checkMail);
  (async () => {
    try {
      MC = await window.claude?.use?.('mcp');
    } catch (e) {
      MC = null;
    }
  })();
  let tries = 0;
  const iv = setInterval(() => {
    if (dbRef) {
      clearInterval(iv);
      dbRef.doc('plan/spendsync').onSnapshot(
        (sn) => {
          if (sn.metadata && sn.metadata.fromCache && !sn.exists) return;
          LOG = sn.exists ? JSON.parse(JSON.stringify(sn.data())) : { days: {} };
          if (!LOG.days) LOG.days = {};
          renderItems();
          if (typeof renderFood === 'function') renderFood();
        },
        () => {},
      );
    } else if (++tries > 120) clearInterval(iv);
  }, 500);
  renderItems();
