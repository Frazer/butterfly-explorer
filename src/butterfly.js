// The butterfly model: body, head, legs, proboscis, antennae and four flexible wings.
// Body space: +Z points toward the head, +Y is up, one unit is about a centimetre.
// The origin sits where the thorax meets the abdomen (close to the centre of mass).

import * as THREE from 'three';
import { WingArt, Painter } from './wingart.js';
import { Tube, tubeGeo, blob, V } from './geo.js';
import { buildOrgans } from './anatomy.js';
import { BODY, abRadius } from './bodyspec.js';

const TEX = 1024;
const GRID = 22;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;

function rng(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

function ghostMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      color: { value: new THREE.Color('#27465f') },
      base: { value: 0.09 },
      rim: { value: 0.8 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform float base;
      uniform float rim;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.8);
        gl_FragColor = vec4(color, base + rim * f);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
  });
}

const HIGHLIGHT = new THREE.Color('#ffb224');
const segGeo = new THREE.CylinderGeometry(0.72, 1, 1, 7, 1);
segGeo.translate(0, 0.5, 0);
const proxyGeo = new THREE.CylinderGeometry(3.2, 3.2, 1, 6, 1);
proxyGeo.translate(0, 0.5, 0);
const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _d = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();

function setSeg(mesh, a, b, r) {
  _d.subVectors(b, a);
  const len = _d.length() || 1e-4;
  mesh.position.copy(a);
  mesh.quaternion.setFromUnitVectors(UP, _d.divideScalar(len));
  mesh.scale.set(r, len, r);
}

export class Butterfly {
  constructor(renderer) {
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.parts = {};
    this.pickables = [];
    this.xray = false;
    this.highlight = null;
    this.maxAniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 4;
    this.time = 0;

    this._buildBody();
    this._buildHead();
    this._buildLegs();
    this._buildWings();
    this.organs = buildOrgans(this);
    this.organs.group.forEach((g) => (g.visible = false));
  }

  addPart(id, meshes, anchorParent, anchorPos, mats, inside = false) {
    const anchor = new THREE.Object3D();
    anchor.position.set(anchorPos[0], anchorPos[1], anchorPos[2]);
    anchorParent.add(anchor);
    for (const m of meshes) {
      m.userData.part = id;
      this.pickables.push(m);
    }
    for (const m of mats) {
      if (m.isShaderMaterial) continue;
      m.userData.baseEmissive = m.emissive.clone();
      m.userData.baseIntensity = m.emissiveIntensity;
    }
    this.parts[id] = { id, meshes, anchor, mats, inside };
    return this.parts[id];
  }

  // ───────────────────────────── body ─────────────────────────────

