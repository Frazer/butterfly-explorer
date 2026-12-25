// The caterpillar: a soft tube of 13 segments behind a hard head, three pairs of true legs,
// five pairs of stumpy prolegs, and (with "See inside" on) the organs that fill it.
//
// How it moves. The body follows a trail laid down by its head across the leaf. Each of its
// segments stays planted most of the time, then slides forward one stride; the slide starts at
// the tail and ripples to the head. Where segments bunch up the body humps and bulges, which is
// the travelling wave you see on a real caterpillar.

import * as THREE from 'three';
import { Tube, tubeGeo, blob } from './geo.js';
import { PartSet, ghostMaterial, organMat } from './parts.js';
import { SkinPainter } from './skin.js';
import { YOUNG } from './young.js';

const SEG = 13;
const RPS = 6; // rings of the skin tube per segment
const RINGS = SEG * RPS + 1;
const RAD = 20;
const SEG_LEN = 0.34;
const RADIUS = 0.36;
const HEAD_R = 0.25;
const GAP = 0.05;
const STRIDE = 0.42;
const PH = 0.05; // how much later each segment steps than the one behind it (in gait cycles)
const SW = 0.3; // part of a cycle a segment spends sliding forward
const REST = 0.96; // point in the cycle where every segment is planted
const RHO = 0.22; // how far the body swings out when it rounds the edge of the leaf
const BEND_X = 9.4;
export const CAT_LEN = SEG * SEG_LEN;

// Body size (1 = full grown) at the start of each of the five instars, and head size in each.
export const INSTAR_K = [0.05, 0.13, 0.2, 0.31, 0.55, 1];
const INSTAR_HEAD = [0.14, 0.21, 0.4, 0.62, 1];

// Positions along the body, in segments from the tail.
const PROLEG_X = [0.5, 4.5, 5.5, 6.5, 7.5];
const LEG_X = [10.5, 11.5, 12.45];
const SPIRACLE_X = [12.5, 9.5, 8.5, 7.5, 6.5, 5.5, 4.5, 3.5, 2.5];

const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
const damp = (cur, target, rate, dt) => lerp(cur, target, 1 - Math.exp(-rate * dt));
const wrapPi = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
const plump = (k) => 1 + 0.45 * (1 - k) ** 3; // hatchlings are stubbier than big caterpillars
const wave = (x) => {
  const f = Math.floor(x);
  const r = (x - f) / SW;
  return f + (r >= 1 ? 1 : r * r * (3 - 2 * r));
};

const UP = new THREE.Vector3(0, 1, 0);
const _p = new THREE.Vector3();
const _n = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _d = new THREE.Vector3();
const _e = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _eu = new THREE.Euler();
const _r4 = [0, 0, 0, 0];
const _l2 = [0, 0];

const segGeo = new THREE.CylinderGeometry(0.6, 1, 1, 8, 1);
segGeo.translate(0, 0.5, 0);
const prolegGeo = new THREE.CylinderGeometry(0.78, 1, 1, 12, 1);
prolegGeo.translate(0, 0.5, 0);
const coneGeo = new THREE.ConeGeometry(1, 1, 5, 1);
coneGeo.translate(0, 0.5, 0);
const ballGeo = new THREE.SphereGeometry(1, 12, 8);

function setSeg(mesh, a, b, r) {
  _d.subVectors(b, a);
  const len = _d.length() || 1e-5;
  mesh.position.copy(a);
  mesh.quaternion.setFromUnitVectors(UP, _d.divideScalar(len));
  mesh.scale.set(r, len, r);
}

// The path the head has taken: points on the surface, which way the surface faces at each,
// and how far along each one is.
class Trail {
  constructor() {
    this.p = [];
    this.n = [];
    this.s = [];
  }

  clear() {
    this.p.length = this.n.length = this.s.length = 0;
  }

  get end() {
    return this.s.length ? this.s[this.s.length - 1] : 0;
  }

  push(p, n) {
    const m = this.p.length;
    const s = m ? this.s[m - 1] + this.p[m - 1].distanceTo(p) : 0;
    if (m && s - this.s[m - 1] < 1e-6) return;
    this.p.push(p.clone());
    this.n.push(n.clone());
    this.s.push(s);
  }

  at(s, outP, outN) {
    const { p, n, s: S } = this;
    const m = S.length;
    if (m < 2) {
      if (m) {
        outP.copy(p[0]);
        outN.copy(n[0]);
      }
      return;
    }
    if (s <= S[0]) {
      outP.subVectors(p[0], p[1]).normalize().multiplyScalar(S[0] - s).add(p[0]);
      outN.copy(n[0]);
      return;
    }
    if (s >= S[m - 1]) {
      outP.subVectors(p[m - 1], p[m - 2]).normalize().multiplyScalar(s - S[m - 1]).add(p[m - 1]);
      outN.copy(n[m - 1]);
      return;
    }
    let lo = 0;
    let hi = m - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (S[mid] <= s) lo = mid;
      else hi = mid;
    }
    const f = (s - S[lo]) / (S[hi] - S[lo] || 1e-9);
    outP.lerpVectors(p[lo], p[hi], f);
    outN.lerpVectors(n[lo], n[hi], f).normalize();
  }

  prune(minS) {
    let i = 0;
    while (i < this.s.length - 3 && this.s[i + 1] < minS) i++;
    if (i > 240) {
      this.p.splice(0, i);
      this.n.splice(0, i);
      this.s.splice(0, i);
    }
  }
}

export class Caterpillar extends PartSet {
  constructor(leaf) {
    super();
    this.leaf = leaf;
    this.root = new THREE.Group();
    this.root.visible = false;
    this.k = 1;
    this.instar = 5;
    this.headShown = 1;
    this.trail = new Trail();
    this.walker = { lx: 0, lz: 0, psi: 0, side: 1, off: 0 };
    this.plan = { type: 'still' };
    this.c = REST;
    this.frontS = 0;
    this.walking = false;
    this.rate = 1.25;
    this.stopAt = Infinity;
    this.eating = false;
    this.eatT = 0;
    this.sweep = 0;
    this.sweepExtra = 0;
    this.nod = 0;
    this.jaw = 0;
    this.rimSide = 1;
    this.hang = null;
    this.shrink = 1;
    this.dropY = 0;
    this.shedLife = 0;
    this.heartT = 0;
    this.onBite = null;
    this.lastBite = new THREE.Vector3(1e9, 0, 0);
    this.focus = new THREE.Vector3();
    this.mouth = new THREE.Vector3();
    this.yaw = 0;
    this.bounds = new THREE.Sphere(new THREE.Vector3(), 4);

    this.centers = Array.from({ length: RINGS }, () => new THREE.Vector3());
    this.normals = Array.from({ length: RINGS }, () => new THREE.Vector3(0, 1, 0));
    this.tangents = Array.from({ length: RINGS }, () => new THREE.Vector3(0, 0, 1));
    this.binormals = Array.from({ length: RINGS }, () => new THREE.Vector3(1, 0, 0));
    this.radii = new Float32Array(RINGS);
    this.prof = new Float32Array(RINGS);
    this.hangW = new Float32Array(RINGS);
    this.nodeS = new Float32Array(SEG + 1);
    this.nodeW = new Float32Array(SEG + 1);
    this.comp = new Float32Array(SEG);
    this.fC = new THREE.Vector3();
    this.fT = new THREE.Vector3();
    this.fN = new THREE.Vector3();
    this.fB = new THREE.Vector3();
    this.fR = 0;

    this._buildBody();
    this._buildHead();
    this._buildLegs();
    this._buildExtras();
    this._buildOrgans();
  }

