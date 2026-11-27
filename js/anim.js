/* ==========================================================================
   anim.js — every entrance animation on the page, in one module.

   THE FIVE RULES THIS FILE EXISTS TO ENFORCE. Each one is a bug that has
   actually shipped; the comment beside each is the symptom you would see.

   1. NOTHING IS MEASURED OR SPLIT BEFORE document.fonts.ready.
      Split into characters against the fallback face and every character's
      width is wrong; the line re-wraps when the real font lands and the
      animation runs on pieces that have moved.

   2. THE PAGE IS HIDDEN UNTIL THE TIMELINE EXISTS, then released ONCE.
      Otherwise the un-animated state paints for a frame or two first — the
      flash of the finished page before it rewinds and plays.

   3. ONLY transform AND opacity ARE ANIMATED.
      Those two are handled by the compositor. Animating top/left/width/height
      or filter re-runs layout or paint every frame, which is where a
      scroll-linked animation starts dropping frames.

   4. ScrollTrigger.refresh() AFTER images, video and fonts.
      Triggers cache their start/end pixel positions at creation. Anything
      that changes the page height afterwards — an image arriving and pushing
      the page down — leaves every trigger firing at the wrong scroll offset.

   5. EVERYTHING IS RETURNED FROM destroy().
      A ScrollTrigger outlives its DOM. Left alive it keeps measuring elements
      that no longer exist, and on the next page it fires against the wrong
      ones.
   ========================================================================== */
