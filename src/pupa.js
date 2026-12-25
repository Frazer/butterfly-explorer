// The chrysalis (a butterfly's pupa), plus a moth's cocoon to compare it with.
//
// Chrysalis space: the origin is the silk button it hangs from, the body runs along −Y
// (tail at the top, head at the far end), +Z is its belly side and −Z its back.

import * as THREE from 'three';
import { Tube, tubeGeo, blob } from './geo.js';
import { PartSet } from './parts.js';
import { SkinPainter } from './skin.js';
import { YOUNG } from './young.js';

const RINGS = 72;
const RAD = 36;
const CREM = 0.26;
export const GIRDLE_TILT = 0.3;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;

function rng(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

// A smooth curve through a list of [u, r] points.
function interp(profile, u) {
  let i = 0;
  while (i < profile.length - 2 && u > profile[i + 1][0]) i++;
  const p0 = profile[Math.max(0, i - 1)];
  const p1 = profile[i];
  const p2 = profile[i + 1];
  const p3 = profile[Math.min(profile.length - 1, i + 2)];
  const t = clamp((u - p1[0]) / (p2[0] - p1[0]), 0, 1);
  const m1 = ((p2[1] - p0[1]) / (p2[0] - p0[0] || 1)) * (p2[0] - p1[0]);
  const m2 = ((p3[1] - p1[1]) / (p3[0] - p1[0] || 1)) * (p2[0] - p1[0]);
  const t2 = t * t;
  const t3 = t2 * t;
  return Math.max(0.012, (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2);
}

const UP = new THREE.Vector3(0, 1, 0);
const WHITE = new THREE.Color('#ffffff');
const CLEAR = new THREE.Color('#dfe6d6');
const _v = new THREE.Vector3();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const ballGeo = new THREE.SphereGeometry(1, 14, 10);
const coneGeo = new THREE.ConeGeometry(1, 1, 7, 1);
coneGeo.translate(0, 0.5, 0);

export class Pupa extends PartSet {
  constructor() {
    super();
    this.root = new THREE.Group();
    this.root.visible = false;
    this.frame = new THREE.Group();
    this.body = new THREE.Group();
    this.frame.add(this.body);
    this.root.add(this.frame);
    this.P = new THREE.Vector3();
    this.A = new THREE.Vector3(0, -1, 0);
    this.Vn = new THREE.Vector3(0, 0, 1);
    this.baseQ = new THREE.Quaternion();
    this.len = 2.5;
    this.crem = CREM;
    this.clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e6);

    this.painter = new SkinPainter(1024, 1024, 2.5, Math.PI);
    this.shellMat = new THREE.MeshPhysicalMaterial({
      map: this.painter.texture,
      roughness: 0.3,
      clearcoat: 0.5,
      clearcoatRoughness: 0.3,
      emissive: '#d8e25a',
      emissiveIntensity: 0,
      clippingPlanes: [this.clip],
      clipShadows: true,
    });
    this.tube = new Tube(RINGS, RAD, true);
    this.pts = Array.from({ length: RINGS }, () => new THREE.Vector3());
    this.nrm = Array.from({ length: RINGS }, () => new THREE.Vector3(0, 0, -1));
    this.rad = new Float32Array(RINGS);
    this.shell = new THREE.Mesh(this.tube.geometry, this.shellMat);
    this.shell.castShadow = true;
    this.body.add(this.shell);
    const aShell = new THREE.Object3D();
    const aWings = new THREE.Object3D();
    this.body.add(aShell, aWings);
    this.addPart('pshell', [this.shell], aShell, [this.shellMat]);
    this.addPart('pwings', [], aWings, []);

    // The hook at the tail, and the silk button it grips.
    this.cremMat = new THREE.MeshStandardMaterial({ color: '#14110e', roughness: 0.5, clippingPlanes: [this.clip] });
    this.cremMesh = new THREE.Mesh(tubeGeo([[0, 0.02, 0], [0, -CREM * 0.5, 0], [0, -CREM * 1.12, 0]], (t) => 0.03 + 0.075 * t * t, { count: 12, radial: 10, rounded: false }), this.cremMat);
    this.body.add(this.cremMesh);
    this.padMat = new THREE.MeshStandardMaterial({ color: '#f4f1e8', roughness: 1 });
    this.pad = new THREE.Group();
    const padGeo = new THREE.SphereGeometry(1, 16, 8);
    const padMesh = new THREE.Mesh(padGeo, this.padMat);
    padMesh.scale.set(0.24, 0.045, 0.24);
    this.pad.add(padMesh);
    const rnd = rng(31);
    for (let i = 0; i < 14; i++) {
      const strand = new THREE.Mesh(coneGeo, this.padMat);
      const a = rnd() * Math.PI * 2;
      strand.scale.set(0.012, 0.16 + rnd() * 0.22, 0.012);
      strand.rotation.set(0, -a, Math.PI / 2 - 0.06, 'YXZ');
      this.pad.add(strand);
    }
    this.root.add(this.pad);
    const aCrem = new THREE.Object3D();
    aCrem.position.set(0.06, -0.12, 0);
    this.body.add(aCrem);
    this.addPart('pcrem', [this.cremMesh, padMesh], aCrem, [this.cremMat, this.padMat]);

    // Shiny dots, horns and points, and the silk belt some species use.
    this.goldMat = new THREE.MeshStandardMaterial({ color: '#f2c14a', metalness: 1, roughness: 0.22, clippingPlanes: [this.clip] });
    this.gold = new THREE.InstancedMesh(ballGeo, this.goldMat, 28);
    this.gold.frustumCulled = false;
    this.body.add(this.gold);
    this.detailMat = new THREE.MeshStandardMaterial({ color: '#5a4026', roughness: 0.8, clippingPlanes: [this.clip] });
    this.points = new THREE.InstancedMesh(coneGeo, this.detailMat, 20);
    this.points.frustumCulled = false;
    this.body.add(this.points);
    this.girdleMat = new THREE.MeshStandardMaterial({ color: '#f6f3ea', roughness: 0.9, transparent: true, opacity: 1 });
    this.girdle = new THREE.Mesh(new THREE.BufferGeometry(), this.girdleMat);
    this.girdle.visible = false;
    this.frame.add(this.girdle);
    const aSpecial = new THREE.Object3D();
    this.body.add(aSpecial);
    this.addPart('pspecial', [this.gold, this.girdle], aSpecial, [this.goldMat, this.girdleMat]);

    this._buildCocoon();
    this.goldK = 1;
  }

  // ───────────────────────────── the moth's cocoon ─────────────────────────────

  _buildCocoon() {
    const g = (this.cocoon = new THREE.Group());
    g.visible = false;
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const x = c.getContext('2d');
    x.fillStyle = '#d9c9a4';
    x.fillRect(0, 0, 512, 512);
    const rnd = rng(91);
    x.lineCap = 'round';
    for (let i = 0; i < 2600; i++) {
      x.strokeStyle = ['#f3ead2', '#c2ad82', '#e8dcbc', '#b39d72'][Math.floor(rnd() * 4)];
      x.globalAlpha = 0.25 + rnd() * 0.5;
      x.lineWidth = 0.6 + rnd() * 1.6;
      const px = rnd() * 512;
      const py = rnd() * 512;
      const a = rnd() * Math.PI;
      const l = 20 + rnd() * 90;
      x.beginPath();
      x.moveTo(px, py);
      x.quadraticCurveTo(px + Math.cos(a) * l * 0.5 + (rnd() - 0.5) * 30, py + Math.sin(a) * l * 0.5 + (rnd() - 0.5) * 30, px + Math.cos(a) * l, py + Math.sin(a) * l);
      x.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 2);
    this.silkMat = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 1.4, roughness: 1, side: THREE.DoubleSide, emissive: '#8a7a55', emissiveMap: tex, emissiveIntensity: 0.35 });
    // An oval case with a quarter cut away so you can see what is inside.
    const caseGeo = new THREE.SphereGeometry(1, 44, 26, 0, Math.PI * 1.5);
    caseGeo.rotateX(Math.PI / 2);
    caseGeo.rotateZ(Math.PI);
    const silk = new THREE.Mesh(caseGeo, this.silkMat);
    silk.scale.set(0.78, 0.78, 1.6);
    silk.castShadow = true;
    g.add(silk);
    // Loose threads all over, and a few tying it to the leaf above.
    const pos = [];
    for (let i = 0; i < 300; i++) {
      const z = rnd() * 2 - 1;
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(1 - z * z);
      const p = new THREE.Vector3(r * Math.cos(a) * 0.8, r * Math.sin(a) * 0.8, z * 1.62);
      if (p.x > 0.1 && p.y < -0.1) continue;
      const d = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.7);
      pos.push(p.x, p.y, p.z, p.x + d.x, p.y + d.y, p.z + d.z);
    }
    for (let i = 0; i < 26; i++) {
      const z = (rnd() * 2 - 1) * 1.3;
      const x0 = (rnd() - 0.5) * 0.9;
      pos.push(x0, 0.7, z, x0 + (rnd() - 0.5) * 0.8, 0.98, z + (rnd() - 0.5) * 0.8);
    }
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.add(new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: '#f6f0de', transparent: true, opacity: 0.55 })));

    // The moth's own pupa, lying inside.
    this.mothMat = new THREE.MeshPhysicalMaterial({ color: '#7a3d1c', roughness: 0.28, clearcoat: 0.6, emissive: '#5a2a12', emissiveIntensity: 0.5 });
    const moth = new THREE.Mesh(
      tubeGeo(
        [[0, 0, -1.1], [0, 0, -0.4], [0, 0, 0.4], [0, 0, 1.1]],
        (t) => {
          const body = 0.5 * Math.sin(Math.PI * Math.min(1, 0.06 + 0.94 * t)) ** 0.55 * (0.72 + 0.28 * t);
          const rings = t < 0.55 ? 1 - 0.07 * Math.exp(-((((t * 9) % 1) - 0.5) ** 2) / 0.02) : 1;
          return body * rings;
        },
        { count: 60, radial: 24 },
      ),
      this.mothMat,
    );
    moth.position.set(0, -0.06, 0);
    g.add(moth);
    const wingCase = blob([0.22, -0.28, 0.42], [0.16, 0.2, 0.5], this.mothMat);
    wingCase.rotation.set(0.25, 0, -0.5);
    g.add(wingCase, blob([-0.22, -0.28, 0.42], [0.16, 0.2, 0.5], this.mothMat));
    const aCase = new THREE.Object3D();
    aCase.position.set(-0.3, 0.2, -1.2);
    const aMoth = new THREE.Object3D();
    aMoth.position.set(0.3, -0.45, 0.3);
    g.add(aCase, aMoth);
    this.addPart('cocoon', [silk], aCase, [this.silkMat]);
    this.addPart('mothpupa', [moth, wingCase], aMoth, [this.mothMat]);
    this.parts.cocoon.disabled = this.parts.mothpupa.disabled = true;
    this.cocoonLabel = new THREE.Object3D();
    this.cocoonLabel.position.set(0, -1.05, 0);
    g.add(this.cocoonLabel);
  }

  showCocoon(on) {
    this.cocoon.visible = on;
    this.parts.cocoon.disabled = this.parts.mothpupa.disabled = !on;
  }

  // ───────────────────────────── looks ─────────────────────────────

  setSpecies(spec) {
    const y = (this.y = YOUNG[spec.id].pupa);
    this.len = y.len;
    const p = this.painter;
    p.sx = p.w / y.len;
    y.paint(p);
    // The butterfly's folded wings show as raised outlines on the belly side.
    const wc = y.wing;
    p.path([[0.26, 0.5], [0.42, 0.47], [0.6, 0.52], [0.78, 0.68], [0.87, 0.96]], wc, 0.022, 0.75);
    p.path([[0.26, 0.5], [0.3, 0.75], [0.36, 0.97]], wc, 0.016, 0.6);
    for (let i = 0; i < 5; i++) p.path([[0.31 + 0.02 * i, 0.6 + 0.07 * i], [0.62 + 0.05 * i, 0.62 + 0.075 * i]], wc, 0.009, 0.45);
    p.path([[0.36, 0.985], [0.92, 0.985]], wc, 0.014, 0.5);
    p.finish(0.1, 0.03);

    for (let i = 0; i < RINGS; i++) {
      const u = i / (RINGS - 1);
      this.pts[i].set(0, -(CREM + u * y.len), 0);
      this.rad[i] = interp(y.profile, u);
    }
    this.tube.set(this.pts, this.rad, null, this.nrm);
    this.tube.geometry.computeBoundingSphere();
    this.shell.scale.set(1, 1, y.flat);
    this.shellMat.roughness = y.rough;
    this.shellMat.metalness = y.metal;
    this.detailMat.color.set(y.wing);

    const onSkin = (u, a, s, out) => {
      const r = interp(y.profile, u);
      const ang = a * Math.PI;
      return out.set(s * Math.sin(ang) * r, -(CREM + u * y.len), -Math.cos(ang) * r * y.flat);
    };
    let n = 0;
    for (const [u, a, size] of y.gold) {
      for (const s of a < 0.02 ? [1] : [1, -1]) {
        _m.compose(onSkin(u, a, s, _v), _q.identity(), _s.setScalar(0.042 * size));
        this.gold.setMatrixAt(n++, _m);
      }
    }
    this.goldCount = n;
    this.goldK = 1;
    this.gold.count = n;
    this.gold.instanceMatrix.needsUpdate = true;
    this.gold.computeBoundingSphere();
    this.gold.userData.off = !n;
    this.parts.pspecial.anchor.position.copy(n ? onSkin(y.gold[2][0], y.gold[2][1], 1, _v) : onSkin(0.42, 0, 1, _v));

    // Points along the back, and a pair of horns at the head end.
    n = 0;
    for (const u of y.spikes || []) {
      for (const s of y.spikes.length > 1 ? [1, -1] : [0]) {
        onSkin(u, s ? 0.13 : 0, s || 1, _v);
        _x.set(s * 0.45, -0.25, -1).normalize();
        _m.compose(_v, _q.setFromUnitVectors(UP, _x), _s.set(0.06, y.spikes.length > 1 ? 0.2 : 0.3, 0.06));
        this.points.setMatrixAt(n++, _m);
      }
    }
    if (y.horns) {
      for (const s of [1, -1]) {
        _v.set(s * 0.1, -(CREM + y.len * 0.985), 0);
        _x.set(s * 0.45, -1, -0.1).normalize();
        _m.compose(_v, _q.setFromUnitVectors(UP, _x), _s.set(0.075, y.horns, 0.075));
        this.points.setMatrixAt(n++, _m);
      }
    }
    this.points.count = n;
    this.points.instanceMatrix.needsUpdate = true;

    this.girdle.geometry.dispose();
    this.isGirdle = y.style === 'girdle';
    this.girdle.userData.off = !this.isGirdle;
    if (this.isGirdle) {
      const yg = -(CREM + 0.42 * y.len);
      const r = interp(y.profile, 0.42) + 0.02;
      const zl = -yg * Math.tan(GIRDLE_TILT) - 0.02;
      const pts = [];
      for (const s of [1, -1]) {
        const side = [[s * (r + 0.42), yg, zl], [s * (r + 0.01), yg, 0.05], [s * r * 0.72, yg, -r * 0.72 * y.flat]];
        pts.push(...(s > 0 ? side : side.reverse()));
        if (s > 0) pts.push([0, yg, -r * y.flat]);
      }
      this.girdle.geometry = tubeGeo(pts, 0.014, { count: 44, radial: 6, rounded: false });
      this.parts.pspecial.anchor.position.set(r, yg, 0);
    }
    this.parts.pshell.anchor.position.set(0, -(CREM + 0.5 * y.len), -interp(y.profile, 0.5) * y.flat);
    this.parts.pwings.anchor.position.set(0, -(CREM + 0.62 * y.len), interp(y.profile, 0.62) * y.flat);
  }

  // P: the silk button (world). A: which way the body points from there. Vn: its belly side.
  // away: the direction pointing away from the leaf at the button.
  attach(P, A, Vn, away) {
    this.P.copy(P);
    this.A.copy(A);
    this.Vn.copy(Vn);
    _y.copy(A).negate();
    _x.crossVectors(_y, Vn);
    _m.makeBasis(_x, _y, Vn);
    this.baseQ.setFromRotationMatrix(_m);
    this.frame.position.copy(P);
    this.frame.quaternion.copy(this.baseQ);
    this.pad.position.copy(P);
    this.pad.quaternion.setFromUnitVectors(UP, away);
  }

  center(out) {
    return out.copy(this.P).addScaledVector(this.A, CREM + 0.5 * this.len);
  }

  // What you see:
  //  body     show the chrysalis itself (false = only the silk button)
  //  reveal   hide everything closer to the button than this distance (for shedding the skin)
  //  long/thin  stretch along / across the body (a brand-new chrysalis is long and soft)
  //  fresh    0..1 yellow-green glow of new skin
  //  clear    0..1 the shell turning see-through before the butterfly comes out
  //  twist    wriggle about its own axis
  set({ body = true, reveal = null, long = 1, thin = 1, fresh = 0, clear = 0, twist = 0, gold = 1, pad = 1, girdle = 1 } = {}) {
    this.body.visible = body;
    this.body.scale.set(thin, long, thin);
    this.frame.quaternion.copy(this.baseQ);
    if (twist) this.frame.quaternion.multiply(_q.setFromAxisAngle(UP, twist));
    if (reveal === null) this.clip.constant = 1e6;
    else {
      this.clip.normal.copy(this.A);
      this.clip.constant = -(this.A.dot(this.P) + reveal);
    }
    this.shellMat.userData.baseIntensity = 0.5 * fresh;
    const m = this.shellMat;
    const see = clear > 0.01;
    if (m.transparent !== see) {
      m.transparent = see;
      m.needsUpdate = true;
    }
    m.opacity = 1 - 0.58 * clear;
    m.depthWrite = clear < 0.5;
    m.color.lerpColors(WHITE, CLEAR, clear);
    this.shell.castShadow = clear < 0.5;
    this.gold.visible = this.goldCount > 0 && gold > 0.01;
    if (this.gold.visible && gold !== this.goldK) {
      this.goldK = gold;
      const y = this.y;
      let n = 0;
      for (const [u, a, size] of y.gold) {
        for (const s of a < 0.02 ? [1] : [1, -1]) {
          const r = interp(y.profile, u);
          _v.set(s * Math.sin(a * Math.PI) * r, -(CREM + u * y.len), -Math.cos(a * Math.PI) * r * y.flat);
          _m.compose(_v, _q.identity(), _s.setScalar(0.042 * size * gold));
          this.gold.setMatrixAt(n++, _m);
        }
      }
      this.gold.instanceMatrix.needsUpdate = true;
    }
    this.pad.scale.setScalar(Math.max(1e-3, pad));
    this.girdle.visible = this.isGirdle && girdle > 0.01;
    this.girdleMat.opacity = girdle;
  }

  resolvePick(hit, id) {
    if (id !== 'pshell' || !hit.uv) return id;
    const a = hit.uv.y < 0.5 ? hit.uv.y * 2 : (1 - hit.uv.y) * 2;
    return a > 0.5 && hit.uv.x > 0.26 && hit.uv.x < 0.9 ? 'pwings' : id;
  }

  update(realDt) {
    if (this.root.visible || this.cocoon.visible) this.updateHighlight(realDt);
  }
}
