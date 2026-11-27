/* ==========================================================================
   lines.js — THE BODY TEXT ANIMATION, for every body text on the site.

   After the reference (studiodialect.com): a text is cut into its real
   lines; each line sits in its own clipping box and rises into it from
   below (150% -> 0: clear of the mask's bottom padding), expo.out, 0.9s a line, lines 0.08s apart.

   WHEN: a text plays the moment it becomes visible on screen (the scroll
   decides when, the clock how fast), and resets once it is gone again, so
   it plays every time it comes back. The hero's texts wait for the loader.

   WHICH: every small label / paragraph (the .t texts) in the hero and the
   story, listed in SEL. Not links and buttons (they have the hover
   scramble), not the live readouts (621 Y), not the word columns (a stream,
   not text to read). Texts with markup inside (a label with its // vector)
   rise as one line.

   js/story.js uses window.LINES for the texts whose content changes (the
   skeleton card's line) or that it times itself.
   ========================================================================== */
(function(){
  'use strict';
  /* power3.out over 1.2s, lines 0.12s apart: expo.out finished almost all
     of its travel in the first tenth, so on small text the reveal read as
     a cut. This one is seen. */
  const CONFIG = { dur: 1.2, stagger: 0.12, rise: 150 };
  const ease = (window.gsap && gsap.parseEase('power3.out')) || (t => 1 - Math.pow(1 - t, 3));
  const clamp01 = v => Math.min(1, Math.max(0, v));

  const SEL = [
    '.hero .lbl', '.hero .v-lbl--1', '.hero .v-lbl--2', '.hero .v-lbl--range', '.hero .v-lbl--mid', '.hero .v-lbl--max',
    '.st-side', '.st-scroll', '.st-lab p', '.st-foot p', '.st-card__list li > span', '.st-fin__by', '[data-lines]',
  ].join(',');

  /* cut into lines (words grouped by their top), each in a clip */
  function split(el){
    if (el.querySelector('.lm')) return;
    if (el.children.length){                        /* has markup: one line */
      el.innerHTML = `<span class="lm"><span class="li">${el.innerHTML}</span></span>`;
      return;
    }
    const text = (el.dataset.text = el.dataset.text || el.textContent.trim());
    el.innerHTML = text.split(/\s+/).map(w => `<span class="lw">${w}</span>`).join(' ');
    const rows = []; let top = null;
    el.querySelectorAll('.lw').forEach(w => {
      if (top === null || Math.abs(w.offsetTop - top) > 2){ rows.push([]); top = w.offsetTop; }
      rows[rows.length - 1].push(w.textContent);
    });
    el.innerHTML = rows.map(r => `<span class="lm"><span class="li">${r.join(' ')}</span></span>`).join('');
  }

  /* one text's state */
  function make(el){ split(el); return { el, lines: [...el.querySelectorAll('.li')], t0: null, last: -2, hero: !!el.closest('.hero'), right: !!el.closest('.viewer'), delay: +(el.dataset.linesDelay || 0) }; }
  function draw(L, now){
    const t = L.t0 === null ? -1 : (now - L.t0) / 1000 - (L.delay || 0);   /* a text may wait for the one before it (line after line) */
    const total = CONFIG.dur + CONFIG.stagger * L.lines.length;
    const key = t < 0 ? -1 : t > total ? total : t;
    if (key === L.last) return;
    L.last = key;
    L.lines.forEach((ln, i) => {
      const k = t < 0 ? 0 : ease(clamp01((t - i * CONFIG.stagger) / CONFIG.dur));
      ln.style.transform = k >= 1 ? '' : `translate3d(0, ${((1 - k) * CONFIG.rise).toFixed(2)}%, 0)`;
    });
  }
  /* forward while on, backward while off: the out is the in reversed */
  let lastNow = 0;
  function play(L, on, now){
    const dt = lastNow ? Math.min(.1, (now - lastNow) / 1000) : 0;
    const total = CONFIG.dur + CONFIG.stagger * L.lines.length + (L.delay || 0);
    L.v = Math.min(total, Math.max(0, (L.v || 0) + (on ? dt : -dt)));
    L.t0 = L.v > 0 ? now - L.v * 1000 : null;
    draw(L, now);
  }

  /* visible = shown (no hidden / transparent ancestor) and on screen */
  function shown(el){
    if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  }

  let items = [], gate = false;
  function collect(){
    const seen = new Set(items.map(i => i.el));
    document.querySelectorAll(SEL).forEach(el => { if (!seen.has(el)) items.push(make(el)); });
  }
  /* re-cut when the lines may have changed (a resize, the web font) */
  function recut(){
    items = items.map(L => {
      if (L.el.dataset.text) L.el.innerHTML = L.el.dataset.text;
      const n = make(L.el); n.t0 = L.t0; n.v = L.v; n.vis = L.vis; n.managed = L.managed; return n;
    });
  }
  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(recut, 200); });
  if (document.fonts) document.fonts.ready.then(() => recut());

  let frameN = 0;
  function tick(now){
    requestAnimationFrame(tick);
    if (!gate) return;
    if (++frameN % 8 === 0) items.forEach(L => { L.vis = shown(L.el); });   /* a layout read: not every frame */
    /* the hero's texts go out as soon as the hero starts to leave */
    /* (read from the inline style js/scroll.js writes: no style recalculation every frame) */
    const leaving = (+document.documentElement.style.getPropertyValue('--deep') || 0) > .02;
    /* the home page's way in (js/intro.js): the HUD's labels, then the viewer's */
    const I = window.INTRO;
    items.forEach(L => { if (!L.managed) play(L, !!L.vis && !(L.hero && leaving) && (!I || !L.hero || (L.right ? I.rightOn : I.texts)), now); });
    lastNow = now;
  }

  function start(){
    collect();
    items.forEach(L => draw(L, performance.now()));   /* hidden below their clips from the first paint */
    const go = () => { collect(); gate = true; };
    (window.LOADER && window.LOADER.done ? window.LOADER.done : Promise.resolve()).then(go, go);
    requestAnimationFrame(tick);
  }

  /* for js/story.js: the texts inside a block it shows and hides, which it
     then drives itself (LINES.drive) instead of the visibility check */
  const cache = new Map();
  function within(box){
    if (!gate || !items.length) return null;
    if (cache.has(box)) return cache.get(box).map(i => items[i]);
    const idx = [];
    items.forEach((L, i) => { if (box === L.el || box.contains(L.el)){ L.managed = true; idx.push(i); } });
    cache.set(box, idx);
    return idx.map(i => items[i]);
  }
  function drive(L, on){ const n = performance.now(); if (L.lastDrive && n - L.lastDrive < 4) return; L.lastDrive = n; play(L, on, n); }
  window.LINES = { config: CONFIG, make, play, split, within, drive };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 0), { once: true });
  else setTimeout(start, 0);
})();
