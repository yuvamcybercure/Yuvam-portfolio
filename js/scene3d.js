/* ==========================================================================
   scene3d.js — the host for the 3D engine (js/vendor/neuroform3d.js).

   The engine is the "Neuroform" artifact's build (v17): WebGPU three.js
   (WebGL2 fallback) — the skull in the hero's left panel, the mask in the
   viewer, then the mask full screen, the x-ray dive into the fabric, the
   skeleton and its poses. It draws on one fixed canvas (#gl) BEHIND the
   whole page; every piece of UI stays on top of it.

   ONE CLOCK. The page's scroll (js/scroll.js) is the only clock. Each frame
   the engine asks NF_HOST.sceneP() which moment of the 3D to show; that
   map lives in js/story.js (STORY.sceneP), next to the UI it has to match.
   The engine's own wheel / touch / keys are off (tools/patch-3d.py).

   This file runs BEFORE the engine (a classic script; the engine is a
   module, so it runs after parsing) and gives it window.NF_HOST:
     ui()      where the skull and the mask go, measured from the site's own
               panels instead of the artifact's 1440x900 layout
     uiSel     which elements are UI (hover / click there do not touch the 3D)
     sceneP    the 3D's progress for this frame
     enter     a click on the mask in the hero: the page scrolls to the mask
     progress  model-loading progress
   The engine says it is up with the "nf3d:engine" event and is then
   window.__nf3d (window.__app stays the page's clock).

   If neither WebGPU nor WebGL2 can run, the engine never comes up: the page
   stays as it is without 3D (no html.has-3d, the dive stretch is not added
   to the scroll).
   ========================================================================== */