  _buildBody() {
    const shell = () => new THREE.MeshStandardMaterial({ color: '#15110f', roughness: 0.82 });
    this.mats = {
      thorax: shell(),
      head: shell(),
      abdomen: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, vertexColors: true }),
      eye: new THREE.MeshPhysicalMaterial({ color: '#22140c', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.15 }),
      leg: new THREE.MeshStandardMaterial({ color: '#1b1613', roughness: 0.6 }),
      antenna: new THREE.MeshStandardMaterial({ color: '#1b1613', roughness: 0.6 }),
      proboscis: new THREE.MeshStandardMaterial({ color: '#2a1c14', roughness: 0.45 }),
      hair: new THREE.MeshStandardMaterial({ color: '#2e2823', roughness: 1 }),
      dots: new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.9 }),
      spiracle: new THREE.MeshStandardMaterial({ color: '#0a0807', roughness: 0.5 }),
    };
    this.ghosts = { thorax: ghostMaterial(), head: ghostMaterial(), abdomen: ghostMaterial(), eye: ghostMaterial() };
    this.ghosts.eye.uniforms.rim.value = 0.4;

    const { thorax } = BODY;
    this.thorax = blob(thorax.c, thorax.r, this.mats.thorax);
    this.thorax.castShadow = true;
    this.body.add(this.thorax);
    this.addPart('thorax', [this.thorax], this.body, [0, 0.42, 0.45], [this.mats.thorax]);

    // Abdomen: a tapering, ridged tube that can swing at its base.
    this.abdomen = new THREE.Group();
    this.abdomen.position.set(...BODY.abPivot);
    this.body.add(this.abdomen);
    const rings = 72;
    const radial = 24;
    const tube = new Tube(rings, radial);
    const pts = [];
    for (let i = 0; i < rings; i++) pts.push(V(0, 0, (-i / (rings - 1)) * BODY.abLen));
    const ridge = (d) => {
      const f = d / 0.235;
      const dist = Math.min(f - Math.floor(f), 1 - (f - Math.floor(f)));
      return 1 - 0.07 * Math.exp(-(dist * dist) / 0.006);
    };
    tube.set(pts, (t) => abRadius(t * BODY.abLen) * ridge(t * BODY.abLen), UP);
    tube.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(rings * (radial + 1) * 3), 3));
    tube.geometry.computeBoundingSphere();
    this.abTube = { rings, radial, ridge, geometry: tube.geometry };
    this.abMesh = new THREE.Mesh(tube.geometry, this.mats.abdomen);
    this.abMesh.castShadow = true;
    this.abdomen.add(this.abMesh);
    this.addPart('abdomen', [this.abMesh], this.abdomen, [0, 0.3, -0.9], [this.mats.abdomen]);

    // Fur. Butterflies are hairy, especially on the thorax.
    const hairGeo = new THREE.ConeGeometry(0.013, 1, 4, 1, true);
    hairGeo.translate(0, 0.5, 0);
    const rnd = rng(11);
    const place = (mesh, i, p, dir, len) => {
      _q.setFromUnitVectors(UP, dir.normalize());
      _m.compose(p, _q, _c.set(1, len, 1));
      mesh.setMatrixAt(i, _m);
    };
    const randDir = () => {
      const z = rnd() * 2 - 1;
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(1 - z * z);
      return _d.set(r * Math.cos(a), z, r * Math.sin(a));
    };
    const nThorax = 900;
    const nHead = 160;
    this.hair = new THREE.InstancedMesh(hairGeo, this.mats.hair, nThorax + nHead);
    let n = 0;
    while (n < nThorax) {
      const d = randDir();
      if (d.y < -0.55 && rnd() < 0.8) continue;
      _a.set(thorax.c[0] + thorax.r[0] * d.x, thorax.c[1] + thorax.r[1] * d.y, thorax.c[2] + thorax.r[2] * d.z);
      _b.set(d.x / thorax.r[0], d.y / thorax.r[1], d.z / thorax.r[2]).normalize();
      _b.z -= 0.75;
      place(this.hair, n++, _a, _b, 0.1 + rnd() * 0.16);
    }
    const { head } = BODY;
    while (n < nThorax + nHead) {
      const d = randDir();
      if (Math.abs(d.x) > 0.55 || d.y < -0.3) continue;
      _a.set(head.c[0] + head.r[0] * d.x, head.c[1] + head.r[1] * d.y, head.c[2] + head.r[2] * d.z);
      _b.set(d.x, d.y, d.z);
      _b.z -= 0.3;
      place(this.hair, n++, _a, _b, 0.05 + rnd() * 0.08);
    }
    this.hair.instanceMatrix.needsUpdate = true;
    this.body.add(this.hair);

    const nAb = 320;
    this.abHair = new THREE.InstancedMesh(hairGeo, this.mats.hair, nAb);
    for (let i = 0; i < nAb; i++) {
      const d = 0.03 + rnd() * rnd() * 1.1;
      const a = (rnd() * 2 - 1) * 2.4;
      const r = abRadius(d) * 0.97;
      _a.set(r * Math.sin(a), r * Math.cos(a), -d);
      _b.set(Math.sin(a), Math.cos(a), -1.1);
      place(this.abHair, i, _a, _b, 0.08 + rnd() * 0.12);
    }
    this.abHair.instanceMatrix.needsUpdate = true;
    this.abdomen.add(this.abHair);

    // Pale polka dots (monarchs have them on the head and thorax).
    const dotGeo = new THREE.SphereGeometry(1, 8, 6);
    const nDots = 44;
    this.dots = new THREE.InstancedMesh(dotGeo, this.mats.dots, nDots);
    const rd = rng(5);
    n = 0;
    const FWD = new THREE.Vector3(0, 0, 1);
    while (n < nDots) {
      const onHead = n >= 34;
      const src = onHead ? head : thorax;
      const z = rd() * 2 - 1;
      const a = rd() * Math.PI * 2;
      const r = Math.sqrt(1 - z * z);
      _d.set(r * Math.cos(a), z, r * Math.sin(a));
      if (!onHead && (Math.abs(_d.x) < 0.45 || _d.y > 0.6 || _d.y < -0.75)) continue;
      if (onHead && (Math.abs(_d.x) > 0.5 || _d.y < 0 || _d.z < -0.2)) continue;
      _a.set(src.c[0] + src.r[0] * _d.x * 1.005, src.c[1] + src.r[1] * _d.y * 1.005, src.c[2] + src.r[2] * _d.z * 1.005);
      _b.set(_d.x / src.r[0], _d.y / src.r[1], _d.z / src.r[2]).normalize();
      _q.setFromUnitVectors(FWD, _b);
      const s = onHead ? 0.026 : 0.034;
      _m.compose(_a, _q, _c.set(s, s, s * 0.35));
      this.dots.setMatrixAt(n++, _m);
    }
    this.dots.instanceMatrix.needsUpdate = true;
    this.body.add(this.dots);
  }

  _paintAbdomen(spec) {
    const { rings, radial, ridge, geometry } = this.abTube;
    const col = geometry.attributes.color;
    const base = new THREE.Color(spec.body.shell);
    const belly = base.clone().lerp(new THREE.Color('#8a7f70'), 0.18);
    const stripe = spec.body.stripe ? new THREE.Color(spec.body.stripe) : null;
    const c = new THREE.Color();
    let k = 0;
    for (let i = 0; i < rings; i++) {
      const d = (i / (rings - 1)) * BODY.abLen;
      const groove = (ridge(d) - 0.93) / 0.07;
      for (let j = 0; j <= radial; j++) {
        const a = (j / radial) * Math.PI * 2; // 0 = top of the back
        c.copy(base).lerp(belly, clamp(-Math.cos(a), 0, 1));
        if (stripe) {
          const side = Math.abs(Math.sin(a));
          const w = clamp((side - 0.72) / 0.15, 0, 1) * clamp((Math.cos(a) + 0.75) / 0.3, 0, 1);
          c.lerp(stripe, w * 0.95);
        }
        c.multiplyScalar(0.55 + 0.45 * clamp(groove, 0, 1));
        col.setXYZ(k++, c.r, c.g, c.b);
      }
    }
    col.needsUpdate = true;
  }

  // ───────────────────────────── head ─────────────────────────────

  _buildHead() {
    const { head } = BODY;
    this.head = blob(head.c, head.r, this.mats.head);
    this.head.castShadow = true;
    this.body.add(this.head);
    const neck = blob([0, 0, 1.03], [0.2, 0.19, 0.12], this.mats.head);
    this.body.add(neck);

    // Palps: two furry "moustache" pieces that cradle the coiled proboscis.
    const palpGeo = tubeGeo(
      [
        [0, 0, 0],
        [0, 0.03, 0.14],
        [0, 0.12, 0.26],
      ],
      (t) => 0.055 - 0.03 * t,
      { count: 10, radial: 7 },
    );
    const palps = [];
    for (const s of [-1, 1]) {
      const palp = new THREE.Mesh(palpGeo, this.mats.head);
      palp.position.set(s * 0.085, -0.13, 1.4);
      palp.rotation.y = s * 0.12;
      this.body.add(palp);
      palps.push(palp);
    }
    this.addPart('head', [this.head, neck, ...palps], this.body, [0, 0.33, 1.26], [this.mats.head]);

    this.eyes = [];
    for (const s of [-1, 1]) {
      const eye = blob([s * 0.2, 0.07, 1.31], [0.155, 0.2, 0.2], this.mats.eye);
      this.body.add(eye);
      this.eyes.push(eye);
    }
    this.addPart('eyes', this.eyes, this.body, [0.34, 0.1, 1.33], [this.mats.eye]);

    // Antennae: slender stalks ending in a club.
    this.antennae = [];
    const antMeshes = [];
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(s * 0.1, 0.25, 1.36);
      const path = [
        [0, 0, 0],
        [s * 0.04, 0.2, 0.28],
        [s * 0.11, 0.42, 0.7],
        [s * 0.2, 0.58, 1.15],
        [s * 0.27, 0.66, 1.5],
      ];
      const stalk = new THREE.Mesh(tubeGeo(path, (t) => 0.02 - 0.006 * t, { count: 20, radial: 6 }), this.mats.antenna);
      const club = blob(path[4], [0.042, 0.042, 0.14], this.mats.antenna);
      club.lookAt(path[4][0] + s * 0.07, path[4][1] + 0.08, path[4][2] + 0.35);
      const proxy = new THREE.Mesh(tubeGeo(path, 0.1, { count: 8, radial: 5 }), this.mats.antenna);
      proxy.visible = false;
      pivot.add(stalk, club, proxy);
      this.body.add(pivot);
      this.antennae.push(pivot);
      antMeshes.push(proxy, club);
    }
    this.addPart('antennae', antMeshes, this.antennae[1], [0.27, 0.72, 1.5], [this.mats.antenna]);

    // Proboscis: rebuilt whenever it coils or uncoils.
    this.probTube = new Tube(46, 6);
    this.probPts = Array.from({ length: 46 }, () => new THREE.Vector3());
    this.probMesh = new THREE.Mesh(this.probTube.geometry, this.mats.proboscis);
    this.probMesh.frustumCulled = false;
    this.body.add(this.probMesh);
    this.probProxy = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), this.mats.proboscis);
    this.probProxy.visible = false;
    this.body.add(this.probProxy);
    this.probAnchor = new THREE.Object3D();
    this.body.add(this.probAnchor);
    this.addPart('proboscis', [this.probProxy], this.probAnchor, [0, 0, 0], [this.mats.proboscis]);
    this._coil = -1;
    this._setProboscis(1, 0);
  }

  // coil: 1 = rolled up tight, 0 = fully extended to drink. probe: -1..1 small dabbing motion.
  _setProboscis(coil, probe) {
    if (Math.abs(coil - this._coil) < 1e-4 && Math.abs(probe - (this._probe || 0)) < 1e-4) return;
    this._coil = coil;
    this._probe = probe;
    const L = BODY.probLen;
    const pts = this.probPts;
    const n = pts.length;
    const ds = L / (n - 1);
    let psi = lerp(-0.42 + 0.07 * probe, -0.5, coil);
    let y = BODY.mouth[1];
    let z = BODY.mouth[2];
    const kneeAt = 0.55 * L;
    const sigma = 0.09 * L;
    const kneeTurn = -(0.95 + 0.14 * probe);
    for (let i = 0; i < n; i++) {
      pts[i].set(0, y, z);
      const s = (i + 0.5) * ds;
      const kCoil = -(5 + (15 * s) / L);
      const kExt = (kneeTurn / (sigma * 2.5066)) * Math.exp(-((s - kneeAt) ** 2) / (2 * sigma * sigma));
      psi += lerp(kExt, kCoil, coil) * ds;
      y += Math.sin(psi) * ds;
      z += Math.cos(psi) * ds;
    }
    this.probTube.set(pts, (t) => lerp(0.03, 0.013, t), _a.set(1, 0, 0));
    const mid = pts[Math.round(n * (coil > 0.5 ? 0.25 : 0.5))];
    this.probProxy.position.copy(mid);
    this.probProxy.scale.setScalar(coil > 0.5 ? 0.8 : 1.6);
    this.probAnchor.position.copy(mid);
  }

  // ───────────────────────────── legs ─────────────────────────────

  _buildLegs() {
    this.legs = [];
    const meshes = [];
    const hipZ = [0.78, 0.48, 0.18];
    for (let pair = 0; pair < 3; pair++) {
      for (const side of [1, -1]) {
        const leg = {
          side,
          pair,
          hip: V(side * 0.16, -0.3, hipZ[pair]),
          femur: [0.7, 0.75, 0.8][pair],
          tibia: [0.8, 0.9, 1.05][pair],
          tarsus: [0.32, 0.34, 0.36][pair],
          pole: V(side * 0.5, 1, [0.3, 0, -0.3][pair]),
          poleTuck: V(side * 0.7, -1, [0.4, 0.1, -0.5][pair]),
          knee: V(),
          ankle: V(),
          foot: V(),
          segs: [],
        };
        for (let s = 0; s < 3; s++) {
          const seg = new THREE.Mesh(segGeo, this.mats.leg);
          seg.castShadow = true;
          const proxy = new THREE.Mesh(proxyGeo, this.mats.leg);
          proxy.visible = false;
          seg.add(proxy);
          this.body.add(seg);
          leg.segs.push(seg);
          meshes.push(proxy);
        }
        leg.coxa = blob([leg.hip.x, leg.hip.y + 0.03, leg.hip.z], [0.075, 0.075, 0.09], this.mats.leg);
        this.body.add(leg.coxa);
        this.legs.push(leg);
      }
    }
    this.addPart('legs', meshes, this.body, [0.75, -0.25, 0.5], [this.mats.leg]);
    this.legAnchor = this.parts.legs.anchor;
  }

  _updateLeg(leg, foot, tuck) {
    const small = this.reducedFront && leg.pair === 0;
    const k = small ? 0.3 : 1;
    const H = leg.hip;
    const F = leg.foot.copy(foot);
    // The ankle sits a little above and inside the toe.
    _a.subVectors(H, F);
    _a.y = 0;
    const hl = _a.length();
    if (hl > 1e-3) _a.divideScalar(hl);
    else _a.set(0, 0, 1);
    _a.multiplyScalar(0.85).y = 0.38;
    _a.normalize();
    const A = leg.ankle.copy(F).addScaledVector(_a, leg.tarsus * k);
    // Two-bone IK from hip to ankle.
    const fa = leg.femur * k;
    const tb = leg.tibia * k;
    _b.subVectors(A, H);
    let dist = _b.length();
    _b.divideScalar(dist || 1);
    dist = clamp(dist, Math.abs(fa - tb) + 0.02, fa + tb - 0.01);
    A.copy(H).addScaledVector(_b, dist);
    const cosA = clamp((fa * fa + dist * dist - tb * tb) / (2 * fa * dist), -1, 1);
    const sinA = Math.sqrt(1 - cosA * cosA);
    _c.copy(leg.pole).lerp(leg.poleTuck, tuck);
    _c.addScaledVector(_b, -_c.dot(_b)).normalize();
    leg.knee.copy(H).addScaledVector(_b, fa * cosA).addScaledVector(_c, fa * sinA);
    setSeg(leg.segs[0], H, leg.knee, 0.045 * (small ? 0.6 : 1));
    setSeg(leg.segs[1], leg.knee, A, 0.033 * (small ? 0.6 : 1));
    setSeg(leg.segs[2], A, F, 0.022 * (small ? 0.6 : 1));
  }

  // ───────────────────────────── wings ─────────────────────────────

  _buildWings() {
    const makeTex = (canvas, color) => {
      const t = new THREE.CanvasTexture(canvas);
      if (color) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = Math.min(8, this.maxAniso);
      return t;
    };
    const makeGeo = () => {
      const n = GRID + 1;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * n * 3), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * n * 3), 3));
      const uv = new Float32Array(n * n * 2);
      const idx = [];
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          uv[(j * n + i) * 2] = i / GRID;
          uv[(j * n + i) * 2 + 1] = j / GRID;
          if (i < GRID && j < GRID) {
            const a = j * n + i;
            const b = a + 1;
            const c = a + n;
            const d = c + 1;
            idx.push(a, c, b, b, c, d);
          }
        }
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(2.5, 0, -1), 9);
      return g;
    };

    this.wings = {};
    for (const key of ['fore', 'hind']) {
      const top = new Painter(TEX, true);
      const under = new Painter(TEX, false);
      const alphaTex = makeTex(top.a, false);
      const w = {
        key,
        top,
        under,
        geo: makeGeo(),
        base: new Float32Array((GRID + 1) * (GRID + 1) * 2),
        texTop: makeTex(top.c, true),
        texUnder: makeTex(under.c, true),
        alphaTex,
      };
      const mat = (map, side) =>
        new THREE.MeshStandardMaterial({
          map,
          alphaMap: alphaTex,
          alphaTest: 0.5,
          side,
          roughness: 0.75,
          emissive: '#ffffff',
          emissiveMap: map,
          emissiveIntensity: 0.05,
        });
      w.matTop = mat(w.texTop, THREE.FrontSide);
      w.matUnder = mat(w.texUnder, THREE.BackSide);
      w.depthMat = new THREE.MeshDepthMaterial({
        depthPacking: THREE.RGBADepthPacking,
        alphaMap: alphaTex,
        alphaTest: 0.5,
        side: THREE.DoubleSide,
      });
      this.wings[key] = w;
    }

    this.wingSides = [];
    const wingMeshes = [];
    for (const side of [1, -1]) {
      const mirror = new THREE.Group();
      mirror.scale.x = side;
      const frame = new THREE.Group();
      frame.position.set(...BODY.foreBase);
      const twist = new THREE.Group();
      frame.add(twist);
      mirror.add(frame);
      this.body.add(mirror);
      for (const key of ['hind', 'fore']) {
        const w = this.wings[key];
        const top = new THREE.Mesh(w.geo, w.matTop);
        const under = new THREE.Mesh(w.geo, w.matUnder);
        top.castShadow = true;
        top.customDepthMaterial = w.depthMat;
        top.userData.wing = under.userData.wing = key;
        top.frustumCulled = under.frustumCulled = false;
        twist.add(top, under);
        wingMeshes.push(top, under);
      }
      this.wingSides.push({ frame, twist });
    }
    const wm = this.wings;
    const wingMats = [wm.fore.matTop, wm.fore.matUnder, wm.hind.matTop, wm.hind.matUnder];
    this.wingAnchor = new THREE.Object3D();
    this.wingSides[0].twist.add(this.wingAnchor);
    this.addPart('wings', wingMeshes, this.wingAnchor, [0, 0, 0], wingMats);
  }

  setSpecies(spec) {
    this.spec = spec;
    for (const key of ['fore', 'hind']) {
      const w = this.wings[key];
      const art = (w.art = new WingArt(spec[key]));
      w.top.begin(art);
      spec.paint[key + 'Top'](w.top);
      w.under.begin(art);
      spec.paint[key + 'Under'](w.under);
      w.texTop.needsUpdate = w.texUnder.needsUpdate = w.alphaTex.needsUpdate = true;
      const n = GRID + 1;
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          w.base[(j * n + i) * 2] = art.min[0] + (i / GRID) * art.side;
          w.base[(j * n + i) * 2 + 1] = art.min[1] + (j / GRID) * art.side;
        }
      }
      w.matTop.roughness = spec.wing.rough;
      w.matTop.metalness = spec.wing.metal;
      w.matTop.userData.baseIntensity = w.matTop.emissiveIntensity = spec.wing.glow;
      w.matUnder.roughness = spec.wing.clear ? spec.wing.rough : 0.82;
      w.matUnder.userData.baseIntensity = w.matUnder.emissiveIntensity = Math.min(0.06, spec.wing.glow);
    }
    const fore = this.wings.fore.art;
    this.foreLength = fore.length;
    // The angle at which the two forewing tips just meet above the back.
    this.closedAngle = Math.acos(clamp((0.05 - BODY.foreBase[0]) / fore.length, -1, 1));
    this.wingAnchor.position.set(fore.length * 0.62, 0.05, 0.3);
    this._applyWingMaterialState();

    const b = spec.body;
    this.mats.thorax.color.set(b.shell);
    this.mats.head.color.set(b.shell);
    this.mats.hair.color.set(b.hair);
    this.mats.leg.color.set(b.leg);
    this.mats.antenna.color.set(b.leg);
    this.mats.eye.color.set(b.eye);
    this.dots.visible = !!b.dots && !this.xray;
    if (b.dots) this.mats.dots.color.set(b.dots);
    this._paintAbdomen(spec);
    this.reducedFront = spec.family === 'nymphalid';
    this._wingsDirty = true;
  }

  _applyWingMaterialState() {
    const clear = !!this.spec.wing.clear;
    const fade = this.xray;
    for (const key of ['fore', 'hind']) {
      const w = this.wings[key];
      for (const m of [w.matTop, w.matUnder]) {
        m.transparent = clear || fade;
        m.opacity = fade ? 0.16 : 1;
        m.alphaTest = (clear ? 0.04 : 0.5) * m.opacity;
        m.depthWrite = !(clear || fade);
        m.alphaToCoverage = !(clear || fade);
        m.needsUpdate = true;
      }
      w.depthMat.alphaTest = clear ? 0.5 : 0.5;
    }
  }

  setXray(on) {
    this.xray = on;
    this.thorax.material = on ? this.ghosts.thorax : this.mats.thorax;
    this.abMesh.material = on ? this.ghosts.abdomen : this.mats.abdomen;
    for (const m of this.parts.head.meshes) m.material = on ? this.ghosts.head : this.mats.head;
    for (const e of this.eyes) e.material = on ? this.ghosts.eye : this.mats.eye;
    this.hair.visible = this.abHair.visible = !on;
    this.dots.visible = !on && !!this.spec.body.dots;
    this.thorax.castShadow = this.abMesh.castShadow = this.head.castShadow = !on;
    this.organs.group.forEach((g) => (g.visible = on));
    this._applyWingMaterialState();
  }

  setHighlight(id) {
    this.highlight = id;
  }

  // grow: 1 = full size; 0 = the small, crumpled wing of a butterfly fresh out of its chrysalis.
  _deformWing(w, sweep, hind, flexSpan, flexChord, grow = 1) {
    const size = 0.26 + 0.74 * grow;
    const crumple = (1 - grow) * 0.14 * size;
    const pos = w.geo.attributes.position.array;
    const base = w.base;
    const cs = Math.cos(sweep);
    const sn = Math.sin(sweep);
    const ox = hind ? BODY.hindOffset[0] : 0;
    const oy = hind ? BODY.hindOffset[1] : 0;
    const oz = hind ? BODY.hindOffset[2] : 0;
    const L = this.foreLength;
    const zLead = 1.6;
    const chord = 5.2;
    const count = base.length / 2;
    for (let i = 0; i < count; i++) {
      const u = base[i * 2] * size;
      const v = base[i * 2 + 1] * size;
      const X = u * cs - v * sn + ox;
      const Z = u * sn + v * cs + oz;
      const ru = clamp(X / L, 0, 1.25);
      const rz = clamp((zLead - Z) / chord, 0, 1.4);
      const bend = flexSpan * ru * ru + flexChord * ru * rz;
      pos[i * 3] = X * Math.cos(bend);
      pos[i * 3 + 1] = X * Math.sin(bend) + oy;
      if (crumple) pos[i * 3 + 1] += crumple * Math.sin(base[i * 2] * 5.3 + base[i * 2 + 1] * 2.9) * Math.cos(base[i * 2 + 1] * 6.1 - base[i * 2] * 1.3);
      pos[i * 3 + 2] = Z;
    }
    w.geo.attributes.position.needsUpdate = true;
    w.geo.computeVertexNormals();
  }

  // Apply a pose (see behavior.js for where the numbers come from).
  update(pose, dt, realDt = dt) {
    this.time += realDt;
    for (const s of this.wingSides) {
      s.frame.rotation.z = pose.flap;
      s.twist.rotation.x = pose.twist;
    }
    const grow = pose.wingGrow === undefined ? 1 : pose.wingGrow;
    this._deformWing(this.wings.fore, pose.sweepFore, false, pose.flexSpan, pose.flexChord, grow);
    this._deformWing(this.wings.hind, pose.sweepHind, true, pose.flexSpan, pose.flexChord, grow);

    this.abdomen.rotation.x = pose.abdomen;
    const fat = pose.abFat || 1;
    this.abdomen.scale.set(fat, fat, 1);
    this.antennae.forEach((a, i) => {
      const s = i === 0 ? -1 : 1;
      a.rotation.x = -pose.antLift + pose.antWave[i];
      a.rotation.z = -s * pose.antSpread;
    });
    this._setProboscis(pose.coil, pose.probe);
    this.legs.forEach((leg, i) => this._updateLeg(leg, pose.feet[i], pose.tuck));
    this.organs.update(pose, dt);
    this._updateHighlight();
  }

  _updateHighlight() {
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 5.5);
    for (const part of Object.values(this.parts)) {
      const on = part.id === this.highlight;
      for (const m of part.mats) {
        if (m.isShaderMaterial) continue;
        const base = m.userData.baseIntensity;
        if (part.id === 'wings') {
          m.emissiveIntensity = on ? base + 0.22 + 0.3 * pulse : base;
        } else if (part.inside) {
          m.emissiveIntensity = on ? base + 0.3 + 0.35 * pulse : this.highlight && this.parts[this.highlight].inside ? base * 0.45 : base;
        } else if (on) {
          m.emissive.copy(HIGHLIGHT);
          m.emissiveIntensity = 0.25 + 0.4 * pulse;
        } else {
          m.emissive.copy(m.userData.baseEmissive);
          m.emissiveIntensity = base;
        }
      }
    }
    // The see-through shell glows when one of its own parts is picked.
    for (const [id, g] of Object.entries(this.ghosts)) {
      const on = this.highlight === id || (id === 'eye' && this.highlight === 'eyes');
      g.uniforms.color.value.set(on ? '#b9630a' : '#27465f');
      g.uniforms.base.value = on ? 0.18 + 0.1 * pulse : id === 'eye' ? 0.05 : 0.09;
    }
  }
}

