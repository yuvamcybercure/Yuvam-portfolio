/* ==========================================================================
   titlefx.js — the headline's liquid reveal, after the reference clip.

   WHAT HAPPENS, row by row — the first, then the second, then the third:
     1. a line arrives as a soft, very blurred smudge, a little narrower than itself;
     2. the ink "goes solid": its blurred edge is thresholded, so the letters
        of the line are one fused blob with a wavy outline;
     3. the blur shrinks and the blob pulls apart into bold, bleeding letters;
     4. the letters sharpen to the crisp face, the filters are removed, and
        what is left is the plain live text. The texture then fades in.

   HOW: blur on each line + contrast on the whole headline over an opaque
   black ground (see the LIQUID REVEAL block in css/sections.css). Both are
   compositor filters, so this runs on the GPU; each frame only a few
   numbers change. The text is the real <h1> the whole time.

   NOT ON PHONES AND NOT WITH REDUCED MOTION: the headline is simply there.
   If anything fails, the head script unhides the title after 4s on its own.
   ========================================================================== */
window.PAGE.register('titlefx', function (scope) {
  'use strict';
  const title = scope.querySelector('.hero .title');
  const release = () => document.documentElement.classList.remove('title-pending');
  if (!title){ release(); return; }
  const type = title.querySelector('.title__type');

  const CONFIG = {
    on:       true,   // play on load
    delay:    0.2,    // s before the first line
    /* ROW BY ROW. Each row has its own start and its own speed, so the
       rhythm of the three can be set by eye: gap2 / gap3 are the seconds
       from the previous row's start; dur1..3 how long each row takes from
       smudge to crisp. */
    gap2:     0.32,   // s after row 1 starts, row 2 starts
    gap3:     0.32,   // s after row 2 starts, row 3 starts
    dur1:     0.8,    // s row 1 takes
    dur2:     0.8,    // s row 2 takes
    dur3:     0.8,    // s row 3 takes
    slowmo:   1,      // PREVIEW ONLY: 1 = real speed, 0.25 = four times slower, to study the rows
    blur:     0.12,   // starting blur, as a share of the font size
    smear:    0.93,   // starting width of a line (1 = its own width). Below 1 on purpose: the
                      // blur adds ink on both sides, and a narrower start keeps the blob off
                      // the column's left and right edges instead of hitting them
    soft:     0.2,    // share of the first line's time spent as a soft smudge before the ink goes solid
    hardness: 24,     // how hard the threshold is once solid (the contrast)
    texFade:  0.5,    // s for the texture to fade in once the text is crisp
  };

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = window.matchMedia('(max-width:720px)').matches;

  /* each line with the pieces that belong to it, and the point it stretches
     from (the middle of its own ink, in % of the headline box) */
  const L = [
    { els: [title.querySelector('.ln--1')], origin: '49.8%' },
    { els: [title.querySelector('.ln--2'), title.querySelector('.title__slash')], origin: '47%' },
    { els: [title.querySelector('.ln--3'), title.querySelector('.title__dot')], origin: '66%' },
  ].map(l => ({ ...l, els: l.els.filter(Boolean) })).filter(l => l.els.length);

  let raf = 0, t0 = 0, playing = false, done = false, lastKey = '';

  const clamp01 = v => Math.min(1, Math.max(0, v));
  const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const easeOut = x => 1 - Math.pow(1 - x, 3);

  /* The ink is drawn WHITE during the reveal, so the threshold sits at half
     coverage (contrast pivots on 0.5), and a cream layer multiplied on top
     (.title__tint) turns white back into the ink and leaves black black. */
  const tint = document.createElement('span');
  tint.className = 'title__tint';
  tint.setAttribute('aria-hidden', 'true');
  type.after(tint);

  function setContrast(k){ type.style.setProperty('--goo-k', k.toFixed(3)); }

  const alt = () => window.REVEALS && window.REVEALS.on();
  function setLine(l, p, fs){
    /* another style chosen in the console (js/reveals.js) */
    if (alt()){
      l.els.forEach(el => {
        el.style.opacity = p < 0 ? '0' : '';
        el.style.transform = '';
        el.style.filter = p < 0 ? '' : window.REVEALS.fx(el, p, fs);
      });
      return;
    }
    if (p < 0){ l.els.forEach(el => { el.style.opacity = '0'; }); return; }
    const left = 1 - easeOut(p);
    const b = CONFIG.blur * fs * Math.pow(left, 1.15);
    const sx = 1 + (CONFIG.smear - 1) * left;
    l.els.forEach(el => {
      el.style.opacity = smooth(0, 0.1, p).toFixed(3);
      el.style.filter = `blur(${b.toFixed(2)}px)`;
      el.style.transformOrigin = el.classList.contains('ln') ? `${l.origin} 50%` : '';
      el.style.transform = `scaleX(${sx.toFixed(4)})`;
    });
  }
  function clearLine(l){
    l.els.forEach(el => { el.style.opacity = ''; el.style.filter = ''; el.style.transform = ''; el.style.transformOrigin = ''; if (window.REVEALS) window.REVEALS.clear(el); });
  }

  function finish(){
    cancelAnimationFrame(raf); raf = 0;
    playing = false; done = true;
    L.forEach(clearLine);
    type.style.removeProperty('--goo-k');
    title.classList.remove('is-revealing');
    release();
    if (CONFIG.texFade > 0 && title.animate){
      title.querySelectorAll('.title__tex, .title__dot-tex').forEach(el => {
        el.animate([{ opacity: 0 }, { opacity: getComputedStyle(el).opacity }],
                   { duration: CONFIG.texFade * 1000, easing: 'ease-out' });
      });
    }
  }

  function play(){
    if (playing) finish();
    const fs = parseFloat(getComputedStyle(L[0].els[0]).fontSize) || 100;
    title.classList.add('is-revealing');
    setContrast(1);
    L.forEach(l => setLine(l, -1, fs));
    release();
    playing = true; done = false;
    t0 = performance.now();
    const durs = [CONFIG.dur1, CONFIG.dur2, CONFIG.dur3].map(d => Math.max(0.05, d));
    const starts = [CONFIG.delay, CONFIG.delay + CONFIG.gap2, CONFIG.delay + CONFIG.gap2 + CONFIG.gap3];
    const total = Math.max(...L.map((_, i) => starts[i] + durs[i]));
    const rate = Math.max(0.02, CONFIG.slowmo || 1);
    const loop = now => {
      if (!playing) return;
      const t = (now - t0) / 1000 * rate;
      /* one threshold for the whole headline: soft while row 1 arrives, then hard */
      const pk = (t - starts[0]) / durs[0];
      setContrast(alt() ? 1 : 1 + (CONFIG.hardness - 1) * smooth(0, Math.max(0.01, CONFIG.soft), pk));
      L.forEach((l, i) => {
        const p = (t - starts[i]) / durs[i];
        setLine(l, Math.min(p, 1), fs);
      });
      if (t >= total){ finish(); return; }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }

  const keyOf = () => JSON.stringify(CONFIG);
  function apply(){
    /* a changed dial replays the reveal so it can be judged — never on top
       of the load-time intro */
    const k = keyOf();
    if (done && k !== lastKey){
      clearTimeout(apply.t);
      apply.t = setTimeout(() => { if (CONFIG.on) play(); }, 250);
    }
    lastKey = k;
  }

  /* a replay (the console, js/reveals.js, the loader) never runs before the
     load-time reveal has had its turn: that was the headline showing,
     vanishing and playing again on the way in */
  let started = false;
  window.TITLEFX = { config: CONFIG, apply, replay(){ if (started) play(); } };

  if (reduced || phone || !CONFIG.on || !L.length){ release(); done = true; started = true; lastKey = keyOf(); }
  else {
    const go = () => { started = true; lastKey = keyOf(); play(); };
    /* after the loader has left (js/loader.js), and after the font */
    const gate = window.INTRO ? window.INTRO.right : window.LOADER ? window.LOADER.done : Promise.resolve();   /* home: its turn in the way in (js/intro.js) */
    gate.then(() => document.fonts && document.fonts.ready ? document.fonts.ready : null).then(go).catch(go);
  }

  return function destroy(){
    playing = false;
    cancelAnimationFrame(raf);
    clearTimeout(apply.t);
    L.forEach(clearLine);
    tint.remove();
    title.classList.remove('is-revealing');
    release();
    if (window.TITLEFX && window.TITLEFX.config === CONFIG) delete window.TITLEFX;
  };
});
