/* ==========================================================================
   console.js — the site's floating settings console. One file, no libraries.

   WHO SEES IT
     On localhost / a file opened from disk: always.
     On the public site: only with ?edit in the address.
     SHIP_LOCKED = true closes it everywhere (flip it the day the site ships).

   HOW TO ADD A CONTROL — one line in CONTROLS below:
     [tab, group, key, label, type, min, max, step, default]
       tab      id from TABS
       group    card title inside the tab (cards are created as they appear)
       key      "OBJECT.prop" — the value is written to window.OBJECT.config.prop
                and window.OBJECT.apply() is called (see js/look.js, js/noise.js)
       type     range | toggle | color | select | segment | text | action
                (action = a button: it calls window.OBJECT.prop() and holds no value)
       min      for select / segment: the ARRAY OF OPTIONS instead of a number
       max/step range only; null otherwise
       default  the Figma value. Must equal the page module's own CONFIG value —
                the console warns in the browser console when they disagree.

   HOW TUNED VALUES BECOME THE SITE
     Values live in this browser's localStorage and are only ever applied
     while the console is active. The public site runs on the modules' own
     CONFIG. So: tune, press "Copy JSON", paste it into the chat, and the
     values get baked into the source. Then "Reset all".

   KEYS
     /          search          H        hide / show
     Cmd/Ctrl+Z undo            Cmd/Ctrl+Shift+Z  redo
     Drag a slider's NAME left/right to scrub it (Shift = faster, Alt = finer).
     Double-click a NAME to reset that one control.
   ========================================================================== */
