// ╔══════════════════════════════════════════════════════════════════════════════╗
// ║ money-inputs.js · money field formatting                                     ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ Runs first, from <head>, before anything else on the page.                   ║
// ║                                                                              ║
// ║ Turns every <input type="number"> (except #nwHS, #mLeft and data-lp) into a  ║
// ║ text field that shows 12,345.67 when you are not in it and plain digits      ║
// ║ while you type.                                                              ║
// ║                                                                              ║
// ║ It also patches HTMLInputElement.value, so reading .value on a money field   ║
// ║ always gives the number without commas. The rest of the code never has to    ║
// ║ strip commas itself.                                                         ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ Defines:  window.MFMT(n), which formats a number as 12,345.67                ║
// ╚══════════════════════════════════════════════════════════════════════════════╝
(() => {
  const NOT = new Set(['nwHS', 'mLeft']),
    F = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  window.MFMT = (n) => F.format(Math.round(+n * 100) / 100 || 0);
  const D = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'),
    isM = (el) => el.dataset && el.dataset.money === '1';
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ .value without commas                                                      │
  // ├────────────────────────────────────────────────────────────────────────────┤
  // │ Reading gives digits only; setting a number while the field is not focused │
  // │ shows it formatted.                                                        │
  // └────────────────────────────────────────────────────────────────────────────┘
  Object.defineProperty(HTMLInputElement.prototype, 'value', {
    configurable: true,
    enumerable: true,
    get() {
      const v = D.get.call(this);
      return isM(this) ? v.replace(/,/g, '') : v;
    },
    set(v) {
      if (
        isM(this) &&
        document.activeElement !== this &&
        v !== '' &&
        v != null &&
        isFinite(+String(v).replace(/,/g, ''))
      )
        v = MFMT(+String(v).replace(/,/g, ''));
      D.set.call(this, v);
    },
  });
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Converting fields                                                          │
  // ├────────────────────────────────────────────────────────────────────────────┤
  // │ A MutationObserver converts number fields as they are added to the page,   │
  // │ and formats placeholders too.                                              │
  // └────────────────────────────────────────────────────────────────────────────┘
  const conv = (el) => {
    if (el.tagName !== 'INPUT' || el.type !== 'number' || NOT.has(el.id) || el.dataset.lp) return;
    const raw = D.get.call(el);
    el.type = 'text';
    el.inputMode = 'decimal';
    el.dataset.money = '1';
    el.autocomplete = 'off';
    if (raw !== '') el.value = raw;
    const ph = el.getAttribute('placeholder');
    if (ph && /^[\d,.]+$/.test(ph) && ph !== '0') el.placeholder = MFMT(+ph.replace(/,/g, ''));
  };
  const scan = (n) => {
    if (n.nodeType !== 1) return;
    if (n.tagName === 'INPUT') conv(n);
    else n.querySelectorAll && n.querySelectorAll('input[type=number]').forEach(conv);
  };
  new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === 'attributes') {
        if (m.target.tagName === 'INPUT' && isM(m.target)) {
          const ph = m.target.getAttribute('placeholder');
          if (ph && /^\d[\d,]*$/.test(ph) && ph !== '0' && !ph.includes('.'))
            m.target.setAttribute('placeholder', MFMT(+ph.replace(/,/g, '')));
        }
      } else m.addedNodes.forEach(scan);
    }
  }).observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['placeholder'],
  });
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Focus in: raw digits, selected. Focus out: formatted.                      │
  // └────────────────────────────────────────────────────────────────────────────┘
  document.addEventListener('focusin', (e) => {
    const t = e.target;
    if (t.tagName === 'INPUT' && isM(t)) {
      const v = D.get.call(t).replace(/,/g, '');
      D.set.call(t, v === '' ? '' : String(+v));
      requestAnimationFrame(() => {
        try {
          t.select();
        } catch (x) {}
      });
    }
  });
  document.addEventListener('focusout', (e) => {
    const t = e.target;
    if (t.tagName === 'INPUT' && isM(t)) {
      const v = D.get.call(t).replace(/,/g, '');
      if (v !== '' && isFinite(+v)) D.set.call(t, MFMT(+v));
    }
  });
  // ┌────────────────────────────────────────────────────────────────────────────┐
  // │ Typing                                                                     │
  // ├────────────────────────────────────────────────────────────────────────────┤
  // │ Money fields only take digits, one dot and up to 2 decimals.               │
  // └────────────────────────────────────────────────────────────────────────────┘
  document.addEventListener('beforeinput', (e) => {
    const t = e.target;
    if (!(t.tagName === 'INPUT' && isM(t)) || !e.data) return;
    if (/[^\d.,]/.test(e.data)) e.preventDefault();
  });
})();
