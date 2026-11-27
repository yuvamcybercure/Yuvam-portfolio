/* ==========================================================================
   about-layers.js — the About page's ground: the concrete and the grain,
   both STILL pictures that move with the scroll (parallax), never re-drawn.

   · the concrete (js/texture.js's tile), multiplied over the page's red,
     drifts up slowly as the page goes on
   (the grain over it is the site's own: js/grain.js)

   Each is one fixed layer one tile taller than the screen, moved only by
   transform (the compositor's work, no paint): the offset wraps round the
   tile, so it never runs out.
   ========================================================================== */
(function(){
  'use strict';
  const root = document.documentElement;
  const TEX = 768, GR = 256;
  const CONFIG = window.ABOUT_LAYERS = {
    texSpeed: 90,      /* px the concrete moves per unit of the page's clock */
  };

  function layer(cls, tile){
    const el = document.createElement('div');
    el.className = cls; el.setAttribute('aria-hidden', 'true');
    el.style.height = `calc(100% + ${tile}px)`;
    document.body.prepend(el);
    return el;
  }
  const tex = layer('ab-tex', TEX);
  let lt = -1;
  (function tick(){
    requestAnimationFrame(tick);
    const p = window.__app && window.__app.S ? window.__app.S.p : 0;
    const t = Math.round((p * CONFIG.texSpeed) % TEX);
    if (t !== lt){ lt = t; tex.style.transform = `translate3d(0,${-t}px,0)`; }
  })();
  root.classList.add('ab-layers');
})();
