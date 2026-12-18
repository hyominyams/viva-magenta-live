/* ==========================================================================
   Fx — small text/visual effects shared by slides.
   ========================================================================== */
(function () {
  'use strict';

  const LATIN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const LOWER = 'abcdefghijklmnopqrstuvwxyz';
  const DIGITS = '0123456789';
  const SYMBOLS = '#%&@*+=?/\\<>[]{}■□';
  // common syllables only, so scrambling doesn't pull dozens of rare-glyph font subsets
  const HANGUL =
    '가나다라마바사아자차카타파하거너더러머버서어저처커터퍼허고노도로모보소오조초코토포호' +
    '구누두루무부수우주추쿠투푸후그느드르므브스으즈츠크트프흐기니디리미비시이지치키티피히';

  function pick(s) {
    return s[(Math.random() * s.length) | 0];
  }

  /** a random glyph of the same "kind" as ch, so widths stay roughly stable */
  function randomLike(ch) {
    const code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) return pick(HANGUL);
    if (/[A-Z]/.test(ch)) return Math.random() < 0.8 ? pick(LATIN) : pick(SYMBOLS);
    if (/[a-z]/.test(ch)) return Math.random() < 0.8 ? pick(LOWER) : pick(SYMBOLS);
    if (/[0-9]/.test(ch)) return pick(DIGITS);
    return pick(SYMBOLS);
  }

  /**
   * Wrap every character of el's text nodes in <span class="ch">, keeping
   * nested elements (e.g. <em>) intact. Returns the char spans in order.
   */
  /** ms clock: the stage's (recording-aware) clock when there is one */
  const clock = () => (window.Stage && Stage.now ? Stage.now() : performance.now());

  function splitChars(el) {
    const out = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const frag = document.createDocumentFragment();
      for (const ch of node.textContent) {
        const s = document.createElement('span');
        s.className = 'ch';
        s.textContent = ch;
        s.dataset.ch = ch;
        frag.appendChild(s);
        out.push(s);
      }
      node.parentNode.replaceChild(frag, node);
    }
    return out;
  }

  /**
   * Decode-style reveal: each char flickers through random glyphs, then locks.
   * Returns a Promise that resolves when every char has settled.
   */
  function scramble(spans, opts = {}) {
    const duration = (opts.duration ?? 1.1) * 1000;
    const delay = (opts.delay ?? 0) * 1000;
    const spread = opts.spread ?? 0.55; // 0 = all at once, 1 = strictly left to right
    const n = spans.length;
    const items = spans.map((s, i) => {
      const final = s.dataset.ch ?? (s.dataset.ch = s.textContent);
      const order = n > 1 ? i / (n - 1) : 0;
      const t0 = order * spread * duration * 0.6 + Math.random() * duration * 0.15;
      const t1 = t0 + duration * (1 - spread * 0.6) * (0.35 + Math.random() * 0.65);
      if (final.trim()) s.style.opacity = '0';
      return { s, final, t0, t1, done: !final.trim() };
    });
    if (window.Stage && Stage.still) {
      items.forEach((it) => {
        it.s.textContent = it.final;
        it.s.style.opacity = '';
      });
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const start = clock() + delay;
      function frame() {
        const t = clock() - start;
        let pending = false;
        for (const it of items) {
          if (it.done) continue;
          if (t >= it.t1) {
            it.s.textContent = it.final;
            it.s.classList.remove('is-scrambling');
            it.s.style.opacity = '';
            it.done = true;
            continue;
          }
          pending = true;
          if (t >= it.t0) {
            it.s.style.opacity = '';
            it.s.classList.add('is-scrambling');
            if (Math.random() < 0.45) it.s.textContent = randomLike(it.final);
          }
        }
        if (pending) requestAnimationFrame(frame);
        else resolve();
      }
      requestAnimationFrame(frame);
    });
  }

  /** animated film grain overlay (cheap: one pre-rendered noise tile) */
  function grain(parent, opacity) {
    const c = document.createElement('canvas');
    c.width = c.height = 180;
    const g = c.getContext('2d');
    const img = g.createImageData(180, 180);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = (Math.random() * 255) | 0;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const d = document.createElement('div');
    d.className = 'grain';
    d.style.backgroundImage = `url(${c.toDataURL()})`;
    if (opacity != null) d.style.opacity = opacity;
    parent.appendChild(d);
    return d;
  }

  /** count a number up inside el */
  function countUp(el, to, opts = {}) {
    const duration = (opts.duration ?? 1.2) * 1000;
    const fmt = opts.format || ((v) => Math.round(v).toLocaleString('ko-KR'));
    if (window.Stage && Stage.still) {
      el.textContent = fmt(to);
      return;
    }
    const from = opts.from ?? 0;
    const start = clock() + (opts.delay ?? 0) * 1000;
    function frame() {
      const k = Math.min(1, Math.max(0, (clock() - start) / duration));
      const e = 1 - Math.pow(1 - k, 4);
      el.textContent = fmt(from + (to - from) * e);
      if (k < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  /* small math helpers */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  /** hex color mix: t=0 -> a, t=1 -> b */
  function mix(a, b, t) {
    const pa = parseInt(a.slice(1), 16);
    const pb = parseInt(b.slice(1), 16);
    const r = Math.round(lerp((pa >> 16) & 255, (pb >> 16) & 255, t));
    const g = Math.round(lerp((pa >> 8) & 255, (pb >> 8) & 255, t));
    const bl = Math.round(lerp(pa & 255, pb & 255, t));
    return `rgb(${r},${g},${bl})`;
  }

  /** deterministic PRNG */
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** standard entrance for .slide-head (GSAP timeline position `at`) */
  function headIn(tl, at = 0) {
    const head = document.querySelector('.slide-head');
    if (!head) return tl;
    return tl
      .from(head.querySelector('.part'), { opacity: 0, x: -24, duration: 0.7, ease: 'expo.out' }, at)
      .from(head.querySelector('h2'), { opacity: 0, y: 30, duration: 0.9, ease: 'expo.out' }, at + 0.08)
      .from(head.querySelectorAll('p'), { opacity: 0, y: 16, duration: 0.8, ease: 'power2.out' }, at + 0.2);
  }

  window.Fx = { splitChars, scramble, randomLike, grain, countUp, clamp, lerp, mix, rng, headIn };
})();
