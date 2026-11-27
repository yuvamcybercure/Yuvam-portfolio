/* ==========================================================================
   contact.js — the Contact page (Figma 12511:54963, hover 12511:54572).

   LEFT: one moment of the home page's 3D (js/vendor/neuroform3d.js), held
   still. The engine is the same file the home page loads; this page hands
   it a host (window.NF_HOST) that always asks for the same moment and puts
   nothing in the hero's places. The pointer moves it a little (the
   engine's own look / parallax), nothing else changes.
   RIGHT: the static panel — the title, the breathing circles behind the
   08 / 15 1999 / 08 row, and the green folder that turns over on hover
   to show the contact details (a physical card: tilts with the pointer,
   bends a little as it turns).
   ========================================================================== */
(function(){
  'use strict';
  const root = document.documentElement;
  const params = new URLSearchParams(location.search);
  /* the moment: the skeleton close-up (the engine's chapter 6.5 + n is pose n; ?sp= tries another) */
  const ZOOM = window.CT_ZOOM = { k: 1 };   /* the engine's own view (as before): no zoom */   /* the skeleton this many times closer than the engine's own view */
  const MOMENT = params.has('sp') ? +params.get('sp') : 8.5;   /* v30: pose 2 is "Stand" (pose 1 is the new "Look back") */   /* the home page's card at "Adaptive oxygen support" (pose 1): the same view, the same checker */

  /* THE WAY IN, in one order, every time (from the fonts being ready):
       0.00  START, its mark and THE (line 1) dissolve in (the site's title reveal)
       0.28  DIALOGUE (line 2)
       0.56  PROTOCOL (line 3)
       0.70  the small texts rise (js/lines.js waits for LOADER.done), the
             numbers with them; the circles draw themselves (trim path)
       1.60  the folder rises in last
     The 3D on the left starts loading with the page and fades in as soon as
     it draws. */
  const fontsIn = document.fonts ? document.fonts.ready : Promise.resolve();
  /* THE 3D FIRST: the engine's load and its first frames (its shaders) block
     the page for a moment — the panel's way in, played meanwhile, froze and
     jumped to its end. So the figure on the left comes up first, and the
     panel plays once it is drawing (at most 5 s later without it) */
  const drawn = new Promise(r => {
    setTimeout(r, 5000);
    addEventListener('nf3d:engine', () => {
      const a = window.__nf3d, info = a && a.renderer && a.renderer.info, f0 = info && typeof info.frame === 'number' ? info.frame : NaN, t0 = performance.now();
      (function wait(){
        if ((!isNaN(f0) && info.frame - f0 >= 12) || performance.now() - t0 > 2500) return setTimeout(r, 250);
        requestAnimationFrame(wait);
      })();
    }, { once: true });
  });
  /* then the black panel (and its button) dissolve in over the 3D (0.8 s),
     then its texts, then the card */
  const PANEL_IN = .8;
  const panelIn = Promise.all([fontsIn, drawn]).then(() => new Promise(res => {
    root.classList.add('ct-panel-in');
    const els = [document.querySelector('.ct-panel'), document.querySelector('.ct-nav__cta')].filter(Boolean);
    const t0 = performance.now();
    (function step(now){
      const t = Math.min(1, (now - t0) / 1000 / PANEL_IN);
      els.forEach(el => { el.style.filter = t < 1 && window.REVEALS ? window.REVEALS.fx(el, t, 300) : ''; if (t >= 1 && window.REVEALS) window.REVEALS.clear(el); });
      if (t < 1) requestAnimationFrame(step); else res();
    })(t0);
  }));
  const shown = panelIn.then(() => new Promise(r => setTimeout(r, 80)));
  shown.then(() => root.classList.add('ct-go'));
  const T0 = { t: null };
  shown.then(() => { T0.t = performance.now(); });
  window.CT_INTRO = T0;
  window.LOADER = window.LOADER || { done: shown.then(() => new Promise(r => setTimeout(r, 700))) };
  shown.then(() => {
    const L = [
      [...document.querySelectorAll('.ct-w--start, .ct-w--the, .ct-mark--title, .ct-hatch')],
      [...document.querySelectorAll('.ct-w--dialogue')],
      [...document.querySelectorAll('.ct-w--protocol')],
    ];
    const DUR = .8, GAP = .28, t0 = performance.now();
    L.flat().forEach(w => { w.style.opacity = '0'; });
    (function step(now){
      let done = true;
      L.forEach((line, i) => {
        const t = Math.min(1, Math.max(0, ((now - t0) / 1000 - i * GAP) / DUR));
        if (t < 1) done = false;
        line.forEach(w => {
          w.style.opacity = t > 0 ? '1' : '0';
          w.style.filter = t > 0 && t < 1 && window.REVEALS ? window.REVEALS.fx(w, t, 116) : '';
          if (t >= 1 && window.REVEALS) window.REVEALS.clear(w);
        });
      });
      if (!done) requestAnimationFrame(step);
    })(t0);
  });

  { const v = document.createElement('div'); v.className = 'ct-vig'; v.setAttribute('aria-hidden', 'true');
    const g = document.getElementById('gl'); g ? g.after(v) : document.body.prepend(v); }
  window.NF_HOST = {
    get mobile(){ return window.innerWidth <= 720; },
    uiSel: '.ct-panel, .ct-nav, .cx, .cx-fab',
    covered: false, noSkull: true, finale: false, fullGain: 1, fullScale: 1,
    progress(){},
    sceneP(){ return window.__ctP != null ? window.__ctP : MOMENT; },
    enter(){},
    ui(){
      const rect = { left: 0, top: 0, scale: 1 };
      const measure = () => { rect.scale = Math.min(innerWidth / 1440, innerHeight / 900); };
      measure(); addEventListener('resize', measure);
      return {
        el: document.querySelector('.ct-stage') || document.body,
        rect,
        /* the skull and the hero mask have no place here: far off screen */
        toScreen(){ return [-9999, -9999]; },
        setVisible(){}, setPoseCard(){}, setTile(){},
      };
    },
  };
  /* the home page's own look: no changes here */
  /* (at most 1.25x the window: the GPU is the limit, see js/scene3d.js QUALITY3D) */
  window.addEventListener('nf3d:engine', () => { root.classList.add('has-3d'); const a = window.__nf3d; if (a && a.renderer){ a.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.15)); a.resize && a.resize(); }
    /* no glow round the 3D (as on the other pages) */
    if (a && a.P && a.P.post){ a.P.post.bloom = 0; a.P.post.backGlow = 0;
      /* the home page's skeleton: its checker on the figure, no lens ring */
      a.P.post.dither = .85; a.P.post.checkCell = 3; a.P.post.ring = 0; if (a.P.xray) a.P.xray.ring = 0; }
    /* the checker on the figure only (its place: left of the panel) */
    const cx = () => { if (a && a.U && a.U.ditherObj){ a.U.ditherObj.value = 0; a.U.ditherCX.value = innerWidth > 720 ? -((568 + 10) / 2) / (innerWidth / 2) : 0; } };
    cx(); addEventListener('resize', cx);
    /* the skeleton in the middle of the space left of the panel: the camera's
       view slid right by half the panel, so the figure sits left (the canvas
       still fills the window) */
    const slide = () => { if (!a || !a.camera) return; const W = innerWidth, H = innerHeight;
      if (W <= 720){ a.camera.clearViewOffset && a.camera.clearViewOffset(); return; }
      a.camera.setViewOffset(W, H, (568 + 10) / 2, 0, W, H); };
    slide(); addEventListener('resize', slide);
    /* the skeleton twice as close: the lens's view halved (tan of half the
       angle halved). The engine ADDS P.scene.fov to its own lens, so its own
       is read first (a few frames in, with nothing added) */
    if (a && a.P && a.P.scene && a.camera){
      a.P.scene.fov = 0;
      let n = 0;
      (function read(){
        if (++n < 6) return requestAnimationFrame(read);
        const base = a.camera.fov, rad = Math.PI / 180;
        a.P.scene.fov = 2 * Math.atan(Math.tan(base * rad / 2) / ZOOM.k) / rad - base;
      })();
    } }, { once: true });
  /* THE ENGINE LOADS LAST: it is heavy (the build and its models, then its
     shaders), and loading it with the page froze the way in. It starts once
     the title has come in; the canvas fades in when it draws. */
  /* the engine starts at once: the figure on the left is there from the start */
  if (!window.NF_GATE){
    const sc = document.createElement('script');
    sc.type = 'module'; sc.src = 'js/vendor/neuroform3d.js';
    (document.body || document.documentElement).appendChild(sc);
  }
})();

