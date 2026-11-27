/* ==========================================================================
   about.js — the About page's ticket section, from the Figma storyboard
   (page "Neuroform®", section "About", 12281:24169).

   "A ticket to a healthy life": the whole page is a ticket that comes out of
   the mask's box. Everything is a pure function of the page clock p
   (js/scroll.js, the same smooth scroll as the home page):

     p 0-1      the stub is pulled, torn off along the perforation, flips to
                its barcode side and flies away; the ticket slides to the
                centre; the FILTRATION lists leave; the red ring comes in
     p 1-2.2    the ticket scrolls up to its gauge panel
     p 2.2-5.2  the panel holds; three gauges in turn, each filling with the
                scroll: ASSISTED OXYGEN SATURATION (red dots), ADAPTIVE
                AIRFLOW REGULATION (green bars), DYNAMIC AIR INTAKE CONTROL
                (red arc). The side thumbnails 001-003 follow.
     p 5.2-6.4  on to the stamps panel
     p 6.4-10.2 stamps stick on as they come up, peel off as they leave
     p 10.2-11.2 the ticket's end scrolls up and rolls itself away
     p 11.05-11.4 the ring fades out
     p 11.45-12.6 the game (js/about-game.js) draws its three routes (trim
                path), then its title and labels come in
     p 12.6     the OXYGEN DELIVERY FRAMEWORK (interactive)

   The big red ring behind the ticket is the page's progress bar.
   Layout is the file's: the ticket is 458 wide, centred; Y in px.
   ========================================================================== */
