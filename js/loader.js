/* ==========================================================================
   loader.js — the intro loader (Figma "Loader" storyboard, node 12180:24426).

   It runs ONCE, before the page, on top of everything. It is not a PAGE
   module: it has to start before the page modules mount and it outlives
   nothing — when it is gone, it is gone.

   THE SEQUENCE (fractions of CONFIG.duration, 3s by default, to 100%):
     .00 -> .08  the four corner ticks fade in, already in their small box
                 around the centre (no travel), and then blink
     .06 -> .18  "your experience is loading" / "you are almost there" type in
     .10 -> .56  the rings draw themselves (trim path): the small one from the
                 top, the two big ones from their top crossing outwards;
                 the bottom bars appear one by one
     .26 -> .40  the two phrases slide inwards and turn into
                 "// QREAM®" and "®FATQAT \\"
     .16 -> 1.0  PROGRESS: the percentage counts, the bars fill, the ring
                 around the small circle grows from the top
     .58 -> .82  the red squares land on the crossings, with their numbers;
                 once the cursor moves, each number is that square's distance
                 to the cursor in px, live
   At 100% (held at 99 until the page and the font have really loaded) the
   screen STAYS as it is and a red "CLICK TO START" tag appears in the
   middle. It then follows the cursor with a delay (CONFIG.tagLag), sitting
   above and to the right of the arrow. A click (or Enter / Space) lets the
   site in. Without "wait for click" it lets itself in after CONFIG.autoExit s.

   EVERYTHING IS A FUNCTION OF ONE CLOCK. Each frame computes every element's
   state from the time alone, so the preview speed dial slows the whole thing
   down evenly and nothing can drift. Only transform, opacity and a few SVG
   dash offsets change per frame.

   Titles and the rest wait for it: window.LOADER.done is a promise that
   resolves when the loader has left, and 'loader:done' fires on document.
   Reduced motion: no loader.
   ========================================================================== */
