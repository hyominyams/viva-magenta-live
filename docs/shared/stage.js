/* ==========================================================================
   Stage — fixed 1920x1080 design canvas, scaled to fit the Web Viewer box.
   Also: pointer tracking in stage coordinates, one shared animation loop,
   the hollow-square cursor, and "enter" hooks for when a slide comes back
   into view (in case PowerPoint keeps the page alive between slides).

   URL flags:  ?still     capture mode — intros jump to their end state
               ?nocursor  keep the system cursor
               ?demo=x    play recorded-video scene x (shared/demo.js)
               ?rec=ms    recording clock: animation moves 1/60 s per step, one step every
                          `ms` of real time (slow motion, so a slow screen pipeline still
                          shows every step); frames are numbered by demo.js and the
                          recording is rebuilt into smooth 60 fps
               ?rec=step  nothing moves on its own: each Stage.step() is one 1/60 s frame
                          (a headless browser renders the promo frame by frame)
               ?ppt       PowerPoint mode (on by itself inside the add-in, ?ppt=0 turns it off):
                          PowerPoint puts only ~15 new pictures a second of an add-in on screen,
                          so the page works at 30 per second and canvases stop at 1.25 canvas
                          pixels per design pixel. Half the work, nothing visible lost.
   ========================================================================== */
