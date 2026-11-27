/* ==========================================================================
   noise.js — live film grain over the hero, in --c-ink.

   WHAT IT REPLACES. The Figma frame lays a still 1440x900 noise photo over
   everything, blend DIFFERENCE, 30%. This draws the same thing on a canvas and
   re-rolls it several times a second, so the grain crawls the way film grain
   does instead of sitting on the page like a dirty screen.

   HOW IT STAYS CHEAP. Generating 1.3 million random pixels every frame would
   cost more than everything else on the page. Instead a small POOL of noise
   TILES is made once (8 tiles of 256x256), and each frame paints one of them,
   repeated, at a random offset. The eye cannot find the repeat, because the
   tile and its offset both change every frame; the cost per frame is a single
   pattern fill.

   MEASURED FROM THE FILE'S LAYER, not guessed: its render is transparent on
   93% of pixels; the other 7.1% are single specks whose brightness median is
   ~0.12 and 90th percentile ~0.31, which is an exponential fall-off with a
   mean near 0.15. That is the default below. A first version filled EVERY
   pixel with uniform noise and turned the black ground grey (mean 38 against
   the file's 0.7) — the tell was sampling the empty left panel.

   THE COLOUR. Every grain is --c-ink scaled by its brightness
   (0 = black, 1 = full cream). Under DIFFERENCE a black grain changes nothing
   and a cream grain inverts what is under it, so on the black ground the
   grain reads cream and on the cream headline it reads dark: the same
   behaviour as the file's layer.

   Independent of GSAP on purpose: the grain is part of the look, and must
   not vanish because a CDN did. It uses gsap.ticker when GSAP is there (one
   loop for the whole page) and requestAnimationFrame when it is not.
   ========================================================================== */
