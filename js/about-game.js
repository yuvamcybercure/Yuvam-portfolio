/* ==========================================================================
   about-game.js — the OXYGEN DELIVERY FRAMEWORK (About page, after the
   ticket), from the Figma frames 12387:41069 ... 12463:43117.

   THE SELECT SCREEN (page clock p ~11.2): three routes come down from the
   top — 1 green, 2 cream, 3 red. Hovering one lights it and dims the rest;
   clicking its circle enters that level.

   A LEVEL: the camera rides the route ("you"); the wheel / a finger moves
   you along it, the pointer tilts the view (parallax: the concrete ground
   moves less than the route and the sites). Six sites (?) sit beside the
   route; three of them hold a module, picked at random each time. Click a
   site: a GREEN card (a module is found: what it does) or a RED card
   (information missing). OKAY closes it; a found site reads COMPLETE.
   Three modules close the level; it reads DONE on the select screen.
     level 1  green ground, black hatched route, round sites
     level 2  cream ground, black hatched vertical route, square sites
     level 3  red ground, white hatched route, round sites
   The minimap (top left) shows the whole route, the sites, and YOU.
   When all three levels are done, the checklist's first line is ticked;
   the second (a secret mouse animation) comes later.
   ========================================================================== */
(function(){
  'use strict';
  const sec = document.querySelector('.gm');
  if (!sec) return;
  const root = document.documentElement;
  const clamp01 = v => Math.min(1, Math.max(0, v));
  const seg = (a, b, p) => clamp01((p - a) / (b - a));
  const sm = t => t * t * (3 - 2 * t);
  const ge = n => (window.gsap && gsap.parseEase(n)) || null;
  const eio = ge('power3.inOut') || (t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const eo = ge('power3.out') || (t => 1 - Math.pow(1 - t, 3));
  const css = (el, k, v) => { if (el.style[k] !== v) el.style[k] = v; };

  const COL = { green: '#00c05a', cream: '#fdf4df', red: '#ff1414', black: '#000' };
  /* the concrete on a black ground: barely there, as the Figma frame's
     texture (its marks reach ~12/255 on #000); the strongest pores ~18 */
  const BLACK_TEX = .2;   /* raised: at .075 it did not show on screens at all */
  const LV = [
    { n: 1, accent: '#000', bg: COL.green, tex: ['multiply', .45], line: '#000', hatch: true, shape: 'circle', ink: '#000', minimap: '#000' },
    { n: 2, accent: '#000', bg: '#fbf1dd', tex: ['multiply', .6], line: '#1b1b1b', hatch: true, shape: 'square', ink: '#000', minimap: '#000' },
    { n: 3, accent: COL.cream, bg: '#ff1414', tex: ['multiply', .45], line: COL.cream, hatch: true, shape: 'circle', ink: COL.cream, minimap: COL.cream },
  ];
  /* nine modules, three per level, each its own text (in the order they are found) */
  const LINKS = [
    'https://kinetik-website.onrender.com/',
    'https://github.com/yuvamk/JOB-AI-discovery',
    'https://farm-genius-alpha.vercel.app/',
  ];
  const INFO = [
    /* level 1 */
    'Kinetik HRM scales to 1M+ lines of TypeScript across web and mobile attendance workflows.',
    'Geofenced selfie and GPS attendance cut location discrepancies by more than 90%.',
    'Sub-100ms Socket.io chat keeps teams connected in real time.',
    /* level 2 */
    'JobSync AI reduces sourcing effort by over 80% with automated candidate discovery.',
    'AI ranking matches roles to profiles faster than manual shortlisting.',
    'A full-stack workflow carries a role from discovery through outreach.',
    /* level 3 */
    'FarmGenius uses GPT-4 Vision to diagnose crop issues from a leaf photo.',
    'Farmers get practical treatment guidance in seconds, in the field.',
    'Built with React, Node and a vision pipeline for real-world field use.',
  ];

  /* ---- markup ------------------------------------------------------------------ */
  const diamonds = () => LV.map((l, i) => `<i class="gm-dia gm-dia--${i}"></i>`).join('');
  sec.innerHTML = `
    <canvas class="gm-cv"></canvas>
    <div class="gm-ui">
      <ul class="gm-check">
        <li class="gm-check__a"><i class="gm-box"></i><span data-lines class="gm-t gm-sel">Open ${diamonds()} the 3 project notes</span><span data-lines class="gm-t gm-lvl">Find <b class="gm-q">?</b> the 3 project notes</span></li>
        <li class="gm-check__b"><i class="gm-box"></i><span data-lines class="gm-t gm-sel">Reveal a project link</span><span data-lines class="gm-t gm-lvl">Reveal <b class="gm-minus">−</b> a note</span></li>
      </ul>
      <div class="gm-title gm-sel" aria-hidden="true">
        <span class="gm-title__l gm-title__l1"><b class="gm-tx">Kinetik</b><i class="gm-ic gm-ic--red"><img src="assets/img/mask-2.png" alt=""></i></span>
        <span class="gm-title__l gm-title__l2"><i class="gm-ic gm-ic--green"><img src="assets/img/mask-3.png" alt=""></i><b class="gm-tx">JobSync</b></span>
        <span class="gm-title__l gm-title__l3"><b class="gm-tx">FarmGenius</b><i class="gm-ic gm-ic--cream"><img src="assets/img/mask-1-active.png" alt=""></i></span>
      </div>
      <div class="gm-mini gm-lvl"><canvas></canvas></div>
      <div class="gm-br"><span class="gm-br__d">${diamonds()}</span><span data-lines class="gm-t">Project notes</span><button class="gm-back gm-lvl" type="button"><i>×</i><span data-lines class="gm-t">Go back</span></button></div>
      <div class="gm-cards"></div>
      <div class="gm-trail" aria-hidden="true"></div>
      <div class="gm-tip" aria-hidden="true"><span class="gm-t">Click to read</span></div>
    </div>`;
  const q = s => sec.querySelector(s), qa = s => [...sec.querySelectorAll(s)];
  const cv = q('.gm-cv'), cx = cv.getContext('2d');
  const mini = q('.gm-mini canvas'), mx = mini.getContext('2d');
  const cards = q('.gm-cards');

  /* ---- state ----------------------------------------------------------------------- */
  const S = {
    mode: 'select',            // select | level
    level: -1,
    hover: -1,                 // the route under the pointer on the select screen
    done: [false, false, false],
    s: 0, sT: 0,               // where you are on the route (world px), and where you are headed
    sites: [], found: 0,
    card: null,                // the open card
    fade: 0,                   // 0 select, 1 level (the crossfade between them)
    px: .5, py: .5, ppx: .5, ppy: .5,
    active: false,
    hv: [1, 1, 1],             // how lit each route is (eased toward the hover)
    draw: 1,                   // the routes' trim path on the scroll, 0..1 (stagger inside)
  };
  /* THE WAY IN (page clock): the routes draw themselves from the top, one
     after another; their nodes pop as the line reaches them; then the title
     rises line by line and the labels come in. The game is live at the end. */
  const INTRO = { draw: [10.65, 11.5], stagger: .12, title: [11.35, 11.75], ui: [11.5, 11.8] };
  /* THE WAY OUT, on to the footer (js/footer.js): the title and labels
     dissolve, the routes un-draw (the way in, reversed), then the footer */
  /* the way out mirrors the way in, at the same pace: the title and labels
     dissolve, the routes un-draw (0.8 of scroll, as they drew), and only then
     the footer comes, at its own pace — each step seen */
  const OUTRO = { ui: [11.85, 12.05], title: [11.85, 12.15], draw: [12.05, 12.85], slash: [12.8, 13.1], blur: [13.1, 13.45], footer: [13.2, 13.7] };

  /* ---- the routes (world px) ----------------------------------------------------------
     Straight lines with at most one soft bend, and long lead-in / lead-out
     runs: the camera only travels the middle (PLAY), so a route never starts
     or ends on screen — it reads as endless. */
  function route(pts, rad = 520){
    const out = [];
    for (let i = 0; i < pts.length; i++){
      const p = pts[i];
      if (i === 0 || i === pts.length - 1){ out.push(p); continue; }
      const a = pts[i - 1], b = pts[i + 1];
      const ua = [a[0] - p[0], a[1] - p[1]], ub = [b[0] - p[0], b[1] - p[1]];
      const la = Math.hypot(...ua), lb = Math.hypot(...ub);
      ua[0] /= la; ua[1] /= la; ub[0] /= lb; ub[1] /= lb;
      const p1 = [p[0] + ua[0] * rad, p[1] + ua[1] * rad], p2 = [p[0] + ub[0] * rad, p[1] + ub[1] * rad];
      for (let k = 0; k <= 32; k++){
        const t = k / 32, u = 1 - t;   /* quadratic through the corner: a smooth bend, no wobble */
        out.push([u * u * p1[0] + 2 * u * t * p[0] + t * t * p2[0], u * u * p1[1] + 2 * u * t * p[1] + t * t * p2[1]]);
      }
    }
    const len = [0];
    for (let i = 1; i < out.length; i++) len.push(len[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
    return { pts: out, len, total: len[len.length - 1] };
  }
  /* ONE WORLD for the select screen and the levels: the select screen is
     this world seen from far away (design px x WS = world px, the design
     point DC at the origin), so choosing a line is just the camera flying
     down to it and on along it — no cut. */
  const WS = 5.2, DC = [720, 440];
  const LEAD = 6000, RUN = 18600;                      /* off-screen run before / the playable stretch (3x) */
  const DIAG = [Math.cos(33.5 * Math.PI / 180), Math.sin(33.5 * Math.PI / 180)];
  const FAR = 80000, LANE = 23 * WS;
  const ROUTES = [
    route([[-LANE, -LEAD], [-LANE, 0], [-LANE - DIAG[0] * FAR, DIAG[1] * FAR]], 80 * WS),
    route([[0, -LEAD], [0, FAR]]),
    route([[LANE, -LEAD], [LANE, 0], [LANE + DIAG[0] * FAR, DIAG[1] * FAR]], 80 * WS),
  ];
  /* each node sits on its route where the design has it; play starts there */
  const NODE_Y = [(582 - DC[1]) * WS, (651 - DC[1]) * WS, (582 - DC[1]) * WS];
  const NODE_S = ROUTES.map((R, i) => { let s = LEAD; while (s < R.total && at(R, s).y < NODE_Y[i]) s += 2; return s; });
  const PLAY = NODE_S.map(s => [s, s + RUN]);
  const clampS = (li, s) => Math.max(PLAY[li][0], Math.min(PLAY[li][1], s));
  function at(R, s){
    s = Math.max(0, Math.min(R.total, s));
    let lo = 0, hi = R.len.length - 1;
    while (hi - lo > 1){ const m = (lo + hi) >> 1; if (R.len[m] < s) lo = m; else hi = m; }
    const t = (s - R.len[lo]) / (R.len[hi] - R.len[lo] || 1);
    const a = R.pts[lo], b = R.pts[hi];
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    return { x: a[0] + dx * t, y: a[1] + dy * t, tx: dx / d, ty: dy / d };
  }

  /* six sites along a route, alternating sides; three hold modules (random) */
  function makeSites(li){
    const R = ROUTES[li], out = [];
    for (let i = 0; i < 6; i++){
      const s = PLAY[li][0] + RUN * (.1 + i * .16);
      const p = at(R, s), side = i % 2 ? 1 : -1, off = 190 + (i * 53) % 90;
      out.push({ s, x: p.x - p.ty * off * side, y: p.y + p.tx * off * side, module: false, state: 'idle' });
    }
    const idx = [0, 1, 2, 3, 4, 5].sort(() => Math.random() - .5).slice(0, 3);
    idx.forEach(i => { out[i].module = true; });
    return out;
  }

  /* ---- canvas size -------------------------------------------------------------------- */
  const DPR = Math.min(1.15, window.devicePixelRatio || 1);
  let W = 0, H = 0, K = 1;
  function fit(){
    W = innerWidth; H = innerHeight; K = Math.min(W / 1440, H / 900);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    mini.width = mini.height = Math.round(161 * DPR); mini.style.width = mini.style.height = '161px';
  }
  window.addEventListener('resize', fit); fit();

  /* hatch patterns for the striped routes: stripes only, no fill — the
     route's band clips them. Drawn at 4x and anchored to the world, so the
     stripes travel with the route instead of swimming under it. */
  const HT = 16, HR = 4;                       /* stripe period (world px), tile resolution */
  function hatch(color, w = 5){
    const n = HT * HR, c = document.createElement('canvas'); c.width = c.height = n;
    const g = c.getContext('2d');
    g.strokeStyle = color; g.lineWidth = w * HR; g.lineCap = 'square';
    for (const o of [-n, 0, n]){ g.beginPath(); g.moveTo(o, n); g.lineTo(o + n, 0); g.stroke(); }
    return cx.createPattern(c, 'repeat');
  }
  const PAT = {
    l1: hatch('#000', 5.5), l2: hatch('#000', 5.5), l3: hatch('#fdf4df', 5.5),
    dim1: hatch('rgba(0,0,0,.28)', 4), dim2: hatch('rgba(0,0,0,.28)', 4), dim3: hatch('rgba(253,244,223,.5)', 4),
  };
  /* pin a pattern to world (0,0) at the camera's scale */
  function pin(pat, c, n){
    const [x0, y0] = toScreen(c, 0, 0);
    /* the stripes cross every route at the red route's angle: level 1's
       route is level 3's mirrored, level 2's runs straight down */
    const m = new DOMMatrix().translate(x0, y0).scale(c.z / HR);
    if (n === 1) m.scaleSelf(-1, 1); else if (n === 2) m.rotateSelf(56.5);
    pat.setTransform(m);
    return pat;
  }

  /* ---- the select screen's routes (design px 1440 x 900) -------------------------------- */
  function selPath(i){
    /* 0 green: down from the top, bending down-left through node 1; 2 red mirrored */
    const m = i === 2 ? -1 : 1, X = x => i === 2 ? 1440 - x : x;
    if (i === 1) return [[720, -20], [720, 940]];
    return [[X(697), -20], [X(697), 360], ['q', X(697), 440, X(610), 497], [X(-60), 940]];
  }
  const NODES = NODE_S.map((sn, i) => { const p = at(ROUTES[i], sn); return [p.x / WS + DC[0], p.y / WS + DC[1]]; });
  const SELCOL = [COL.green, COL.cream, COL.red];

  /* the select screen's look of a route: its colour, lit or dimmed */
  const DIM = 'rgba(253,244,223,.06)';
  /* only the stretch around the camera is drawn (canvas strokes break on
     coordinates tens of thousands of px away) */
  function routePath(R, c, sc, sEnd = Infinity){
    const span = (W + H) / c.z * 1.2;
    const s0 = Math.max(0, sc - span), s1 = Math.min(R.total, sc + span, sEnd);
    cx.beginPath();
    if (s1 <= s0) return false;
    const step = Math.max(2, 3 / c.z);                      /* ~3 screen px: a smooth curve */
    for (let s = s0, k = 0; ; s += step, k++){
      const q = at(R, Math.min(s, s1)), [x, y] = toScreen(c, q.x, q.y);
      k ? cx.lineTo(x, y) : cx.moveTo(x, y);
      if (s >= s1) break;
    }
    return true;
  }
  /* where a route crosses a world height (they all run downwards) */
  function sAtY(R, y){
    let lo = 0, hi = R.total;
    for (let k = 0; k < 40; k++){ const m = (lo + hi) / 2; if (at(R, m).y < y) lo = m; else hi = m; }
    return lo;
  }
  /* how far each route is drawn (world s): from the screen's top edge down
     to its bottom edge, eased, the three a beat apart */
  function trimEnd(i, c){
    const d = S.draw;
    if (d >= 1) return Infinity;
    const k = clamp01((d * (1 + 2 * INTRO.stagger) - [1, 0, 2].indexOf(i) * INTRO.stagger));
    if (k <= 0) return -Infinity;
    const R = ROUTES[i];
    const yTop = c.y + (-H / 2 - c.py) / c.z, yBot = c.y + (H / 2 - c.py) / c.z;
    const a = sAtY(R, yTop - 40), b = sAtY(R, yBot + 40);
    return a + (b - a) * eio(k);
  }
  function selHit(mxp, myp){
    const ox = (W - 1440 * K) / 2, oy = (H - 900 * K) / 2;
    const x = (mxp - ox) / K, y = (myp - oy) / K;
    for (let i = 0; i < 3; i++) if (Math.hypot(x - NODES[i][0], y - NODES[i][1]) < 52) return i;
    /* near a route counts as hovering it */
    if (Math.abs(x - 720) < 30) return 1;
    if (y > 420){
      const d0 = Math.abs((y - 582) + .66 * (x - 482)) / 1.2, d2 = Math.abs((y - 582) - .66 * (x - 958)) / 1.2;
      if (x < 700 && d0 < 30) return 0;
      if (x > 740 && d2 < 30) return 2;
    } else {
      if (Math.abs(x - 697) < 22) return 0;
      if (Math.abs(x - 743) < 22) return 2;
    }
    return -1;
  }

  /* THE CONCRETE (js/texture.js, as on the home page) instead of a dot grid:
     the same seamless tile of blotches and pores, offset for parallax */
  /* on black the tile is used inverted (screen): the field stays black,
     the pores and blotches come up as faint light marks */
  let _inv = null;
  function invTile(){
    if (_inv) return _inv;
    const c = window.TEXTURE.canvas, o = document.createElement('canvas');
    o.width = c.width; o.height = c.height;
    const g = o.getContext('2d'); g.filter = 'grayscale(1)'; g.drawImage(c, 0, 0); g.filter = 'none';
    g.globalCompositeOperation = 'difference'; g.fillStyle = '#fff'; g.fillRect(0, 0, o.width, o.height);
    /* levels: the even field goes to pure black, only the marks stay */
    const im = g.getImageData(0, 0, o.width, o.height), d = im.data;
    for (let i = 0; i < d.length; i += 4){ const v = Math.max(0, d[i] - 50) * 2;   /* the even field goes, the pores stay, in proportion */ d[i] = d[i + 1] = d[i + 2] = Math.min(255, v); }
    g.putImageData(im, 0, 0);
    return (_inv = o);
  }
  const _pats = new Map();
  function tilePattern(g, inv){
    const key = (g === cx ? 'c' : 'm') + (inv ? 'i' : 'n');
    if (!_pats.has(key)) _pats.set(key, g.createPattern(inv ? invTile() : window.TEXTURE.canvas, 'repeat'));
    return _pats.get(key);
  }
  function concrete(mode, alpha, ox, oy, g = cx, w = W, h = H, scale = 1){
    if (!(window.TEXTURE && window.TEXTURE.canvas)) return;
    const inv = mode === 'screen';
    const pat = tilePattern(g, inv);
    const c = window.TEXTURE.canvas, k = (window.TEXTURE.tile / c.width) * scale;
    pat.setTransform(new DOMMatrix().translate(ox, oy).scale(k));
    g.save();
    g.globalCompositeOperation = mode; g.globalAlpha *= alpha;
    g.fillStyle = pat; g.fillRect(0, 0, w, h);
    g.restore();
  }

  /* ---- a level -------------------------------------------------------------------------- */
  const easeF = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function cam(){
    const f = S.fade;
    /* far: the select screen (design frame fitted to the window) */
    const zs = K / WS, sx = (720 - DC[0]) * WS, sy = (450 - DC[1]) * WS;
    const spx = (S.ppx - .5) * 18, spy = (S.ppy - .5) * 12;
    if (S.level < 0 || f <= 0) return { x: sx, y: sy, z: zs, px: spx, py: spy };
    /* near: riding the route */
    const p = at(ROUTES[S.level], S.s);
    const zl = Math.max(.7, Math.min(1.15, H / 900));
    const lpx = (S.ppx - .5) * 70, lpy = (S.ppy - .5) * 50;
    if (f >= 1) return { x: p.x, y: p.y, z: zl, px: lpx, py: lpy };
    /* in between: zoom on a log scale; the centre leads a little so the
       camera seems to dive onto the line and travel along it */
    const w = Math.pow(f, .7);
    return {
      x: sx + (p.x - sx) * w, y: sy + (p.y - sy) * w,
      z: Math.exp(Math.log(zs) + (Math.log(zl) - Math.log(zs)) * f),
      px: spx + (lpx - spx) * f, py: spy + (lpy - spy) * f,
    };
  }
  const toScreen = (c, x, y) => [W / 2 + (x - c.x) * c.z + c.px, H / 2 + (y - c.y) * c.z + c.py];

  function drawWorld(){
    const f = S.fade, lv = S.level >= 0 ? LV[S.level] : null, c = cam();
    const gx = -c.x * c.z * .5 + c.px * .4, gy = -c.y * c.z * .5 + c.py * .4;
    /* the ground: black with the concrete, turning into the level's ground */
    /* the select screen: plain black, no texture (the levels have theirs) */
    if (lv && f > 0){
      cx.save(); cx.globalAlpha = f; cx.fillStyle = lv.bg; cx.fillRect(0, 0, W, H); cx.restore();
      cx.save(); cx.globalAlpha = f; concrete(lv.tex[0], lv.tex[1], gx, gy); cx.restore();
    }
    /* the routes as the select screen draws them (fading as we arrive) */
    cx.lineCap = 'butt'; cx.lineJoin = 'round';
    /* the routes: dimmed, with their own colour laid over by how lit each
       is (eased, so a hover fades in and out instead of switching) */
    const ends = [0, 1, 2].map(i => f < 1 ? trimEnd(i, c) : Infinity);
    if (f < 1) for (const i of [1, 0, 2]){
      if (!routePath(ROUTES[i], c, S.level === i ? S.s : NODE_S[i], ends[i])) continue;
      cx.save();
      cx.lineWidth = (i === 1 ? 14 : 15) * WS * c.z;
      const lit = S.hv[i];
      if (lit < .999){ cx.globalAlpha = 1 - f; cx.strokeStyle = DIM; cx.stroke(); }
      if (lit > .001){ cx.globalAlpha = (1 - f) * lit; cx.strokeStyle = SELCOL[i]; cx.stroke(); }
      cx.restore();
    }
    /* the nodes, gone early in the dive; on the way in each pops as its
       line reaches it */
    const nA = clamp01(1 - f * 2.5);
    if (nA > 0) for (let i = 0; i < 3; i++){
      const pop = ends[i] === Infinity ? 1 : eo(clamp01((ends[i] - NODE_S[i] + 30 * WS) / (120 * WS)));
      if (pop <= 0) continue;
      const p = at(ROUTES[i], NODE_S[i]), [x, y] = toScreen(c, p.x, p.y), lit = S.hv[i];
      const r = 46 * WS * c.z * (.6 + .4 * pop);
      const label = S.done[i] ? 'DONE' : String(i + 1);
      cx.font = `900 ${Math.round((S.done[i] ? 30 : 40) * WS * c.z)}px "PP Formula Condensed", sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      const node = (fill, ring, ink, a) => {
        cx.save(); cx.globalAlpha = nA * pop * a;
        cx.beginPath(); cx.arc(x, y, r, 0, Math.PI * 2);
        cx.fillStyle = fill; cx.fill();
        if (ring){ cx.strokeStyle = ring; cx.lineWidth = 2; cx.stroke(); }
        cx.fillStyle = ink; cx.fillText(label, x, y + 2 * WS * c.z);
        cx.restore();
      };
      if (lit < .999) node('#0b0b0b', 'rgba(253,244,223,.08)', 'rgba(253,244,223,.25)', 1);
      if (lit > .001) node(SELCOL[i], null, i === 2 ? COL.cream : '#000', lit);
    }
    if (!lv || f <= 0) return;
    const a = f, R = ROUTES[S.level];
    cx.save(); cx.globalAlpha = a;
    /* the route, the level's way */
    routePath(R, c, S.s);
    cx.lineWidth = 46 * c.z;
    const open = !!S.card;
    cx.strokeStyle = open ? pin(PAT['dim' + lv.n], c, lv.n) : lv.hatch ? pin(PAT['l' + lv.n], c, lv.n) : lv.line;
    cx.stroke();
    /* the sites */
    const t = performance.now() / 1000;
    S.sites.forEach((st, i) => {
      const [x, y] = toScreen(c, st.x, st.y);
      if (x < -80 || x > W + 80 || y < -80 || y > H + 80) return;
      if (open && S.card.site === st) return;        /* its OKAY button stands in its place */
      const r = 31 * c.z, pulse = st.state === 'idle' ? 1 + Math.sin(t * 2 + i) * .04 : 1;
      cx.save(); cx.translate(x, y); cx.scale(pulse, pulse);
      const dim = open ? .35 : 1;
      cx.globalAlpha = a * dim;
      let ink = lv.accent;
      if (lv.shape === 'square'){
        /* level 2 (Figma): a red-hatched square, red corner brackets; found:
           a whole red outline; missing: black brackets */
        const s2 = r;
        ink = st.state === 'missing' ? '#000' : COL.red;
        cx.fillStyle = hatchRed(); cx.fillRect(-s2, -s2, 2 * s2, 2 * s2);
        cx.strokeStyle = ink; cx.lineWidth = 1.5;
        if (st.state === 'found'){ cx.globalAlpha = a * dim * .6; cx.strokeRect(-s2, -s2, 2 * s2, 2 * s2); cx.globalAlpha = a * dim; }
        else brackets(cx, s2, 7 * c.z);
      } else { cx.lineWidth = 2.5 * c.z; cx.strokeStyle = ink; cx.beginPath(); cx.arc(0, 0, r, 0, Math.PI * 2); cx.stroke(); }
      cx.fillStyle = ink; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      if (st.state === 'idle'){ cx.font = `900 ${Math.round(30 * c.z)}px "PP Formula Condensed", sans-serif`; cx.fillText('?', 0, 1); }
      else if (st.state === 'found' || st.state === 'missing'){ cx.font = `900 ${Math.round(11 * c.z)}px "PP Formula Condensed", sans-serif`; cx.fillText(st.state === 'found' ? 'COMPLETE' : 'MISSING', 0, 1); }
      cx.restore();
    });
    cx.restore();
    drawMini();
  }
  /* four corner brackets round a square of half-size h, arm length l */
  function brackets(g, h, l){
    g.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]){
      g.moveTo(sx * h, sy * (h - l)); g.lineTo(sx * h, sy * h); g.lineTo(sx * (h - l), sy * h);
    }
    g.stroke();
  }
  let _hr = null;
  function hatchRed(){
    if (_hr) return _hr;
    const c = document.createElement('canvas'); c.width = c.height = 8; const g = c.getContext('2d');
    g.strokeStyle = 'rgba(255,20,20,.35)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, 8); g.lineTo(8, 0); g.stroke();
    _hr = cx.createPattern(c, 'repeat'); return _hr;
  }
  function siteAt(mxp, myp){
    if (S.mode !== 'level') return null;
    const c = cam();
    for (const st of S.sites){
      if (st.state !== 'idle') continue;
      const [x, y] = toScreen(c, st.x, st.y);
      if (Math.hypot(mxp - x, myp - y) < 40 * c.z) return st;
    }
    return null;
  }

  /* the minimap: the whole route in a 161 circle, the sites, and YOU */
  function drawMini(){
    const lv = LV[S.level], R = ROUTES[S.level];
    /* frame the playable stretch; the route itself runs on past the rim */
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let k = 0; k <= 20; k++){ const p = at(R, PLAY[S.level][0] + RUN * k / 20); x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
    const sc = 118 / Math.hypot(x1 - x0, y1 - y0), ox = 80.5 - (x0 + x1) / 2 * sc, oy = 80.5 - (y0 + y1) / 2 * sc;
    const m = mx; m.setTransform(DPR, 0, 0, DPR, 0, 0); m.clearRect(0, 0, 161, 161);
    m.save(); m.beginPath(); m.arc(80.5, 80.5, 79.5, 0, Math.PI * 2); m.clip();
    m.fillStyle = lv.bg; m.fillRect(0, 0, 161, 161);
    concrete(lv.tex[0], lv.tex[1], 0, 0, m, 161, 161, .5);
    m.beginPath(); R.pts.forEach((p, i) => { const X = ox + p[0] * sc, Y = oy + p[1] * sc; i ? m.lineTo(X, Y) : m.moveTo(X, Y); });
    m.strokeStyle = lv.minimap; m.lineWidth = 3; m.stroke();
    S.sites.forEach(st => {
      m.beginPath(); m.arc(ox + st.x * sc, oy + st.y * sc, 3.5, 0, Math.PI * 2);
      m.strokeStyle = lv.minimap; m.lineWidth = 1; m.stroke();
      if (st.state !== 'idle'){ m.fillStyle = st.state === 'found' ? lv.minimap : 'rgba(128,128,128,.6)'; m.fill(); }
    });
    const p = at(R, S.s);
    m.fillStyle = lv.minimap; m.beginPath(); m.arc(ox + p.x * sc, oy + p.y * sc, 3, 0, Math.PI * 2); m.fill();
    m.font = '900 11px "PP Formula Condensed", sans-serif'; m.fillStyle = lv.ink; m.fillText('YOU', ox + p.x * sc + 6, oy + p.y * sc + 4);
    m.restore();
    m.beginPath(); m.arc(80.5, 80.5, 79.5, 0, Math.PI * 2); m.strokeStyle = lv.minimap; m.lineWidth = 1; m.stroke();
  }

  /* ---- card shapes (Figma: 190 x 254) ----------------------------------------------------
     Polygons with every corner rounded (a point's third value overrides the
     radius). Both cards carry the slash cut out of the foot; the hit card has
     a chamfered top right, the miss card a rounder one. */
  function rpath(pts, r){
    const n = pts.length; let d = '';
    for (let i = 0; i < n; i++){
      const p = pts[i], a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
      const ua = [a[0] - p[0], a[1] - p[1]], ub = [b[0] - p[0], b[1] - p[1]];
      const la = Math.hypot(...ua), lb = Math.hypot(...ub);
      const rr = Math.min(p[2] != null ? p[2] : r, la / 2, lb / 2);
      const p1 = [p[0] + ua[0] / la * rr, p[1] + ua[1] / la * rr], p2 = [p[0] + ub[0] / lb * rr, p[1] + ub[1] / lb * rr];
      d += `${i ? 'L' : 'M'}${p1[0].toFixed(2)} ${p1[1].toFixed(2)}Q${p[0]} ${p[1]} ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
    }
    return d + 'Z';
  }
  /* the outline and the window, vertex for vertex from Figma (Vector 24 / 25),
     with each vertex's own corner radius */
  const CARD_OUT = rpath([[0, 0, 2], [159.7, 0, 24], [191, 31.4, 24], [191, 76.6, 0], [185.8, 76.6, 2], [185.8, 90.9, 2], [191, 90.9, 0],
    [191, 254, 0], [122.8, 254, 0], [149, 209.5, 6], [99.9, 209.5, 6], [68.5, 254, 0], [0, 254, 0],
    [0, 117, 0], [5.5, 117, 2], [5.5, 61, 2], [0, 61, 0]], 0);
  const CARD_WIN = rpath([[5, 5, 2], [154, 5, 24], [186, 35.4, 24], [186, 70.8, 2], [182, 70.8, 2], [182, 95.7, 2], [186, 95.7, 2],
    [186, 147, 2], [5, 147, 2], [5, 121.6, 2], [11, 121.6, 2], [11, 55.8, 2], [5, 55.8, 2]], 2);
  let pid = 0;

  /* ---- cards ------------------------------------------------------------------------------ */
  function openSite(st){
    if (S.card) return;
    st.state = 'open';
    const lv = LV[S.level];
    const hit = st.module;
    const el = document.createElement('div');
    el.className = 'gm-card ' + (hit ? 'gm-card--hit' : 'gm-card--miss');
    const num = String(S.found + 1).padStart(3, '0');
    const id = 'gmh' + (++pid);
    el.innerHTML = hit
      ? `<svg class="gm-card__bg" viewBox="0 0 191 254" aria-hidden="true"><path class="gm-card__body" d="${CARD_OUT}"/><path class="gm-card__win" d="${CARD_WIN}"/>
           <path class="gm-card__tick" d="M10 10h6v.92h-5.08V16H10zM10 142h6v-.92h-5.08V136H10zM181 142h-6v-.92h5.08V136H181z"/></svg>
         <div class="gm-card__top"><p class="gm-t">${INFO[S.level * 3 + Math.min(2, S.found)]}</p><a class="gm-card__link" href="${LINKS[S.level]}" target="_blank" rel="noopener">Open project</a></div>
         <b class="gm-t gm-card__n">${num}</b><img class="gm-card__mask" src="assets/img/mask-2-active.png" alt="">`
      : `<svg class="gm-card__bg" viewBox="0 0 191 254" aria-hidden="true"><defs><pattern id="${id}" width="9.544" height="20" patternUnits="userSpaceOnUse" patternTransform="rotate(22.59)"><rect width="4" height="20"/></pattern></defs><path class="gm-card__hatch" d="${CARD_OUT}" fill="url(#${id})"/></svg>
         <div class="gm-card__miss"><p class="gm-t">Note unavailable</p></div>`;
    const ok = document.createElement('button');
    ok.type = 'button'; ok.className = 'gm-ok ' + (hit ? 'gm-ok--hit' : 'gm-ok--miss'); ok.innerHTML = '<span class="gm-t">Okay</span>' + (lv.shape === 'square' ? '<i class="gm-ok__br"></i>' : '');
    cards.append(el, ok);
    S.card = { site: st, el, ok, t0: performance.now(), closing: 0 };
    ok.addEventListener('click', e => { e.stopPropagation(); closeCard(); });
    requestAnimationFrame(() => { el.classList.add('is-in'); ok.classList.add('is-in'); });
    if (window.LINES){ const L = window.LINES.make(el.querySelector('p')); el._lines = L; }
  }
  function closeCard(){
    const C = S.card; if (!C || C.closing) return;
    C.closing = 1;
    C.el.classList.remove('is-in'); C.ok.classList.remove('is-in');
    const st = C.site;
    st.state = st.module ? 'found' : 'missing';
    if (st.module) S.found++;
    setTimeout(() => {
      C.el.remove(); C.ok.remove(); S.card = null;
      if (S.found >= 3){ S.done[S.level] = true; setTimeout(() => leaveLevel(), 650); }
      ui();
    }, 520);
  }
  function placeCard(){
    const C = S.card; if (!C) return;
    const c = cam(), [x, y] = toScreen(c, C.site.x, C.site.y);
    const w = C.el.offsetWidth || 191, hh = C.el.offsetHeight || 254;
    /* the OKAY button takes the site's own place and size */
    const r = 31 * c.z, gap = 14;
    css(C.ok, 'width', (2 * r).toFixed(1) + 'px'); css(C.ok, 'height', (2 * r).toFixed(1) + 'px');
    css(C.ok, 'transform', `translate3d(${(x - r).toFixed(1)}px, ${(y - r).toFixed(1)}px, 0)`);
    /* the card beside it, never over it and never clipped: right, left,
       below, above — the first that fits */
    const L = 20, T = 60, Rr = W - 20, B = H - 44;
    const fits = (l, t) => l >= L && t >= T && l + w <= Rr && t + hh <= B;
    const clampT = t => Math.max(T, Math.min(B - hh, t)), clampL = l => Math.max(L, Math.min(Rr - w, l));
    const cand = [
      [x + r + gap, clampT(y - hh * .2)], [x - r - gap - w, clampT(y - hh * .2)],
      [clampL(x - w / 2), y + r + gap], [clampL(x - w / 2), y - r - gap - hh],
    ];
    let [left, top] = cand.find(([l, t]) => fits(l, t)) || [clampL(x + r + gap), clampT(y - hh * .2)];
    css(C.el, 'transform', `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`);
    if (C.el._lines) window.LINES.play(C.el._lines, C.el.classList.contains('is-in'), performance.now());
  }

  /* ---- entering and leaving a level --------------------------------------------------------- */
  let fadeTw = null;
  function tweenFade(to, done){
    const from = S.fade, t0 = performance.now(), dur = 1700;
    fadeTw = now => {
      const k = clamp01((now - t0) / dur);
      S.fade = from + (to - from) * eio(k);
      if (k >= 1){ fadeTw = null; done && done(); }
    };
  }
  function enterLevel(i){
    if (S.mode === 'level') return;
    S.level = i; S.s = S.sT = PLAY[i][0]; S.found = 0; S.sites = makeSites(i);
    S.mode = 'level'; S.hover = -1;
    tweenFade(1); ui();
  }
  function leaveLevel(){
    if (S.card){ S.card.el.remove(); S.card.ok.remove(); S.card = null; }
    tweenFade(0, () => { S.mode = 'select'; S.level = -1; ui(); });
    S.mode = 'leaving'; ui();
  }

  function ui(){
    const inLv = S.mode === 'level';
    sec.classList.toggle('is-level', inLv || S.mode === 'leaving');
    sec.dataset.level = S.level >= 0 ? S.level + 1 : '';
    root.classList.toggle('gm-light', S.active && (S.level === 0 || S.level === 1) && S.fade > .5);
    qa('.gm-dia').forEach(d => { const i = +d.className.match(/gm-dia--(\d)/)[1]; d.classList.toggle('is-on', S.done[i] || (inLv && S.level === i)); });
    const all = S.done.every(Boolean);
    q('.gm-check__a').classList.toggle('is-done', inLv ? S.found >= 3 : all);
    /* the secret is revealed the moment all three are done (the masks follow the pointer) */
    q('.gm-check__b').classList.toggle('is-done', inLv ? S.found > 0 : all);
    q('.gm-check__b').classList.toggle('is-on', !inLv && all);
  }
  q('.gm-back').addEventListener('click', e => { e.stopPropagation(); leaveLevel(); });

  /* ---- input -------------------------------------------------------------------------------- */
  /* the "?" tooltip: black, its text the level's ground colour */
  const tip = q('.gm-tip');
  function showTip(on, x, y){
    tip.classList.toggle('is-on', on);
    if (on) css(tip, 'transform', `translate3d(${(x + 18).toFixed(0)}px, ${(y + 18).toFixed(0)}px, 0)`);
  }
  /* THE SECRET (all three levels done): a run of masks follows the pointer */
  const trail = q('.gm-trail');
  const TRAIL = ['assets/img/mask-1-red.png', 'assets/img/mask-1.png', 'assets/img/mask-2.png', 'assets/img/mask-3.png', 'assets/img/mask-1-red.png'];
  let tLast = null, tK = 0;
  function dropMask(x, y){
    const im = document.createElement('img');
    im.src = TRAIL[tK++ % TRAIL.length]; im.alt = '';
    const sz = 34 + Math.random() * 46, rot = (Math.random() - .5) * 30, dim = Math.random() < .35;
    im.style.cssText = `width:${sz.toFixed(0)}px;left:${(x - sz / 2).toFixed(0)}px;top:${(y - sz * .36).toFixed(0)}px;--r:${rot.toFixed(1)}deg;${dim ? 'filter:brightness(.45);' : ''}`;
    trail.appendChild(im);
    requestAnimationFrame(() => im.classList.add('is-out'));
    setTimeout(() => im.remove(), 1300);
    while (trail.children.length > 22) trail.firstChild.remove();
  }
  function secretOn(){ return S.active && S.mode === 'select' && S.done.every(Boolean); }
  sec.addEventListener('pointermove', e => {
    S.px = e.clientX / W; S.py = e.clientY / H;
    if (!S.active){ showTip(false); return; }
    if (S.mode === 'select'){ S.hover = selHit(e.clientX, e.clientY); sec.style.cursor = S.hover >= 0 ? 'pointer' : ''; showTip(false); }
    else if (S.mode === 'level'){
      const st = !S.card && siteAt(e.clientX, e.clientY);
      sec.style.cursor = st ? 'pointer' : 'grab';
      showTip(!!st, e.clientX, e.clientY);
    }
    if (secretOn()){
      if (!tLast || Math.hypot(e.clientX - tLast[0], e.clientY - tLast[1]) > 46){ tLast = [e.clientX, e.clientY]; dropMask(e.clientX, e.clientY); }
    }
  });
  sec.addEventListener('pointerleave', () => { S.hover = -1; showTip(false); });
  sec.addEventListener('click', e => {
    if (!S.active) return;
    /* an open card closes with a click anywhere else, as with its OKAY */
    if (S.card && !e.target.closest('.gm-card, .gm-ok')){ closeCard(); return; }
    if (e.target.closest('button, a')) return;
    if (S.mode === 'select'){ const i = selHit(e.clientX, e.clientY); if (i >= 0) enterLevel(i); }
    else if (S.mode === 'level' && !S.card){ const st = siteAt(e.clientX, e.clientY); if (st){ showTip(false); openSite(st); } }
  });
  /* in a level the wheel / a finger moves you along the route (not the page) */
  const own = () => S.active && (S.mode === 'level' || S.mode === 'leaving');
  /* down goes along the route, up comes back; up past the route's start
     (a short pull, as a "Go back" by the scroll) leaves the level */
  let pull = 0, pullT = 0;
  function move(d){
    if (S.mode !== 'level') return;
    const now = performance.now();
    if (now - pullT > 400) pull = 0;
    pullT = now;
    if (d < 0 && S.sT <= PLAY[S.level][0] + 2){
      pull -= d;
      if (pull > 160){ pull = 0; leaveLevel(); }
      return;
    }
    pull = 0;
    S.sT = clampS(S.level, S.sT + d);
  }
  window.addEventListener('wheel', e => {
    if (!own()) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (S.card) return;
    move(e.deltaY * 1.1);
  }, { capture: true, passive: false });
  let ty = null;
  window.addEventListener('touchstart', e => { if (own()){ ty = e.touches[0].clientY; } }, { capture: true, passive: true });
  window.addEventListener('touchmove', e => {
    if (!own() || ty == null) return;
    e.stopImmediatePropagation();
    const y = e.touches[0].clientY; if (!S.card) move((ty - y) * 2); ty = y;
  }, { capture: true, passive: true });
  window.addEventListener('keydown', e => { if (own() && e.key === 'Escape') leaveLevel(); }, true);

  /* the title rises line by line out of its own mask, the checklist and the
     corner labels come in after it — all on the scroll, reversible */
  const TL = qa('.gm-title__l'), UIX = [q('.gm-check'), q('.gm-br')];
  let lastUI = -1;
  function introUI(p){
    const key = Math.round(p * 400);
    if (key === lastUI) return; lastUI = key;
    /* the title: the site's text reveal (js/reveals.js, "Dissolve"), line by line */
    TL.forEach((l, i) => {
      const t = Math.min(seg(INTRO.title[0] + i * .07, INTRO.title[1] + i * .07, p), 1 - seg(OUTRO.title[0] + i * .05, OUTRO.title[1] + i * .05, p));
      css(l, 'opacity', t > 0 ? '1' : '0');
      css(l, 'filter', t > 0 && t < 1 && window.REVEALS ? window.REVEALS.fx(l, t, 93) : '');
      if (t >= 1 && window.REVEALS) window.REVEALS.clear(l);
    });
    const u = sm(Math.min(seg(INTRO.ui[0], INTRO.ui[1], p), 1 - seg(OUTRO.ui[0], OUTRO.ui[1], p)));
    /* the small texts rise line by line once shown (js/lines.js, the site's body-text reveal) */
    UIX.forEach(el => { if (el) css(el, 'opacity', u > .02 ? '1' : '0'); });
  }

  /* ---- the frame -------------------------------------------------------------------------- */
  const finEl = document.querySelector('.ab-fin'), navEl = document.querySelector('.ab-nav');
  const slashEl = document.querySelector('.ab-slash'), finBg = document.querySelector('.ab-fin__bg');
  if (finEl && window.FOOTER) window.FOOTER.mount(finEl.querySelector('.ab-fin__ui'));
  /* THE BEAM (as js/story.js on the home page): the 3D canvas is masked to
     the blurred "/", from its upper third down */
  /* ONE BEAM, the home page's (js/story.js beam()): the "/" sits in the
     home card's proportions (its box with 30 units of room), blurs ~5 of its units, and the 3D
     is masked to it blurred 2 units — the same numbers, so it looks the same */
  const SL = { x: 103, y: 21, w: 58, h: 93, pad: 12, vw: 265, vh: 134 };
  const SLP = 'M116.182 114H103V92.7429L147.818 37.4743V21H161V42.2571L116.182 97.5257V114Z';
  const ROOM = 30, PAD = SL.pad;   /* the "/"'s box: 30 units of room round it (about.html viewBox), the mask's own 12 */
  const slCache = {};
  function slashUrl(sd){
    const k = Math.round(sd * 2) / 2;
    if (!slCache[k]){
      const vb = `${SL.x - SL.pad} ${SL.y - SL.pad} ${SL.w + SL.pad * 2} ${SL.h + SL.pad * 2}`;
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='${vb}' preserveAspectRatio='none'><filter id='b' x='-50%' y='-50%' width='200%' height='200%'><feGaussianBlur stdDeviation='${k}'/></filter><path filter='url(#b)' d='${SLP}'/></svg>`;
      slCache[k] = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    }
    return slCache[k];
  }
  let beamWas = false;
  const MK = ['maskImage', 'webkitMaskImage', 'maskSize', 'webkitMaskSize', 'maskPosition', 'webkitMaskPosition', 'maskRepeat', 'webkitMaskRepeat', 'maskComposite', 'webkitMaskComposite'];
  function beam3d(on, sd){
    const gl = document.getElementById('gl'); if (!gl) return;
    if (!on){ if (beamWas){ MK.forEach(k => gl.style[k] = ''); beamWas = false; } return; }
    beamWas = true;
    const r = slashEl.getBoundingClientRect(), k = r.width / (58 + ROOM * 2);
    const x = r.left + (ROOM - PAD) * k, y = r.top + (ROOM - PAD) * k, w = (58 + PAD * 2) * k, h = (93 + PAD * 2) * k;
    const img = `${slashUrl(Math.max(.5, sd))}, linear-gradient(to bottom, transparent 24%, #000 42%)`;
    const size = `${w.toFixed(1)}px ${h.toFixed(1)}px, ${w.toFixed(1)}px ${h.toFixed(1)}px`;
    const pos = `${x.toFixed(1)}px ${y.toFixed(1)}px, ${x.toFixed(1)}px ${y.toFixed(1)}px`;
    css(gl, 'webkitMaskImage', img); css(gl, 'maskImage', img);
    css(gl, 'webkitMaskSize', size); css(gl, 'maskSize', size);
    css(gl, 'webkitMaskPosition', pos); css(gl, 'maskPosition', pos);
    css(gl, 'webkitMaskRepeat', 'no-repeat'); css(gl, 'maskRepeat', 'no-repeat');
    css(gl, 'webkitMaskComposite', 'source-in'); css(gl, 'maskComposite', 'intersect');
  }
  let last = 0, lastFrame = 0;
  function frame(now){
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const interactive = now - (window.__nfActivity || 0) < 240;
    if (!interactive && lastFrame && now - lastFrame < 33) return;
    lastFrame = now;
    const app = window.__app; if (!app) return;
    const p = app.S.p, dt = last ? Math.min(.1, (now - last) / 1000) : 0; last = now;
    /* THE WAY IN, on the scroll: once the ticket has rolled away and the
       ring has faded (black on black, so the section just switches on), the
       routes draw themselves, then the title and the labels come in */
    const up = p >= INTRO.draw[0] - .03 ? 1 : 0, out = seg(OUTRO.draw[0], OUTRO.draw[1], p);
    /* the footer, and the header goes while it comes */
    /* INTO THE FOOTER, as on the home page: a crisp "/" dissolves in in the
       middle of the screen; on the scroll it loses its edge (blurs) and
       becomes the beam with the mask in it (the footer's still), then the
       footer comes */
    const slIn = seg(OUTRO.slash[0], OUTRO.slash[1], p), slBlur = seg(OUTRO.blur[0], OUTRO.blur[1], p);
    if (slashEl){
      css(slashEl, 'visibility', slIn > 0 && (slBlur < 1 || root.classList.contains('has-3d')) ? 'visible' : 'hidden');   /* the beam keeps its blurred "/" */
      /* ONE BEAM, as the home page's (js/story.js): the same blur in the "/"'s own
         units (its edge 4.8, the mask through it 2), the same cream-to-mask gradient */
      const unit = slashEl.getBoundingClientRect().width / (58 + ROOM * 2), soft = sm(slBlur);
      css(slashEl, 'filter', (slIn > 0 && slIn < 1 && window.REVEALS ? window.REVEALS.fx(slashEl, slIn, 120) + ' ' : '') + (slBlur > 0 ? `blur(${(soft * 4.8 * unit).toFixed(2)}px)` : ''));
      const live3d = root.classList.contains('has-3d');
      /* with the live 3D (js/about-3d.js) the "/" stays as the beam, as on
         the home page: cream at its top, the mask seen through it below */
      css(slashEl, 'opacity', live3d ? '1' : (1 - sm(seg(.55, 1, slBlur))).toFixed(3));
      const keep = (1 - sm(slBlur)).toFixed(3);
      const g = live3d && slBlur > 0 ? `linear-gradient(to bottom, #000 28.6%, rgba(0,0,0,${keep}) 46.2%)` : '';
      css(slashEl, 'webkitMaskImage', g); css(slashEl, 'maskImage', g);
      beam3d(live3d && slBlur > 0, soft * 2);
    }
    if (finBg) css(finBg, 'opacity', sm(slBlur).toFixed(3));
    /* the live 3D (js/about-3d.js) comes up with it, and only draws then */
    if (window.NF_HOST && window.NF_HOST.finale){
      window.NF_HOST.covered = slBlur <= 0;
      const gl = document.getElementById('gl'); if (gl) css(gl, 'opacity', sm(slBlur).toFixed(3));
    }
    const ft = seg(OUTRO.footer[0], OUTRO.footer[1], p);
    if (window.FOOTER) window.FOOTER.show(ft);
    if (finEl) css(finEl, 'visibility', slIn > 0 ? 'visible' : 'hidden');
    if (navEl) css(navEl, 'opacity', (1 - sm(seg(0, .3, slIn))).toFixed(3));
    const y = 0;
    css(sec, 'opacity', '1');
    css(sec, 'visibility', up > 0 && out < 1 ? 'visible' : 'hidden');
    S.draw = Math.min(seg(INTRO.draw[0], INTRO.draw[1], p), 1 - out);
    introUI(p);
    const wasActive = S.active;
    /* clickable from the moment the routes are drawn to the moment they start to go (not only while the UI is fully in) */
    S.active = p >= INTRO.draw[1] - .05 && p < OUTRO.draw[0];
    if (!S.active && wasActive && S.mode !== 'select'){ /* scrolled away mid-level: keep the level */ }
    sec.classList.toggle('is-active', S.active);
    if (up <= 0 || out >= 1) return;

    if (fadeTw) fadeTw(now);
    const f = 1 - Math.exp(-dt * 6);
    /* the hover, eased: a route lights / dims over ~.3s */
    const hk = 1 - Math.exp(-dt * 9);
    for (let i = 0; i < 3; i++){ const to = !S.active || S.hover < 0 || S.hover === i ? 1 : 0; S.hv[i] += (to - S.hv[i]) * hk; }
    S.ppx += (S.px - S.ppx) * f; S.ppy += (S.py - S.ppy) * f;
    if (S.level >= 0){ S.sT = clampS(S.level, S.sT); S.s += (S.sT - S.s) * (1 - Math.exp(-dt * 5)); }

    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    cx.fillStyle = '#000'; cx.fillRect(0, 0, W, H);
    drawWorld();
    placeCard();
    root.classList.toggle('gm-light', S.active && (S.level === 0 || S.level === 1) && S.fade > .5);
    sec.style.setProperty('--lv', S.fade.toFixed(3));
    /* the title's concrete drifts with the pointer and moves at half the
       section's speed (the home page's texture parallax) */
    S.tpx = (S.tpx || 0) + (((S.ppx - .5) * 28) - (S.tpx || 0)) * f;
    S.tpy = (S.tpy || 0) + (((S.ppy - .5) * 28) - (S.tpy || 0)) * f;
    sec.style.setProperty('--tpx', S.tpx.toFixed(1) + 'px');
    sec.style.setProperty('--tpy', (S.tpy - y * .5).toFixed(1) + 'px');
  }
  requestAnimationFrame(frame);
  ui();
  window.GAME = { state: S, enterLevel, leaveLevel, open: openSite };
})();