(function () {
  'use strict';

  const W = 1920;
  const H = 1080;
  const params = new URLSearchParams(location.search);
  const pptParam = params.get('ppt');
  const IN_PPT = pptParam !== null
    ? pptParam !== '0'
    : window.parent !== window && (/^live-slide/.test(window.name) || /\/addin\/(\?|#|$)/.test(document.referrer));
  const K_MAX = IN_PPT ? 1.25 : Infinity; // canvas pixels per design pixel
  const resizeFns = [];
  const readyFns = [];
  const enterFns = [];
  const loopFns = [];
  let introTls = [];
  let isReady = false;

  const Stage = {
    W,
    H,
    el: null,
    scale: 1,
    ox: 0,
    oy: 0,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
    still: params.has('still'),
    ppt: IN_PPT,
    fps: 60,
    cursor: { grow: false },
    pointer: { x: W / 2, y: H / 2, vx: 0, vy: 0, inside: false, down: false, lastMove: -1e9 },

    /** client (CSS px) -> stage px */
    toStage(cx, cy) {
      return { x: (cx - this.ox) / this.scale, y: (cy - this.oy) / this.scale };
    },
    /** fn(stage) now and on every resize */
    onResize(fn) {
      resizeFns.push(fn);
      if (isReady) fn(this);
    },
    /** fn() once fonts are loaded and the stage is visible */
    ready(fn) {
      if (isReady) fn(this);
      else readyFns.push(fn);
    },
    /** fn({ first }) on first show, and again whenever the page becomes visible after being hidden */
    onEnter(fn) {
      enterFns.push(fn);
      if (isReady) fn({ first: true });
    },
    /** fn(dt seconds, t seconds) every animation frame */
    loop(fn) {
      loopFns.push(fn);
    },
    /** a GSAP timeline for an entrance. Before an entrance replays, the previous one is
        finished first, so from()-tweens never take a half-played state as their end value
        (PowerPoint can hide and show the page in the middle of an intro). */
    introTimeline(vars) {
      const tl = gsap.timeline(vars);
      introTls.push(tl);
      return tl;
    },
    /** size a canvas for the current scale + DPR; returns a ctx that draws in stage px */
    fitCanvas(canvas, w = W, h = H) {
      const k = this.scale * this.dpr;
      canvas.width = Math.max(1, Math.round(w * k));
      canvas.height = Math.max(1, Math.round(h * k));
      const ctx = canvas.getContext('2d');
      ctx.setTransform(k, 0, 0, k, 0, 0);
      return ctx;
    },
    /** true when nobody has touched the mouse for a while (autopilot time) */
    idle(ms = 2500) {
      return !this.pointer.inside || this.now() - this.pointer.lastMove > ms;
    },
    /** debug: run the loop by hand (background tabs get no animation frames) */
    advance(seconds = 1, fps = 60) {
      const n = Math.round(seconds * fps);
      for (let i = 0; i < n; i++) {
        simT += 1 / fps;
        for (const fn of loopFns) fn(1 / fps, simT);
      }
      if (window.gsap) {
        gsap.ticker.lagSmoothing(0); // let GSAP catch up on the real time that passed
        gsap.ticker.tick();
      }
    },
  };
  let simT = 0;
  window.Stage = Stage;
  // scripts load at the end of <body>, so the stage element already exists
  Stage.el = document.querySelector('.stage');
  if (Stage.still) document.documentElement.classList.add('is-still');

  let sized = false;
  function fit() {
    let vw = window.innerWidth;
    let vh = window.innerHeight;
    // PowerPoint can create the page in a 0x0 box before the slide is shown:
    // keep the last good size (or the design size) until a real one arrives
    if (!vw || !vh) {
      if (sized) return;
      vw = W;
      vh = H;
    }
    sized = true;
    const s = Math.min(vw / W, vh / H);
    Stage.scale = s;
    Stage.ox = (vw - W * s) / 2;
    Stage.oy = (vh - H * s) / 2;
    Stage.dpr = Math.min(window.devicePixelRatio || 1, 2, K_MAX / s);
    Stage.el.style.transform = `translate(${Stage.ox}px, ${Stage.oy}px) scale(${s})`;
    resizeFns.forEach((fn) => fn(Stage));
  }

  /* ---------- pointer ---------- */
  function move(e) {
    const P = Stage.pointer;
    const p = Stage.toStage(e.clientX, e.clientY);
    P.vx = p.x - P.x;
    P.vy = p.y - P.y;
    P.x = p.x;
    P.y = p.y;
    P.inside = true;
    P.lastMove = Stage.now();
  }
  window.addEventListener('pointermove', move, { passive: true });
  window.addEventListener('pointerdown', (e) => {
    move(e);
    Stage.pointer.down = true;
  });
  window.addEventListener('pointerup', () => (Stage.pointer.down = false));
  window.addEventListener('mouseout', (e) => {
    if (!e.relatedTarget) Stage.pointer.inside = false;
  });
  window.addEventListener('blur', () => (Stage.pointer.down = false));

  /* ---------- the one animation loop ---------- */
  let last = performance.now();
  const t0 = last;
  const failed = new Set();

  // ?rec: animation time only moves when a frame is drawn, 1/60 s per frame. GSAP's root
  // timeline and CSS transitions are stepped by hand on the same clock.
  const REC = params.has('rec');
  const REC_MS = Math.max(0, parseFloat(params.get('rec')) || 0); // real ms per step
  const MANUAL = params.get('rec') === 'step';
  const STEP = 1000 / 60;
  let simMs = 0;
  let lastStep = -1e9;
  let lastRun = -1e9;
  const RUN_MS = IN_PPT && !REC ? 1000 / 30 : 0; // PowerPoint mode: 30 frames a second
  let frozen = false;
  Stage.freeze = () => (frozen = true); // stop drawing for good (a finished demo slide)
  Stage.rec = REC;
  Stage.manual = MANUAL;
  Stage.now = () => (REC ? simMs : performance.now());
  let gsapBase = 0;
  const cssAnims = new WeakSet();
  if (REC && window.gsap) {
    gsap.ticker.remove(gsap.updateRoot);
    gsapBase = gsap.ticker.time;
  } else if (RUN_MS && window.gsap) {
    gsap.ticker.fps(30);
  }
  function recStep() {
    simMs += STEP;
    if (window.gsap) gsap.updateRoot(gsapBase + simMs / 1000);
    if (document.getAnimations) {
      for (const a of document.getAnimations()) {
        if (!cssAnims.has(a)) {
          cssAnims.add(a);
          a.pause();
        }
        if (a.playState !== 'finished') a.currentTime = (a.currentTime || 0) + STEP;
      }
    }
  }
  function holdNewAnims() {
    // transitions started during this step wait for the next one, not for the wall clock
    if (!document.getAnimations) return;
    for (const a of document.getAnimations()) {
      if (!cssAnims.has(a)) {
        cssAnims.add(a);
        a.pause();
      }
    }
  }
  function runLoops(dt, t) {
    const P = Stage.pointer;
    P.vx *= 0.85;
    P.vy *= 0.85;
    for (const fn of loopFns) {
      try {
        fn(dt, t);
      } catch (err) {
        if (!failed.has(fn)) {
          failed.add(fn);
          console.error('[stage] loop error (keeps running):', err);
        }
      }
    }
  }
  Stage.step = (n = 1) => {
    for (let i = 0; i < n; i++) {
      recStep();
      runLoops(STEP / 1000, simMs / 1000);
      holdNewAnims();
    }
  };

  function frame(now) {
    if (frozen || MANUAL) return;
    requestAnimationFrame(frame); // first, so one bad frame never stops the loop
    if (REC) {
      if (now - lastStep < REC_MS) return;
      lastStep = now;
    } else if (RUN_MS) {
      if (now - lastRun < RUN_MS - 4) return; // 4 ms slack: a 60 Hz screen runs every 2nd frame
      lastRun = now;
    }
    let dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (dt > 0) Stage.fps += (1 / dt - Stage.fps) * 0.05;
    if (REC) {
      recStep();
      dt = STEP / 1000;
    }
    runLoops(dt, REC ? simMs / 1000 : (now - t0) / 1000);
  }

  /* ---------- hollow-square cursor ---------- */
  function initCursor() {
    if (params.has('nocursor') || Stage.still) return;
    document.documentElement.classList.add('custom-cursor');
    const c = document.createElement('div');
    c.className = 'sq-cursor';
    Stage.el.appendChild(c);
    let x = Stage.pointer.x;
    let y = Stage.pointer.y;
    let rot = 0;
    let hoverGrow = false;
    window.addEventListener(
      'pointerover',
      (e) => (hoverGrow = !!(e.target.closest && e.target.closest('[data-cursor]'))),
      { passive: true }
    );
    window.addEventListener('pointerdown', () => c.classList.add('is-down'));
    window.addEventListener('pointerup', () => c.classList.remove('is-down'));
    Stage.loop(() => {
      const P = Stage.pointer;
      x += (P.x - x) * 0.35;
      y += (P.y - y) * 0.35;
      const grow = hoverGrow || Stage.cursor.grow;
      rot += ((grow ? 45 : 0) - rot) * 0.18;
      c.classList.toggle('is-grow', grow);
      c.classList.toggle('is-visible', P.inside);
      c.style.transform = `translate(${x}px, ${y}px) rotate(${rot}deg)`;
    });
  }

  /* ---------- enter / re-enter ---------- */
  let hiddenAt = 0;
  function reenter() {
    introTls.forEach((tl) => tl.progress(1).kill());
    introTls = [];
    enterFns.forEach((fn) => fn({ first: false }));
  }
  /** play the entrance again from the start (used by demo mode) */
  Stage.reenter = () => isReady && reenter();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      hiddenAt = performance.now();
    } else if (hiddenAt && performance.now() - hiddenAt > 800) {
      reenter();
    }
  });

  /* ---------- moving to a screen with another pixel density ---------- */
  function watchDpr() {
    if (!window.matchMedia) return;
    const mq = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    const onChange = () => {
      mq.removeEventListener('change', onChange);
      fit();
      watchDpr();
    };
    mq.addEventListener('change', onChange);
  }

  /* ---------- boot ---------- */
  function boot() {
    Stage.el = Stage.el || document.querySelector('.stage');
    fit();
    window.addEventListener('resize', fit);
    watchDpr();
    const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
    const timeout = new Promise((r) => setTimeout(r, 2500));
    Promise.race([fontsReady, timeout]).then(() => {
      isReady = true;
      fit();
      Stage.el.classList.add('is-ready');
      initCursor();
      readyFns.forEach((fn) => fn(Stage));
      enterFns.forEach((fn) => fn({ first: true }));
      requestAnimationFrame(frame);
    });
  }
  /* ---------- ?demo=<scene>: scripted cursor + captions for the promo video ---------- */
  if (params.has('demo') && document.currentScript) {
    const s = document.createElement('script');
    s.src = new URL('demo.js', document.currentScript.src).href;
    document.head.appendChild(s);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