// A small top-down picture of a species, drawn straight from the same wing painters.
export function renderThumb(spec, canvas) {
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  const fore = new WingArt(spec.fore);
  const hind = new WingArt(spec.hind);
  const span = 2 * (BODY.foreBase[0] + fore.length) + 0.6;
  const front = BODY.foreBase[2] + fore.vFront;
  const back = BODY.foreBase[2] + BODY.hindOffset[2] + hind.vBack;
  const s = Math.min(W / span, H / (front - back + 0.5));
  const cy = H / 2 + ((front + back) / 2) * s;
  const p = new Painter(256, false);
  const draw = (art, paint, bx, bz) => {
    p.begin(art);
    paint(p);
    for (const side of [1, -1]) {
      ctx.save();
      ctx.translate(W / 2, cy);
      ctx.scale(side * s, -s);
      ctx.translate(bx, bz);
      ctx.beginPath();
      art.pts.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
      ctx.closePath();
      ctx.clip();
      if (spec.wing.clear) ctx.globalAlpha = 0.9;
      ctx.translate(art.min[0], art.min[1] + art.side);
      ctx.scale(art.side / 256, -art.side / 256);
      ctx.drawImage(p.c, 0, 0);
      ctx.restore();
    }
  };
  draw(hind, spec.paint.hindTop, BODY.foreBase[0] + BODY.hindOffset[0], BODY.foreBase[2] + BODY.hindOffset[2]);
  draw(fore, spec.paint.foreTop, BODY.foreBase[0], BODY.foreBase[2]);
  ctx.save();
  ctx.translate(W / 2, cy);
  ctx.scale(s, -s);
  ctx.fillStyle = spec.body.shell;
  for (const [cz, rx, rz] of [[-1.05, 0.26, 1.1], [0.45, 0.36, 0.62], [1.26, 0.28, 0.26]]) {
    ctx.beginPath();
    ctx.ellipse(0, cz, rx, rz, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = spec.body.shell;
  ctx.lineWidth = 0.07;
  ctx.lineCap = 'round';
  for (const side of [1, -1]) {
    ctx.beginPath();
    ctx.moveTo(side * 0.1, 1.45);
    ctx.quadraticCurveTo(side * 0.2, 2.2, side * 0.55, 2.75);
    ctx.stroke();
  }
  ctx.restore();
}
