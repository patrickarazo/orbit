// ╔══════════════════════════════════════════════════════════════════════════════╗
// ║ details-anim.js · fold-out animation                                         ║
// ╟──────────────────────────────────────────────────────────────────────────────╢
// ║ Runs last. Smooth open and close for fold-out groups: <details class="bsg">  ║
// ║ with a <div class="bsb"> body, as in Net worth. Skipped when the system asks ║
// ║ for reduced motion.                                                          ║
// ╚══════════════════════════════════════════════════════════════════════════════╝
document.addEventListener('click', (e) => {
  const sm = e.target.closest('details.bsg>summary');
  if (!sm) return;
  const d = sm.parentElement,
    b = d.querySelector(':scope>.bsb');
  if (!b || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  e.preventDefault();
  const ease = 'cubic-bezier(.45,0,.2,1)',
    run = d._anim,
    from = run ? b.offsetHeight : null;
  if (run) {
    run.onfinish = null;
    run.cancel();
    d._anim = null;
  }
  const opening = !d.open || d.classList.contains('closing');
  d.classList.remove('closing');
  if (opening) {
    d.open = true;
    b.style.height = '';
    const pb = getComputedStyle(b).paddingBottom,
      h = b.scrollHeight,
      h0 = from ?? 0;
    const dur = Math.round(Math.min(550, 240 + (h - h0) * 0.5));
    d.style.setProperty('--fd', dur + 'ms');
    const a = b.animate(
      [
        { height: h0 + 'px', paddingBottom: h0 ? pb : '0px', opacity: h0 ? 1 : 0 },
        { height: h + 'px', paddingBottom: pb, opacity: 1 },
      ],
      { duration: dur, easing: ease },
    );
    d._anim = a;
    a.onfinish = () => {
      d._anim = null;
    };
  } else {
    const h = from ?? b.offsetHeight,
      dur = Math.round(Math.min(550, 240 + h * 0.5));
    d.style.setProperty('--fd', dur + 'ms');
    d.classList.add('closing');
    const a = b.animate(
      [
        { height: h + 'px', opacity: 1 },
        { height: '0px', paddingBottom: '0px', opacity: 0 },
      ],
      { duration: dur, easing: ease, fill: 'forwards' },
    );
    d._anim = a;
    a.onfinish = () => {
      d.open = false;
      d.classList.remove('closing');
      a.cancel();
      d._anim = null;
    };
  }
});