window.PAGE.register('noise', function (scope) {
  'use strict';
  const canvas = scope.querySelector('.noise');
  if (!canvas) return;
  const host = canvas.parentElement;
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  /* the live grain at half its dialled strength on every ground: it was too loud */
  const QUIET = .5;
  /* ---- THE DIALS — driven by the console (js/console.js) ----------------- */
  const CONFIG = {
    noiseOn:      true,         // the whole layer, on / off
    noiseOpacity: 0.3,          // the file's layer opacity (shown at half: see QUIET)
    noiseFps:     12,           // re-rolls per second · 0 = still, like the file
    noiseGrain:   1,            // CSS px per grain
    noiseDensity: 0.07,         // share of pixels that carry a grain — the file's layer: 7.1%
    noiseStrength:0.15,         // average brightness of a grain, 0..1 — the file's: ~0.15
    noiseColour:  '#fdf4df',    // --c-ink
    noiseBlend:   'normal',     // PERFORMANCE: was the file's 'difference'. Any blend mode on a full-screen layer
                                // over everything (the 3D canvas included) makes the browser composite the
                                // whole page into an offscreen surface every frame: measured, it alone took
                                // a third of the frames past 20 ms. The grains are now cream specks with
                                // their own alpha, drawn normally — on the black ground the same look.
  };

  const TILE = 256, POOL = 8;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let tiles = [], patterns = [];
  let built = '';                 // the settings the pool was built with
  let w = 0, h = 0, last = -1, acc = 0, prevT = 0, visible = true;

  function hexToRgb(hex){
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    const n = parseInt(m ? m[1] : 'fdf4df', 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function buildPool(){
    const key = CONFIG.noiseDensity + '|' + CONFIG.noiseStrength + '|' + CONFIG.noiseColour;
    if (key === built) return;
    built = key;
    const [r, g, b] = hexToRgb(CONFIG.noiseColour);
    const dens = CONFIG.noiseDensity, mean = CONFIG.noiseStrength;
    tiles = []; patterns = [];
    for (let i = 0; i < POOL; i++){
      const c = document.createElement('canvas');
      c.width = c.height = TILE;
      const cx = c.getContext('2d');
      const img = cx.createImageData(TILE, TILE);
      const d = img.data;
      for (let p = 0; p < d.length; p += 4){
        const v = Math.random() < dens ? Math.min(1, -Math.log(1 - Math.random()) * mean) : 0;
        d[p] = r; d[p + 1] = g; d[p + 2] = b; d[p + 3] = 255 * v;   /* the ink, its brightness as alpha */
      }
      cx.putImageData(img, 0, 0);
      tiles.push(c);
      patterns.push(ctx.createPattern(c, 'repeat'));
    }
  }

  function resize(){
    const grain = Math.max(1, CONFIG.noiseGrain);
    const nw = Math.max(1, Math.ceil((host.clientWidth || innerWidth) / grain));
    const nh = Math.max(1, Math.ceil((host.clientHeight > 50 ? host.clientHeight : innerHeight) / grain));
    if (nw === w && nh === h) return;
    w = canvas.width = nw;
    h = canvas.height = nh;
    ctx.imageSmoothingEnabled = false;
    /* A resized canvas is cleared and its patterns stay valid, but the
       smoothing flag resets — which is why it is set again above. */
    draw();
  }

  function draw(){
    if (!patterns.length) return;
    let i = (Math.random() * POOL) | 0;
    if (i === last) i = (i + 1) % POOL;       // never the same tile twice running
    last = i;
    const dx = (Math.random() * TILE) | 0, dy = (Math.random() * TILE) | 0;
    ctx.clearRect(0, 0, w, h);
    ctx.setTransform(1, 0, 0, 1, -dx, -dy);
    ctx.fillStyle = patterns[i];
    ctx.fillRect(dx, dy, w, h);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  /* ---- TIME-BASED, NOT FRAME-BASED. 24 re-rolls a second on a 60Hz and a
     120Hz screen alike: time is accumulated and a frame is drawn each time a
     whole step has passed. */
  function tick(){
    const now = performance.now();
    const dt = prevT ? (now - prevT) / 1000 : 0;
    prevT = now;
    if (!visible || reduced || !CONFIG.noiseOn || CONFIG.noiseFps <= 0) return;
    /* hidden inside the 3D (css: html.is-deep without .is-bigtype): no redraws */

    acc += dt;
    const step = 1 / CONFIG.noiseFps;
    if (acc >= step){
      acc = acc % step;
      draw();
    }
  }

  function apply(){
    canvas.style.display = CONFIG.noiseOn ? '' : 'none';
    /* (drawn normally now, no blend: shown at its full dialled opacity so the cream specks read as before) */
    canvas.style.opacity = CONFIG.noiseOpacity * (CONFIG.noiseBlend === 'normal' ? 1 : QUIET);
    canvas.style.mixBlendMode = CONFIG.noiseBlend;
    buildPool();
    w = h = 0;             // force the backing size to follow the grain
    resize();
  }

  /* ---- ONE LOOP FOR THE PAGE --------------------------------------------- */
  let raf = 0, usingGsap = false;
  if (typeof gsap !== 'undefined' && gsap.ticker){
    gsap.ticker.add(tick);
    usingGsap = true;
  } else {
    (function loop(){ tick(); raf = requestAnimationFrame(loop); })();
  }

  /* Off screen, nothing is drawn. The hero is the first screen, but it
     scrolls away, and a canvas re-rolling under a page nobody is looking at
     is battery spent on nothing. */
  const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; });
  io.observe(canvas);

  const ro = new ResizeObserver(resize);
  ro.observe(host);
  window.addEventListener("resize", resize);

  apply();

  window.NOISE = { config: CONFIG, apply, defaults: { ...CONFIG } };

  return function destroy(){
    if (usingGsap) gsap.ticker.remove(tick);
    cancelAnimationFrame(raf);
    io.disconnect();
    ro.disconnect();
    tiles = []; patterns = [];
    if (window.NOISE && window.NOISE.config === CONFIG) delete window.NOISE;
  };
});
