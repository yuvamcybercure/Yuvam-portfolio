/* ==========================================================================
   story.js — the page's UI after the hero, from the Figma storyboard
   ("Frame-to-Frame x Notes", 12072:4378), driven by the 3D engine's clock.

   ONE CLOCK. The engine (js/vendor/neuroform3d.js) owns scrolling: wheel,
   touch and keys move its progress value p between chapters. Everything
   here is a pure function of p, read every frame from window.__app.S.p:

     p 0        hero (the hero DOM, not this file)
     p 1        mask full screen. Behind it: "A WEARABLE HEALTHCARE INTERFACE
                ..." in huge type; it lifts, greys and blurs as p grows.
                (Drawn in LIGHTEN over the 3D canvas, so the bright mask
                reads as in front of the type.)
     p 2.5-4.5  fabric layers: SCROLL at the bottom left
     p 6.5-9.5  skeleton poses: the UI card in the middle — picture, text,
                green progress bar tied to the poses; three thin rings
                behind it; SCROLL at the bottom
     p 10-11    the red section: OXYGEN lockup rises from the bottom, a huge
                blurred RESPIRATION grows up behind it, the body text appears
     p 12-13    lockup to the top, dividers + labels, the Edition card slides
                up and settles, blurred word columns rise, "2026" footer
     p 14       everything but the card leaves; masks trail the cursor
     p 15       the card expands until its "/" fills the screen
     p 15.5-16  the "/" blurs into a beam and the 3D mask turns in behind it
     p 16.5     the footer: NEUROFORM, the text, links and the contact card

   The engine's chapters were extended to 16.5 (tools/patch-3d.py). While
   the red section covers the screen the engine stops drawing.

   LAYOUT. Every layer sits on a 1440x900 stage scaled to fit the window
   (as the Figma frames), so every number below is the file's own.
   ========================================================================== */
