// The garden: sky, meadow, a big flower to feed on, a broad leaf to walk on and a warm rock to bask on.
// Each landing place exposes a height(x, z) function so the butterfly's feet can find the surface.

import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { tubeGeo } from './geo.js';

function rng(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

const PEBBLES = [
  [7.5, 13.5, 1.3],
  [19.5, 5.2, 1.0],
  [10, 16.2, 0.8],
];

const SKY = { top: '#4a9be6', mid: '#cfe9f5', bottom: '#dfeccf' };

function skyMesh(radius) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(radius, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: new THREE.Color(SKY.top) },
        mid: { value: new THREE.Color(SKY.mid) },
        bottom: { value: new THREE.Color(SKY.bottom) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 top;
        uniform vec3 mid;
        uniform vec3 bottom;
        varying vec3 vDir;
        void main() {
          float h = normalize(vDir).y;
          vec3 c = h > 0.0 ? mix(mid, top, pow(h, 0.6)) : mix(mid, bottom, pow(-h, 0.45));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
}

export class Garden {
  constructor(scene, renderer) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    scene.fog = new THREE.Fog(SKY.mid, 80, 290);
    this.group.add(skyMesh(480));

    // Soft all-round light taken from the sky itself.
    const envScene = new THREE.Scene();
    envScene.add(skyMesh(50));
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(envScene, 0.04).texture;
    scene.environmentIntensity = 0.75;
    pmrem.dispose();

    this.sun = new THREE.DirectionalLight('#fff3dc', 2.7);
    this.sunDir = new THREE.Vector3(0.42, 1, 0.3).normalize();
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = sc.bottom = -17;
    sc.right = sc.top = 17;
    sc.near = 1;
    sc.far = 160;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.shadowScale = 1;
    scene.add(this.sun, this.sun.target);
    scene.add(new THREE.HemisphereLight('#dff1ff', '#6f8f4a', 0.35));

    this._ground();
    this._grass();
    this._meadowFlowers();
    this._heroFlower();
    this._leaf();
    this._rock();
  }

  // Keep the sun's shadow box centred on whatever we are watching. scale shrinks the box for
  // close-ups (an egg is a millimetre tall) so small things still get crisp shadows.
  follow(p, scale = 1) {
    this.sun.target.position.copy(p);
    this.sun.position.copy(p).addScaledVector(this.sunDir, 70);
    const s = THREE.MathUtils.clamp(scale * 1.5, 0.06, 1);
    if (Math.abs(s - this.shadowScale) > this.shadowScale * 0.04) {
      this.shadowScale = s;
      const sc = this.sun.shadow.camera;
      sc.left = sc.bottom = -17 * s;
      sc.right = sc.top = 17 * s;
      sc.updateProjectionMatrix();
      this.sun.shadow.normalBias = 0.03 * s;
    }
  }

  _ground() {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#6c9f47';
    g.fillRect(0, 0, 512, 512);
    const rnd = rng(3);
    const tones = ['#5f9340', '#79ad52', '#679a45', '#86b65e', '#587f3c', '#7a9a4c'];
    for (let i = 0; i < 900; i++) {
      g.fillStyle = tones[Math.floor(rnd() * tones.length)];
      g.globalAlpha = 0.12 + rnd() * 0.2;
      const r = 6 + rnd() * 34;
      const x = rnd() * 512;
      const y = rnd() * 512;
      for (const dx of [-512, 0, 512]) {
        for (const dy of [-512, 0, 512]) {
          g.beginPath();
          g.ellipse(x + dx, y + dy, r, r * (0.5 + rnd() * 0.5), rnd() * 3, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(14, 14);
    tex.anisotropy = 8;
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(330, 72),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.group.add(ground);
  }

  _grass() {
    // One curved blade, copied thousands of times.
    const levels = [0, 0.35, 0.68, 1];
    const pos = [];
    const idx = [];
    levels.forEach((h, i) => {
      const w = 0.22 * (1 - h) ** 0.7;
      const lean = 0.35 * h * h;
      pos.push(-w, h, lean, w, h, lean);
      if (i < levels.length - 1) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const count = 36000;
    const mesh = new THREE.InstancedMesh(
      geo,
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, side: THREE.DoubleSide }),
      count,
    );
    const rnd = rng(21);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const col = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const r = Math.sqrt(rnd()) * 125;
      const a = rnd() * Math.PI * 2;
      p.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      const onRock = ((p.x - 14) / 8) ** 2 + ((p.z - 10) / 6.8) ** 2 < 1;
      if (onRock || PEBBLES.some(([x, z, s]) => Math.hypot(p.x - x, p.z - z) < s * 1.5)) p.y = -50;
      e.set((rnd() - 0.5) * 0.5, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.5);
      q.setFromEuler(e);
      let h = 1.6 + rnd() * rnd() * 4.4;
      const nearLeaf = Math.hypot(p.x + 24, p.z - 14);
      if (nearLeaf < 15) h = Math.min(h, 2.4 + nearLeaf * 0.1);
      s.set(0.6 + rnd() * 0.7, h, 1 + rnd());
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
      col.setHSL(0.24 + rnd() * 0.08, 0.45 + rnd() * 0.2, 0.3 + rnd() * 0.17);
      mesh.setColorAt(i, col);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  _petalRing(count, inner, length, width, droop, lift = 0) {
    const geos = [];
    for (let i = 0; i < count; i++) {
      const g = new THREE.SphereGeometry(1, 10, 6);
      g.scale(width / 2, 0.035 * length, length / 2);
      g.translate(0, 0, inner + length / 2);
      g.rotateX(droop);
      g.translate(0, lift, 0);
      g.rotateY((i / count) * Math.PI * 2);
      geos.push(g);
    }
    return mergeGeometries(geos);
  }

  _meadowFlowers() {
    const count = 110;
    const stemGeo = new THREE.CylinderGeometry(0.1, 0.14, 1, 5);
    stemGeo.translate(0, 0.5, 0);
    const stems = new THREE.InstancedMesh(stemGeo, new THREE.MeshStandardMaterial({ color: '#4f8a3a', roughness: 0.8 }), count);
    const petals = new THREE.InstancedMesh(
      this._petalRing(11, 0.35, 1.0, 0.5, 0.12),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7 }),
      count,
    );
    const centres = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.42, 10, 8),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 }),
      count,
    );
    const palette = ['#f7f3ea', '#f2a7c8', '#b58be0', '#f6d24a', '#f28a3c', '#e85f7a', '#8fb7ef'];
    const rnd = rng(77);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const col = new THREE.Color();
    const avoid = [
      [0, 0, 9],
      [-24, 14, 16],
      [14, 10, 14],
    ];
    let i = 0;
    while (i < count) {
      const r = 12 + Math.sqrt(rnd()) * 100;
      const a = rnd() * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (avoid.some(([ax, az, ar]) => Math.hypot(x - ax, z - az) < ar)) continue;
      const h = 5 + rnd() * 7.5;
      const size = 1 + rnd() * 1.1;
      m.compose(p.set(x, 0, z), q.identity(), s.set(1, h, 1));
      stems.setMatrixAt(i, m);
      e.set((rnd() - 0.5) * 0.5, rnd() * 6.28, (rnd() - 0.5) * 0.5);
      q.setFromEuler(e);
      m.compose(p.set(x, h, z), q, s.set(size, size, size));
      petals.setMatrixAt(i, m);
      m.compose(p.set(x, h + 0.08 * size, z), q, s.set(size, size * 0.6, size));
      centres.setMatrixAt(i, m);
      const c = palette[Math.floor(rnd() * palette.length)];
      petals.setColorAt(i, col.set(c));
      centres.setColorAt(i, col.set(c === '#f6d24a' ? '#7a4a1c' : '#f0b429'));
      i++;
    }
    for (const mesh of [stems, petals, centres]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      this.group.add(mesh);
    }
  }

  _heroFlower() {
    const top = 12;
    const discR = 1.55;
    const g = new THREE.Group();
    const green = new THREE.MeshStandardMaterial({ color: '#4c8a37', roughness: 0.75 });
    const stem = new THREE.Mesh(
      tubeGeo(
        [
          [0.6, 0, -0.4],
          [0.3, 4, -0.2],
          [-0.15, 8.5, 0.05],
          [0, top - 0.1, 0],
        ],
        (t) => 0.34 - 0.1 * t,
        { count: 24, radial: 10, rounded: false },
      ),
      green,
    );
    stem.castShadow = true;
    g.add(stem);
    const cup = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), green);
    cup.scale.set(1.5, 0.55, 1.5);
    cup.position.y = top - 0.3;
    g.add(cup);

    const outer = new THREE.Mesh(
      this._petalRing(17, 1.2, 3.5, 1.35, 0.1, -0.02),
      new THREE.MeshStandardMaterial({ color: '#dd4079', roughness: 0.6 }),
    );
    const inner = new THREE.Mesh(
      this._petalRing(15, 1.1, 2.6, 1.15, 0.05, 0.07),
      new THREE.MeshStandardMaterial({ color: '#f0689a', roughness: 0.6 }),
    );
    inner.rotation.y = 0.2;
    outer.position.y = inner.position.y = top;
    outer.castShadow = inner.castShadow = true;
    outer.receiveShadow = inner.receiveShadow = true;
    g.add(outer, inner);

    const disc = new THREE.Mesh(
      new THREE.SphereGeometry(1, 28, 14),
      new THREE.MeshStandardMaterial({ color: '#a8661a', roughness: 0.9 }),
    );
    disc.scale.set(discR, 0.3, discR);
    disc.position.y = top;
    disc.receiveShadow = true;
    g.add(disc);

    // Tiny florets in a sunflower spiral. Each one holds a sip of nectar.
    const n = 230;
    const florets = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 7, 5),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 }),
      n,
    );
    const m = new THREE.Matrix4();
    const col = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const r = discR * 0.97 * Math.sqrt((i + 0.5) / n);
      const a = i * 2.39996;
      const y = top + 0.3 * Math.sqrt(Math.max(0, 1 - (r / discR) ** 2));
      const s = 0.07 + 0.035 * (r / discR);
      m.makeScale(s, s * 1.1, s);
      m.setPosition(Math.cos(a) * r, y, Math.sin(a) * r);
      florets.setMatrixAt(i, m);
      florets.setColorAt(i, col.set(r / discR > 0.72 ? '#f7c531' : '#d9901a').multiplyScalar(0.85 + 0.3 * ((i * 7) % 5) * 0.2));
    }
    florets.instanceMatrix.needsUpdate = true;
    florets.instanceColor.needsUpdate = true;
    florets.receiveShadow = true;
    g.add(florets);

    for (const [y, rot, len] of [
      [3.6, 0.6, 5.2],
      [6.4, 3.5, 4.4],
    ]) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), green);
      leaf.scale.set(1.3, 0.08, len / 2);
      leaf.position.set(0.3 + Math.sin(rot) * (len / 2) * 0.9, y + 0.7, -0.2 + Math.cos(rot) * (len / 2) * 0.9);
      leaf.rotation.set(-0.35, rot, 0, 'YXZ');
      leaf.castShadow = true;
      g.add(leaf);
    }
    this.group.add(g);

    this.flower = {
      center: new THREE.Vector3(0, top, 0),
      height: (x, z) => {
        const r = Math.hypot(x, z);
        if (r < discR) return top + 0.3 * Math.sqrt(1 - (r / discR) ** 2) + 0.06;
        return top + 0.13 - 0.07 * (r - discR);
      },
    };
  }

  _leaf() {
    const centre = new THREE.Vector3(-24, 10.5, 14);
    const yaw = 0.7;
    const cs = Math.cos(yaw);
    const sn = Math.sin(yaw);
    const surface = (lx, lz) => 0.028 * lx * lx - 0.011 * lz * lz - 0.0875 * Math.exp(-(lx * lx) / 0.5);
    const outlineCtrl = [
      [0, 9.6], [2.3, 6.6], [4.7, 2.6], [5.6, -1.5], [4.7, -5], [2.3, -7.3], [0, -7.0],
      [-2.3, -7.3], [-4.7, -5], [-5.6, -1.5], [-4.7, 2.6], [-2.3, 6.6],
    ];
    const curve = new THREE.CatmullRomCurve3(
      outlineCtrl.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      true,
      'centripetal',
    );
    const N = 72;
    const rim = curve.getSpacedPoints(N).slice(0, N);
    const rings = 14;
    const pos = [];
    const uv = [];
    const idx = [];
    for (let k = 0; k <= rings; k++) {
      for (let j = 0; j < N; j++) {
        const f = k / rings;
        const x = rim[j].x * f;
        const z = rim[j].z * f + 0.6 * (1 - f);
        pos.push(x, surface(x, z), z);
        uv.push(x / 12 + 0.5, (z + 8) / 18);
        if (k < rings) {
          const a = k * N + j;
          const b = k * N + ((j + 1) % N);
          idx.push(a, b, a + N, b, b + N, a + N);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();

    // Color: green with a pale midrib, side veins and a net of fine veins between them.
    const W = 1024;
    const H = 1536;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0, '#3f8a34');
    grad.addColorStop(0.5, '#5aa845');
    grad.addColorStop(1, '#3f8a34');
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
    const rnd = rng(41);
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = rnd() < 0.5 ? '#2f7a2c' : '#74bb56';
      g.globalAlpha = 0.05 + rnd() * 0.08;
      g.beginPath();
      g.ellipse(rnd() * W, rnd() * H, 6 + rnd() * 26, 4 + rnd() * 14, rnd() * 3, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    g.lineCap = 'round';
    const veins = [];
    for (let i = 0; i < 11; i++) {
      const y = H * 0.93 - i * H * 0.082;
      for (const s of [-1, 1]) veins.push([W / 2, y, W / 2 + s * W * 0.21, y - H * 0.07, W / 2 + s * W * 0.47, y - H * 0.19]);
    }
    g.strokeStyle = 'rgba(160,205,125,0.5)';
    g.lineWidth = 1.6;
    for (const [x0, y0, x1, y1, x2, y2] of veins) {
      for (let k = 1; k < 9; k++) {
        const t = k / 9;
        const px = (1 - t) * (1 - t) * x0 + 2 * t * (1 - t) * x1 + t * t * x2;
        const py = (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * y1 + t * t * y2;
        g.beginPath();
        g.moveTo(px, py);
        g.quadraticCurveTo(px + (px - W / 2) * 0.08, py - H * 0.03, px + (px - W / 2) * 0.03, py - H * 0.078);
        g.stroke();
      }
    }
    g.strokeStyle = 'rgba(196,228,158,0.8)';
    g.lineWidth = 5;
    for (const [x0, y0, x1, y1, x2, y2] of veins) {
      g.beginPath();
      g.moveTo(x0, y0);
      g.quadraticCurveTo(x1, y1, x2, y2);
      g.stroke();
    }
    g.lineWidth = 13;
    g.beginPath();
    g.moveTo(W / 2, H * 0.99);
    g.lineTo(W / 2, H * 0.03);
    g.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;

    // Fine bumps, repeated many times, so the surface still has texture in extreme close-up.
    const bc = document.createElement('canvas');
    bc.width = bc.height = 256;
    const bg = bc.getContext('2d');
    bg.fillStyle = '#808080';
    bg.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1500; i++) {
      const x = rnd() * 256;
      const y = rnd() * 256;
      const r = 2 + rnd() * 5;
      bg.fillStyle = rnd() < 0.5 ? '#6a6a6a' : '#9a9a9a';
      bg.globalAlpha = 0.5;
      for (const dx of [-256, 0, 256]) {
        for (const dy of [-256, 0, 256]) {
          bg.beginPath();
          bg.arc(x + dx, y + dy, r, 0, Math.PI * 2);
          bg.fill();
        }
      }
    }
    const bump = new THREE.CanvasTexture(bc);
    bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
    bump.repeat.set(26, 39);
    bump.anisotropy = 8;

    // Bites: anything painted black on this canvas is a hole in the leaf.
    const ac = document.createElement('canvas');
    ac.width = W;
    ac.height = H;
    const ag = ac.getContext('2d');
    ag.fillStyle = '#fff';
    ag.fillRect(0, 0, W, H);
    const alpha = new THREE.CanvasTexture(ac);
    alpha.anisotropy = 4;

    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      bumpMap: bump,
      bumpScale: 0.6,
      alphaMap: alpha,
      alphaTest: 0.5,
      roughness: 0.55,
      side: THREE.DoubleSide,
    });
    const leaf = new THREE.Mesh(geo, mat);
    leaf.position.copy(centre);
    leaf.rotation.y = yaw;
    leaf.receiveShadow = true;
    leaf.castShadow = true;
    leaf.customDepthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      alphaMap: alpha,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
    });
    this.group.add(leaf);

    // Stalk from the ground up to the base of the leaf.
    const baseLocal = new THREE.Vector3(0, surface(0, -6.6), -6.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw).add(centre);
    const stalk = new THREE.Mesh(
      tubeGeo(
        [
          [baseLocal.x - 2.5, 0, baseLocal.z - 2.5],
          [baseLocal.x - 2.3, 5, baseLocal.z - 2.3],
          [baseLocal.x - 0.9, baseLocal.y - 0.7, baseLocal.z - 0.9],
          [baseLocal.x, baseLocal.y - 0.02, baseLocal.z],
        ],
        (t) => 0.32 - 0.13 * t,
        { count: 24, radial: 8, rounded: false },
      ),
      new THREE.MeshStandardMaterial({ color: '#4c8a37', roughness: 0.75 }),
    );
    stalk.castShadow = true;
    this.group.add(stalk);

    const rim2 = rim.map((p) => [p.x, p.z]);
    let fade = 0;
    let dirty = false;
    this.leaf = {
      center: centre.clone(),
      yaw,
      mesh: leaf,
      rim: rim2,
      middle: [0, 0.6],
      surface,
      height: (x, z) => {
        const dx = x - centre.x;
        const dz = z - centre.z;
        // world → leaf-local (undo the leaf's turn)
        const lx = dx * cs - dz * sn;
        const lz = dx * sn + dz * cs;
        return centre.y + surface(lx, lz) + 0.02;
      },
      // Leaf-local (lx across, lz along toward the tip) → a point on the leaf in the world.
      toWorld: (lx, lz, out) => out.set(centre.x + lx * cs + lz * sn, centre.y + surface(lx, lz), centre.z - lx * sn + lz * cs),
      toLocal: (x, z, out = [0, 0]) => {
        const dx = x - centre.x;
        const dz = z - centre.z;
        out[0] = dx * cs - dz * sn;
        out[1] = dx * sn + dz * cs;
        return out;
      },
      // A direction in leaf-local terms → the same direction in the world (ignoring the leaf's curl).
      dirToWorld: (dx, dz, out) => out.set(dx * cs + dz * sn, 0, -dx * sn + dz * cs),
      dirToLocal: (x, z, out = [0, 0]) => {
        out[0] = x * cs - z * sn;
        out[1] = x * sn + z * cs;
        return out;
      },
      // The way the top of the leaf faces at (lx, lz).
      normal: (lx, lz, out) => {
        const sx = 0.056 * lx + 0.35 * lx * Math.exp(-2 * lx * lx);
        const sz = -0.022 * lz;
        return out.set(-sx * cs - sz * sn, 1, sx * sn - sz * cs).normalize();
      },
      inside: (lx, lz) => {
        let hit = false;
        for (let i = 0, j = N - 1; i < N; j = i++) {
          const [xi, zi] = rim2[i];
          const [xj, zj] = rim2[j];
          if (zi > lz !== zj > lz && lx < ((xj - xi) * (lz - zi)) / (zj - zi) + xi) hit = !hit;
        }
        return hit;
      },
      // Take a round bite of radius r out of the leaf.
      bite: (lx, lz, r) => {
        ag.fillStyle = '#000';
        ag.beginPath();
        ag.arc((lx / 12 + 0.5) * W, (1 - (lz + 8) / 18) * H, (r * W) / 12, 0, Math.PI * 2);
        ag.fill();
        alpha.needsUpdate = true;
        dirty = true;
      },
      // A fresh leaf, with no bites.
      reset: () => {
        if (!dirty) return;
        ag.fillStyle = '#fff';
        ag.fillRect(0, 0, W, H);
        alpha.needsUpdate = true;
        dirty = false;
      },
      // Let the camera see through the leaf (0 = solid, 1 = mostly see-through).
      setFade: (f) => {
        if (Math.abs(f - fade) < 0.004) return;
        fade = f;
        const on = f > 0.01;
        mat.transparent = on;
        mat.depthWrite = !on;
        mat.opacity = 1 - 0.8 * f;
        mat.alphaTest = 0.5 * mat.opacity;
        leaf.castShadow = f < 0.5;
      },
    };
  }

  _rock() {
    const centre = new THREE.Vector3(14, 0.7, 10);
    const rad = [6.4, 4.4, 5.2];
    let geo = new THREE.IcosahedronGeometry(1, 6);
    geo.deleteAttribute('normal');
    geo.deleteAttribute('uv');
    geo = mergeVertices(geo);
    const p = geo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n =
        0.06 * Math.sin(v.x * 5.1 + 1.3) * Math.sin(v.z * 4.3 + 0.4) +
        0.04 * Math.sin(v.x * 9.7 + v.y * 7.1) +
        0.03 * Math.sin(v.z * 11.3 - v.y * 5.7);
      const calm = THREE.MathUtils.smoothstep(v.y, 0.55, 0.9);
      v.multiplyScalar(1 + n * (1 - calm));
      p.setXYZ(i, v.x * rad[0], v.y * rad[1], v.z * rad[2]);
    }
    geo.computeVertexNormals();
    const rock = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#9a948b', roughness: 0.95 }));
    rock.position.copy(centre);
    rock.receiveShadow = true;
    this.group.add(rock);
    const pebbleMat = new THREE.MeshStandardMaterial({ color: '#8a857d', roughness: 1 });
    for (const [x, z, s] of PEBBLES) {
      const peb = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), pebbleMat);
      peb.scale.set(s * 1.3, s * 0.7, s);
      peb.position.set(x, 0.1, z);
      this.group.add(peb);
    }
    this.rock = {
      center: new THREE.Vector3(centre.x, centre.y + rad[1], centre.z),
      height: (x, z) => {
        const k = 1 - ((x - centre.x) / rad[0]) ** 2 - ((z - centre.z) / rad[2]) ** 2;
        return centre.y + rad[1] * Math.sqrt(Math.max(0.05, k)) + 0.01;
      },
    };
  }
}
