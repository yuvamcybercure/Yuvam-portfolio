/* ==========================================================================
   transition.js — moving between pages (Home, About, Contact).

   THE TEAR (0.8s): click any link to another page of the site, and the
   screen you are on rips in half down the middle, top to bottom, like a
   sheet of paper pulled apart — the next page is already there under it.

   How: the browser's own cross-page view transition (css/base.css,
   @view-transition) holds the old page as a picture over the new one; this
   file, on the new page, cuts that picture with a clip — two torn halves
   with a ragged, uneven edge — and opens the tear from the top down until
   both halves have gone off the sides. Its edges burn red, as the site's
   dissolve does: the new page is cut a little narrower than the tear, and
   the red behind shows between. Browsers without it just change
   page. Loaded in the <head>, so it is ready before the first paint.
   ========================================================================== */
(function(){
  'use strict';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DUR = 800;

  /* the tear's edge: one ragged line, the same on both halves (they fit) */
  function tearFrames(W, H){
    const R = Math.random, N = 70, K = 12;
    const lean = (R() - .5) * W * .06;                      /* not quite straight down */
    const wob = [0, 1, 2].map(i => ({ k: (i + 1.3) * Math.PI / H * (1 + R()), a: W * .012 / (i + 1), p: R() * 7 }));
    const xs = [], ys = [];
    for (let i = 0; i < N; i++){
      const y = -20 + (H + 40) * i / (N - 1);
      let x = W / 2 + lean * (y / H - .5);
      wob.forEach(w => { x += Math.sin(y * w.k + w.p) * w.a; });
      x += (R() - .5) * 9 + (R() < .15 ? (R() - .5) * 18 : 0);   /* the fibres: small zigzags, now and then a bigger one */
      xs.push(x); ys.push(y);
    }
    const ease = t => 1 - Math.pow(1 - t, 3);
    const frames = [], under = [], E = 4;   /* E: the red edge's width */
    for (let k = 0; k < K; k++){
      const t = k / (K - 1);
      /* the rip runs down fast; behind it the halves open, more at the top */
      const front = -40 + (H * 1.9) * ease(Math.min(1, t * 1.7));
      const G = W * 1.4 * Math.pow(t, 1.6);
      const gap = y => G * Math.pow(Math.min(1, Math.max(0, (front - y) / (H * .55))), .8) + (y < front ? 2 : 0);
      const pts = [];
      pts.push([-20, -40], [xs[0] - gap(ys[0]) / 2, -40]);
      for (let i = 0; i < N; i++){ const g = gap(ys[i]) / 2; pts.push([xs[i] - g, ys[i]]); }
      pts.push([xs[N - 1] - gap(ys[N - 1]) / 2, H + 60], [xs[N - 1] + gap(ys[N - 1]) / 2, H + 60]);
      for (let i = N - 1; i >= 0; i--){ const g = gap(ys[i]) / 2; pts.push([xs[i] + g, ys[i]]); }
      pts.push([xs[0] + gap(ys[0]) / 2, -40], [W + 20, -40], [W + 20, H + 100], [-20, H + 100]);
      frames.push({ clipPath: 'polygon(' + pts.map(([x, y]) => x.toFixed(1) + 'px ' + y.toFixed(1) + 'px').join(',') + ')', offset: t });
      /* the new page shows only inside the tear, a little narrower than it:
         between the two, the red edge (the group's red, css/base.css) */
      const np = [];
      for (let i = 0; i < N; i++){ const g = Math.max(0, gap(ys[i]) / 2 - E); np.push([xs[i] - g, ys[i]]); }
      for (let i = N - 1; i >= 0; i--){ const g = Math.max(0, gap(ys[i]) / 2 - E); np.push([xs[i] + g, ys[i]]); }
      under.push({ clipPath: 'polygon(' + np.map(([x, y]) => x.toFixed(1) + 'px ' + y.toFixed(1) + 'px').join(',') + ')', offset: t });
    }
    return [frames, under];
  }

  window.addEventListener('pagereveal', e => {
    const vt = e.viewTransition;
    if (!vt) return;
    if (reduced){ vt.skipTransition(); return; }
    vt.ready.then(() => {
      const [old, nw] = tearFrames(innerWidth, innerHeight);
      const o = { duration: DUR, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' };
      document.documentElement.animate(old, { ...o, pseudoElement: '::view-transition-old(root)' });
      document.documentElement.animate(nw, { ...o, pseudoElement: '::view-transition-new(root)' });
    }).catch(() => {});
  });
})();