(() => {
  'use strict';

  const SHIP_LOCKED = false;   // flip to true the day the site is submitted

  const params = new URLSearchParams(location.search);
  const isLocal = location.protocol === 'file:' ||
    /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])$/.test(location.hostname) ||
    location.hostname.endsWith('.local');
  /* while the site is being designed it is on everywhere (H opens it);
     SHIP_LOCKED closes it the day the site ships */
  if (SHIP_LOCKED) return;

  /* ======================================================================
     DATA
     ====================================================================== */
  const TABS = [
    { id: 'grain',   name: 'Grain',   icon: 'grain'  },
    { id: 'surface', name: 'Surface', icon: 'layers' },
    { id: 'hud',     name: 'HUD',     icon: 'cross'  },
    { id: 'title',   name: 'Title',   icon: 'play'   },
    { id: 'models',  name: 'Models',  icon: 'cube'   },
    { id: 'copy',    name: 'Copy',    icon: 'type'   },
    { id: 'loader',  name: 'Loader',  icon: 'load'   },
    { id: '3d',      name: '3D engine (all its controls)', icon: 'cube' },
    { id: 'perf',    name: 'Performance', icon: 'play' },
  ];

  const REVEAL_STYLES = (window.REVEALS && window.REVEALS.names) || ['Liquid'];
  const BLENDS = ['luminosity', 'multiply', 'overlay', 'soft-light', 'darken', 'normal'];

  const CONTROLS = [
    // tab       group        key                    label              type      min             max  step   default
    ['perf',    'Capture',   'SHOT.open',           'Open capture studio (any screen size, 3D only / whole screen, 4K / 8K)', 'action', null, null, null, null],
    ['perf',    'Capture',   'SHOT.three4k',        'Quick: 3D only · 4K', 'action', null, null, null, null],
    ['perf',    'Capture',   'SHOT.three8k',        'Quick: 3D only · 8K', 'action', null, null, null, null],
    ['perf',    'Measure',   'PERFPROBE.record',    'Record 10 s (scroll meanwhile)', 'action', null, null, null, null],
    ['grain',   '3D quality','QUALITY3D.maxDpr',    '3D resolution (max × window)', 'range', 0.75, 2, 0.05, 1.25],
    ['grain',   '3D noise',  'NOISE3D.grain',       '3D film grain',   'range',   0,              0.1,  0.001, 0],
    ['grain',   '3D noise',  'NOISE3D.chroma',      '3D colour grain', 'range',   0,              1,    0.01,  0],
    ['grain',   '3D noise',  'NOISE3D.dither',      '3D dither',       'range',   0,              1,    0.01,  0],
    ['grain',   'Grain',     'GRAIN.opacity',       'Opacity',         'range',   0,              .5,   0.005, 0.05],
    ['grain',   'Grain',     'GRAIN.speed',         'Parallax (px)',   'range',   0,              600,  10,    160],

    ['surface', 'Dissolve',  'REVEALS.edge',        'Text dissolve · edge colour', 'color', null,     null, null,  '#000000'],
    ['surface', 'Texture',   'LOOK.texOn',          'Texture on',      'toggle',  null,           null, null,  true],
    ['surface', 'Texture',   'LOOK.texOpacity',     'Opacity',         'range',   0,              1,    0.01,  0.4],
    ['surface', 'Texture',   'LOOK.texBlend',       'Blend',           'select',  BLENDS,         null, null,  'luminosity'],
    ['surface', 'Stripes',   'LOOK.stripesOn',      'Stripes on',      'toggle',  null,           null, null,  true],
    ['surface', 'Stripes',   'LOOK.stripeAlpha',    'Strength',        'range',   0,              0.4,  0.005, 0.06],
    ['surface', 'Stripes',   'LOOK.stripeGap',      'Spacing',         'range',   3,              40,   0.1,   4],
    ['surface', 'Stripes',   'LOOK.stripeWidth',    'Thickness',       'range',   0.5,            20,   0.5,   2],
    ['surface', 'Stripes',   'LOOK.stripeAngle',    'Angle',           'range',   -90,            90,   0.5,   22.587],

    ['hud',     'Lines',     'LOOK.ruleOpacity',    'Dotted rules',    'range',   0,              1,    0.01,  0.2],
    ['hud',     'Lines',     'LOOK.hudOpacity',     'Brackets',        'range',   0,              1,    0.01,  1],
    ['hud',     'Labels',    'LOOK.labelOpacity',   'Label opacity',   'range',   0,              1,    0.01,  1],

    ['title',   'Style',     'REVEALS.mode',        'Reveal style',    'select',  REVEAL_STYLES,  null, null,  'Dissolve'],
    ['title',   'Style',     'REVEALS.replay',      'Replay headline', 'action',  null,           null, null,  null],
    ['title',   'Reveal',    'TITLEFX.replay',      'Replay',          'action',  null,           null, null,  null],
    ['title',   'Reveal',    'TITLEFX.on',          'Play on load',    'toggle',  null,           null, null,  true],
    ['title',   'Rows',      'TITLEFX.delay',       'Row 1 starts',     'range',   0,              2,    0.05,  0.2],
    ['title',   'Reveal',    'TITLEFX.slowmo',      'Preview speed',   'range',   0.05,           1,    0.05,  1],
    ['title',   'Rows',      'TITLEFX.dur1',        'Row 1 time',      'range',   0.1,            3,    0.05,  0.8],
    ['title',   'Rows',      'TITLEFX.gap2',        'Row 2 starts',    'range',   0,              2,    0.01,  0.32],
    ['title',   'Rows',      'TITLEFX.dur2',        'Row 2 time',      'range',   0.1,            3,    0.05,  0.8],
    ['title',   'Rows',      'TITLEFX.gap3',        'Row 3 starts',    'range',   0,              2,    0.01,  0.32],
    ['title',   'Rows',      'TITLEFX.dur3',        'Row 3 time',      'range',   0.1,            3,    0.05,  0.8],
    ['title',   'Ink',       'TITLEFX.blur',        'Start blur',      'range',   0,              0.5,  0.01,  0.12],
    ['title',   'Ink',       'TITLEFX.smear',       'Start width',     'range',   0.6,            1.6,  0.01,  0.93],
    ['title',   'Ink',       'TITLEFX.soft',        'Soft start',      'range',   0,              0.8,  0.01,  0.2],
    ['title',   'Ink',       'TITLEFX.hardness',    'Ink hardness',    'range',   2,              60,   1,     24],
    ['title',   'Ink',       'TITLEFX.texFade',     'Texture fade',    'range',   0,              2,    0.05,  0.5],

    ['loader',  'Play',      'LOADER.replay',       'Replay loader',   'action',  null,           null, null,  null],
    ['loader',  'Play',      'LOADER.on',           'Show loader',     'toggle',  null,           null, null,  true],
    ['loader',  'Play',      'LOADER.slowmo',       'Preview speed',   'range',   0.05,           1,    0.05,  1],
    ['loader',  'Timing',    'LOADER.duration',     'Time to 100%',    'range',   0.5,            6,    0.1,   3],
    ['loader',  'Timing',    'LOADER.waitClick',    'Wait for click',  'toggle',  null,           null, null,  true],
    ['loader',  'Timing',    'LOADER.autoExit',     'Hold before entering','range',   0,              5,    0.1,   1.2],
    ['loader',  'Motion',    'LOADER.tagLag',       'Tag follow delay','range',   0,              0.6,  0.01,  0.25],
    ['loader',  'Motion',    'LOADER.blink',        'Box blinks / sec','range',   0,              8,    0.1,   2],

    ['models',  'Cycle',     'HERO.autoplay',       'Auto-advance',    'toggle',  null,           null, null,  true],
    ['models',  'Cycle',     'HERO.cycle',          'Seconds each',    'range',   0.5,            10,   0.1,   6],

    ['hud',     'Hover scramble', 'SCRAMBLE.on',     'Scramble on',     'toggle',  null,           null, null,  true],
    ['hud',     'Hover scramble', 'SCRAMBLE.duration','Duration',        'range',   0.1,            2,    0.05,  0.55],
    ['hud',     'Hover scramble', 'SCRAMBLE.flicker', 'Flicker / sec',   'range',   5,              60,   1,     25],
    ['hud',     'Hover scramble', 'SCRAMBLE.lead',    'Hold before lock','range',   0,              0.9,  0.05,  0.25],
    ['hud',     'Hover scramble', 'SCRAMBLE.charset', 'Characters',      'segment', ['letters', 'letters+digits', 'symbols'], null, null, 'letters'],
    ['hud',     'Crosshair', 'HERO.follow',         'Follow cursor',   'toggle',  null,           null, null,  true],
    ['hud',     'Crosshair', 'HERO.ease',           'Catch-up speed',  'range',   1,              40,   1,     12],

    ['copy',    'Viewer',    'TEXT.viewer1',        'Line 1',          'text',    null,           null, null,  'Built to ship'],
    ['copy',    'Viewer',    'TEXT.viewer2',        'Line 2',          'text',    null,           null, null,  'Systems built for the real world'],
    ['copy',    'Viewer',    'TEXT.rangeLabel',     'Range label',     'text',    null,           null, null,  'Core stack'],
    ['copy',    'Nav',       'TEXT.cta',            'Button',          'text',    null,           null, null,  'Get in touch'],
    ['copy',    'Left panel','TEXT.hudTL',          'Top left',        'text',    null,           null, null,  'Full Stack Engineer'],
    ['copy',    'Left panel','TEXT.hudTC',          'Top centre',      'text',    null,           null, null,  'AI Builder'],
    ['copy',    'Left panel','TEXT.hudTR',          'Top right',       'text',    null,           null, null,  'TypeScript · React · Node'],
    ['copy',    'Left panel','TEXT.hudBL',          'Bottom left',     'text',    null,           null, null,  'Web · Mobile · Backend'],
    ['copy',    'Left panel','TEXT.hudBR',          'Bottom right',    'text',    null,           null, null,  '1M+ Lines Shipped'],
  ];

  /* A preset sets every NON-copy control: the ones it names to its value,
     the rest back to their default. Copy (text) is never touched by one. */
  const PRESETS = [
    { name: 'Figma', values: {} },
    { name: 'Still', values: { 'GRAIN.speed': 0 } },
    { name: 'Film',  values: { 'GRAIN.opacity': 0.12 } },
    { name: 'Heavy', values: { 'GRAIN.opacity': 0.2, 'LOOK.texOpacity': 0.6, 'LOOK.stripeAlpha': 0.1 } },
    { name: 'Clean', values: { 'GRAIN.opacity': 0, 'LOOK.texOpacity': 0.25, 'LOOK.stripeAlpha': 0.03 } },
    { name: 'Flat',  values: { 'GRAIN.opacity': 0, 'LOOK.texOn': false, 'LOOK.stripesOn': false } },
  ];

  /* ======================================================================
     MODEL
     ====================================================================== */
  const ROWS = CONTROLS.map(r => ({
    tab: r[0], group: r[1], key: r[2], label: r[3], type: r[4],
    min: Array.isArray(r[5]) ? null : r[5], max: r[6], step: r[7], def: r[8],
    options: Array.isArray(r[5]) ? r[5] : null,
  }));
  const BY_KEY = Object.fromEntries(ROWS.map(r => [r.key, r]));
  /* rows that hold a value — everything except action buttons */
  const VROWS = ROWS.filter(r => r.type !== 'action');
  const VKEY = Object.fromEntries(VROWS.map(r => [r.key, r]));
  const tabName = id => (TABS.find(t => t.id === id) || { name: id }).name;

  const STORE = 'neuroform.console.v1';
  const store = (() => {
    try { return JSON.parse(localStorage.getItem(STORE) || 'null') || {}; }
    catch (e) { return {}; }
  })();
  const ui = Object.assign({ tab: TABS[0].id, collapsed: {}, hidden: false }, store.ui || {});
  if (!TABS.some(t => t.id === ui.tab)) ui.tab = TABS[0].id;
  let userPresets = Array.isArray(store.presets) ? store.presets : [];

  const decimals = s => { const t = String(s); return t.includes('.') ? t.split('.')[1].length : 0; };

  /* Anything read back from storage or pasted is checked against its row.
     A value no control could have produced is dropped, not applied — a
     corrupt number restored silently is a broken page with no visible cause. */
  function valid(row, v){
    switch (row.type){
      case 'range':
        if (typeof v !== 'number' || !isFinite(v)) return undefined;
        return Math.min(row.max, Math.max(row.min, v));
      case 'toggle':  return typeof v === 'boolean' ? v : undefined;
      case 'color':   return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : undefined;
      case 'select':
      case 'segment': return row.options.includes(v) ? v : undefined;
      case 'text':    return typeof v === 'string' ? v : undefined;
    }
    return undefined;
  }
  const same = (a, b) => (typeof a === 'number' && typeof b === 'number') ? Math.abs(a - b) < 1e-9 : a === b;

  const val = {};
  VROWS.forEach(r => {
    const saved = store.values ? valid(r, store.values[r.key]) : undefined;
    val[r.key] = saved === undefined ? r.def : saved;
  });

  /* Only DEVIATIONS are stored. A full snapshot would freeze today's
     defaults into this browser forever: a default changed in the source
     would keep being overridden by the stale saved copy. */
  let saveT = 0;
  function save(){
    clearTimeout(saveT);
    saveT = setTimeout(() => {
      const values = {};
      VROWS.forEach(r => { if (!same(val[r.key], r.def)) values[r.key] = val[r.key]; });
      try { localStorage.setItem(STORE, JSON.stringify({ values, ui, presets: userPresets })); } catch (e) {}
    }, 150);
  }

  /* ---- writing into the page -------------------------------------------
     push() writes the value into the module's config; flush() calls each
     touched module's apply() once. Both run in the same tick as the input,
     so a change is on screen in the frame the hand moved — no deferral. */
  const dirty = new Set();
  function push(key){
    const [obj, prop] = key.split('.');
    const t = window[obj];
    if (!t || !t.config) return false;
    t.config[prop] = val[key];
    dirty.add(t);
    return true;
  }
  function flush(){
    dirty.forEach(o => { try { o.apply && o.apply(); } catch (e) { console.error('[console] apply failed:', e); } });
    dirty.clear();
  }

  /* The page modules register their objects when they mount, which may be
     after this file runs. Retry until every object is there, then check the
     defaults against the page's own values. */
  (function attach(tries){
    const missing = [...new Set(VROWS.map(r => r.key.split('.')[0]))].filter(o => !window[o]);
    if (missing.length && tries < 60){ setTimeout(() => attach(tries + 1), 50); return; }
    if (missing.length) console.warn('[console] not on this page:', missing.join(', '));
    VROWS.forEach(r => {
      const [obj, prop] = r.key.split('.');
      const t = window[obj];
      if (t && t.config && prop in t.config && !same(t.config[prop], r.def)){
        console.warn(`[console] default of "${r.key}" is ${JSON.stringify(r.def)} here but ` +
          `${JSON.stringify(t.config[prop])} in the page. A bake was done in one place only.`);
      }
      push(r.key);
    });
    flush();
  })(0);

  /* ---- history --------------------------------------------------------- */
  const undoStack = [], redoStack = [];
  const editStart = {};

  function set(key, v, { record = true, from } = {}){
    const row = BY_KEY[key];
    const nv = valid(row, v);
    if (nv === undefined) return;
    const old = from !== undefined ? from : val[key];
    val[key] = nv;
    push(key); flush();
    sync(key);
    save();
    if (record && !same(old, nv)) commit([{ k: key, from: old, to: nv }]);
  }
  function setMany(changes, label){
    const real = [];
    changes.forEach(([k, v]) => {
      const nv = valid(BY_KEY[k], v);
      if (nv === undefined || same(val[k], nv)) return;
      real.push({ k, from: val[k], to: nv });
      val[k] = nv; push(k); sync(k);
    });
    flush();
    if (real.length){ save(); commit(real); }
    if (label) toast(real.length ? `${label} · ${real.length} changed` : `${label} · nothing to change`);
    renderPresets();
  }
  function commit(changes){
    undoStack.push(changes);
    if (undoStack.length > 200) undoStack.shift();
    redoStack.length = 0;
    updateHistoryButtons();
    renderPresets();
  }
  function travel(from, to, dir){
    const batch = from.pop();
    if (!batch) return;
    batch.forEach(c => { val[c.k] = dir < 0 ? c.from : c.to; push(c.k); sync(c.k); });
    flush();
    to.push(batch);
    save(); updateHistoryButtons(); renderPresets();
    toast(`${dir < 0 ? 'Undo' : 'Redo'} · ${batch.length === 1 ? BY_KEY[batch[0].k].label : batch.length + ' controls'}`);
  }
  const undo = () => travel(undoStack, redoStack, -1);
  const redo = () => travel(redoStack, undoStack, 1);

  /* A drag is ONE step of history, not two hundred: the value at the start
     of the gesture is held, and the step is written when the gesture ends. */
  function beginEdit(key){ if (!(key in editStart)) editStart[key] = val[key]; }
  function endEdit(key){
    if (!(key in editStart)) return;
    const from = editStart[key];
    delete editStart[key];
    if (!same(from, val[key])) commit([{ k: key, from, to: val[key] }]);
  }
  function live(key, v){
    const nv = valid(BY_KEY[key], v);
    if (nv === undefined) return;
    val[key] = nv; push(key); flush(); sync(key); save();
  }

  /* ======================================================================
     STYLE
     ====================================================================== */
  const CSS = `
  .cx,.cx *,.cx-fab,.cx-toast,.cx-modal,.cx-modal *{box-sizing:border-box;font-family:Inter,ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif;
    font-size:12px;letter-spacing:normal;text-transform:none;font-weight:400;-webkit-font-smoothing:antialiased;}
  .cx{--a:#4da3ff;--a2:rgba(77,163,255,.16);--tx:#e9ebef;--dim:#8d939d;--faint:#5c626c;--ln:rgba(255,255,255,.08);--fld:rgba(255,255,255,.06);
    position:fixed;top:14px;right:14px;bottom:14px;width:min(384px,calc(100vw - 28px));z-index:2147483000;
    display:flex;color:var(--tx);background:rgba(20,22,27,.72);
    -webkit-backdrop-filter:blur(22px) saturate(150%);backdrop-filter:blur(22px) saturate(150%);
    border:1px solid var(--ln);border-radius:16px;overflow:hidden;
    box-shadow:0 24px 64px rgba(0,0,0,.45),0 4px 14px rgba(0,0,0,.28),inset 0 1px 0 rgba(255,255,255,.04);
    isolation:isolate;mix-blend-mode:normal;line-height:1.35;}
  .cx[hidden],.cx-fab[hidden]{display:none!important;}
  .cx button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;}
  .cx input,.cx select{font:inherit;color:var(--tx);margin:0;}
  .cx svg{display:block;flex:none;}

  .cx-rail{width:52px;flex:none;display:flex;flex-direction:column;align-items:center;gap:4px;padding:12px 0;border-right:1px solid var(--ln);background:rgba(0,0,0,.14);}
  .cx-tab{position:relative;width:36px;height:36px;border-radius:10px;display:grid;place-items:center;color:var(--dim);transition:background .15s,color .15s;}
  .cx-tab:hover{background:var(--fld);color:var(--tx);}
  .cx-tab.is-on{background:var(--a2);color:var(--a);}
  .cx-tab.is-on::before{content:'';position:absolute;left:-8px;top:9px;bottom:9px;width:2px;border-radius:2px;background:var(--a);}

  .cx-main{flex:1;min-width:0;display:flex;flex-direction:column;}
  .cx-top{display:flex;align-items:center;gap:8px;padding:12px 12px 10px;}
  .cx-drag{cursor:grab;user-select:none;-webkit-user-select:none;touch-action:none;}
  .cx-drag:active{cursor:grabbing;}
  .cx.is-float{box-shadow:0 18px 50px rgba(0,0,0,.55);}
  .cx-title{font-weight:600;font-size:13px;}
  .cx-fps{font-variant-numeric:tabular-nums;font-size:11px;padding:2px 7px;border-radius:99px;background:var(--fld);color:var(--dim);display:inline-flex;align-items:center;gap:5px;}
  .cx-fps b{font-weight:400;font-size:11px;}
  .cx-fps i{width:6px;height:6px;border-radius:50%;background:#3ecf8e;}
  .cx-fps.is-mid i{background:#f5b642;} .cx-fps.is-low i{background:#ff5f56;}
  .cx-tools{margin-left:auto;display:flex;gap:2px;}
  .cx-ib{width:26px;height:26px;border-radius:7px;display:grid;place-items:center;color:var(--dim);transition:background .15s,color .15s;}
  .cx-ib:hover{background:var(--fld);color:var(--tx);}
  .cx-ib:disabled{opacity:.35;cursor:default;background:none;color:var(--dim);}
  .cx-ib.is-on{background:var(--a2);color:var(--a);}
  .cx .cx-ab{font-size:10px;font-weight:600;width:auto;padding:0 6px;}

  .cx-search{margin:0 12px;position:relative;display:block;}
  .cx-search svg{position:absolute;left:9px;top:50%;transform:translateY(-50%);color:var(--faint);pointer-events:none;}
  .cx-search input{width:100%;height:30px;border-radius:8px;border:1px solid transparent;background:var(--fld);padding:0 30px 0 29px;outline:none;-webkit-appearance:none;appearance:none;}
  .cx-search input::-webkit-search-cancel-button{display:none;}
  .cx-search input:focus{border-color:rgba(77,163,255,.55);background:rgba(255,255,255,.08);}
  .cx-search input::placeholder{color:var(--faint);}
  .cx .cx-kbd{position:absolute;right:7px;top:50%;transform:translateY(-50%);font-size:10px;color:var(--faint);border:1px solid var(--ln);border-radius:4px;padding:0 5px;line-height:16px;}

  .cx-chips{display:flex;gap:6px;overflow-x:auto;padding:10px 12px 2px;scrollbar-width:none;flex:none;}
  .cx-chips::-webkit-scrollbar{display:none;}
  .cx .cx-chip{flex:none;height:24px;padding:0 10px;border-radius:99px;border:1px solid var(--ln);color:var(--dim);display:inline-flex;align-items:center;gap:6px;white-space:nowrap;transition:all .15s;}
  .cx .cx-chip:hover{color:var(--tx);border-color:rgba(255,255,255,.18);}
  .cx .cx-chip.is-on{background:var(--a2);border-color:rgba(77,163,255,.45);color:var(--a);}
  .cx .cx-chip .x{opacity:.55;font-size:13px;line-height:1;margin-right:-3px;}
  .cx-chip .x:hover{opacity:1;}
  .cx .cx-chip--add{border-style:dashed;}

  .cx-head{display:flex;align-items:baseline;gap:8px;padding:12px 14px 8px;flex:none;}
  .cx .cx-head b{font-size:15px;font-weight:600;}
  .cx-head span{color:var(--faint);font-variant-numeric:tabular-nums;}

  .cx-body{flex:1;min-height:0;overflow-y:auto;padding:0 10px 10px;overscroll-behavior:contain;}
  /* the 3D tab: the engine's own panel (every control of neuroform v30), docked here */
  .cx-body #console.cx-dock{position:static!important;inset:auto!important;width:auto!important;max-height:none!important;overflow:visible!important;display:block!important;}
  .cx-body::-webkit-scrollbar{width:8px;} .cx-body::-webkit-scrollbar-thumb{background:rgba(255,255,255,.1);border-radius:8px;border:2px solid transparent;background-clip:padding-box;}
  .cx-card{border:1px solid var(--ln);border-radius:12px;background:rgba(255,255,255,.025);margin-bottom:8px;}
  .cx .cx-card-h{width:100%;display:flex;align-items:center;gap:6px;padding:9px 10px;color:var(--tx);font-weight:600;text-align:left;}
  .cx-card-h span{font-weight:600;}
  .cx-card-h svg{color:var(--faint);transition:transform .15s;}
  .cx-card.is-shut .cx-card-h svg{transform:rotate(-90deg);}
  .cx-card-h em{font-style:normal;color:var(--faint);margin-left:auto;}
  .cx-card.is-shut .cx-card-b{display:none;}
  .cx-card-b{padding:2px 10px 8px;}
  .cx-empty{color:var(--faint);padding:24px 6px;text-align:center;}

  .cx-row{display:grid;grid-template-columns:92px 1fr;align-items:center;gap:10px;min-height:30px;}
  .cx-row--wide{grid-template-columns:1fr;gap:6px;padding:4px 0 2px;}
  .cx-lab{color:var(--dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;user-select:none;-webkit-user-select:none;position:relative;padding-left:9px;}
  .cx-lab::before{content:'';position:absolute;left:0;top:50%;width:4px;height:4px;margin-top:-2px;border-radius:50%;background:transparent;}
  .cx-row.is-mod .cx-lab{color:var(--tx);}
  .cx-row.is-mod .cx-lab::before{background:var(--a);}
  .cx-lab.is-scrub{cursor:ew-resize;touch-action:none;}
  .cx-lab.is-scrub:hover,.cx-lab.is-drag{color:var(--a)!important;}
  .cx-ctl{display:flex;align-items:center;gap:8px;min-width:0;}

  .cx-range{flex:1;min-width:0;-webkit-appearance:none;appearance:none;height:16px;background:transparent;cursor:pointer;--p:50%;}
  .cx-range::-webkit-slider-runnable-track{height:4px;border-radius:4px;background:linear-gradient(to right,var(--a) var(--p),rgba(255,255,255,.12) var(--p));}
  .cx-range::-moz-range-track{height:4px;border-radius:4px;background:linear-gradient(to right,var(--a) var(--p),rgba(255,255,255,.12) var(--p));}
  .cx-range::-webkit-slider-thumb{-webkit-appearance:none;width:12px;height:12px;margin-top:-4px;border-radius:50%;background:#fff;border:0;box-shadow:0 1px 4px rgba(0,0,0,.5);}
  .cx-range::-moz-range-thumb{width:12px;height:12px;border-radius:50%;background:#fff;border:0;box-shadow:0 1px 4px rgba(0,0,0,.5);}
  .cx-range:focus-visible{outline:none;} .cx-range:focus-visible::-webkit-slider-thumb{box-shadow:0 0 0 3px rgba(77,163,255,.5);}
  .cx-num,.cx-txt,.cx-hex{height:26px;border-radius:7px;border:1px solid transparent;background:var(--fld);padding:0 7px;outline:none;}
  .cx-num{width:58px;flex:none;text-align:right;font-variant-numeric:tabular-nums;}
  .cx-txt{flex:1;min-width:0;} .cx .cx-hex{flex:1;min-width:0;font-variant-numeric:tabular-nums;text-transform:uppercase;}
  .cx-num:focus,.cx-txt:focus,.cx-hex:focus,.cx-sel:focus{border-color:rgba(77,163,255,.55);}

  .cx-sw{width:34px;height:22px;border-radius:99px;background:rgba(255,255,255,.14)!important;position:relative;transition:background .15s;flex:none;}
  .cx-sw::after{content:'';position:absolute;left:3px;top:3px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.4);transition:transform .15s;}
  .cx-sw[aria-checked=true]{background:var(--a)!important;}
  .cx-sw[aria-checked=true]::after{transform:translateX(12px);}

  .cx-color{position:relative;width:26px;height:26px;flex:none;border-radius:7px;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(255,255,255,.18);cursor:pointer;}
  .cx-color input{position:absolute;inset:-8px;width:calc(100% + 16px);height:calc(100% + 16px);border:0;padding:0;cursor:pointer;opacity:0;}
  .cx-color span{position:absolute;inset:0;pointer-events:none;}

  .cx-sel{flex:1;min-width:0;height:26px;border-radius:7px;border:1px solid transparent;background-color:var(--fld);padding:0 24px 0 7px;outline:none;-webkit-appearance:none;appearance:none;cursor:pointer;
    background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M1 1l4 4 4-4' stroke='%238d939d' stroke-width='1.5' fill='none'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 8px center;}
  .cx-sel option{background:#1c1f25;color:#e9ebef;}

  .cx-seg{flex:1;min-width:0;display:flex;background:var(--fld);border-radius:8px;padding:2px;gap:2px;}
  .cx .cx-seg button{flex:1;min-width:0;height:22px;border-radius:6px;color:var(--dim);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 4px;font-size:11px;}
  .cx-seg button:hover{color:var(--tx);}
  .cx .cx-seg button.is-on{background:rgba(255,255,255,.12);color:var(--tx);box-shadow:0 1px 2px rgba(0,0,0,.3);}

  .cx-foot{border-top:1px solid var(--ln);padding:10px 12px 12px;display:grid;grid-template-columns:1fr 1fr;gap:6px;flex:none;}
  .cx .cx-btn{height:30px;border-radius:8px;border:1px solid var(--ln);color:var(--tx);display:inline-flex;align-items:center;justify-content:center;gap:6px;transition:background .15s;}
  .cx .cx-btn:hover{background:var(--fld);}
  .cx .cx-btn--row{flex:1;height:26px;border-radius:7px;}
  .cx .cx-btn--p{background:var(--a);border-color:var(--a);color:#fff;font-weight:600;}
  .cx .cx-btn--p:hover{background:#6bb4ff;}

  .cx-fab{position:fixed;right:14px;bottom:14px;z-index:2147483000;height:32px;padding:0 12px;border-radius:99px;display:inline-flex;align-items:center;gap:8px;
    color:#e9ebef;background:rgba(20,22,27,.72);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);border:1px solid rgba(255,255,255,.08);
    box-shadow:0 10px 30px rgba(0,0,0,.4);cursor:pointer;mix-blend-mode:normal;}
  .cx-fab kbd{font-family:inherit;font-size:10px;color:#8d939d;border:1px solid rgba(255,255,255,.12);border-radius:4px;padding:0 5px;line-height:16px;}
  .cx-fab:hover{border-color:rgba(77,163,255,.5);}

  .cx-toast{position:fixed;right:412px;bottom:26px;z-index:2147483001;padding:7px 12px;border-radius:8px;background:rgba(20,22,27,.9);color:#e9ebef;
    border:1px solid rgba(255,255,255,.08);box-shadow:0 8px 24px rgba(0,0,0,.4);opacity:0;transform:translateY(4px);transition:opacity .18s,transform .18s;pointer-events:none;}
  .cx-toast.is-on{opacity:1;transform:none;}
  .cx-hidden-ui .cx-toast{right:14px;bottom:58px;}
  @media (max-width:760px){.cx-toast{right:14px;bottom:58px;}}

  .cx-modal{position:fixed;inset:0;z-index:2147483002;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:24px;}
  .cx-modal-box{width:min(560px,100%);background:#16181d;border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:14px;color:#e9ebef;box-shadow:0 24px 64px rgba(0,0,0,.5);}
  .cx-modal-box p{margin:0 0 10px;color:#8d939d;}
  .cx-modal textarea{width:100%;height:260px;resize:vertical;border-radius:8px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);color:#e9ebef;
    font:11px/1.5 ui-monospace,'SF Mono',Menlo,monospace;padding:10px;outline:none;}
  .cx-modal-row{display:flex;gap:6px;justify-content:flex-end;margin-top:10px;}
  .cx-modal-row button{height:30px;padding:0 14px;border-radius:8px;border:1px solid rgba(255,255,255,.1);background:none;color:#e9ebef;cursor:pointer;}
  .cx-modal-row button.p{background:#4da3ff;border-color:#4da3ff;color:#fff;font-weight:600;}

  .cx-capturing .cx,.cx-capturing .cx-fab,.cx-capturing .cx-toast{visibility:hidden!important;}
  `;

  /* Inter is the console's face only — the site never loads it. From
     Google Fonts; if that is unreachable the stack falls to the system UI
     face and nothing else changes. */
  function loadInter(){
    if (document.querySelector('link[data-cx-font]')) return;
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;600&display=swap';
    l.dataset.cxFont = '';
    document.head.appendChild(l);
  }

  /* ======================================================================
     ICONS — 16px, 1.5 stroke
     ====================================================================== */
  const P = {
    grain:  '<circle cx="4" cy="4" r="1.2"/><circle cx="10" cy="3" r="1.2"/><circle cx="7" cy="8" r="1.2"/><circle cx="13" cy="8" r="1.2"/><circle cx="3" cy="12" r="1.2"/><circle cx="10" cy="13" r="1.2"/>',
    layers: '<path d="M8 2l6 3.2-6 3.2-6-3.2z"/><path d="M2 8.4l6 3.2 6-3.2"/><path d="M2 11.4l6 3.2 6-3.2" opacity=".6"/>',
    cross:  '<path d="M8 1.5v4M8 10.5v4M1.5 8h4M10.5 8h4"/><circle cx="8" cy="8" r="1.5"/>',
    type:   '<path d="M3 3.5h10M8 3.5v10M5.5 13.5h5"/>',
    play:   '<path d="M2 2.5h3v3H2zM6.5 6.5h3v3h-3zM11 10.5h3v3h-3z"/>',
    load:   '<circle cx="8" cy="8" r="5.5" stroke-dasharray="1.5 1.5"/><path d="M8 2.5a5.5 5.5 0 015.5 5.5"/>',
    cube:   '<path d="M8 1.8l5.5 3.1v6.2L8 14.2l-5.5-3.1V4.9z"/><path d="M2.5 4.9L8 8l5.5-3.1M8 8v6.2"/>',
    camera: '<path d="M2.5 5.5h2.2L6 3.8h4l1.3 1.7h2.2v7h-11z"/><circle cx="8" cy="9" r="2.3"/>',
    undo:   '<path d="M5.5 4L2.5 7l3 3"/><path d="M2.5 7h7a4 4 0 010 8H7"/>',
    redo:   '<path d="M10.5 4l3 3-3 3"/><path d="M13.5 7h-7a4 4 0 000 8H9"/>',
    full:   '<path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10"/>',
    hide:   '<path d="M6 3.5l4.5 4.5L6 12.5"/>',
    search: '<circle cx="7" cy="7" r="4.3"/><path d="M10.2 10.2l3.3 3.3"/>',
    chev:   '<path d="M4 6l4 4 4-4"/>',
    copy:   '<rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 5.5v-2a1 1 0 00-1-1h-6a1 1 0 00-1 1v6a1 1 0 001 1h2"/>',
    paste:  '<rect x="3" y="3" width="10" height="11" rx="1.5"/><path d="M6 3V2h4v1M5.5 7h5M5.5 10h3"/>',
  };
  const icon = (n, s = 16) => `<svg width="${s}" height="${s}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${P[n]}</svg>`;

  /* ======================================================================
     BUILD
     ====================================================================== */
  const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

  let root, rail, bodyEl, headEl, chipsEl, searchEl, fpsEl, fab, toastEl, btnUndo, btnRedo, btnAB;
  let query = '';

  function build(){
    const st = document.createElement('style');
    st.dataset.cx = '';
    st.textContent = CSS;
    document.head.appendChild(st);
    loadInter();

    root = h('aside', 'cx');
    root.setAttribute('aria-label', 'Settings console');
    root.setAttribute('data-lenis-prevent', '');   // Lenis must not hijack the panel's own scrolling

    rail = h('nav', 'cx-rail');
    rail.setAttribute('aria-label', 'Tabs');
    TABS.forEach(t => {
      const b = h('button', 'cx-tab', icon(t.icon, 18));
      b.title = t.name; b.dataset.tab = t.id;
      b.setAttribute('aria-label', t.name);
      b.addEventListener('click', () => { ui.tab = t.id; query = ''; searchEl.value = ''; save(); render(); });
      rail.appendChild(b);
    });

    const main = h('div', 'cx-main');

    const top = h('div', 'cx-top');
    top.appendChild(h('span', 'cx-title', 'Console'));
    fpsEl = h('span', 'cx-fps', '<i></i><b>– fps</b>');
    top.appendChild(fpsEl);
    const tools = h('div', 'cx-tools');
    const tool = (name, title, fn, cls) => {
      const b = h('button', 'cx-ib' + (cls ? ' ' + cls : ''), name === 'ab' ? 'A/B' : icon(name));
      b.title = title; b.setAttribute('aria-label', title);
      b.addEventListener('click', fn);
      tools.appendChild(b);
      return b;
    };
    tool('camera', 'Screenshot', screenshot);
    btnUndo = tool('undo', 'Undo  ⌘Z', undo);
    btnRedo = tool('redo', 'Redo  ⌘⇧Z', redo);
    btnAB = tool('ab', 'A/B — switch all effects off to compare', toggleAB, 'cx-ab');
    tool('full', 'Fullscreen', toggleFullscreen);
    tool('hide', 'Hide  H', () => setHidden(true));
    top.appendChild(tools);
    main.appendChild(top);

    const s = h('label', 'cx-search', icon('search', 14) + '<input type="search" placeholder="Search controls" spellcheck="false" autocomplete="off"><span class="cx-kbd">/</span>');
    searchEl = s.querySelector('input');
    searchEl.addEventListener('input', () => { query = searchEl.value.trim(); render(); });
    searchEl.addEventListener('keydown', e => { if (e.key === 'Escape'){ searchEl.value = ''; query = ''; render(); searchEl.blur(); e.stopPropagation(); } });
    main.appendChild(s);

    chipsEl = h('div', 'cx-chips');
    main.appendChild(chipsEl);

    headEl = h('div', 'cx-head');
    main.appendChild(headEl);

    bodyEl = h('div', 'cx-body');
    main.appendChild(bodyEl);

    const foot = h('div', 'cx-foot');
    const fbtn = (html, fn, cls) => { const b = h('button', 'cx-btn' + (cls ? ' ' + cls : ''), html); b.addEventListener('click', fn); foot.appendChild(b); return b; };
    fbtn('Reset tab', resetTab);
    fbtn('Reset all', resetAll);
    fbtn(icon('copy', 14) + 'Copy JSON', copyJSON, 'cx-btn--p');
    fbtn(icon('paste', 14) + 'Paste JSON', pasteJSON);
    main.appendChild(foot);

    root.appendChild(rail);
    root.appendChild(main);
    document.body.appendChild(root);

    /* MOVABLE: drag the header (anywhere but its buttons) to move the panel
       out of the way. Once moved it is a shorter floating window; the place
       is remembered. Double-click the header to dock it back. */
    top.classList.add('cx-drag');
    top.title = 'Drag to move · double-click to dock';
    const place = () => {
      if (!ui.pos){ root.style.left = root.style.top = root.style.height = ''; root.style.right = root.style.bottom = ''; root.classList.remove('is-float'); return; }
      const w = root.offsetWidth || 384, hh = Math.min(560, innerHeight - 28);
      const x = Math.max(6, Math.min(innerWidth - w - 6, ui.pos.x));
      const y = Math.max(6, Math.min(innerHeight - 60, ui.pos.y));
      root.classList.add('is-float');
      Object.assign(root.style, { left: x + 'px', top: y + 'px', right: 'auto', bottom: 'auto', height: Math.min(hh, innerHeight - y - 6) + 'px' });
    };
    top.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('button, input, select')) return;
      e.preventDefault();
      top.setPointerCapture(e.pointerId);
      const r = root.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
      const move = ev => { ui.pos = { x: ev.clientX - dx, y: ev.clientY - dy }; place(); };
      const up = () => { top.removeEventListener('pointermove', move); top.removeEventListener('pointerup', up); save(); };
      top.addEventListener('pointermove', move); top.addEventListener('pointerup', up);
    });
    top.addEventListener('dblclick', e => { if (e.target.closest('button')) return; ui.pos = null; place(); save(); });
    window.addEventListener('resize', place);
    place();

    fab = h('button', 'cx-fab', 'Console <kbd>H</kbd>');
    fab.setAttribute('aria-label', 'Show console (H)');
    fab.addEventListener('click', () => setHidden(false));
    document.body.appendChild(fab);

    toastEl = h('div', 'cx-toast');
    toastEl.setAttribute('role', 'status');
    document.body.appendChild(toastEl);

    window.addEventListener('keydown', onKey);
    setHidden(ui.hidden, true);
    render();
    updateHistoryButtons();
  }

  /* ---- rendering ------------------------------------------------------- */
  const views = new Map();   // key -> [sync functions] for what is on screen now
  function sync(key){ (views.get(key) || []).forEach(f => f()); }

  function render(){
    views.clear();
    rail.querySelectorAll('.cx-tab').forEach(b => b.classList.toggle('is-on', !query && b.dataset.tab === ui.tab));
    renderPresets();
    /* the 3D engine's panel is only lent to the 3D tab: give it back first */
    const eng = document.getElementById('console');
    if (eng && eng.classList.contains('cx-dock')){ eng.classList.remove('cx-dock'); eng.classList.add('hidden'); document.body.appendChild(eng); }
    bodyEl.innerHTML = '';
    /* THE 3D TAB: all the engine's controls, its own panel (the HTML build's) */
    if (!query && ui.tab === '3d'){
      headEl.innerHTML = '<b>3D engine</b><span>every control of the build</span>';
      if (eng){ eng.classList.remove('hidden'); eng.classList.add('cx-dock'); bodyEl.appendChild(eng); }
      else {
        bodyEl.appendChild(h('div', 'cx-empty', 'The 3D engine is not running on this page yet (it loads with the 3D).'));
        window.addEventListener('nf3d:engine', () => setTimeout(() => ui.tab === '3d' && render(), 300), { once: true });
      }
      return;
    }

    let rows, title;
    const groups = [];
    if (query){
      const q = query.toLowerCase();
      rows = ROWS.filter(r => [r.label, r.group, tabName(r.tab), r.key].some(s => s.toLowerCase().includes(q)));
      title = `<b>Search</b><span>${rows.length} ${rows.length === 1 ? 'match' : 'matches'}</span>`;
      rows.forEach(r => {
        const id = tabName(r.tab) + ' · ' + r.group;
        let g = groups.find(x => x.id === id);
        if (!g) groups.push(g = { id, name: id, rows: [], cid: r.tab + '/' + r.group, open: true });
        g.rows.push(r);
      });
    } else {
      rows = ROWS.filter(r => r.tab === ui.tab);
      title = `<b>${tabName(ui.tab)}</b><span>${rows.length} controls</span>`;
      rows.forEach(r => {
        let g = groups.find(x => x.id === r.group);
        if (!g) groups.push(g = { id: r.group, name: r.group, rows: [], cid: r.tab + '/' + r.group });
        g.rows.push(r);
      });
    }
    headEl.innerHTML = title;

    if (!groups.length){
      bodyEl.appendChild(h('div', 'cx-empty', query ? 'Nothing matches “' + esc(query) + '”' : 'No controls in this tab yet'));
      return;
    }
    groups.forEach(g => {
      const shut = !g.open && !!ui.collapsed[g.cid];
      const card = h('section', 'cx-card' + (shut ? ' is-shut' : ''));
      const hd = h('button', 'cx-card-h', icon('chev', 14) + '<span>' + esc(g.name) + '</span><em>' + g.rows.length + '</em>');
      hd.setAttribute('aria-expanded', String(!shut));
      hd.addEventListener('click', () => {
        const open = !card.classList.toggle('is-shut');
        hd.setAttribute('aria-expanded', String(open));
        if (!query){ if (open) delete ui.collapsed[g.cid]; else ui.collapsed[g.cid] = 1; save(); }
      });
      const bd = h('div', 'cx-card-b');
      g.rows.forEach(r => bd.appendChild(control(r)));
      card.appendChild(hd); card.appendChild(bd);
      bodyEl.appendChild(card);
    });
  }

  function esc(s){ return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  const fmt = v => String(+(+v).toFixed(4));

  function control(r){
    const row = h('div', 'cx-row');
    const lab = h('span', 'cx-lab', esc(r.label));
    lab.title = r.key + '  ·  double-click to reset';
    const ctl = h('div', 'cx-ctl');
    row.appendChild(lab); row.appendChild(ctl);

    const syncs = [];

    if (r.type === 'action'){
      lab.title = r.key;
      const btn = h('button', 'cx-btn cx-btn--row', esc(r.label));
      btn.addEventListener('click', () => {
        const [obj, prop] = r.key.split('.');
        const t = window[obj];
        if (t && typeof t[prop] === 'function') t[prop]();
        else toast(obj + ' is not on this page');
      });
      ctl.appendChild(btn);
      return row;
    }

    syncs.push(() => row.classList.toggle('is-mod', !same(val[r.key], r.def)));
    lab.addEventListener('dblclick', () => set(r.key, r.def));

    if (r.type === 'range'){
      const rng = h('input', 'cx-range');
      Object.assign(rng, { type: 'range', min: r.min, max: r.max, step: r.step });
      rng.setAttribute('aria-label', r.label);
      const num = h('input', 'cx-num');
      Object.assign(num, { type: 'text', inputMode: 'decimal', spellcheck: false });
      num.setAttribute('aria-label', r.label + ' value');
      syncs.push(() => {
        rng.value = val[r.key];
        rng.style.setProperty('--p', ((val[r.key] - r.min) / (r.max - r.min) * 100) + '%');
        if (document.activeElement !== num) num.value = fmt(val[r.key]);
      });
      rng.addEventListener('pointerdown', () => beginEdit(r.key));
      rng.addEventListener('focus', () => beginEdit(r.key));
      rng.addEventListener('input', () => live(r.key, +rng.value));
      rng.addEventListener('change', () => endEdit(r.key));
      rng.addEventListener('blur', () => endEdit(r.key));

      const commitNum = () => {
        const v = parseFloat(num.value.replace(',', '.'));
        if (isFinite(v)) set(r.key, v);
        num.value = fmt(val[r.key]);
      };
      num.addEventListener('change', commitNum);
      num.addEventListener('keydown', e => {
        if (e.key === 'Enter'){ commitNum(); num.select(); }
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown'){
          e.preventDefault();
          const m = (e.shiftKey ? 10 : 1) * (e.key === 'ArrowUp' ? 1 : -1);
          set(r.key, +(val[r.key] + m * r.step).toFixed(decimals(r.step) + 2));
          num.value = fmt(val[r.key]);
        }
      });
      num.addEventListener('focus', () => num.select());

      /* SCRUB BY THE NAME, as in a design tool. The full range is ~300px of
         drag; Shift x4, Alt x0.2. One gesture = one undo step. */
      lab.classList.add('is-scrub');
      lab.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        e.preventDefault();
        lab.setPointerCapture(e.pointerId);
        lab.classList.add('is-drag');
        beginEdit(r.key);
        const x0 = e.clientX, v0 = val[r.key];
        const move = ev => {
          const k = (ev.shiftKey ? 4 : 1) * (ev.altKey ? 0.2 : 1);
          const raw = v0 + (ev.clientX - x0) * (r.max - r.min) / 300 * k;
          const snapped = Math.round((raw - r.min) / r.step) * r.step + r.min;
          live(r.key, +snapped.toFixed(decimals(r.step) + 2));
        };
        const up = () => {
          lab.classList.remove('is-drag');
          lab.removeEventListener('pointermove', move);
          lab.removeEventListener('pointerup', up);
          lab.removeEventListener('pointercancel', up);
          endEdit(r.key);
        };
        lab.addEventListener('pointermove', move);
        lab.addEventListener('pointerup', up);
        lab.addEventListener('pointercancel', up);
      });
      ctl.appendChild(rng); ctl.appendChild(num);
    }

    else if (r.type === 'toggle'){
      const sw = h('button', 'cx-sw');
      sw.setAttribute('role', 'switch');
      sw.setAttribute('aria-label', r.label);
      sw.addEventListener('click', () => set(r.key, !val[r.key]));
      syncs.push(() => sw.setAttribute('aria-checked', String(!!val[r.key])));
      ctl.appendChild(sw);
    }

    else if (r.type === 'color'){
      const box = h('label', 'cx-color', '<input type="color"><span></span>');
      const pick = box.querySelector('input'), chip = box.querySelector('span');
      pick.setAttribute('aria-label', r.label);
      const hex = h('input', 'cx-hex');
      Object.assign(hex, { type: 'text', spellcheck: false, maxLength: 7 });
      hex.setAttribute('aria-label', r.label + ' hex');
      syncs.push(() => {
        pick.value = val[r.key]; chip.style.background = val[r.key];
        if (document.activeElement !== hex) hex.value = val[r.key];
      });
      pick.addEventListener('focus', () => beginEdit(r.key));
      pick.addEventListener('input', () => live(r.key, pick.value));
      pick.addEventListener('change', () => endEdit(r.key));
      pick.addEventListener('blur', () => endEdit(r.key));
      const commitHex = () => {
        let v = hex.value.trim();
        if (!v.startsWith('#')) v = '#' + v;
        if (/^#[0-9a-f]{3}$/i.test(v)) v = '#' + v.slice(1).split('').map(c => c + c).join('');
        set(r.key, v);
        hex.value = val[r.key];
      };
      hex.addEventListener('change', commitHex);
      hex.addEventListener('keydown', e => { if (e.key === 'Enter') commitHex(); });
      ctl.appendChild(box); ctl.appendChild(hex);
    }

    else if (r.type === 'select'){
      const sel = h('select', 'cx-sel', r.options.map(o => `<option value="${esc(o)}">${esc(o)}</option>`).join(''));
      sel.setAttribute('aria-label', r.label);
      sel.addEventListener('change', () => set(r.key, sel.value));
      syncs.push(() => { sel.value = val[r.key]; });
      ctl.appendChild(sel);
    }

    else if (r.type === 'segment'){
      row.classList.add('cx-row--wide');   // options get the full card width, under the name
      const seg = h('div', 'cx-seg');
      seg.setAttribute('role', 'radiogroup');
      seg.setAttribute('aria-label', r.label);
      const btns = r.options.map(o => {
        const b = h('button', '', esc(o));
        b.title = o;
        b.setAttribute('role', 'radio');
        b.addEventListener('click', () => set(r.key, o));
        seg.appendChild(b);
        return [o, b];
      });
      syncs.push(() => btns.forEach(([o, b]) => { b.classList.toggle('is-on', o === val[r.key]); b.setAttribute('aria-checked', String(o === val[r.key])); }));
      ctl.appendChild(seg);
    }

    else if (r.type === 'text'){
      const inp = h('input', 'cx-txt');
      Object.assign(inp, { type: 'text', spellcheck: false });
      inp.setAttribute('aria-label', r.label);
      inp.addEventListener('focus', () => beginEdit(r.key));
      inp.addEventListener('input', () => live(r.key, inp.value));
      inp.addEventListener('change', () => endEdit(r.key));
      inp.addEventListener('blur', () => endEdit(r.key));
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') inp.blur(); });
      syncs.push(() => { if (document.activeElement !== inp) inp.value = val[r.key]; });
      ctl.appendChild(inp);
    }

    views.set(r.key, (views.get(r.key) || []).concat(syncs));
    syncs.forEach(f => f());
    return row;
  }

  /* ---- presets --------------------------------------------------------- */
  const PRESET_ROWS = () => VROWS.filter(r => r.tab !== 'copy');
  const presetTarget = p => PRESET_ROWS().map(r => [r.key, r.key in p.values ? p.values[r.key] : r.def]);
  const presetActive = p => presetTarget(p).every(([k, v]) => same(val[k], valid(BY_KEY[k], v)));

  function renderPresets(){
    if (!chipsEl) return;
    chipsEl.innerHTML = '';
    const all = PRESETS.map(p => ({ ...p, user: false })).concat(userPresets.map(p => ({ ...p, user: true })));
    all.forEach(p => {
      const c = h('button', 'cx-chip' + (presetActive(p) ? ' is-on' : ''), esc(p.name) + (p.user ? '<span class="x" title="Delete preset">×</span>' : ''));
      c.addEventListener('click', e => {
        if (e.target.classList.contains('x')){
          if (confirm(`Delete preset “${p.name}”?`)){
            userPresets = userPresets.filter(u => u.name !== p.name);
            save(); renderPresets();
          }
          return;
        }
        setMany(presetTarget(p), 'Preset ' + p.name);
      });
      chipsEl.appendChild(c);
    });
    const add = h('button', 'cx-chip cx-chip--add', '+ Save');
    add.title = 'Save the current look as a preset';
    add.addEventListener('click', () => {
      const name = (prompt('Preset name') || '').trim();
      if (!name) return;
      const values = {};
      PRESET_ROWS().forEach(r => { if (!same(val[r.key], r.def)) values[r.key] = val[r.key]; });
      userPresets = userPresets.filter(u => u.name !== name).concat([{ name, values }]);
      save(); renderPresets(); toast('Saved preset ' + name);
    });
    chipsEl.appendChild(add);
  }

  /* ---- actions --------------------------------------------------------- */
  function resetTab(){
    const tab = ui.tab;
    setMany(VROWS.filter(r => r.tab === tab).map(r => [r.key, r.def]), 'Reset ' + tabName(tab));
  }
  function resetAll(){ setMany(VROWS.map(r => [r.key, r.def]), 'Reset all'); }

  function exportJSON(){
    const out = {};
    VROWS.forEach(r => { out[r.key] = val[r.key]; });
    return JSON.stringify(out, null, 2);
  }
  async function copyJSON(){
    const text = exportJSON();
    try { await navigator.clipboard.writeText(text); toast('Settings copied — paste them into the chat'); }
    catch (e){ modal('Copy these settings:', text, null); }
  }
  function importJSON(text){
    let data;
    try { data = JSON.parse(text); } catch (e){ toast('That is not valid JSON'); return false; }
    const changes = [];
    let unknown = 0;
    Object.keys(data || {}).forEach(k => { if (VKEY[k]) changes.push([k, data[k]]); else unknown++; });
    if (!changes.length){ toast('No known settings in that JSON'); return false; }
    setMany(changes, 'Pasted' + (unknown ? ` (${unknown} unknown skipped)` : ''));
    return true;
  }
  async function pasteJSON(){
    try {
      const text = await navigator.clipboard.readText();
      if (text && importJSON(text)) return;
    } catch (e){}
    modal('Paste settings JSON here:', '', importJSON);
  }

  function modal(msg, text, onApply){
    const m = h('div', 'cx-modal', `<div class="cx-modal-box"><p>${esc(msg)}</p><textarea spellcheck="false"></textarea>
      <div class="cx-modal-row"><button data-x>Close</button>${onApply ? '<button class="p" data-ok>Apply</button>' : ''}</div></div>`);
    const ta = m.querySelector('textarea');
    ta.value = text;
    const close = () => m.remove();
    m.addEventListener('click', e => { if (e.target === m || e.target.hasAttribute('data-x')) close(); });
    if (onApply) m.querySelector('[data-ok]').addEventListener('click', () => { if (onApply(ta.value)) close(); });
    m.addEventListener('keydown', e => { if (e.key === 'Escape'){ e.stopPropagation(); close(); } });
    document.body.appendChild(m);
    ta.focus(); if (text) ta.select();
  }

  function toggleAB(){
    const off = document.documentElement.classList.toggle('fx-off');
    btnAB.classList.toggle('is-on', off);
    toast(off ? 'A — effects off' : 'B — effects on');
  }

  function toggleFullscreen(){
    if (document.fullscreenElement) document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => toast('Fullscreen was refused'));
  }

  /* SCREENSHOT OF THE REAL PIXELS. A DOM-to-image library would redraw the
     page itself and get the blend modes, masks and the grain wrong, so this
     asks the browser for a capture of the tab instead (it shows its own
     "share this tab" prompt), hides the console, grabs one frame and saves
     it as a PNG. */
  async function screenshot(){
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia){ toast('This browser cannot capture the tab'); return; }
    let stream;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: 'browser' }, audio: false,
        preferCurrentTab: true, selfBrowserSurface: 'include',
      });
    } catch (e){ toast('Screenshot cancelled'); return; }
    document.documentElement.classList.add('cx-capturing');
    try {
      const v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.srcObject = stream;
      await v.play();
      await new Promise(r => setTimeout(r, 350));   // the prompt closing and the console hiding must reach the capture
      const c = document.createElement('canvas');
      c.width = v.videoWidth; c.height = v.videoHeight;
      c.getContext('2d').drawImage(v, 0, 0);
      const blob = await new Promise(r => c.toBlob(r, 'image/png'));
      const a = document.createElement('a');
      const d = new Date(), p2 = n => String(n).padStart(2, '0');
      a.download = `neuroform-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}.png`;
      a.href = URL.createObjectURL(blob);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      toast('Screenshot saved');
    } catch (e){
      toast('Screenshot failed');
    } finally {
      stream.getTracks().forEach(t => t.stop());
      document.documentElement.classList.remove('cx-capturing');
    }
  }

  function setHidden(hidden, silent){
    ui.hidden = !!hidden;
    root.hidden = ui.hidden;
    fab.hidden = true;   /* no button on the page: H opens the console */
    document.documentElement.classList.toggle('cx-hidden-ui', ui.hidden);
    if (!silent) save();
    if (!ui.hidden) startFps();
  }

  function updateHistoryButtons(){
    if (!btnUndo) return;
    btnUndo.disabled = !undoStack.length;
    btnRedo.disabled = !redoStack.length;
  }

  let toastT = 0;
  function toast(msg){
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove('is-on'), 1800);
  }

  /* ---- FPS: counted only while the panel is open ------------------------ */
  let fpsRaf = 0;
  function startFps(){
    if (fpsRaf) return;
    let frames = 0, t0 = performance.now();
    const tick = now => {
      if (ui.hidden){ fpsRaf = 0; return; }
      frames++;
      if (now - t0 >= 500){
        const fps = Math.round(frames * 1000 / (now - t0));
        frames = 0; t0 = now;
        fpsEl.querySelector('b').textContent = fps + ' fps';
        fpsEl.classList.toggle('is-mid', fps < 50 && fps >= 30);
        fpsEl.classList.toggle('is-low', fps < 30);
      }
      fpsRaf = requestAnimationFrame(tick);
    };
    fpsRaf = requestAnimationFrame(tick);
  }

  /* ---- keys ------------------------------------------------------------ */
  function typing(t){
    return t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) &&
           !(t.tagName === 'INPUT' && /^(range|checkbox|color|button)$/.test(t.type));
  }
  function onKey(e){
    const mod = e.metaKey || e.ctrlKey;
    /* e.code, not e.key: on a Ukrainian layout the H key types "р" and the
       Z key types "я", and a shortcut must not depend on the layout. */
    if (mod && e.code === 'KeyZ' && !typing(e.target)){
      e.preventDefault();
      if (e.shiftKey) redo(); else undo();
      return;
    }
    if (mod && e.code === 'KeyY' && !typing(e.target)){ e.preventDefault(); redo(); return; }
    if (mod || e.altKey || typing(e.target)) return;
    if (e.code === 'KeyH'){ e.preventDefault(); setHidden(!ui.hidden); return; }
    if (e.key === '/' || e.code === 'Slash'){
      e.preventDefault();
      if (ui.hidden) setHidden(false);
      searchEl.focus(); searchEl.select();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();

  window.CONSOLE = { rows: ROWS, values: val, set, undo, redo, exportJSON, importJSON };
})();
