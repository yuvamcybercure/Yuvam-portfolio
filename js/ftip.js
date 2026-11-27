/* ==========================================================================
   ftip.js — the filter's names at the cursor.

   In the dive, the engine knows which of the filter's three layers is
   under the pointer (window.__nf3d.filter.state.hover: 0, 1, 2 or -1).
   While one is, its name rides next to the cursor on a cream label
   (Figma: the "Get in touch" button's cream and type).
   ========================================================================== */
(function(){
  'use strict';
  if (window.matchMedia('(hover: none)').matches) return;
  const NAMES = ['Kinetik HRM', 'JobSync AI', 'Divya Super-App'];   /* the engine's own (its layer list) */
  const el = document.createElement('div');
  el.className = 'ftip'; el.setAttribute('aria-hidden', 'true');
  document.body.appendChild(el);
  let x = 0, y = 0, lx = 0, ly = 0, cur = -1, shown = false, last = 0;
  const LAG = .12;    /* s: the label trails the cursor a little */
  addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; }, { passive: true });
  (function tick(){
    requestAnimationFrame(tick);
    const f = window.__nf3d && window.__nf3d.filter;
    /* only while the filter is what is on screen (not the footer, the skeleton…) */
    const ep = window.__nf3d && window.__nf3d.S ? window.__nf3d.S.p : 0;
    const h = f && f.state && ep > 1.9 && ep < 5.4 && !(window.NF_HOST && NF_HOST.finale) ? f.state.hover : -1;
    if (h !== cur){
      cur = h;
      if (h >= 0) el.innerHTML = `<span class="t">${NAMES[h] || ''}</span>`;   /* the site's UI type, as in the Get in touch button: centred the same way */
      if (h >= 0 && !shown){ lx = x; ly = y; }       /* it comes in where the cursor is */
      el.classList.toggle('on', h >= 0);
      shown = h >= 0;
    }
    const now = performance.now(), dt = last ? Math.min(.1, (now - last) / 1000) : 0; last = now;
    if (shown){
      const f = 1 - Math.exp(-dt / LAG);
      lx += (x - lx) * f; ly += (y - ly) * f;
      el.style.transform = `translate3d(${(lx + 18).toFixed(1)}px, ${(ly + 14).toFixed(1)}px, 0)`;
    }
  })();
})();