  // ───────────────────────────── building ─────────────────────────────

  _anchor(parent = this.root) {
    const o = new THREE.Object3D();
    parent.add(o);
    return o;
  }

  _buildBody() {
    this.painter = new SkinPainter(1536, 768, CAT_LEN, TAU * RADIUS);
    this.palePainter = new SkinPainter(512, 256, CAT_LEN, TAU * RADIUS);
    this.skinMat = new THREE.MeshStandardMaterial({ map: this.painter.texture, roughness: 0.5 });
    this.ghost = ghostMaterial();
    this.ghostHead = ghostMaterial();
    this.tube = new Tube(RINGS, RAD, true);
    this.tube.geometry.boundingSphere = this.bounds;
    this.bodyMesh = new THREE.Mesh(this.tube.geometry, this.skinMat);
    this.bodyMesh.castShadow = true;
    this.bodyMesh.frustumCulled = false;
    this.root.add(this.bodyMesh);
    this.addPart('skin', [this.bodyMesh], this._anchor(), [this.skinMat]);

    // The cast-off skin left behind after each moult.
    this.shedTube = new Tube(18, 8);
    this.shedTube.geometry.boundingSphere = this.bounds;
    this.shedMat = new THREE.MeshStandardMaterial({ color: '#ece6d2', roughness: 1, transparent: true, opacity: 0.7 });
    this.shedMesh = new THREE.Mesh(this.shedTube.geometry, this.shedMat);
    this.shedMesh.frustumCulled = false;
    this.shedMesh.visible = false;
    this.shedPts = Array.from({ length: 18 }, () => new THREE.Vector3());
    this.root.add(this.shedMesh);
  }

  _buildHead() {
    const head = (this.head = new THREE.Group());
    this.root.add(head);
    this.headCanvas = document.createElement('canvas');
    this.headCanvas.width = 256;
    this.headCanvas.height = 128;
    this.headTex = new THREE.CanvasTexture(this.headCanvas);
    this.headTex.colorSpace = THREE.SRGBColorSpace;
    this.headMat = new THREE.MeshStandardMaterial({ map: this.headTex, roughness: 0.38 });
    this.capsule = blob([0, 0, 0], [HEAD_R, HEAD_R * 1.04, HEAD_R * 0.94], this.headMat);
    this.capsule.castShadow = true;
    const lip = blob([0, -0.15, 0.17], [0.075, 0.04, 0.05], this.headMat);
    head.add(this.capsule, lip);
    const aHead = this._anchor(head);
    aHead.position.set(0, HEAD_R * 1.05, 0);
    this.addPart('chead', [this.capsule, lip], aHead, [this.headMat]);

    // Jaws: two dark blades that swing sideways.
    this.jawMat = new THREE.MeshStandardMaterial({ color: '#241a12', roughness: 0.35 });
    this.jaws = [];
    const jawMeshes = [];
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(s * 0.115, -0.2, 0.1);
      const blade = blob([-s * 0.05, -0.01, 0.035], [0.062, 0.042, 0.075], this.jawMat);
      pivot.add(blade);
      head.add(pivot);
      this.jaws.push(pivot);
      jawMeshes.push(blade);
    }
    const jawProxy = blob([0, -0.22, 0.13], [0.16, 0.09, 0.12], this.jawMat);
    jawProxy.visible = false;
    head.add(jawProxy);
    const aJaw = this._anchor(head);
    aJaw.position.set(0, -0.2, 0.2);
    this.addPart('jaws', [...jawMeshes, jawProxy], aJaw, [this.jawMat]);

    // Six simple eyes on each side, set in a little arc.
    this.eyeMat = new THREE.MeshPhysicalMaterial({ color: '#0b0908', roughness: 0.15, clearcoat: 1 });
    const eyeMeshes = [];
    for (const s of [-1, 1]) {
      const c = new THREE.Vector3(s * Math.sin(0.95), -0.38, Math.cos(0.95)).normalize();
      const e1 = new THREE.Vector3(0, 1, 0).addScaledVector(c, -c.y).normalize();
      const e2 = new THREE.Vector3().crossVectors(c, e1);
      for (let i = 0; i < 6; i++) {
        const th = i < 5 ? -1.25 + i * 0.62 : 0;
        const rr = i < 5 ? 0.075 : 0;
        const p = c.clone().multiplyScalar(HEAD_R * 0.97).addScaledVector(e1, rr * Math.cos(th)).addScaledVector(e2, rr * Math.sin(th));
        const eye = blob([p.x, p.y, p.z], [0.021, 0.021, 0.021], this.eyeMat);
        head.add(eye);
        eyeMeshes.push(eye);
      }
      const proxy = blob([c.x * HEAD_R, c.y * HEAD_R, c.z * HEAD_R], [0.11, 0.11, 0.11], this.eyeMat);
      proxy.visible = false;
      head.add(proxy);
      eyeMeshes.push(proxy);
      if (s > 0) {
        const aEye = this._anchor(head);
        aEye.position.copy(c).multiplyScalar(HEAD_R * 1.05);
        this.eyeAnchor = aEye;
      }
    }
    this.addPart('ceyes', eyeMeshes, this.eyeAnchor, [this.eyeMat]);

