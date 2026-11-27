/* ==========================================================================
   scroll.js — the page's clock.

   The page does not scroll as a document: everything is fixed, and one
   value, p, says where you are. The wheel / a finger move p directly (a
   little smoothed), so every animation plays exactly as fast as the hand
   moves and stops when it stops. js/story.js reads p every frame from
   window.__app.S.p, and so does the 3D behind the page (js/scene3d.js:
   the engine shows the moment STORY.sceneP(p) asks for).

   THE DIVE. With the 3D up, js/story.js inserts the 3D's dive (x-ray, the
   fabric, out to the skeleton) between the big type and the card:
   STORY.hold = { at, len }. The page's UI stands still through it; the
   stops and the slow stretches below are in the UI's p, so they are
   moved past it here (fromUi / toUi).

   p: (phone only: -1 the hero's first screen, 0 its second) · 0 hero ·
   0-1 the hero scrolls away, the big type comes up · ~3 the skeleton
   card · then the red section and the footer (story.js has the map).
   Keys / PageDown jump between stops; the viewer's scan button goes to 1.
   ========================================================================== */
(function(){
  'use strict';
  const root = document.documentElement;
  const Q = new URLSearchParams(location.search);

  root.classList.add('page-scroll');

  /* ---- the engine's own helpers, verbatim in meaning ----------------------- */
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const eio = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

  /* stops for the keys: hero, the big type, the card, its poses, the red
     section, the card opening, the footer (story.js: p = P + 3.2 past the type) */
  /* a page can bring its own stops (about.html sets window.SCROLL_PAGE) */
  const PAGE_CFG = window.SCROLL_PAGE || {};
  const CH_UI = PAGE_CFG.chapters || [0, 1, 3.3, 4.3, 5.3, 6.3, 7.3, 8.3, 9.3, 10.3, 11.3, 12.25, 13.6];
  /* the dive (js/story.js), in raw p; none on other pages or without 3D */
  const HOLD = () => (!PAGE_CFG.chapters && window.STORY && window.STORY.hold) || { at: Infinity, len: 0 };
  const toUi = v => { const h = HOLD(); return v <= h.at ? v : v >= h.at + h.len ? v - h.len : h.at; };
  const fromUi = v => { const h = HOLD(); return v <= h.at ? v : v + h.len; };
  /* the stops in raw p: the UI's, moved past the dive, and inside it the
     fabric's three layers (the engine's 2.5 / 3.5 / 4.5 of its 1 -> 6.5) */
  const chapters = () => {
    const h = HOLD();
    const out = CH_UI.map(fromUi);
    if (h.len > 0 && isFinite(h.at)) (window.STORY && window.STORY.diveStops ? window.STORY.diveStops() : []).forEach(v => out.push(v));
    return out.sort((a, b) => a - b);
  };
  const end = () => fromUi(CH_UI[CH_UI.length - 1]);
  /* PHONE: the hero is two screens (viewer + headline, then the skull HUD),
     and the slide between them is on the scroll too: p runs from -1 (first
     screen) through 0 (second) into the story. Desktop starts at 0. */
  const MQ = window.matchMedia('(max-width: 720px)');
  const MIN = () => MQ.matches && !PAGE_CFG.chapters ? -1 : 0;
  /* every visit starts at the top (a reload too): the browser is not to put
     the page back where it was */
  try { history.scrollRestoration = 'manual'; } catch (e) {}
  window.scrollTo(0, 0);
  const p0 = Q.has('p') ? +Q.get('p') : MIN();
  const S = { p: p0, target: p0, tween: null, lockUntil: 0 };
  /* back to the page from the browser's history (kept in memory): the top again */
  addEventListener('pageshow', e => { if (e.persisted){ S.tween = null; S.gsap = false; S.p = S.target = MIN(); window.gsap && gsap.killTweensOf(S); } });

  /* a tween through key points [[time, p], ...], eased between each pair */
  function go(to, keys){
    const from = S.p;
    if (window.gsap){
      const dur = keys ? keys[keys.length - 1][0] : Math.max(.9, Math.abs(to - from) * .9);
      S.target = to; S.tween = null; S.gsap = true;
      gsap.to(S, { p: to, duration: Math.min(dur, 1.8), ease: 'power3.out', overwrite: true,
        onComplete(){ S.gsap = false; }, onInterrupt(){ S.gsap = false; } });
      return;
    }
    S.tween = { t: 0, keys: keys || [[0, from], [Math.max(.9, Math.abs(to - from) * .9), to]] };
    S.target = to;
  }
  function sample(tw){
    const k = tw.keys;
    if (tw.t >= k[k.length - 1][0]) return k[k.length - 1][1];
    for (let i = 1; i < k.length; i++) if (tw.t <= k[i][0]){
      const [t0, a] = k[i - 1], [t1, b] = k[i];
      return lerp(a, b, eio((tw.t - t0) / (t1 - t0 || 1)));
    }
    return k[k.length - 1][1];
  }
  const toHero = () => go(MIN(), [[0, S.p], [2.6, MIN()]]);
  function enter(to = 1){
    if (S.tween) return;
    go(to, to <= 1 ? [[0, S.p], [1.7, 1]] : [[0, S.p], [1.7, 1], [2.3, 1], [4.6, 2.5], ...(to > 2.5 ? [[4.6 + (to - 2.5) * .6, to]] : [])]);
  }
  /* the next chapter up / down from v, or the nearest */
  function chapter(v, dir){
    const CH = chapters();
    if (dir > 0) return CH.find(c => c > v + .05) ?? end();
    if (dir < 0) return [...CH].reverse().find(c => c < v - .05) ?? 0;
    return CH.reduce((a, c) => Math.abs(c - v) < Math.abs(a - v) ? c : a);
  }

  /* ---- input: the scroll IS the timeline ------------------------------------
     No chapters to snap to and no timed transitions: every wheel / swipe
     pixel moves p directly (eased a little for smoothness, like a smooth
     scroller), so every animation on the page plays exactly as fast as the
     hand moves and stops when it stops. Keys and PageDown still jump a
     chapter. While the 3D is off, the stretch that only showed the 3D
     (the fabric layers, 2.6-5.8) passes faster. */
  const CONFIG = {
    pxPerStep: 620,    // wheel px for one step of p (lower = faster)
    follow: 20,        // how tightly p follows the hand (higher = less lag)
    touch: 1.45,       // a finger's px count this much
  };
  /* the word columns (story 12.6-14.6 = here 9.4-11.4) take 1.5x the scroll */
  /* slower where a lot arrives at once: the red section's body text and
     Edition card (9.6-10.35), and the columns after it */
  const rateUi = PAGE_CFG.rate || (v => (v > 9.6 && v < 10.35) ? 1 / 2.4 : (v > 10.35 && v < 11.4) ? 1 / 1.5 : 1);
  const rate = v => { const h = HOLD(); return v > h.at && v < h.at + h.len ? 1 : rateUi(toUi(v)); };
  /* elements whose own wheel / clicks are theirs, not the page's */
  const UI = '#console, #console-io, .cx, .cx-fab, .cx-toast, .ldr, .nav__logo, .nav__links, .nav__menu, .mmenu, .cta, .thumbs, .scan, .st-fin a, .st-fin__card, [data-own-wheel]';
  const isUI = el => !!(el && el.closest && el.closest(UI));
  /* SMOOTH SCROLL with GSAP: every wheel / finger move retargets one
     tween on p (overwrite), so p glides after the hand with an expo.out
     tail instead of following it in steps. */
  const G = window.gsap;
  /* Every new wheel wins at once. The old build retargeted a 0.9 s GSAP tween
     on every event, so a fast scroll always played catch-up; now the target
     jumps with the hand and one short damp in the clock closes the gap. */
  function wake(){ window.__nfActivity = performance.now(); }
  ['pointermove', 'pointerdown', 'wheel', 'touchstart', 'touchmove', 'keydown'].forEach(type => {
    addEventListener(type, wake, { passive: true });
  });
  function glideTo(to){
    S.target = to;
    if (G) G.killTweensOf(S);
    S.gsap = false;
    wake();
  }
  function push(px){
    if (S.tween){ S.target = S.p; S.tween = null; }
    glideTo(clamp(S.target + px / CONFIG.pxPerStep * rate(S.target), MIN(), end()));
  }
  function step(dir){
    if (S.tween) return;
    if (S.p < 0){ go(dir > 0 ? 0 : -1); return; }
    const to = chapter(S.p, dir);
    if (to === 0) return toHero();
    go(to);
  }

  window.addEventListener('wheel', e => {
    if (isUI(e.target)) return;
    e.preventDefault();
    push(e.deltaMode === 1 ? e.deltaY * 40 : e.deltaY);
  }, { passive: false });
  let ty = null;
  window.addEventListener('touchstart', e => { ty = isUI(e.target) ? null : e.touches[0].clientY; }, { passive: true });
  window.addEventListener('touchmove', e => {
    if (ty == null) return;
    const y = e.touches[0].clientY;
    push((ty - y) * CONFIG.touch); ty = y;
  }, { passive: true });
  window.addEventListener('touchend', () => { ty = null; });
  window.addEventListener('keydown', e => {
    if (isUI(e.target) || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (['ArrowDown', 'PageDown', ' '].includes(e.key)){ e.preventDefault(); step(1); }
    else if (['ArrowUp', 'PageUp'].includes(e.key)){ e.preventDefault(); step(-1); }
    else if (e.key === 'Escape') toHero();
  });

  /* ---- the clock ------------------------------------------------------------ */
  let last = 0, lastDeep = '', lastStep = '';
  let hero = null;
  document.addEventListener('DOMContentLoaded', () => { hero = document.querySelector('.hero'); });
  MQ.addEventListener && MQ.addEventListener('change', () => { S.target = clamp(S.target, MIN(), end()); if (S.p < MIN()) S.p = MIN(); });
  (function tick(now){
    requestAnimationFrame(tick);
    const dt = last ? Math.min((now - last) / 1000, 1 / 20) : 0;
    last = now;
    if (S.tween){
      S.tween.t += dt;
      S.p = sample(S.tween);
      const k = S.tween.keys;
      if (S.tween.t >= k[k.length - 1][0]){ S.tween = null; S.p = S.target; }
    } else if (S.gsap){ /* a chapter jump (GSAP moves S.p) */ }
    else if (Math.abs(S.target - S.p) > 1e-5) S.p = damp(S.p, S.target, CONFIG.follow, dt);
    else S.p = S.target;
    /* the hero scrolls away on the scroll: css moves its panels up by
       --deep (0..1 = p 0..1) while the big type comes up from below; on a
       phone --step slides its two screens (p -1..0) */
    const deep = clamp(S.p).toFixed(4);
    if (deep !== lastDeep){ root.style.setProperty('--deep', deep); lastDeep = deep; }
    const step = MQ.matches ? clamp(S.p + 1).toFixed(4) : '0';
    if (step !== lastStep && hero){ hero.style.setProperty('--step', step); lastStep = step; }
    root.classList.toggle('is-deep', S.p > 1.02);   /* only once the hero is wholly above the screen (at p 1 it is one screen up): it scrolls off, nothing just vanishes */
  })(performance.now());

  /* ---- the page's clock, for everyone else ---------------------------------- */
  window.__app = {
    S, goTo: go, enter, config: CONFIG,
    msState: { cur: 0 },
    setMask(i){ this.msState.cur = i; },
  };
  /* the viewer's scan button: down to the big type */
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.scan')) go(1); });
  /* after the other scripts have had their turn to listen */
  const ready = () => window.dispatchEvent(new Event('nf3d:ready'));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready, { once: true });
  else setTimeout(ready, 0);
})();
