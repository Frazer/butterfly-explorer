// A butterfly egg: a ribbed shell about a millimetre tall, glued to a leaf.

import * as THREE from 'three';
import { PartSet } from './parts.js';
import { YOUNG } from './young.js';

const NI = 34;
const NJ = 64;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
const cap = (t, from) => Math.sqrt(Math.max(0, 1 - ((t - from) / (1 - from)) ** 2));

// Outline of each egg shape: radius (0..1) at height t (0 = base, 1 = top).
const SHAPES = {
  cone: (t) => (t < 0.2 ? lerp(0.86, 1, smooth(t / 0.2)) : Math.cos(((t - 0.2) / 0.8) * (Math.PI / 2)) ** 0.6),
  dome: (t) => Math.sqrt(Math.max(0, 1 - t * t)),
  ball: (t) => Math.sqrt(Math.max(0, 1 - (2 * (0.1 + 0.9 * t) - 1) ** 2)),
  bottle: (t) => (t < 0.35 ? lerp(0.8, 1, smooth(t / 0.35)) : t < 0.85 ? lerp(1, 0.52, smooth((t - 0.35) / 0.5)) : 0.52 * cap(t, 0.85)),
  barrel: (t) => (t < 0.78 ? 0.84 + 0.16 * Math.sin((t / 0.78) * Math.PI * 0.85 + 0.2) : 0.93 * cap(t, 0.78)),
};

const UP = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3();
const _c = new THREE.Color();

export class Egg extends PartSet {
  constructor() {
    super();
    this.root = new THREE.Group();
    this.root.visible = false;
    this.normal = new THREE.Vector3(0, 1, 0);
    this.h = 0.12;
    this.r = 0.045;
    this.ripe = -1;
    this.cut = 0;
    this.clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e6);
    this.shellMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.34,
      clearcoat: 0.45,
      clearcoatRoughness: 0.35,
      side: THREE.DoubleSide,
      clippingPlanes: [this.clip],
    });
    const geo = new THREE.BufferGeometry();
    const n = (NI + 1) * (NJ + 1);
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const idx = [];
    for (let i = 0; i < NI; i++) {
      for (let j = 0; j < NJ; j++) {
        const a = i * (NJ + 1) + j;
        idx.push(a, a + NJ + 1, a + 1, a + 1, a + NJ + 1, a + NJ + 2);
      }
    }
    geo.setIndex(idx);
    this.shell = new THREE.Mesh(geo, this.shellMat);
    this.shell.castShadow = true;
    this.root.add(this.shell);
    const aShell = new THREE.Object3D();
    this.root.add(aShell);
    this.addPart('eshell', [this.shell], aShell, [this.shellMat]);

    this.glueMat = new THREE.MeshPhysicalMaterial({ color: '#e9dfae', roughness: 0.2, clearcoat: 1, transparent: true, opacity: 0.75 });
    this.glue = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10), this.glueMat);
    this.root.add(this.glue);
    const aGlue = new THREE.Object3D();
    this.root.add(aGlue);
    this.addPart('eglue', [this.glue], aGlue, [this.glueMat]);

    // The caterpillar inside has no mesh of its own: its dark head shows through the shell.
    const aBaby = new THREE.Object3D();
    this.root.add(aBaby);
    this.addPart('ebaby', [], aBaby, []);
  }

  setSpecies(spec) {
    const e = (this.e = YOUNG[spec.id].egg);
    this.h = e.h;
    this.r = e.r;
    const shape = SHAPES[e.shape];
    const pos = this.shell.geometry.attributes.position;
    let k = 0;
    for (let i = 0; i <= NI; i++) {
      const t = i / NI;
      const ridged = clamp(t / 0.08, 0, 1) * clamp((1 - t) / 0.12, 0, 1);
      for (let j = 0; j <= NJ; j++) {
        const a = (j / NJ) * Math.PI * 2;
        let r = e.r * shape(t);
        if (e.ribs) r *= 1 + 0.07 * ridged * Math.cos(e.ribs * a) + 0.012 * ridged * Math.cos(t * 60);
        pos.setXYZ(k++, r * Math.cos(a), t * e.h, r * Math.sin(a));
      }
    }
    pos.needsUpdate = true;
    this.shell.geometry.computeVertexNormals();
    this.shell.geometry.computeBoundingSphere();
    this.glue.scale.set(e.r * 1.35, e.h * 0.05, e.r * 1.35);
    this.parts.eshell.anchor.position.set(0, e.h, 0);
    this.parts.eglue.anchor.position.set(e.r * 1.2, 0, 0);
    this.parts.ebaby.anchor.position.set(0, e.h * 0.72, e.r * 0.5);
    this.ripe = -1;
    this.set(this.lastRipe || 0, this.cut, this.root.scale.x);
  }

  place(pos, normal) {
    this.root.position.copy(pos);
    this.normal.copy(normal);
    this.root.quaternion.setFromUnitVectors(UP, normal);
  }

  // ripe: 0 fresh … 1 about to hatch (the top darkens). cut: how much of the shell has been
  // eaten away, from the top down. scale: for growing in when it is laid.
  set(ripe, cut, scale = 1) {
    this.cut = cut;
    this.root.scale.setScalar(Math.max(1e-4, scale));
    if (ripe !== this.ripe) {
      this.ripe = this.lastRipe = ripe;
      const col = this.shell.geometry.attributes.color;
      const base = new THREE.Color(this.e.color);
      const dark = new THREE.Color('#2b2620');
      let k = 0;
      for (let i = 0; i <= NI; i++) {
        const t = i / NI;
        _c.copy(base).multiplyScalar(0.9 + 0.1 * t).lerp(dark, 0.85 * ripe * smooth((t - 0.42) / 0.38));
        for (let j = 0; j <= NJ; j++) col.setXYZ(k++, _c.r, _c.g, _c.b);
      }
      col.needsUpdate = true;
    }
    _v.copy(this.root.position).addScaledVector(this.normal, this.h * scale * (1 - cut) * 1.002 + 1e-4);
    this.clip.normal.copy(this.normal).negate();
    this.clip.constant = this.normal.dot(_v);
    this.glue.visible = cut < 0.98;
  }

  // The dark top of a ripe egg is the caterpillar inside.
  resolvePick(hit, id) {
    if (id !== 'eshell' || this.ripe < 0.4) return id;
    _v.copy(hit.point).sub(this.root.position);
    return _v.dot(this.normal) > this.h * 0.55 ? 'ebaby' : id;
  }

  update(realDt) {
    if (this.root.visible) this.updateHighlight(realDt);
  }
}
