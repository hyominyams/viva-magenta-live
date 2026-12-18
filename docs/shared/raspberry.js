/* ==========================================================================
   Raspberry — procedural raspberries, so the deck needs no stock photos.
     Raspberry.sprite(size, seed)  -> 2D canvas sprite (for physics scenes)
     Raspberry.model(seed)         -> 3D model (drupelets + sepals)
     Raspberry.draw3d(ctx, model, view) -> painter's-algorithm 3D render
   ========================================================================== */
(function () {
  'use strict';
  const TAU = Math.PI * 2;
  const BERRY = ['#C2133F', '#D11A47', '#B0103A', '#DC2A50', '#A80E36', '#C81E4E'];

  function hexRgb(h) {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgb(c, k = 1, add = 0) {
    return `rgb(${Math.min(255, c[0] * k + add) | 0},${Math.min(255, c[1] * k + add) | 0},${Math.min(255, c[2] * k + add) | 0})`;
  }
  function mixRgb(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }

  /* ------------------------------------------------------------------ 2D */
  function sprite(S, seed, opts = {}) {
    const r = Fx.rng(seed);
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    const cx = S / 2;
    const cy = S / 2 + S * 0.03;
    const rx = S * 0.33;
    const ry = S * 0.37;

    // soft ambient-occlusion halo
    const halo = g.createRadialGradient(cx, cy, rx * 0.6, cx, cy, S * 0.5);
    halo.addColorStop(0, 'rgba(110,8,38,0.35)');
    halo.addColorStop(1, 'rgba(110,8,38,0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, S, S);

    // dark body under the drupelets
    g.fillStyle = '#5E0620';
    g.beginPath();
    g.ellipse(cx, cy, rx * 1.04, ry * 1.04, 0, 0, TAU);
    g.fill();

    // drupelets on a phyllotaxis spiral, outer ones first so the middle domes up
    const N = 44;
    const pts = [];
    for (let i = 0; i < N; i++) {
      const rr = Math.sqrt((i + 0.5) / N);
      const th = i * 2.399963 + (r() - 0.5) * 0.25;
      pts.push({ x: cx + Math.cos(th) * rr * rx, y: cy + Math.sin(th) * rr * ry, rr });
    }
    pts.sort((a, b) => b.rr - a.rr);
    for (const p of pts) {
      const d = S * (0.088 - 0.032 * p.rr) * (0.9 + r() * 0.22);
      const base = hexRgb(BERRY[(r() * BERRY.length) | 0]);
      const hi = mixRgb(base, [255, 170, 190], 0.55);
      const lo = mixRgb(base, [45, 0, 14], 0.7);
      const hx = p.x - d * 0.35;
      const hy = p.y - d * 0.42;
      const grad = g.createRadialGradient(hx, hy, d * 0.08, p.x, p.y, d);
      grad.addColorStop(0, rgb(hi));
      grad.addColorStop(0.5, rgb(base));
      grad.addColorStop(1, rgb(lo));
      g.fillStyle = grad;
      g.beginPath();
      g.arc(p.x, p.y, d, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.6)';
      g.beginPath();
      g.arc(hx, hy, d * 0.16, 0, TAU);
      g.fill();
    }

    // global light: brighter top-left, deeper bottom-right
    g.globalCompositeOperation = 'source-atop';
    const sh = g.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
    sh.addColorStop(0, 'rgba(255,210,225,0.22)');
    sh.addColorStop(0.5, 'rgba(0,0,0,0)');
    sh.addColorStop(1, 'rgba(35,0,10,0.5)');
    g.fillStyle = sh;
    g.fillRect(0, 0, S, S);
    g.globalCompositeOperation = 'source-over';

    // green calyx on some berries
    if (opts.calyx ?? r() < 0.45) {
      const tx = cx;
      const ty = cy - ry * 0.9;
      const n = 5 + ((r() * 2) | 0);
      for (let k = 0; k < n; k++) {
        const a = -Math.PI / 2 + (k / (n - 1) - 0.5) * 2.6 + (r() - 0.5) * 0.2;
        const len = S * (0.16 + r() * 0.06);
        const ex = tx + Math.cos(a) * len;
        const ey = ty + Math.sin(a) * len * 0.8;
        const nx = -Math.sin(a) * S * 0.028;
        const ny = Math.cos(a) * S * 0.028;
        const leaf = g.createLinearGradient(tx, ty, ex, ey);
        leaf.addColorStop(0, '#3F6A1F');
        leaf.addColorStop(1, '#8DBB45');
        g.fillStyle = leaf;
        g.beginPath();
        g.moveTo(tx, ty);
        g.quadraticCurveTo((tx + ex) / 2 + nx, (ty + ey) / 2 + ny, ex, ey);
        g.quadraticCurveTo((tx + ex) / 2 - nx, (ty + ey) / 2 - ny, tx, ty);
        g.fill();
      }
      g.fillStyle = '#4A7526';
      g.beginPath();
      g.arc(tx, ty, S * 0.03, 0, TAU);
      g.fill();
    }
    return c;
  }

  /* ------------------------------------------------------------------ 3D */
  function norm(v) {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  }

  function model(seed = 7) {
    const r = Fx.rng(seed);
    const drupes = [];
    const N = 150;
    for (let i = 0; i < N; i++) {
      const y = 1 - ((i + 0.5) / N) * 2; // +1 = stem end, -1 = tip
      if (y > 0.88) continue; // hollow where the calyx sits
      const rad = Math.sqrt(1 - y * y);
      const th = i * 2.399963 + (r() - 0.5) * 0.18;
      const x = Math.cos(th) * rad;
      const z = Math.sin(th) * rad;
      const w = 0.74 + 0.26 * y; // thimble: wide at the top, tapering to a rounded tip
      drupes.push({
        p: [x * w, y * 1.28, z * w],
        n: norm([x, y * 0.6 + 0.15, z]),
        r: 0.175 * (0.9 + r() * 0.2),
        c: hexRgb(BERRY[(r() * BERRY.length) | 0]),
      });
    }
    const sepals = [];
    const K = 6;
    for (let k = 0; k < K; k++) {
      const a = (k / K) * TAU + (r() - 0.5) * 0.4;
      const len = 0.8 + r() * 0.25;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const root = [0, 1.18, 0];
      const tip = [ca * len, 1.12 - len * 0.5, sa * len]; // drape over the shoulder
      const half = 0.2;
      const b1 = [root[0] - sa * half, root[1], root[2] + ca * half];
      const b2 = [root[0] + sa * half, root[1], root[2] - ca * half];
      const mid = [ca * len * 0.5, 1.26, sa * len * 0.5]; // leaves curl up a little
      sepals.push({ pts: [b1, mid, tip, b2] });
    }
    return { drupes, sepals, stem: [[0, 1.18, 0], [0.06, 1.6, 0.02]] };
  }

  const LIGHT = norm([-0.55, 0.7, 0.75]);

  function rotate(v, cy, sy, cx, sx) {
    // yaw (around Y) then pitch (around X)
    const x1 = v[0] * cy + v[2] * sy;
    const z1 = -v[0] * sy + v[2] * cy;
    const y2 = v[1] * cx - z1 * sx;
    const z2 = v[1] * sx + z1 * cx;
    return [x1, y2, z2];
  }

  /**
   * view: { cx, cy, R, yaw, pitch, explode (0..1, optional) }
   * Draws in whatever transform ctx already has (stage px).
   */
  function draw3d(ctx, m, view) {
    const cyw = Math.cos(view.yaw);
    const syw = Math.sin(view.yaw);
    const cp = Math.cos(view.pitch);
    const sp = Math.sin(view.pitch);
    const f = 5;
    const R = view.R;
    const boom = view.explode || 0;
    const proj = (v) => {
      const s = f / (f - v[2]);
      return [view.cx + v[0] * R * s, view.cy - v[1] * R * s, s];
    };
    const items = [];

    for (const d of m.drupes) {
      const p0 = boom ? [d.p[0] * (1 + boom), d.p[1] * (1 + boom), d.p[2] * (1 + boom)] : d.p;
      const p = rotate(p0, cyw, syw, cp, sp);
      if (p[2] < -0.55) continue; // fully hidden behind the berry
      const n = rotate(d.n, cyw, syw, cp, sp);
      items.push({ kind: 0, z: p[2], p, n, d });
    }
    for (const s of m.sepals) {
      const pts = s.pts.map((v) => rotate(v, cyw, syw, cp, sp));
      const z = (pts[0][2] + pts[1][2] + pts[2][2] + pts[3][2]) / 4 + 0.08;
      items.push({ kind: 1, z, pts });
    }
    items.sort((a, b) => a.z - b.z);

    // stem first if it points away, otherwise last
    const stem = m.stem.map((v) => rotate(v, cyw, syw, cp, sp));
    const drawStem = () => {
      const a = proj(stem[0]);
      const b = proj(stem[1]);
      ctx.strokeStyle = '#6E9A34';
      ctx.lineWidth = R * 0.09;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
    };
    if (stem[1][2] < 0) drawStem();

    for (const it of items) {
      if (it.kind === 0) {
        const [x, y, s] = proj(it.p);
        const rr = it.d.r * R * s;
        const diff = Math.max(0, it.n[0] * LIGHT[0] + it.n[1] * LIGHT[1] + it.n[2] * LIGHT[2]);
        const b = 0.24 + 0.76 * diff;
        const c = it.d.c;
        const hx = x + -0.38 * rr;
        const hy = y + -0.42 * rr;
        const grad = ctx.createRadialGradient(hx, hy, rr * 0.05, x, y, rr);
        grad.addColorStop(0, rgb(mixRgb(c, [255, 190, 205], 0.6), b, 18 * b));
        grad.addColorStop(0.55, rgb(c, b));
        grad.addColorStop(1, rgb(c, b * 0.28));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, rr, 0, TAU);
        ctx.fill();
      } else {
        const P = it.pts.map(proj);
        const e1 = [it.pts[2][0] - it.pts[0][0], it.pts[2][1] - it.pts[0][1], it.pts[2][2] - it.pts[0][2]];
        const e2 = [it.pts[3][0] - it.pts[0][0], it.pts[3][1] - it.pts[0][1], it.pts[3][2] - it.pts[0][2]];
        const nn = norm([e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]);
        const diff = Math.abs(nn[0] * LIGHT[0] + nn[1] * LIGHT[1] + nn[2] * LIGHT[2]);
        ctx.fillStyle = rgb([118, 170, 52], 0.35 + 0.75 * diff);
        ctx.beginPath();
        ctx.moveTo(P[0][0], P[0][1]);
        ctx.quadraticCurveTo(P[1][0], P[1][1], P[2][0], P[2][1]);
        ctx.lineTo(P[3][0], P[3][1]);
        ctx.closePath();
        ctx.fill();
      }
    }
    if (stem[1][2] >= 0) drawStem();
  }

  window.Raspberry = { sprite, model, draw3d };
})();
