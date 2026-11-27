/* ==========================================================================
   footer.js — the site's footer (Figma "Index", SHOTS | 2026, 15561:10832).
   One component for both pages: the home page (inside .st-fin, over the 3D
   mask in its beam) and the About page (after the game).

     FOOTER.mount(el)   builds the footer into el
     FOOTER.show(t)     0 hidden .. 1 in — on the scroll, so it plays back too

   WHAT IS IN IT
     the title, with a red heart sprayed over THE NEUROFORM (graffiti: a
       rough edge, overspray speckles, two drips; it is painted on as the
       footer comes in)
     the "atom": a sphere (the big circle is its outline) with four great
       circles on it, turning slowly about its own axis — the near half of
       each ring brighter, the far half fainter. A great circle's outline is
       an ellipse whose long axis is the sphere's diameter, so the rings
       always touch the circle and never leave it. The red squares sit on the ellipses' crossings and are
       re-placed each frame, so they never leave them. The corner brackets
       are on the crossings of the level and upright ellipses. The lines
       stretch toward the pointer, springy; the circle never moves.
     no numbers: the atom speaks for itself.

   The atom itself is described where it is drawn (frame, THE ATOM).
   ========================================================================== */
(function(){
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const clamp01 = v => Math.min(1, Math.max(0, v));
  const seg = (a, b, t) => clamp01((t - a) / (b - a));
  const eo = t => 1 - Math.pow(1 - t, 3);
  const eio = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const sm = t => t * t * (3 - 2 * t);

  const CONFIG = {
    breath: 5.2,     // s for one breath (in and out)
    depth: .32,      // how far the short axis swings (share of its size)
    shortAxis: .3,   // how flat the orbits look face on
    spin: 36,        // s for one turn of the atom in its own plane
    rock: .3,        // how far it rocks toward you and away (radians), so its volume shows
    electron: .11,   // turns a second of an electron round its orbit
    pull: 0,         // how far the lines stretch toward the pointer — off: the lines answer nothing (they broke under it)
    pullMax: .3,     // at most, against the circle's radius
  };
  const spring = { x: null, y: null, vx: 0, vy: 0 };

  /* the heart, traced from the Figma brush stroke (icon_06, 94 x 67) */
  const HEART = 'M45 43C44 34 60 29 78 30C90 31 93 41 82 45C70 50 52 54 38 57C24 60 9 55 7 40C5 26 11 14 19 14C27 14 31 26 28 38C33 24 46 9 60 5C69 3 73 11 69 21C67 26 64 29 60 31';
  const DRIPS = ['M30 58.5V66.5', 'M66 48V60'];

  const MARKUP = `
    <div class="ft-head">
      <h2 class="ft-title">The systems Yuvam builds to scale.</h2>
      <svg class="ft-pie" viewBox="0 0 52 52" aria-hidden="true"><path d="M26 26V0A26 26 0 1 0 52 26Z"/></svg>
      <svg class="ft-heart" viewBox="-10 -10 114 92" aria-hidden="true">
        <defs>
          <filter id="ft-spray" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="7" result="n"/>
            <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G" result="rough"/>
            <feGaussianBlur in="SourceGraphic" stdDeviation="2.8" result="halo"/>
            <feTurbulence type="fractalNoise" baseFrequency="2.2" numOctaves="1" seed="3" result="d"/>
            <feColorMatrix in="d" type="matrix" values="0 0 0 0 1  0 0 0 0 0  0 0 0 0 0  20 0 0 0 -12.4" result="dm"/>
            <feComposite in="halo" in2="dm" operator="in" result="spk"/>
            <feComponentTransfer in="spk" result="spk2"><feFuncA type="linear" slope="2.4"/></feComponentTransfer>
            <feMerge><feMergeNode in="spk2"/><feMergeNode in="rough"/></feMerge>
          </filter>
        </defs>
        <g filter="url(#ft-spray)">
          <path class="ft-heart__s" pathLength="1" d="${HEART}"/>
          ${DRIPS.map(d => `<path class="ft-heart__d" pathLength="1" d="${d}"/>`).join('')}
          <g class="ft-heart__run"></g>
        </g>
      </svg>
      <p class="ft-tag"><span data-lines>Built to ship</span><span data-lines>Shipped for the real world</span></p>
    </div>
    <ul class="ft-nav">
      <li><a href="/work" data-lines>Work</a><span data-lines>I</span></li>
      <li><a href="/about" data-lines>About</a><span data-lines>II</span></li>
      <li><a href="/" data-lines>Index</a><span data-lines>III</span></li>
    </ul>
    <svg class="ft-atom" aria-hidden="true">
      <g class="ft-orb ft-orb--back"><path/><path/><path/></g>
      <g class="ft-orb"><circle/><path/><path/><path/></g>
      <g class="ft-el" style="display:none">${'<circle r="3"/>'.repeat(3)}</g>   <!-- (no round dots: only the squares, on the crossings) -->
      <g class="ft-sq">${'<rect width="10" height="10"/>'.repeat(6)}</g>
    </svg>
    <svg class="ft-corner ft-corner--l" viewBox="0 0 17 17" aria-hidden="true"><path d="M.5 0V16.5H17M0 8.5H8.5V16.5"/></svg>
    <svg class="ft-corner ft-corner--r" viewBox="0 0 17 17" aria-hidden="true"><path d="M.5 0V16.5H17M0 8.5H8.5V16.5"/></svg>
    <p class="ft-by" data-lines>Portfolio of Yuvam Kumar</p>
    <p class="ft-year" data-lines>2026</p>`;

  let el = null, R = {}, t = 0, raf = 0, t0 = performance.now();
  const ptr = { x: .5, y: .5 }, val = { x: 50, y: 50, z: 0, b: 0 };

  function mount(host){
    el = host;
    el.classList.add('ft');
    el.innerHTML = MARKUP;
    const q = s => el.querySelector(s), qa = s => [...el.querySelectorAll(s)];
    R = {
      run: q('.ft-heart__run'),
      head: q('.ft-head'), title: q('.ft-title'), heart: q('.ft-heart'), stroke: q('.ft-heart__s'), drips: qa('.ft-heart__d'),
      atom: q('.ft-atom'), circle: q('.ft-orb circle'), ell: qa('.ft-orb:not(.ft-orb--back) path'), back: qa('.ft-orb--back path'), sq: qa('.ft-sq rect'),
      el: qa('.ft-el circle'),
      /* the small texts rise line by line (js/lines.js, the site's body-text
         reveal) once their block is shown; the marks just fade */
      texts: [q('.ft-tag'), q('.ft-nav'), q('.ft-by'), q('.ft-year')],
      marks: [q('.ft-pie'), q('.ft-corner--l'), q('.ft-corner--r')],
    };
    window.addEventListener('pointermove', e => { ptr.x = e.clientX / innerWidth; ptr.y = e.clientY / innerHeight; }, { passive: true });
    /* the links behave as the header's: the scramble on hover */
    if (window.SCRAMBLE && window.SCRAMBLE.bind) window.SCRAMBLE.bind(el);
    show(0);
  }

  const css = (e, k, v) => { if (e && e.style[k] !== v) e.style[k] = v; };
  const at = (n, k, v) => { const s = typeof v === 'number' ? v.toFixed(2) : v; if (n.getAttribute(k) !== s) n.setAttribute(k, s); };

  /* 0..1, from the page's scroll */
  function show(v){
    t = clamp01(v);
    if (!el) return;
    css(el, 'visibility', t > 0 ? 'visible' : 'hidden');
    /* the title: the site's text reveal */
    const tt = seg(0, .4, t);
    css(R.title, 'opacity', tt > 0 ? '1' : '0');
    css(R.title, 'filter', tt > 0 && tt < 1 && window.REVEALS ? window.REVEALS.fx(R.title, tt, 64) : '');
    if (tt >= 1 && window.REVEALS) window.REVEALS.clear(R.title);
    /* the heart is sprayed on over it, then it drips */
    const ht = eio(seg(.35, .8, t));
    css(R.heart, 'opacity', ht > 0 ? '1' : '0');
    R.stroke.style.strokeDashoffset = (1 - ht).toFixed(4);
    R.drips.forEach((d, i) => { d.style.strokeDashoffset = (1 - eo(seg(.78 + i * .06, 1, t))).toFixed(4); });
    /* the rest comes in one after another */
    R.texts.forEach((p, i) => css(p, 'opacity', t > .15 + i * .08 ? '1' : '0'));
    R.marks.forEach((p, i) => css(p, 'opacity', sm(seg(.1 + i * .05, .45 + i * .05, t)).toFixed(3)));
    if (t > 0 && !raf) raf = requestAnimationFrame(frame);
  }

  /* THE PAINT RUNS: once the heart is on, fresh paint gathers on its lower
     edges and runs down — slowly, unevenly, as on a wall or glass — over the
     text below, and the runs dry away after ~10s while new ones start */
  const RUN = { max: 5, life: 10, list: [], next: 0, pts: null };
  function runPoints(){
    const path = R.stroke, L = path.getTotalLength ? path.getTotalLength() : 0, out = [];
    for (let i = 0; i <= 80; i++){
      const a = path.getPointAtLength(L * i / 80), b = path.getPointAtLength(Math.min(L, L * i / 80 + 1));
      /* the lower parts of the stroke, where it runs more level */
      if (a.y > 34 && Math.abs(b.y - a.y) < .8) out.push([a.x, a.y + 5.5]);
    }
    return out.length ? out : [[40, 58], [62, 50]];
  }
  function drips(now, on){
    const T = now / 1000;
    if (!on){ RUN.list.forEach(d => d.g.remove()); RUN.list = []; RUN.next = T + .6; return; }
    if (!RUN.pts) RUN.pts = runPoints();
    if (T > RUN.next && RUN.list.length < RUN.max){
      const [x, y] = RUN.pts[(Math.random() * RUN.pts.length) | 0];
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      const w = 1.6 + Math.random() * 2.2;
      g.innerHTML = `<path fill="none" stroke-linecap="round" stroke-width="${w.toFixed(2)}"/><circle r="${(w * .78).toFixed(2)}"/>`;
      R.run.appendChild(g);
      RUN.list.push({ g, path: g.firstChild, head: g.lastChild, x, y, w, t0: T, len: 34 + Math.random() * 110, dur: 3.5 + Math.random() * 4, seed: Math.random() * 9 });
      RUN.next = T + .9 + Math.random() * 2.2;
    }
    RUN.list = RUN.list.filter(d => {
      const age = T - d.t0;
      if (age > RUN.life){ d.g.remove(); return false; }
      /* it runs fast first, then slows as the paint thins (and stops) */
      const k = 1 - Math.pow(1 - Math.min(1, age / d.dur), 2.4);
      const L = d.len * k;
      /* a little wander, as a run finds its way down a wall */
      let dd = `M${d.x.toFixed(1)} ${d.y.toFixed(1)}`, hx = d.x;
      for (let j = 1; j <= 8; j++){
        const yy = d.y + L * j / 8;
        hx = d.x + Math.sin(d.seed + yy / 14) * .9;
        dd += `L${hx.toFixed(1)} ${yy.toFixed(1)}`;
      }
      d.path.setAttribute('d', dd);
      d.head.setAttribute('cx', hx.toFixed(1)); d.head.setAttribute('cy', (d.y + L).toFixed(1));
      /* it dries: thins out over its last 3 seconds */
      d.g.style.opacity = (1 - Math.max(0, (age - (RUN.life - 3)) / 3)).toFixed(3);
      return true;
    });
  }

  function frame(now){
    raf = 0;
    if (!el || t <= 0) return;
    raf = requestAnimationFrame(frame);
    drips(now, t >= .95);
    const W = innerWidth, H = innerHeight, phone = W <= 720;
    /* the head scales down to fit a narrow screen */
    const k = Math.min(1, (W - 20) / 373);
    el.style.setProperty('--ft-k', k.toFixed(4));

    /* the atom: the circle stays, the ellipses open as the footer comes in, then breathe */
    const a = phone ? Math.min(W * .46, H * .4) : Math.min(H * .503, W * .46);
    const cx = W / 2, cy = phone ? H * .56 : H / 2;
    const breath = .5 - .5 * Math.cos((now - t0) / 1000 / CONFIG.breath * Math.PI * 2);   // 0..1..0
    const open = eo(seg(.15, .75, t));
    at(R.atom, 'viewBox', `0 0 ${W} ${H}`);
    css(R.atom, 'opacity', sm(seg(.1, .5, t)).toFixed(3));
    at(R.circle, 'cx', cx); at(R.circle, 'cy', cy); at(R.circle, 'r', a);

    /* THE PULL: the lines stretch toward the pointer. A spring follows the
       pointer (it overshoots and settles, so the pull has weight); every
       point inside the circle is moved toward it, most near the pointer
       and not at all on the circle, so the circle stays and the ellipses
       still touch it. The squares are moved by the same rule, so they stay
       on the crossings. */
    const dt = Math.min(.05, (now - (frame.last || now)) / 1000); frame.last = now;
    const tx = ptr.x * W, ty = ptr.y * H;
    if (spring.x == null){ spring.x = cx; spring.y = cy; }
    /* a quick, direct follow: the lines answer the pointer at once (no
       springy lag that felt like smoothing) */
    const fk = 1 - Math.exp(-dt * 28);
    spring.x += (tx - spring.x) * fk; spring.y += (ty - spring.y) * fk;
    let vx = (spring.x - cx) * CONFIG.pull, vy = (spring.y - cy) * CONFIG.pull;
    const vl = Math.hypot(vx, vy), vmax = a * CONFIG.pullMax;
    if (vl > vmax){ vx *= vmax / vl; vy *= vmax / vl; }
    const s2 = 2 * (a * .6) ** 2;
    const warp = (x, y) => {
      const dx = x - cx, dy = y - cy, w = Math.max(0, 1 - (dx * dx + dy * dy) / (a * a));
      const g = Math.exp(-((x - spring.x) ** 2 + (y - spring.y) ** 2) / s2);
      const k = w * (.35 + .65 * g);
      return [x + vx * k, y + vy * k];
    };
    /* THE ATOM: a sphere (the big circle is its outline) holding three
       electron orbits — great circles of the sphere, so each one's long
       axis is the circle's diameter: they always touch it and never leave
       it — with an electron running on each (no nucleus: the orbits are the sign).
       Seen face on it is the atom sign (three orbits, 60 degrees apart);
       it spins slowly in its plane and rocks a little toward you and away,
       so the near half of each orbit (brighter) and the far half (fainter)
       swap and its volume reads, and it is always the same atom.
       The red squares are where the orbits really cross on the sphere (two
       points for each pair, on opposite sides): as the atom turns they go
       round behind the horizon and fade out slowly, and come back the same
       way — never on and off. */
    const T = (now - t0) / 1000, TAU = Math.PI * 2;
    const spin = T / CONFIG.spin * TAU;
    const rockY = CONFIG.rock * Math.sin(T / 9 * TAU), rockX = CONFIG.rock * .7 * Math.sin(T / 13 * TAU + 1);
    const cz = Math.cos(spin), sz = Math.sin(spin), cy_ = Math.cos(rockY), sy_ = Math.sin(rockY), cx_ = Math.cos(rockX), sx_ = Math.sin(rockX);
    const rot = ([x, y, z]) => {
      let x1 = x * cz - y * sz, y1 = x * sz + y * cz, z1 = z;             // spin in its plane
      let x2 = x1 * cy_ + z1 * sy_, z2 = -x1 * sy_ + z1 * cy_;             // rock about the upright
      return [x2, y1 * cx_ - z2 * sx_, y1 * sx_ + z2 * cx_];              // and about the level
    };
    const flat = Math.max(.02, open);
    const c = CONFIG.shortAxis, sq = Math.sqrt(1 - c * c);
    const rings = [0, 1, 2].map(k => {
      const al = Math.PI / 2 + k * Math.PI / 3;
      const u = [Math.cos(al), Math.sin(al), 0];
      const n = [-Math.sin(al) * sq, Math.cos(al) * sq, c];
      const v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
      return { u, v, n };
    });
    rings.forEach((g, i) => {
      let dF = '', dB = '', prev = null;
      const N = 120;
      for (let j = 0; j <= N; j++){
        const th = j / N * TAU, ct = Math.cos(th), st = Math.sin(th);
        /* while the footer comes in the orbits open from their lines */
        const p3 = rot([a * (ct * g.u[0] + st * g.v[0] * flat), a * (ct * g.u[1] + st * g.v[1] * flat), a * (ct * g.u[2] + st * g.v[2] * flat)]);
        const [wx, wy] = warp(cx + p3[0], cy + p3[1]);
        const front = p3[2] >= 0, xy = `${wx.toFixed(1)} ${wy.toFixed(1)}`;
        if (front) dF += (prev === true ? 'L' : 'M') + xy; else dB += (prev === false ? 'L' : 'M') + xy;
        prev = front;
      }
      at(R.ell[i], 'd', dF || 'M0 0');
      at(R.back[i], 'd', dB || 'M0 0');
      /* the electron: round its orbit, each at its own pace */
      const th = T * (CONFIG.electron + i * .17) * TAU + i * 2.1, ct = Math.cos(th), st = Math.sin(th);
      const e3 = rot([a * (ct * g.u[0] + st * g.v[0]), a * (ct * g.u[1] + st * g.v[1]), a * (ct * g.u[2] + st * g.v[2])]);
      const [ex, ey] = warp(cx + e3[0], cy + e3[1]);
      at(R.el[i], 'cx', ex); at(R.el[i], 'cy', ey);
      css(R.el[i], 'opacity', ((.25 + .75 * sm(clamp01(.5 + e3[2] / a))) * sm(seg(.6, .9, t))).toFixed(3));
    });
    /* the crossings: n_i x n_j, both ways, faded by how far round the back they are */
    const sqO = sm(seg(.78, .95, t));   /* only once the orbits are open: before, their crossings are not where the squares would be */
    let qi = 0;
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++){
      const A = rings[i].n, B = rings[j].n;
      let x = A[1] * B[2] - A[2] * B[1], y = A[2] * B[0] - A[0] * B[2], z = A[0] * B[1] - A[1] * B[0];
      const L = Math.hypot(x, y, z) || 1; x /= L; y /= L; z /= L;
      [1, -1].forEach(sgn => {
        /* (flattened like the orbits while they open) */
        const p3 = rot([sgn * x * a, sgn * y * a, sgn * z * a * flat]);
        const [wx, wy] = warp(cx + p3[0], cy + p3[1]);
        const rect = R.sq[qi++];
        at(rect, 'x', wx - 5); at(rect, 'y', wy - 5);
        /* over the horizon: eased, from fully in front to just behind */
        const vis = sm(clamp01((p3[2] / a + .18) / .5));
        css(rect, 'opacity', vis.toFixed(3));
      });
    }
    css(R.sq[0].parentNode, 'opacity', sqO.toFixed(3));
  }

  window.FOOTER = { config: CONFIG, mount, show };
})();
