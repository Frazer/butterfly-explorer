// Small geometry helpers: tubes whose thickness can change along their length
// (used for the abdomen, antennae, proboscis, gut, heart vessel, air tubes…).

import * as THREE from 'three';

const _t = new THREE.Vector3();
const _n = new THREE.Vector3();
const _b = new THREE.Vector3();
const _prev = new THREE.Vector3();
const _next = new THREE.Vector3();

export const V = (x, y, z) => new THREE.Vector3(x, y, z);

export class Tube {
  constructor(count, radial = 8, uv = false) {
    this.count = count;
    this.radial = radial;
    const verts = count * (radial + 1);
    this.pos = new Float32Array(verts * 3);
    this.nor = new Float32Array(verts * 3);
    const idx = [];
    for (let i = 0; i < count - 1; i++) {
      for (let j = 0; j < radial; j++) {
        const a = i * (radial + 1) + j;
        const b = a + 1;
        const c = a + radial + 1;
        const d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    }
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geometry.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3));
    this.geometry.setIndex(idx);
    if (uv) {
      // u runs along the tube, v around it (v = 0 where "ring angle 0" points).
      const t = new Float32Array(verts * 2);
      for (let i = 0; i < count; i++) {
        for (let j = 0; j <= radial; j++) {
          const k = (i * (radial + 1) + j) * 2;
          t[k] = i / (count - 1);
          t[k + 1] = j / radial;
        }
      }
      this.geometry.setAttribute('uv', new THREE.BufferAttribute(t, 2));
    }
  }

  // pts: Vector3[count]; radius: number, (t 0..1) => number, or one number per ring;
  // up: a hint for where "ring angle 0" points; normals: or say exactly, ring by ring.
  set(pts, radius, up = THREE.Object3D.DEFAULT_UP, normals = null) {
    const { count, radial, pos, nor } = this;
    const rAt =
      typeof radius === 'function'
        ? (i) => radius(i / (count - 1))
        : typeof radius === 'number'
          ? () => radius
          : (i) => radius[i];
    let k = 0;
    for (let i = 0; i < count; i++) {
      _prev.copy(pts[Math.max(0, i - 1)]);
      _next.copy(pts[Math.min(count - 1, i + 1)]);
      _t.subVectors(_next, _prev);
      const span = _t.length() || 1;
      _t.divideScalar(span);
      if (normals) {
        _n.copy(normals[i]);
        if (Math.abs(_n.dot(_t)) > 0.999) _n.set(_t.y, _t.z, _t.x);
      } else if (i === 0) {
        _n.copy(up || THREE.Object3D.DEFAULT_UP);
        if (Math.abs(_n.dot(_t)) > 0.95) _n.set(1, 0, 0);
      }
      _n.addScaledVector(_t, -_n.dot(_t)).normalize();
      _b.crossVectors(_t, _n);
      const r = rAt(i);
      const slope = (rAt(Math.min(count - 1, i + 1)) - rAt(Math.max(0, i - 1))) / span;
      const p = pts[i];
      for (let j = 0; j <= radial; j++) {
        const a = (j / radial) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const ex = ca * _n.x + sa * _b.x;
        const ey = ca * _n.y + sa * _b.y;
        const ez = ca * _n.z + sa * _b.z;
        pos[k] = p.x + ex * r;
        pos[k + 1] = p.y + ey * r;
        pos[k + 2] = p.z + ez * r;
        let nx = ex - _t.x * slope;
        let ny = ey - _t.y * slope;
        let nz = ez - _t.z * slope;
        const l = Math.hypot(nx, ny, nz) || 1;
        nor[k] = nx / l;
        nor[k + 1] = ny / l;
        nor[k + 2] = nz / l;
        k += 3;
      }
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.normal.needsUpdate = true;
  }
}

// A smooth tube through a handful of points. rounded: pinch both ends closed.
export function tubeGeo(points, radius, { count = 24, radial = 8, rounded = true, up } = {}) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => (p.isVector3 ? p : new THREE.Vector3(p[0], p[1], p[2]))),
    false,
    'centripetal',
  );
  const pts = curve.getSpacedPoints(count - 1);
  const tube = new Tube(count, radial);
  const base = typeof radius === 'function' ? radius : () => radius;
  const fn = rounded
    ? (t) => {
        const e = Math.min(t, 1 - t) * (count - 1);
        return base(t) * (e >= 1.5 ? 1 : Math.sqrt(Math.max(0.02, 1 - (1 - e / 1.5) ** 2)));
      }
    : base;
  tube.set(pts, fn, up);
  tube.geometry.computeBoundingSphere();
  return tube.geometry;
}

const unitSphere = new THREE.SphereGeometry(1, 20, 14);

// An ellipsoid mesh: centre, radii, material.
export function blob(c, r, material) {
  const m = new THREE.Mesh(unitSphere, material);
  m.position.set(c[0], c[1], c[2]);
  m.scale.set(r[0], r[1], r[2]);
  return m;
}
