/* ==========================================================================
   scramble.js — text scramble on hover, for everything clickable with text.

   On pointer-enter the label's letters are swapped for random capitals that
   re-roll several times a second, and the real letters lock back in from
   left to right until the word is whole again — the "scramble text" effect
   from the reference. Spaces stay spaces, so the word shapes stay readable.

   WHICH ELEMENTS: every link and button inside the page (a, button,
   [role=button]) that has text. The label is the deepest element holding
   the text (the <span class="t"> inside "Get in touch", the <a> itself for
   the nav links). The settings console lives outside the page and is not
   touched.

   NO LAYOUT JUMP: scrambled letters are wider or narrower than the real
   ones, and in a right-aligned row of links that would shove the neighbours
   about. The label's width is locked for the length of the scramble.

   Screen readers get the real text: each label carries aria-label with it.
   Off with reduced motion.
   ========================================================================== */
window.PAGE.register('scramble', function (scope) {
  'use strict';

  const CONFIG = {
    on:       true,
    duration: 0.55,  // s from first scrambled frame to the last letter locked
    flicker:  25,    // re-rolls per second of the not-yet-locked letters
    lead:     0.25,  // share of the time every letter stays scrambled before the first locks
    charset:  'letters', // letters | letters+digits | symbols
  };
  const SETS = {
    'letters': 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    'letters+digits': 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
    'symbols': '#%&*+=/\\<>[]{}?!$@',
  };

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const on = window.PAGE.bindings();
  const running = new Map();   // label element -> state

  /* the deepest element whose only content is one text node */
  function labelOf(el){
    const walk = node => {
      if (node.childNodes.length === 1 && node.firstChild.nodeType === 3 && node.textContent.trim()) return node;
      for (const c of node.children){ const f = walk(c); if (f) return f; }
      return null;
    };
    return walk(el);
  }

  function start(label){
    if (!CONFIG.on || running.has(label)) return;
    const text = label.textContent;
    if (!label.hasAttribute('aria-label')) label.setAttribute('aria-label', text.trim());
    const w = label.getBoundingClientRect().width;
    const prev = { width: label.style.width, display: label.style.display, whiteSpace: label.style.whiteSpace };
    /* lock the width so the scramble cannot move anything around it */
    if (getComputedStyle(label).display === 'inline') label.style.display = 'inline-block';
    label.style.width = w + 'px';
    label.style.whiteSpace = 'nowrap';
    const chars = [...text];
    const n = chars.length;
    const st = { text, chars, prev, t0: performance.now(), lastRoll: 0, shown: chars.slice(), raf: 0 };
    running.set(label, st);
    const pool = SETS[CONFIG.charset] || SETS.letters;
    const D = Math.max(0.05, CONFIG.duration) * 1000;
    const lead = Math.min(0.9, Math.max(0, CONFIG.lead));

    const frame = now => {
      const e = now - st.t0;
      /* letter i locks at lead + i/n of the remaining time: left to right */
      const reroll = now - st.lastRoll >= 1000 / Math.max(1, CONFIG.flicker);
      if (reroll) st.lastRoll = now;
      let out = '';
      for (let i = 0; i < n; i++){
        const c = chars[i];
        const lockAt = D * (lead + (1 - lead) * ((i + 1) / n));
        if (!c.trim() || e >= lockAt) { out += c; continue; }
        if (reroll) st.shown[i] = pool[(Math.random() * pool.length) | 0];
        out += st.shown[i];
      }
      label.textContent = out;
      if (e >= D){ stop(label); return; }
      st.raf = requestAnimationFrame(frame);
    };
    st.raf = requestAnimationFrame(frame);
  }

  function stop(label){
    const st = running.get(label);
    if (!st) return;
    cancelAnimationFrame(st.raf);
    label.textContent = st.text;
    label.style.width = st.prev.width;
    label.style.display = st.prev.display;
    label.style.whiteSpace = st.prev.whiteSpace;
    running.delete(label);
  }

  const bound = new WeakSet();
  function bind(root){
    root.querySelectorAll('a, button, [role="button"]').forEach(el => {
      if (bound.has(el) || el.closest('[data-no-scramble]')) return;   /* e.g. the Contact card's details: plain */
      const label = labelOf(el);
      if (!label) return;
      bound.add(el);
      on(el, 'pointerenter', () => start(labelOf(el) || label));
      on(el, 'focus', () => start(labelOf(el) || label));      // keyboard users get it too
    });
  }
  bind(scope);

  function apply(){ if (!CONFIG.on) [...running.keys()].forEach(stop); }
  /* bind: for links built later (the footer, js/footer.js) */
  window.SCRAMBLE = { config: CONFIG, apply, bind };

  return function destroy(){
    [...running.keys()].forEach(stop);
    on.release();
    if (window.SCRAMBLE && window.SCRAMBLE.config === CONFIG) delete window.SCRAMBLE;
  };
});
