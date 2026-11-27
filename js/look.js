/* ==========================================================================
   look.js — the hero's visual constants and copy, as targets for the console.

   Two objects, both driven by js/console.js:
     window.LOOK — visual values, each written to one CSS variable or class on
                   .hero (see the LOOK DIALS block in css/sections.css)
     window.TEXT — the hero's copy, each written into one element

   Defaults are the Figma file's values. When a tuned value is baked in it
   changes in THREE places: CONFIG here, the variable in sections.css (so the
   page is right with JS off), and the control's default in js/console.js.
   The console warns in the browser console when its default and CONFIG
   disagree, which is how a half-done bake is caught.
   ========================================================================== */
window.PAGE.register('look', function (scope) {
  'use strict';
  const hero = scope.querySelector('.hero');
  if (!hero) return;

  const CONFIG = {
    texOn:        true,
    texOpacity:   0.4,          // headline + circle texture, the file's 40%
    texBlend:     'luminosity', // the file's blend
    stripesOn:    true,
    stripeAlpha:  0.06,         // viewer stripes, the file's 6%
    stripeGap:    4,            // px between stripe centres (half the file's 9.5438 and as wide as the gap: denser)
    stripeWidth:  2,            // px, stroke width (half the file's 4)
    stripeAngle:  22.587,       // degrees from vertical, as Figma reports it
    ruleOpacity:  0.2,          // the two dotted rules in the left panel
    hudOpacity:   1,            // brackets, tees, corner ticks, thumbnail frames
    labelOpacity: 1,            // the left panel's labels
  };

  /* Figma rotates a VERTICAL line by 22.587deg; CSS measures a gradient's
     angle along the stripes' normal from "to top". They differ by 90deg, so
     the console shows the number Figma shows and the conversion lives here. */
  const VARS = {
    texOpacity:   v => ['--tex-opacity', v],
    texBlend:     v => ['--tex-blend', v],
    stripeAlpha:  v => ['--stripe-alpha', v],
    stripeGap:    v => ['--stripe-gap', v + 'px'],
    stripeWidth:  v => ['--stripe-w', v + 'px'],
    stripeAngle:  v => ['--stripe-angle', (90 + v) + 'deg'],
    ruleOpacity:  v => ['--rule-opacity', v],
    hudOpacity:   v => ['--hud-opacity', v],
    labelOpacity: v => ['--label-opacity', v],
  };

  function apply(){
    for (const k in VARS){
      const [prop, val] = VARS[k](CONFIG[k]);
      hero.style.setProperty(prop, String(val));
    }
    hero.classList.toggle('no-tex', !CONFIG.texOn);
    hero.classList.toggle('no-stripes', !CONFIG.stripesOn);
  }

  window.LOOK = { config: CONFIG, apply };

  return function destroy(){
    for (const k in VARS) hero.style.removeProperty(VARS[k](CONFIG[k])[0]);
    hero.classList.remove('no-tex', 'no-stripes');
    if (window.LOOK && window.LOOK.config === CONFIG) delete window.LOOK;
  };
});

window.PAGE.register('text', function (scope) {
  'use strict';
  /* key -> the element whose text it is. The defaults are READ FROM THE
     MARKUP rather than typed a second time, so the HTML stays the one place
     the copy lives. */
  const SEL = {
    cta: '.cta .t',
    viewer1: '.v-lbl--1',
    viewer2: '.v-lbl--2',
    rangeLabel: '.v-lbl--range',
    /* .v-lbl--mid / --max are NOT here: they are the live cursor X / Y
       (js/hero.js), and copy written into them would be overwritten. */
    hudTL: '.lbl--tl',
    hudTC: '.lbl--tc',
    hudTR: '.lbl--tr',
    hudBL: '.lbl--bl',
    hudBR: '.lbl--br',
  };
  const els = {}, CONFIG = {};
  for (const k in SEL){
    const el = scope.querySelector(SEL[k]);
    if (!el) continue;
    els[k] = el;
    CONFIG[k] = el.textContent.trim();
  }
  const original = { ...CONFIG };

  function apply(){
    for (const k in els){
      if (els[k].textContent !== CONFIG[k]) els[k].textContent = CONFIG[k];
    }
  }

  window.TEXT = { config: CONFIG, apply };

  return function destroy(){
    for (const k in els) els[k].textContent = original[k];
    if (window.TEXT && window.TEXT.config === CONFIG) delete window.TEXT;
  };
});