    // Stubby antennae beside the jaws, and the silk nozzle underneath.
    const feeler = tubeGeo([[0, 0, 0], [0, -0.04, 0.03], [0, -0.075, 0.07]], (t) => 0.016 - 0.008 * t, { count: 8, radial: 6 });
    for (const s of [-1, 1]) {
      const f = new THREE.Mesh(feeler, this.jawMat);
      f.position.set(s * 0.15, -0.15, 0.15);
      head.add(f);
    }
    this.silkMat = new THREE.MeshStandardMaterial({ color: '#e9dfc4', roughness: 0.5 });
    const nozzle = new THREE.Mesh(tubeGeo([[0, 0, 0], [0, -0.035, -0.01], [0, -0.07, -0.01]], (t) => 0.024 - 0.012 * t, { count: 8, radial: 6 }), this.silkMat);
    nozzle.position.set(0, -0.235, 0.04);
    const nozzleProxy = blob([0, -0.28, 0.03], [0.07, 0.07, 0.07], this.silkMat);
    nozzleProxy.visible = false;
    head.add(nozzle, nozzleProxy);
    const aSilk = this._anchor(head);
    aSilk.position.set(0, -0.3, 0.03);
    this.addPart('spinneret', [nozzle, nozzleProxy], aSilk, [this.silkMat]);
  }

  _buildLegs() {
    this.legMat = new THREE.MeshStandardMaterial({ color: '#17130f', roughness: 0.5 });
    this.prolegMat = new THREE.MeshStandardMaterial({ color: '#1b1712', roughness: 0.7 });
    const fat = new THREE.CylinderGeometry(3.2, 3.2, 1, 6, 1);
    fat.translate(0, 0.5, 0);
    this.legs = [];
    const legMeshes = [];
    for (const x of LEG_X) {
      for (const side of [1, -1]) {
        const upper = new THREE.Mesh(segGeo, this.legMat);
        const lower = new THREE.Mesh(segGeo, this.legMat);
        const proxy = new THREE.Mesh(fat, this.legMat);
        proxy.visible = false;
        lower.add(proxy);
        upper.castShadow = lower.castShadow = true;
        this.root.add(upper, lower);
        this.legs.push({ x, side, upper, lower, knee: new THREE.Vector3() });
        legMeshes.push(upper, proxy);
      }
    }
    this.addPart('tlegs', legMeshes, this._anchor(), [this.legMat]);

    this.prolegs = [];
    const proMeshes = [];
    for (const x of PROLEG_X) {
      for (const side of [1, -1]) {
        const m = new THREE.Mesh(prolegGeo, this.prolegMat);
        m.castShadow = true;
        this.root.add(m);
        this.prolegs.push({ x, side, mesh: m, tip: new THREE.Vector3() });
        proMeshes.push(m);
      }
    }
    this.addPart('prolegs', proMeshes, this._anchor(), [this.prolegMat]);
  }

  _buildExtras() {
    // Breathing holes: one near the head and eight along the abdomen, on each side.
    this.spirMat = new THREE.MeshStandardMaterial({ color: '#0d0a08', roughness: 0.4 });
    this.spiracles = new THREE.InstancedMesh(ballGeo, this.spirMat, SPIRACLE_X.length * 2);
    this.spiracles.frustumCulled = false;
    this.spiracles.boundingSphere = this.bounds;
    this.root.add(this.spiracles);
    this.addPart('cspir', [this.spiracles], this._anchor(), [this.spirMat]);

    // Each species has one thing of its own worth pointing at.
    this.specialMat = new THREE.MeshStandardMaterial({ color: '#15120f', roughness: 0.55 });
    const whip = tubeGeo([[0, 0, 0], [0.02, 0.4, 0.05], [0.0, 0.75, 0.16], [-0.03, 1, 0.34]], (t) => 0.045 - 0.032 * t, { count: 16, radial: 7 });
    this.filaments = [];
    const specialMeshes = [];
    for (const [x, len, fwd] of [[11.5, 1.0, 1], [2.5, 0.55, -1]]) {
      for (const side of [1, -1]) {
        const m = new THREE.Mesh(whip, this.specialMat);
        m.castShadow = true;
        const proxy = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1, 6).translate(0, 0.5, 0), this.specialMat);
        proxy.visible = false;
        m.add(proxy);
        this.root.add(m);
        this.filaments.push({ x, len, fwd, side, mesh: m, proxy });
        specialMeshes.push(proxy);
      }
    }
    this.spines = new THREE.InstancedMesh(coneGeo, this.specialMat, SEG * 8);
    this.spines.frustumCulled = false;
    this.spines.boundingSphere = this.bounds;
    this.spines.castShadow = true;
    this.root.add(this.spines);
    this.markProxy = new THREE.Mesh(ballGeo, this.specialMat);
    this.markProxy.visible = false;
    this.root.add(this.markProxy);
    specialMeshes.push(this.spines, this.markProxy);
    this.addPart('cspecial', specialMeshes, this._anchor(), [this.specialMat]);
  }

  // Organs ride on the same rings as the skin, so they bend and bunch with the body.
  _buildOrgans() {
    this.inside = new THREE.Group();
    this.inside.visible = false;
    this.root.add(this.inside);
    this.organs = [];
    const add = (id, color, x0, x1, radial, fn) => {
      const i0 = Math.ceil(x0 * RPS);
      const i1 = Math.floor(x1 * RPS);
      const count = i1 - i0 + 1;
      const tube = new Tube(count, radial);
      tube.geometry.boundingSphere = this.bounds;
      const mat = typeof color === 'string' ? organMat(color) : color;
      const mesh = new THREE.Mesh(tube.geometry, mat);
      mesh.frustumCulled = false;
      this.inside.add(mesh);
      const o = { id, i0, count, tube, mesh, mat, fn, pts: Array.from({ length: count }, () => new THREE.Vector3()), rad: new Float32Array(count) };
      this.organs.push(o);
      return o;
    };
    // fn(x, t) → [toward the back, toward the side, thickness], all as fractions of body radius.
    const cap = (x, x0, x1, w = 0.35) => Math.sqrt(clamp(Math.min(x - x0, x1 - x) / w, 0.03, 1));
    const gut = add('cgut', '#7bc043', 0.7, 12.75, 12, (x) => {
      const mid = smooth((x - 3.0) / 0.8) * (1 - smooth((x - 11.0) / 0.9));
      const rect = 0.12 * Math.exp(-((x - 1.7) ** 2) / 0.35);
      return [-0.04, 0, (0.16 + 0.42 * mid + rect) * cap(x, 0.7, 12.75)];
    });
    const heart = add('cheart', '#ef4444', 0.9, 12.6, 8, (x, t) => [0.74, 0, 0.075 * (1 + 0.6 * Math.max(0, Math.sin(t - x * 0.9)) ** 2)]);
    const nerve = add('cnerve', '#ffd23f', 0.9, 12.85, 6, () => [-0.8, 0, 0.05]);
    const mSilk = organMat('#f6eecf', 0.35);
    const silk = [1, -1].map((s) => add('csilk', mSilk, 4.6, 12.7, 7, (x) => [-0.42 + 0.14 * Math.cos(x * 4.4), s * (0.5 + 0.13 * Math.sin(x * 4.4)), 0.12 * cap(x, 4.6, 12.7, 0.5)]));
    const mAir = organMat('#8fd3ff', 0.35);
    const air = [1, -1].map((s) => add('ctrachea', mAir, 2.3, 12.6, 6, () => [-0.12, s * 0.84, 0.045]));

    const center = (o, x) => {
      const a = this._anchor();
      a.userData.at = [x, o];
      return a;
    };
    this.addPart('cgut', [gut.mesh], center([-0.04, 0], 7.5), [gut.mat], true);
    this.addPart('cheart', [heart.mesh], center([0.74, 0], 6), [heart.mat], true);
    this.addPart('csilk', silk.map((o) => o.mesh), center([-0.4, 0.5], 9), [mSilk], true);
    this.addPart('ctrachea', air.map((o) => o.mesh), center([-0.12, 0.84], 5), [mAir], true);

    // Knots of nerves, one per segment, and a small brain in the head.
    this.ganglia = new THREE.InstancedMesh(ballGeo, nerve.mat, SEG);
    this.ganglia.frustumCulled = false;
    this.ganglia.boundingSphere = this.bounds;
    this.inside.add(this.ganglia);
    this.brain = [-1, 1].map((s) => blob([s * 0.07, 0.06, 0.02], [0.08, 0.07, 0.075], nerve.mat));
    this.brain.forEach((m) => {
      m.visible = false;
      this.head.add(m);
    });
    this.addPart('cnerve', [nerve.mesh, this.ganglia, ...this.brain], center([-0.8, 0], 8), [nerve.mat], true);

    // Wing buds: four small pads that will grow into the butterfly's wings.
    this.budMat = organMat('#e8730f', 0.45);
    this.buds = [];
    for (const x of [11.5, 10.5]) {
      for (const s of [1, -1]) {
        const m = new THREE.Mesh(ballGeo, this.budMat);
        this.inside.add(m);
        this.buds.push({ x, s, mesh: m });
      }
    }
    this.addPart('cbuds', this.buds.map((b) => b.mesh), center([0.3, 0.62], 11.5), [this.budMat], true);
  }

  // ───────────────────────────── looks ─────────────────────────────

  setSpecies(spec) {
    this.spec = spec;
    const y = (this.y = YOUNG[spec.id].cat);
    y.paint(this.painter);
    this.painter.finish(0.18, 0.04);
    this.palePainter.fill(y.hatch);
    for (let s = 0; s < SEG; s++) this.palePainter.band(s / SEG, (s + 0.16) / SEG, '#000', 0, 1, 0.16);
    this.palePainter.finish(0.1, 0.03);
    const g = this.headCanvas.getContext('2d');
    y.head(g, 256, 128);
    this.headTex.needsUpdate = true;
    this.headMat.roughness = y.glossyHead ? 0.18 : 0.38;
    this.legMat.color.set(y.legs);
    this.prolegMat.color.set(y.prolegs);
    this.budMat.color.set(spec.accent);
    this.budMat.emissive.set(spec.accent);
    for (let i = 0; i < RINGS; i++) {
      const x = i / RPS;
      let r = x < 1 ? Math.sqrt(Math.max(0.0015, 1 - (1 - x) ** 2)) * 0.9 : 0.9 + 0.1 * smooth((x - 1) / 2);
      r *= 1 - 0.28 * smooth((x - 11) / 2);
      const near = Math.abs(x - Math.round(x));
      if (x > 0.5 && x < 12.8) r *= 1 - 0.085 * Math.exp(-(near * near) / 0.02);
      if (y.bulge) r *= 1 + y.bulge(x);
      this.prof[i] = r;
    }
    // The species' special feature.
    for (const f of this.filaments) {
      f.mesh.visible = !!y.filaments;
      f.proxy.userData.off = !y.filaments;
    }
    this.spines.visible = !!y.spines && !this.xray;
    this.spines.userData.off = !y.spines;
    this.spines.count = y.spines ? SEG * y.spines.a.length * 2 : 0;
    this.markProxy.userData.off = !y.special.at;
    this.specialMat.color.set(y.spines ? y.spines.color : '#15120f');
    this._skin();
  }

  _skin() {
    this.skinMat.map = this.instar === 1 ? this.palePainter.texture : this.painter.texture;
    this.skinMat.needsUpdate = true;
  }

  setXray(on) {
    this.xray = on;
    this.bodyMesh.material = on ? this.ghost : this.skinMat;
    this.capsule.material = on ? this.ghostHead : this.headMat;
    this.bodyMesh.castShadow = this.capsule.castShadow = !on;
    this.inside.visible = on;
    this.brain.forEach((m) => (m.visible = on));
    if (this.y) this.spines.visible = !!this.y.spines && !on;
  }

  // ───────────────────────────── growing ─────────────────────────────

  setK(k) {
    this.k = clamp(k, INSTAR_K[0], 1);
  }

  // Jump to an instar (1–5). With shed = true it leaves its old skin behind.
  setInstar(n, shed = false) {
    if (shed) this._dropSkin();
    this.instar = n;
    this._skin();
    if (!shed) this.headShown = INSTAR_HEAD[n - 1];
  }

  _dropSkin() {
    const pts = this.shedPts;
    const rad = [];
    for (let j = 0; j < pts.length; j++) {
      const i = j * 2;
      const r = this.radii[i];
      pts[j].copy(this.centers[i]).addScaledVector(this.normals[i], -r * 0.62);
      pts[j].addScaledVector(this.binormals[i], r * 0.5 * Math.sin(j * 2.3));
      rad.push(r * (0.3 + 0.16 * Math.sin(j * 1.7)));
    }
    this.shedTube.set(pts, rad, UP);
    this.shedMesh.visible = true;
    this.shedLife = 1;
  }

  // ───────────────────────────── where it goes ─────────────────────────────

  _emit() {
    const w = this.walker;
    this.leaf.toWorld(w.lx, w.lz, _p);
    this.leaf.normal(w.lx, w.lz, _n);
    if (w.side < 0) _n.negate();
    _p.addScaledVector(_n, w.off);
    this.trail.push(_p, _n);
  }

  _seek(tx, tz, h) {
    const w = this.walker;
    const dx = tx - w.lx;
    const dz = tz - w.lz;
    const dist = Math.hypot(dx, dz);
    const rmin = Math.min(0.9 * this.k + 0.01, Math.max(0.02 * this.k, dist * 0.45));
    if (dist > 1e-6) w.psi += clamp(wrapPi(Math.atan2(dx, dz) - w.psi), -h / rmin, h / rmin);
    w.lx += Math.sin(w.psi) * h;
    w.lz += Math.cos(w.psi) * h;
    this._emit();
    return dist;
  }

  // A point on the rim of the leaf (q counts along it), moved inward by inset.
  rimPoint(q, inset, out) {
    const R = this.leaf.rim;
    const n = R.length;
    const f = q - Math.floor(q);
    const i = ((Math.floor(q) % n) + n) % n;
    const a = R[i];
    const b = R[(i + 1) % n];
    const tx = b[0] - a[0];
    const tz = b[1] - a[1];
    const len = Math.hypot(tx, tz);
    let nx = -tz / len;
    let nz = tx / len;
    const px = a[0] + tx * f;
    const pz = a[1] + tz * f;
    if (nx * (this.leaf.middle[0] - px) + nz * (this.leaf.middle[1] - pz) < 0) {
      nx = -nx;
      nz = -nz;
    }
    out[0] = px + nx * inset;
    out[1] = pz + nz * inset;
    out[2] = -nx;
    out[3] = -nz;
    return out;
  }

  nearestRim(lx, lz) {
    const R = this.leaf.rim;
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < R.length; i++) {
      const d = (R[i][0] - lx) ** 2 + (R[i][1] - lz) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    this.rimDist = Math.sqrt(bd);
    return best;
  }

  // How far a point on the leaf is from its edge.
  rimDistance(lx, lz) {
    const R = this.leaf.rim;
    let best = Infinity;
    for (let i = 0, j = R.length - 1; i < R.length; j = i++) {
      const ax = R[j][0];
      const az = R[j][1];
      const tx = R[i][0] - ax;
      const tz = R[i][1] - az;
      const t = clamp(((lx - ax) * tx + (lz - az) * tz) / (tx * tx + tz * tz), 0, 1);
      best = Math.min(best, Math.hypot(lx - ax - tx * t, lz - az - tz * t));
    }
    return best;
  }

  // Plans: { type: 'loop' } wander round the middle of the leaf; { type: 'rim' } creep along
  // the edge; { type: 'goto', x, z }; { type: 'under', E, o, U } over the edge to the underside.
  setPlan(plan) {
    const w = this.walker;
    if (plan.type === 'loop' && plan.q === undefined) plan.q = Math.atan2((w.lz - 1) / 4, w.lx / 2.3) + 0.5;
    if (plan.type === 'rim' && plan.q === undefined) plan.q = this.nearestRim(w.lx, w.lz) + 0.01;
    if (plan.type === 'under') plan.stage = 0;
    this.plan = plan;
  }

  _planStep(h) {
    const w = this.walker;
    const plan = this.plan;
    if (plan.type === 'loop' || plan.type === 'rim') {
      const look = 0.3 + 0.55 * this.k;
      const inset = 0.8 * this.k + 0.02;
      let guard = 0;
      do {
        if (plan.type === 'loop') {
          _r4[0] = 2.3 * Math.cos(plan.q);
          _r4[1] = 1 + 4 * Math.sin(plan.q);
        } else {
          this.rimPoint(plan.q, inset, _r4);
          plan.ox = _r4[2];
          plan.oz = _r4[3];
        }
        if (Math.hypot(_r4[0] - w.lx, _r4[1] - w.lz) >= look) break;
        plan.q += plan.type === 'loop' ? 0.012 : 0.04;
      } while (guard++ < 600);
      this._seek(_r4[0], _r4[1], h);
    } else if (plan.type === 'goto' && !plan.done) {
      if (this._seek(plan.x, plan.z, h) < h * 1.5) plan.done = true;
    } else if (plan.type === 'under' && plan.stage < 3) {
      const { E, o, U } = plan;
      const dE = Math.hypot(w.lx - E[0], w.lz - E[1]);
      w.off = RHO * smooth(1 - dE / 0.8);
      if (plan.stage === 0) {
        if (this._seek(E[0] - o[0] * 1.6, E[1] - o[1] * 1.6, h) < 0.3) plan.stage = 1;
      } else if (plan.stage === 1) {
        this._seek(E[0] + o[0] * 0.7, E[1] + o[1] * 0.7, h);
        if ((w.lx - E[0]) * o[0] + (w.lz - E[1]) * o[1] >= -h) {
          // Round the edge: swing out, over, and back in underneath.
          this.leaf.toWorld(E[0], E[1], _a);
          this.leaf.normal(E[0], E[1], _b);
          this.leaf.dirToWorld(o[0], o[1], _c);
          _c.addScaledVector(_b, -_c.dot(_b)).normalize();
          for (let th = 0; th <= Math.PI + 1e-6; th += Math.PI / 24) {
            _n.copy(_c).multiplyScalar(Math.sin(th)).addScaledVector(_b, Math.cos(th));
            _p.copy(_a).addScaledVector(_n, RHO);
            this.trail.push(_p, _n);
          }
          w.lx = E[0];
          w.lz = E[1];
          w.side = -1;
          w.off = RHO;
          w.psi = Math.atan2(-o[0], -o[1]);
          plan.stage = 2;
        }
      } else if (this._seek(U[0], U[1], h) < h * 1.5) {
        plan.stage = 3;
        plan.done = true;
      }
    } else {
      // Nothing left to steer toward: carry straight on.
      if (plan.type === 'under') w.off = RHO * smooth(1 - Math.hypot(w.lx - plan.E[0], w.lz - plan.E[1]) / 0.8);
      w.lx += Math.sin(w.psi) * h;
      w.lz += Math.cos(w.psi) * h;
      this._emit();
    }
  }

  // Put a caterpillar on the leaf at (lx, lz), facing psi, with its body laid out behind it.
  spawnAt(lx, lz, psi) {
    const w = this.walker;
    this.trail.clear();
    Object.assign(w, { psi, side: 1, off: 0 });
    const len = CAT_LEN * this.k * 1.3 + 0.1;
    for (let i = 0; i <= 60; i++) {
      w.lx = lx - Math.sin(psi) * len * (1 - i / 60);
      w.lz = lz - Math.cos(psi) * len * (1 - i / 60);
      this._emit();
    }
    this._reset();
  }

  // Start inside an egg: the trail leads up out of the top, over the lip and down to the leaf.
  // base: where the egg stands; N: the leaf's normal there; g: which way to climb out.
  spawnHatch(base, N, g, h, r) {
    this.trail.clear();
    const step = 0.004;
    const top = h * 0.74;
    const lip = r * 0.5;
    _e.copy(g).negate();
    for (let y = -0.2; y < top; y += step) this.trail.push(_p.copy(base).addScaledVector(N, y).addScaledVector(g, r * 0.12), _e);
    const sTop = this.trail.end;
    _a.copy(base).addScaledVector(N, top).addScaledVector(g, r * 0.12);
    for (let al = 0; al <= Math.PI; al += 0.12) {
      _n.copy(g).multiplyScalar(-Math.cos(al)).addScaledVector(N, Math.sin(al));
      this.trail.push(_p.copy(_a).addScaledVector(g, lip * (1 - Math.cos(al))).addScaledVector(N, lip * Math.sin(al)), _n);
    }
    const out = r * 0.12 + lip * 2;
    const corner = 0.04;
    for (let y = top - step; y > corner; y -= step) this.trail.push(_p.copy(base).addScaledVector(N, y).addScaledVector(g, out), g);
    _a.copy(base).addScaledVector(g, out + corner).addScaledVector(N, corner);
    for (let be = 0; be <= Math.PI / 2; be += 0.12) {
      _n.copy(g).multiplyScalar(Math.cos(be)).addScaledVector(N, Math.sin(be));
      this.trail.push(_p.copy(_a).addScaledVector(_n, -corner), _n);
    }
    _p.copy(base).addScaledVector(g, out + corner);
    const w = this.walker;
    this.leaf.toLocal(_p.x, _p.z, _l2);
    w.lx = _l2[0];
    w.lz = _l2[1];
    this.leaf.dirToLocal(g.x, g.z, _l2);
    w.psi = Math.atan2(_l2[0], _l2[1]);
    w.side = 1;
    w.off = 0;
    this._reset(sTop);
  }

  _reset(frontS = this.trail.end) {
    this.frontS = frontS;
    this.c = REST;
    this.walking = false;
    this.stopAt = Infinity;
    this.plan = { type: 'still' };
    this.hang = null;
    this.shrink = 1;
    this.dropY = 0;
    this.sweep = this.sweepExtra = this.nod = 0;
    this.eating = false;
    this.shedMesh.visible = false;
    this.lastBite.set(1e9, 0, 0);
  }

  // Take exactly n more strides, then stop with every foot planted.
  walkCycles(n) {
    this.walking = true;
    this.stopAt = Math.floor(this.c - REST + 1e-6) + n + REST;
  }

  get atRest() {
    return !this.walking && this.c - Math.floor(this.c) >= REST - 1e-6;
  }

  // ───────────────────────────── every frame ─────────────────────────────

  _hangPoint(q, len, outC, outN) {
    const hg = this.hang;
    const straight = 0.56 * len;
    outC.copy(hg.P).addScaledVector(hg.dir, 0.05 * this.k);
    if (hg.curl < 0.03 || q <= straight) {
      outC.addScaledVector(hg.dir, q);
      outN.copy(hg.dorsal);
      return;
    }
    const rho = (len - straight) / (hg.curl * 0.9 * Math.PI);
    const al = (q - straight) / rho;
    outN.copy(hg.fwd).multiplyScalar(-Math.cos(al)).addScaledVector(hg.dir, Math.sin(al));
    outC.addScaledVector(hg.dir, straight).addScaledVector(hg.fwd, rho).addScaledVector(outN, rho);
  }

  // The body's centre, facing and thickness x segments from the tail (into fC, fT, fN, fB, fR).
  _frameAt(x) {
    const f = clamp(x * RPS, 0, RINGS - 1.001);
    const i = Math.floor(f);
    const t = f - i;
    this.fC.lerpVectors(this.centers[i], this.centers[i + 1], t);
    this.fT.lerpVectors(this.tangents[i], this.tangents[i + 1], t).normalize();
    this.fN.lerpVectors(this.normals[i], this.normals[i + 1], t).normalize();
    this.fB.crossVectors(this.fT, this.fN).normalize();
    this.fR = lerp(this.radii[i], this.radii[i + 1], t);
    this.fW = lerp(this.hangW[i], this.hangW[i + 1], t);
  }

  update(dt, realDt = dt) {
    if (!this.root.visible) return;
    const k = this.k;
    const kr = k * plump(k);
    const ell = SEG_LEN * k;
    const stride = STRIDE * k;

    // ── The gait clock.
    const cOld = this.c;
    if (this.walking) {
      this.c += this.rate * dt;
      if (this.c >= this.stopAt) {
        this.c = this.stopAt;
        this.walking = false;
        this.stopAt = Infinity;
      }
    } else {
      const f = this.c - Math.floor(this.c);
      if (f < REST) this.c = Math.min(this.c + Math.max(1.5, this.rate) * dt, Math.floor(this.c) + REST);
    }
    this.frontS += stride * (wave(this.c - PH * SEG) - wave(cOld - PH * SEG));
    let guard = 0;
    const h = Math.max(0.003, 0.03 * k);
    while (this.trail.end < this.frontS + 0.01 && guard++ < 500) this._planStep(h);

    // ── Where each segment boundary is along the trail.
    for (let j = 0; j <= SEG; j++) this.nodeW[j] = wave(this.c - PH * j);
    for (let j = 0; j <= SEG; j++) this.nodeS[j] = this.frontS - (SEG - j) * ell + stride * (this.nodeW[j] - this.nodeW[SEG]);
    for (let j = 0; j < SEG; j++) this.comp[j] = 1 - (this.nodeS[j + 1] - this.nodeS[j]) / ell;
    const tailS = this.nodeS[0];
    this.trail.prune(tailS - 1);

    // ── Rings of the body.
    const hg = this.hang;
    const squeeze = this.shrink;
    const fat = 1 + 0.9 * (1 - squeeze);
    const bodyLen = SEG * ell * squeeze;
    for (let i = 0; i < RINGS; i++) {
      const x = i / RPS;
      const j = Math.min(SEG - 1, Math.floor(x));
      const f = x - j;
      const c0 = 0.5 * (this.comp[Math.max(0, j - 1)] + this.comp[j]);
      const c1 = 0.5 * (this.comp[j] + this.comp[Math.min(SEG - 1, j + 1)]);
      const cmp = lerp(c0, c1, f);
      const s = tailS + (lerp(this.nodeS[j], this.nodeS[j + 1], f) - tailS) * squeeze;
      const r = kr * RADIUS * this.prof[i] * (1 + 0.45 * cmp) * fat;
      const C = this.centers[i];
      const N = this.normals[i];
      this.trail.at(s, C, N);
      C.addScaledVector(N, r + GAP * k + 0.7 * ell * Math.max(cmp, -0.15));
      let w = 0;
      if (hg) {
        w = smooth((hg.peel * 1.35 - (1 - x / SEG)) / 0.35);
        if (w > 0) {
          this._hangPoint((x / SEG) * bodyLen, bodyLen, _a, _b);
          C.lerp(_a, w);
          N.lerp(_b, w).normalize();
        }
      }
      this.hangW[i] = w;
      this.radii[i] = r;
    }

    // ── Swing the front end sideways (looking about, or sweeping the jaws across a leaf).
    const sweep = this.sweep + this.sweepExtra;
    const ip = Math.round(BEND_X * RPS);
    _a.subVectors(this.centers[ip + 1], this.centers[ip - 1]).normalize();
    _b.crossVectors(_a, this.normals[ip]).normalize();
    if (Math.abs(sweep) > 1e-3) {
      const lq = (SEG - BEND_X) * ell * squeeze;
      const kappa = sweep / lq;
      for (let i = ip + 1; i < RINGS; i++) {
        const q = (i / RPS - BEND_X) * ell * squeeze;
        this.centers[i].addScaledVector(_b, (1 - Math.cos(kappa * q)) / kappa).addScaledVector(_a, Math.sin(kappa * q) / kappa - q);
      }
    }
    if (this.dropY) for (const C of this.centers) C.y -= this.dropY;

    for (let i = 0; i < RINGS; i++) {
      const T = this.tangents[i];
      T.subVectors(this.centers[Math.min(RINGS - 1, i + 1)], this.centers[Math.max(0, i - 1)]).normalize();
      const N = this.normals[i];
      N.addScaledVector(T, -N.dot(T));
      if (N.lengthSq() < 1e-8) N.copy(i ? this.normals[i - 1] : UP);
      N.normalize();
      this.binormals[i].crossVectors(T, N);
    }
    this.tube.set(this.centers, this.radii, null, this.normals);

    this._frameAt(7.5);
    this.focus.copy(this.fC);
    if (Math.hypot(this.fT.x, this.fT.z) > 0.3) this.yaw = Math.atan2(this.fT.x, this.fT.z);
    this.bounds.center.copy(this.fC);
    this.bounds.radius = 3.4 * k + 0.4;

    // ── Head.
    this.headShown = damp(this.headShown, INSTAR_HEAD[this.instar - 1], 9, realDt);
    const hs = this.headShown * (0.55 + 0.45 * squeeze);
    const last = RINGS - 1;
    const T = this.tangents[last];
    const N = this.normals[last];
    _c.crossVectors(N, T);
    _m.makeBasis(_c, N, T);
    this.head.quaternion.setFromRotationMatrix(_m);
    this.head.quaternion.multiply(_q.setFromEuler(_eu.set(this.nod, -0.3 * sweep, 0, 'YXZ')));
    this.head.position.copy(this.centers[last]).addScaledVector(T, HEAD_R * hs * 0.55);
    this.head.scale.setScalar(hs);
    this.jaws[0].rotation.y = -0.5 * this.jaw;
    this.jaws[1].rotation.y = 0.5 * this.jaw;
    this.head.updateMatrixWorld(true);
    this.mouth.set(0, -0.2, 0.17).applyMatrix4(this.head.matrixWorld);

    // ── Eating: sweep the jaws along an arc, cutting as they come back toward the body.
    let target = 0;
    let nodTo = 0;
    if (this.eating) {
      this.eatT += dt;
      const ph = (this.eatT / 1.5) % 1;
      const cutting = ph < 0.72;
      if (this.eating === 'leaf') {
        if (this.plan.type === 'rim' && this.plan.ox !== undefined) {
          this.leaf.dirToWorld(this.plan.ox, this.plan.oz, _d);
          this.rimSide = _d.dot(_b) > 0 ? 1 : -1;
        }
        target = this.rimSide * (cutting ? lerp(0.85, 1.35, smooth(ph / 0.72)) : lerp(1.35, 0.85, smooth((ph - 0.72) / 0.28)));
        nodTo = cutting ? 0.3 : -0.05;
        if (cutting && this.walker.side > 0 && this.onBite && !this.hang) this._bite();
      } else {
        target = 0.35 * Math.sin(this.eatT * 2.6);
        nodTo = 0.35 + 0.15 * Math.sin(this.eatT * 5.2);
      }
      this.jaw = cutting ? 0.5 + 0.5 * Math.sin(this.eatT * 34) : 0.25;
    } else {
      this.jaw = damp(this.jaw, 0.1, 6, dt);
      if (this.walking && !hg) target = 0.16 * Math.sin(this.c * 2.1);
    }
    this.sweep = damp(this.sweep, target, 10, dt);
    this.nod = damp(this.nod, nodTo, 10, dt);

    this._updateLegs(k, kr, ell);
    this._updateExtras(kr, realDt);
    if (this.xray) this._updateOrgans(kr, dt);
    this._updateAnchors();

    if (this.shedMesh.visible) {
      this.shedLife -= dt / 3.5;
      this.shedMat.opacity = 0.7 * clamp(this.shedLife * 2, 0, 1);
      if (this.shedLife <= 0) this.shedMesh.visible = false;
    }
    this.updateHighlight(realDt);
    const on = this.highlight === 'skin' || this.highlight === 'chead';
    this.ghost.uniforms.base.value = this.highlight === 'skin' ? 0.2 : 0.09;
    this.ghost.uniforms.color.value.set(this.highlight === 'skin' ? '#b9630a' : '#27465f');
    this.ghostHead.uniforms.base.value = this.highlight === 'chead' ? 0.2 : 0.09;
    this.ghostHead.uniforms.color.value.set(this.highlight === 'chead' ? '#b9630a' : '#27465f');
    return on;
  }

  _bite() {
    const m = this.mouth;
    this.leaf.toLocal(m.x, m.z, _l2);
    if (!this.leaf.inside(_l2[0], _l2[1])) return;
    // Only the strip along the edge gets eaten, so the leaf ends up scalloped, not full of holes.
    if (this.rimDistance(_l2[0], _l2[1]) > 0.5 * this.k + 0.1) return;
    const r = 0.2 * this.headShown + 0.006;
    if (m.distanceTo(this.lastBite) < r * 0.45) return;
    this.lastBite.copy(m);
    this.onBite(_l2[0], _l2[1], r);
  }

  _updateLegs(k, kr, ell) {
    const shed = this.shrink < 0.97;
    for (const leg of this.legs) {
      this._frameAt(leg.x);
      const { fC, fT, fN, fB, fR } = this;
      const s = leg.side;
      const step = this.walking ? Math.sin(this.c * TAU + leg.x * 2 + (s > 0 ? 0 : 2)) : 0;
      _a.copy(fC).addScaledVector(fN, -Math.cos(0.75) * fR * 0.95).addScaledVector(fB, s * Math.sin(0.75) * fR * 0.95);
      if (this.fW > 0.5 || shed) {
        _c.copy(_a).addScaledVector(fN, -0.14 * kr).addScaledVector(fT, 0.1 * kr);
      } else {
        _c.copy(fC).addScaledVector(fN, -(fR + GAP * k * 0.9 - 0.03 * kr * Math.max(0, step))).addScaledVector(fB, s * fR * 0.62).addScaledVector(fT, 0.06 * kr * step);
      }
      leg.knee.lerpVectors(_a, _c, 0.5).addScaledVector(fB, s * 0.07 * kr);
      setSeg(leg.upper, _a, leg.knee, 0.05 * kr);
      setSeg(leg.lower, leg.knee, _c, 0.034 * kr);
      leg.upper.visible = leg.lower.visible = !shed;
    }
    for (const p of this.prolegs) {
      this._frameAt(p.x);
      const { fC, fT, fN, fB, fR } = this;
      const s = p.side;
      const j = Math.floor(p.x);
      const ph = (this.c - PH * j) % 1;
      let lift = ph < SW ? Math.sin((Math.PI * ph) / SW) : 0;
      const rear = p.x < 1;
      if (this.fW > 0.3 && !rear) lift = Math.max(lift, this.fW);
      _a.copy(fC).addScaledVector(fN, -Math.cos(0.6) * fR * 0.9).addScaledVector(fB, s * Math.sin(0.6) * fR * 0.9);
      _c.copy(fC).addScaledVector(fN, -(fR + GAP * k)).addScaledVector(fB, s * fR * (rear ? 0.4 : 0.55));
      if (rear) _c.addScaledVector(fT, -0.1 * kr);
      p.tip.lerpVectors(_c, _a, 0.55 * lift);
      setSeg(p.mesh, _a, p.tip, 0.105 * kr * (rear ? 0.85 : 1));
      p.mesh.visible = !shed;
    }
  }

  _updateExtras(kr, realDt) {
    let n = 0;
    for (const x of SPIRACLE_X) {
      this._frameAt(x);
      for (const s of [1, -1]) {
        _a.copy(this.fN).multiplyScalar(Math.cos(1.78)).addScaledVector(this.fB, s * Math.sin(1.78));
        _c.crossVectors(_a, this.fT);
        _m.makeBasis(this.fT, _c, _a);
        _q.setFromRotationMatrix(_m);
        _p.copy(this.fC).addScaledVector(_a, this.fR * 0.985);
        _m.compose(_p, _q, _d.set(0.03 * kr, 0.05 * kr, 0.012 * kr));
        this.spiracles.setMatrixAt(n++, _m);
      }
    }
    this.spiracles.instanceMatrix.needsUpdate = true;
    this.spiracles.visible = this.shrink > 0.97;

    const y = this.y;
    if (y.filaments) {
      for (const f of this.filaments) {
        this._frameAt(f.x);
        const wag = 0.18 * Math.sin(this.clock * 3.1 + f.x) + (this.walking ? 0.2 * Math.sin(this.c * TAU + f.x) : 0);
        const limp = this.fW;
        _a.copy(this.fN).multiplyScalar(Math.cos(0.45)).addScaledVector(this.fB, f.side * Math.sin(0.45));
        _p.copy(this.fC).addScaledVector(_a, this.fR * 0.9);
        _a.addScaledVector(this.fT, f.fwd * (0.55 + wag)).normalize();
        if (limp > 0) _a.lerp(_e.set(0, -1, 0), limp * 0.8).normalize();
        f.mesh.position.copy(_p);
        // The whip's own curve leans along its local z, which should point fore or aft.
        _c.crossVectors(_a, _b.copy(this.fT).multiplyScalar(f.fwd)).normalize();
        _d.crossVectors(_c, _a);
        _m.makeBasis(_c, _a, _d);
        f.mesh.quaternion.setFromRotationMatrix(_m);
        f.mesh.scale.set(kr, kr * f.len, kr);
        f.mesh.visible = this.shrink > 0.97 && this.instar > 1;
      }
    }
    if (y.spines && this.spines.visible) {
      const sp = y.spines;
      let m = 0;
      for (let seg = 0; seg < SEG; seg++) {
        this._frameAt(seg + 0.5);
        const small = seg === 0 ? 0.5 : 1;
        for (const a of sp.a) {
          for (const s of [1, -1]) {
            const ang = a * Math.PI;
            _a.copy(this.fN).multiplyScalar(Math.cos(ang)).addScaledVector(this.fB, s * Math.sin(ang));
            _p.copy(this.fC).addScaledVector(_a, this.fR * 0.96);
            _a.addScaledVector(this.fT, sp.fan * Math.sin(seg * 3.7 + a * 9 + s)).normalize();
            _q.setFromUnitVectors(UP, _a);
            const big = this.instar > 1 ? 1 : 0.35;
            _m.compose(_p, _q, _d.set(sp.thick * kr, sp.len * kr * small * big, sp.thick * kr));
            this.spines.setMatrixAt(m++, _m);
          }
        }
      }
      this.spines.instanceMatrix.needsUpdate = true;
    }
    if (y.special.at) {
      this._frameAt(y.special.at[0]);
      const ang = y.special.at[1] * Math.PI;
      _a.copy(this.fN).multiplyScalar(Math.cos(ang)).addScaledVector(this.fB, Math.sin(ang));
      this.markProxy.position.copy(this.fC).addScaledVector(_a, this.fR * 0.8);
      this.markProxy.scale.setScalar(0.45 * kr);
    }
  }

  _updateOrgans(kr, dt) {
    this.heartT += dt * 5.5;
    for (const o of this.organs) {
      for (let j = 0; j < o.count; j++) {
        const i = o.i0 + j;
        const v = o.fn(i / RPS, this.heartT);
        const r = this.radii[i];
        o.pts[j].copy(this.centers[i]).addScaledVector(this.normals[i], v[0] * r).addScaledVector(this.binormals[i], v[1] * r);
        o.rad[j] = v[2] * r;
      }
      o.tube.set(o.pts, o.rad, UP);
    }
    for (let seg = 0; seg < SEG; seg++) {
      this._frameAt(seg + 0.5);
      const g = (seg === 12 ? 0.075 : 0.055) * kr;
      _m.compose(_p.copy(this.fC).addScaledVector(this.fN, -0.8 * this.fR), _q.identity(), _d.set(g, g * 0.8, g));
      this.ganglia.setMatrixAt(seg, _m);
    }
    this.ganglia.instanceMatrix.needsUpdate = true;
    for (const b of this.buds) {
      this._frameAt(b.x);
      _a.copy(this.fN).multiplyScalar(0.3).addScaledVector(this.fB, b.s * 0.62);
      b.mesh.position.copy(this.fC).addScaledVector(_a, this.fR);
      _m.makeBasis(this.fT, this.fN, this.fB);
      b.mesh.quaternion.setFromRotationMatrix(_m);
      b.mesh.scale.set(0.2 * kr, 0.13 * kr, 0.05 * kr);
    }
  }

  _updateAnchors() {
    const P = this.parts;
    this._frameAt(6);
    P.skin.anchor.position.copy(this.fC).addScaledVector(this.fN, this.fR);
    P.tlegs.anchor.position.copy(this.legs[2].knee);
    P.prolegs.anchor.position.copy(this.prolegs[4].tip);
    this._frameAt(6.5);
    P.cspir.anchor.position.copy(this.fC).addScaledVector(this.fB, this.fR);
    const y = this.y;
    if (y.filaments) {
      const f = this.filaments[0];
      P.cspecial.anchor.position.set(0, 1, 0.3).applyMatrix4(f.mesh.matrixWorld.compose(f.mesh.position, f.mesh.quaternion, f.mesh.scale));
    } else if (y.special.at) {
      this._frameAt(y.special.at[0]);
      const ang = y.special.at[1] * Math.PI;
      P.cspecial.anchor.position.copy(this.fC).addScaledVector(this.fN, Math.cos(ang) * this.fR).addScaledVector(this.fB, Math.sin(ang) * this.fR);
    } else {
      this._frameAt(7.5);
      P.cspecial.anchor.position.copy(this.fC).addScaledVector(this.fN, this.fR + (y.spines ? y.spines.len * this.k : 0));
    }
    for (const id of ['cgut', 'cheart', 'csilk', 'ctrachea', 'cnerve', 'cbuds']) {
      const a = P[id].anchor;
      const [x, o] = a.userData.at;
      this._frameAt(x);
      a.position.copy(this.fC).addScaledVector(this.fN, o[0] * this.fR).addScaledVector(this.fB, o[1] * this.fR);
    }
  }

  // Where the tail end is resting (a point on the surface, and the way the surface faces).
  trailAt(s, outP, outN) {
    this.trail.at(s, outP, outN);
  }
}
