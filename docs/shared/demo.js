/* ==========================================================================
   Demo mode (?demo=<scene>) — for recording the promo video inside PowerPoint.
   A drawn mouse cursor performs a scripted scene by sending real pointer events
   to the slide, a kinetic caption sits on top, and when the scene ends the page
   asks our add-in (its parent frame) to move PowerPoint to the next slide.
   Loaded by stage.js only when the URL has ?demo.
   ========================================================================== */
(function () {
  'use strict';

  const params = new URLSearchParams(location.search);
  const scene = params.get('demo');

  /* ---------- look ---------- */
  const css = `
  .demo .sq-cursor { display: none !important; }
  .demo-cursor, .demo-ring, .demo-cap { position: absolute; left: 0; top: 0; pointer-events: none; }
  .demo-cursor { z-index: 9000; width: 46px; height: 62px; margin: -4px 0 0 -6px; opacity: 0;
    filter: drop-shadow(0 6px 10px rgba(0,0,0,.35)); will-change: transform; }
  .demo-cursor svg { width: 100%; height: 100%; display: block; transition: transform .12s; transform-origin: 6px 4px; }
  .demo-cursor.is-down svg { transform: scale(.86); }
  .demo-ring { z-index: 8999; width: 120px; height: 120px; margin: -60px 0 0 -60px; border-radius: 50%;
    border: 6px solid #FF1F5A; opacity: 0; }
  .demo-cap { z-index: 8000; left: 96px; top: auto; bottom: 92px; display: flex; flex-direction: column;
    align-items: flex-start; gap: 14px; }
  .demo-cap.is-center { left: 0; right: 0; bottom: auto; top: 50%; align-items: stretch; transform: translateY(-50%); }
  .demo-cap.is-center .ln { padding: 46px 0 60px; text-align: center; }
  .demo-cap.is-center .slab { transform-origin: 50% 50%; }
  .demo-cap.is-center .slab::after { display: none; }
  .demo-cap .ln { position: relative; padding: 18px 40px 26px; overflow: hidden; }
  .demo-cap .slab { position: absolute; inset: 0; background: #0C0708; transform-origin: 0 50%; }
  .demo-cap .slab::after { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 14px; background: #FF1F5A; }
  .demo-cap .tx { position: relative; display: block; white-space: pre;
    font: 820 92px/1.12 'Pretendard Variable', Pretendard, 'Malgun Gothic', sans-serif;
    letter-spacing: -.035em; color: #fff; }
  .demo-cap.is-center .tx { font-size: 190px; }
  .demo-cap .ch { display: inline-block; will-change: transform; }
  .demo-cap .hi { color: #FF1F5A; }
  .demo-mark { position: fixed; left: 0; bottom: 0; z-index: 2147483647; display: flex; pointer-events: none; }
  .demo-mark i { width: 8px; height: 8px; display: block; }
  `;
  // ?rec frame stamp, bottom-left, 8 px cells: [black][white][scene 4 bits][frame 14 bits]
  const ORDER = ['intro', 'cover', 'process', 'compare', 'venn', 'ascii', 'growth', 'impact', 'raspberry', 'finale'];

  const ARROW = `<svg viewBox="0 0 46 62" xmlns="http://www.w3.org/2000/svg">
    <path d="M6 4 L6 50 L17 39.5 L25.5 58 L33 54.5 L24.6 36.6 L40 36.6 Z"
      fill="#fff" stroke="#0C0708" stroke-width="3.2" stroke-linejoin="round"/></svg>`;

  Stage.ready(() => {
    if (!window.gsap) return;
    document.documentElement.classList.add('demo');
    const st = document.createElement('style');
    st.textContent = css;
    document.head.appendChild(st);

    const cursor = document.createElement('div');
    cursor.className = 'demo-cursor';
    cursor.innerHTML = ARROW;
    const ring = document.createElement('div');
    ring.className = 'demo-ring';
    Stage.el.append(ring, cursor);

    /* ---------- the pointer ---------- */
    const P = { x: 1500, y: 1200, down: false, shown: false };
    let held = null; // element that got the pointerdown (like pointer capture)
    let over = null;

    function client(x, y) {
      return { x: Stage.ox + x * Stage.scale, y: Stage.oy + y * Stage.scale };
    }
    function fire(type, buttons) {
      const c = client(P.x, P.y);
      let target = held && type !== 'pointerdown' ? held : document.elementFromPoint(c.x, c.y) || Stage.el;
      const init = {
        bubbles: true, cancelable: true, composed: true, view: window,
        clientX: c.x, clientY: c.y, screenX: c.x, screenY: c.y,
        pointerId: 1, pointerType: 'mouse', isPrimary: true,
        button: type === 'pointermove' ? -1 : 0, buttons,
      };
      if (type === 'pointermove' && !held) {
        if (target !== over) {
          over = target;
          target.dispatchEvent(new PointerEvent('pointerover', init));
        }
      }
      target.dispatchEvent(new PointerEvent(type, init));
      const mouse = { pointerdown: 'mousedown', pointermove: 'mousemove', pointerup: 'mouseup' }[type];
      target.dispatchEvent(new MouseEvent(mouse, Object.assign({}, init, { button: Math.max(0, init.button) })));
      if (type === 'pointerdown') held = target;
      if (type === 'pointerup') {
        target.dispatchEvent(new MouseEvent('click', Object.assign({}, init, { button: 0 })));
        held = null;
      }
    }
    Stage.loop(() => {
      cursor.style.transform = `translate(${P.x}px, ${P.y}px)`;
    });

    /* ---------- scene vocabulary (all times in seconds on one timeline) ---------- */
    const tl = gsap.timeline({ paused: true });
    const A = {
      tl,
      show(at, x, y) {
        tl.call(() => {
          P.x = x;
          P.y = y;
          gsap.to(cursor, { opacity: 1, duration: 0.25 });
        }, null, at);
      },
      hide(at) {
        tl.call(() => gsap.to(cursor, { opacity: 0, duration: 0.3 }), null, at);
      },
      /** glide to x,y (numbers, or functions read when the move starts) */
      move(at, x, y, dur = 0.7, ease = 'power2.inOut') {
        tl.to(P, {
          x, y, duration: dur, ease,
          onUpdate: () => fire('pointermove', P.down ? 1 : 0),
        }, at);
      },
      /** a wavy path through points [[x,y],...] */
      path(at, pts, dur, ease = 'sine.inOut') {
        const seg = dur / pts.length;
        pts.forEach(([x, y], i) => A.move(at + i * seg, x, y, seg, i === 0 ? 'power1.in' : ease));
      },
      down(at) {
        tl.call(() => {
          P.down = true;
          cursor.classList.add('is-down');
          fire('pointerdown', 1);
        }, null, at);
      },
      up(at) {
        tl.call(() => {
          P.down = false;
          cursor.classList.remove('is-down');
          fire('pointerup', 0);
        }, null, at);
      },
      click(at) {
        A.down(at);
        A.up(at + 0.11);
        tl.call(() => {
          gsap.fromTo(ring, { x: P.x, y: P.y, scale: 0.15, opacity: 1 },
            { scale: 1.1, opacity: 0, duration: 0.55, ease: 'power2.out' });
        }, null, at);
      },
      /** press, drag along points, release */
      drag(at, pts, dur) {
        A.down(at);
        A.path(at + 0.12, pts, dur, 'power1.inOut');
        A.up(at + 0.12 + dur + 0.05);
      },
      caption(at, text, opts = {}) {
        tl.call(() => caption(text, opts), null, at);
      },
      uncaption(at) {
        tl.call(() => uncaption(), null, at);
      },
      /** element centre in stage px (for things that move, like the finale handle) */
      at(sel) {
        const r = document.querySelector(sel).getBoundingClientRect();
        return Stage.toStage(r.left + r.width / 2, r.top + r.height / 2);
      },
    };

    /* ---------- kinetic caption ---------- */
    let cap = null;
    function caption(text, { instant = false, center = false } = {}) {
      if (cap) cap.remove();
      cap = document.createElement('div');
      cap.className = 'demo-cap' + (center ? ' is-center' : '');
      // *word* = highlighted, \n = new line
      text.split('\n').forEach((line) => {
        const ln = document.createElement('div');
        ln.className = 'ln';
        ln.innerHTML = '<div class="slab"></div>';
        const tx = document.createElement('span');
        tx.className = 'tx';
        line.split(/(\*[^*]+\*)/).forEach((part) => {
          if (!part) return;
          const hi = part.startsWith('*');
          for (const chr of hi ? part.slice(1, -1) : part) {
            const s = document.createElement('span');
            s.className = 'ch' + (hi ? ' hi' : '');
            s.textContent = chr;
            tx.appendChild(s);
          }
        });
        ln.appendChild(tx);
        cap.appendChild(ln);
      });
      Stage.el.appendChild(cap);
      if (instant) return;
      const lines = cap.querySelectorAll('.ln');
      const t = gsap.timeline();
      lines.forEach((ln, i) => {
        const at = i * 0.16;
        t.fromTo(ln.querySelector('.slab'), { scaleX: 0 }, { scaleX: 1, duration: 0.5, ease: 'expo.inOut' }, at)
          .fromTo(ln.querySelectorAll('.ch'), { yPercent: 115, rotate: 8 },
            { yPercent: 0, rotate: 0, duration: 0.6, stagger: 0.022, ease: 'expo.out' }, at + 0.22)
          .fromTo(ln.querySelectorAll('.hi'), { scale: 1.6, opacity: 0 },
            { scale: 1, opacity: 1, duration: 0.55, stagger: 0.04, ease: 'back.out(3)' }, at + 0.42);
      });
      if (center) t.fromTo(cap, { scale: 1.25 }, { scale: 1, duration: 0.9, ease: 'expo.out' }, 0);
    }
    function uncaption() {
      if (!cap) return;
      const c = cap;
      cap = null;
      const t = gsap.timeline({ onComplete: () => c.remove() });
      t.to(c.querySelectorAll('.ch'), { yPercent: -115, duration: 0.35, stagger: 0.01, ease: 'power3.in' }, 0)
        .to(c.querySelectorAll('.slab'), { scaleX: 0, transformOrigin: '100% 50%', duration: 0.4, ease: 'expo.in' }, 0.1);
    }

    /* ---------- scenes ---------- */
    const SCENES = window.DemoScenes || {};
    Object.assign(SCENES, {
      intro(a) {
        a.caption(0.45, '이제 전통적인 PPTX의\n시대는 *끝났습니다*');
        a.uncaption(3.9);
        return 6.1;
      },
      cover(a) {
        a.caption(0.5, 'PPT 안을\n*인터랙티브*하게');
        a.show(1.2, 1700, 300);
        a.path(1.3, [[1350, 420], [1160, 560], [880, 640], [640, 520]], 1.8);
        a.click(3.2);
        a.move(3.4, 1220, 380, 0.6);
        a.click(4.05);
        a.move(4.25, 960, 700, 0.6);
        a.click(4.9);
        return 5.9;
      },
      process(a) {
        // each step animates ~1.1-1.35 s and ignores clicks meanwhile, so click every 1.5 s
        a.caption(0.2, '*클릭*하고');
        a.show(0.5, 1500, 900);
        a.move(0.55, 980, 640, 0.55);
        a.click(1.2);
        a.move(2.0, 1020, 600, 0.35);
        a.click(2.7);
        a.move(3.5, 990, 650, 0.35);
        a.click(4.2);
        a.move(5.0, 1450, 560, 0.5);
        a.click(5.75);
        return 8.0;
      },
      compare(a) {
        a.caption(0, '*클릭*하고', { instant: true });
        a.show(0.3, 1100, 760);
        a.move(0.4, 1590, 280, 0.75);
        a.click(1.35);
        return 3.6;
      },
      venn(a) {
        a.caption(0.2, '*당기고*');
        a.show(0.6, 300, 900);
        a.move(0.7, 760, 780, 0.6);
        a.drag(1.45, [[620, 760], [470, 560], [560, 420]], 1.1);
        a.move(2.85, 1130, 760, 0.55);
        a.drag(3.5, [[1300, 760], [1480, 560], [1360, 420]], 1.0);
        a.move(4.8, 1500, 980, 0.4);
        a.click(5.3);
        return 6.6;
      },
      ascii(a) {
        a.caption(0, '*당기고*', { instant: true });
        a.show(0.3, 1700, 820);
        a.move(0.4, 1500, 600, 0.5);
        a.drag(1.0, [[1150, 640], [1500, 560], [1250, 620]], 1.5);
        a.move(2.75, 1340, 560, 0.35);
        a.click(3.25);
        a.path(3.5, [[1100, 500], [1500, 700]], 1.2);
        return 4.9;
      },
      growth(a) {
        a.caption(0.15, '*모션그래픽* 영상까지');
        a.show(1.6, 1500, 900);
        a.move(1.7, 1000, 560, 0.55);
        a.click(2.35);
        return 4.4;
      },
      impact(a) {
        a.caption(0, '*모션그래픽* 영상까지', { instant: true });
        a.show(0.25, 1300, 800);
        a.move(0.35, 900, 520, 0.4);
        a.click(0.85);
        a.move(1.1, 1300, 600, 0.35);
        a.click(1.55);
        a.move(1.8, 700, 420, 0.35);
        a.click(2.25);
        return 3.4;
      },
      raspberry(a) {
        a.caption(0, '*모션그래픽* 영상까지', { instant: true });
        a.show(0.2, 160, 560);
        a.path(0.3, [[520, 520], [900, 600], [1300, 520], [1700, 600]], 1.8);
        a.click(2.15);
        return 3.2;
      },
      finale(a) {
        a.show(0.6, 1500, 980);
        a.move(0.7, () => A.at('#handle').x, () => A.at('#handle').y, 0.5);
        a.move(1.22, () => A.at('#handle').x, () => A.at('#handle').y, 0.15); // it may still be settling
        a.drag(1.45, [[1520, 930], [420, 930], [960, 930]], 1.9);
        a.caption(2.3, '참 *쉽죠?*', { center: true });
        a.move(3.6, 1240, 520, 0.5);
        a.click(4.3);
        a.hide(4.9);
        return 0; // last scene: stay (the recording is cut here)
      },
    });

    const build = SCENES[scene];
    if (!build) return;
    const end = build(A, Stage);
    if (end > 0) {
      tl.call(() => {
        // only the slide that is on screen may move the show on
        if (document.hidden || !started) return;
        try { window.parent.postMessage({ vml: 'next' }, '*'); } catch (e) {}
        // PowerPoint may keep a finished slide alive: stop it so it costs nothing
        if (Stage.freeze) setTimeout(Stage.freeze, 2500);
      }, null, end);
    }

    /* ---------- frame stamp for rebuilding the recording (?rec) ---------- */
    let t0 = null;
    if (Stage.rec && !Stage.manual) {
      const mark = document.createElement('div');
      mark.className = 'demo-mark';
      const cells = [];
      for (let i = 0; i < 20; i++) cells.push(mark.appendChild(document.createElement('i')));
      document.body.appendChild(mark);
      const sceneNo = Math.max(0, ORDER.indexOf(scene));
      Stage.loop(() => {
        const bits = [];
        if (t0 === null) {
          bits.push(1, 0); // not started: inverted sync, ignored when rebuilding
          for (let i = 0; i < 18; i++) bits.push(0);
        } else {
          const n = Math.round((Stage.now() - t0) / (1000 / 60)) & 0x3fff;
          bits.push(0, 1);
          for (let i = 3; i >= 0; i--) bits.push((sceneNo >> i) & 1);
          for (let i = 13; i >= 0; i--) bits.push((n >> i) & 1);
        }
        bits.forEach((b, i) => (cells[i].style.background = b ? '#fff' : '#000'));
      });
    }

    /* ---------- start once the slide is really on screen ---------- */
    let started = false;
    function start() {
      if (started || document.hidden || !window.innerWidth || !window.innerHeight) return;
      started = true;
      t0 = Stage.now();
      Stage.reenter(); // play the slide's own entrance in step with the scene
      tl.restart();
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        started = false;
        t0 = null;
        tl.pause(0);
        if (cap) cap.remove();
        cap = null;
        gsap.set(cursor, { opacity: 0 });
      } else setTimeout(start, 50);
    });
    window.addEventListener('resize', () => setTimeout(start, 50));
    setTimeout(start, 50);
    window.Demo = { tl, A, P, get started() { return started; }, restart: () => { started = false; start(); } };
  });
})();