window.PAGE.register('anim', function (scope) {
  'use strict';

  /* ---- THE DIALS ---------------------------------------------------------
     Every number the animation has, in one object, so the panel in
     js/console.js can drive them and you can tune by eye. Nothing is tuned by
     typing a number in here first. */
  const CONFIG = {
    dur:      0.9,     // seconds, one line's entrance
    stagger:  0.05,    // seconds between consecutive lines
    yFrom:    28,      // px the line rises from
    ease:     'out',   // see EASES below
    start:    'top 80%',   // ScrollTrigger: element top hits 80% down the screen
    once:     true,    // play once, or replay every time it re-enters
  };

  /* ---- IF GSAP IS NOT THERE, SHOW THE PAGE AND STOP ----------------------
     THE PAGE HIDES ITSELF IN THE <head> AND ONLY THIS FILE UNHIDES IT. So a
     GSAP that never arrives — a blocked CDN, an offline visitor, an ad
     blocker, a corporate proxy, jsDelivr having a bad afternoon — is not a
     missing animation, it is a permanently blank white page. Verified in a
     browser with the CDN blocked: `is-booting` stayed on, the headline sat at
     opacity 0, and nothing in the console said why.

     A site must never depend on a third-party file to be READABLE. Content
     first, animation second. */
  if (typeof gsap === 'undefined'){
    document.documentElement.classList.remove('is-booting');
    console.warn('[anim] GSAP did not load — the page is shown unanimated.');
    return;
  }

  /* CustomEase lets an ease be copied out of a design tool as a path rather
     than picked from a list of names. `out` is GSAP's own power2.out. */
  const EASES = { out: 'power2.out', expo: 'expo.out', linear: 'none' };
  if (typeof CustomEase !== 'undefined'){
    gsap.registerPlugin(CustomEase);
    EASES.design = CustomEase.create('design', 'M0,0 C0.25,0.1 0.25,1 1,1');
  }
  if (typeof ScrollTrigger !== 'undefined') gsap.registerPlugin(ScrollTrigger);

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const on = window.PAGE.bindings();
  let ctx = null, mm = null;

  /* ---- SPLITTING, BY HAND ------------------------------------------------
     GSAP's SplitText does this and more; this is here so the template has no
     plugin it cannot run without. It wraps each WORD, not each character:
     words survive re-wrapping at another window width, characters do not, and
     a per-character stagger on a full sentence reads as a novelty rather than
     as an entrance.

     aria-label on the parent and aria-hidden on the pieces keeps the sentence
     readable to a screen reader — split text is otherwise announced one word
     at a time. */
  function splitWords(el){
    if (el.dataset.splitDone) return [...el.querySelectorAll('.w > span')];

    /* WALK childNodes, DO NOT READ textContent. `el.textContent = ''` and a
       rebuild from the plain string destroys everything the designer put in
       the markup — a <br> at their line break, a <span> on one accented word,
       a non-breaking space. A three-section landing page headline almost
       always has an explicit break in it. */
    const src = [...el.childNodes];
    /* A <br> contributes NO character to textContent, so the words either side
       of a designed line break run together — measured: "goes" + "here" came
       back as "goeshere", which is what a screen reader would then say. Put the
       space back before reading the label. */
    const label = src.map(n => n.nodeName === 'BR' ? ' ' : n.textContent)
                     .join('').replace(/\s+/g, ' ').trim();
    el.setAttribute('aria-label', label);
    el.textContent = '';
    const out = [];

    const addWord = (word, spaced) => {
      const outer = document.createElement('span');
      outer.className = 'w';
      outer.setAttribute('aria-hidden', 'true');
      /* CLIPPING IS PERMANENT, NOT JUST DURING THE RISE — and that collides
         with a rule from figma-to-code.md: when the Figma leading is SHORTER
         than the font size, the capitals already overflow their line box
         upward (6.5px on a 128px face at 102 leading). An overflow:hidden
         wrapper would cut their tops off forever, after the animation has
         finished.

         The padding/negative-margin pair gives the glyphs room inside the clip
         without moving them on the page. --clip-pad is 0 by default; set it on
         the element when the leading is short. Read the rendered cap back
         after splitting rather than assuming it survived. */
      outer.style.cssText =
        'display:inline-block;overflow:hidden;vertical-align:top;' +
        'padding:var(--clip-pad,0) 0;margin:calc(-1 * var(--clip-pad,0)) 0;';
      const inner = document.createElement('span');
      /* NO INLINE will-change. It is a promise to keep a compositor layer
         alive, and a split headline is a LIST — the case gsap-animation.md
         §4.4 says never to do. GSAP sets it for the duration of the tween and
         build() clears it on complete. */
      inner.style.display = 'inline-block';
      inner.textContent = word + (spaced ? '\u00A0' : '');
      outer.appendChild(inner);
      el.appendChild(outer);
      out.push(inner);
    };

    src.forEach(node => {
      if (node.nodeType === 3){
        const words = node.textContent.split(/\s+/).filter(Boolean);
        words.forEach((w, i) => addWord(w, i < words.length - 1));
      } else if (node.nodeName === 'BR'){
        /* A designed line break survives as itself. Never put
           white-space:nowrap on a data-split element — nowrap belongs on a
           single measured line, and a split headline is not one. */
        el.appendChild(node.cloneNode());
      } else {
        /* Any other element (an accented <span>, an <em>) is kept whole and
           animated as one piece rather than taken apart. */
        const outer = document.createElement('span');
        outer.className = 'w';
        outer.setAttribute('aria-hidden', 'true');
        outer.style.cssText =
          'display:inline-block;overflow:hidden;vertical-align:top;' +
          'padding:var(--clip-pad,0) 0;margin:calc(-1 * var(--clip-pad,0)) 0;';
        const inner = node.cloneNode(true);
        inner.style.display = 'inline-block';
        outer.appendChild(inner);
        el.appendChild(outer);
        out.push(inner);
      }
    });

    el.dataset.splitDone = '1';
    return out;
  }

  function build(){
    /* gsap.context() records every tween and trigger made inside it, so one
       ctx.revert() undoes the whole module — including the inline styles GSAP
       wrote — without listing anything by hand. */
    ctx = gsap.context(() => {

      /* matchMedia is GSAP's own: each branch is built when its query matches
         and reverted when it stops, so a window dragged across the breakpoint
         does not leave the phone timeline running on a desktop layout. */
      mm = gsap.matchMedia();

      mm.add('(min-width: 721px)', () => {
        scope.querySelectorAll('[data-anim]').forEach(el => {
          const pieces = el.hasAttribute('data-split') ? splitWords(el) : [el];
          gsap.set(pieces, { yPercent: el.hasAttribute('data-split') ? 110 : 0,
                             y: el.hasAttribute('data-split') ? 0 : CONFIG.yFrom,
                             opacity: el.hasAttribute('data-split') ? 1 : 0 });
          gsap.to(pieces, {
            yPercent: 0, y: 0, opacity: 1,
            duration: reduced ? 0 : CONFIG.dur,
            stagger:  reduced ? 0 : CONFIG.stagger,
            ease: EASES[CONFIG.ease] || 'power2.out',
            /* Set for the length of the tween and released afterwards. A
               will-change left on is a layer kept alive for nothing. */
            willChange: 'transform',
            onComplete(){ gsap.set(pieces, { willChange: 'auto' }); },
            scrollTrigger: typeof ScrollTrigger === 'undefined' ? undefined : {
              trigger: el,
              start: CONFIG.start,
              once: CONFIG.once,
            },
          });
        });
      });

      /* Phones get the same content with no entrance. Not a smaller
         animation — none. It is the device least able to afford one and the
         one most likely to be on a metered connection. */
      mm.add('(max-width: 720px)', () => {
        gsap.set(scope.querySelectorAll('[data-anim]'), { opacity: 1, y: 0 });
      });

    }, scope);
  }

  /* ---- BOOT ORDER --------------------------------------------------------
     fonts -> build -> reveal -> refresh. Each step depends on the one before
     it. .catch(boot) rather than .then(boot) alone: if a font 404s the promise
     rejects and a page that only handled success would stay hidden forever. */
  function boot(){
    build();
    document.documentElement.classList.remove('is-booting');
    if (typeof ScrollTrigger !== 'undefined') ScrollTrigger.refresh();
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(boot).catch(boot);
  else boot();

  /* Images and video change the page's height as they arrive, and every
     trigger's start position was measured before they did. One refresh per
     load is enough — `once` on the listener keeps a lazy image from calling it
     fifty times. */
  on(window, 'load', () => {
    if (typeof ScrollTrigger !== 'undefined') ScrollTrigger.refresh();
  }, { once: true });

  /* Exposed so js/console.js can drive it and so you can poke it from the
     browser console while tuning. */
  window.ANIM = {
    config: CONFIG,
    apply(){ if (ctx) ctx.revert(); build(); if (typeof ScrollTrigger !== 'undefined') ScrollTrigger.refresh(); },
  };

  return function destroy(){
    on.release();
    if (mm)  mm.revert();
    if (ctx) ctx.revert();
    if (window.ANIM && window.ANIM.config === CONFIG) delete window.ANIM;
  };
});
