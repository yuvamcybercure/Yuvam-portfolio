/* ==========================================================================
   grain.js — the site's grain, the same on every page: cream specks (as
   the old live noise: 7% of pixels a speck, brightness ~.15), drawn ONCE
   and barely there (5%). It is still, and moves only with the scroll
   (parallax): one fixed layer a tile taller than the screen, moved by
   transform — the compositor's work, nothing re-drawn, no cost per frame.
   ========================================================================== */
(function(){
  'use strict';
  const T = 256;
  const G = window.GRAIN = { config: { opacity: .05, speed: 160 /* px per unit of the page's clock */, fps: 10 }, apply(){} };   /* the console writes .config */
  const CONFIG = G.config;
  const el = document.createElement('div');
  el.className = 'grain'; el.setAttribute('aria-hidden', 'true');
  el.style.cssText = `position:fixed;left:0;top:0;width:100%;height:calc(100% + ${T * 2}px);margin:-${T}px 0 0 -${T}px;width:calc(100% + ${T * 2}px);z-index:60;pointer-events:none;`
    + `background-repeat:repeat;background-size:${T}px;image-rendering:pixelated;will-change:transform;opacity:${CONFIG.opacity}`;
  const c = document.createElement('canvas'); c.width = c.height = T;
  const cx = c.getContext('2d'), img = cx.createImageData(T, T), d = img.data;
  for (let i = 0; i < d.length; i += 4){
    const v = Math.random() < .07 ? Math.min(1, .35 + -Math.log(1 - Math.random()) * .3) : 0;
    d[i] = 253; d[i + 1] = 244; d[i + 2] = 223; d[i + 3] = 255 * v;
  }
  cx.putImageData(img, 0, 0);
  c.toBlob(b => { if (b) el.style.backgroundImage = `url("${URL.createObjectURL(b)}")`; });
  const mount = () => document.body.appendChild(el);
  document.body ? mount() : addEventListener('DOMContentLoaded', mount);
  let last = -1, jt = 0, jx = 0, jy = 0, lastTick = 0;
  (function tick(){
    requestAnimationFrame(tick);
    const now = performance.now();
    if (now - lastTick < 1000 / CONFIG.fps) return;
    lastTick = now;
    const p = window.__app && window.__app.S ? window.__app.S.p : 0;
    const g = Math.round((p * CONFIG.speed) % T);
    /* it flickers: a few times a second the pattern jumps to another place in its tile (a compositor move, no repaint) */
    if (now > jt){ jt = now + 1000 / CONFIG.fps; jx = (Math.random() * T) | 0; jy = (Math.random() * T) | 0; last = -1; }
    if (g !== last){ last = g; el.style.transform = `translate3d(${jx}px,${((-g + jy) % T)}px,0)`; }
    const o = String(CONFIG.opacity); if (el.style.opacity !== o) el.style.opacity = o;
  })();
})();
