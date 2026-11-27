/* ==========================================================================
   preskull.js — the preloader's skull: a REAL 3D skull, at once.

   The big 3D (js/vendor/neuroform3d.js, ~1.8 MB, WebGPU) takes seconds to
   come up. Until it does, this draws the same skull — its own mesh, cut
   down to ~19k triangles (assets/skull-lo.bin, 200 KB) — with a tiny
   WebGL shader: cream glass, its edges lit, its inside seen through (as
   the big one's). It stands where the big one will stand (the middle of
   the screen, half size: the same camera and matrix, read from the
   engine), breathes, turns a little to the pointer, and fades as the big
   one comes up over it (js/intro.js). Then it is thrown away.

   The file's layout (tools: scratchpad dec.py): u32 verts, u32 tris,
   f32 bbox min[3] max[3], u16 pos[3] (in the bbox), i8 normal[3],
   u8 ao, pad to 4, u16 index[3].
   ========================================================================== */
(function(){
  'use strict';
  /* GATE (phones, js/gate.js): the same light skull is the phone's whole 3D —
     sharp (no blocks), turning round its own upright, nothing else */
  const GATE = !!window.NF_GATE;
  const LIGHT = !GATE && !!(document.querySelector('.wk-hero') || /\/work\/?$/.test(location.pathname));
  const cv = document.querySelector(GATE ? '.gate-skull' : '.pre-skull');
  if (!cv || (!GATE && innerWidth <= 720)) return;
  const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return;

  /* the engine's own, at the preloader (camera at z 10, fov 30; the skull's matrix) */
  const FOV = 30, CAMZ = 10;
  const MW = [0.9650435, 0.0146180, -0.8410670, 0, -0.0081168, 1.2801106, 0.0129354, 0, 0.8411548, -0.0044184, 0.9650676, 0, 0, 0, 0, 1];
  const BASE = { yaw: -.3, pitch: 0, scale: 1.12 };   /* faced to the front, as the big one stands at first */
  const CREAM = [.95, .94, .8];                /* the big one's milky glass */
  /* PIXELS: it is drawn in blocks (CSS px), big at first and getting finer while
     the page loads; the big 3D takes over at the same block size and loses
     them as it travels to its place (js/intro.js, QUALITY3D.block) */
  const PIX = LIGHT ? { from: 18, to: 9, tau: 1.1 } : { from: 22, to: 5, tau: 2.2 };

  const VS = `
attribute vec3 p; attribute vec3 n; attribute float ao;
uniform mat4 M, V, P; uniform vec3 lo, hi;
varying vec3 vn; varying vec3 vv; varying float va;
void main(){
  vec3 q = lo + p * (hi - lo);
  vec4 w = M * vec4(q, 1.0);
  vec4 e = V * w;
  vn = normalize(mat3(V) * mat3(M) * n);
  vv = normalize(-e.xyz);
  va = ao;
  gl_Position = P * e;
}`;
  const FS = `
precision mediump float;
varying vec3 vn; varying vec3 vv; varying float va;
uniform vec3 C; uniform float k;
void main(){
  vec3 nn = normalize(vn);
  float f = 1.0 - abs(dot(nn, vv));                 /* the edges, front and back */
  float rim = pow(f, 2.2);
  vec3 L = normalize(vec3(-.35, .8, .6));
  float sp = pow(max(dot(reflect(-L, nn), vv), 0.0), 24.0);   /* the glass's highlights */
  float a = (.2 + rim * .7 + sp * .9) * mix(.6, 1.0, va);   /* milky: lit through, its edges brighter */
  gl_FragColor = vec4(C * a, a) * k;                /* added up: the inside shows through */
}`;
  function sh(t, s){ const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr);
  const U = n => gl.getUniformLocation(pr, n);
  const uM = U('M'), uV = U('V'), uP = U('P'), uLo = U('lo'), uHi = U('hi'), uC = U('C'), uK = U('k');
  const ext = gl.getExtension('OES_element_index_uint');

  /* THE BLOCKS: the skull is drawn sharp into a buffer (4 samples a block each
     way), then each block takes the AVERAGE of its 4x4 — a clean mosaic, not
     the noise of a tiny render — with the big one's colour split (red a
     little left, blue a little right) */
  const SS = GATE ? 2 : LIGHT ? 2 : 4;
  const NS = LIGHT ? 2 : 4, OFF = LIGHT ? '.5' : '1.5', DIV = LIGHT ? '4.' : '16.';
  const QV = `attribute vec2 q; varying vec2 u; void main(){ u = q * .5 + .5; gl_Position = vec4(q, 0., 1.); }`;
  const QF = `
precision mediump float;
varying vec2 u; uniform sampler2D T; uniform vec2 px; uniform float sp; uniform float chk;
vec3 avg(vec2 o){
  vec3 c = vec3(0.);
  for (int i = 0; i < ${NS}; i++) for (int j = 0; j < ${NS}; j++) c += texture2D(T, u + o + (vec2(float(i), float(j)) - ${OFF}) * px).rgb;
  return c / ${DIV};
}
void main(){
  float r = avg(vec2(-sp, 0.) * px).r, g = avg(vec2(0.)).g, b = avg(vec2(sp, 0.) * px).b;
  /* the site's checker on the figure (the home page's mask/skeleton look) */
  vec2 c = floor(gl_FragCoord.xy / max(chk, 1.0));
  float k = chk > 0.0 ? mix(.45, 1.0, mod(c.x + c.y, 2.0)) : 1.0;
  gl_FragColor = vec4(r * k, g * k, b * k, max(r, max(g, b)) * k);
}`;
  const qp = gl.createProgram();
  gl.attachShader(qp, sh(gl.VERTEX_SHADER, QV)); gl.attachShader(qp, sh(gl.FRAGMENT_SHADER, QF));
  gl.linkProgram(qp);
  const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const qLoc = gl.getAttribLocation(qp, 'q'), qT = gl.getUniformLocation(qp, 'T'), qPx = gl.getUniformLocation(qp, 'px'), qSp = gl.getUniformLocation(qp, 'sp'), qChk = gl.getUniformLocation(qp, 'chk');
  const tex = gl.createTexture(), fb = gl.createFramebuffer();
  let fw = 0, fh = 0;
  function target(w, h){
    if (w === fw && h === fh) return;
    fw = w; fh = h;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    ['TEXTURE_MIN_FILTER', 'TEXTURE_MAG_FILTER'].forEach(k => gl.texParameteri(gl.TEXTURE_2D, gl[k], LIGHT ? gl.LINEAR : gl.NEAREST));
    ['TEXTURE_WRAP_S', 'TEXTURE_WRAP_T'].forEach(k => gl.texParameteri(gl.TEXTURE_2D, gl[k], gl.CLAMP_TO_EDGE));
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  }
  const mesh = [];   /* [buffer, attribute, size, type] — set again before each draw (two programs share the slots) */

  let tris = 0, ready = false, alive = true, k = 0;
  fetch('assets/skull-lo.bin').then(r => r.arrayBuffer()).then(buf => {
    const h = new Uint32Array(buf, 0, 2), nv = h[0], nt = h[1];
    const bb = new Float32Array(buf, 8, 6);
    let o = 32;
    const pos = new Uint16Array(buf, o, nv * 3); o += nv * 6;
    const nor = new Int8Array(buf, o, nv * 3); o += nv * 3;
    const ao = new Uint8Array(buf, o, nv); o += nv;
    o += (4 - o % 4) % 4;
    const big = nv >= 65536;
    const idx = big ? new Uint32Array(buf, o, nt * 3) : new Uint16Array(buf, o, nt * 3);
    if (big && !ext) return;
    const vb = (data, loc, size, type, norm) => {
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      mesh.push([b, gl.getAttribLocation(pr, loc), size, type]);
    };
    vb(pos, 'p', 3, gl.UNSIGNED_SHORT, true);
    vb(nor, 'n', 3, gl.BYTE, true);
    vb(ao, 'ao', 1, gl.UNSIGNED_BYTE, true);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.useProgram(pr);
    gl.uniform3f(uLo, bb[0], bb[1], bb[2]); gl.uniform3f(uHi, bb[3], bb[4], bb[5]);
    gl.uniform3f(uC, CREAM[0], CREAM[1], CREAM[2]);
    window.PRESKULL.big = big;
    tris = nt; ready = true;
  }).catch(() => {});

  /* the pointer, eased: the skull turns a little to it */
  let mx = 0, my = 0, ex = 0, ey = 0;
  ['wheel', 'pointerdown', 'touchmove', 'keydown'].forEach(type => {
    addEventListener(type, () => { window.__nfActivity = performance.now(); }, { passive: true });
  });
  addEventListener('pointermove', e => {
    mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1;
    window.__nfActivity = performance.now();
  }, { passive: true });

  const mul = (a, b) => { const r = new Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++){ let s = 0; for (let t = 0; t < 4; t++) s += a[t * 4 + j] * b[i * 4 + t]; r[i * 4 + j] = s; } return r; };
  const rotY = t => [Math.cos(t), 0, -Math.sin(t), 0, 0, 1, 0, 0, Math.sin(t), 0, Math.cos(t), 0, 0, 0, 0, 1];
  const rotX = t => [1, 0, 0, 0, 0, Math.cos(t), Math.sin(t), 0, 0, -Math.sin(t), Math.cos(t), 0, 0, 0, 0, 1];
  const scl = s => [s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1];
  const V = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -CAMZ, 1];

  const t0 = performance.now();
  let block = GATE ? 1 / Math.min(devicePixelRatio || 1, 2) : PIX.from, held = GATE, lastFrame = 0;
  function frame(now){
    if (!alive) return;
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const interactive = now - (window.__nfActivity || 0) < 240;
    if (!interactive && lastFrame && now - lastFrame < 33) return;
    lastFrame = now;
    /* the block size: big at first, finer while the page loads (held once the big 3D has it) */
    if (!held) block = PIX.to + (PIX.from - PIX.to) * Math.exp(-(now - t0) / 1000 / PIX.tau);
    const W = Math.max(1, Math.round(innerWidth / block)), H = Math.max(1, Math.round(innerHeight / block));
    if (cv.width !== W || cv.height !== H){ cv.width = W; cv.height = H; }
    if (!ready){ gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return; }
    k = Math.min(1, k + (LIGHT ? .07 : .04));    /* it fades in once it is loaded */
    const t = (now - t0) / 1000;
    ex += (mx - ex) * .05; ey += (my - ey) * .05;
    /* 1 — the skull, sharp, into the buffer */
    target(W * SS, H * SS);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.viewport(0, 0, W * SS, H * SS);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(pr);
    mesh.forEach(([b, l, size, type]) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, type, true, 0, 0); });
    /* as the engine: perspective, fov 30 vertical; on a window narrower than
       1440x900 the skull scales with the width, as js/scene3d.js does */
    const asp = W / H, f = 1 / Math.tan(FOV * Math.PI / 360), n = .1, fa = 100;
    const P = [f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0];
    const fit = GATE ? .92 : Math.min(1, (innerWidth / 1440) / (innerHeight / 900));
    const turn = mul(rotY(GATE ? BASE.yaw + t * .55 : BASE.yaw + ex * .08 + Math.sin(t * .6) * .04), rotX(BASE.pitch + ey * .05 + Math.sin(t * .8) * .02));
    const M = mul(scl(BASE.scale * fit * (1 + Math.sin(t * 1.3) * .006)), mul(turn, MW));
    gl.uniformMatrix4fv(uM, false, M); gl.uniformMatrix4fv(uV, false, V); gl.uniformMatrix4fv(uP, false, P);
    gl.uniform1f(uK, k);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawElements(gl.TRIANGLES, tris * 3, window.PRESKULL.big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0);
    /* GATE (Figma): three skulls in one — the front one and, behind it, the two
       side views a little to each side (fainter), all turning together */
    if (GATE) [[1.5708, -.12], [-1.5708, .12]].forEach(([yaw, dx]) => {
      const tr = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, dx, 0, -.3, 1];
      const Mg = mul(tr, mul(scl(BASE.scale * fit * .96), mul(mul(rotY(BASE.yaw + t * .55 + yaw), rotX(BASE.pitch)), MW)));
      gl.uniformMatrix4fv(uM, false, Mg); gl.uniform1f(uK, k * .55);
      gl.drawElements(gl.TRIANGLES, tris * 3, window.PRESKULL.big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0);
    });
    /* 2 — into the blocks */
    mesh.forEach(([, l]) => gl.disableVertexAttribArray(l));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.BLEND);
    gl.useProgram(qp);
    gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.enableVertexAttribArray(qLoc); gl.vertexAttribPointer(qLoc, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(qT, 0); gl.uniform2f(qPx, 1 / (W * SS), 1 / (H * SS));
    gl.uniform1f(qSp, 2 * SS / block);             /* the split: ~2 CSS px each side */
    gl.uniform1f(qChk, GATE ? Math.round(2.5 / block) : 0);   /* GATE: the checker, 2.5 CSS px cells */
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(qLoc);
  }
  requestAnimationFrame(frame);

  window.PRESKULL = {
    big: false, BASE, PIX,
    get block(){ return block; },
    hold(){ held = true; },
    /* js/intro.js: the big 3D is up — this one fades out under it and goes */
    out(ms = 900){
      cv.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease', fill: 'forwards' })
        .finished.then(() => this.stop(), () => this.stop());
    },
    stop(){ alive = false; cv.remove(); const lose = gl.getExtension('WEBGL_lose_context'); lose && lose.loseContext(); },
  };
})();
