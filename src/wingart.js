// Wing outlines, veins and a small 2D painting toolkit.
//
// Every wing is described in "wing space": the origin is the wing's hinge on the body,
// +u points out to the wingtip and +v points toward the butterfly's head. One unit is
// roughly one centimetre. Patterns are painted into a square canvas that covers the
// wing's bounding box, and the same canvas is stretched over a flexible grid in 3D.

import * as THREE from 'three';

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

function splineClosed(ctrl, count) {
  const curve = new THREE.CatmullRomCurve3(
    ctrl.map(([u, v]) => new THREE.Vector3(u, v, 0)),
    true,
    'centripetal',
  );
  curve.arcLengthDivisions = 2400;
  return curve
    .getSpacedPoints(count)
    .slice(0, count)
    .map((p) => [p.x, p.y]);
}

function quadPoint(a, c, b, k) {
  const i = 1 - k;
  return [i * i * a[0] + 2 * i * k * c[0] + k * k * b[0], i * i * a[1] + 2 * i * k * c[1] + k * k * b[1]];
}

export class WingArt {
  constructor(spec) {
    this.spec = spec;
    const n = (this.n = 480);
    const pts = (this.pts = splineClosed(spec.ctrl, n));

    // Which way round does the outline run? (Needed to know which side is "inside".)
    let area = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      area += a[0] * b[1] - b[0] * a[1];
    }
    const inwardSign = area < 0 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const a = pts[(i + n - 1) % n];
      const b = pts[(i + 1) % n];
      const tx = b[0] - a[0];
      const ty = b[1] - a[1];
      const l = Math.hypot(tx, ty) || 1;
      pts[i][2] = (inwardSign * ty) / l;
      pts[i][3] = (-inwardSign * tx) / l;
    }

    const nearest = ([u, v]) => {
      let best = 0;
      let bd = Infinity;
      for (let i = 0; i < n; i++) {
        const d = (pts[i][0] - u) ** 2 + (pts[i][1] - v) ** 2;
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      return best;
    };
    this.iApex = nearest(spec.ctrl[spec.apex]);
    this.iTornus = nearest(spec.ctrl[spec.tornus]);

    let minU = Infinity;
    let maxU = -Infinity;
    let minV = Infinity;
    let maxV = -Infinity;
    for (const p of pts) {
      minU = Math.min(minU, p[0]);
      maxU = Math.max(maxU, p[0]);
      minV = Math.min(minV, p[1]);
      maxV = Math.max(maxV, p[1]);
    }
    const pad = 0.12;
    const side = Math.max(maxU - minU, maxV - minV) + pad * 2;
    this.side = side;
    this.min = [(minU + maxU) / 2 - side / 2, (minV + maxV) / 2 - side / 2];
    this.length = maxU; // how far the wing reaches out from the body
    this.vFront = maxV;
    this.vBack = minV;
    this.veins = buildVeins(this);
  }

  // The margin is addressed with one number m:
  //   0..1 leading edge (base → wingtip), 1..2 outer edge (wingtip → rear corner),
  //   2..3 trailing/inner edge (rear corner → base).
  mIndex(m) {
    const { iApex: a, iTornus: t, n } = this;
    if (m <= 1) return m * a;
    if (m <= 2) return a + (m - 1) * (t - a);
    return t + (m - 2) * (n - t);
  }

  at(m) {
    const f = this.mIndex(m);
    const i = Math.floor(f);
    const k = f - i;
    const a = this.pts[((i % this.n) + this.n) % this.n];
    const b = this.pts[(((i + 1) % this.n) + this.n) % this.n];
    return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3], b[3], k)];
  }

  arc(m0, m1) {
    const f0 = this.mIndex(m0);
    const f1 = this.mIndex(m1);
    const out = [this.at(m0)];
    for (let i = Math.ceil(f0 + 1e-6); i <= Math.floor(f1 - 1e-6); i++) out.push(this.pts[i % this.n]);
    out.push(this.at(m1));
    return out;
  }

  pick(m, inset = 0) {
    const p = this.at(m);
    return [p[0] + p[2] * inset, p[1] + p[3] * inset];
  }

  contains(u, v) {
    const pts = this.pts;
    let inside = false;
    for (let i = 0, j = this.n - 1; i < this.n; j = i++) {
      const a = pts[i];
      const b = pts[j];
      if (a[1] > v !== b[1] > v && u < ((b[0] - a[0]) * (v - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
    }
    return inside;
  }
}

// A simplified version of real butterfly venation: a long closed "discal cell" running out
// from the wing base, with veins fanning from the end of the cell to the wing margin.
function buildVeins(art) {
  const s = art.spec;
  const c = { len: 0.5, width: 0.42, shift: 0.1, aim: 1.45, ...s.cell };
  const v = { from: 0.7, to: 2.0, front: 3, mid: 3, rear: 3, anal: [2.16], sub: 0.6, ...s.veins };
  const B = s.root || [0.08, 0];
  const M = art.at(c.aim);
  let ax = M[0] - B[0];
  let ay = M[1] - B[1];
  const len = Math.hypot(ax, ay);
  ax /= len;
  ay /= len;
  const nx = -ay;
  const ny = ax;
  const E = [B[0] + ax * len * c.len + nx * c.shift, B[1] + ay * len * c.len + ny * c.shift];
  const Cf = [E[0] + (nx * c.width) / 2 + ax * c.width * 0.22, E[1] + (ny * c.width) / 2 + ay * c.width * 0.22];
  const Cr = [E[0] - (nx * c.width) / 2, E[1] - (ny * c.width) / 2];

  const out = [];
  const ctrlFor = (a, b, bow) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    return [(a[0] + b[0]) / 2 - dy * bow, (a[1] + b[1]) / 2 + dx * bow];
  };
  const add = (a, b, bow = 0, w = 1) => out.push({ a, b, c: ctrlFor(a, b, bow), w });

  const frontCtrl = ctrlFor(B, Cf, 0.08);
  const rearCtrl = ctrlFor(B, Cr, -0.05);
  add(B, Cf, 0.08, 1.1);
  add(B, Cr, -0.05, 1.1);
  add(Cf, Cr, 0, 0.5);

  const total = v.front + v.mid + v.rear;
  const arc = art.arc(v.from, v.to);
  for (let j = 0; j < total; j++) {
    const target = arc[Math.round((j / (total - 1)) * (arc.length - 1))];
    let src;
    let bow = 0;
    if (j < v.front) {
      src = quadPoint(B, frontCtrl, Cf, 0.62 + (0.38 * (j + 1)) / v.front);
      bow = 0.05;
    } else if (j < v.front + v.mid) {
      const k = (j - v.front + 0.5) / v.mid;
      src = [lerp(Cf[0], Cr[0], k), lerp(Cf[1], Cr[1], k)];
    } else {
      const r = j - v.front - v.mid;
      src = quadPoint(B, rearCtrl, Cr, 1 - (0.34 * r) / Math.max(1, v.rear - 1));
      bow = -0.05;
    }
    add(src, [target[0], target[1]], bow, 1);
  }
  if (v.sub) add(B, art.pick(v.sub), 0.07, 0.9);
  for (const m of v.anal) add(B, art.pick(m), -0.06, 0.9);
  return out;
}

let noisePattern = null;
function getNoise(ctx) {
  if (!noisePattern) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const img = g.createImageData(256, 256);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = 205 + rnd() * 50;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = n;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    noisePattern = c;
  }
  return ctx.createPattern(noisePattern, 'repeat');
}