(function(){
  'use strict';
  const root = document.documentElement;
  const DESIGN = { w: 1440, h: 900 };
  const VIEWER = { x: 867, y: 30, w: 568, h: 566 };   // the artifact's product-viewer box
  const MASK = { x: 1151, y: 318 };                    // the artifact's hero-mask point in it
  const FOOTER_MASK = { y: .38, scale: 1.15, lift: .2 }; // the footer's mask: higher and bigger
  const FULL_MASK = window.FULL_MASK = { lift: .05 };   /* the full-screen mask's height (a share of the view's half height) */
  const FOOT_FOV = 22;          // the footer's skeleton: the lens opened by this many degrees (it fits in the "/")   // the full-screen mask (p 1) in the middle of the screen: the v30 build placed it low, cut by the bottom edge

  /* THE PHONE LAYOUT (Figma "Mobile", 12153:18179). One query, shared with
     css/sections.css and js/story.js. */
  const MQ = window.matchMedia('(max-width: 720px)');
  const mobile = () => MQ.matches;
  const syncMobile = () => root.classList.toggle('is-mobile', mobile());
  syncMobile();
  MQ.addEventListener ? MQ.addEventListener('change', syncMobile) : MQ.addListener(syncMobile);

  let loaded = 0;
  const ready = new Promise(res => window.addEventListener('nf3d:engine', () => { root.classList.add('has-3d'); res(); }, { once: true }));

  /* Where a panel is. While the hero is up the 3D rides with the panels as
     they scroll away (getBoundingClientRect, transforms included). In the
     finale the hero is long gone and the mask comes back to the viewer's
     own spot: there the layout box is used, transforms left out. */
  function rectOf(sel){
    const el = document.querySelector(sel);
    if (!el) return null;
    if (!window.NF_HOST.finale) return el.getBoundingClientRect();
    let x = 0, y = 0, e = el;
    while (e){ x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; }
    return { left: x, top: y, width: el.offsetWidth, height: el.offsetHeight };
  }

  window.NF_HOST = {
    get mobile(){ return mobile(); },
    uiSel: '#console, #console-io, .cx, .cx-fab, .cx-toast, .ldr, .nav__logo, .nav__links, .nav__menu, .mmenu, .cta, .thumbs, .scan, .st-fin a, .st-fin__card, [data-own-wheel]',
    covered: false,     // the page covers the canvas: the engine skips drawing (story.js)
    skullIntro: 0,      // the preloader: 0 the skull in the middle at half size, 1 at its place (js/intro.js)
    noSkull: false,     // the finale borrows the mask, the skull stays hidden (story.js)
    finale: false,      // the mask is placed from the viewer's own spot (story.js)
    fullGain: 1.6,      // the full-screen mask's brightness (engine default 1: too dark)
    /* its size against the engine's own fit, and its lift (share of the
       view's half height): in the footer higher and bigger, so its front
       sits in the blurred "/" as in the file (patch 17) */
    get fullScale(){ return this.finale ? 1.22 * FOOTER_MASK.scale : 1.22 * .8; },   /* the full-screen mask 20% smaller: never cut by the screen */
    get fullLift(){ return this.finale ? FOOTER_MASK.lift : FULL_MASK.lift; },

    progress(f){ loaded = f; },

    sceneP(){
      const app = window.__app, st = window.STORY;
      const p = app && app.S ? app.S.p : 0;
      return st && st.sceneP ? st.sceneP(p) : Math.min(1, Math.max(0, p));
    },

    enter(){ if (window.__app && window.__app.enter) window.__app.enter(1); },

    /* The engine asks once for a UI object; this is it. */
    ui(){
      const rect = { left: 0, top: 0, scale: 1 };
      const measure = () => {
        rect.scale = Math.min(window.innerWidth / DESIGN.w, window.innerHeight / DESIGN.h);
      };
      measure();
      window.addEventListener('resize', measure);

      /* design point -> screen point. Left of x 862 is the HUD panel, right
         of it the viewer; each maps into the site's own box. */
      function toScreen(x, y){
        if (!mobile() && !window.NF_HOST.finale) measure();   /* the footer's own scale stays in the footer */
        /* THE FOOTER: the mask in the middle of the window (the atom's
           centre, js/footer.js), and the box it is clipped to is the window */
        if (window.NF_HOST.finale && x >= VIEWER.x){
          const W = window.innerWidth, H = window.innerHeight;
          if (x === MASK.x && y === MASK.y){
            if (mobile()){ rect.scale = Math.min(W / 375, H / 812) * .9; return [W / 2, H * .56]; }
            /* higher and bigger, so its front sits in the blurred "/" (Figma) */
            rect.scale = Math.min(W / DESIGN.w, H / DESIGN.h) * FOOTER_MASK.scale;
            return [W / 2, H * FOOTER_MASK.y];
          }
          return [(x - VIEWER.x) / VIEWER.w * W, (y - VIEWER.y) / VIEWER.h * H];
        }
        if (mobile()) return toScreenMobile(x, y);
        /* THE PRELOADER: the skull starts in the middle of the window at half
           its size and travels to its place (NF_HOST.skullIntro 0 -> 1) */
        if (x < VIEWER.x && window.NF_HOST.skullIntro < 1){
          const k = window.NF_HOST.skullIntro, e = k * k * (3 - 2 * k);
          const h = rectOf('.hero .hud') || rectOf('.hero');
          const hx = h ? h.left + x / DESIGN.w * h.width : x, hy = h ? h.top + y / DESIGN.h * h.height : y;
          const s0 = rect.scale;
          rect.scale = s0 * (.5 + .5 * e);
          return [window.innerWidth / 2 + (hx - window.innerWidth / 2) * e, window.innerHeight / 2 + (hy - window.innerHeight / 2) * e];
        }
        if (x >= VIEWER.x){
          const v = rectOf('.hero .viewer');
          if (v) return [v.left + (x - VIEWER.x) / VIEWER.w * v.width, v.top + (y - VIEWER.y) / VIEWER.h * v.height];
        } else {
          /* the HUD panel's x is proportional to the hero and it runs the
             hero's full height; the HUD box is the hero's box (css), moved
             with it as the hero scrolls away */
          const h = rectOf('.hero .hud') || rectOf('.hero');
          if (h) return [h.left + x / DESIGN.w * h.width, h.top + y / DESIGN.h * h.height];
        }
        return [x * window.innerWidth / DESIGN.w, y * window.innerHeight / DESIGN.h];
      }

      /* PHONE. The engine asks for two points, the skull's and the mask's,
         and reads rect.scale right after each to size that model, so the
         scale is set here per model. Sizes are the phone frame's images
         against the desktop ones the engine's numbers were made for:
           skull  242 wide vs 454  -> 430 * .533 = 229 on a 375 screen,
                  its point 21 above the HUD's centre (39 * .533)
           mask   269 wide vs 371  -> 185 * .725 = 134 on a 365 viewer,
                  its point at 49.2% / 58.3% of the viewer (180, 337 of 365 x 578)
         The engine also asks for the viewer's two corners (the box the hero
         mask is clipped to): those map onto the phone viewer's own box. */
      function toScreenMobile(x, y){
        if (x >= VIEWER.x && !(x === MASK.x && y === MASK.y)){
          const v = rectOf('.hero .viewer');
          if (v) return [v.left + (x - VIEWER.x) / VIEWER.w * v.width, v.top + (y - VIEWER.y) / VIEWER.h * v.height];
        }
        if (x < VIEWER.x){
          const h = rectOf('.hero .hud');
          if (!h) return [window.innerWidth / 2, window.innerHeight / 2];
          const k = h.width / 375;
          rect.scale = 229 * k / 430;
          return [h.left + h.width / 2, h.top + h.height / 2 - 21 * k];
        }
        const v = rectOf('.hero .viewer');
        if (!v) return [window.innerWidth / 2, window.innerHeight / 2];
        const k = v.width / 365;
        rect.scale = 134 * k / 185;
        return [v.left + v.width * .4918, v.top + v.height * .583];
      }

      return {
        el: document.querySelector('.hero') || document.body,
        rect,
        toScreen,
        /* the hero's panels scroll away with the page (css), not by the engine */
        setVisible(){},
        /* the skeleton's card is the site's own (js/story.js) */
        setPoseCard(){},
        /* the engine changed the mask state: follow with the thumbnail */
        setTile(i){
          if (window.HERO && window.HERO.active !== i) window.HERO.select(i);
        },
      };
    },
  };

  /* ---- wiring, once the engine is up ---------------------------------------- */
  ready.then(() => {
    const app = window.__nf3d;
    /* one clock drives the mask: the site's thumbnails (red line) */
    if (app.P && app.P.maskStates) app.P.maskStates.auto = false;
    /* THE FILTER (the dive): exactly in the middle of the screen (the build
       framed it off to one side), and none of its own text — the site
       designs its own */
    if (app.P && app.P.filter){ app.P.filter.camShiftX = 0; app.P.filter.camShiftY = 0; app.P.filter.tags = 0;
      /* the way out (patch 19, "flyin"): the three layers turn their other
         face to us, the last comes to the middle and we fly into it; no
         iris — the site's wash lights the screen as we arrive (story.js) */
      app.P.filter.exitStyle = 'flyin';
      /* THE WAY IN, the mirror of the way out: the camera comes out of the
         stream right at the first layer's face and pulls back slowly to see
         the three (the scroll for it is longer too: story.js DIVE_KEYS) */
      app.P.filter.introHold = .12; app.P.filter.introClose = .12; app.P.filter.introOrbit = .38;
      /* the particles fade sooner as they near the lens (none fills the view in the stream) */
      app.P.filter.nearFade = 1.6; }
    if (app.P && app.P.scene) app.P.scene.iris = false;
    /* NO DELAY ON THE POINTER: the skull's look spring, stiff and critically
       damped (it was soft and slow: 55 / 11); and no ghost trails (the
       post's "ghost" left a trail behind the skull and the mask as they
       moved, which read as lag) */
    if (app.P && app.P.look){ app.P.look.stiffness = 600; app.P.look.damping = 49; }
    if (app.P && app.P.post){ app.P.post.ghost = 0;
      /* less halo round the skull and the mask (the bloom and the glow behind them) */
      app.P.post.bloom = 0; app.P.post.backGlow = 0;   /* no glow round anything (skull, mask, filter): asked for */
      /* no blue light in the corners (the vignette's cool tint) */
      app.P.post.vigCool = '#000000'; }
    /* THE PRELOADER (js/intro.js): the skull stands still in the middle until
       the page is in, then goes to its place */
    if (app.P && app.P.scene && window.NF_HOST.skullIntro < 1){
      const keep = { mode: app.P.scene.skullMode, spin: app.P.scene.skullSpin };
      app.P.scene.skullMode = 'still'; app.P.scene.skullSpin = 0;
      window.addEventListener('nf:intro-go', () => { app.P.scene.skullMode = keep.mode; app.P.scene.skullSpin = keep.spin; }, { once: true });
    }
    NOISE3D.apply();
    QUALITY3D.apply();
    if (window.HERO) app.setMask(window.HERO.active, false);

    const hero = document.querySelector('.hero');
    if (hero) hero.addEventListener('model:change', e => {
      if (app.msState.cur !== e.detail.index) app.setMask(e.detail.index, false);
    });

    /* the 3D rides with the hero's panels while they move (the hero
       scrolling away; on a phone its two screens sliding), and goes back
       to the viewer's own spot for the finale: re-place it whenever one of
       those changes. Cheap: three rects, only while something moves. */
    let lastKey = '';
    (function tick(){
      requestAnimationFrame(tick);
      const p = window.__app && window.__app.S ? window.__app.S.p : 0;
      /* the footer shows the skeleton through the "/": a wider lens there, so all of it fits in the beam */
      if (app.P && app.P.scene) app.P.scene.fov = window.NF_HOST.finale ? FOOT_FOV : 0;
      const key = window.NF_HOST.finale ? 'fin' : (window.NF_HOST.skullIntro < 1 ? 'i' + window.NF_HOST.skullIntro.toFixed(3) : '') + (p < 1.3 ? p.toFixed(4) : 'off');
      if (key !== lastKey){ lastKey = key; app.place && app.place(); }
    })();
    MQ.addEventListener && MQ.addEventListener('change', () => app.resize && app.resize());
    /* layout may shift when the web font lands */
    if (document.fonts) document.fonts.ready.then(() => app.resize && app.resize());
  });

  /* THE 3D's OWN NOISE (its post: film grain, and the coloured grain), quieter
     than the build's, and on the console's Grain tab (js/console.js) */
  const NOISE3D = window.NOISE3D = {
    config: { grain: 0, chroma: 0, dither: 0 },   /* no plain film grain in the 3D: the site's cream specks only (js/noise.js) */
    apply(){
      const P = window.__nf3d && window.__nf3d.P;
      if (!P || !P.post) return;
      P.post.grain = this.config.grain; P.post.chromaGrain = this.config.chroma; P.post.dither = this.config.dither;
    },
  };

  /* THE 3D's RESOLUTION. Measured on a 2x screen (the Performance tab): the
     main thread idle, the engine's own CPU under 2 ms, and still one frame in
     ten over 20 ms — the GPU is the limit. The build drew at up to 1.75x the
     window (3.8 Mpx on a laptop); at 1.15x it is a third of the pixels for
     every pass (bloom, blur, grain…). On the console's Grain tab. */
  const QUALITY3D = window.QUALITY3D = {
    config: { maxDpr: 1.15 },
    /* the preloader's pixels (js/intro.js): drawn in blocks of this many CSS px,
       0 = the normal resolution */
    block: 0,
    apply(){
      const app = window.__nf3d;
      if (!app || !app.renderer) return;
      const full = Math.min(window.devicePixelRatio || 1, this.config.maxDpr);
      const want = this.block > 0 ? Math.min(full, 1 / this.block) : full;
      const gl = document.getElementById('gl'); if (gl) gl.style.imageRendering = this.block > 0 && 1 / this.block < full - .01 ? 'pixelated' : '';
      if (Math.abs(app.renderer.getPixelRatio() - want) < .01) return;
      app.renderer.setPixelRatio(want);
      app.resize && app.resize();
    },
  };

  window.SCENE3D = {
    ready,
    get progress(){ return loaded; },
  };
})();
