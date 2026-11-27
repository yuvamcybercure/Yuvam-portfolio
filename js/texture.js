/* ==========================================================================
   texture.js — the site's concrete, made in code instead of a photo.

   One seamless tile is drawn once at the screen's own pixels (so it is
   never scaled up and never pixelates): a fine grain, soft blotches and
   pores of mixed sizes, every mark wrapped across the edges so the tile
   repeats without a seam. It is handed to CSS as --tex-img / --tex-size
   and used by every textured title (the hero headline, the big type) and
   the red section, in place of assets/img/texture.jpg.

   PARALLAX: each textured thing gets --tpx / --tpy (set by js/story.js),
   so the texture moves slower than the type it sits in and drifts with
   the pointer — it is never a static picture.
   ========================================================================== */
(function(){
  'use strict';
  const root = document.documentElement;
  const TILE = 768;                                   // css px

  function draw(){
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const S = Math.round(TILE * dpr);
    const cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const c = cv.getContext('2d');
    const img = c.createImageData(S, S), d = img.data;
    for (let i = 0; i < d.length; i += 4){
      const v = 232 + (Math.random() - .5) * 34;
      d[i] = v; d[i + 1] = v * .985; d[i + 2] = v * .95; d[i + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    /* a mark drawn at x,y and again across each edge it crosses: seamless */
    const wrap = (x, y, r, fn) => {
      for (const ox of [0, -S, S]) for (const oy of [0, -S, S]){
        const X = x + ox, Y = y + oy;
        if (X + r < 0 || X - r > S || Y + r < 0 || Y - r > S) continue;
        fn(X, Y);
      }
    };
    for (let k = 0; k < (S * S) / 22000; k++){
      const x = Math.random() * S, y = Math.random() * S, r = (40 + Math.random() * 160) * dpr;
      const a = (.06 + Math.random() * .1).toFixed(3);
      wrap(x, y, r, (X, Y) => {
        const g = c.createRadialGradient(X, Y, 0, X, Y, r);
        g.addColorStop(0, `rgba(120,115,105,${a})`);
        g.addColorStop(1, 'rgba(120,115,105,0)');
        c.fillStyle = g; c.fillRect(X - r, Y - r, 2 * r, 2 * r);
      });
    }
    /* the SPECKS alone, on a clear tile: laid over a title's own colour, they
       keep that colour exactly (the full tile, multiplied in, greys it) */
    const sp = document.createElement('canvas'); sp.width = sp.height = S;
    const s2 = sp.getContext('2d');
    const pores = (S * S) / (900 * dpr * dpr);
    for (let k = 0; k < pores; k++){
      const big = Math.random() < .025;
      const r = (big ? 1.2 + Math.random() * 1.8 : .35 + Math.random() * .9) * dpr;
      const x = Math.random() * S, y = Math.random() * S, sh = Math.random() * 60 + 90;
      const ry = r * (.6 + Math.random() * .6), rot = Math.random() * Math.PI;
      c.fillStyle = `rgb(${sh | 0},${(sh * .97) | 0},${(sh * .93) | 0})`;
      s2.fillStyle = c.fillStyle;
      wrap(x, y, r, (X, Y) => { c.beginPath(); c.ellipse(X, Y, r, ry, rot, 0, Math.PI * 2); c.fill();
        s2.beginPath(); s2.ellipse(X, Y, r, ry, rot, 0, Math.PI * 2); s2.fill(); });
    }
    sp.toBlob(b => { if (b) root.style.setProperty('--tex-specks', `url("${URL.createObjectURL(b)}")`); });
    window.TEXTURE.canvas = cv;                         // js/ticket3d.js paints the 3D paper with it
    cv.toBlob(b => {
      if (!b) return;
      const url = URL.createObjectURL(b);
      root.style.setProperty('--tex-img', `url("${url}")`);
      root.style.setProperty('--tex-size', TILE + 'px');
      window.TEXTURE.url = url;
    });
  }

  window.TEXTURE = { url: null, tile: TILE };
  draw();
})();