// Draws one side of one wing. All coordinates are in wing space.
export class Painter {
  constructor(size, withAlpha = true) {
    this.size = size;
    this.c = document.createElement('canvas');
    this.c.width = this.c.height = size;
    this.cx = this.c.getContext('2d');
    if (withAlpha) {
      this.a = document.createElement('canvas');
      this.a.width = this.a.height = size;
      this.ax = this.a.getContext('2d');
    }
    this.ctx = this.cx;
    this.mask = false;
  }

  begin(art) {
    this.art = art;
    this.ctx = this.cx;
    this.mask = false;
    const k = this.size / art.side;
    for (const ctx of [this.cx, this.ax]) {
      if (!ctx) continue;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, this.size, this.size);
      ctx.setTransform(k, 0, 0, -k, -art.min[0] * k, (art.min[1] + art.side) * k);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
    }
    if (this.ax) this.alphaBase(1);
  }

  // The alpha canvas says how see-through each bit of wing is: black = no wing, white = solid.
  alphaBase(a) {
    const ctx = this.ax;
    if (!ctx) return;
    const { art } = this;
    ctx.fillStyle = '#000';
    ctx.fillRect(art.min[0] - 1, art.min[1] - 1, art.side + 2, art.side + 2);
    const g = Math.round(a * 255);
    ctx.fillStyle = `rgb(${g},${g},${g})`;
    ctx.beginPath();
    art.pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath();
    ctx.fill();
  }

  // Run the same drawing commands on the alpha canvas, in solid white.
  onAlpha(fn) {
    if (!this.ax) return;
    this.ctx = this.ax;
    this.mask = true;
    this.ax.save();
    this.ax.beginPath();
    this.art.pts.forEach((p, i) => (i ? this.ax.lineTo(p[0], p[1]) : this.ax.moveTo(p[0], p[1])));
    this.ax.closePath();
    this.ax.clip();
    fn();
    this.ax.restore();
    this.ctx = this.cx;
    this.mask = false;
  }

  S(style) {
    return this.mask ? '#fff' : style;
  }

  lin(u0, v0, u1, v1, stops) {
    const g = this.ctx.createLinearGradient(u0, v0, u1, v1);
    stops.forEach(([o, c]) => g.addColorStop(o, c));
    return g;
  }

  rad(u, v, r0, r1, stops) {
    const g = this.ctx.createRadialGradient(u, v, r0, u, v, r1);
    stops.forEach(([o, c]) => g.addColorStop(o, c));
    return g;
  }

  fill(style) {
    const { ctx, art } = this;
    ctx.fillStyle = this.S(style);
    ctx.fillRect(art.min[0] - 1, art.min[1] - 1, art.side + 2, art.side + 2);
  }

  m(m0, m1) {
    return this.art.arc(m0, m1);
  }

  inset(points, d) {
    return points.map((p, i) => {
      const k = typeof d === 'function' ? d(i / (points.length - 1)) : d;
      return [p[0] + p[2] * k, p[1] + p[3] * k, p[2], p[3]];
    });
  }

  trace(points, close = false) {
    const { ctx } = this;
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    if (close) ctx.closePath();
  }

  line(points, w, style) {
    this.trace(points);
    this.ctx.strokeStyle = this.S(style);
    this.ctx.lineWidth = w;
    this.ctx.stroke();
  }

  // A band hugging the wing edge, w wide at the start of the points and w2 wide at the end.
  band(points, w, style, w2 = w) {
    this.ribbon(points, -0.3, (t) => lerp(w, w2, t), style);
  }

  ribbon(points, d0, d1, style) {
    const a = this.inset(points, d0);
    const b = this.inset(points, d1).reverse();
    this.trace(a.concat(b), true);
    this.ctx.fillStyle = this.S(style);
    this.ctx.fill();
  }

  along(points, t, inset = 0) {
    const f = t * (points.length - 1);
    const i = Math.min(points.length - 2, Math.floor(f));
    const k = f - i;
    const a = points[i];
    const b = points[i + 1];
    const nx = lerp(a[2], b[2], k);
    const ny = lerp(a[3], b[3], k);
    return {
      u: lerp(a[0], b[0], k) + nx * inset,
      v: lerp(a[1], b[1], k) + ny * inset,
      angle: Math.atan2(b[1] - a[1], b[0] - a[0]),
    };
  }

  dots(points, o) {
    const { inset = 0, r = 0.06, r2 = r, n = 8, style = '#fff', stretch = 1, from = 0, to = 1 } = o;
    for (let i = 0; i < n; i++) {
      const k = n === 1 ? 0.5 : i / (n - 1);
      const q = this.along(points, lerp(from, to, k), inset);
      const rr = lerp(r, r2, k);
      this.spot(q.u, q.v, rr * stretch, rr, q.angle, style);
    }
  }

  spot(u, v, rx, ry, rot, style) {
    const { ctx } = this;
    ctx.beginPath();
    ctx.ellipse(u, v, rx, ry, rot, 0, TAU);
    ctx.fillStyle = this.S(style);
    ctx.fill();
  }

  blob(ctrl, style) {
    this.trace(splineClosed(ctrl, 90), true);
    this.ctx.fillStyle = this.S(style);
    this.ctx.fill();
  }

  poly(points, style) {
    this.trace(points, true);
    this.ctx.fillStyle = this.S(style);
    this.ctx.fill();
  }

  // A tapering stripe from a to b.
  wedge(a, b, wa, wb, style) {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l;
    const ny = dx / l;
    this.poly(
      [
        [a[0] + (nx * wa) / 2, a[1] + (ny * wa) / 2],
        [b[0] + (nx * wb) / 2, b[1] + (ny * wb) / 2],
        [b[0] - (nx * wb) / 2, b[1] - (ny * wb) / 2],
        [a[0] - (nx * wa) / 2, a[1] - (ny * wa) / 2],
      ],
      style,
    );
  }

  veins(style, w) {
    const { ctx } = this;
    ctx.strokeStyle = this.S(style);
    for (const vein of this.art.veins) {
      ctx.beginPath();
      ctx.moveTo(vein.a[0], vein.a[1]);
      ctx.quadraticCurveTo(vein.c[0], vein.c[1], vein.b[0], vein.b[1]);
      ctx.lineWidth = w * vein.w;
      ctx.stroke();
    }
  }

  // rings: [[fraction of r, colour, du, dv], ...] painted from the outside in.
  eyespot(u, v, r, rings) {
    for (const [f, col, du = 0, dv = 0] of rings) this.spot(u + du * r, v + dv * r, r * f, r * f, 0, col);
  }

  // Shared finishing touches: dark dusting where the wing meets the furry body, a hint of
  // grain from the scales, and a fine dark fringe around the edge.
  finish({ dust = 'rgba(20,16,14,0.75)', dustR = 1.3, edge = 'rgba(15,10,8,0.55)', grain = 0.55 } = {}) {
    const { cx: ctx, art, size } = this;
    this.ctx = ctx;
    if (dust) {
      const clear = dust.replace(/[\d.]+\)$/, '0)');
      ctx.fillStyle = this.rad(0, -0.05, 0.1, dustR, [
        [0, dust],
        [1, clear],
      ]);
      ctx.fillRect(art.min[0], art.min[1], art.side, art.side);
    }
    if (edge) this.line(art.pts.concat([art.pts[0]]), 0.07, edge);
    if (grain) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = grain;
      ctx.fillStyle = getNoise(ctx);
      ctx.fillRect(0, 0, size, size);
      ctx.restore();
    }
  }
}
