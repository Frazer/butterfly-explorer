// Paints the skin of a caterpillar or chrysalis onto a canvas that is then wrapped around a tube.
// Coordinates: u runs 0..1 along the body, a runs 0..1 from the middle of the back (0)
// round to the middle of the belly (1). Everything is drawn on both sides at once.

import * as THREE from 'three';

function rng(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

export class SkinPainter {
  // length and girth are the real size of the tube, so that dots come out round.
  constructor(w, h, length, girth) {
    this.w = w;
    this.h = h;
    this.sx = w / length;
    this.sy = h / girth;
    this.canvas = document.createElement('canvas');
    this.canvas.width = w;
    this.canvas.height = h;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.wrapT = THREE.RepeatWrapping;
    this.texture.anisotropy = 8;
  }

  done() {
    this.texture.needsUpdate = true;
    return this.texture;
  }

  fill(color) {
    this.ctx.globalAlpha = 1;
    this.ctx.fillStyle = color;
    this.ctx.fillRect(0, 0, this.w, this.h);
    return this;
  }

  // A band right across the body (or only between angles a0..a1).
  band(u0, u1, color, a0 = 0, a1 = 1, alpha = 1) {
    const { ctx, w, h } = this;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    const x = u0 * w;
    const bw = (u1 - u0) * w;
    ctx.fillRect(x, (a0 * h) / 2, bw, ((a1 - a0) * h) / 2);
    ctx.fillRect(x, h - (a1 * h) / 2, bw, ((a1 - a0) * h) / 2);
    ctx.globalAlpha = 1;
    return this;
  }

  // A stripe running along the body at angle a.
  stripe(a, width, color, u0 = 0, u1 = 1, alpha = 1) {
    return this.band(u0, u1, color, Math.max(0, a - width / 2), Math.min(1, a + width / 2), alpha);
  }

  // A round spot of radius r (in body units) at (u, a), on both sides.
  dot(u, a, r, color, alpha = 1) {
    const { ctx, w, h } = this;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    const x = u * w;
    for (const y of [(a * h) / 2, h - (a * h) / 2]) {
      for (const wrap of [-h, 0, h]) {
        if (y + wrap < -r * this.sy || y + wrap > h + r * this.sy) continue;
        ctx.beginPath();
        ctx.ellipse(x, y + wrap, r * this.sx, r * this.sy, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    return this;
  }

  // A line through a list of [u, a] points, on both sides.
  path(points, color, width, alpha = 1) {
    const { ctx, w, h } = this;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width * this.sy;
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const flip of [false, true]) {
      ctx.beginPath();
      points.forEach(([u, a], i) => {
        const y = flip ? h - (a * h) / 2 : (a * h) / 2;
        if (i) ctx.lineTo(u * w, y);
        else ctx.moveTo(u * w, y);
      });
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    return this;
  }

  speckle(count, color, rMin, rMax, seed = 1, alpha = 1, a0 = 0, a1 = 1) {
    const rnd = rng(seed);
    for (let i = 0; i < count; i++) {
      this.dot(rnd(), a0 + (a1 - a0) * rnd(), rMin + (rMax - rMin) * rnd(), color, alpha);
    }
    return this;
  }

  // Darken toward the belly, and add a little grain so large flat areas don't look plastic.
  finish(belly = 0.25, grain = 0.05, seed = 7) {
    const { ctx, w, h } = this;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.36, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, `rgba(0,0,0,${belly})`);
    g.addColorStop(0.64, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    if (grain > 0) {
      const rnd = rng(seed);
      for (let i = 0; i < 2600; i++) {
        ctx.fillStyle = rnd() < 0.5 ? '#000' : '#fff';
        ctx.globalAlpha = grain * rnd();
        ctx.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 5, 2 + rnd() * 3);
      }
      ctx.globalAlpha = 1;
    }
    return this.done();
  }
}