(function(){
  'use strict';
  const sec = document.querySelector('.ab');
  if (!sec) return;
  const root = document.documentElement;

  /* ---- helpers (the home page's, same meaning) --------------------------- */
  const clamp01 = v => Math.min(1, Math.max(0, v));
  const seg = (a, b, p) => clamp01((p - a) / (b - a));
  const mix = (a, b, t) => a + (b - a) * t;
  const sm = t => t * t * (3 - 2 * t);
  const ge = n => (window.gsap && gsap.parseEase(n)) || null;
  const eio = ge('power3.inOut') || (t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const eo = ge('power3.out') || (t => 1 - Math.pow(1 - t, 3));
  const css = (el, k, v) => { if (el.style[k] !== v) el.style[k] = v; };
  const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

  /* a seeded random, so the barcodes and the QR are the same on every load */
  function rng(seed){ let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /* ---- the ticket's geometry (ticket px, 458 wide) ------------------------ */
  const TW = 458;
  const H = { stub: 167, about: 610, gauge: 900, stamps: 900, end: 545 };
  const Y = { about: H.stub };
  Y.gauge = Y.about + H.about; Y.stamps = Y.gauge + H.gauge; Y.end = Y.stamps + H.stamps; Y.total = Y.end + H.end;

  const SLASH = 'M116.182 114H103V92.7429L147.818 37.4743V21H161V42.2571L116.182 97.5257V114Z';

  /* ---- generated graphics -------------------------------------------------- */
  function barcode(w, hgt, seed, vertical, redTop){
    const r = rng(seed); let x = 0, bars = '';
    while (x < w - 2){
      const bw = 1 + Math.floor(r() * 4), gap = 1 + Math.floor(r() * 3);
      if (x + bw > w) break;
      bars += vertical ? `<rect x="0" y="${x}" width="${hgt}" height="${bw}"/>` : `<rect x="${x}" y="0" width="${bw}" height="${hgt}"/>`;
      x += bw + gap;
    }
    const vb = vertical ? `0 0 ${hgt} ${w}` : `0 0 ${w} ${hgt}`;
    return `<svg class="bc" viewBox="${vb}" preserveAspectRatio="none" aria-hidden="true">${redTop ? '' : ''}<g fill="#000">${bars}</g></svg>`;
  }
  function qrStrip(w, hgt, seed){
    const r = rng(seed), c = 6, cols = Math.floor(w / c), rows = Math.floor(hgt / c);
    let s = '';
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++){
      const blk = Math.floor(i / 10);
      const inFinder = (i % 70 < 7 && (j < 7 || j >= rows - 7)) ;
      if (inFinder){
        const ii = i % 70, jj = j < 7 ? j : j - (rows - 7);
        const ring = ii === 0 || ii === 6 || jj === 0 || jj === 6, core = ii >= 2 && ii <= 4 && jj >= 2 && jj <= 4;
        if (ring || core) s += `<rect x="${i * c}" y="${j * c}" width="${c}" height="${c}"/>`;
        continue;
      }
      if (r() < .46 + .1 * Math.sin(blk)) s += `<rect x="${i * c}" y="${j * c}" width="${c}" height="${c}"/>`;
    }
    return `<svg class="qr" viewBox="0 0 ${cols * c} ${rows * c}" aria-hidden="true"><g fill="#000">${s}</g></svg>`;
  }

  /* ---- markup ---------------------------------------------------------------- */
  const SQ = [ // the slash's corner markers: [x, y, label, label side]
    [344, 236, '142', 'r'], [298, 236, '12', 'l'], [296, 292, '67', 'l'], [344, 308, '193', 'r'],
    [187, 503, '193', 'r'], [185, 559, '193', 'r'], [140, 559, '193', 'l'], [140, 487, '193', 'l'],
  ];
  const frameLines = (top, notchY, right, thumbs) => `
    <i class="tk-ln" style="left:21px;top:${top}px;width:2px;height:${notchY - top + 2}px"></i>
    <i class="tk-ln" style="left:21px;top:${notchY}px;width:59px;height:2px"></i>
    <i class="tk-ln" style="left:78px;top:${notchY}px;width:2px;height:calc(100% - ${notchY}px)"></i>
    <i class="tk-ln" style="left:435px;top:${top}px;width:2px;height:${right ? notchY - top + 2 : 'calc(100% - ' + top + 'px)'}"></i>
    ${right ? `<i class="tk-ln" style="left:378px;top:${notchY}px;width:59px;height:2px"></i><i class="tk-ln" style="left:378px;top:${notchY}px;width:2px;height:calc(100% - ${notchY}px)"></i>` : ''}
    <div class="tk-icons" style="left:28px;top:${notchY - 21}px"><img src="assets/svg/recycle.svg" alt=""><img class="inv" src="assets/svg/warning.svg" alt=""></div>
    <div class="tk-bcv" style="left:21px;top:${notchY + 22}px;height:262px"><i class="red"></i>${barcode(262, 39, top + notchY, true)}</div>`;
  const xy = notchY => `<p class="t tk-lbl" data-lines style="left:85px;top:${notchY}px">x&nbsp;&nbsp;x124</p><p class="t tk-lbl" data-lines style="left:347px;top:${notchY}px">312&nbsp;&nbsp;y</p>`;

  const GAUGES = [
    { title: 'Kinetik HRM', color: '#ff0000' },
    { title: 'JobSync AI', color: '#00c05a' },
    { title: 'FarmGenius', color: '#ff0000' },
  ];
  const STAMPS = ['0046', '0082', '0071', '0096', '0024', '0016'];
  /* the FILTRATION lists: four blocks (the file's 5 / 17 / 12 / 12 lines),
     every line its own word, none repeated */
  const FL = [
    { title: 'Frontend', words: ['React', 'Next.js', 'TypeScript', 'Tailwind', 'Redux'] },
    { title: 'Backend', words: ['Node.js', 'Express', 'NestJS', 'MongoDB', 'PostgreSQL', 'Redis', 'Socket.io', 'REST', 'GraphQL', 'JWT', 'Prisma', 'Docker', 'AWS', 'CI/CD', 'Testing', 'Caching', 'Linux'] },
    { title: 'AI', words: ['GPT-4 Vision', 'OpenAI', 'LangChain', 'RAG', 'Embeddings', 'PyTorch', 'Scikit-learn', 'NLP', 'Computer Vision', 'Prompting', 'Automation', 'Ranking'] },
    { title: 'Mobile', words: ['React Native', 'Expo', 'Android', 'iOS', 'Offline', 'GPS', 'Camera', 'Push', 'Storage', 'Navigation', 'Biometrics', 'Maps'] },
    /* more, so the column keeps scrolling while the stub is torn off */
    { title: 'Systems', words: ['Microservices', 'Queues', 'WebSockets', 'Cron', 'Logging', 'Metrics', 'Caching', 'Rate limit', 'Auth', 'RBAC', 'Search', 'Indexing', 'Streaming', 'Observability'] },
    { title: 'Cloud', words: ['Render', 'Vercel', 'GitHub Actions', 'S3', 'CloudFront', 'Lambda', 'EC2', 'Nginx', 'CDN', 'SSL', 'Domains', 'Backup'] },
    { title: 'Data', words: ['SQL', 'NoSQL', 'Aggregation', 'Pipelines', 'ETL', 'Validation', 'Migration', 'Seeding', 'Analytics', 'Dashboards', 'Reports', 'Warehousing', 'Indexes', 'Sync'] },
    { title: 'Delivery', words: ['Agile', 'Git', 'Review', 'Release', 'QA', 'Sprint', 'Docs', 'Demo', 'Deploy', 'Monitor', 'Rollback'] },
  ];

  sec.innerHTML = `
    <div class="ab-fl" aria-hidden="true">${(() => { let n = 0; const d = () => `style="--d:${Math.min(1.6, (n++) * .035).toFixed(3)}"`; return FL.map((b, k) => `
      <div class="ab-fl__blk"><p class="t"><i ${d()}>${b.title}</i></p><p class="t ab-fl__n"><i ${d()}>${String(k + 1).padStart(2, '0')}</i></p>
        <ul>${b.words.map(w => { const v = d(); return `<li ${v}><span class="t"><i ${v}>${w}</i></span></li>`; }).join('')}</ul></div>`).join(''); })()}
    </div>
    <svg class="ab-ring" aria-hidden="true">
      <defs><mask id="ab-ring-m"><circle class="ab-ring__m" fill="none" stroke="#fff" stroke-width="40" pathLength="1"/></mask><mask id="ab-ring-mb"><circle class="ab-ring__mb" fill="none" stroke="#fff" stroke-width="40" pathLength="1"/></mask></defs>
      <circle class="ab-ring__base" fill="none" mask="url(#ab-ring-mb)"/>
      <circle class="ab-ring__red" fill="none" mask="url(#ab-ring-m)"/>
    </svg>

    <div class="tk">
      <div class="tk-stub">
        <div class="tk-stub__face tk-stub__front">
          <p class="t tk-lbl" style="left:21px;top:40px">Yuvam</p>
          <p class="t tk-lbl" style="right:21px;top:40px">Full stack</p>
          <div class="tk-qr">${qrStrip(418, 62, 7)}</div>
        </div>
        <div class="tk-stub__face tk-stub__back">
          <p class="t tk-lbl" style="left:21px;top:52px">Yuvam</p>
          <p class="t tk-lbl" style="right:21px;top:22px">AI builder</p>
          <div class="tk-bch">${barcode(300, 60, 31, false)}</div>
        </div>
        <i class="tk-perf" aria-hidden="true"></i>
      </div>

      <div class="tk-body">
        <section class="tk-sec tk-sec--about" style="height:${H.about}px">
          <i class="tk-ln" style="left:23px;top:26px;width:412px;height:2px"></i>
          ${frameLines(26, 302, false)}
          <h1 class="tk-about"><span>About</span></h1>
          <img class="tk-heart" src="assets/img/about/heart.png" alt="" width="94" height="67">
          <img class="tk-lockup" src="assets/svg/oxygen-lockup.svg" alt="Yuvam Kumar">
          <p class="t tk-lede" data-lines>Software developer, full-stack engineer and AI builder. B.Tech Information Technology, CGPA 7.07. Building products from first commit to production.</p>
          <svg class="tk-slash" viewBox="103 21 58 93" preserveAspectRatio="none" aria-hidden="true"><path d="${SLASH}"/></svg>
          ${SQ.map(([x, y, n, s]) => `<span class="tk-sq" style="left:${x - 5}px;top:${y - 5}px"><i></i><b class="t tk-sq__n tk-sq__n--${s}">${n}</b></span>`).join('')}
          <p class="t tk-lbl" data-lines style="left:85px;top:592px">2026</p>
          <p class="t tk-lbl" data-lines style="right:28px;top:592px">Roll the ticket</p>
        </section>

        <section class="tk-sec tk-sec--gauge" style="height:${H.gauge}px">
          ${frameLines(0, 595, true)}
          <img class="tk-tee" src="assets/svg/tee-left.svg" style="left:28px;top:391px" alt="">
          <img class="tk-tee" src="assets/svg/tee-right.svg" style="left:421px;top:391px" alt="">
          <span class="tk-badge"><img src="assets/img/mask-2.png" alt=""></span>
          <div class="tk-titles">${GAUGES.map((g, i) => `<h2 class="tk-title" data-g="${i}">${g.title}</h2>`).join('')}</div>
          <div class="tk-gauge"><i class="tk-gauge__ticks"></i><canvas class="tk-gauge__cv"></canvas></div>
          <p class="t tk-lbl tk-en" data-lines>7.07 CGPA</p>
          ${xy(595)}
          <div class="tk-thumbs">${GAUGES.map((g, i) => `<div class="tk-th" data-g="${i}"><span class="tk-th__c"><canvas></canvas></span><b class="t">00${i + 1}</b></div>`).join('')}</div>
          <p class="t tk-foot" data-lines>Kinetik HRM scaled to 1M+ lines of TypeScript; JobSync AI cut sourcing effort by 80%+. CyberCure invoice matching removed 70% of manual verification.</p>
        </section>

        <section class="tk-sec tk-sec--stamps" style="height:${H.stamps}px">
          ${frameLines(0, 595, true)}
          <img class="tk-tee" src="assets/svg/tee-left.svg" style="left:28px;top:391px" alt="">
          <img class="tk-tee" src="assets/svg/tee-right.svg" style="left:421px;top:391px" alt="">
          ${xy(595)}
          <p class="t tk-foot tk-foot--c" data-lines>Open to new opportunities</p>
        </section>

        <section class="tk-sec tk-sec--end" style="height:${H.end}px">
          ${frameLines(0, 240, true)}
          <img class="tk-tee" src="assets/svg/tee-left.svg" style="left:28px;top:36px" alt="">
          <img class="tk-tee" src="assets/svg/tee-right.svg" style="left:421px;top:36px" alt="">
          <h2 class="tk-endword">Yuvam</h2>
          ${xy(240)}
          <span class="tk-reg" aria-hidden="true">®</span>
          <p class="t tk-foot tk-foot--c" style="top:505px" data-lines>Open to new opportunities</p>
        </section>
      </div>
    </div>

    <div class="tk-stamps" aria-hidden="true">${STAMPS.map(n => `
      <div class="tk-stamp"><div class="tk-stamp__in"><img src="assets/img/about/stamp-${n}.png" alt=""><b class="t">${n}.png</b><i></i></div></div>`).join('')}
    </div>`;

  const q = s => sec.querySelector(s), qa = s => [...sec.querySelectorAll(s)];
  const R = {
    fl: q('.ab-fl'), ring: q('.ab-ring'), ringBase: q('.ab-ring__base'), ringRed: q('.ab-ring__red'), ringMask: q('.ab-ring__m'), ringMaskB: q('.ab-ring__mb'),
    tk: q('.tk'), stub: q('.tk-stub'), body: q('.tk-body'),
    gauge: q('.tk-gauge__cv'), titles: qa('.tk-title'), thumbs: qa('.tk-th'), thumbCv: qa('.tk-th canvas'),
    stamps: qa('.tk-stamp'), stampsBox: q('.tk-stamps'), about: q('.tk-about'), endword: q('.tk-endword'),
  };

  /* ---- THE LIQUID REVEAL (the home page's, same numbers) ------------------- */
  const gooSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  gooSvg.setAttribute('width', '0'); gooSvg.setAttribute('height', '0'); gooSvg.style.position = 'absolute';
  document.body.appendChild(gooSvg);
  function makeGoo(el, size){
    const id = 'ab-goo-' + Math.random().toString(36).slice(2, 8);
    gooSvg.insertAdjacentHTML('beforeend', `<filter id="${id}" x="-20%" y="-40%" width="140%" height="180%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="0"/><feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0"/></filter>`);
    const f = gooSvg.lastElementChild;
    return { el, blur: f.firstElementChild, mat: f.lastElementChild, id, size, last: -1, v: 0 };
  }
  const REVEAL = { dur: 0.8 };
  function goo(g, on, dt){
    g.v = Math.min(REVEAL.dur, Math.max(0, g.v + (on ? dt : -dt)));
    /* the site's text reveal (js/reveals.js): the same one as on the home page */
    if (window.REVEALS && window.REVEALS.on()){
      const t = g.v / REVEAL.dur;
      g.last = -1; g.el.style.transform = '';
      g.el.style.opacity = t > 0 ? '1' : '0';
      g.el.style.filter = t > 0 && t < 1 ? window.REVEALS.fx(g.el, t, g.size) : '';
      if (t >= 1) window.REVEALS.clear(g.el);
      return;
    }
    const q = Math.round(g.v / REVEAL.dur * 200) / 200;
    if (q === g.last) return; g.last = q;
    if (q >= 1){ g.el.style.filter = ''; g.el.style.opacity = '1'; g.el.style.transform = ''; return; }
    if (q <= 0){ g.el.style.opacity = '0'; return; }
    const left = 1 - eo(q), k = 1 + 23 * sm(clamp01(q / .2));
    g.blur.setAttribute('stdDeviation', (.12 * g.size * Math.pow(left, 1.15)).toFixed(2));
    g.mat.setAttribute('values', `1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${k.toFixed(2)} ${(-(k - 1) / 2).toFixed(3)}`);
    g.el.style.filter = `url(#${g.id})`;
    g.el.style.opacity = sm(clamp01(q / .1)).toFixed(3);
    g.el.style.transform = `scaleX(${(1 - .07 * left).toFixed(4)})`;
  }
  const G = { about: makeGoo(R.about, 116), end: makeGoo(R.endword, 64), titles: R.titles.map(t => makeGoo(t, 64)) };

  /* ---- the gauges ------------------------------------------------------------ */
  const DPR = Math.min(1.15, window.devicePixelRatio || 1);
  function sizeCanvas(cv, w, hgt){ cv.width = Math.round(w * DPR); cv.height = Math.round(hgt * DPR); cv.style.width = w + 'px'; cv.style.height = hgt + 'px'; const c = cv.getContext('2d'); c.setTransform(DPR, 0, 0, DPR, 0, 0); return c; }
  const gc = sizeCanvas(R.gauge, 297, 297);
  const tcs = R.thumbCv.map(cv => sizeCanvas(cv, 47, 47));

  /* each draws into a circle of diameter d, filled to t (0..1) */

  /* GOING OUT (0..1): before the next drawing comes, this one's lit marks go
     dark one by one in a random order (an opacity fade each), not run back */
  let GOUT = 0, GIN = 1;   /* GIN (0..1): as a drawing comes, its marks come in one by one, at random, too */
  const hsh = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const goneMix = (on, off, a, b, mini) => {
    if (mini || (GOUT <= 0 && GIN >= 1)) return on;
    const h = hsh(a, b);
    const fin = Math.min(1, Math.max(0, (GIN * 1.25 - h) * 5)), fout = Math.min(1, Math.max(0, (GOUT * 1.25 - h) * 5));
    const k = fin * (1 - fout);                     /* how much of the mark shows */
    const A = hex(on), B = hex(off);
    return `rgb(${A.map((v, i) => Math.round(B[i] + (v - B[i]) * k)).join(',')})`;
  };
  function drawDots(c, d, t, mini){
    c.clearRect(0, 0, d, d);
    c.save(); c.beginPath(); c.arc(d / 2, d / 2, d / 2, 0, Math.PI * 2); c.clip();
    c.fillStyle = '#000'; c.fillRect(0, 0, d, d);
    const step = mini ? 3 : 7.4, r = mini ? 0.9 : 2.1;
    const lvl = d * (1 - t * .62);                        // the red surface, rising
    for (let y = step / 2; y < d; y += step) for (let x = step / 2; x < d; x += step){
      const wave = Math.sin(x / d * Math.PI * 2.2 + t * 4) * d * .05 + Math.sin(x / d * 9) * d * .012;
      const red = y > lvl + wave;
      c.fillStyle = goneMix(red ? '#ff0000' : '#2b2b2b', '#000000', x, y, mini);   /* every mark goes, whatever its colour */
      c.beginPath(); c.arc(x, y, red ? r * 1.15 : r, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }
  function drawBars(c, d, t, mini){
    c.clearRect(0, 0, d, d);
    c.save(); c.beginPath(); c.arc(d / 2, d / 2, d / 2, 0, Math.PI * 2); c.clip();
    c.fillStyle = '#000'; c.fillRect(0, 0, d, d);
    const n = mini ? 22 : 66, w = d / n, cur = Math.floor(t * (n - 1));
    let peakY = 0, peakX = 0;
    for (let i = 0; i < n; i++){
      const x = i * w + w / 2;
      const v = .38 + .22 * Math.sin(i / n * Math.PI * 1.6 + .3) + .12 * Math.sin(i / n * 11);
      const top = d * (1 - v) * .9 + d * .1;
      c.fillStyle = goneMix(i <= cur ? '#00c05a' : '#3a3a3a', '#000000', i, 7, mini);
      c.fillRect(x - (mini ? .5 : .6), top, mini ? 1 : 1.2, d - top);
      if (i === cur){ peakY = top; peakX = x; }
    }
    if (!mini){
      c.globalAlpha = 1 - Math.min(1, GOUT * 1.6);
      c.fillStyle = '#00c05a'; c.beginPath(); c.arc(peakX, peakY, 3.5, 0, Math.PI * 2); c.fill();
      c.font = '900 12px "PP Formula Condensed", sans-serif'; c.textAlign = 'center';
      c.fillText(String(Math.round(18 + t * 34)), peakX, peakY - 9);
      c.globalAlpha = 1;
    }
    c.restore();
  }
  function drawArc(c, d, t, mini){
    c.clearRect(0, 0, d, d);
    c.save(); c.beginPath(); c.arc(d / 2, d / 2, d / 2, 0, Math.PI * 2); c.clip();
    c.fillStyle = '#000'; c.fillRect(0, 0, d, d);
    const cx = d / 2, cy = d / 2, n = mini ? 40 : 120, r1 = d / 2 - (mini ? 3 : 8), r0 = r1 - (mini ? 6 : 22);
    for (let i = 0; i < n; i++){
      const a = -Math.PI / 2 + i / n * Math.PI * 2, on = i / n <= t;
      c.strokeStyle = goneMix(on ? '#ff0000' : '#2b2b2b', '#000000', i, 3, mini); c.lineWidth = mini ? .8 : 1.6;
      c.beginPath(); c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); c.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); c.stroke();
    }
    if (!mini){
      c.globalAlpha = 1 - Math.min(1, GOUT * 1.6);
      c.fillStyle = '#ff0000'; c.font = '900 12px "PP Formula Condensed", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(Math.round(t * 34)), cx, cy);
      c.globalAlpha = 1;
    }
    c.restore();
  }
  const DRAW = [drawDots, drawBars, drawArc];

  /* ---- layout -------------------------------------------------------------------- */
  let W = innerWidth, HH = innerHeight;
  function fit(){
    W = innerWidth; HH = innerHeight;
    const d = Math.min(890, HH - 10, W - 40);
    R.ring.setAttribute('width', W); R.ring.setAttribute('height', HH);
    [R.ringBase, R.ringRed, R.ringMask, R.ringMaskB].forEach(c => { c.setAttribute('cx', W / 2); c.setAttribute('cy', HH / 2); c.setAttribute('r', d / 2 - 5); });
    /* a whole number of ticks round the circle: otherwise the last one met the
       first at the circle's start (3 o'clock) and they overlapped */
    { const C = 2 * Math.PI * (d / 2 - 5), n = Math.max(12, Math.round(C / 4.7)), per = C / n, da = `${(per * 1.3 / 4.7).toFixed(3)} ${(per * 3.4 / 4.7).toFixed(3)}`;
      [R.ringBase, R.ringRed].forEach(c => { if (c.style.strokeDasharray !== da) c.style.strokeDasharray = da; }); }
    [R.ringMask, R.ringMaskB].forEach(c => c.setAttribute('transform', `rotate(-90 ${W / 2} ${HH / 2})`));
  }
  window.addEventListener('resize', fit); fit();

  /* ---- the frame ------------------------------------------------------------------ */
  const gaugeT = [0, 0, 0];
  let last = 0, gLast = '';
  function frame(now){
    requestAnimationFrame(frame);
    const app = window.__app; if (!app) return;
    const p = app.S.p;
    const dt = last ? Math.min(.1, (now - last) / 1000) : 0; last = now;

    /* 1. intro: the stub tears and flies, the ticket goes to the centre --------- */
    const cx = (W - TW) / 2;
    const x0 = Math.min(cx, W * 160 / 1440);
    const slide = eio(seg(.3, 1.0, p));
    const tkX = mix(x0, cx, slide);
    /* the ticket's top (stub top) on screen, piecewise linear in p, as a page */
    const yIntro = HH * 126 / 900;
    const yAbout = yIntro + 25;                           // after the tear it settles a touch lower
    const pts = [[0, yIntro], [1, yAbout], [2.2, -Y.gauge], [5.2, -Y.gauge], [6.4, -Y.stamps], [9.1, -Y.stamps], [10.0, -Y.total - 40]];
    let tkY = pts[pts.length - 1][1];
    for (let i = 1; i < pts.length; i++) if (p <= pts[i][0]){ const [a, ya] = pts[i - 1], [b, yb] = pts[i]; tkY = mix(ya, yb, seg(a, b, p)); break; }
    if (p <= 0) tkY = yIntro;
    css(R.tk, 'transform', `translate3d(${tkX.toFixed(1)}px, ${tkY.toFixed(1)}px, 0)`);

    /* the stub: pulled (0-.15), torn and flipped (.15-.45), flying off (.3-1) */
    const pull = seg(0, .15, p), tear = seg(.15, .45, p), fly = seg(.3, 1.0, p);
    const sx = -fly * fly * (tkX + 520) + tear * 30, sy = -pull * 8 - tear * 40 - fly * fly * (tkY + 420);
    const rot = -tear * 16 - fly * 24, flip = eio(seg(.18, .42, p)) * 180;
    css(R.stub, 'transform', `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) rotateX(${flip.toFixed(1)}deg)`);
    /* (inherit until the flat ticket is the one shown: a 'visible' here showed
       the stub on its own for a moment while the 3D ticket was still loading) */
    css(R.stub, 'visibility', fly >= 1 ? 'hidden' : (root.classList.contains('tk-dom') ? 'visible' : ''));
    root.classList.toggle('tk-torn', tear > 0);

    /* the lists: they scroll with the page, as a page does, from the first
       step on, all the way through the tear and on until the gauges come;
       long enough that there is always something on the right */
    const flH = R.fl.offsetHeight || HH;
    const flY = -seg(0, 2.2, p) * (flH + 80);
    css(R.fl, 'transform', `translate3d(0, ${flY.toFixed(1)}px, 0)`);
    css(R.fl, 'visibility', p < 2.2 ? 'visible' : 'hidden');

    /* the ring: the page's progress */
    /* it fades once the ticket has gone up (js/ticket3d.js rolls it away by
       11.2); then the game's routes draw themselves (js/about-game.js) */
    /* it is not faded out: as the ticket rolls up (9.1-9.8) its strips go
       again, one by one, back the way they came, the grey with the red */
    /* THE GROUND GOES BLACK: the red section's ground (css/about.css) fades
       to black as the ticket goes (10.0 -> 10.6), before the game; and stays
       black after it, so nothing red shows on the way to the footer */
    if (!R.dark){ R.dark = document.createElement('div'); R.dark.className = 'ab-dark'; R.dark.setAttribute('aria-hidden', 'true'); document.body.prepend(R.dark); }
    css(R.dark, 'opacity', sm(seg(10.0, 10.6, p)).toFixed(3));
    const ringO = sm(seg(.6, 1.0, p));
    css(R.ring, 'opacity', ringO.toFixed(3));
    /* clockwise, as they came: the tail end follows the head round from the
       top, slowly, over the whole roll and a little after it */
    const gone = seg(9.1, 10.25, p);
    R.ringMask.setAttribute('stroke-dasharray', `${(p < 9.1 ? clamp01((p - .6) / 8.5) : 1 - gone).toFixed(4)} 1`);
    /* the faint ring only where the red is not (they were drawn one over the other) */
    const redA = p < 9.1 ? clamp01((p - .6) / 8.5) : 1 - gone;
    R.ringMaskB.setAttribute('stroke-dasharray', p < 9.1 ? `0 ${redA.toFixed(4)} ${(1 - redA).toFixed(4)} 1` : '0 1');
    R.ringMask.setAttribute('stroke-dashoffset', (-gone).toFixed(4));
    R.ringMaskB.setAttribute('stroke-dashoffset', (-gone).toFixed(4));

    /* the 3D ticket (js/ticket3d.js) draws the rest once it is up */
    if (root.classList.contains('tk3d-on')) return;

    /* 2. the gauges ----------------------------------------------------------------- */
    const gp = p - 2.2, k = Math.max(0, Math.min(2, Math.floor(gp)));
    for (let i = 0; i < 3; i++) gaugeT[i] = i < k ? 1 : i > k ? 0 : sm(clamp01((gp - i) / .45));   /* its marks come in one by one */
    /* and before the next drawing they go dark in a random order (GOUT) */
    GOUT = k < 2 ? clamp01((gp - k - .62) / .3) : 0;
    GIN = k > 0 ? clamp01((gp - k) / .3) : 1;
    const key = k + ':' + gaugeT.map(v => v.toFixed(3)).join(',') + ':' + GOUT.toFixed(3) + ':' + GIN.toFixed(3);
    if (key !== gLast && p > 1.4 && p < 6){
      gLast = key;
      DRAW[k](gc, 297, gaugeT[k], false);
      tcs.forEach((c, i) => DRAW[i](c, 47, i === k ? gaugeT[i] : (i < k ? 1 : .15), true));
      R.thumbs.forEach((t, i) => t.classList.toggle('is-on', i === k));
    }
    /* the titles: one at a time, out before the next comes in */
    const inPanel = p > 1.6 && p < 5.8;
    G.titles.forEach((g, i) => {
      const others = G.titles.some((o, j) => j !== i && o.v > 0);
      goo(g, inPanel && i === k && !others, dt);
    });

    /* 3. stamps: a column coming up through the panel ------------------------------- */
    const stTop = tkY + Y.stamps;                         // the stamps panel's top on screen
    /* the column rides in with the panel, then goes on up faster (as js/ticket3d.js) */
    const colRel = mix(230, -(6 * 182 + 300), seg(6.4, 9.1, p));
    css(R.stampsBox, 'visibility', p > 5.6 && p < 10.6 ? 'visible' : 'hidden');
    css(R.stampsBox, 'transform', `translate3d(${(tkX + 138).toFixed(1)}px, 0, 0)`);
    R.stamps.forEach((st, i) => {
      const y = stTop + colRel + i * 182;                // its screen y
      /* stick: lifted and tilted as it comes in at the bottom, pressed flat by 70% */
      const stick = 1 - eo(clamp01((HH - y) / (HH * .3)));
      /* peel: past 70px from the top it lifts from its corner and flies off */
      const peel = clamp01((120 - y) / 360), pe = peel * peel;
      const tx = -pe * 520 - stick * 6, ty = y - pe * 380;
      const rz = stick * 4 - pe * 38 - (peel > 0 ? 6 * sm(clamp01(peel * 4)) : 0);
      const sc = 1 + stick * .08 + (peel > 0 ? .06 * sm(clamp01(peel * 3)) : 0);
      const lift = Math.max(stick, peel > 0 ? sm(clamp01(peel * 3)) : 0);
      css(st, 'transform', `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${rz.toFixed(2)}deg) scale(${sc.toFixed(3)})`);
      css(st, 'opacity', (1 - sm(clamp01((peel - .7) / .3))).toFixed(3));
      st.style.setProperty('--lift', lift.toFixed(3));
    });

    /* 4. the titles on the ticket ---------------------------------------------------- */
    goo(G.about, ready && p < 2.6, dt);
    goo(G.end, p > 9.4 && p < 11.3, dt);
  }

  let ready = false;
  const go = () => {
    ready = true;
    /* the lists come in once the ticket has rolled out (js/ticket3d.js
       takes ~1.9s); without the 3D the flat ticket shows at once */
    const t0 = performance.now();
    (function wait(){
      /* together with the ticket: the lists unfold as it unrolls */
      if (root.classList.contains('tk3d-on') || root.classList.contains('tk-dom')) return root.classList.add('fl-in');
      if (performance.now() - t0 > 15000) return root.classList.add('fl-in');
      setTimeout(wait, 100);
    })();
  };
  /* the flat ticket only if the 3D one has not come up */
  /* (js/ticket3d.js adds tk-dom when it fails; this is only the last resort) */
  setTimeout(() => { if (!root.classList.contains('tk3d-on')) root.classList.add('tk-dom'); }, 15000);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => setTimeout(go, 350));
  requestAnimationFrame(frame);
  window.ABOUT = { H, Y };
})();