(function(){
  'use strict';

  const CONFIG = {
    on:          true,   // show the loader at all
    duration:    3,      // s from the first tick to 100%
    waitClick:   true,   // after 100%, wait for a click on "CLICK TO START"
    autoExit:    1.2,    // s the finished screen stays when not waiting for a click
    slowmo:      1,      // PREVIEW ONLY: 1 = real speed, 0.25 = four times slower
    tagLag:      0.25,   // s the CLICK TO START tag trails the cursor by (0 = glued to it)
    blink:       2,      // blinks per second of the box ticks
  };

  /* the stored console values for LOADER.* — read here, because the console
     attaches after this has already started */
  const edit = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])$/.test(location.hostname) ||
               location.protocol === 'file:' || /[?&]edit\b/.test(location.search);
  if (edit){
    try {
      const v = (JSON.parse(localStorage.getItem('neuroform.console.v1') || 'null') || {}).values || {};
      Object.keys(v).forEach(k => { const m = /^LOADER\.(\w+)$/.exec(k); if (m && m[1] in CONFIG) CONFIG[m[1]] = v[k]; });
    } catch (e) {}
  }

  const root = document.documentElement;
  let resolveDone;
  const done = new Promise(r => { resolveDone = r; });
  let rounds = 0;
  const finishAll = () => {
    /* a replay from the console lets the headline play again after it */
    if (rounds++ > 0 && window.TITLEFX) window.TITLEFX.replay();
    root.classList.remove('is-loading');
    resolveDone();
    document.dispatchEvent(new CustomEvent('loader:done'));
  };

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const noLoader = /[?&]noloader\b/.test(location.search);

  /* ---- the words ---------------------------------------------------------- */
  const TXT = {
    left0: 'building the portfolio', right0: 'loading the 3D archive',
    left1: '// yuvam®',            right1: '®kumar \\\\',
    tag: 'click to start',
  };
  const BAR_P = 7;

  /* squares on the crossings: which point, its number, which side the number sits */
  const SQUARES = [
    { at: 'top',    n: '142' }, { at: 'bottom', n: '112' },
    { at: 'sl',     n: '12', before: true },   // left of its square: outside the ring, clear of the progress ring
    { at: 'sr',     n: '61'  },
    { at: 'edgeL',  n: '12'  }, { at: 'edgeR',  n: '51', before: true },
  ];

  /* ---- small maths ---------------------------------------------------------- */
  const clamp01 = v => Math.min(1, Math.max(0, v));
  const lin = (a, b, x) => clamp01((x - a) / (b - a));
  const smooth = (a, b, x) => { const t = lin(a, b, x); return t * t * (3 - 2 * t); };
  const eio = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;   // in-out cubic
  const eo = t => 1 - Math.pow(1 - t, 3);
  const mix = (a, b, t) => a + (b - a) * t;

  /* the scrambled "typing" of a line: letters before the front are real, a
     few after it are random, the rest not there yet. `from` is what was
     there before (for the phrase that turns into another). */
  const POOL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  function typeText(to, p, now, from){
    from = from || '';
    const n = Math.max(to.length, from.length);
    const front = p * (n + 3);
    const tick = Math.floor(now / 45);
    let out = '';
    for (let i = 0; i < n; i++){
      if (i < front - 3) out += to[i] || '';
      else if (i < front){
        const c = to[i] || from[i] || '';
        out += c.trim() ? POOL[(i * 7 + tick * 13 + (i * tick) % 5) % POOL.length] : c;
      }
      else out += from[i] || '';
    }
    return p >= 1 ? to : out.replace(/\s+$/, '');
  }

  /* ---- markup ---------------------------------------------------------------- */
  let el = null, R = null, raf = 0, state = null, onResize = null;

  function build(){
    el = document.createElement('div');
    el.className = 'ldr';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.setAttribute('aria-label', 'Loading');
    const sq = SQUARES.map((s, i) =>
      `<div class="ldr__sq${s.before ? ' ldr__sq--before' : ''}" data-i="${i}"><i></i><span class="t">${s.n}</span></div>`).join('');
    el.innerHTML = `
      <div class="ldr__a">
        <i class="ldr__tick ldr__tick--tl"></i><i class="ldr__tick ldr__tick--tr"></i>
        <i class="ldr__tick ldr__tick--bl"></i><i class="ldr__tick ldr__tick--br"></i>
        <svg class="ldr__svg" aria-hidden="true">
          <defs>
            <radialGradient id="ldrArcG" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fdf4df" stop-opacity=".02"/><stop offset="1" stop-color="#fdf4df" stop-opacity=".22"/></radialGradient>
            ${[0,1,2,3].map(i => `<mask id="ldrM${i}"><circle class="ldr__trim" pathLength="1" fill="none" stroke="#fff" stroke-dasharray="1 1"/></mask>`).join('')}
          </defs>
          <circle class="ldr__c" mask="url(#ldrM0)"/>
          <circle class="ldr__c" mask="url(#ldrM1)"/>
          <circle class="ldr__c" mask="url(#ldrM2)"/>
          <circle class="ldr__arc" mask="url(#ldrM3)" stroke="url(#ldrArcG)"/>
        </svg>
        <p class="t ldr__txt ldr__txt--l"></p>
        <p class="t ldr__txt ldr__txt--r"></p>
        ${sq}
        <p class="t ldr__pct"></p>
        <div class="ldr__bars"><i class="ldr__bars-off"></i><i class="ldr__bars-on"></i></div>
      </div>
      <span class="t ldr__tag" aria-hidden="true">${TXT.tag}</span>
      <button class="ldr__enter" type="button">Enter portfolio</button>`;
    document.body.appendChild(el);

    const q = s => el.querySelector(s), qa = s => [...el.querySelectorAll(s)];
    R = {
      a: q('.ldr__a'),
      ticks: qa('.ldr__tick'),
      svg: q('.ldr__svg'), circles: qa('.ldr__c'), arc: q('.ldr__arc'), trims: qa('.ldr__trim'),
      grad: q('#ldrArcG'),
      txtL: q('.ldr__txt--l'), txtR: q('.ldr__txt--r'),
      sq: qa('.ldr__sq'), pct: q('.ldr__pct'),
      barsOff: q('.ldr__bars-off'), barsOn: q('.ldr__bars-on'),
      tag: q('.ldr__tag'), enter: q('.ldr__enter'),
    };
  }

  /* ---- geometry: everything placed from the viewport, the file's 1440x900
     numbers scaled by the width around the centre ------------------------- */
  let G = null;
  function layout(){
    const W = window.innerWidth, H = window.innerHeight;
    /* the file's 1440x900 composition, scaled uniformly to fit the window
       and centred: it never runs off a short window or into the bars, and
       nothing in it changes its relations to anything else */
    const s = Math.min(W / 1440, H / 900);
    const ox = (W - 1440 * s) / 2;
    const cx = W / 2, cy = H / 2;
    const rs = 185.97 * s, rb = 453 * s;          // small ring, the two big rings
    const bl = ox + rb, br = W - ox - rb;          // big ring centres (the composition's edges)
    const dy = Math.sqrt(Math.max(0, rb * rb - (cx - bl) * (cx - bl)));
    G = { W, H, s, cx, cy, rs, rb };

    R.svg.setAttribute('width', W); R.svg.setAttribute('height', H);
    R.svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const ring = (c, x, r) => { c.setAttribute('cx', x); c.setAttribute('cy', cy); c.setAttribute('r', r); };
    /* the progress ring sits INSIDE the small ring: 8px wide, its outer edge
       10px in from the small ring's line, so the two never touch */
    const ARC_GAP = 10, ARC_W = 8, ra = rs - 1 - ARC_GAP - ARC_W / 2;
    const ringsAt = [[cx, rs - .5], [bl, rb - .5], [br, rb - .5], [cx, ra]];
    R.circles.forEach((c, i) => ring(c, ringsAt[i][0], ringsAt[i][1]));
    ring(R.arc, cx, ra);
    R.trims.forEach((c, i) => {
      ring(c, ringsAt[i][0], ringsAt[i][1]);
      c.setAttribute('stroke-width', i === 3 ? 12 : 6);
      /* where each trim path starts: the small ring and the progress ring at
         the top; the big rings at their top crossing (the "142" square),
         the left one drawn clockwise, the right one mirrored */
      const aTop = Math.atan2(-dy, cx - bl) * 180 / Math.PI;
      const tr = i === 1 ? `rotate(${aTop} ${bl} ${cy})`
               : i === 2 ? `translate(${2 * br} 0) scale(-1 1) rotate(${aTop} ${br} ${cy})`
               : `rotate(-90 ${ringsAt[i][0]} ${cy})`;
      c.setAttribute('transform', tr);
    });
    R.grad.setAttribute('cx', cx); R.grad.setAttribute('cy', cy);
    R.grad.setAttribute('r', ra + ARC_W / 2);
    R.grad.setAttribute('fr', Math.max(0, ra - ARC_W / 2));

    /* the crossings */
    const pts = {
      top: [cx, cy - dy], bottom: [cx, cy + dy],
      sl: [cx - rs, cy], sr: [cx + rs, cy],
      edgeL: [bl - rb, cy], edgeR: [br + rb, cy],
    };
    G.sqAt = SQUARES.map(q => pts[q.at]);
    R.sq.forEach((e, i) => {
      const p = pts[SQUARES[i].at];
      e.style.left = (p[0] - 5).toFixed(1) + 'px';
      e.style.top = (p[1] - 5).toFixed(1) + 'px';
    });

    /* bottom bars: 2px every 7px from x5 */
    G.bars = Math.max(1, Math.floor((W - 10 + 5) / BAR_P));
    /* their height: the file's 32px (16px unfilled) where the screen is tall
       enough, shorter where the bottom square would sit on them — the bars'
       top stays 8px under that square. The percentage rides 15px above. */
    const sqBottom = cy + dy + 5;
    const hOn = Math.max(6, Math.min(32, H - 5 - sqBottom - 8));
    el.style.setProperty('--bar-h', hOn.toFixed(1) + 'px');
    el.style.setProperty('--pct-top', (H - 5 - hOn - 15).toFixed(1) + 'px');

    /* the phrases' travel: left one from x5 to 172/1440, right one from the
       right edge to 173/1440 in from it */
    G.moveL = ox + 172 * s - 5;
    G.moveR = ox + 173 * s - 5;

    /* the tag waits in the middle until the cursor moves */
    if (!hasPointer){ tagCX = cx - 31; tagCY = cy - 6; }
  }

  /* ---- one frame of the intro, from u = clock / duration ------------------ */
  const TXT_IN = [.06, .18], TXT_MOVE = [.26, .40], PROG = .16, SQ = [.58, .76];
  /* rings: [start, end] of each one's trim path — small, big left, big right */
  const LINES = [[.10, .52], [.10, .52], [.10, .52]];   /* all three draw together, one ease */
  const eq = t => t < .5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;   // in-out quart
  function boxPos(i){   // the ticks' box: 158px square around the centre (641..799 x 371..529 on 1440x900)
    const { cx, cy } = G, h = 79;
    return [i % 2 ? cx + h - 6 : cx - h, i > 1 ? cy + h - 6 : cy - h];
  }

  function frameA(u, now, sec){
    /* 1. corner ticks: fade in where they stay, then blink */
    const tIn = smooth(0, .08, u);
    const blinkOn = u < .12 || Math.floor(sec * CONFIG.blink * 2) % 2 === 0;
    R.ticks.forEach((t, i) => {
      const c = boxPos(i);
      t.style.transform = `translate3d(${c[0].toFixed(2)}px,${c[1].toFixed(2)}px,0)`;
      t.style.opacity = (tIn * (blinkOn ? 1 : 0.15)).toFixed(3);
    });

    /* 3. the two phrases: type in, then slide and turn into the names */
    const pin = lin(TXT_IN[0], TXT_IN[1], u), pmv = lin(TXT_MOVE[0], TXT_MOVE[1], u), em = eio(pmv);
    const setTxt = (e, s) => { if (e.textContent !== s) e.textContent = s; };
    if (pmv <= 0){
      setTxt(R.txtL, pin > 0 ? typeText(TXT.left0, pin, now) : '');
      setTxt(R.txtR, pin > 0 ? typeText(TXT.right0, pin, now) : '');
    } else {
      setTxt(R.txtL, typeText(TXT.left1, pmv, now, TXT.left0));
      setTxt(R.txtR, typeText(TXT.right1, pmv, now, TXT.right0));
    }
    R.txtL.style.transform = `translate3d(${(G.moveL * em).toFixed(2)}px,0,0)`;
    R.txtR.style.transform = `translate3d(${(-G.moveR * em).toFixed(2)}px,0,0)`;

    /* 4. circles draw themselves; the small one first */
    const draws = LINES.map(l => eq(lin(l[0], l[1], u)));
    draws.forEach((d, i) => R.trims[i].setAttribute('stroke-dashoffset', (1 - d).toFixed(4)));

    /* progress 0..1 from PROG to the end */
    const p = lin(PROG, 1, u);
    R.trims[3].setAttribute('stroke-dashoffset', (1 - p).toFixed(4));
    const pctOn = u >= PROG;
    R.pct.style.opacity = pctOn ? '1' : '0';
    const pctText = String(Math.floor(p * 100 + 1e-6));
    if (R.pct.textContent !== pctText) R.pct.textContent = pctText;
    const off = Math.round(eo(lin(PROG, PROG + .16, u)) * G.bars);
    const on = Math.min(off, Math.round(p * G.bars));
    R.barsOff.style.width = (off * BAR_P) + 'px';
    R.barsOn.style.width = (on * BAR_P) + 'px';

    /* 5. red squares, one after another, their numbers typed in */
    R.sq.forEach((e, i) => {
      const a = SQ[0] + i * .02, k = lin(a, a + .06, u);
      e.style.opacity = k > 0 ? '1' : '0';
      e.firstChild.style.transform = `scale(${(0.4 + 0.6 * eo(k)).toFixed(3)})`;
      const lab = e.lastChild, s = SQUARES[i].n;
      /* once typed in, and once the cursor has moved: the number is the
         square's distance to the cursor in px — it changes as the hand moves */
      const typed = u >= a + .08;
      const live = typed && hasPointer ? String(Math.round(Math.hypot(ptrX - G.sqAt[i][0], ptrY - G.sqAt[i][1]))) : s;
      const want = k > 0 ? (typed ? live : typeText(s, lin(a + .02, a + .08, u), now)) : '';
      if (lab.textContent !== want) lab.textContent = want;
    });
  }

  /* ---- CLICK TO START --------------------------------------------------------
     Appears in the middle at 100%, then trails the cursor: eased toward it,
     time-based, so it arrives a moment after the arrow. */
  let tagX = 0, tagY = 0, tagCX = 0, tagCY = 0, ptrX = 0, ptrY = 0, hasPointer = false;
  function frameTag(k, dt){
    R.tag.style.opacity = eo(k).toFixed(3);
    if (hasPointer && G){
      const f = CONFIG.tagLag > 0 ? 1 - Math.exp(-(dt || 0) / CONFIG.tagLag) : 1;
      /* inside the small ring it follows the arrow, above and to its right as
         in the file (+1, -15); outside the ring it lets go and is pulled back
         to the ring's centre, like a magnet */
      const inside = Math.hypot(tagX - G.cx, tagY - G.cy) <= G.rs;
      const tx = inside ? tagX + 1 : G.cx - 31, ty = inside ? tagY - 15 : G.cy - 6;
      tagCX += (tx - tagCX) * f; tagCY += (ty - tagCY) * f;
    }
    R.tag.style.transform = `translate3d(${tagCX.toFixed(2)}px,${tagCY.toFixed(2)}px,0)`;
  }

  /* ---- the clock ------------------------------------------------------------- */
  const ready = { page: document.readyState === 'complete', fonts: !document.fonts };
  window.addEventListener('load', () => { ready.page = true; }, { once: true });
  /* and the 3D: its models are the heaviest thing on the page. It gets 12s;
     after that the site opens without waiting (the 3D appears when it can). */
  const t3d = performance.now();
  const sceneReady = () => !!window.__nf3d || !window.NF_HOST || performance.now() - t3d > 12000;
  if (document.fonts) document.fonts.ready.then(() => { ready.fonts = true; }, () => { ready.fonts = true; });

  const TAG_IN = .3, EXIT = .5;
  function start(){
    if (el) stop();
    build();
    layout();
    onResize = () => layout();
    window.addEventListener('resize', onResize);
    const onMove = ev => {
      if (!hasPointer){ ptrX = ev.clientX; ptrY = ev.clientY; }
      tagX = ev.clientX; tagY = ev.clientY; hasPointer = ev.pointerType !== 'touch';
    };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('click', () => leave());
    el.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); leave(); } });
    hasPointer = false; layout();
    state = { clock: 0, last: 0, phase: 'a', idleAt: 0, exitAt: 0, sec: 0 };
    root.classList.add('is-loading');
    raf = requestAnimationFrame(loop);
  }

  function leave(){
    if (!state || state.phase !== 'idle') return;
    state.phase = 'exit'; state.exitAt = state.sec;
  }

  function loop(now){
    raf = requestAnimationFrame(loop);
    const st = state;
    const dt = st.last ? Math.min(.1, (now - st.last) / 1000) : 0;
    st.last = now;
    const rate = Math.max(.02, CONFIG.slowmo || 1);
    st.sec += dt * rate;
    const D = Math.max(.3, CONFIG.duration);
    const isReady = ready.page && ready.fonts && sceneReady();
    /* the cursor as the numbers see it: eased a little, so they roll rather than jump */
    const fp = 1 - Math.exp(-dt / .08);
    ptrX += (tagX - ptrX) * fp; ptrY += (tagY - ptrY) * fp;

    if (st.phase === 'a'){
      /* hold at 99% until the page is really there */
      const hold = D * (PROG + .99 * (1 - PROG));
      st.clock += dt * rate;
      if (!isReady && st.clock > hold) st.clock = hold;
      frameA(Math.min(1, st.clock / D), now, st.sec);
      if (st.clock >= D){
        st.phase = 'idle'; st.idleAt = st.sec;
        el.setAttribute('aria-label', 'Loaded. Click to start');
        el.classList.add('is-idle');
        R.enter.focus({ preventScroll: true });
      }
      return;
    }
    /* finished: the screen holds (the ticks keep blinking), the tag is out */
    frameA(1, now, st.sec);
    frameTag(lin(0, TAG_IN, st.sec - st.idleAt), dt);
    if (st.phase === 'idle' && !CONFIG.waitClick && st.sec - st.idleAt >= CONFIG.autoExit) leave();
    if (st.phase === 'exit'){
      const k = lin(0, EXIT, st.sec - st.exitAt);
      el.style.opacity = (1 - eo(k)).toFixed(3);
      if (k >= 1){ stop(); finishAll(); }
    }
  }

  function stop(){
    cancelAnimationFrame(raf); raf = 0;
    if (onResize) window.removeEventListener('resize', onResize);
    if (el) el.remove();
    el = null; state = null;
  }

  function skip(){ if (el){ stop(); finishAll(); } }
  function replay(){ start(); }
  function apply(){ if (!CONFIG.on) skip(); }

  window.LOADER = { config: CONFIG, apply, replay, skip, done, get active(){ return !!el; } };

  /* the old loader is retired: the home page's preloader is the skull (js/intro.js) */
  CONFIG.on = false;
  if (!CONFIG.on || reduced || noLoader){ finishAll(); return; }
  /* body exists: this file is included at the top of <body> */
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
