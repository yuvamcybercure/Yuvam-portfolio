/* ==========================================================================
   intro.js — the home page's way in, once the loader has gone.

   One order, every time, and nothing on screen before its turn (the head
   script sets html.intro-pending before the first paint; css/sections.css
   hides these pieces until then):
     before  the light skull alone in the middle, in blocks (js/preskull.js)
     0.00    the page's 3D takes over (the mask on the right, the skull in
             the middle); the viewer's frame and lines are there at once
     0.15    the skull travels to the left panel, its blocks getting finer
     0.50    the header; 0.80 the HUD's frame draws itself (trim path)
     1.10    as the skull arrives: the texts (headline, labels)
   Only clip-path, opacity and transform are animated (Web Animations), so
   nothing here touches layout.
   ========================================================================== */
(function(){
  'use strict';
  const root = document.documentElement;
  const hero = document.querySelector('.hero');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rHud, rRight;
  const INTRO = window.INTRO = {
    hud: new Promise(r => { rHud = r; }),
    right: new Promise(r => { rRight = r; }),
    texts: false, rightOn: false,
  };
  const end = () => { INTRO.texts = INTRO.rightOn = true; rHud(); rRight(); root.classList.remove('intro-pending'); };
  if (window.NF_GATE) return;   /* phones: the gate (js/gate.js) instead
  */
  if (!hero || reduced){ end(); return; }

  const q = s => [...hero.querySelectorAll(s)];
  const E = 'cubic-bezier(.215,.61,.355,1)';           /* power3.out */
  const show = el => { el.style.visibility = 'visible'; };
  function rise(els, at, gap = .06, dur = .7){
    els.forEach((el, i) => setTimeout(() => {
      show(el);
      el.animate([{ opacity: 0, transform: 'translate3d(0, 10px, 0)' }, { opacity: 1, transform: 'none' }],
        { duration: dur * 1000, easing: E });
    }, (at + i * gap) * 1000));
  }
  function draw(els, at, from, gap = .05, dur = .75){
    els.forEach((el, i) => setTimeout(() => {
      show(el);
      el.animate([{ clipPath: from(el) }, { clipPath: 'inset(0 0 0 0)' }], { duration: dur * 1000, easing: E });
    }, (at + i * gap) * 1000));
  }
  const CORNER = { tl: 'inset(0 100% 100% 0)', tr: 'inset(0 0 100% 100%)', bl: 'inset(100% 100% 0 0)', br: 'inset(100% 0 0 100%)' };
  const cornerOf = el => CORNER[(el.className.match(/brk--(\w\w)/) || [])[1]] || 'inset(0 100% 100% 0)';

  /* THE PRELOADER: the light skull (js/preskull.js), in blocks, alone in
     the middle. The big 3D loads under it unseen (the canvas at opacity 0,
     drawing at the same blocks); once it has really drawn, the page comes in */
  const gl = document.getElementById('gl');
  const phone = innerWidth <= 720;
  if (gl && !phone){ gl.style.visibility = 'visible'; gl.style.opacity = '0'; }
  /* the big 3D's pixels (js/scene3d.js QUALITY3D.block): the light skull's, then
     finer on its way to its place, gone as it arrives */
  let block = 0;
  const setBlock = b => {
    const q = window.QUALITY3D; if (!q) return;
    /* continuous: quarter pixels, down to the normal resolution (no steps to see) */
    const full = 1 / Math.min(devicePixelRatio || 1, q.config.maxDpr);
    const v = b <= full + .01 ? 0 : Math.round(b * 4) / 4;
    if (v === q.block) return;
    q.block = v; q.apply();
  };
  let played = false;
  /* the engine is up when it has DRAWN (its first frames build its shaders:
     a canvas shown before then is black) */
  const drawn = () => new Promise(res => {
    const a = window.__nf3d, info = a && a.renderer && a.renderer.info;
    const fr = () => info ? (typeof info.frame === 'number' ? info.frame : (info.render && typeof info.render.frame === 'number' ? info.render.frame : NaN)) : NaN;
    const f0 = fr(), t0 = performance.now(), known = !isNaN(f0);
    (function wait(){
      if ((known && fr() - f0 >= 12) || performance.now() - t0 > (known ? 6000 : 2500)) return res();
      requestAnimationFrame(wait);
    })();
  });
  addEventListener('nf3d:engine', () => {
    if (!gl || phone || played) return;              /* (came after the page went in without it: no pixels) */
    if (window.PRESKULL){ window.PRESKULL.hold(); block = window.PRESKULL.block; }
    if (window.QUALITY3D) window.QUALITY3D.block = Math.round(block * 4) / 4 || 0;
    setTimeout(() => setBlock(block), 0);
  }, { once: true });

  function play(){
    played = true;
    window.dispatchEvent(new Event('nf:intro-go'));
    /* 0 — the page is there at once: the 3D (the mask on the right, the skull
       still in the middle, in the light skull's blocks) takes over from the
       light skull, and the viewer's frame and lines are in */
    if (gl){
      gl.style.visibility = 'visible'; gl.style.transition = '';
      gl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 350, easing: 'ease' });
      gl.style.opacity = '';
    }
    window.PRESKULL && window.PRESKULL.out(350);
    /* the hero's red comes up with the page */
    root.classList.add('grad-in');
    const hg = document.querySelector('.hero-grad'); if (hg) hg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: 'ease' });
    /* (no dissolve on the right: only the viewer's stripes draw in, one by one) */
    q('.viewer, .viewer .thumbs li, .viewer .scan').forEach(show);
    /* (the viewer's corner ticks come last, once everything else is in) */
    /* the viewer's stripes: none yet; they come in one by one as the skull arrives */
    const vw = hero.querySelector('.viewer');
    if (vw){ vw.classList.add('stripes-in'); vw.style.setProperty('--rv', '0px'); }
    /* .15 — the skull goes from the middle to its place (the left panel),
       growing to its size, its pixels getting finer, gone as it arrives */
    if (!phone){
      setTimeout(() => {
        const t0 = performance.now(), D = 1300;
        (function move(now){
          const k = Math.min(1, (now - t0) / D);
          window.NF_HOST && (window.NF_HOST.skullIntro = k);
          if (block) setBlock(block * Math.pow(1 - k, 1.6));   /* finer all the way, gone as it lands */
          if (k < 1) requestAnimationFrame(move); else setBlock(0);
        })(t0);
      }, 150);
    } else window.NF_HOST && (window.NF_HOST.skullIntro = 1);
    /* .5 — the header */
    rise([...q('.nav__logo'), ...q('.nav__links li'), ...q('.nav__menu'), ...q('.cta')], .5, .07);
    /* .8 — the HUD's frame, by trim path */
    draw(q('.hud .brk'), .8, cornerOf, .06);
    draw(q('.hud .tee--top, .hud .tee--bottom'), .95, () => 'inset(0 50% 0 50%)');
    draw(q('.hud .tee--left, .hud .tee--right'), .95, () => 'inset(50% 0 50% 0)');
    draw(q('.hud .rule--h'), .9, () => 'inset(0 50% 0 50%)', 0, 1.1);
    draw(q('.hud .rule--v'), .9, () => 'inset(50% 0 50% 0)', 0, 1.1);
    /* 1.1 — as the skull arrives on the left, the texts come in: the headline,
       the viewer's labels, the HUD's */
    setTimeout(() => { INTRO.texts = true; rHud(); INTRO.rightOn = true; rRight(); }, 1100);
    if (vw) setTimeout(() => {
      const cs = getComputedStyle(vw), gap = parseFloat(cs.getPropertyValue('--stripe-gap')) || 9.5438;
      const ang = (parseFloat(cs.getPropertyValue('--stripe-angle')) || 112.587) * Math.PI / 180;
      const r = vw.getBoundingClientRect(), W = r.width + gap * 3, H = r.height;
      const L = Math.abs(W * Math.sin(ang)) + Math.abs(H * Math.cos(ang)), N = Math.ceil(L / gap) + 1;
      const t0 = performance.now(), D = 500;
      (function step(now){
        const k = Math.min(1, (now - t0) / D), n = Math.floor(k * N);
        vw.style.setProperty('--rv', (n * gap).toFixed(2) + 'px');
        if (k < 1) requestAnimationFrame(step);
        else { vw.classList.remove('stripes-in'); vw.style.removeProperty('--rv'); }
      })(t0);
    }, 1100);
    rise(q('.hud .coord, .hud .lbl'), 1.15, .08);
    rise(q('.title__icon'), 1.6, .08);
    rise(q('.viewer .tick'), 2.2, .06);   /* the corners: last of all */
    setTimeout(() => {
      root.classList.remove('intro-pending');
      hero.querySelectorAll('[style]').forEach(el => { if (el.style.visibility === 'visible') el.style.visibility = ''; });
      if (gl) gl.style.visibility = '';
    }, 3200);
  }

  /* the page is in: the fonts, the page's files, and the 3D drawing (it gets
     12 s; without it the page comes in anyway). The light skull holds the
     middle all that time, and a moment more once the big one is ready */
  const loaded = new Promise(r => document.readyState === 'complete' ? r() : addEventListener('load', r, { once: true }));
  const engine = new Promise(r => {
    if (root.classList.contains('has-3d')) return r();
    addEventListener('nf3d:engine', () => drawn().then(() => setTimeout(r, 500)), { once: true });
    setTimeout(r, 12000);
  });
  Promise.all([document.fonts ? document.fonts.ready : null, loaded, engine]).then(play, play);
})();
