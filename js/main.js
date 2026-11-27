/* ==========================================================================
   main.js — smooth scroll and anything page-wide that is not an animation.
   ========================================================================== */
window.PAGE.register('main', function (scope) {
  'use strict';

  const on = window.PAGE.bindings();

  /* ---- SMOOTH SCROLL ----------------------------------------------------
     The page is not a document scroll: js/scroll.js owns one value (p) and
     every wheel / touch moves it directly. Lenis used to smooth the window
     as well, so input ran through TWO easings — the story and the 3D lagged
     the hand and the browser composited a second scroll surface every frame.
     It is intentionally not started here; the short damp in scroll.js is the
     only smoothing. GSAP's ticker stays the page's single clock. */
  if (typeof gsap !== 'undefined') gsap.ticker.lagSmoothing(0);

  return function destroy(){
    on.release();
  };
});
