/* ==========================================================================
   about-3d.js — the About footer's mask: the home page's live 3D (the same
   engine, js/vendor/neuroform3d.js), not a still.

   The engine is given a host (window.NF_HOST) that always shows the home
   page's FINALE: the mask full screen in its beam, placed as in the home
   footer (higher and bigger, its front in the blurred "/"). It turns in as
   the footer comes (sceneP .58 -> 1, as on the home page).

   It is heavy, so it loads only once the ticket has gone (the game is on
   screen by then), and it does not draw until the footer is coming
   (covered). Until it is up, the footer keeps its still (css/about.css).
   ========================================================================== */
(function(){
  'use strict';
  const root = document.documentElement;
  const DESIGN = { w: 1440, h: 900 };
  const VIEWER = { x: 867, y: 30, w: 568, h: 566 };
  const MASK = { x: 1151, y: 318 };
  const FOOTER_MASK = { y: .38, scale: 1.15, lift: .2 };     /* as js/scene3d.js */
  const clamp01 = v => Math.min(1, Math.max(0, v));
  const eio = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  /* the footer's own clock (js/about-game.js OUTRO): the "/" blurs from
     here, the footer is in by the end */
  const TURN = [13.1, 13.7];
  window.ABOUT3D = { gl: 0 };     /* about-game.js sets how much of the 3D shows */

  window.NF_HOST = {
    get mobile(){ return window.innerWidth <= 720; },
    uiSel: '.ab-fin__ui a, .ab-fin__ui button, .cx, .cx-fab',
    covered: true, noSkull: true, finale: true, fullGain: 1.6,
    get fullScale(){ return 1.22 * FOOTER_MASK.scale; },
    get fullLift(){ return FOOTER_MASK.lift; },
    progress(){},
    sceneP(){
      const p = window.__app && window.__app.S ? window.__app.S.p : 0;
      /* the footer shows the skeleton, standing, on its light ground (as Contact), through the "/" */
      return 8.5;
    },
    enter(){},
    ui(){
      const rect = { left: 0, top: 0, scale: 1 };
      function toScreen(x, y){
        const W = innerWidth, H = innerHeight;
        if (x === MASK.x && y === MASK.y){
          if (W <= 720){ rect.scale = Math.min(W / 375, H / 812) * .9; return [W / 2, H * .56]; }
          rect.scale = Math.min(W / DESIGN.w, H / DESIGN.h) * FOOTER_MASK.scale;
          return [W / 2, H * FOOTER_MASK.y];
        }
        if (x >= VIEWER.x) return [(x - VIEWER.x) / VIEWER.w * W, (y - VIEWER.y) / VIEWER.h * H];
        return [-9999, -9999];                       /* no skull here */
      }
      return { el: document.body, rect, toScreen, setVisible(){}, setPoseCard(){}, setTile(){} };
    },
  };
  /* (at most 1.25x the window: the GPU is the limit, see js/scene3d.js QUALITY3D) */
  window.addEventListener('nf3d:engine', () => { root.classList.add('has-3d'); const a = window.__nf3d; if (a && a.renderer){ a.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.15)); a.resize && a.resize(); }
    /* the skeleton in the footer's "/": a wider lens, so all of it fits (as js/scene3d.js) */
    if (a && a.P && a.P.scene) a.P.scene.fov = 22; if (a && a.P && a.P.post){ a.P.post.ghost = 0; a.P.post.bloom = 0; a.P.post.backGlow = 0; a.P.post.grain = 0; a.P.post.chromaGrain = 0; } }, { once: true });

  /* load it once the ticket has gone */
  let asked = false;
  (function wait(){
    const p = window.__app && window.__app.S ? window.__app.S.p : 0;
    if (window.NF_GATE) return;
    if (!asked && p > 10.2){
      asked = true;
      const sc = document.createElement('script');
      sc.type = 'module'; sc.src = 'js/vendor/neuroform3d.js';
      document.body.appendChild(sc);
      return;
    }
    setTimeout(wait, 250);
  })();
})();