/* ---- the panel ----------------------------------------------------------------------- */
(function(){
  'use strict';
  const panel = document.querySelector('.ct-panel');
  if (!panel) return;
  const NS = 'http://www.w3.org/2000/svg';
  const clamp01 = v => Math.min(1, Math.max(0, v));
  const root = document.documentElement;
  const css = (el, k, v) => { if (el.style[k] !== v) el.style[k] = v; };

  /* fit the panel on a narrow window */
  function fit(){
    const k = Math.min(1, (innerWidth - 10) / 568, (innerHeight - 35) / 600);
    root.style.setProperty('--ct-k', k.toFixed(4));
  }
  fit(); addEventListener('resize', fit);

  /* THE CIRCLES (the file's Group 134), as the footer's atom (js/footer.js).
     Offsets from the panel's middle and radii as the file; they touch and
     cross each other there. They BREATHE together — the whole figure swells
     and shrinks about its middle, so every touch and every crossing is kept —
     and they STRETCH toward the pointer (a spring; most near the pointer,
     nothing at the figure's rim). The little squares are worked out as the
     circles' crossings every frame (each square of the file is tied to the
     crossing it sits on), and are moved by the same pull, so they never
     leave them. Dashed lines, as the file (0.6 on, 1.2 off, 20%). */
  const ORBS = [
    [-51.19, 160.39, 272.11], [51.19, -160.38, 272.11], [0, 0, 272.11],
    [0, 0, 111.73], [-223.46, 0, 111.73], [223.46, 0, 111.73],
    [65.48, 0, 46.25], [-65.48, 0, 46.25], [-157.98, 0, 46.25], [157.98, 0, 46.25],
    [0, 65.48, 46.25], [0, 157.98, 46.25], [0, -157.98, 46.25], [0, -65.48, 46.25],
    [0, 191.92, 80.34], [0, -191.92, 80.34], [0, -352.31, 80.34], [0, 352.31, 80.34],
    [0, 272.11, 160.08], [51.19, -272.12, 160.08],
  ];
  const DOTS = [[-19.22,0],[-33.04,32.44],[-33.04,-33.64],[34.84,-33.64],[34.84,32.44],[19.22,0],[111.73,0],[218.65,0],[260.1,79.89],[260.1,-80.49],[265.51,-103.32],[-111.73,0],[-219.85,0],[-191.02,32.44],[191.02,32.44],[139.36,73.28],[139.36,-73.28],[-191.02,-32.44],[191.02,-32.44],[-260.1,79.89],[-265.51,103.32],[-260.1,-81.1],[-265.51,-103.32],[-249.29,-108.72],[-249.29,108.12],[-152.58,225.26],[-152.58,-225.26],[0,19.22],[0,111.73],[0,-111.73],[0,272.12],[0,-272.11],[152.58,-224.66],[152.58,224.66],[0,-19.22]];
  /* the crossings of two circles (a touch gives its one point) */
  function cross(A, B){
    const dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy);
    if (d < 1e-6) return [];
    const a = (A[2] * A[2] - B[2] * B[2] + d * d) / (2 * d);
    const h2 = A[2] * A[2] - a * a, h = h2 > 0 ? Math.sqrt(h2) : 0;
    if (h2 < -4 * Math.max(A[2], B[2])) return [];          // apart (beyond a touch)
    const mx = A[0] + dx * a / d, my = A[1] + dy * a / d;
    return [[mx + h * dy / d, my - h * dx / d], [mx - h * dy / d, my + h * dx / d]];
  }
  /* tie each square of the file to the nearest crossing (pair i, j, which k) */
  const TIES = DOTS.map(([x, y]) => {
    let best = null, bd = 7;
    for (let i = 0; i < ORBS.length; i++) for (let j = i + 1; j < ORBS.length; j++){
      cross(ORBS[i], ORBS[j]).forEach((p, k) => { const dd = Math.hypot(p[0] - x, p[1] - y); if (dd < bd){ bd = dd; best = [i, j, k]; } });
    }
    return best ? { tie: best } : { pt: [x, y] };
  });
  const svg = panel.querySelector('.ct-orbs');
  const mk = cls => { const e = document.createElementNS(NS, 'path'); if (cls) e.setAttribute('class', cls); svg.appendChild(e); return e; };
  /* each circle: its far half (fainter) and its near half, as the footer's orbits */
  const elsB = ORBS.map(() => mk('ct-orb--back')), els = ORBS.map(() => mk(''));
  const dots = DOTS.map(() => { const e = document.createElementNS(NS, 'rect'); e.setAttribute('width', '3.6'); e.setAttribute('height', '3.6'); svg.appendChild(e); return e; });
  const at = (n, k, v) => { const s = typeof v === 'number' ? v.toFixed(2) : v; if (n.getAttribute(k) !== s) n.setAttribute(k, s); };
  const BREATH = 5.2, DEPTH = 0, RIM = 335;   /* no breathing: swelling and shrinking lost the thin lines */
  /* THE TURN (the footer's atom: a slow spin, a rock): the whole figure is
     one rigid thing turning in 3D about its own middle, so every circle
     keeps its proportions and every crossing stays on its crossing */
  const SPIN = 36, ROCK = .3, PERSP = 1100;
  const ptr = { x: null, y: null }, spring = { x: 0, y: 0, vx: 0, vy: 0 };
  addEventListener('pointermove', e => { ptr.x = e.clientX; ptr.y = e.clientY; }, { passive: true });
  const numL = panel.querySelector('.ct-l--l'), numR = panel.querySelector('.ct-l--r');
  const val = { x: 8, y: 8 };
  let lastO = 0;
  const easeDraw = t => 1 - Math.pow(1 - t, 3);          /* power3.out, as the footer's lines */

  function orbs(now){
    const dt = lastO ? Math.min(.05, (now - lastO) / 1000) : 0; lastO = now;
    const w = panel.offsetWidth, h = panel.offsetHeight, cx = w / 2, cy = h / 2;
    const ts = now / 1000;
    const k = 1 + DEPTH * Math.sin(ts / BREATH * Math.PI * 2);
    /* the turn */
    const ay = 0, ax = 0;   /* still, as the file: it only draws itself in */
    const cY = Math.cos(ay), sY = Math.sin(ay), cX = Math.cos(ax), sX = Math.sin(ax);
    /* and it turns slowly in its own plane: the circles go round one another,
       the figure itself never changes (it is one rigid thing) */
    const cZ = 1, sZ = 0;
    const P = (x0, y0) => {                   /* figure plane -> turned -> projected; [x, y, z] */
      const x = x0 * cZ - y0 * sZ, y = x0 * sZ + y0 * cZ;
      const x1 = x * cY, z1 = -x * sY;
      const y2 = y * cX - z1 * sX, z2 = y * sX + z1 * cX;
      const f = PERSP / (PERSP - z2);
      return [x1 * f, y2 * f, z2];
    };
    /* the pointer in the panel's own px (the panel may be scaled) */
    const r = panel.getBoundingClientRect(), sc = r.width / w;
    const tx = ptr.x == null ? cx : (ptr.x - r.left) / sc, ty = ptr.y == null ? cy : (ptr.y - r.top) / sc;
    const fk = 1 - Math.exp(-dt * 28);   /* a quick, direct follow (the footer's) */
    spring.x += (tx - cx - spring.x) * fk; spring.y += (ty - cy - spring.y) * fk;
    let vx = 0, vy = 0;   /* the pointer moves nothing here */
    const vl = Math.hypot(vx, vy), vm = RIM * .2;
    if (vl > vm){ vx *= vm / vl; vy *= vm / vl; }
    const s2 = 2 * 180 * 180;
    const warp = (x, y) => {          /* screen x, y from the middle */
      const wgt = Math.max(0, 1 - (x * x + y * y) / (RIM * RIM * k * k));
      const g = Math.exp(-((x - spring.x) ** 2 + (y - spring.y) ** 2) / s2);
      const q = wgt * (.35 + .65 * g);
      return [cx + x + vx * q, cy + y + vy * q];
    };
    /* the way in: the circles draw themselves round, one a beat after another */
    const it = window.CT_INTRO && window.CT_INTRO.t != null ? (now - window.CT_INTRO.t) / 1000 : 0;
    const C = ORBS.map(([x, y, rr]) => [x * k, y * k, rr * k]);
    C.forEach(([x, y, rr], i) => {
      const dr = easeDraw(Math.min(1, Math.max(0, (it - .7 - i * .045) / 1.3)));
      let dF = '', dB = '', lastF = null;
      if (dr > 0){
        const n = Math.max(48, Math.round(rr / 2.5)), m = Math.max(1, Math.round(n * dr));
        for (let j = 0; j <= m; j++){
          const a = -Math.PI / 2 + j / n * Math.PI * 2;
          const q = P(x + rr * Math.cos(a), y + rr * Math.sin(a)), [px, py] = warp(q[0], q[1]);
          const front = q[2] >= 0, pt = px.toFixed(1) + ' ' + py.toFixed(1);
          if (front){ dF += (lastF === true ? 'L' : 'M') + pt; if (lastF === false) dB += 'L' + pt; }
          else { dB += (lastF === false ? 'L' : 'M') + pt; if (lastF === true) dF += 'L' + pt; }
          lastF = front;
        }
      }
      at(els[i], 'd', dF || 'M0 0'); at(elsB[i], 'd', dB || 'M0 0');
    });
    const dotsIn = Math.min(1, Math.max(0, (it - 1.4) / .5));
    TIES.forEach((t, i) => {
      let p;
      if (t.tie){ const c = cross(C[t.tie[0]], C[t.tie[1]]); p = c[t.tie[2]] || c[0]; }
      if (!p) p = t.pt ? [t.pt[0] * k, t.pt[1] * k] : [0, 0];
      const q = P(p[0], p[1]), [px, py] = warp(q[0], q[1]);
      at(dots[i], 'x', px - 1.8); at(dots[i], 'y', py - 1.8);
      /* the far ones fade, as the footer's squares over the horizon */
      at(dots[i], 'opacity', (dotsIn * (q[2] >= 0 ? 1 : Math.max(.25, 1 + q[2] / 160))).toFixed(2));
    });
    /* 08 / 08: X and Y of the pointer (00-99); the 15 1999 in the middle stays */
    if (ptr.x != null){
      const f = 1 - Math.exp(-dt * 8);
      val.x += (ptr.x / innerWidth * 99 - val.x) * f; val.y += (ptr.y / innerHeight * 99 - val.y) * f;
      const two = v => String(Math.round(Math.max(0, Math.min(99, v)))).padStart(2, '0');
      const set = (el, v) => { const li = el.querySelector('.li') || el; if (li.textContent !== v) li.textContent = v; };
      set(numL, two(val.x)); set(numR, two(val.y));
    }
  }

  /* THE FOLDER: cut into strips so it can bend as it turns over.
     The card's cross-section is an arc (curvature kappa) turned by the
     angle theta about its middle; each strip sits on that arc, at its own
     slope. Over the turn the arc bows the most half way (the card bends
     as a real one does when it is flipped) and settles flat. The pointer
     tilts the whole card a little. */
  const card = panel.querySelector('.ct-card'), inner = card.querySelector('.ct-card__in');
  const front = card.querySelector('.ct-face-front').content.firstElementChild;
  const back = card.querySelector('.ct-face-back').content.firstElementChild;
  const N = 14, CH = 314, CW = 558, sh = CH / N;
  const strips = [];
  for (let i = 0; i < N; i++){
    const st = document.createElement('div'); st.className = 'ct-strip';
    st.style.top = (i * sh) + 'px'; st.style.height = (sh + 1.5) + 'px';   /* a little overlap: no seams between strips */
    const f = document.createElement('div'); f.className = 'ct-strip__f';
    const b = document.createElement('div'); b.className = 'ct-strip__b';
    const fc = front.cloneNode(true); fc.style.top = (-i * sh) + 'px';
    /* the back is turned over with the strip: the strip at y shows the back's row at CH - y */
    const bc = back.cloneNode(true); bc.style.top = (-(CH - (i + 1) * sh)) + 'px';
    if (i){ fc.setAttribute('aria-hidden', 'true'); bc.setAttribute('aria-hidden', 'true'); fc.querySelectorAll('a').forEach(a => a.tabIndex = -1); bc.querySelectorAll('a').forEach(a => a.tabIndex = -1); }
    f.appendChild(fc); b.appendChild(bc); st.append(f, b); inner.appendChild(st);
    strips.push({ el: st, s: (i + .5) * sh - CH / 2 });
  }
  const S = { th: 0, v: 0, to: 0, tx: 0, ty: 0, px: 0, py: 0 };
  /* it turns over twice and lands on its back (one and a half turns) */
  /* ONE TURN, eased in and out, 0.9s */
  /* A REAL CARD, flicked over: quick (0.42s), its weight in the ease (slow
     to start, fast through the middle, a firm landing), little lift */
  const TURN = { dur: .42, from: 0, t0: 0 };
  const easeTurn = t => t < .5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;   /* power4.inOut */
  const flip = on => {
    const to = on ? Math.PI : 0;
    if (to === S.to) return;
    S.to = to; TURN.from = S.th; TURN.t0 = performance.now();
    card.classList.toggle('is-open', on);
  };
  /* THE TOOLTIP: "Contact" on green rides by the pointer while it is on the card
     (the home page's filter tooltip: the button's size and type, a little lag) */
  const tip = document.createElement('div'); tip.className = 'ct-tip'; tip.setAttribute('aria-hidden', 'true');
  tip.innerHTML = '<span class="t">Contact</span>'; document.body.appendChild(tip);
  const TIP = { x: 0, y: 0, lx: 0, ly: 0, on: false, last: 0 };
  addEventListener('pointermove', e => { TIP.x = e.clientX; TIP.y = e.clientY; }, { passive: true });
  (function tipTick(now){
    requestAnimationFrame(tipTick);
    const dt = TIP.last ? Math.min(.1, (now - TIP.last) / 1000) : 0; TIP.last = now;
    if (!TIP.on) return;
    const f = 1 - Math.exp(-dt / .12);
    TIP.lx += (TIP.x - TIP.lx) * f; TIP.ly += (TIP.y - TIP.ly) * f;
    tip.style.transform = `translate3d(${(TIP.lx + 18).toFixed(1)}px, ${(TIP.ly + 14).toFixed(1)}px, 0)`;
  })(performance.now());
  const tipOn = on => { if (on && !TIP.on){ TIP.lx = TIP.x; TIP.ly = TIP.y; } TIP.on = on; tip.classList.toggle('on', on); };
  card.addEventListener('pointerenter', e => { TIP.x = e.clientX; TIP.y = e.clientY; flip(true); if (e.pointerType !== 'touch') tipOn(true); });
  card.addEventListener('pointerleave', () => { flip(false); S.px = S.py = 0; tipOn(false); });
  card.addEventListener('focus', () => flip(true));
  card.addEventListener('blur', () => flip(false));
  card.addEventListener('pointermove', e => {
    const r = card.getBoundingClientRect();
    S.px = (e.clientX - r.left) / r.width - .5; S.py = (e.clientY - r.top) / r.height - .5;
  });
  /* a click anywhere on it goes to LinkedIn (the tab's "Qream agency" keeps
     its own link); on a phone the first tap turns it over */
  const LINKEDIN = 'https://www.linkedin.com/company/19056355/';
  card.addEventListener('click', e => {
    if (e.target.closest('.ct-tab__t')) return;
    e.preventDefault();
    if (e.pointerType === 'touch' && S.to === 0){ flip(true); return; }
    window.open(LINKEDIN, '_blank', 'noopener');
  });
  /* THE WAY IN: the folder comes last, rising into its place */
  const IN = { u: 0 };
  let cardFx = false;

  let last = 0;
  function frame(now){
    requestAnimationFrame(frame);
    const dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now;
    orbs(now);
    /* the turn: a spring, a little under-damped (it overshoots and settles) */
    const k = Math.min(1, (now - TURN.t0) / 1000 / TURN.dur);
    const th0 = S.th;
    S.th = TURN.from + (S.to - TURN.from) * easeTurn(k);
    S.v = dt ? (S.th - th0) / dt : 0;
    S.tx += (S.px - S.tx) * (1 - Math.exp(-dt * 8)); S.ty += (S.py - S.ty) * (1 - Math.exp(-dt * 8));
    const th = S.th;
    /* the bend: most while it turns fast (each half turn), flat when it lands */
    const bend = Math.abs(Math.sin(th)) * .0012 + S.v * .00003;   // 1/px: a stiff card, it barely bows
    /* while it turns it rises and steps back a little, so no part of it
       goes past the screen's edge */
    const mid = clamp01(Math.abs(Math.sin(th)) * 1.2);
    const it = window.CT_INTRO && window.CT_INTRO.t != null ? (now - window.CT_INTRO.t) / 1000 : -1;
    IN.u = it < 0 ? 0 : Math.min(1, Math.max(0, (it - 1.6) / .9));   /* linear: the dissolve paces itself */
    const rise = 0;   /* it dissolves in where it is (no rise) */
    css(card, 'visibility', IN.u > 0 ? 'visible' : 'hidden');
    if (IN.u > 0 && IN.u < 1 && window.REVEALS){ card.style.filter = window.REVEALS.fx(card, IN.u, 200); cardFx = true; }
    else if (cardFx){ card.style.filter = ''; window.REVEALS && window.REVEALS.clear(card); cardFx = false; }
    inner.style.transform = `translate3d(0, ${(rise - 14 * mid).toFixed(1)}px, ${(-36 * mid).toFixed(1)}px) rotateY(${(S.tx * 14).toFixed(2)}deg) rotateX(${(-S.ty * 10).toFixed(2)}deg)`;
    strips.forEach(st => {
      const a = bend * st.s;
      /* on the arc: y along it, z off it; then turned by th about the middle */
      const y0 = Math.abs(bend) < 1e-6 ? st.s : Math.sin(a) / bend;
      const z0 = Math.abs(bend) < 1e-6 ? 0 : (1 - Math.cos(a)) / bend;
      const y = y0 * Math.cos(th) - z0 * Math.sin(th), z = y0 * Math.sin(th) + z0 * Math.cos(th);
      st.el.style.transform = `translate3d(0, ${(y - st.s).toFixed(2)}px, ${z.toFixed(2)}px) rotateX(${((th + a) * 180 / Math.PI).toFixed(3)}deg)`;
    });
  }
  requestAnimationFrame(frame);
})();
