/* ==========================================================================
   reveals.js — the title reveals to choose from (console: Title > Style).

   "Liquid" is the site's own (blur + threshold, js/titlefx.js / story.js).
   The other forty-five are odd on purpose — none is a plain mask wipe. Each is
   one function of the reveal's progress t (0 hidden .. 1 crisp) that
   returns the element's filter and sets what else it needs (mask, shadows,
   the independent scale / rotate / translate properties — never
   `transform`, which the page uses to place things). At t = 1 everything is
   removed and the title is plain live text again.

   The callers (titlefx.js, story.js) ask REVEALS.fx(el, t, size) whenever
   REVEALS.config.mode is not "Liquid"; size is the font size in px.
   ========================================================================== */
(function(){
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const clamp01 = v => Math.min(1, Math.max(0, v));
  const eo = t => 1 - Math.pow(1 - t, 3);
  const eio = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const sm = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const rnd = s => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  /* one hidden <svg> for the filters; one filter per element and style */
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  const mount = () => { if (!svg.isConnected) document.body.appendChild(svg); };
  let uid = 0;
  const cache = new WeakMap();      // el -> { [style]: { id, q: name -> node } }
  function filterFor(el, key, markup){
    mount();
    let m = cache.get(el); if (!m){ m = {}; cache.set(el, m); }
    if (m[key]) return m[key];
    const id = 'rvx' + (++uid);
    const f = document.createElementNS(NS, 'filter');
    f.setAttribute('id', id);
    f.setAttribute('x', '-25%'); f.setAttribute('y', '-60%'); f.setAttribute('width', '150%'); f.setAttribute('height', '220%');
    f.setAttribute('color-interpolation-filters', 'sRGB');
    f.innerHTML = markup;
    svg.appendChild(f);
    const q = {}; f.querySelectorAll('[data-k]').forEach(n => { q[n.dataset.k] = n; });
    return (m[key] = { id, q });
  }
  const at = (n, k, v) => { const s = typeof v === 'number' ? v.toFixed(3) : v; if (n.getAttribute(k) !== s) n.setAttribute(k, s); };

  /* the grain, as the page's background grain: fine fractal noise whose
     seed changes 24 times a second */
  const GRAIN = `<feTurbulence data-k="n" type="fractalNoise" baseFrequency="0.85" numOctaves="1" seed="1" result="n"/>`;
  const grainMask = (from) => `${GRAIN}
    <feColorMatrix data-k="th" in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  12 0 0 0 -6" result="m"/>
    <feComposite in="${from}" in2="m" operator="in"/>`;
  const seed24 = () => Math.floor(performance.now() / 1000 * 24);
  /* threshold the noise: p 0 lets nothing through, 1 everything */
  function grainAt(q, p, k = 14){
    const thr = .78 - .62 * p;      // fractal noise sits mostly in .3 .. .7
    at(q.th, 'values', `0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  ${k} 0 0 0 ${(-k * thr).toFixed(3)}`);
    at(q.n, 'seed', String(seed24() % 97));
  }

  /* ---- the styles --------------------------------------------------------- */
  const S = {};

  /* 1. LIQUID THROUGH GRAIN: the site's liquid reveal, but the ink comes up
        through the background grain — speckled first, then filling in */
  S['Liquid + grain'] = (el, t, fs) => {
    const f = filterFor(el, 'lg', `
      <feGaussianBlur data-k="b" in="SourceGraphic" stdDeviation="0" result="bl"/>
      <feColorMatrix data-k="k" in="bl" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0" result="ink"/>
      ${grainMask('ink')}`);
    const left = 1 - eo(t), k = 1 + 23 * sm(0, .2, t);
    at(f.q.b, 'stdDeviation', .12 * fs * Math.pow(left, 1.15));
    at(f.q.k, 'values', `1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${k.toFixed(2)} ${(-(k - 1) / 2).toFixed(3)}`);
    grainAt(f.q, sm(.05, .95, t));
    el.style.scale = `${(1 - .07 * left).toFixed(4)} 1`;
    return `url(#${f.id})`;
  };

  /* 2. STATIC: nothing but grain at first; the letters condense out of it */
  S['Static'] = (el, t, fs) => {
    const f = filterFor(el, 'st', `
      <feMorphology data-k="d" in="SourceGraphic" operator="dilate" radius="0" result="fat"/>
      ${grainMask('fat')}`);
    at(f.q.d, 'radius', fs * .05 * (1 - eo(t)));
    grainAt(f.q, eio(t), 9);
    return `url(#${f.id})`;
  };

  /* 3. GLITCH: RGB channels torn apart and jittering, slices jumping
        sideways, settling into the letters */
  S['Glitch'] = (el, t, fs) => {
    const left = 1 - eo(t), j = Math.floor(performance.now() / 50);
    const d = fs * .18 * left;
    el.style.textShadow = left > .01 ? `${(d * (rnd(j) - .5) * 2).toFixed(1)}px 0 rgba(255,20,20,.9), ${(-d * (rnd(j + 7) - .5) * 2).toFixed(1)}px 0 rgba(0,192,90,.8)` : '';
    const a = rnd(j + 3) * 100, b = Math.min(100, a + 8 + rnd(j + 5) * 30);
    el.style.clipPath = left > .05 && rnd(j + 9) < .7 ? `polygon(0 0,100% 0,100% ${a}%,${(rnd(j) * 8 * left).toFixed(1)}% ${a}%,${(rnd(j) * 8 * left).toFixed(1)}% ${b}%,100% ${b}%,100% 100%,0 100%)` : '';
    el.style.translate = `${(fs * .25 * left * (rnd(j + 11) - .5)).toFixed(1)}px 0`;
    return `opacity(${sm(0, .15, t).toFixed(3)})`;
  };

  /* 4. MELT: heat haze — the letters wobble in a turbulent field that calms */
  S['Melt'] = (el, t, fs) => {
    const f = filterFor(el, 'me', `
      <feTurbulence data-k="n" type="turbulence" baseFrequency="0.012 0.04" numOctaves="2" seed="3" result="w"/>
      <feDisplacementMap data-k="d" in="SourceGraphic" in2="w" scale="0" xChannelSelector="R" yChannelSelector="G"/>`);
    at(f.q.d, 'scale', fs * 1.4 * Math.pow(1 - eo(t), 1.3));
    at(f.q.n, 'seed', String(Math.floor(performance.now() / 90) % 50));
    return `url(#${f.id}) opacity(${sm(0, .25, t).toFixed(3)})`;
  };

  /* 5. PIXEL: a coarse mosaic that refines step by step */
  S['Pixel'] = (el, t, fs) => {
    const f = filterFor(el, 'px', `
      <feFlood data-k="fl" x="0" y="0" width="2" height="2" flood-color="#fff"/>
      <feComposite data-k="c" width="20" height="20"/>
      <feTile result="a"/>
      <feComposite in="SourceGraphic" in2="a" operator="in"/>
      <feMorphology data-k="m" operator="dilate" radius="10"/>`);
    const steps = [.4, .28, .18, .11, .06, .03];
    const n = Math.max(1, fs * (steps[Math.min(5, Math.floor(t * 6))] || .02));
    if (t > .97) return '';
    at(f.q.c, 'width', n); at(f.q.c, 'height', n); at(f.q.m, 'radius', n / 2);
    at(f.q.fl, 'x', n / 2); at(f.q.fl, 'y', n / 2);
    return `url(#${f.id}) opacity(${sm(0, .1, t).toFixed(3)})`;
  };

  /* 6. INK BLEED: fat, bleeding ink that draws itself back into the face */
  S['Ink bleed'] = (el, t, fs) => {
    const f = filterFor(el, 'ib', `
      <feMorphology data-k="d" in="SourceGraphic" operator="dilate" radius="0" result="f"/>
      <feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="2" seed="7" result="n"/>
      <feDisplacementMap data-k="x" in="f" in2="n" scale="0"/>`);
    const left = 1 - eo(t);
    at(f.q.d, 'radius', fs * .09 * left); at(f.q.x, 'scale', fs * .35 * left);
    return `url(#${f.id}) opacity(${sm(0, .2, t).toFixed(3)})`;
  };

  /* 7. SKELETON: the letters start as hairlines and gain their weight */
  S['Skeleton'] = (el, t, fs) => {
    const f = filterFor(el, 'sk', `<feMorphology data-k="e" in="SourceGraphic" operator="erode" radius="0"/>`);
    at(f.q.e, 'radius', fs * .07 * (1 - eo(t)));
    return `url(#${f.id}) opacity(${sm(0, .15, t).toFixed(3)})`;
  };

  /* 8. STREAK: a tall vertical smear that drops into place */
  S['Streak'] = (el, t, fs) => {
    const left = 1 - eo(t);
    el.style.scale = `${(1 - .1 * left).toFixed(3)} ${(1 + 7 * left * left).toFixed(3)}`;
    el.style.transformOrigin = '50% 100%';
    return `blur(${(fs * .05 * left).toFixed(2)}px) opacity(${sm(0, .3, t).toFixed(3)})`;
  };

  /* 9. SHEAR: thrown in sideways, skewed hard, snapping straight */
  S['Shear'] = (el, t, fs) => {
    const left = 1 - eo(t);
    el.style.translate = `${(-fs * 2.4 * left * left).toFixed(1)}px 0`;
    el.style.scale = `${(1 + 1.2 * left).toFixed(3)} ${(1 - .5 * left).toFixed(3)}`;
    el.style.rotate = `${(-6 * left).toFixed(2)}deg`;
    return `blur(${(fs * .08 * left).toFixed(2)}px) opacity(${sm(0, .2, t).toFixed(3)})`;
  };

  /* 10. FLIP: falls forward out of the screen plane, flattening into place */
  S['Flip'] = (el, t, fs) => {
    const left = 1 - eo(t);
    el.style.rotate = `x ${(88 * left).toFixed(2)}deg`;
    el.style.transformOrigin = '50% 100%';
    return `brightness(${(1 + 2 * left).toFixed(2)}) opacity(${sm(0, .3, t).toFixed(3)})`;
  };

  /* 11. CRT: switched on — a bright horizontal line opens into scanlines,
         which close up into solid letters */
  S['CRT'] = (el, t, fs) => {
    const open = sm(0, .35, t), lines = sm(.3, 1, t);
    el.style.scale = `${(.2 + .8 * sm(0, .2, t)).toFixed(3)} ${(.02 + .98 * open).toFixed(3)}`;
    const g = Math.max(2, fs * .07), on = (g * (.25 + .75 * lines)).toFixed(2);
    el.style.webkitMaskImage = el.style.maskImage = lines < .99 ? `repeating-linear-gradient(0deg, #000 0 ${on}px, transparent ${on}px ${g.toFixed(2)}px)` : '';
    return `brightness(${(1 + 3 * (1 - open)).toFixed(2)}) opacity(${sm(0, .08, t).toFixed(3)})`;
  };

  /* 12. FLICKER: a dying neon tube — on, off, half on, then it holds */
  S['Flicker'] = (el, t) => {
    const j = Math.floor(performance.now() / 60);
    const pOn = sm(0, .9, t);
    const on = t > .9 || rnd(j) < pOn ? 1 : rnd(j + 1) < .3 ? .25 : 0;
    el.style.textShadow = on && t < .97 ? `0 0 ${(18 * (1 - t)).toFixed(1)}px rgba(255,20,20,.8)` : '';
    return `opacity(${on})`;
  };

  /* 13. ZOOM: rushes in from far too close, chromatic fringes collapsing */
  S['Zoom'] = (el, t, fs) => {
    const left = 1 - eo(t);
    el.style.scale = (1 + 2.2 * left * left).toFixed(3);
    const d = fs * .08 * left;
    el.style.textShadow = left > .01 ? `${d.toFixed(1)}px 0 rgba(255,20,20,.85), ${(-d).toFixed(1)}px 0 rgba(60,140,255,.85)` : '';
    return `blur(${(fs * .1 * left).toFixed(2)}px) opacity(${sm(0, .35, t).toFixed(3)})`;
  };

  /* 14. HALFTONE: printed dots that swell and merge into ink */
  S['Halftone'] = (el, t, fs) => {
    const c = Math.max(4, fs * .09), r = (c * .75 * eio(t)).toFixed(2);
    el.style.webkitMaskImage = el.style.maskImage = t < .98 ? `radial-gradient(circle, #000 ${r}px, transparent ${(+r + .8).toFixed(2)}px)` : '';
    el.style.webkitMaskSize = el.style.maskSize = t < .98 ? `${c.toFixed(2)}px ${c.toFixed(2)}px` : '';
    return '';
  };

  /* 15. BLINDS: slanted slats turning open */
  S['Blinds'] = (el, t, fs) => {
    const g = Math.max(6, fs * .16), o = (g * eio(t)).toFixed(2);
    el.style.webkitMaskImage = el.style.maskImage = t < .99 ? `repeating-linear-gradient(-62deg, #000 0 ${o}px, transparent ${o}px ${g.toFixed(2)}px)` : '';
    el.style.translate = `0 ${(fs * .2 * (1 - eo(t))).toFixed(1)}px`;
    return '';
  };

  /* 16. ECHO: a stack of ghost copies, trailing below, folding into one */
  S['Echo'] = (el, t, fs) => {
    const left = 1 - eo(t);
    const sh = [];
    for (let i = 1; i <= 6; i++) sh.push(`0 ${(fs * .38 * i * left).toFixed(1)}px rgba(253,244,223,${(.5 / i * left).toFixed(3)})`);
    el.style.textShadow = left > .01 ? sh.join(', ') : '';
    el.style.translate = `0 ${(-fs * .5 * left).toFixed(1)}px`;
    return `opacity(${sm(0, .2, t).toFixed(3)})`;
  };

  /* 17. BARCODE: thin vertical bars of random widths, thickening into glyphs */
  S['Barcode'] = (el, t, fs) => {
    const w = Math.max(5, fs * .13), o = (w * eio(t)).toFixed(2);
    el.style.webkitMaskImage = el.style.maskImage = t < .99
      ? `repeating-linear-gradient(90deg, #000 0 ${o}px, transparent ${o}px ${w.toFixed(2)}px), repeating-linear-gradient(90deg, #000 0 ${(o * .6).toFixed(2)}px, transparent ${(o * .6).toFixed(2)}px ${(w * 1.7).toFixed(2)}px)` : '';
    el.style.translate = `${(fs * .3 * (1 - eo(t)) * Math.sin(performance.now() / 70)).toFixed(1)}px 0`;
    return '';
  };

  /* 18. BURN: the letters burn in through noise, a red ember edge first */
  S['Burn'] = (el, t, fs) => {
    const f = filterFor(el, 'bu', `
      <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="11" result="n"/>
      <feColorMatrix data-k="a" in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  10 0 0 0 -5" result="m1"/>
      <feColorMatrix data-k="b" in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 .08  0 0 0 0 .08  10 0 0 0 -4" result="m2"/>
      <feComposite in="SourceGraphic" in2="m1" operator="in" result="ink"/>
      <feComposite in="SourceAlpha" in2="m2" operator="in" result="e0"/>
      <feFlood flood-color="#ff1414" result="red"/>
      <feComposite in="red" in2="e0" operator="in" result="ember"/>
      <feMerge><feMergeNode in="ember"/><feMergeNode in="ink"/></feMerge>`);
    const thr = .8 - .65 * eio(t), k = 10;
    at(f.q.a, 'values', `0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  ${k} 0 0 0 ${(-k * thr).toFixed(3)}`);
    at(f.q.b, 'values', `0 0 0 0 1  0 0 0 0 .08  0 0 0 0 .08  ${k} 0 0 0 ${(-k * (thr - .07)).toFixed(3)}`);
    return `url(#${f.id})`;
  };

  /* 19. SCATTER: ragged, displaced splinters pulled back into the face */
  S['Scatter'] = (el, t, fs) => {
    const f = filterFor(el, 'sc', `
      <feTurbulence type="turbulence" baseFrequency="0.9 0.02" numOctaves="1" seed="5" result="n"/>
      <feDisplacementMap data-k="d" in="SourceGraphic" in2="n" scale="0" xChannelSelector="G" yChannelSelector="R"/>`);
    at(f.q.d, 'scale', fs * 1.6 * Math.pow(1 - eo(t), 1.5));
    return `url(#${f.id}) opacity(${sm(0, .25, t).toFixed(3)})`;
  };

  /* 20. NEGATIVE: an over-exposed flash, inverted, burning down to the ink */
  S['Negative'] = (el, t, fs) => {
    const left = 1 - eo(t);
    el.style.scale = `${(1 + .04 * Math.sin(t * 30) * left).toFixed(4)}`;
    el.style.textShadow = left > .02 ? `0 0 ${(fs * .5 * left).toFixed(1)}px rgba(255,255,255,${(.9 * left).toFixed(2)})` : '';
    return `invert(${(left > .5 ? 1 : left * 2).toFixed(2)}) brightness(${(1 + 4 * left).toFixed(2)}) contrast(${(1 + 3 * left).toFixed(2)}) opacity(${sm(0, .1, t).toFixed(3)})`;
  };


  /* ---- the second set ------------------------------------------------------- */

  /* 21. VORTEX: spun in from a point, unwinding as it grows */
  S['Vortex'] = (el, t, fs) => {
    const left = 1 - eo(t);
    el.style.rotate = `${(-220 * left * left).toFixed(2)}deg`;
    el.style.scale = (.05 + .95 * eo(t)).toFixed(3);
    return `blur(${(fs * .08 * left).toFixed(2)}px) opacity(${sm(0, .3, t).toFixed(3)})`;
  };

  /* 22. SLIT-SCAN: torn into horizontal slivers that slide back in line */
  S['Slit-scan'] = (el, t, fs) => {
    const f = filterFor(el, 'ss', `
      <feTurbulence data-k="n" type="turbulence" baseFrequency="0 0.35" numOctaves="1" seed="2" result="n"/>
      <feDisplacementMap data-k="d" in="SourceGraphic" in2="n" scale="0" xChannelSelector="R" yChannelSelector="A"/>`);
    at(f.q.d, 'scale', fs * 2.2 * Math.pow(1 - eo(t), 1.4));
    at(f.q.n, 'seed', String(Math.floor(performance.now() / 120) % 40));
    return `url(#${f.id}) opacity(${sm(0, .2, t).toFixed(3)})`;
  };

  /* 23. WAVE: carried in on a slow swell that flattens */
  S['Wave'] = (el, t, fs) => {
    const f = filterFor(el, 'wv', `
      <feTurbulence data-k="n" type="fractalNoise" baseFrequency="0.006 0.02" numOctaves="1" seed="4" result="n"/>
      <feDisplacementMap data-k="d" in="SourceGraphic" in2="n" scale="0" xChannelSelector="A" yChannelSelector="R"/>`);
    at(f.q.d, 'scale', fs * 1.1 * (1 - eo(t)));
    at(f.q.n, 'baseFrequency', `0.006 ${(0.02 + .01 * Math.sin(performance.now() / 300)).toFixed(4)}`);
    el.style.translate = `0 ${(fs * .4 * (1 - eo(t))).toFixed(1)}px`;
    return `url(#${f.id}) opacity(${sm(0, .3, t).toFixed(3)})`;
  };

  /* 24. SMOKE: rises as a drifting haze and condenses */
  S['Smoke'] = (el, t, fs) => {
    const f = filterFor(el, 'sm', `
      <feTurbulence data-k="n" type="fractalNoise" baseFrequency="0.02" numOctaves="3" seed="9" result="n"/>
      <feDisplacementMap data-k="d" in="SourceGraphic" in2="n" scale="0" result="dp"/>
      <feGaussianBlur data-k="b" in="dp" stdDeviation="0"/>`);
    const left = 1 - eo(t);
    at(f.q.d, 'scale', fs * 1.2 * left); at(f.q.b, 'stdDeviation', fs * .1 * left);
    at(f.q.n, 'seed', String(Math.floor(performance.now() / 140) % 30));
    el.style.translate = `0 ${(fs * .7 * left).toFixed(1)}px`;
    return `url(#${f.id}) opacity(${(sm(0, .5, t) * (1 - .4 * left)).toFixed(3)})`;
  };

  /* 25. THERMAL: a heat-camera palette cooling down to the ink */
  S['Thermal'] = (el, t) => {
    const left = 1 - eo(t);
    return `sepia(${left.toFixed(2)}) saturate(${(1 + 12 * left).toFixed(2)}) hue-rotate(${(-200 * left).toFixed(1)}deg) contrast(${(1 + 1.5 * left).toFixed(2)}) opacity(${sm(0, .2, t).toFixed(3)})`;
  };

  /* 26. EMBOSS: pressed into the page as a relief, then inked */
  S['Emboss'] = (el, t) => {
    const f = filterFor(el, 'em', `
      <feColorMatrix in="SourceAlpha" type="matrix" values="0 0 0 .5 0  0 0 0 .5 0  0 0 0 .5 0  0 0 0 1 0" result="g"/>
      <feConvolveMatrix in="g" order="3" kernelMatrix="-2 -1 0 -1 1 1 0 1 2" preserveAlpha="true" result="e"/>
      <feComponentTransfer in="SourceGraphic" result="ink"><feFuncA data-k="a" type="linear" slope="0"/></feComponentTransfer>
      <feMerge><feMergeNode in="e"/><feMergeNode in="ink"/></feMerge>`);
    at(f.q.a, 'slope', sm(.3, 1, t));
    return `url(#${f.id}) opacity(${sm(0, .25, t).toFixed(3)})`;
  };

  /* 27. OUTLINE: drawn as a hollow stroke first, the fill pouring in */
  S['Outline'] = (el, t, fs) => {
    const fill = sm(.35, 1, t);
    el.style.webkitTextStroke = t < .99 ? `${Math.max(1, fs * .012).toFixed(2)}px currentColor` : '';
    el.style.webkitTextFillColor = t < .99 ? `color-mix(in srgb, currentColor ${(fill * 100).toFixed(1)}%, transparent)` : '';
    el.style.letterSpacing = t < .99 ? `${(.08 * (1 - eo(t))).toFixed(3)}em` : '';
    return `opacity(${sm(0, .2, t).toFixed(3)})`;
  };

  /* 28. SQUASH: flattened to a line, it springs up and wobbles to rest */
  S['Squash'] = (el, t) => {
    const k = t >= 1 ? 1 : 1 - Math.exp(-6 * t) * Math.cos(t * 16);
    el.style.scale = `${(1 + (1 - k) * .4).toFixed(3)} ${Math.max(.02, k).toFixed(3)}`;
    el.style.transformOrigin = '50% 100%';
    return `opacity(${sm(0, .1, t).toFixed(3)})`;
  };

  /* 29. STAMP: slammed down from above, the page shaking */
  S['Stamp'] = (el, t, fs) => {
    const hit = sm(0, .35, t), after = clamp01((t - .35) / .65);
    const shake = after > 0 ? Math.sin(after * 60) * (1 - after) * fs * .04 : 0;
    el.style.scale = (1 + 2.5 * (1 - hit) * (1 - hit)).toFixed(3);
    el.style.rotate = `${(-8 * (1 - hit)).toFixed(2)}deg`;
    el.style.translate = `${shake.toFixed(1)}px ${(shake * .6).toFixed(1)}px`;
    return `blur(${(fs * .05 * (1 - hit)).toFixed(2)}px) opacity(${sm(0, .25, t).toFixed(3)})`;
  };

  /* 30. RAIN: streaming down in thin drops that fill the letters */
  S['Rain'] = (el, t, fs) => {
    const g = Math.max(4, fs * .06), o = (g * eio(t)).toFixed(2), y = (performance.now() / 4) % 200;
    el.style.webkitMaskImage = el.style.maskImage = t < .99 ? `repeating-linear-gradient(90deg, #000 0 ${o}px, transparent ${o}px ${g.toFixed(2)}px), linear-gradient(#000, #000)` : '';
    el.style.webkitMaskSize = el.style.maskSize = t < .99 ? `auto, 100% ${(eio(t) * 100).toFixed(1)}%` : '';
    el.style.webkitMaskRepeat = el.style.maskRepeat = t < .99 ? 'repeat, no-repeat' : '';
    el.style.webkitMaskComposite = t < .99 ? 'source-over' : '';
    el.style.maskComposite = t < .99 ? 'add' : '';
    el.style.translate = `0 ${(-fs * .15 * (1 - eo(t)) + (t < .99 ? Math.sin(y) * 0 : 0)).toFixed(1)}px`;
    return '';
  };

  /* 31. DITHER: coarse 1-bit noise, blocky, settling into solid */
  S['Dither'] = (el, t) => {
    const f = filterFor(el, 'di', `
      <feTurbulence data-k="n" type="fractalNoise" baseFrequency="0.22" numOctaves="1" seed="1" result="n"/>
      <feColorMatrix data-k="th" in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  40 0 0 0 -20" result="m"/>
      <feComposite in="SourceGraphic" in2="m" operator="in"/>`);
    grainAt(f.q, eio(t), 40);
    at(f.q.n, 'seed', String(Math.floor(performance.now() / 160) % 20));
    return `url(#${f.id})`;
  };

  /* 32. SONAR: pulses ring out from the middle and the word is left behind */
  S['Sonar'] = (el, t, fs) => {
    const r = eio(t) * 120, g = Math.max(8, fs * .2);
    el.style.webkitMaskImage = el.style.maskImage = t < .99
      ? `radial-gradient(circle at 50% 50%, #000 0 ${(r * .75).toFixed(1)}%, transparent ${(r * .75 + 1).toFixed(1)}%), repeating-radial-gradient(circle at 50% 50%, #000 0 ${(g * .45).toFixed(1)}px, transparent ${(g * .45).toFixed(1)}px ${g.toFixed(1)}px)` : '';
    el.style.webkitMaskSize = el.style.maskSize = '';
    return `opacity(${sm(0, .1, t).toFixed(3)})`;
  };

  /* 33. MIRROR: turns over from its own reflection */
  S['Mirror'] = (el, t) => {
    const k = Math.cos(Math.PI * (1 - eio(t)));
    el.style.scale = `1 ${k.toFixed(3)}`;
    return `brightness(${(1 + (1 - Math.abs(k)) * 1.5).toFixed(2)}) opacity(${sm(0, .2, t).toFixed(3)})`;
  };

  /* 34. SWARM: a cloud of jittering copies that falls still */
  S['Swarm'] = (el, t, fs) => {
    const left = 1 - eo(t), j = performance.now() / 16;
    const d = fs * .5 * left;
    el.style.translate = `${(d * (rnd(Math.floor(j)) - .5)).toFixed(1)}px ${(d * (rnd(Math.floor(j) + 3) - .5)).toFixed(1)}px`;
    const sh = [];
    for (let i = 0; i < 5; i++) sh.push(`${(d * (rnd(i * 13 + Math.floor(j / 2)) - .5) * 2).toFixed(1)}px ${(d * (rnd(i * 7 + Math.floor(j / 2)) - .5) * 2).toFixed(1)}px 0 rgba(253,244,223,${(.35 * left).toFixed(2)})`);
    el.style.textShadow = left > .02 ? sh.join(', ') : '';
    return `opacity(${sm(0, .3, t).toFixed(3)})`;
  };

  /* 35. DOUBLE VISION: two out-of-focus copies drifting together */
  S['Double vision'] = (el, t, fs) => {
    const left = 1 - eo(t), d = fs * .3 * left;
    el.style.textShadow = left > .01 ? `${d.toFixed(1)}px ${(-d * .4).toFixed(1)}px ${(fs * .03 * left).toFixed(1)}px rgba(253,244,223,.55)` : '';
    el.style.translate = `${(-d * .5).toFixed(1)}px ${(d * .2).toFixed(1)}px`;
    return `blur(${(fs * .03 * left).toFixed(2)}px) opacity(${sm(0, .3, t).toFixed(3)})`;
  };

  /* 36. BLOOM: a blinding glow that cools to the letters */
  S['Bloom'] = (el, t, fs) => {
    const left = 1 - eo(t);
    return `brightness(${(1 + 5 * left).toFixed(2)}) drop-shadow(0 0 ${(fs * .4 * left).toFixed(1)}px rgba(255,240,210,${left.toFixed(2)})) blur(${(fs * .06 * left).toFixed(2)}px) opacity(${sm(0, .35, t).toFixed(3)})`;
  };

  /* 37. HOLOGRAM: a cyan, flickering projection with scanlines */
  S['Hologram'] = (el, t, fs) => {
    const left = 1 - eo(t), j = Math.floor(performance.now() / 70);
    const g = Math.max(3, fs * .05);
    el.style.webkitMaskImage = el.style.maskImage = left > .02 ? `repeating-linear-gradient(0deg, #000 0 ${(g * (.4 + .6 * t)).toFixed(2)}px, rgba(0,0,0,${(.25 + .75 * t).toFixed(2)}) ${(g * (.4 + .6 * t)).toFixed(2)}px ${g.toFixed(2)}px)` : '';
    el.style.translate = `${(rnd(j) < .15 ? fs * .1 * left : 0).toFixed(1)}px 0`;
    return `sepia(${left.toFixed(2)}) hue-rotate(${(140 * left).toFixed(1)}deg) saturate(${(1 + 4 * left).toFixed(2)}) opacity(${((rnd(j + 2) < .2 * left ? .3 : 1) * sm(0, .2, t)).toFixed(3)})`;
  };

  /* 38. DEEP SPACE: flies out of the dark from far away */
  S['Deep space'] = (el, t, fs) => {
    const k = eio(t);
    el.style.scale = (.04 + .96 * k).toFixed(3);
    el.style.translate = `0 ${(-fs * 1.2 * (1 - k)).toFixed(1)}px`;
    return `brightness(${(.2 + .8 * k).toFixed(2)}) blur(${(fs * .05 * (1 - k)).toFixed(2)}px)`;
  };

  /* 39. CRUMPLE: crushed paper being smoothed out */
  S['Crumple'] = (el, t, fs) => {
    const f = filterFor(el, 'cr', `
      <feTurbulence type="turbulence" baseFrequency="0.06" numOctaves="3" seed="12" result="n"/>
      <feDisplacementMap data-k="d" in="SourceGraphic" in2="n" scale="0" result="dp"/>
      <feMorphology data-k="e" in="dp" operator="erode" radius="0"/>`);
    const left = 1 - eo(t);
    at(f.q.d, 'scale', fs * .7 * left); at(f.q.e, 'radius', fs * .02 * left);
    el.style.scale = `${(1 - .25 * left).toFixed(3)} ${(1 - .15 * left).toFixed(3)}`;
    return `url(#${f.id}) opacity(${sm(0, .2, t).toFixed(3)})`;
  };

  /* 40. SPEED LINES: arrives at speed, stretched into horizontal streaks */
  S['Speed lines'] = (el, t, fs) => {
    const f = filterFor(el, 'sl', `
      <feTurbulence type="fractalNoise" baseFrequency="0.0001 0.6" numOctaves="1" seed="6" result="n"/>
      <feDisplacementMap data-k="d" in="SourceGraphic" in2="n" scale="0" xChannelSelector="R" yChannelSelector="A"/>`);
    const left = 1 - eo(t);
    at(f.q.d, 'scale', fs * 4 * left * left);
    el.style.translate = `${(fs * 3 * left * left).toFixed(1)}px 0`;
    return `url(#${f.id}) opacity(${sm(0, .25, t).toFixed(3)})`;
  };

  /* 41. SPIN: twirls round its vertical axis, several turns, then faces you */
  S['Spin'] = (el, t) => {
    el.style.rotate = `y ${(720 * (1 - eo(t))).toFixed(1)}deg`;
    return `opacity(${sm(0, .25, t).toFixed(3)})`;
  };

  /* 42. STROBE: hard colour flashes — red, cream, black — then it holds */
  S['Strobe'] = (el, t) => {
    const j = Math.floor(performance.now() / 55) % 3;
    if (t > .85) return '';
    return j === 0 ? 'sepia(1) saturate(30) hue-rotate(-50deg)' : j === 1 ? 'invert(1)' : 'opacity(.15)';
  };

  /* 43. TELETEXT: blocky horizontal bands filling in out of order */
  S['Teletext'] = (el, t, fs) => {
    const n = 9, on = [];
    for (let i = 0; i < n; i++){
      const show = t > rnd(i * 5.3) * .8;
      const a = (i / n * 100).toFixed(2), b = ((i + 1) / n * 100).toFixed(2);
      on.push(show ? `#000 ${a}% ${b}%` : `transparent ${a}% ${b}%`);
    }
    el.style.webkitMaskImage = el.style.maskImage = t < .99 ? `linear-gradient(180deg, ${on.join(', ')})` : '';
    return `opacity(${sm(0, .05, t).toFixed(3)})`;
  };

  /* 44. POSTERISE: the liquid blob in hard terraced steps, like a contour map */
  S['Posterise'] = (el, t, fs) => {
    const f = filterFor(el, 'po', `
      <feGaussianBlur data-k="b" in="SourceGraphic" stdDeviation="0" result="bl"/>
      <feComponentTransfer in="bl"><feFuncA type="discrete" tableValues="0 .25 .25 .5 .5 .75 1 1"/></feComponentTransfer>`);
    at(f.q.b, 'stdDeviation', fs * .14 * Math.pow(1 - eo(t), 1.1));
    return `url(#${f.id}) opacity(${sm(0, .15, t).toFixed(3)})`;
  };

  /* 45. GRAIN STORM: coarse grain blowing sideways, packing into the letters */
  S['Grain storm'] = (el, t, fs) => {
    const f = filterFor(el, 'gs', `
      <feTurbulence data-k="n" type="fractalNoise" baseFrequency="0.5 0.9" numOctaves="1" seed="1" result="n"/>
      <feColorMatrix data-k="th" in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  14 0 0 0 -7" result="m"/>
      <feComposite in="SourceGraphic" in2="m" operator="in" result="g"/>
      <feOffset data-k="o" in="g" dx="0"/>`);
    grainAt(f.q, eio(t), 16);
    at(f.q.o, 'dx', -fs * 1.2 * Math.pow(1 - eo(t), 2));
    return `url(#${f.id})`;
  };


  /* ---- DISSOLVES ----------------------------------------------------------------
     One machine, many grains: a noise field (and, for the directional ones,
     a gradient) is thresholded; the threshold falls with t, so more and more
     of the letters come through. Optional: a coloured edge riding the
     threshold, a soft edge, boiling grain, a blur that clears, drift. */
  const gradURL = kind => {
    const g = kind === 'radial'
      ? `<radialGradient id='g' cx='50%' cy='50%' r='70%'><stop offset='0' stop-color='white'/><stop offset='1' stop-color='black'/></radialGradient>`
      : `<linearGradient id='g' x1='${kind === 'left' ? 0 : kind === 'right' ? 1 : 0}' y1='${kind === 'top' ? 0 : kind === 'bottom' ? 1 : 0}' x2='${kind === 'left' ? 1 : kind === 'right' ? 0 : 0}' y2='${kind === 'top' ? 1 : kind === 'bottom' ? 0 : 0}'><stop offset='0' stop-color='white'/><stop offset='1' stop-color='black'/></linearGradient>`;
    return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100' preserveAspectRatio='none'><defs>${g}</defs><rect width='100' height='100' fill='url(#g)'/></svg>`);
  };
  function dissolve(key, o){
    const grad = o.grad ? `<feImage href="${gradURL(o.grad)}" preserveAspectRatio="none" result="gi"/>
      <feColorMatrix in="gi" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0" result="ga"/>` : '';
    const mix = o.grad
      ? `<feComposite in="na" in2="ga" operator="arithmetic" k1="0" k2="${o.nw || .45}" k3="${1 - (o.nw || .45)}" k4="0" result="c"/>`
      : `<feComposite in="na" in2="na" operator="arithmetic" k1="0" k2="1" k3="0" k4="0" result="c"/>`;
    const src = o.blur ? `<feGaussianBlur data-k="b" in="SourceGraphic" stdDeviation="0" result="src"/>` : '';
    const edge = o.edge ? `
      <feColorMatrix data-k="e" in="c" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0" result="em"/>
      <feComposite in="SourceAlpha" in2="em" operator="in" result="ea"/>
      <feFlood data-k="ec" flood-color="${o.edge}" result="ec"/>
      <feComposite in="ec" in2="ea" operator="in" result="edge"/>` : '';
    return (el, t, fs) => {
      const f = filterFor(el, key, `
        <feTurbulence data-k="n" type="${o.type || 'fractalNoise'}" baseFrequency="${o.freq}" numOctaves="${o.oct || 1}" seed="${o.seed || 3}" result="n"/>
        <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0" result="na"/>
        ${grad}${mix}
        <feColorMatrix data-k="th" in="c" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  10 0 0 0 0" result="m"/>
        ${src}
        <feComposite in="${o.blur ? 'src' : 'SourceGraphic'}" in2="m" operator="in" result="ink"/>
        ${edge}
        ${o.drift ? '<feOffset data-k="o" in="ink" dy="0" result="ink2"/>' : ''}
        <feMerge>${o.edge ? '<feMergeNode in="edge"/>' : ''}<feMergeNode in="${o.drift ? 'ink2' : 'ink'}"/></feMerge>`);
      const p = (o.ease || (x => x))(t);           /* even: the grain keeps coming through at one pace */
      const hi = o.grad ? .9 : .82, lo = o.grad ? .02 : .12;
      const thr = hi - (hi - lo) * p, K = o.k || 22;
      /* the field is in the alpha channel: threshold the alpha */
      at(f.q.th, 'values', `0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 ${K} ${(-K * thr).toFixed(3)}`);
      /* the edge's colour: the console's (Dissolve → Edge colour) for the site's reveal */
      if (o.edge && f.q.ec && o.live){ const c = CONFIG.edge || o.edge; if (f.q.ec.getAttribute('flood-color') !== c) f.q.ec.setAttribute('flood-color', c); }
      if (o.edge){ const w = o.ew || .06; at(f.q.e, 'values', `0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 ${K} ${(-K * (thr - w)).toFixed(3)}`); }
      if (o.boil) at(f.q.n, 'seed', String(Math.floor(performance.now() / 1000 * o.boil) % 199));
      if (o.blur) at(f.q.b, 'stdDeviation', fs * o.blur * (1 - eo(t)));
      if (o.drift) at(f.q.o, 'dy', fs * o.drift * (1 - eo(t)));
      return `url(#${f.id})`;
    };
  }
  S['Dissolve'] =            dissolve('d1', { freq: .9 });
  S['Dissolve · coarse'] =   dissolve('d2', { freq: .08, oct: 2 });
  S['Dissolve · blots'] =    dissolve('d3', { freq: .025, oct: 4, k: 30 });
  S['Dissolve · boiling'] =  dissolve('d4', { freq: .55, boil: 24 });
  S['Dissolve · soft'] =     dissolve('d5', { freq: .05, oct: 3, k: 5, blur: .04 });
  S['Dissolve · top down'] = dissolve('d6', { freq: .7, grad: 'top' });
  S['Dissolve · bottom up'] = dissolve('d7', { freq: .06, oct: 3, grad: 'bottom', nw: .35, drift: -.25 });
  S['Dissolve · left right'] = dissolve('d8', { freq: .3, grad: 'left', nw: .4 });
  S['Dissolve · from centre'] = dissolve('d9', { freq: .12, oct: 2, grad: 'radial', nw: .4 });
  S['Dissolve · streaks'] =  dissolve('d10', { freq: '0.9 0.015', grad: 'left', nw: .55 });
  S['Dissolve · rain'] =     dissolve('d11', { freq: '0.015 0.9', grad: 'top', nw: .55 });
  S['Dissolve · embers'] =   dissolve('d12', { freq: .04, oct: 3, edge: '#000000', ew: .08, k: 26, live: true });
  S['Dissolve · chalk'] =    dissolve('d13', { freq: .6, oct: 2, edge: '#fdf4df', ew: .05, grad: 'left', nw: .5 });
  S['Dissolve · ash'] =      dissolve('d14', { freq: .2, oct: 2, edge: '#6b6b6b', ew: .1, drift: .35, boil: 8 });
  S['Dissolve · liquid'] =   dissolve('d15', { freq: .035, oct: 2, blur: .1, k: 14 });
  S['Dissolve · turbulence'] = dissolve('d16', { type: 'turbulence', freq: .045, oct: 3, k: 26 });
  S['Dissolve · sand'] =     dissolve('d17', { freq: 1.2, grad: 'top', nw: .3, drift: -.6, k: 30 });
  S['Dissolve · flash'] =    dissolve('d18', { freq: .5, ease: x => Math.pow(x, .45), edge: '#ffffff', ew: .15 });

  const NAMES = ['Liquid', ...Object.keys(S)];

  function clear(el){
    const st = el.style;
    st.textShadow = ''; st.clipPath = ''; st.scale = ''; st.rotate = ''; st.translate = '';
    st.maskImage = ''; st.webkitMaskImage = ''; st.maskSize = ''; st.webkitMaskSize = '';
    st.maskRepeat = ''; st.webkitMaskRepeat = ''; st.maskComposite = ''; st.webkitMaskComposite = '';
    st.webkitTextStroke = ''; st.webkitTextFillColor = ''; st.letterSpacing = '';
    if (st.transformOrigin && el.dataset.rvxOrigin) st.transformOrigin = '';
    delete el.dataset.rvxOrigin;
  }

  const CONFIG = { mode: 'Dissolve', edge: '#000000' };   /* the site's one text reveal, on every page; edge: its edge's colour — black, the site's only dissolve colour (console) */
  window.REVEALS = {
    config: CONFIG,
    names: NAMES,
    /* LOCKED to "Dissolve · embers" (the red edge): the site's one title
       reveal. A style saved in the console no longer changes it. */
    on(){ return true; },
    /* the filter for el at t (0..1); the rest is set on el directly */
    fx(el, t, fs){
      t = clamp01(t);
      if (t >= 1){ clear(el); return ''; }
      const f = S['Dissolve · embers'];
      if (!f) return '';
      if (!el.dataset.rvxOrigin) el.dataset.rvxOrigin = '1';
      return f(el, t, fs || 100) || '';
    },
    clear,
    apply(){
      /* a new style: replay the headline so it can be judged */
      document.querySelectorAll('[data-rvx-origin]').forEach(clear);
      if (window.TITLEFX && window.TITLEFX.replay) window.TITLEFX.replay();
    },
    replay(){ if (window.TITLEFX && window.TITLEFX.replay) window.TITLEFX.replay(); },
  };
})();
