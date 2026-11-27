/* ==========================================================================
   hero.js — the hero's small interactions.

   1. MODEL PICKER + AUTO-ADVANCE. One thumbnail is active. A red line under
      it fills over CONFIG.cycle seconds; when it is full the next model
      becomes active (its picture turns black on the cream card). Clicking a
      thumbnail selects it and restarts the line. The line is a transform
      (scaleX), never a width, so the fill costs no layout.

   2. CROSSHAIR. The left panel's dotted cross is a pair of axes that follow
      the cursor, and each rule's fade (its dark gap) sits wherever the two
      cross: the horizontal rule (with its two tees and the "621 Y" /
      "X 234" readouts riding on it) moves to the cursor's height, the
      vertical rule (with its two tees) to the cursor's x. Both are kept
      inside the panel and eased, so they trail the hand slightly instead of
      snapping. The readouts show the cursor's position in the panel, in
      pixels; until the pointer first moves they keep the file's numbers.
      Touch screens have no cursor: the cross stays where the file puts it.
   ========================================================================== */
window.PAGE.register('hero', function (scope) {
  'use strict';
  const hero = scope.querySelector('.hero');
  if (!hero) return;
  const on = window.PAGE.bindings();

  const CONFIG = {
    cycle:     6,     // s the red line takes to fill before the next model
    autoplay:  true,  // advance on its own
    follow:    true,  // crosshair follows the cursor
    ease:      12,    // how fast the cross catches up (higher = snappier)
  };

  /* ---- 1. picker ------------------------------------------------------ */
  const thumbs = [...hero.querySelectorAll('.thumb')];
  let active = Math.max(0, thumbs.findIndex(t => t.classList.contains('is-active')));
  let progress = 0;           // 0..1 of the current cycle
  const select = i => {
    active = (i + thumbs.length) % thumbs.length;
    thumbs.forEach((t, k) => {
      t.classList.toggle('is-active', k === active);
      t.setAttribute('aria-pressed', String(k === active));
    });
    progress = 0;
    paintBar();
    hero.dispatchEvent(new CustomEvent('model:change', { detail: { index: active } }));
  };
  function paintBar(){
    thumbs.forEach((t, k) => t.style.setProperty('--progress', k === active ? progress.toFixed(4) : 0));
  }
  thumbs.forEach((t, i) => on(t, 'click', () => select(i)));

  /* ---- 2. crosshair ----------------------------------------------------- */
  const H = [...hero.querySelectorAll('.rule--h, .tee--left, .tee--right, .coord--y, .coord--x')];
  const V = [...hero.querySelectorAll('.rule--v, .tee--top, .tee--bottom')];
  const ruleH = hero.querySelector('.rule--h'), ruleV = hero.querySelector('.rule--v');
  const yVal = hero.querySelector('.coord--y .t:first-child');
  const xVal = hero.querySelector('.coord--x .t:last-child');
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  let tx = 0, ty = 0, cx = 0, cy = 0, moved = false, lastT = 0, raf = 0;
  let geo = null;

  /* The cross's resting place and the box it may travel in, read from the
     layout (so they follow every breakpoint) and re-read on resize. */
  function measure(){
    const s = hero.getBoundingClientRect();
    const rv = hero.querySelector('.rule--v'), rh = hero.querySelector('.rule--h');
    if (!rv || !rh) return;
    const v = rv.getBoundingClientRect(), hh = rh.getBoundingClientRect();
    const restX = v.left - s.left - cx + v.width / 2;   // minus the current offset
    const restY = hh.top - s.top - cy + hh.height / 2;
    geo = {
      s, restX, restY,
      minX: hh.left - s.left, maxX: hh.right - s.left,  // the horizontal rule's span
      minY: v.top - s.top, maxY: v.bottom - s.top,      // the vertical rule's span
      panelLeft: 5, panelTop: 0,
    };
  }

  const fmt = n => String(Math.max(0, Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

  function onMove(e){
    if (!CONFIG.follow || !geo) return;
    const s = hero.getBoundingClientRect();
    const x = e.clientX - s.left, y = e.clientY - s.top;
    tx = Math.min(geo.maxX, Math.max(geo.minX, x)) - geo.restX;
    ty = Math.min(geo.maxY, Math.max(geo.minY, y)) - geo.restY;
    if (!moved){ moved = true; }
    if (!raf) raf = requestAnimationFrame(tick);
  }

  function tick(now){
    raf = 0;
    const dt = lastT ? Math.min(0.1, (now - lastT) / 1000) : 1 / 60;
    lastT = now;
    const k = 1 - Math.exp(-dt * CONFIG.ease);          // time-based easing
    cx += (tx - cx) * k;
    cy += (ty - cy) * k;
    H.forEach(el => { el.style.transform = `translate3d(0, ${cy.toFixed(2)}px, 0)`; });
    V.forEach(el => { el.style.transform = `translate3d(${cx.toFixed(2)}px, 0, 0)`; });
    /* the fade point of each rule follows the crossing */
    if (geo){
      const gx = (geo.restX + cx - geo.minX) / Math.max(1, geo.maxX - geo.minX) * 100;
      const gy = (geo.restY + cy - geo.minY) / Math.max(1, geo.maxY - geo.minY) * 100;
      if (ruleH) ruleH.style.setProperty('--fade-at', Math.min(100, Math.max(0, gx)).toFixed(2) + '%');
      if (ruleV) ruleV.style.setProperty('--fade-at', Math.min(100, Math.max(0, gy)).toFixed(2) + '%');
    }
    if (moved && geo){
      xVal.textContent = fmt(geo.restX + cx - geo.panelLeft);
      yVal.textContent = fmt(geo.restY + cy - geo.panelTop);
    }
    /* keep going only while there is distance left to cover */
    if (Math.abs(tx - cx) > 0.05 || Math.abs(ty - cy) > 0.05) raf = requestAnimationFrame(tick);
    else lastT = 0;
  }

  function resetCross(){
    tx = ty = cx = cy = 0;
    H.concat(V).forEach(el => { el.style.transform = ''; });
    [ruleH, ruleV].forEach(el => el && el.style.removeProperty('--fade-at'));
  }

  if (canHover && H.length && V.length){
    measure();
    on(window, 'pointermove', onMove, { passive: true });
    on(window, 'resize', () => { resetCross(); measure(); });
  }

  /* ---- the cycle clock: time-based, paused off screen / in a hidden tab -- */
  let cycRaf = 0, cycLast = 0, visible = true;
  const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; });
  io.observe(hero);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function cycle(now){
    const dt = cycLast ? Math.min(0.1, (now - cycLast) / 1000) : 0;
    cycLast = now;
    if (CONFIG.autoplay && visible && !reduced && thumbs.length > 1){
      progress += dt / Math.max(0.2, CONFIG.cycle);
      if (progress >= 1) select(active + 1);
      else paintBar();
    }
    cycRaf = requestAnimationFrame(cycle);
  }
  if (thumbs.length){ paintBar(); cycRaf = requestAnimationFrame(cycle); }

  /* ---- 3. phone MENU ------------------------------------------------------
     The phone frame has MENU where the desktop has ABOUT / BLOG / INDEX:
     it opens those links as a sheet, set like the footer's list. */
  const menuBtn = hero.querySelector('.nav__menu'), menu = document.getElementById('mmenu');
  const setMenu = open => {
    if (!menuBtn || !menu) return;
    menu.hidden = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.querySelector('.t').textContent = open ? 'Close' : 'Menu';
  };
  const onMenu = e => { e.stopPropagation(); setMenu(menu.hidden); };
  const onMenuLink = e => { if (e.target.closest('a')) setMenu(false); };
  if (menuBtn && menu){ menuBtn.addEventListener('click', onMenu); menu.addEventListener('click', onMenuLink); }

  function apply(){
    if (!CONFIG.follow){ resetCross(); }
    if (!CONFIG.autoplay){ progress = 0; paintBar(); }
  }
  window.HERO = { config: CONFIG, apply, select, get active(){ return active; } };

  return function destroy(){
    on.release();
    io.disconnect();
    if (menuBtn && menu){ menuBtn.removeEventListener('click', onMenu); menu.removeEventListener('click', onMenuLink); }
    cancelAnimationFrame(raf); cancelAnimationFrame(cycRaf);
    resetCross();
    if (window.HERO && window.HERO.config === CONFIG) delete window.HERO;
  };
});
