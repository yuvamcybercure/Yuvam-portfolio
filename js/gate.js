/* ==========================================================================
   gate.js — PHONES (Figma 15991:18887): no mobile site. A phone gets one
   screen: the light skull (js/preskull.js, the same mesh as the
   preloader's) turning slowly round its own upright, the HUD's frame,
   "The experience is best viewed on desktop" and a Get in touch button
   (LinkedIn, as the Contact page's card). The heavy 3D is never loaded.
   Loaded in the <head> of every page, so the flag is set before anything.
   ========================================================================== */
(function(){
  'use strict';
  const phone = window.matchMedia('(max-width: 720px)').matches || (window.matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) <= 820);
  if (!phone) return;
  window.NF_GATE = true;
  const root = document.documentElement;
  root.classList.add('nf-gate');
  const LINKEDIN = 'https://www.linkedin.com/in/yuvam-kumar-637712227';
  function build(){
    const g = document.createElement('div');
    g.className = 'gate';
    g.innerHTML = `
      <canvas class="gate-skull" aria-hidden="true"></canvas>
      <i class="gate-rule gate-rule--v"></i><i class="gate-rule gate-rule--h"></i>
      <img class="gate-m gate-brk gate-brk--tl" src="assets/svg/bracket-tl.svg" alt=""><img class="gate-m gate-brk gate-brk--tr" src="assets/svg/bracket-tr.svg" alt="">
      <img class="gate-m gate-brk gate-brk--bl" src="assets/svg/bracket-bl.svg" alt=""><img class="gate-m gate-brk gate-brk--br" src="assets/svg/bracket-br.svg" alt="">
      <img class="gate-m gate-tee gate-tee--t" src="assets/svg/tee-top.svg" alt=""><img class="gate-m gate-tee gate-tee--b" src="assets/svg/tee-bottom.svg" alt="">
      <img class="gate-m gate-tee gate-tee--l" src="assets/svg/tee-left.svg" alt=""><img class="gate-m gate-tee gate-tee--r" src="assets/svg/tee-right.svg" alt="">
      <h1 class="gate-title"><span>This portfolio</span><span>is best viewed</span><span>on desktop</span></h1>
      <p class="gate-lbl gate-lbl--l">Full Stack Engineer</p><p class="gate-lbl gate-lbl--r">AI Builder</p>
      <a class="gate-cta" href="mailto:yuvamk6@gmail.com"><span>Get in touch</span></a>`;
    document.body.appendChild(g);
    /* the site's grain (cream specks), stronger here: drawn once */
    const T = 192, c = document.createElement('canvas'); c.width = c.height = T;
    const cx = c.getContext('2d'), img = cx.createImageData(T, T), d = img.data;
    for (let i = 0; i < d.length; i += 4){ const v = Math.random() < .06 ? .35 + Math.random() * .65 : 0; d[i] = 253; d[i + 1] = 244; d[i + 2] = 223; d[i + 3] = 255 * v; }
    cx.putImageData(img, 0, 0);
    c.toBlob(b => { if (b){ const n = document.createElement('i'); n.className = 'gate-grain'; n.style.backgroundImage = `url(${URL.createObjectURL(b)})`; g.appendChild(n); } });
    /* the skull: the light one, sharp, turning */
    const s = document.createElement('script'); s.src = 'js/preskull.js?gate'; document.body.appendChild(s);
    play(g);
  }
  /* the way in, as on the desktop: the frame draws, the title dissolves in line
     by line (the site's reveal), the labels and the button rise */
  function play(g){
    const q = s => [...g.querySelectorAll(s)];
    const E = 'cubic-bezier(.215,.61,.355,1)';
    q('.gate-m, .gate-rule').forEach((el, i) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: 200 + i * 50, easing: E, fill: 'backwards' }));
    const lines = q('.gate-title span');
    lines.forEach(l => { l.style.opacity = '0'; });
    const t0 = performance.now() + 700, DUR = 800, GAP = 280;
    (function step(now){
      let done = true;
      lines.forEach((l, i) => {
        const t = Math.min(1, Math.max(0, (now - t0 - i * GAP) / DUR));
        if (t < 1) done = false;
        l.style.opacity = t > 0 ? '1' : '0';
        l.style.filter = t > 0 && t < 1 && window.REVEALS ? window.REVEALS.fx(l, t, 30) : '';
        if (t >= 1 && window.REVEALS) window.REVEALS.clear(l);
      });
      if (!done) requestAnimationFrame(step);
    })(performance.now());
    q('.gate-lbl, .gate-cta').forEach((el, i) => el.animate([{ opacity: 0, transform: 'translate3d(0,10px,0)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: 1700 + i * 100, easing: E, fill: 'backwards' }));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build, { once: true });
  else build();
  /* its look, here so it is there before the first paint */
  const st = document.createElement('style');
  st.textContent = `
html.nf-gate, html.nf-gate body{ height:100%; overflow:hidden; background:#000; }
html.nf-gate body > *:not(.gate):not(script):not(style){ display:none !important; }
.gate{ position:fixed; inset:0; background:#000; color:#fdf4df; overflow:hidden; font-family:'PP Formula Condensed', sans-serif; font-weight:900; }
.gate-skull{ position:absolute; left:0; top:0; width:100%; height:100%; transform:translateY(-13%); pointer-events:none; }
.gate-rule{ position:absolute; background:rgba(253,244,223,.12); }
.gate-rule--v{ left:50%; top:87px; bottom:39px; width:1px; }
.gate-m{ object-fit:contain; }
.gate-rule--h{ left:46px; right:46px; top:calc(70.4% + 1px); height:1px; }
.gate-grain{ position:absolute; inset:0; pointer-events:none; background-size:192px; opacity:.16; image-rendering:pixelated; }
.gate-m{ position:absolute; width:17px; height:17px; }
.gate-brk--tl{ left:5px; top:10px; } .gate-brk--tr{ right:5px; top:10px; }
.gate-brk--bl{ left:5px; bottom:30px; } .gate-brk--br{ right:5px; bottom:30px; }
.gate-tee{ width:17px; height:9px; } .gate-tee--t{ left:calc(50% - 8.5px); top:10px; } .gate-tee--b{ left:calc(50% - 8.5px); bottom:30px; }
.gate-tee--l, .gate-tee--r{ width:9px; height:17px; top:calc(70.4% - 8px); } .gate-tee--l{ left:10px; } .gate-tee--r{ right:10px; }
.gate-title{ position:absolute; left:0; right:0; top:65.5%; margin:0; text-align:center; text-transform:uppercase; font-size:30px; line-height:.88; letter-spacing:-.01em; font-weight:900; }
.gate-title span{ display:block; }
.gate-lbl{ position:absolute; bottom:47px; margin:0; font-size:12px; line-height:1; text-transform:uppercase; }
.gate-lbl--l{ left:22px; } .gate-lbl--r{ right:22px; }
.gate-cta{ position:absolute; left:5px; right:5px; bottom:5px; height:20px; display:grid; place-items:center; background:#fdf4df; color:#000; text-decoration:none; font-size:12px; text-transform:uppercase; }`;
  (document.head || document.documentElement).appendChild(st);
})();