(function(){
  'use strict';

  const CONFIG = {
    on: true,
    trail: false,         // masks follow the cursor in the red section (off for now)
    columnsTravel: 1350,
    gap: 3.2,             // the stages after the big type were laid out on the 3D's clock: story p = P + gap
    dive: 7,              // with the 3D on: scroll (steps of p) for the dive between the big type and the card (v30: the filter's three states, each held)
    diveAt: .55,          // the dive starts when the type's last line is this far down the screen
    curlAt: .2,           // the type's lines roll over from this far down the screen
    poses: [              // the card's line for each skeleton pose
      'Geofenced attendance, 90%+ fewer discrepancies',
      'AI sourcing, 80%+ less effort',
      'GPT-4 Vision crop diagnosis',
      '1M+ lines of TypeScript shipped',
    ],
  };

  const D = { w: 1440, h: 900 };
  const clamp01 = v => Math.min(1, Math.max(0, v));
  const smooth01 = v => { const t = clamp01(v); return t * t * (3 - 2 * t); };
  const seg = (a, b, p) => clamp01((p - a) / (b - a));
  /* GSAP's eases (soft, long tails): power3 for moves, expo for the big
     ones; plain cubic fallbacks if GSAP is not there */
  const ge = n => (window.gsap && gsap.parseEase(n)) || null;
  const eio = ge('power3.inOut') || (t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const eo = ge('power3.out') || (t => 1 - Math.pow(1 - t, 3));
  const exio = ge('expo.inOut') || eio;
  const sio = ge('sine.inOut') || eio;
  const sioB = t => t * t * (3 - 2 * t);      /* fades in and out softly, never linearly */
  const mix = (a, b, t) => a + (b - a) * t;
  const band = (a, b, c, d, p) => sioB(seg(a, b, p)) * (1 - sioB(seg(c, d, p)));   // fade in a->b, out c->d

  const root = document.documentElement;
  const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

  /* PHONE: the same elements on a 375-wide stage (see fit()); the phone's
     numbers are Figma "Mobile" (12153:18179): the page 12156:19063, the red
     section 12271:16338, the footer 12277:17055. */

  /* ---- markup --------------------------------------------------------------- */
  const WORDS = ['TypeScript','React','Node.js','Next.js','Socket.io','PostgreSQL','MongoDB','Redis','GPT-4 Vision','OpenAI','LangChain','Docker','AWS','CI/CD','React Native','Expo','GraphQL','Prisma','Vercel','Render','Geofence','Selfie GPS','Streaming','4K P2P'];
  /* twice what fits a screen, so the columns can scroll past as you go */
  /* The columns are drawn twice: a sharp copy masked to the top of the
     screen and a blurred copy masked to the rest. Only the inner block of
     each moves (a transform), the blur and the masks stay still — so the
     scroll costs the GPU a move, not a re-blur of every line each frame. */
  const colSet = () => `<div class="st-cmove">
        <div class="st-col st-col--1">${column(200, 0)}</div>
        <div class="st-col st-col--2">${column(200, 5)}</div>
        <div class="st-col st-col--3">${column(200, 9)}</div>
        <div class="st-col st-col--4">${column(200, 13)}</div></div>`;
  const column = (n, o) => { let s = ''; for (let i = 0; i < n; i++) s += `<p>${WORDS[(i + o) % WORDS.length]}</p>`; return s; };

  /* 1. the huge type — twice the file's six lines, so it scrolls through
     the screen as a block of text, not a picture of one */
  /* the mask's checker over the big type (see where the type is placed) */
  const CHECKER = window.CHECKER = { on: .85, cell: 3, v: 0, blur: 10 };
  /* the mask's box on screen: its meshes' boxes, projected (cheap: a few
     dozen points), and the blur's ellipse set on it */
  let maskBoxes = null;
  function underBlur(nf){
    if (!nf.mask || !nf.camera) return;
    if (!maskBoxes){
      maskBoxes = [];
      nf.mask.traverse(o => { if (o.isMesh && o.geometry){ if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); maskBoxes.push(o); } });
    }
    const P = nf.camera.projectionMatrix.elements, V = nf.camera.matrixWorldInverse.elements;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const W = innerWidth, H = innerHeight;
    maskBoxes.forEach(m => {
      if (!m.visible) return;
      const b = m.geometry.boundingBox, M = m.matrixWorld.elements;
      for (let i = 0; i < 8; i++){
        const px = i & 1 ? b.max.x : b.min.x, py = i & 2 ? b.max.y : b.min.y, pz = i & 4 ? b.max.z : b.min.z;
        const wx = M[0] * px + M[4] * py + M[8] * pz + M[12], wy = M[1] * px + M[5] * py + M[9] * pz + M[13], wz = M[2] * px + M[6] * py + M[10] * pz + M[14];
        const vx = V[0] * wx + V[4] * wy + V[8] * wz + V[12], vy = V[1] * wx + V[5] * wy + V[9] * wz + V[13], vz = V[2] * wx + V[6] * wy + V[10] * wz + V[14];
        const cx = P[0] * vx + P[4] * vy + P[8] * vz + P[12], cy = P[1] * vx + P[5] * vy + P[9] * vz + P[13], cw = P[3] * vx + P[7] * vy + P[11] * vz + P[15];
        if (cw <= .01) continue;
        const sx = (cx / cw * .5 + .5) * W, sy = (1 - (cy / cw * .5 + .5)) * H;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
    });
    if (x1 < x0) return;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2 * .78, ry = (y1 - y0) / 2 * .78;
    const g = `radial-gradient(${rx.toFixed(0)}px ${ry.toFixed(0)}px at ${cx.toFixed(0)}px ${cy.toFixed(0)}px, #000 70%, transparent 100%)`;
    under.style.webkitMaskImage = under.style.maskImage = g;
    const bl = `blur(${CHECKER.blur}px)`;
    if (under.style.backdropFilter !== bl){ under.style.backdropFilter = bl; under.style.webkitBackdropFilter = bl; }
  }
  const BIG_LINES = ['A full stack', 'engineer building', 'intelligent systems', 'that ship in the', 'real world, with AI', 'at the core.'];
  const BIG = [...BIG_LINES, ...BIG_LINES].map((l, i) => `<span style="--i:${i}">${l}</span>`).join('');
  const COLS = `<div class="st-cband st-cband--sharp">${colSet()}</div><div class="st-cband st-cband--soft">${colSet()}</div>`;
  const blend = h('div', 'st-blend');
  /* under the mask the type goes soft: a blur of what is behind it (the type),
     an ellipse fitted to the mask on screen each frame (CHECKER) */
  const under = h('div', 'st-under'); under.setAttribute('aria-hidden', 'true');
  blend.setAttribute('aria-hidden', 'true');
  blend.innerHTML = `<div class="st-stage">
    <div class="st-big">${BIG}</div>
    <!-- the file's texture on the type (40%, luminosity), as on the hero headline -->
    <div class="st-tint"></div>
    <div class="st-big st-big--tex">${BIG}</div>
    <p class="t st-side st-side--l">Full Stack Engineering</p>
    <p class="t st-side st-side--r">AI Product Delivery</p>
  </div>`;
  /* (phone: the same type, wrapped to the 365 column; see css) */

  /* 2. everything else, inside <main> above the hero */
  const story = h('div', 'st');
  story.innerHTML = `
    <!-- the skeleton card and its rings sit UNDER the red section: the red
         comes up over the card, which stays where it is -->
    <div class="st-stage st-stage--under">
      <svg class="st-rings" aria-hidden="true"><circle pathLength="1"/><circle pathLength="1"/><circle pathLength="1"/></svg>
      <div class="st-body">
        <div class="st-body__pic"><i class="a"></i><i class="b"></i></div>
        <img class="st-brk st-brk--l" src="assets/svg/bracket-tl.svg" alt="">
        <img class="st-brk st-brk--r" src="assets/svg/bracket-tr.svg" alt="">
        <p class="t st-body__txt"></p>
        <div class="st-body__bar"></div>
      </div>

    </div>
    <div class="st-red"></div>
    <div class="st-stage">
      <div class="st-mframe" aria-hidden="true">
        <img class="st-mframe__tee st-mframe__tee--l" src="assets/svg/tee-left.svg" alt="">
        <img class="st-mframe__tee st-mframe__tee--r" src="assets/svg/tee-right.svg" alt="">
        <img class="st-mframe__tick st-mframe__tick--tl" src="assets/svg/tick-tl.svg" alt="">
        <img class="st-mframe__tick st-mframe__tick--tr" src="assets/svg/tick-tl.svg" alt="">
        <img class="st-mframe__tick st-mframe__tick--bl" src="assets/svg/tick-bl.svg" alt="">
        <img class="st-mframe__tick st-mframe__tick--br" src="assets/svg/tick-br.svg" alt="">
      </div>
      <p class="t st-scroll st-scroll--l">Scroll</p>
      <p class="t st-scroll st-scroll--c">Scroll</p>

      <div class="st-giant" aria-hidden="true"><span>Engineering</span></div>
      <i class="st-div st-div--l"></i><i class="st-div st-div--c"></i><i class="st-div st-div--r"></i>
      <div class="st-cols" aria-hidden="true">${COLS}
      </div>
      <img class="st-lockup" src="assets/svg/oxygen-lockup.svg" alt="Yuvam Kumar">
      <i class="st-lockup st-lockup--tex" aria-hidden="true"></i>
      <p class="t st-lede">Yuvam Kumar builds full-stack products and AI systems: 1M+ lines of TypeScript at Kinetik HRM, 80%+ less sourcing effort with JobSync AI, and GPT-4 Vision diagnosis in FarmGenius.</p>
      <div class="st-labels">
        <div class="st-lab" data-k="class"><p class="t"><b class="sl"></b>Role</p><p class="t">Full Stack Engineer</p></div>
        <div class="st-lab" data-k="layer"><p class="t">Stack<b class="sl"></b></p><p class="t">TypeScript · React · Node</p></div>
        <div class="st-lab st-lab--c" data-k="status"><p class="t"><b class="sl"></b>Status<b class="sl flip-m"></b></p><p class="t">Shipping</p></div>
        <div class="st-lab st-lab--r" data-k="terrain"><p class="t"><b class="sl"></b>Focus</p><p class="t">Web · Mobile · AI</p></div>
        <div class="st-lab st-lab--r" data-k="state"><p class="t">Mode<b class="sl flip"></b></p><p class="t">Build · Ship · Iterate</p></div>
      </div>
      <div class="st-foot"><p class="t"><b class="sl"></b>2026<b class="sl"></b></p><p class="t">Open to ambitious work</p></div>

      <div class="st-card">
        <img class="st-brk st-brk--l" src="assets/svg/bracket-tl.svg" alt="">
        <img class="st-brk st-brk--r" src="assets/svg/bracket-tr.svg" alt="">
        <h2 class="st-card__title">The Yuvam Edition</h2>
        <div class="st-card__panel">
          <svg class="st-card__slash" viewBox="0 0 265 134" aria-hidden="true"><path fill="#FDF4DF" d="M116.182 114H103V92.7429L147.818 37.4743V21H161V42.2571L116.182 97.5257V114Z"/></svg>
          <img class="st-card__deco" src="assets/svg/edition-panel-deco.svg" alt="">
          <svg class="st-card__dots" viewBox="0 0 265 134" aria-hidden="true"><g fill="#FDF4DF"><rect x="5" y="5" width="3" height="3" fill="#FDF4DF"/><rect x="10" y="5" width="3" height="3" fill="#FDF4DF"/><rect x="252" y="5" width="3" height="3" fill="#FDF4DF"/><rect x="257" y="5" width="3" height="3" fill="#FDF4DF"/><rect x="252" y="126" width="3" height="3" fill="#FDF4DF"/><rect x="257" y="126" width="3" height="3" fill="#FDF4DF"/><rect x="5" y="126" width="3" height="3" fill="#FDF4DF"/><rect x="10" y="126" width="3" height="3" fill="#FDF4DF"/></g></svg>
        </div>
        <ul class="st-card__list">
          <li><span><a href="https://kinetik-website.onrender.com/" target="_blank" rel="noopener">Kinetik HRM</a></span><span>I</span></li>
          <li><span><a href="https://github.com/yuvamk/JOB-AI-discovery" target="_blank" rel="noopener">JobSync AI</a></span><span>II</span></li>
          <li><span><a href="https://github.com/yuvamk/Divya-Spritula-app-" target="_blank" rel="noopener">Divya Super-App</a></span><span>III</span></li>
          <li><span><a href="https://farm-genius-alpha.vercel.app/" target="_blank" rel="noopener">FarmGenius</a></span><span>IV</span></li>
          <li><span><a href="https://github.com/yuvamk" target="_blank" rel="noopener">More on GitHub</a></span><span>V</span></li>
        </ul>
      </div>
      <div class="st-beam" aria-hidden="true"></div>

      <div class="st-fin"></div>   <!-- the footer: js/footer.js -->
    </div>
    <div class="st-trail" aria-hidden="true"></div>
    <canvas class="st-conc" aria-hidden="true"></canvas>`;

  const q = s => story.querySelector(s), qa = s => [...story.querySelectorAll(s)];
  const R = {
    stages: [blend.firstElementChild, story.querySelector('.st-stage:not(.st-stage--under)'), story.querySelector('.st-stage--under')],
    blend, tint: blend.querySelector('.st-tint'), bigs: [...blend.querySelectorAll('.st-big')], bigLines: [...blend.querySelectorAll('.st-big span')],
    sides: [...blend.querySelectorAll('.st-side')],
    red: q('.st-red'), mframe: q('.st-mframe'), rings: q('.st-rings'), ringEls: qa('.st-rings circle'), scrollL: q('.st-scroll--l'), scrollC: q('.st-scroll--c'),
    body: q('.st-body'), bodyPicA: q('.st-body__pic .a'), bodyPicB: q('.st-body__pic .b'), bodyTxt: q('.st-body__txt'), bodyBar: q('.st-body__bar'),
    giant: q('.st-giant'), divs: qa('.st-div'), cols: q('.st-cols'), colMoves: qa('.st-cmove'),
    lockup: q('.st-lockup:not(.st-lockup--tex)'), lockupTex: q('.st-lockup--tex'), lede: q('.st-lede'), labels: q('.st-labels'), labs: qa('.st-lab'), foot: q('.st-foot'),
    card: q('.st-card'), cardPanel: q('.st-card__panel'), cardSlash: q('.st-card__slash'), cardDeco: q('.st-card__deco'), cardDots: q('.st-card__dots'), cardText: qa('.st-card__title, .st-card__list, .st-card .st-brk'), cardList: qa('.st-card__list li'), beam: q('.st-beam'),
    fin: q('.st-fin'),
    trail: q('.st-trail'), conc: q('.st-conc'),
  };

  /* the card's picture per pose: [background-position, background-size] —
     crops of the one picture the file gives, until each pose has its own */
  /* the four poses: one halftone picture each (2x WebP, ~30 KB), loaded
     ahead so a wipe never waits for one */
  const POSES = [1, 2, 3, 4].map(n => `url("assets/img/body-pose-${n}.webp")`);
  [1, 2, 3, 4].forEach(n => { const im = new Image(); im.decoding = 'async'; im.src = `assets/img/body-pose-${n}.webp`; });

  /* PROCEDURAL CONCRETE for the Edition card, drawn once at the screen's
     own pixels: a fine grain, soft blotches and dark pores of mixed sizes.
     Multiplied over the card, it reads as the photo did, but stays sharp. */
  function drawConcrete(cv){
    const dpr = Math.min(1.15, window.devicePixelRatio || 1);
    const W = Math.ceil(innerWidth * dpr), H = Math.ceil(innerHeight * dpr);
    if (cv.width === W && cv.height === H) return;
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    const img = c.createImageData(W, H), d = img.data;
    for (let i = 0; i < d.length; i += 4){
      const v = 232 + (Math.random() - .5) * 34;
      d[i] = v; d[i + 1] = v * .985; d[i + 2] = v * .95; d[i + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    /* soft blotches */
    for (let k = 0; k < (W * H) / 25000; k++){
      const x = Math.random() * W, y = Math.random() * H, r = (40 + Math.random() * 160) * dpr;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(120,115,105,${(.06 + Math.random() * .1).toFixed(3)})`);
      g.addColorStop(1, 'rgba(120,115,105,0)');
      c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    /* pores: many tiny, a few bigger, slightly oval */
    const pores = (W * H) / (900 * dpr * dpr);
    for (let k = 0; k < pores; k++){
      const big = Math.random() < .025;
      const r = (big ? 1.2 + Math.random() * 1.8 : .35 + Math.random() * .9) * dpr;
      const x = Math.random() * W, y = Math.random() * H, sh = Math.random() * 60 + 90;
      c.fillStyle = `rgb(${sh},${sh * .97},${sh * .93})`;
      c.beginPath(); c.ellipse(x, y, r, r * (.6 + Math.random() * .6), Math.random() * Math.PI, 0, Math.PI * 2); c.fill();
    }
  }

  /* the progress bar: 65 segments, 1px wide every ~2.1px */
  const SEGS = 65;
  R.bodyBar.innerHTML = Array.from({ length: SEGS }, () => '<i></i>').join('');
  const barSegs = [...R.bodyBar.children];

  /* the cursor trail: nine masks, cream and red */
  const TRAIL = 9;
  const trailEls = Array.from({ length: TRAIL }, (_, i) => {
    const im = h('img');
    im.src = i % 3 === 1 ? 'assets/img/mask-1.png' : 'assets/img/mask-1-red.png';
    im.alt = '';
    R.trail.appendChild(im);
    return { el: im, x: 0, y: 0, s: 0.45 + ((i * 37) % 10) / 12 };
  });

  /* ---- mount ------------------------------------------------------------------ */
  function mount(){
    const main = document.querySelector('main');
    document.body.prepend(blend);
    blend.after(under);
    (main || document.body).appendChild(story);
    fit();
  }

  /* DESKTOP: the stage IS the window (no scaling). Figma's frames are laid
     out against the viewport, so every element is placed the site's way:
     X in % of the width (or centred / from the right), Y in px from the
     nearest edge — top-half things from the top, bottom-half from the
     bottom, things on the centre line from the centre.
     PHONE (Figma "Mobile", 375 wide): the stage is 375 wide scaled to the
     screen's width, and as tall as the screen is at that scale (Hs), so
     things the file pins to the bottom (812 - y) stay on the bottom of any
     phone. CSS places those with calc(100% - n). */
  const MQ = window.matchMedia('(max-width: 720px)');
  let S = 1, M = false, Hs = D.h;
  function fit(){
    const W = window.innerWidth, H = window.innerHeight;
    M = MQ.matches;
    let x = 0, y = 0;
    if (M){ S = W / 375; Hs = H / S; }
    else { S = 1; Hs = H; }
    R.stages.forEach(st => {
      st.style.transform = `translate(${x}px, ${y}px) scale(${S})`;
      st.style.width = M ? '' : W + 'px';
      st.style.height = Hs + 'px';
    });
    measureBig();
    if (R.lede) splitAll();
    if (R.conc) drawConcrete(R.conc);
    /* the rings, in the stage's units: desktop from the width (the file's
       906 / 372 of 1440), phone the file's 210 / 511 on the 375 frame */
    const w = M ? 375 : W, cy0 = Hs / 2;
    const RG = M
      ? [[187.5, cy0, 105], [187.5, cy0 + 150.5, 255.5], [187.5, cy0 - 150.5, 255.5]]
      : (() => {
          /* as the file: each big ring touches the top, the bottom and its
             side of the window; the small one sits between their inner
             edges (it touches both); never cut by the window */
          const r = Hs / 2;
          const rs = Math.max((4 * r - w) / 2, 186 * Hs / 900);
          return [[w / 2, cy0, rs], [r, cy0, r], [w - r, cy0, r]];
        })();
    R.rings.setAttribute('width', w); R.rings.setAttribute('height', Hs);
    R.ringEls.forEach((c, i) => {
      const [x, y, r] = RG[i];
      c.setAttribute('cx', x.toFixed(1)); c.setAttribute('cy', y.toFixed(1)); c.setAttribute('r', (r - .5).toFixed(1));
      /* each draws from its top, the big ones from where they cross the small one */
      c.setAttribute('transform', `rotate(${i === 0 ? -90 : i === 1 ? 0 : 180} ${x.toFixed(1)} ${y.toFixed(1)})`);
    });
    /* RESPIRATION spans the width: its size is solved from a measure */
    const g = R.giant.firstElementChild;
    R.giant.style.setProperty('--giant-fs', '100px');
    const gw = g.getBoundingClientRect().width / S;
    if (gw > 0) R.giant.style.setProperty('--giant-fs', ((M ? 365 : W - 10) / gw * 100).toFixed(2) + 'px');
  }
  /* the big type's line positions, for the per-line blur by height */
  let bigH = 0, lineTops = [], bigFs = 100;
  let bigLag = null, lastOff = null, lastW = 0, lastH = 0;   /* the big type's lag behind the hero (px), per window size */
  let ledeH = 0, cardH = 0;
  function measureBig(){
    const b = R.bigs[0];
    bigFs = parseFloat(getComputedStyle(b).fontSize) || 100;
    /* the blend layer is display:none while the type is off screen, and
       a hidden block measures 0: show it for the measure */
    const bd = R.blend.style.display; R.blend.style.display = '';
    const tf = b.style.transform; b.style.transform = 'none';
    bigH = b.offsetHeight;
    lineTops = R.bigLines.slice(0, 12).map(l => l.offsetTop + l.offsetHeight / 2);
    b.style.transform = tf;
    R.blend.style.display = bd;
    bigLag = null;
  }
  if (document.fonts) document.fonts.ready.then(() => fit());
  MQ.addEventListener ? MQ.addEventListener('change', fit) : MQ.addListener(fit);
  window.addEventListener('resize', fit);

  /* ---- pointer, for the trail and the card picture's drift ----------------- */
  let px = window.innerWidth / 2, py = window.innerHeight / 2, nx = 0, ny = 0;
  window.addEventListener('pointermove', e => {
    px = e.clientX; py = e.clientY;
    nx = px / window.innerWidth * 2 - 1; ny = py / window.innerHeight * 2 - 1;
  }, { passive: true });

  /* ---- THE LIQUID REVEAL for the other titles ---------------------------------
     The hero headline's reveal, for titles that sit on a ground that is
     not black (the red section) or are pictures (the lockup, the footer
     word): an SVG "goo" filter does the same two steps on the alpha alone —
     blur, then a hard threshold at half — so it works on any ground. t is
     the title's own 0..1, from the scroll. */
  const gooSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  gooSvg.setAttribute('width', '0'); gooSvg.setAttribute('height', '0');
  gooSvg.setAttribute('aria-hidden', 'true');
  gooSvg.style.position = 'absolute';
  document.body.appendChild(gooSvg);
  function makeGoo(el, opts = {}){
    const id = 'nf-goo-' + Math.random().toString(36).slice(2, 8);
    gooSvg.insertAdjacentHTML('beforeend', `<filter id="${id}" x="-20%" y="-40%" width="140%" height="180%" color-interpolation-filters="sRGB">
      <feGaussianBlur in="SourceGraphic" stdDeviation="0"/>
      <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0"/></filter>`);
    const f = gooSvg.lastElementChild;
    return { el, blur: f.firstElementChild, mat: f.lastElementChild, id, size: opts.size || 60, last: -1 };
  }
  const alt = () => window.REVEALS && window.REVEALS.on();
  function goo(g, t){
    t = clamp01(t);
    /* another style chosen in the console (js/reveals.js) */
    if (alt()){
      g.last = -1;
      g.el.style.removeProperty('--goo-sx');
      g.el.style.filter = t <= 0 ? '' : window.REVEALS.fx(g.el, t, g.size);
      return;
    }
    const q = Math.round(t * 200) / 200;
    if (q === g.last) return; g.last = q;
    if (q >= 1){ g.el.style.filter = ''; g.el.style.removeProperty('--goo-sx'); return; }
    const left = 1 - eo(q);
    const b = .12 * g.size * Math.pow(left, 1.15);
    const k = 1 + 23 * smooth01(q / .2);                   // soft smudge first, then solid ink
    g.blur.setAttribute('stdDeviation', b.toFixed(2));
    g.mat.setAttribute('values', `1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${k.toFixed(2)} ${(-(k - 1) / 2).toFixed(3)}`);
    g.el.style.filter = `url(#${g.id})`;
    g.el.style.setProperty('--goo-sx', (1 - .07 * left).toFixed(4));
  }
  /* the goo's two numbers for t, without touching the element's filter */
  function gooSet(g, t){
    const q = Math.round(clamp01(t) * 200) / 200;
    if (q === g.lastSet) return; g.lastSet = q;
    const left = 1 - eo(q);
    const k = 1 + 23 * smooth01(q / .2);
    g.blur.setAttribute('stdDeviation', (.12 * g.size * Math.pow(left, 1.15)).toFixed(2));
    g.mat.setAttribute('values', `1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${k.toFixed(2)} ${(-(k - 1) / 2).toFixed(3)}`);
  }
  const lineGoo = [];
  /* WHEN a title reveals is the scroll's call; HOW FAST is the hero's: once
     the page reaches a title its reveal plays on the clock at the hero
     headline's own pace (0.8s a row, rows 0.32s apart), with no wait. Scroll
     back above it and it resets, so it plays again next time. */
  const REVEAL = { dur: 0.8, gap: 0.32 };
  const trig = () => ({ t0: null });
  /* IN AND OUT: a reveal is a clock that runs forward while its title is
     on and BACKWARD when it goes off, so the out is the same animation
     played in reverse. tr.max = the in's length; tr.v = where it is. */
  let DT = 0;
  function revealT(tr, on){
    tr.v = Math.min(tr.max || 2, Math.max(0, (tr.v || 0) + (on ? DT : -DT)));
    return tr.v > 0 ? tr.v : -1;
  }
  const T = { big: trig(), lockup: trig(), cardTitle: trig() };
  T.big.max = 11 * REVEAL.gap / 2 + REVEAL.dur / 2 + .3;
  T.lockup.max = T.cardTitle.max = REVEAL.dur;
  const live = tr => (tr.v || 0) > 0;          // still showing (or still playing out)

  /* ---- BODY TEXT: line-by-line masked reveal --------------------------------
     After the reference (studiodialect.com): the paragraph is cut into its
     real lines; each line sits in its own clipping box and rises into it
     from below (100% -> 0), expo.out, 0.9s a line, lines 0.08s apart. The
     scroll decides when; the clock how fast. Scroll back above it and it
     resets. */
  const LINES = { dur: 1.2, stagger: 0.12, ease: eo };   /* js/lines.js's numbers: power3.out, seen */
  function splitLines(el){
    const text = el.dataset.text || el.textContent.trim();
    el.dataset.text = text;
    el.innerHTML = text.split(/\s+/).map(w => `<span class="lw">${w}</span>`).join(' ');
    const words = [...el.querySelectorAll('.lw')];
    const rows = [];
    let top = null;
    words.forEach(w => {
      const t = w.offsetTop;
      if (top === null || Math.abs(t - top) > 2){ rows.push([]); top = t; }
      rows[rows.length - 1].push(w.textContent);
    });
    el.innerHTML = rows.map(r => `<span class="lm"><span class="li">${r.join(' ')}</span></span>`).join('');
    return { el, lines: [...el.querySelectorAll('.li')], t0: null, last: -2 }   /* (-2: the first frame always sets the lines' hidden start: with -1 they showed as they were until the reveal began) */;
  }
  function linesReveal(L, on){
    if (!L) return;
    const total = LINES.dur + LINES.stagger * L.lines.length;
    /* forward while on, backward while off: the out is the in reversed
       (the last line drops first) */
    L.v = Math.min(total, Math.max(0, (L.v || 0) + (on ? DT : -DT)));
    const t = L.v > 0 ? L.v : -1;
    const key = t < 0 ? -1 : Math.min(t, total + .1);
    if (key === L.last) return;
    L.last = key;
    L.lines.forEach((ln, i) => {
      const k = t < 0 ? 0 : LINES.ease(clamp01((t - i * LINES.stagger) / LINES.dur));
      ln.style.transform = k >= 1 ? '' : `translate3d(0, ${((1 - k) * 150).toFixed(2)}%, 0)`;
    });
  }
  const TX = {};
  function splitAll(){
    TX.lede = splitLines(R.lede);
    TX.body = splitLines(R.bodyTxt);
  }

  const G = {
    lockup: makeGoo(R.lockup, { size: 70 }),
    cardTitle: makeGoo(q('.st-card__title'), { size: 32 }),
  };

  /* ---- the frame --------------------------------------------------------------- */
  /* style writes only when a value changes: most elements sit still most
     of the time, and a write per element per frame is a style recalc per
     frame for nothing */
  const css = (el, k, v) => { if (el.style[k] !== v) el.style[k] = v; };
  /* OUT BEFORE GONE: a block that holds body text (js/lines.js) drives its
     lines from its own target — fully shown = in, anything less = out —
     and stays fully visible until the lines have played out; only then
     does its own fade / hide apply. So every text's out is seen. */
  const hold = (el, o) => {
    if (el === R.labels || el === R.fin || el === R.stages[1]) return o;   /* their texts are driven by the inner blocks */
    const L = window.LINES && window.LINES.within(el);
    if (!L || !L.length) return o;
    const on = o > .98;
    L.forEach(x => window.LINES.drive(x, on));
    return !on && L.some(x => x.v > 0) ? 1 : o;
  };
  const set = (el, o, tf, extra) => {
    o = hold(el, o);
    css(el, 'opacity', o.toFixed(3));
    css(el, 'visibility', o > 0.001 ? 'visible' : 'hidden');
    if (tf != null && o > 0.001) css(el, 'transform', tf);
    if (extra && o > 0.001) for (const k in extra) css(el, k, extra[k]);
  };

  let last = 0, t0 = performance.now(), lastP = -1, lastFrame = 0;
  let tpx = 0, tpy = 0;
  const heroTitle = document.querySelector('.hero .title');
  const LK = { r: 0 };   /* the lockup's rise, held while the body text is still out */
  let heroOut = false;
  function frame(now){
    requestAnimationFrame(frame);
    const app = window.__app;
    if (!app || !CONFIG.on){ return; }
    /* P is the scroll; the big type runs on it directly. Everything after
       it was laid out on the old 3D clock, where the fabric layers took
       p 2.6-5.8; with no 3D that stretch is cut out, so the later stages
       read p = P + GAP (the card follows the type straight away). */
    const P = toUi(app.S.p), p = P + CONFIG.gap, t = (now - t0) / 1000;
    if (document.hidden) return;
    const idle = now - (window.__nfActivity || 0) > 240 && Math.abs(p - lastP) < 1e-5;
    if (idle && lastFrame && now - lastFrame < 33) return;
    lastFrame = now;
    if (lastW !== innerWidth || lastH !== innerHeight){ lastW = innerWidth; lastH = innerHeight; bigLag = null; }
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now;
    DT = dt;
    /* NO OVERLAPS: one thing leaves before the next arrives in its place.
       The end: the "/" blurs (15.6-16.0), then it and the header leave
       (16.0-16.2), then the footer comes (from 16.25). */
    root.classList.toggle('is-finale', p > 16.2);
    const navO = (1 - sioB(seg(16.0, 16.2, p))).toFixed(3);
    if (root.style.getPropertyValue('--nav-o') !== navO) root.style.setProperty('--nav-o', navO);
    root.classList.toggle('is-red', p > 10.1 && p < 16.35);
    /* the concrete texture and the grain: only while RESPIRATION is up */
    /* the whole red section, as on every big title (the Edition card's concrete) */
    const texO = band(10.0, 10.4, 15.1, 15.3, p);
    if (R.red.style.getPropertyValue('--tex') !== texO.toFixed(3)) R.red.style.setProperty('--tex', texO.toFixed(3));
    if (texO > 0){
      R.red.style.setProperty('--tpx', tpx.toFixed(1) + 'px');
      R.red.style.setProperty('--tpy', (-(p - 10.5) * 160 + tpy).toFixed(1) + 'px');
    }

    /* TEXTURE PARALLAX: the concrete moves at half the speed of the thing
       it sits in, and drifts a little with the pointer */
    const sm = 1 - Math.exp(-dt * 6);
    tpx += (nx * 14 - tpx) * sm; tpy += (ny * 14 - tpy) * sm;
    if (heroTitle){
      const heroUp = clamp01(P) * innerHeight;              // the hero moves up by this
      heroTitle.style.setProperty('--tpx', (tpx).toFixed(1) + 'px');
      heroTitle.style.setProperty('--tpy', (heroUp * .5 + tpy).toFixed(1) + 'px');
    }
    /* 1. the huge type -----------------------------------------------------------
       All scroll, no clock: each line rises in from below as the page leaves
       the hero, then the whole block scrolls up through the screen. A line
       is sharp near the top and blurs the lower it sits, as in the file. */
    /* ONE MOVE, AS A PAGE SCROLLS: the block comes up from below while the
       hero leaves (P 0 -> 1, where it reaches the file's place), and keeps
       going up at the same speed until it has left the top. No easing, no
       fade, so it never jumps or stops. */
    const bigTop = M ? 35 : -14;
    /* NO OVERLAP WITH THE HERO: on short or narrow screens the headline sits
       lower than the big type's first line would arrive; the block then
       follows it at a fixed distance (a constant lag, so still linear) */
    if (bigLag == null && heroTitle){
      const first = R.bigs[0].firstElementChild;
      const tb0 = heroTitle.getBoundingClientRect().bottom + clamp01(P) * innerHeight;
      const ty = new DOMMatrixReadOnly(getComputedStyle(R.bigs[0]).transform).m42;   /* what is applied now */
      const lt0 = first.getBoundingClientRect().top - ty;
      /* the type's first line comes in at the bottom only once the hero's
         headline has left the top: one block, then the other, never both */
      bigLag = Math.max(0, tb0 + 8 - lt0);
    }
    /* the type keeps scrolling through the dive (the raw scroll, not the
       held one): the dive starts while it is still on screen and the type
       goes on up and away over the mask's x-ray */
    const Pb = app.S.p;
    /* THE HEADLINE GOES AS IT CAME: on its way off the top it dissolves out
       (the site's reveal, run backwards), from when its foot is in the top
       half of the screen to when it has left */
    if (heroTitle && window.REVEALS){
      const lv = Pb > .02 && Pb < 1.05 ? clamp01(heroTitle.getBoundingClientRect().bottom / (Hs * .5)) : 1;
      if (lv < 1){ heroTitle.style.filter = window.REVEALS.fx(heroTitle, lv, 120); heroOut = true; }
      else if (heroOut){ heroTitle.style.filter = ''; window.REVEALS.clear(heroTitle); heroOut = false; }
    }
    const off = (1 - Pb) * Hs + (bigLag || 0);
    lastOff = off;
    const bigBottom = bigTop + off + bigH;                 // the block's last line, on screen
    /* THE DIVE: the 3D's x-ray dive into the fabric and back out to the
       skeleton plays between the big type and the card, while the screen
       holds no UI: from the moment the type's last line has left the top
       (bigBottom = 0) the page's UI stands still for CONFIG.dive of scroll.
       P there is (bigTop + lag + height) / Hs past 1. */
    /* the dive starts while the type is still in the middle of the screen:
       its last line at CONFIG.diveAt of the height */
    if (bigH > 0) HOLD.at = 1 + (bigTop + (bigLag || 0) + bigH) / Hs;
    const bigO = Pb > 0.001 && bigBottom > 0.5 ? 1 : 0;
    R.bigs.forEach(b => set(b, bigO, `translate3d(0, ${off.toFixed(1)}px, 0)`));
    /* OVER THE TYPE: the type is lightened into the 3D, so the brighter one
       wins — the mask read as under it. With the engine's checker on the mask
       (Figma), its light cells win over the type and its dark cells let the
       type through: the mask is over the type, seen through like a screen */
    const nf = window.__nf3d;
    if (nf && nf.P && nf.P.post){
      /* the skeleton's poses (engine 6.3+, not the footer) wear the same checker as the mask (Figma) */
      const skel = nf.S && nf.S.p > 6.3 && !(window.NF_HOST && NF_HOST.finale);
      const want = bigO || skel ? CHECKER.on : ((window.NOISE3D && window.NOISE3D.config.dither) || 0);
      CHECKER.v += (want - CHECKER.v) * .12;
      if (Math.abs(CHECKER.v - want) < .004) CHECKER.v = want;
      nf.P.post.dither = CHECKER.v;
      if (bigO || skel) nf.P.post.checkCell = CHECKER.cell;
      /* the type goes UNDER the canvas, which sees through where the 3D is
         dark (tools/patch-3d.py, U.lumAlpha): the mask covers the type */
      const uk = bigO ? CHECKER.v / CHECKER.on : 0;   /* (the skeleton's checker does not put the type under)*/
      /* and while the mask flies from the hero to the big type it is OVER the
         hero's content too: the canvas goes above the page, seeing through
         where it is dark */
      /* (in the hero too: the viewer's stripes are UNDER the mask, not over it) */
      const flying = !M && Pb < 1.02;
      root.classList.toggle('gl-over', flying);
      if (nf.U && nf.U.lumAlpha) nf.U.lumAlpha.value = uk > .02 || flying ? 1 : 0;
      root.classList.toggle('type-under', uk > .02);
      if (uk > .02) underBlur(nf);
    }
    if (bigO > 0){
      R.bigs[1].style.setProperty('--tpx', tpx.toFixed(1) + 'px');
      R.bigs[1].style.setProperty('--tpy', (-off * .5 + tpy).toFixed(1) + 'px');
    }
    set(R.tint, bigO);
    /* the hero's liquid reveal, on the scroll: the lines on screen arrive
       one after another as blurred smudges, the ink goes solid (contrast),
       the blur shrinks to crisp letters. Then the threshold lets go and
       each line takes its blur by height, as in the file. */
    const bt = revealT(T.big, P > 0.25);              // s since the reveal began
    /* the big type reveals twice as fast as the hero, every one of its lines */
    const BD = REVEAL.dur / 2, BG = REVEAL.gap / 2;
    const total = 11 * BG + BD;
    /* THE GOO IS PER LINE, NOT ON THE BLOCK: a line that is still arriving
       gets its own goo filter (blur + threshold, as the hero), and the blur
       by height is added AFTER it, so the threshold never sharpens the lower
       lines: they are soft from the first frame and stay soft. */
    R.bigs[0].style.setProperty('--goo-k', '1');
    const fs = bigFs;
    if (bigO > 0) R.bigLines.forEach((ln, j) => {
      const i = j % 12, tex = j >= 12;
      const y = bigTop + off + (lineTops[i] || 0);
      if (y < -fs || y > Hs + fs){ css(ln, 'visibility', 'hidden'); return; }
      css(ln, 'visibility', 'visible');
      const rp = bt < 0 ? 0 : clamp01((bt - i * BG) / BD);   // this line's reveal
      const left = 1 - eo(rp);
      /* the blur: each line keeps the blur of its place in the resting
         layout (sharp at the top, soft below, as the file), and as the page
         scrolls on every line blurs MORE — none ever sharpens on the way up */
      const yRest = bigTop + (lineTops[i] || 0);
      /* sharp across the top half, softening below it (less than before:
         the upper lines read clearly over the mask) */
      const low = clamp01((yRest - Hs * .45) / (Hs * .6));
      const out = clamp01((Pb - 1) / 1.4);
      const hb = (Math.round((low * 8 + out * 10) * 2) / 2).toFixed(1);
      let f = `blur(${hb}px)`;
      if (!tex && alt()){
        const x = rp >= 1 ? window.REVEALS.fx(ln, 1, fs) : rp > 0 ? window.REVEALS.fx(ln, rp, fs) : '';
        if (x) f = `${x} ${f}`;
      } else if (!tex && rp > 0 && rp < 1){
        const g = lineGoo[i] || (lineGoo[i] = makeGoo(ln, { size: fs }));
        gooSet(g, rp);
        f = `url(#${g.id}) ${f}`;
      }
      /* THE CURL: near the top a line rolls over, as the About ticket's
         paper does — onto a cylinder at the top edge, turning away from
         the eye and fading as it goes over, so no line just vanishes */
      let tf = `scaleX(${(1 - .07 * left).toFixed(4)})`, curlO = 1;
      const C = Hs * CONFIG.curlAt;
      if (y < C){
        const r = fs * 1.1, ang = Math.min((C - y) / r, 1.75);
        const yy = C - r * Math.sin(ang), z = r * (1 - Math.cos(ang));
        tf = `perspective(${(fs * 9).toFixed(0)}px) translate3d(0, ${(yy - y).toFixed(1)}px, ${(-z).toFixed(1)}px) rotateX(${(ang * 57.2958).toFixed(2)}deg) ` + tf;
        curlO = 1 - smooth01(ang / 1.75);
      }
      css(ln, 'transform', tf);
      css(ln, 'filter', f);
      const o = (rp > 0 ? smooth01(rp / .1) : 0) * (1 - low * .5) * curlO;
      css(ln, 'opacity', (tex ? o * .4 * (rp >= 1 ? 1 : 0) : o).toFixed(2));
    });
    /* the blend layer costs a full-screen composite: off when it holds nothing */
    css(R.blend, 'display', bigO > 0 ? '' : 'none');
    /* the hero's live grain stays on over the big type, as the file's frame
       lays it (difference, 30%); elsewhere in the 3D it is off */
    root.classList.toggle('is-bigtype', bigO > 0.001);
    /* the frame and its side labels stay as long as the type is on screen:
       in as it arrives, out only as its last lines leave the top */
    const frameO = sioB(clamp01((Hs * .55 - (bigTop + off)) / (Hs * .2)))   /* tied to the type: in once its first line is up the screen, and on the way back up gone before it leaves (never over the hero) */ * (Pb < 1 ? 1 : clamp01((bigBottom - Hs * .15) / (Hs * .35)));
    R.sides.forEach(s => set(s, M ? 0 : frameO));
    /* phone: the type's frame, four corner ticks and two side tees */
    set(R.mframe, frameO);

    /* 2. fabric and skeleton: SCROLL ------------------------------------------ */
    set(R.scrollL, 0);
    /* not in the dive (the filter has no text of its own for now) */
    const inDive = app.S.p > HOLD.at - CONFIG.diveAt && app.S.p < HOLD.at + HOLD.len;
    set(R.scrollC, inDive ? 0 : band(5.6, 6.2, 9.3, 9.6, p));

    /* 3. skeleton card ---------------------------------------------------------- */
    /* the card and its rings come up right under the type, at the same
       speed, and stop at the file's place (centred) */
    const cardRest = Hs / 2 - 70;
    /* THE NEXT BLOCK: the card enters at the bottom edge only once the big
       type has left the top (its own screen, as in the file), then rides
       up at the same speed to its place */
    /* (on the page's own clock: the type's place without the dive) */
    const bigBottomUi = bigTop + (1 - P) * Hs + (bigLag || 0) + bigH;
    /* it does not slide in: it stands at its place and DISSOLVES in on the
       scroll (the site's dissolve) once the type has left the top, over
       half a screen of scroll; back out the same way when scrolled back */
    const cardY = 0;
    const cardIn = clamp01((-bigBottomUi - Hs * .1) / (Hs * .5));
    /* it stays, with its last line, while the red section comes up over it */
    const bo = (cardIn > 0 ? 1 : 0) * (p < 10.35 ? 1 : 0);
    linesReveal(TX.body, bo > 0 && cardIn > .6);
    /* the rings stay put and draw themselves (trim path) once the type has
       left the screen, so they never cross the words: one ring after the
       other over the next 60% of a screen of scroll */
    const draw = clamp01(-bigBottomUi / (Hs * .6));
    set(R.rings, draw > 0 ? bo : 0);
    R.ringEls.forEach((c, i) => {
      const d = eio(draw);   /* all three together, one ease */
      css(c, 'strokeDashoffset', (1 - d).toFixed(4));
    });
    set(R.body, bo, `translate3d(0, ${cardY.toFixed(1)}px, 0)`);
    css(R.body, 'filter', bo > 0 && cardIn < 1 && window.REVEALS ? window.REVEALS.fx(R.body, cardIn, 141) : '');
    if (cardIn >= 1 && window.REVEALS && R.body.dataset.rvxOrigin) window.REVEALS.clear(R.body);
    if (bo > 0){
      /* the poses change by a wipe: the next picture comes up from the
         bottom edge inside the frame while both drift (parallax), all on
         the scroll. x 0..3 runs through the four poses. */
      const x = clamp01((p - 7.7) / 1.8) * 3;   /* the poses run once the card has settled */
      const k = Math.min(2, Math.floor(x)), f = x - k;
      const w = x >= 3 ? 1 : f;   /* the wipe runs with the scroll, no hold, no snap */
      const kk = x >= 3 ? 3 : k;
      const txt = CONFIG.poses[w > .5 ? Math.min(3, kk + (x >= 3 ? 0 : 1)) : kk];
      if (R.bodyTxt.dataset.text !== txt){ R.bodyTxt.dataset.text = txt; TX.body = splitLines(R.bodyTxt); }
      const drift = (nx * 3).toFixed(2) + 'px';
      const A = R.bodyPicA, B = R.bodyPicB;
      css(A, 'backgroundImage', POSES[x >= 3 ? 3 : k]);
      css(B, 'backgroundImage', POSES[Math.min(3, k + 1)]);
      /* the outgoing picture drifts up less than its own overscan, so the
         frame never shows its white edge; the last pose rests still */
      css(A, 'transform', x >= 3 ? `translate(${drift}, 0px) scale(1.06)` : `translate(${drift}, ${(-w * 6).toFixed(1)}px) scale(${(1.06 + w * .06).toFixed(3)})`);
      css(B, 'transform', `translate(${drift}, ${((1 - w) * 40).toFixed(1)}px) scale(${(1.18 - w * .12).toFixed(3)})`);
      css(B, 'clipPath', x >= 3 ? 'inset(100% 0 0 0)' : `inset(${((1 - w) * 100).toFixed(2)}% 0 0 0)`);
      const on = Math.round(clamp01((p - 7.7) / 1.8) * SEGS);   /* from zero */
      barSegs.forEach((s, i) => s.classList.toggle('on', i < on));
    }

    /* 4. the red section ------------------------------------------------------ */
    const redIn = seg(9.5, 10.3, p), redOut = seg(15.26, 15.3, p);   /* gone under the panel, before its black goes (15.32) */
    css(R.red, 'transform', `translateY(${((1 - redIn) * 100).toFixed(2)}%)`);
    css(R.red, 'opacity', (1 - redOut).toFixed(3));
    css(R.red, 'visibility', redIn > 0 && redOut < 1 ? 'visible' : 'hidden');
    /* the engine can rest while the red covers the screen, and the
       finale's mask comes back to the viewer's own spot */
    if (window.NF_HOST){
      NF_HOST.covered = p > 10.31 && p < 15.32;
      NF_HOST.noSkull = p > 15.4;
      NF_HOST.finale = p > 15.4;
    }

    /* OXYGEN lockup, as the file's frames step it (12217:7011 -> 7285):
       rises from the bottom big (x1.927), shrinks in place and lifts a
       little (339 -> 280), then goes to the top with the body text.
       Phone: its small size is 136 x 94 (the file's 135 x 94 at 5). */
    const L = M
      ? { start: Hs - 70, big: Math.round(Hs * .3), mid: Math.round(Hs * .3) - 50, top: 5, bigH: 186, ledeTop: 104 }
      : { start: Hs - 165, big: Hs / 2 - 111, mid: Hs / 2 - 170, top: 43, bigH: 227, ledeTop: 164 };
    /* one beat after another; positions are LINEAR in the scroll, like a
       page: no ease in the mapping, so nothing speeds up or pulls (the
       scroll itself is what is smoothed):
       rise from below 9.9-11.0, shrink 11.3-12.0, go to the top 12.0-12.9 */
    const up = seg(9.9, 11.0, p), shrink = seg(11.3, 12.0, p), rise = seg(12.0, 12.9, p);
    const lkScale = mix(1.927, 1, shrink);
    /* OUT AS IN: on the way back the body text goes first; the lockup holds at
       the top until the text has wholly gone, then follows the scroll again
       (eased to where the scroll has got to, no jump) */
    const ledeOn = TX.lede && TX.lede.v > 0;
    LK.r = ledeOn ? Math.max(LK.r, rise) : LK.r + (rise - LK.r) * (1 - Math.exp(-dt * 9));
    if (!ledeOn && Math.abs(LK.r - rise) < .002) LK.r = rise;
    const lkTop = mix(mix(mix(L.start, L.big, up), L.mid, shrink), L.top, LK.r);
    set(R.lockup, p > 15.2 ? 0 : p < 10.0 ? (live(T.lockup) ? 1 : 0) : (p < 14.3 ? 1 : (live(T.lockup) ? 1 : 0)), `translate(-50%, 0) translateY(${lkTop.toFixed(1)}px) scale(${lkScale.toFixed(4)}) scaleX(var(--goo-sx, 1))`);
    /* its texture: the Edition card's concrete, multiplied over the letters
       (clipped to the lockup's shape), riding with it */
    goo(G.lockup, revealT(T.lockup, p > 9.95 && p < 14.3) / REVEAL.dur);
    /* the texture is there from the first frame of the reveal (as the
       hero's type): it rides on top of the letters with the same dissolve */
    if (R.lockupTex){
      set(R.lockupTex, +(R.lockup.style.opacity || 0) > 0 ? 1 : 0, R.lockup.style.transform);
      if (R.lockupTex.style.filter !== R.lockup.style.filter) R.lockupTex.style.filter = R.lockup.style.filter;
      R.lockupTex.style.setProperty('--lk-s', lkScale.toFixed(3));   /* the spots at their screen size, as everywhere */
    }

    /* giant blurred RESPIRATION: the full width, already stretched tall,
       rises from under the bottom edge behind the lockup and goes on up */
    /* full size from its first frame: it covers the screen at once and only
       drifts up a little (no rise from below, so it never seems to grow) */
    const gY = mix(-Hs * .02, -Hs * .14, seg(10.5, 12.3, p));
    /* (its blur is fixed in css: only the transform moves, so the blurred
       word is drawn once and slid, never re-blurred while scrolling) */
    set(R.giant, band(10.5, 10.9, 11.8, 12.3, p), `translate3d(0, ${gY.toFixed(1)}px, 0) scaleY(2.6)`);

    /* body text */
    /* the body text waits until the lockup has settled at the top, then
       scrolls up from below the screen into its place, the card riding
       44px under it (linear with the scroll, as a page) */
    const ledeIn = seg(12.9, 13.2, p);   /* 1. the body text comes up to the lockup (nothing else meanwhile) */
    /* desktop: it does not travel up the page: it is already in its place and
       comes in there by its own reveal (Figma) */
    const ledeShift = M ? (1 - ledeIn) * (Hs + 20 - L.ledeTop) : 0;
    const ledeTop = L.ledeTop + ledeShift;
    set(R.lede, p < 15.2 && ((p > 12.9 && p < 14.3) || (TX.lede && TX.lede.v > 0)) ? 1 : 0, `translate(-50%, 0) translateY(${ledeTop.toFixed(1)}px)`);
    /* (in after the lockup is at the top; on the way back it goes first, before the lockup moves: as in, so out) */
    linesReveal(TX.lede, p > 13.05 && p < 14.3);
    /* the Edition card sits 44px under the body text, as in the file (lede
       164 + its height 32, card 240); the label row keeps its place to the
       card (330 = card + 90) */
    if (!ledeH) ledeH = R.lede.offsetHeight;
    const edRest = L.ledeTop + (ledeH || 32) + 44;
    const CARD_BELOW = 235;   /* 240 -> 475: under the labels' row (330), as in the file */

    /* dividers, labels, word columns, footer */
    /* the labels come in with the card, then leave by scrolling up with the
       page (the word columns' speed), not by fading — gone before the
       columns fill the screen, as in the file's frames */
    const midO = p > 12.9 ? 1 : 0;              /* they ride in with the card */
    const labUp = Math.max(0, p - 13.45) / 1.05 * CONFIG.columnsTravel;
    R.divs.forEach(d => set(d, band(12.5, 12.9, 15.0, 15.4, p)));
    set(R.labels, 1);
    const move = 0;   /* one row, as they arrive; then they scroll away */
    R.labs.forEach(l => {
      const k = l.dataset.k;
      const keep = k === 'status';                 // BREATHING STATUS stays into the trail frame
      const o = midO;
      /* desktop: all on one row at 330, then CLASS/STATE go up to 161 and
         LAYER/TERRAIN to 264. Phone: three on a row at 235, CLASS and STATE
         on the bottom (812 - 31); no move. */
      const y = M ? (k === 'class' || k === 'state' ? Hs - 31 : 235)
        : (edRest - 240 + ledeShift) + (k === 'class' || k === 'state' ? mix(330, 161, move) : k === 'layer' || k === 'terrain' ? mix(330, 264, move) : 330);
      /* (desktop: the row sits on the card, which is centred, so it is
         placed from the centre line too) */
      /* ONE SPEED, NO STOP: they come up with the page and keep going at the
         columns' speed (no settle between arriving and leaving) */
      const vLab = CONFIG.columnsTravel / 1.05;
      let yy, oo = o;
      if (M) yy = y - labUp;
      else {
        /* 2. ONCE THE TEXT HAS ARRIVED the row of five comes in (rising a
           little into its place, 330); 3. the card comes up over its middle
           (BREATHING STATUS stays where it is, under the card); 4. then the
           row leaves upwards with the page: CLASS and STATE first, LAYER and
           TERRAIN a beat later (Figma) */
        const labIn = sm01(seg(13.2, 13.45, p));
        const go = k === 'class' || k === 'state' ? 13.85 : k === 'layer' || k === 'terrain' ? 14.05 : Infinity;
        yy = 330 + (1 - labIn) * 70 - Math.max(0, p - go) * vLab;
        oo = labIn * (keep ? 1 - seg(14.45, 14.55, p) : 1);
      }
      set(l, yy < -40 || yy > Hs ? 0 : oo, `translate3d(0, ${yy.toFixed(1)}px, 0)`);
      /* the centre label rises into the lockup's column: it slips under an
         edge just below the body text instead of running over the lockup */
    });
    /* the word columns scroll with the page, sharp near the top and
       blurring the lower a line sits */
    /* the columns fill the whole height from their first frame and keep
       scrolling until the opening card has covered the screen */
    set(R.cols, M ? band(13.55, 13.85, 15.28, 15.3, p) : band(13.75, 14.05, 15.28, 15.3, p));   /* desktop: once the card goes on up (Figma) */   /* gone only once the card covers the screen */
    if (R.cols.style.visibility === 'visible'){
      const cy = (M ? -40 : 60) - (p - (M ? 13.55 : 13.75)) / 1.05 * CONFIG.columnsTravel;   /* same speed as before, for longer */
      R.colMoves.forEach(c => css(c, 'transform', `translate3d(0, ${cy.toFixed(1)}px, 0)`));
    }
    set(R.foot, band(13.55, 13.85, 14.3, 14.6, p));

    /* the Edition card: slides up, settles, then expands through its "/" */
    const cIn = seg(12.55, 13.45, p);
    goo(G.cardTitle, revealT(T.cardTitle, (M ? p > 13.05 : p > 13.55) && p < 14.5) / REVEAL.dur);
    const grow = seg(14.5, 15.3, p);
    /* a layer of its own while it slides in (cheap moves); none while it
       grows, so it is re-drawn sharp at every size */
    css(R.card, 'willChange', grow > 0 ? 'auto' : 'transform');
    /* it grows until its black panel fills the window (the file's 9.6x, more
       on a window too big for that), and drifts to the window's centre */
    const W = window.innerWidth;
    /* its biggest: the "/" (93 tall in the card) as tall as the window less
       41px top and bottom, so it never reaches the header */
    const gMax = Math.max(1, (Hs - 82) / 93);
    const gs = Math.pow(gMax, grow);
    /* desktop: the card stops UNDER the label row (Figma: lockup 43, body text
       164, the labels at 330, the card's top at 475), not right under the text */
    /* desktop: 3. once the row is in, the card comes up from below to its first
       stop under the row (475), then on up over the row's middle (240,
       covering BREATHING STATUS), where it stays until it opens (Figma) */
    const cardTop0 = M ? mix(Hs, Math.min(311, Hs - 501), cIn)
      : mix(mix(Hs + 20, edRest + CARD_BELOW, sm01(seg(13.45, 13.7, p))), edRest, sm01(seg(13.75, 14.05, p)));
    const cardTop = cardTop0 + (Hs / 2 - (cardTop0 + 210)) * grow;
    /* desktop: the card's "/" stays as the beam the mask is seen through
       (Figma footer); everything else on the card has gone by then */
    const beamOn = !M && has3d();
    set(R.card, M ? band(12.55, 12.8, 16.0, 16.2, p) : (p > 13.45 && cardTop < Hs ? (beamOn ? 1 : 1 - seg(16.0, 16.2, p)) : 0), `translateY(${cardTop.toFixed(1)}px) scale(${gs.toFixed(4)})`);

    /* opening, all on the scroll: the dots and icons go first; then the
       card and the panel's black thin out, so the ground shows round the
       "/", whose edges blur more and more (it becomes the beam) */
    css(R.cardDeco, 'opacity', (1 - seg(14.5, 14.75, p)).toFixed(3));
    css(R.cardDots, 'opacity', (1 - seg(14.5, 14.75, p)).toFixed(3));
    R.cardText.forEach(e => css(e, 'opacity', hold(e, 1 - seg(14.5, 14.7, p)).toFixed(3)));
    /* then a moment that holds: black ground, the "/" crisp (15.3-15.6);
       only after that, on the scroll, the "/" blurs (15.6-16.3) */
    /* round the panel the ground goes black: the card's cream and the red
       fade out as it reaches full size */
    /* the cream goes the moment the panel covers the screen (15.3): the panel's
       black goes transparent right after (15.32, the beam), and cream still
       there showed as a flash of light over the whole screen */
    const cardO = (1 - seg(15.26, 15.3, p)).toFixed(3);
    css(R.card, 'backgroundColor', `rgba(253,244,223,${cardO})`);
    if (R.card.style.getPropertyValue('--card-o') !== cardO) R.card.style.setProperty('--card-o', cardO);
    /* the concrete: a screen-space layer clipped to the card, so its grain
       never grows or pixelates while the card scales up */
    if (R.card.style.visibility === 'visible' && +cardO > 0){
      const r = R.card.getBoundingClientRect();
      css(R.conc, 'display', 'block');
      css(R.conc, 'clipPath', `inset(${Math.max(0, r.top).toFixed(1)}px ${Math.max(0, innerWidth - r.right).toFixed(1)}px ${Math.max(0, innerHeight - r.bottom).toFixed(1)}px ${Math.max(0, r.left).toFixed(1)}px)`);
      css(R.conc, 'opacity', (+cardO * (+R.card.style.opacity || 1)).toFixed(3));
    } else css(R.conc, 'display', 'none');
    const soft = sio(seg(15.6, 16.0, p));
    css(R.cardSlash, 'filter', soft > 0.001 ? `blur(${(soft * 5).toFixed(2)}px)` : 'none');
    set(R.beam, 0);
    beam(p, soft, beamOn);

    /* the finale: the footer (js/footer.js) comes in on the scroll */
    const fin = seg(16.2, 16.8, p);   /* 16.8: the page's last stop */
    set(R.fin, fin > 0 ? 1 : 0);
    if (window.FOOTER) window.FOOTER.show(fin);

    /* the cursor trail */
    const trailO = CONFIG.trail && !M ? band(13.8, 14.1, 14.6, 14.9, p) : 0;
    set(R.trail, trailO);
    if (trailO > 0){
      let tx = px, ty = py;
      trailEls.forEach((m, i) => {
        const f = 1 - Math.exp(-dt * (14 - i * 1.3));
        m.x += (tx - m.x) * f; m.y += (ty - m.y) * f;
        const s = m.s * S;
        m.el.style.transform = `translate(${(m.x - 40 * s).toFixed(1)}px, ${(m.y - 30 * s + i * 4 * S).toFixed(1)}px) scale(${s.toFixed(3)})`;
        m.el.style.opacity = (1 - i / TRAIL * 0.7).toFixed(3);
        tx = m.x; ty = m.y;
      });
    } else trailEls.forEach(m => { m.x = px; m.y = py; });

    lastP = p;
  }

  /* ---- THE BEAM: the mask seen through the "/" (Figma footer) -----------------
     Once the card has opened (15.45 on) the panel's black goes, the "/"
     keeps its cream only at its top (a gradient mask), and the 3D canvas
     is masked to the same "/" — blurred as the "/" is — so the mask turning
     in behind shows only inside the beam, cream above it. */
  const has3d = () => root.classList.contains('has-3d');
  const SL = { x: 103, y: 21, w: 58, h: 93, pad: 12, vw: 265, vh: 134 };   // the "/" in the panel's viewBox
  const slashPath = 'M116.182 114H103V92.7429L147.818 37.4743V21H161V42.2571L116.182 97.5257V114Z';
  const slashSvg = {};
  function slashUrl(blur){
    const k = Math.round(blur * 2) / 2;
    if (!slashSvg[k]){
      const vb = `${SL.x - SL.pad} ${SL.y - SL.pad} ${SL.w + SL.pad * 2} ${SL.h + SL.pad * 2}`;
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='${vb}' preserveAspectRatio='none'><filter id='b' x='-50%' y='-50%' width='200%' height='200%'><feGaussianBlur stdDeviation='${k}'/></filter><path filter='url(#b)' d='${slashPath}'/></svg>`;
      slashSvg[k] = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    }
    return slashSvg[k];
  }
  let glEl = null, beamWas = false;
  function beam(p, soft, on){
    glEl = glEl || document.getElementById('gl');
    const t = on ? seg(15.45, 16.3, p) : 0;
    const live = on && p > 15.32;
    css(R.cardPanel, 'backgroundColor', live ? 'transparent' : '');
    /* the cream stays at the top of the "/" and gives way to the mask below */
    const keep = (1 - sioB(t)).toFixed(3);
    css(R.cardSlash, 'webkitMaskImage', live ? `linear-gradient(to bottom, #000 26%, rgba(0,0,0,${keep}) 46%)` : '');
    css(R.cardSlash, 'maskImage', live ? `linear-gradient(to bottom, #000 26%, rgba(0,0,0,${keep}) 46%)` : '');
    if (!glEl) return;
    if (!live){
      if (beamWas){ ['maskImage', 'webkitMaskImage', 'maskSize', 'webkitMaskSize', 'maskPosition', 'webkitMaskPosition', 'maskRepeat', 'webkitMaskRepeat', 'maskComposite', 'webkitMaskComposite'].forEach(k => glEl.style[k] = ''); beamWas = false; }
      return;
    }
    beamWas = true;
    const r = R.cardSlash.getBoundingClientRect();
    const x = r.left + r.width * (SL.x - SL.pad) / SL.vw, y = r.top + r.height * (SL.y - SL.pad) / SL.vh;
    const w = r.width * (SL.w + SL.pad * 2) / SL.vw, h = r.height * (SL.h + SL.pad * 2) / SL.vh;
    /* the mask shows from the "/"'s upper third down, under the cream */
    const img = `${slashUrl(Math.max(.5, soft * 2))}, linear-gradient(to bottom, transparent 24%, #000 42%)`;
    const size = `${w.toFixed(1)}px ${h.toFixed(1)}px, ${w.toFixed(1)}px ${h.toFixed(1)}px`;
    const pos = `${x.toFixed(1)}px ${y.toFixed(1)}px, ${x.toFixed(1)}px ${y.toFixed(1)}px`;
    css(glEl, 'webkitMaskImage', img); css(glEl, 'maskImage', img);
    css(glEl, 'webkitMaskSize', size); css(glEl, 'maskSize', size);
    css(glEl, 'webkitMaskPosition', pos); css(glEl, 'maskPosition', pos);
    css(glEl, 'webkitMaskRepeat', 'no-repeat'); css(glEl, 'maskRepeat', 'no-repeat');
    css(glEl, 'webkitMaskComposite', 'source-in'); css(glEl, 'maskComposite', 'intersect');
  }

  /* ---- the 3D's place on the page's scroll ----------------------------------
     HOLD: where the dive goes into the scroll (raw p) and how long it is.
     Only with the 3D up; without it the page scrolls as before. */
  const HOLD = { at: Infinity };
  Object.defineProperty(HOLD, 'len', { get: () => root.classList.contains('has-3d') ? CONFIG.dive : 0 });
  function toUi(v){
    if (v <= HOLD.at) return v;
    return v >= HOLD.at + HOLD.len ? v - HOLD.len : HOLD.at;
  }
  /* The moment of the 3D for a raw scroll value v. The engine's own
     chapters: 0 hero · 1 mask full screen · 2.5 / 3.5 / 4.5 fabric layers
     · 6.5 + n skeleton pose n (the card's four poses are the first four).
       phone p -1..0  the hero's two screens: the hero (0)
       0 -> 1        the hero scrolls away, the mask goes full screen
       1 -> dive     the big type scrolls up over the full-screen mask
       dive          x-ray, into the fabric, its layers, out to the skeleton
       card          the skeleton; its pose follows the card's picture
       red section   resting (not drawn while the red covers the screen)
       finale        behind the "/" the mask turns in, no skull */
  /* THE DIVE (engine v30): the mask opens into the FILTER (2.5 whole,
     3.5 open, 4.5 exploded — the air and its particles running through it,
     its labels), then the camera pulls back and goes on to the skeleton
     (6.5). Each filter state HOLDS for a stretch of scroll, so it can be
     read; the moves between are eased. DIVE_KEYS: [share of the dive's
     scroll, engine p] — flat pairs are the holds. */
  /* THE WAY OUT OF THE FILTER (not the build's iris): the camera pulls back
     and the filter goes small on the black (4.5 -> 5.4, .73 -> .9), the
     screen washes to the skeleton's light ground meanwhile (WASH.up), and
     under it the 3D cuts to the skeleton (6.5); the light then dissolves
     away (the site's dissolve, red edge) and the skeleton is there. */
  const DIVE_KEYS = [[0, 1], [.28, 2.5], [.34, 2.5], [.46, 3.5], [.53, 3.5], [.65, 4.5], [.71, 4.5], [.88, 5.4], [.8801, 6.5], [1, 6.5]];   /* 1 -> 2.5 in ONE move (no stop at 2.0): the mask comes into the camera and on through, slowly */
  const WASH = { up: [.82, .88], off: [.88, .96] };   /* the light rises as we fly into the layer, then simply fades off the skeleton (no dissolve) */
  const sm01 = t => t * t * (3 - 2 * t);
  function diveMap(u){
    u = clamp01(u);
    for (let i = 1; i < DIVE_KEYS.length; i++){
      const [a, pa] = DIVE_KEYS[i - 1], [b, pb] = DIVE_KEYS[i];
      if (u <= b) return pa + (pb - pa) * sm01((u - a) / (b - a || 1));
    }
    return 6.5;
  }
  /* the scroll's stops inside the dive (raw p): the middle of each hold */
  /* where the dive is (0..1) on the raw scroll; -1 outside it */
  function diveU(v){
    if (!isFinite(HOLD.at) || !HOLD.len) return -1;
    const d0 = HOLD.at - CONFIG.diveAt, span = HOLD.at + HOLD.len - d0;
    return v < d0 || v > d0 + span ? -1 : (v - d0) / span;
  }
  /* THE WASH: a low-resolution canvas over the 3D (under the UI). Up: an
     even light ground fading in. Off: the site's dissolve — a fixed blotchy
     noise field thresholded, a red band on the edge. Drawn only while it
     changes; a few hundred thousand pixel writes at most, ~1 ms. */
  const wash = (() => {
    const cv = document.createElement('canvas');
    cv.className = 'st-wash'; cv.setAttribute('aria-hidden', 'true');
    const gl = document.getElementById('gl');
    (gl && gl.parentNode ? gl.parentNode.insertBefore(cv, gl.nextSibling) : document.body.appendChild(cv));
    const g = cv.getContext('2d');
    const GW = 560, GH = 350;
    cv.width = GW; cv.height = GH;
    const img = g.createImageData(GW, GH);
    /* the noise: a few octaves of value noise, blotches of several sizes */
    const N = new Float32Array(GW * GH);
    const hsh = (x, y, s) => { const h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); };
    const vn = (x, y, s) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      const a = hsh(ix, iy, s), b = hsh(ix + 1, iy, s), c = hsh(ix, iy + 1, s), d = hsh(ix + 1, iy + 1, s); return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy; };
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) N[y * GW + x] = vn(x / 40, y / 40, 1) * .55 + vn(x / 17, y / 17, 2) * .3 + vn(x / 7, y / 7, 3) * .15;
    const BG = [236, 231, 222], RED = [255, 20, 20];
    let lastKey = '';
    function draw(up, off){
      const key = up.toFixed(3) + '|' + off.toFixed(3);
      if (key === lastKey) return; lastKey = key;
      cv.style.display = up > 0 && off < 1 ? 'block' : 'none';
      if (!(up > 0 && off < 1)) return;
      /* the light: an even ground, in and then out (no dissolve) */
      g.clearRect(0, 0, GW, GH); g.globalAlpha = up * (1 - off * off * (3 - 2 * off)); g.fillStyle = `rgb(${BG})`; g.fillRect(0, 0, GW, GH); g.globalAlpha = 1;
      if (true) return;
      const thr = off * 1.15, d = img.data;
      for (let i = 0, j = 0; i < N.length; i++, j += 4){
        const n = N[i];
        if (n < thr - .006){ d[j + 3] = 0; continue; }
        const c = n < thr + .035 ? RED : BG;
        d[j] = c[0]; d[j + 1] = c[1]; d[j + 2] = c[2]; d[j + 3] = n < thr ? 255 * (1 - (thr - n) / .006) : 255;   /* a one-pixel soft edge */
      }
      g.putImageData(img, 0, 0);
    }
    return { draw };
  })();
  function diveStops(){
    if (!isFinite(HOLD.at) || !HOLD.len) return [];
    const d0 = HOLD.at - CONFIG.diveAt, span = HOLD.at + HOLD.len - d0;
    return [[.28, .34], [.46, .53], [.65, .71]].map(([a, b]) => d0 + span * (a + b) / 2);
  }
  function sceneP(v){
    if (v <= 0) return 0;
    if (v <= 1) return 1 - Math.pow(1 - v, 1.7);   /* the mask comes close a little sooner */
    /* the dive starts while the type is still on screen (its last line at
       CONFIG.diveAt of the height), and runs to the hold's end; the page's
       own timeline is not moved */
    const d0 = HOLD.at - CONFIG.diveAt;
    if (v <= d0) return 1;
    if (v < HOLD.at + HOLD.len) return diveMap((v - d0) / (HOLD.at + HOLD.len - d0));
    const p = toUi(v) + CONFIG.gap;
    /* the card's four poses are the engine's 0, 2, 3, 4 (v30 has a fifth,
       "Look back" at 1, which the card has no picture for: the turn from the
       first pose to the second passes through it) */
    if (p < 15.45){ const x = clamp01((p - 7.7) / 1.8) * 3, CARD_POSE = [0, 2, 3, 4], i = Math.min(2, Math.floor(x)); return 6.5 + CARD_POSE[i] + (CARD_POSE[i + 1] - CARD_POSE[i]) * (x - i); }
    /* the finale (the footer): the skeleton on its light ground, standing, seen through the "/" (as on Contact) */
    return 8.5;
  }

  function start(){
    mount();
    if (window.FOOTER) window.FOOTER.mount(R.fin);
    requestAnimationFrame(frame);
  }

  window.STORY = { config: CONFIG, apply(){}, sceneP, toUi, hold: HOLD, diveStops };
  /* the wash follows the raw scroll, every frame (cheap when nothing changes) */
  (function washTick(){
    requestAnimationFrame(washTick);
    const app = window.__app; if (!app || !app.S || !root.classList.contains('has-3d')) return wash.draw(0, 0);
    const u = diveU(app.S.p);
    if (u < 0) return wash.draw(0, 0);
    const up = sm01(clamp01((u - WASH.up[0]) / (WASH.up[1] - WASH.up[0])));
    const off = clamp01((u - WASH.off[0]) / (WASH.off[1] - WASH.off[0]));
    wash.draw(up, off);
  })();
  /* INTO THE FILTER: as the filter's disc fills the screen the screen goes
     fully dark — we are inside it — and opens again on the stream of
     particles; in the stream the lens splits their colours (chromatic
     aberration, the engine's post.ca) as it does the clean air's teal lines,
     so they are not flat. On the engine's own clock (its p). */
  const INTO = window.INTO = { dark: [1.3, 1.7, 1.92, 2.2], ca: [1.75, 1.95, 2.2, 2.42], caBoost: 3.2, blurBoost: .8,
    /* the stream flies 1.5x as we come to the filter's first view, and back to its pace as we scroll on */
    flow: [1.7, 1.9, 2.45, 2.7], flowBoost: .5,
    /* the dust round the filter floats: how far (scene units) and how slow (s per sway) */
    drift: .18, driftT: 7,
    /* the skeleton's poses: the engine's own vignette colours (cool blue, warm red), its light behind */
    skelLook: { glow: 0, bloom: 0 } };   /* (a hair of the light behind: the engine then draws its cover of the figure, which keeps the checker to the figure)   /* (no glow: the look is the vignette layer below, .st-skelvig) */
  let flowBase = null;
  const DUSTW = [];
  const dark = h('div', 'st-into'); dark.setAttribute('aria-hidden', 'true');
  const skelVig = h('div', 'st-skelvig'); skelVig.setAttribute('aria-hidden', 'true');
  /* THE FILTER'S LEGEND (Figma 15947:606): four tiles along the bottom, one per
     kind of particle, each its colour; their stripes drift slowly left to
     right; nothing to click. In while the filter is on screen. */
  const LEGEND = [['#01be5a', 'Clean air', 'O2'], ['#ff0000', 'Dust', 'Odours'], ['#e0622a', 'Fine particles MP2', 'Pollen'], ['#fdf4df', 'VOC gases', 'PM2']];
  const legend = h('div', 'st-legend', LEGEND.map(([c, a, b]) =>
    `<div class="st-legend__t" style="--lc:${c}"><i class="st-legend__d"></i><span class="t">${a}</span><span class="t st-legend__r">${b}</span></div>`).join(''));
  legend.setAttribute('aria-hidden', 'true');
  INTO.legend = [2.25, 2.5, 5.15, 5.4];
  let caBase = null, blurBase = null;
  (function intoTick(){
    requestAnimationFrame(intoTick);
    const nf = window.__nf3d;
    if (!nf || !nf.S || !root.classList.contains('has-3d')){ dark.style.opacity = '0'; legend.style.visibility = 'hidden'; return; }
    if (!dark.isConnected){ document.body.appendChild(dark); document.body.appendChild(legend); }
    const e = nf.S.p, band = (b, x) => sm01(clamp01((x - b[0]) / (b[1] - b[0]))) * (1 - sm01(clamp01((x - b[2]) / (b[3] - b[2]))));
    const d = band(INTO.dark, e).toFixed(3);
    const lg = (diveU(window.__app.S.p) >= 0 ? band(INTO.legend, e) : 0).toFixed(3);
    if (legend.style.opacity !== lg){ legend.style.opacity = lg; legend.style.visibility = +lg > 0 ? 'visible' : 'hidden'; }
    if (dark.style.opacity !== d) dark.style.opacity = d;
    if (nf.P && nf.P.post){
      if (caBase == null){ caBase = nf.P.post.ca; blurBase = nf.P.post.blur; }
      const k = band(INTO.ca, e);
      nf.P.post.ca = caBase * (1 + INTO.caBoost * k);
      nf.P.post.blur = blurBase * (1 + INTO.blurBoost * k);
    }
    /* THE SKELETON'S LIGHT (Figma): the engine's own x-ray look there — its
       light behind the figure and its glow (off elsewhere), so the blue and
       red sides of its vignette show; the checker only on the figure */
    if (nf.P && nf.P.post){
      const sk = e > 6.3 && !(window.NF_HOST && NF_HOST.finale) ? sm01(clamp01((e - 6.3) / .2)) : 0;
      const V = INTO.skelLook;
      nf.P.post.backGlow = V.glow * sk;
      nf.P.post.ring = 1 - sk; if (nf.P.xray) nf.P.xray.ring = .6 * (1 - sk);   /* no lens ring (the hard ellipse) there */
      nf.P.post.bloom = V.bloom * sk;
      if (nf.U && nf.U.ditherObj) nf.U.ditherObj.value = 0;   /* the checker over the whole picture, as before (a figure-only one did not follow the figure) */
      /* the vignette over the 3D there: dark sides, a blue and a red gradient */
      if (!skelVig.isConnected) dark.before(skelVig);
      const so = sk.toFixed(3);
      if (skelVig.style.opacity !== so) skelVig.style.opacity = so;
    }
    if (nf.P && nf.P.filter){
      if (flowBase == null) flowBase = nf.P.filter.flowSpeed;
      nf.P.filter.flowSpeed = flowBase * (1 + INTO.flowBoost * band(INTO.flow, e)) * ((window.PARTS && PARTS.speed) || 1);   /* (the particle look's own pace, js/particles.js) */
    }
    /* the dust: each speck sways slowly about its own place (in the filter's chapters only) */
    const D = window.__nfDust;
    if (D && e > 1.4 && e < 5.8){
      const n = D.pos.length / 3, t = performance.now() / 1000 * Math.PI * 2 / INTO.driftT, A = INTO.drift;
      if (!DUSTW.length) for (let i = 0; i < n; i++) DUSTW.push(Math.random() * 6.28, .6 + Math.random() * .8, Math.random() * 6.28);
      for (let i = 0; i < n; i++){
        const ph = DUSTW[i * 3], w = DUSTW[i * 3 + 1], ph2 = DUSTW[i * 3 + 2];
        D.pos[i * 3] = D.base[i * 3] + Math.sin(t * w + ph) * A;
        D.pos[i * 3 + 1] = D.base[i * 3 + 1] + Math.sin(t * w * .8 + ph2) * A + Math.sin(t * .3 * w + ph) * A * .6;
        D.pos[i * 3 + 2] = D.base[i * 3 + 2] + Math.cos(t * w * .7 + ph2) * A;
      }
      D.geo.attributes.position.needsUpdate = true;
    }
  })();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
