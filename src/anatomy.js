// What is inside the body. Insects are laid out "upside down" compared with us:
// the heart runs along the back, the gut through the middle, and the nerve cord along the belly.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tubeGeo, blob } from './geo.js';
import { BODY, abRadius as R } from './bodyspec.js';

const organMat = (color, glow = 0.3) =>
  new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: glow, roughness: 0.45 });

export const ORGAN_COLORS = {
  brain: '#ff9ec4',
  nerve: '#ffd23f',
  heart: '#ef4444',
  trachea: '#8fd3ff',
  muscles: '#e9806e',
  crop: '#f59e0b',
  stomach: '#34d399',
  hindgut: '#b0835a',
  ovaries: '#f5efcf',
};

export function buildOrgans(bf) {
  const inBody = new THREE.Group();
  const inAb = new THREE.Group();
  bf.body.add(inBody);
  bf.abdomen.add(inAb);
  const C = ORGAN_COLORS;
  const mesh = (geo, mat) => new THREE.Mesh(geo, mat);

  // ── Brain: two lobes plus big optic lobes reaching out to the eyes.
  const mBrain = organMat(C.brain);
  const brain = [
    blob([-0.07, 0.1, 1.26], [0.085, 0.08, 0.085], mBrain),
    blob([0.07, 0.1, 1.26], [0.085, 0.08, 0.085], mBrain),
    blob([-0.185, 0.08, 1.3], [0.07, 0.08, 0.09], mBrain),
    blob([0.185, 0.08, 1.3], [0.07, 0.08, 0.09], mBrain),
  ];
  inBody.add(...brain);
  bf.addPart('brain', brain, bf.body, [0, 0.14, 1.26], [mBrain], true);

  // ── Nerve cord along the belly, with knots of nerves (ganglia).
  const mNerve = organMat(C.nerve);
  const nerve = [
    mesh(
      tubeGeo(
        [
          [0, 0.0, 1.22],
          [0, -0.13, 1.16],
          [0, -0.24, 0.95],
          [0, -0.3, 0.6],
          [0, -0.3, 0.2],
          [0, -0.22, -0.02],
          [0, -0.15, -0.12],
        ],
        0.022,
        { count: 30, radial: 6 },
      ),
      mNerve,
    ),
    blob([0, -0.13, 1.16], [0.05, 0.045, 0.055], mNerve),
    blob([0, -0.29, 0.62], [0.09, 0.055, 0.125], mNerve),
    blob([0, -0.29, 0.25], [0.08, 0.05, 0.11], mNerve),
  ];
  inBody.add(...nerve);
  const nervePts = [[0, -0.13, 0]];
  for (const d of [0.15, 0.35, 0.6, 0.85, 1.1, 1.3]) nervePts.push([0, -0.62 * R(d), -d]);
  const nerveAb = [mesh(tubeGeo(nervePts, 0.02, { count: 26, radial: 6 }), mNerve)];
  for (const d of [0.35, 0.6, 0.85, 1.1]) nerveAb.push(blob([0, -0.62 * R(d), -d], [0.04, 0.032, 0.05], mNerve));
  inAb.add(...nerveAb);
  bf.addPart('nerve', [...nerve, ...nerveAb], bf.body, [0, -0.3, 0.45], [mNerve], true);

  // ── Heart: a row of pumping chambers along the back, and the aorta running forward to the head.
  const mHeart = organMat(C.heart);
  const chambers = [];
  const heartLine = [];
  for (let i = 0; i < 7; i++) {
    const d = 0.32 + i * 0.2;
    const y = 0.66 * R(d);
    const ch = blob([0, y, -d], [0.052, 0.042, 0.092], mHeart);
    ch.userData.base = ch.scale.clone();
    chambers.push(ch);
    heartLine.push([0, y, -d]);
  }
  heartLine.unshift([0, 0.13, 0], [0, 0.16, -0.14]);
  heartLine.push([0, 0.66 * R(1.66), -1.66]);
  const heartAb = [mesh(tubeGeo(heartLine, 0.02, { count: 30, radial: 6 }), mHeart), ...chambers];
  inAb.add(...heartAb);
  const aorta = mesh(
    tubeGeo(
      [
        [0, 0.11, -0.12],
        [0, 0.24, 0.08],
        [0, 0.32, 0.45],
        [0, 0.27, 0.82],
        [0, 0.16, 1.08],
        [0, 0.12, 1.2],
      ],
      0.02,
      { count: 26, radial: 6 },
    ),
    mHeart,
  );
  inBody.add(aorta);
  bf.addPart('heart', [...heartAb, aorta], bf.abdomen, [0, 0.2, -0.9], [mHeart], true);

  // ── Gut, part 1: sucking pump in the head, food pipe, and the crop (nectar tank).
  const mCrop = organMat(C.crop);
  const pump = blob([0, -0.07, 1.34], [0.065, 0.06, 0.085], mCrop);
  const gullet = mesh(
    tubeGeo(
      [
        [0, -0.07, 1.27],
        [0, -0.06, 0.95],
        [0, -0.04, 0.45],
        [0, -0.03, 0.05],
        [0, -0.02, -0.12],
      ],
      0.02,
      { count: 24, radial: 6 },
    ),
    mCrop,
  );
  inBody.add(pump, gullet);
  const gulletAb = mesh(
    tubeGeo(
      [
        [0, 0, 0],
        [0, 0.01, -0.15],
        [0, 0.03, -0.32],
      ],
      0.022,
      { count: 10, radial: 6 },
    ),
    mCrop,
  );
  const crop = blob([0, 0.04, -0.5], [0.13, 0.115, 0.22], mCrop);
  crop.userData.base = crop.scale.clone();
  inAb.add(gulletAb, crop);
  bf.addPart('crop', [pump, gullet, gulletAb, crop], bf.abdomen, [0, 0.04, -0.5], [mCrop], true);

  // ── Gut, part 2: stomach (midgut).
  const mStomach = organMat(C.stomach);
  const stomach = mesh(
    tubeGeo(
      [
        [0, 0.03, -0.7],
        [0, -0.03, -0.9],
        [0, -0.04, -1.1],
        [0, -0.02, -1.3],
      ],
      0.085,
      { count: 22, radial: 10 },
    ),
    mStomach,
  );
  inAb.add(stomach);
  bf.addPart('stomach', [stomach], bf.abdomen, [0, -0.03, -1.0], [mStomach], true);

  // ── Gut, part 3: intestine, plus the thread-like kidney tubes that empty into it.
  const mHind = organMat(C.hindgut);
  const mTubule = organMat('#c4b5fd');
  const hind = [
    mesh(
      tubeGeo(
        [
          [0, -0.02, -1.3],
          [0.05, 0.03, -1.42],
          [-0.05, 0.0, -1.55],
          [0, 0, -1.68],
        ],
        0.03,
        { count: 18, radial: 6 },
      ),
      mHind,
    ),
    blob([0, 0, -1.76], [0.052, 0.052, 0.085], mHind),
    mesh(
      tubeGeo(
        [
          [0, 0, -1.8],
          [0, 0, -1.94],
        ],
        0.02,
        { count: 6, radial: 6 },
      ),
      mHind,
    ),
  ];
  const tubuleGeos = [];
  for (let q = 0; q < 6; q++) {
    const sx = q % 2 ? 1 : -1;
    const dir = q < 3 ? 1 : -1;
    const pts = [[0, -0.02, -1.3]];
    for (let k = 1; k <= 9; k++) {
      const z = -1.3 + dir * k * (dir > 0 ? 0.062 : 0.04);
      const s = R(-z) / 0.3;
      pts.push([sx * (0.05 + 0.1 * Math.abs(Math.sin(k * 1.15 + q))) * s, 0.13 * Math.sin(k * 0.95 + q * 2.1) * s, z]);
    }
    tubuleGeos.push(tubeGeo(pts, 0.011, { count: 30, radial: 5 }));
  }
  const tubules = mesh(mergeGeometries(tubuleGeos), mTubule);
  inAb.add(...hind, tubules);
  bf.addPart('hindgut', [...hind, tubules], bf.abdomen, [0, 0, -1.5], [mHind, mTubule], true);

  // ── Breathing: spiracles (holes) along each side lead into branching air tubes.
  const mAir = organMat(C.trachea, 0.35);
  const airBody = [];
  const airAb = [];
  const spiracles = [];
  for (const s of [1, -1]) {
    airBody.push(
      tubeGeo(
        [
          [s * 0.2, -0.07, -0.16],
          [s * 0.29, -0.08, 0.2],
          [s * 0.28, -0.05, 0.75],
          [s * 0.16, 0.0, 1.08],
          [s * 0.1, 0.02, 1.25],
        ],
        0.02,
        { count: 24, radial: 6 },
      ),
    );
    for (const z of [0.74, 0.16]) {
      const t = [s * 0.29, -0.07, z];
      spiracles.push(blob([s * 0.41, -0.04, z], [0.02, 0.04, 0.03], mAir));
      airBody.push(tubeGeo([[s * 0.41, -0.04, z], t], 0.014, { count: 5, radial: 5 }));
      airBody.push(tubeGeo([t, [s * 0.22, 0.14, z + 0.08], [s * 0.1, 0.24, z + 0.12]], 0.009, { count: 9, radial: 5 }));
      airBody.push(tubeGeo([t, [s * 0.2, 0.05, z - 0.08], [s * 0.06, 0.08, z - 0.12]], 0.009, { count: 9, radial: 5 }));
      airBody.push(tubeGeo([t, [s * 0.2, -0.2, z + 0.03], [s * 0.08, -0.26, z + 0.05]], 0.009, { count: 9, radial: 5 }));
    }
    const trunk = [];
    for (let d = 0.04; d <= 1.74; d += 0.17) trunk.push([s * 0.78 * R(d), -0.2 * R(d), -d]);
    airAb.push(tubeGeo(trunk, 0.019, { count: 34, radial: 6 }));
    for (let i = 0; i < 7; i++) {
      const d = 0.27 + i * 0.215;
      const r = R(d);
      const t = [s * 0.78 * r, -0.2 * r, -d];
      spiracles.push(blob([s * 0.99 * r, -0.06 * r, -d], [0.018, 0.034, 0.026], mAir));
      spiracles[spiracles.length - 1].userData.ab = true;
      airAb.push(tubeGeo([[s * 0.99 * r, -0.06 * r, -d], t], 0.013, { count: 5, radial: 5 }));
      airAb.push(tubeGeo([t, [s * 0.5 * r, 0.35 * r, -d - 0.03], [s * 0.2 * r, 0.58 * r, -d - 0.06]], 0.008, { count: 9, radial: 5 }));
      airAb.push(tubeGeo([t, [s * 0.45 * r, -0.52 * r, -d + 0.02], [s * 0.14 * r, -0.6 * r, -d + 0.04]], 0.008, { count: 9, radial: 5 }));
      airAb.push(tubeGeo([t, [s * 0.36 * r, -0.08 * r, -d - 0.05], [s * 0.14 * r, 0.0, -d - 0.08]], 0.008, { count: 9, radial: 5 }));
    }
  }
  const airBodyMesh = mesh(mergeGeometries(airBody), mAir);
  const airAbMesh = mesh(mergeGeometries(airAb), mAir);
  inBody.add(airBodyMesh);
  inAb.add(airAbMesh);
  for (const sp of spiracles) (sp.userData.ab ? inAb : inBody).add(sp);
  bf.addPart('trachea', [airBodyMesh, airAbMesh, ...spiracles], bf.abdomen, [0.27, -0.03, -0.7], [mAir], true);

  // ── Flight muscles: two sets that take turns squeezing the thorax.
  const mDown = organMat('#f08d7a', 0.2); // run front-to-back; contracting them snaps the wings DOWN
  const mUp = organMat('#c9507e', 0.2); // run top-to-bottom; contracting them flicks the wings UP
  const downMuscles = [];
  const upMuscles = [];
  for (const s of [1, -1]) {
    for (let k = 0; k < 3; k++) {
      const m = blob([s * 0.092, 0.2 - 0.112 * k, 0.47 - 0.02 * k], [0.076, 0.05, 0.4], mDown);
      m.rotation.x = 0.09;
      m.userData.base = m.scale.clone();
      downMuscles.push(m);
      const u = blob([s * 0.26, 0.0, 0.2 + 0.25 * k], [0.06, 0.25, 0.095], mUp);
      u.rotation.z = s * 0.2;
      u.userData.base = u.scale.clone();
      upMuscles.push(u);
    }
  }
  inBody.add(...downMuscles, ...upMuscles);
  bf.addPart('muscles', [...downMuscles, ...upMuscles], bf.body, [0.26, 0.2, 0.45], [mDown, mUp], true);

  // ── Ovaries: strings of eggs, like beads on a necklace.
  const mEgg = organMat(C.ovaries, 0.25);
  const beads = 2 * 3 * 8;
  const eggs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), mEgg, beads);
  const mat4 = new THREE.Matrix4();
  let n = 0;
  for (const s of [1, -1]) {
    for (let k = 0; k < 3; k++) {
      for (let j = 0; j < 8; j++) {
        const d = 0.82 + j * 0.1;
        const r = R(d);
        const size = 0.017 + 0.0038 * j;
        mat4.makeScale(size, size, size * 1.25);
        mat4.setPosition(s * r * (0.3 + 0.12 * k), r * (0.3 - 0.2 * k), -d);
        eggs.setMatrixAt(n++, mat4);
      }
    }
  }
  eggs.instanceMatrix.needsUpdate = true;
  eggs.computeBoundingSphere();
  inAb.add(eggs);
  bf.addPart('ovaries', [eggs], bf.abdomen, [0.1, 0.03, -1.3], [mEgg], true);

  // ── Nectar droplets that travel up the proboscis and down into the crop while feeding.
  const mNectar = new THREE.MeshStandardMaterial({ color: '#ffd76a', emissive: '#ffb300', emissiveIntensity: 0.9, roughness: 0.2 });
  const drops = [];
  const dropGeo = new THREE.SphereGeometry(1, 10, 8);
  for (let i = 0; i < 7; i++) {
    const d = new THREE.Mesh(dropGeo, mNectar);
    d.visible = false;
    bf.body.add(d);
    drops.push(d);
  }
  const route = [];
  const inside = [
    [0, -0.07, 1.34],
    [0, -0.07, 1.27],
    [0, -0.06, 0.95],
    [0, -0.04, 0.45],
    [0, -0.03, 0.05],
    [0, -0.02, -0.12],
  ].map((p) => new THREE.Vector3(...p));
  const tail = [
    [0, 0.01, -0.15],
    [0, 0.03, -0.32],
    [0, 0.04, -0.46],
  ].map((p) => new THREE.Vector3(...p));
  const tmp = tail.map(() => new THREE.Vector3());
  const lens = [];
  let flow = 0;

  function update(pose, dt) {
    // Heart: a squeeze that ripples from the tail end toward the head.
    chambers.forEach((ch, i) => {
      const k = Math.max(0, Math.sin(pose.heart - (6 - i) * 0.75)) ** 2;
      const b = ch.userData.base;
      ch.scale.set(b.x * (1 - 0.3 * k), b.y * (1 - 0.3 * k), b.z * (1 + 0.08 * k));
    });
    // Flight muscles get shorter, fatter and brighter as they contract.
    downMuscles.forEach((m) => {
      const b = m.userData.base;
      m.scale.set(b.x * (1 + 0.1 * pose.downMuscle), b.y * (1 + 0.1 * pose.downMuscle), b.z * (1 - 0.07 * pose.downMuscle));
    });
    upMuscles.forEach((m) => {
      const b = m.userData.base;
      m.scale.set(b.x * (1 + 0.1 * pose.upMuscle), b.y * (1 - 0.07 * pose.upMuscle), b.z * (1 + 0.1 * pose.upMuscle));
    });
    mDown.userData.baseIntensity = 0.12 + 0.85 * pose.downMuscle;
    mUp.userData.baseIntensity = 0.12 + 0.85 * pose.upMuscle;
    const cb = crop.userData.base;
    const fill = 0.74 + 0.42 * pose.crop;
    crop.scale.set(cb.x * fill, cb.y * fill, cb.z * (0.9 + 0.16 * pose.crop));

    // Nectar route: tip of the proboscis → mouth → pump → food pipe → crop.
    const show = pose.nectar > 0.02;
    if (show) {
      flow += dt * 0.42;
      bf.abdomen.updateMatrix();
      route.length = 0;
      for (let i = bf.probPts.length - 1; i >= 0; i--) route.push(bf.probPts[i]);
      route.push(...inside);
      tail.forEach((p, i) => route.push(tmp[i].copy(p).applyMatrix4(bf.abdomen.matrix)));
      let total = 0;
      lens.length = 0;
      lens.push(0);
      for (let i = 1; i < route.length; i++) lens.push((total += route[i].distanceTo(route[i - 1])));
      drops.forEach((d, i) => {
        const u = (flow + i / drops.length) % 1;
        const target = u * total;
        let j = 1;
        while (j < lens.length - 1 && lens[j] < target) j++;
        const k = (target - lens[j - 1]) / Math.max(1e-6, lens[j] - lens[j - 1]);
        d.position.lerpVectors(route[j - 1], route[j], k);
        d.scale.setScalar(0.036 * pose.nectar * Math.min(1, Math.sin(Math.PI * u) * 4));
        d.visible = true;
      });
    } else if (drops[0].visible) {
      drops.forEach((d) => (d.visible = false));
    }
  }

  return { group: [inBody, inAb], update };
}
