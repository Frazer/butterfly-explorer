// The life cycle: egg → caterpillar → chrysalis → butterfly → egg…
// This keeps track of which stage we are in, runs the changes between stages (laying, hatching,
// growing, turning into a chrysalis, coming out), and can fast-forward through them.

import * as THREE from 'three';
import { Caterpillar, INSTAR_K, CAT_LEN } from './caterpillar.js';
import { Egg } from './egg.js';
import { Pupa, GIRDLE_TILT } from './pupa.js';
import { YOUNG } from './young.js';

export const ORDER = ['egg', 'caterpillar', 'chrysalis', 'butterfly'];
export const EVENT_FROM = { butterfly: 'lay', egg: 'hatch', caterpillar: 'pupate', chrysalis: 'emerge' };
export const EVENT_TO = { lay: 'egg', hatch: 'caterpillar', pupate: 'chrysalis', emerge: 'butterfly' };

// How much faster each change runs when fast-forwarding.
const FAST = { lay: 3.2, hatch: 7, grow: 9, pupate: 9, emerge: 7 };
const GROW_T = 22;
const GROW_B = [0, 0.2, 0.36, 0.52, 0.72, 1]; // when each moult happens, as a share of GROW_T

// Places on the leaf (leaf-local: across, along).
const EGG_L = [4.15, 2.0];
const LAY_DIR = [-0.954, -0.3];
const CROSS_NEAR = [4.0, 4.3];

// Camera angles asked for at each stage: az is measured from the animal's "front", pol from straight up.
const VIEW = {
  butterfly: { az: Math.PI - 0.6, pol: 1.08 },
  egg: { az: 0.55, pol: 1.12 },
  caterpillar: { az: 2.1, pol: 1.02 },
  under: { az: 0.5, pol: 1.9 },
  chrysalis: { az: 0.22, pol: 1.68 },
  emerge: { az: 0.12, pol: 1.6 },
};

// Feet (body space) for a butterfly: folded away, gripping its empty shell, standing under a leaf.
const FEET_TUCK = [[0.2, -0.52, 1.02], [0.26, -0.6, 0.62], [0.24, -0.56, -0.25]];
const FEET_GRIP = [[0.14, -0.28, 1.4], [0.2, -0.3, 1.12], [0.24, -0.3, 0.78]];
const FEET_UNDER = [[0.9, -0.88, 1.55], [1.35, -0.88, 0.45], [1.15, -0.88, -0.85]];
const TURN_OUT = 0.86 * Math.PI;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
const damp = (cur, target, rate, dt) => lerp(cur, target, 1 - Math.exp(-rate * dt));

const UP = new THREE.Vector3(0, 1, 0);
const DOWN = new THREE.Vector3(0, -1, 0);
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _u = new THREE.Vector3();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _r4 = [0, 0, 0, 0];
const _l2 = [0, 0];

function growthAt(k) {
  let i = 0;
  while (i < 4 && k >= INSTAR_K[i + 1]) i++;
  return lerp(GROW_B[i], GROW_B[i + 1], clamp((k - INSTAR_K[i]) / (INSTAR_K[i + 1] - INSTAR_K[i]), 0, 1));
}

export class LifeCycle {
  constructor(scene, garden, butterfly, behavior) {
    this.garden = garden;
    this.leaf = garden.leaf;
    this.bf = butterfly;
    this.beh = behavior;
    this.cat = new Caterpillar(garden.leaf);
    this.egg = new Egg();
    this.pupa = new Pupa();
    scene.add(this.cat.root, this.egg.root, this.pupa.root, this.pupa.cocoon);
    this.cat.onBite = (lx, lz, r) => garden.leaf.bite(lx, lz, r);

    this.stage = 'butterfly';
    this.mode = 'fly';
    this.event = null;
    this.fast = false;
    this.target = null;
    this.zipGrow = false;
    this.growFast = false;
    this.grow = { u: 1, pause: 0 };
    this.step = 0;
    this.bfOn = true;
    this.onChange = () => {};

    // What the camera should follow.
    this.subject = 'bf';
    this.focus = behavior.focus.clone();
    this.yaw = behavior.yaw;
    this.yawLock = null;
    this.viewScale = 1;
    this.view = VIEW.butterfly;
    this.viewId = 0;
    this.underLeaf = false;
    this.labels = [];

    this.eggL = [EGG_L[0], EGG_L[1]];
    this.eggOut = [1, 0];
    this.eggG = new THREE.Vector3(1, 0, 0);
    this.eggYaw = 0;
    this.padP = new THREE.Vector3();
    this.padN = new THREE.Vector3(0, -1, 0);
    this.padT = new THREE.Vector3(1, 0, 0);
    this.padH = new THREE.Vector3(1, 0, 0);
    this.perp = new THREE.Vector3(0, 0, 1);
    this.pupaYaw = 0;
    this.pupaArgs = {};
    this.eatT = 0;
    this.cocoonK = 0;
    this.emergeScale = 0.5;
    this.q0 = new THREE.Quaternion();
    this.qEnd = new THREE.Quaternion();
    this.axisX = new THREE.Vector3();
    this.posIn = new THREE.Vector3();
    this.posEnd = new THREE.Vector3();
    this.pivot = new THREE.Vector3();
    this.labelA = new THREE.Vector3();
    this.labelB = new THREE.Vector3();
  }

  // ───────────────────────────── what the page asks for ─────────────────────────────

  setSpecies(spec) {
    this.spec = spec;
    this.young = YOUNG[spec.id];
    this.cat.setSpecies(spec);
    this.egg.setSpecies(spec);
    this.pupa.setSpecies(spec);
    if (this.pupa.root.visible && !this.event) {
      this._attachPupa();
      this._pupa(this.pupaArgs);
    }
  }

  // The thing that can be clicked on and explored right now (nothing, during a change).
  get actor() {
    if (this.event) return null;
    return { butterfly: this.bf, egg: this.egg, caterpillar: this.cat, chrysalis: this.pupa }[this.stage];
  }

  get busy() {
    return !!this.event || this.growFast;
  }

  // Where a fast-forward is heading.
  get dest() {
    return this.target || (this.event ? EVENT_TO[this.event.name] : this.stage);
  }

  get rate() {
    if (this.event) return this.fast ? FAST[this.event.name] : 1;
    return this.growFast ? FAST.grow : 1;
  }

  setMode(id) {
    if (this.event) return;
    const cat = this.cat;
    if (this.stage === 'butterfly') this.beh.setMode(id);
    else if (this.stage === 'caterpillar') {
      cat.sweepExtra = 0;
      this.growFast = false;
      if (id === 'crawl') {
        cat.setPlan({ type: 'loop' });
        cat.eating = false;
        cat.rate = 1.25;
        cat.stopAt = Infinity;
        cat.walking = true;
      } else if (id === 'eat') {
        cat.setPlan({ type: 'rim' });
        this.eatT = 0;
      } else if (id === 'grow') this._growStart(true);
    } else if (this.stage === 'chrysalis') this._cocoon(id === 'compare');
    this.mode = id;
    this.step = 0;
    this.onChange();
  }

  // Play the change to the next stage at a speed you can watch.
  next() {
    if (!this.event) this._startEvent(EVENT_FROM[this.stage], false);
  }

  // Hurry up whatever is happening now.
  skip() {
    if (this.event) this.fast = true;
    else if (this.stage === 'caterpillar' && this.mode === 'grow') this.growFast = true;
    this.onChange();
  }

  // Fast-forward through the life cycle until we reach a stage.
  goTo(stage) {
    this.zipGrow = stage === 'caterpillar';
    if (this.event) {
      this.fast = true;
      this.target = stage === EVENT_TO[this.event.name] ? null : stage;
      this.onChange();
    } else if (stage === this.stage) {
      if (this.stage === 'caterpillar' && this.mode === 'grow') this.skip();
    } else {
      this.target = stage;
      this.growFast = false;
      this._startEvent(EVENT_FROM[this.stage], true);
    }
  }

  // ───────────────────────────── every frame ─────────────────────────────

  update(dt, rdt) {
    if (this.bfOn) {
      this.beh.update(dt);
      this.bf.update(this.beh.pose, dt, rdt);
    }
    if (this.event) this[`_${this.event.name}`](dt);
    else this._stage(dt, rdt);
    this.cat.update(dt, rdt);
    this.egg.update(rdt);
    this.pupa.update(rdt);
    this._track(rdt);
  }

  _track(rdt) {
    const { cat, egg, pupa } = this;
    let target = null;
    if (this.subject === 'bf') {
      this.focus.copy(this.beh.focus);
      this.yaw = this.beh.yaw;
      // Stay close while it comes out of its chrysalis.
      this.viewScale = this.event && this.event.name === 'emerge' ? this.emergeScale : 1;
    } else if (this.subject === 'egg') {
      target = _v.copy(egg.root.position).addScaledVector(egg.normal, egg.h * 0.5);
      this.yaw = this.eggYaw;
      this.viewScale = 0.06;
    } else if (this.subject === 'cat') {
      target = cat.focus;
      this.yaw = this.yawLock === null ? cat.yaw : this.yawLock;
      this.viewScale = 0.06 + 0.5 * cat.k;
    } else if (this.subject === 'pupa') {
      target = pupa.center(_v);
      this.yaw = this.pupaYaw;
      this.viewScale = 0.4;
    } else {
      target = pupa.center(_v).add(pupa.cocoon.position).multiplyScalar(0.5);
      this.yaw = this.pupaYaw;
      this.viewScale = 0.62;
    }
    if (target) this.focus.lerp(target, 1 - Math.exp(-5 * rdt));
    if (this.labels.length) {
      pupa.center(this.labelA).addScaledVector(pupa.A, pupa.len * 0.5 + 0.35);
      pupa.cocoonLabel.getWorldPosition(this.labelB);
    }
  }

  _stage(dt, rdt) {
    const cat = this.cat;
    if (this.stage === 'caterpillar') {
      if (this.mode === 'grow') {
        if (this._growUpdate(dt)) {
          const zip = this.growFast;
          this.growFast = false;
          this.fast = false;
          this.target = null;
          this.setMode(zip ? 'crawl' : 'eat');
        }
      } else if (this.mode === 'eat') {
        // Walk to the edge of the leaf, then eat: a sweep or two of the jaws, a step forward, repeat.
        if (cat.rimDistance(cat.walker.lx, cat.walker.lz) > 0.8 * cat.k + 0.45) {
          cat.eating = false;
          cat.rate = 1.25;
          cat.stopAt = Infinity;
          cat.walking = true;
        } else {
          if (cat.stopAt === Infinity) cat.walking = false;
          cat.eating = 'leaf';
          this.eatT += dt;
          if (cat.atRest && this.eatT > 3) {
            this.eatT = 0;
            cat.rate = 1.1;
            cat.walkCycles(1);
          }
        }
      }
    } else if (this.stage === 'chrysalis') {
      const on = this.mode === 'compare';
      this.cocoonK = damp(this.cocoonK, on ? 1 : 0, 6, rdt);
      this.pupa.cocoon.scale.setScalar(Math.max(1e-3, this.cocoonK));
      if (!on && this.cocoonK < 0.02 && this.pupa.cocoon.visible) this.pupa.showCocoon(false);
    }
  }

  // ───────────────────────────── stage changes ─────────────────────────────

  _phase(name) {
    this.event.phase = name;
    this.event.t = 0;
  }

  _step(i) {
    if (this.step === i) return;
    this.step = i;
    this.onChange();
  }

  _look(view) {
    this.view = view;
    this.viewId++;
  }

  _pupa(args) {
    this.pupaArgs = args;
    this.pupa.set(args);
  }

  _startEvent(name, fast) {
    this.event = { name, phase: '', t: 0 };
    this.fast = fast;
    this.step = 0;
    this.labels = [];
    this[`_${name}Start`]();
    this.onChange();
  }

  _finish() {
    const name = this.event.name;
    this.event = null;
    this._enter(EVENT_TO[name]);
    if (this.target && this.target !== this.stage) this._startEvent(EVENT_FROM[this.stage], true);
    else {
      this.target = null;
      if (!this.growFast) this.fast = false;
      this.onChange();
    }
  }

  _enter(stage) {
    this.stage = stage;
    this.step = 0;
    this.yawLock = null;
    if (stage === 'butterfly') {
      this.mode = 'fly';
      this.subject = 'bf';
      this.underLeaf = false;
      this._look(VIEW.butterfly);
    } else if (stage === 'egg') {
      this.mode = 'rest';
      this.subject = 'egg';
    } else if (stage === 'caterpillar') {
      this.mode = 'grow';
      this.subject = 'cat';
      this.growFast = this.zipGrow || this.target === 'caterpillar';
      this.zipGrow = false;
      this._growStart(false);
      this._look(VIEW.caterpillar);
    } else {
      this.mode = 'rest';
      this.subject = 'pupa';
      this._look(VIEW.chrysalis);
    }
  }

  // ── Butterfly → egg ────────────────────────────────────────────────────────

  _layStart() {
    const L = this.leaf;
    L.reset();
    this.pupa.root.visible = false;
    this.pupa.showCocoon(false);
    this.egg.root.visible = false;
    this.cat.root.visible = false;
    this.underLeaf = false;
    this.cocoonK = 0;
    L.toWorld(EGG_L[0] + LAY_DIR[0] * 1.86, EGG_L[1] + LAY_DIR[1] * 1.86, _v);
    L.dirToWorld(LAY_DIR[0], LAY_DIR[1], _w);
    Object.assign(this.beh.laySpot, { x: _v.x, z: _v.z, yaw: Math.atan2(_w.x, _w.z) });
    this.beh.layAngle = -0.1;
    this.beh.setMode('lay');
    this.subject = 'bf';
    this._phase('approach');
  }

  _placeEgg() {
    const L = this.leaf;
    const [lx, lz] = this.eggL;
    L.toWorld(lx, lz, _v);
    L.normal(lx, lz, _w);
    this.egg.place(_v, _w);
    // The nearest way to the edge of the leaf: the hatchling will head that way.
    this.cat.rimPoint(this.cat.nearestRim(lx, lz), 0, _r4);
    this.eggOut = [_r4[2], _r4[3]];
    L.dirToWorld(_r4[2], _r4[3], this.eggG);
    this.eggG.addScaledVector(_w, -this.eggG.dot(_w)).normalize();
    this.eggYaw = Math.atan2(this.eggG.x, this.eggG.z);
  }

  _lay(dt) {
    const { beh, egg, leaf: L } = this;
    const ev = this.event;
    ev.t += dt;
    if (ev.phase === 'approach') {
      if (beh.state === 'perch' && beh.mode === 'lay') this._phase('taste');
    } else if (ev.phase === 'taste') {
      if (ev.t > 1.3) {
        this._phase('curl');
        this._step(1);
      }
    } else if (ev.phase === 'curl') {
      // Curl the abdomen down until its tip just touches the leaf.
      beh.tailTip(_v);
      const gap = _v.y - L.height(_v.x, _v.z) - egg.h * 0.5;
      beh.layAngle = clamp(beh.layAngle - gap * 5 * dt, -1.0, -0.05);
      if (ev.t > 1.5 && !ev.laid) {
        ev.laid = true;
        L.toLocal(_v.x, _v.z, this.eggL);
        this._placeEgg();
        egg.root.visible = true;
      }
      if (ev.laid) egg.set(0, 0, smooth((ev.t - 1.5) / 0.7));
      if (ev.t > 2.7) this._phase('lift');
    } else if (ev.phase === 'lift') {
      beh.layAngle = damp(beh.layAngle, -0.1, 5, dt);
      if (ev.t > 0.8) {
        beh.setMode('fly');
        this.subject = 'egg';
        this._look(VIEW.egg);
        this._phase('leave');
        this._step(2);
      }
    } else if (ev.t > 2.6) {
      this.bf.root.visible = false;
      this.bfOn = false;
      this._finish();
    }
  }

  // ── Egg → caterpillar ──────────────────────────────────────────────────────

  _hatchStart() {
    const { cat, egg } = this;
    cat.setInstar(1);
    cat.setK(INSTAR_K[0]);
    cat.spawnHatch(egg.root.position, egg.normal, this.eggG, egg.h, egg.r);
    cat.root.visible = false;
    this.subject = 'egg';
    this._phase('ripen');
  }

  _hatch(dt) {
    const { cat, egg } = this;
    const ev = this.event;
    const [lx, lz] = this.eggL;
    const [ox, oz] = this.eggOut;
    ev.t += dt;
    if (ev.phase === 'ripen') {
      egg.set(smooth(ev.t / 3), 0, 1);
      if (ev.t > 3) {
        this._phase('chew');
        this._step(1);
      }
    } else if (ev.phase === 'chew') {
      egg.set(1, 0.27 * smooth(ev.t / 2.6), 1);
      if (ev.t > 0.9) cat.root.visible = true;
      if (ev.t > 2.6) {
        cat.setPlan({ type: 'goto', x: lx + ox * 0.36, z: lz + oz * 0.36 });
        cat.rate = 5;
        cat.stopAt = Infinity;
        cat.walking = true;
        this.yawLock = this.eggYaw;
        this.subject = 'cat';
        this._phase('out');
      }
    } else if (ev.phase === 'out') {
      if (cat.plan.done) {
        cat.setPlan({ type: 'goto', x: lx + ox * (egg.r + 0.035), z: lz + oz * (egg.r + 0.035) });
        this._phase('back');
      }
    } else if (ev.phase === 'back') {
      if (cat.plan.done) {
        cat.walking = false;
        this._phase('shell');
        this._step(2);
      }
    } else {
      cat.eating = 'shell';
      egg.set(1, lerp(0.27, 1, smooth(ev.t / 4)), 1);
      if (ev.t > 4) {
        egg.root.visible = false;
        cat.eating = false;
        this._finish();
      }
    }
  }

  // ── Growing (part of being a caterpillar) ──────────────────────────────────

  _growStart(restart) {
    const cat = this.cat;
    if (restart) {
      cat.setInstar(1);
      cat.setK(INSTAR_K[0]);
    }
    this.grow = { u: restart ? 0 : growthAt(cat.k), pause: 0 };
    cat.sweepExtra = 0;
    cat.setPlan({ type: 'rim' });
    cat.eating = 'leaf';
    cat.stopAt = Infinity;
    cat.walking = true;
  }

  _growUpdate(dt) {
    const cat = this.cat;
    const g = this.grow;
    if (g.pause > 0) {
      g.pause -= dt;
      if (g.pause <= 0) {
        cat.walking = true;
        cat.eating = 'leaf';
      }
      return false;
    }
    g.u = Math.min(1, g.u + dt / GROW_T);
    let i = 0;
    while (i < 4 && g.u >= GROW_B[i + 1]) i++;
    if (i + 1 > cat.instar) {
      // Too big for its skin: stop, split it, and step out a size larger.
      cat.setInstar(i + 1, true);
      cat.walking = false;
      cat.eating = false;
      g.pause = 0.9;
      if (!this.event) this._step(i);
    }
    cat.setK(lerp(INSTAR_K[i], INSTAR_K[i + 1], (g.u - GROW_B[i]) / (GROW_B[i + 1] - GROW_B[i])));
    cat.rate = clamp(0.32 / (0.42 * cat.k), 1.2, 5.5);
    return g.u >= 1;
  }

  // ── Caterpillar → chrysalis ────────────────────────────────────────────────

  _pupateStart() {
    const cat = this.cat;
    this.growFast = false;
    if (cat.k < 0.999) {
      this._growStart(false);
      this._phase('grow');
      this.step = 5;
    } else this._pupateWalk();
  }

  _pupateWalk() {
    const cat = this.cat;
    cat.eating = false;
    cat.sweepExtra = 0;
    cat.rimPoint(cat.nearestRim(CROSS_NEAR[0], CROSS_NEAR[1]), 0, _r4);
    const E = [_r4[0], _r4[1]];
    const o = [_r4[2], _r4[3]];
    cat.setPlan({ type: 'under', E, o, U: [E[0] - o[0] * 2, E[1] - o[1] * 2] });
    cat.rate = 2.4;
    cat.stopAt = Infinity;
    cat.walking = true;
    this._phase('walk');
    this._step(0);
  }

  // Work out how the chrysalis will sit, from where the silk button is.
  _attachPupa() {
    const { pupa, padP, padN, padT } = this;
    const A = _x;
    const Vn = _y;
    this.padH.copy(padT).setY(0).normalize();
    if (pupa.isGirdle) {
      A.copy(padT).multiplyScalar(Math.cos(GIRDLE_TILT)).addScaledVector(padN, Math.sin(GIRDLE_TILT));
      Vn.copy(padN).multiplyScalar(-Math.cos(GIRDLE_TILT)).addScaledVector(padT, Math.sin(GIRDLE_TILT));
    } else {
      A.copy(DOWN);
      Vn.copy(this.padH);
    }
    pupa.attach(padP, A, Vn, padN);
    // Look at it side-on, from whichever side has the middle of the garden behind the camera.
    this.perp.crossVectors(this.padH, UP).normalize();
    if (this.perp.x * -padP.x + this.perp.z * -padP.z < 0) this.perp.negate();
    this.pupaYaw = Math.atan2(this.perp.x, this.perp.z);
  }

  _pupate(dt) {
    const { cat, pupa } = this;
    const ev = this.event;
    const hangs = !pupa.isGirdle;
    ev.t += dt;
    if (ev.phase === 'grow') {
      if (this._growUpdate(dt * 2.5)) this._pupateWalk();
    } else if (ev.phase === 'walk') {
      if (cat.plan.stage >= 2 && !this.underLeaf) {
        this.underLeaf = true;
        this.leaf.dirToWorld(cat.plan.o[0], cat.plan.o[1], _v);
        this.yawLock = Math.atan2(_v.x, _v.z);
        this._look(VIEW.under);
      }
      if (cat.plan.done) {
        cat.walking = false;
        this._phase('stop');
      }
    } else if (ev.phase === 'stop') {
      if (cat.atRest) {
        cat.trailAt(cat.frontS, this.padP, this.padN);
        cat.trailAt(cat.frontS + 0.2, _v, _u);
        cat.trailAt(cat.frontS - 0.2, _w, _u);
        this.padT.subVectors(_v, _w).normalize();
        this._attachPupa();
        this._pupa({ body: false, pad: 0, girdle: 0 });
        pupa.root.visible = true;
        this.yawLock = this.pupaYaw;
        this._look(VIEW.chrysalis);
        this._phase('spin');
        this._step(1);
      }
    } else if (ev.phase === 'spin') {
      cat.sweepExtra = 0.5 * Math.sin(ev.t * 6.5) * smooth(ev.t * 2) * smooth((3 - ev.t) * 2);
      this._pupa({ body: false, pad: smooth(ev.t / 2.8), girdle: 0 });
      if (ev.t > 3) {
        cat.sweepExtra = 0;
        cat.rate = 1.8;
        cat.walkCycles(10);
        this._phase('advance');
      }
    } else if (ev.phase === 'advance') {
      if (cat.atRest) {
        cat.hang = { P: this.padP.clone(), dir: pupa.A.clone(), dorsal: pupa.Vn.clone().negate(), fwd: pupa.Vn.clone(), curl: hangs ? 1 : 0, peel: 0 };
        this._phase('peel');
        this._step(2);
      }
    } else if (ev.phase === 'peel') {
      cat.hang.peel = smooth(ev.t / 3.2);
      this._pupa({ body: false, pad: 1, girdle: smooth(ev.t / 2.6) });
      if (ev.t > 3.2) this._phase('hold');
    } else if (ev.phase === 'hold') {
      if (ev.t > (hangs ? 2.4 : 1.4)) {
        this._phase('shed');
        this._step(3);
      }
    } else if (ev.phase === 'shed') {
      // The J straightens, then the skin is worked up toward the tail, uncovering the chrysalis.
      if (hangs) cat.hang.curl = lerp(1, 0.06, smooth(ev.t));
      cat.shrink = 1 - 0.9 * smooth((ev.t - 1) / 3.8);
      ev.long = (CAT_LEN + 0.3) / (pupa.crem + pupa.len);
      this._pupa({ body: ev.t > 1, long: ev.long, thin: 0.68, reveal: 0.05 + CAT_LEN * cat.shrink * 0.98, fresh: 1, gold: 0 });
      if (ev.t > 4.9) {
        this.subject = 'pupa';
        this._phase('harden');
        this._step(4);
      }
    } else {
      const e = smooth(ev.t / 3.4);
      cat.dropY = 5 * ev.t * ev.t;
      if (ev.t > 1.1) cat.root.visible = false;
      this._pupa({
        long: lerp(ev.long, 1, e),
        thin: lerp(0.68, 1, e),
        fresh: 1 - smooth(ev.t / 4),
        twist: 0.5 * Math.sin(ev.t * 8.5) * (1 - smooth(ev.t / 2.2)),
        gold: smooth((ev.t - 2.6) / 1.6),
      });
      if (ev.t > 4.6) {
        cat.root.visible = false;
        this._pupa({});
        this._finish();
      }
    }
  }

  // ── Chrysalis → butterfly ──────────────────────────────────────────────────

  _emergeStart() {
    const { pupa, beh, bf } = this;
    pupa.showCocoon(false);
    this.cocoonK = 0;
    this.sc = beh.startScript();
    bf.root.visible = true;
    this.bfOn = true;
    const { P, A, Vn } = pupa;
    // Folded inside: head toward the far end of the shell, belly against its belly side.
    _y.copy(Vn).negate();
    this.axisX.crossVectors(_y, A).normalize();
    _m.makeBasis(this.axisX, _y, A);
    this.q0.setFromRotationMatrix(_m);
    this.posIn.copy(P).addScaledVector(A, pupa.crem + pupa.len - 1.14);
    this.pivot.copy(P).addScaledVector(A, pupa.crem + pupa.len * 0.95).addScaledVector(Vn, 0.2);
    // (Belted kinds walk out along the leaf instead, and hang beneath it.)
    _x.crossVectors(this.padN, this.padT).normalize();
    _m.makeBasis(_x, this.padN, this.padT);
    this.qEnd.setFromRotationMatrix(_m);
    this.posEnd.copy(P).addScaledVector(this.padT, pupa.crem + pupa.len + 1.3).addScaledVector(this.padN, 0.92);
    this.sc.yaw = this.pupaYaw;
    this.sc.coil = 0.12;
    this._emergePose(0, 0);
    this.subject = 'pupa';
    this.underLeaf = true;
    this._look(VIEW.emerge);
    this._phase('clear');
  }

  // out: 0 folded inside … 1 hanging outside. grown: how far the wings have been pumped up.
  _emergePose(out, grown) {
    const { pupa, bf, sc } = this;
    const hangs = !pupa.isGirdle;
    if (hangs) {
      // Slide down out of the split, then swing up to cling to the empty shell.
      _q.setFromAxisAngle(this.axisX, TURN_OUT * smooth((out - 0.22) / 0.78));
      sc.quat.copy(_q).multiply(this.q0);
      sc.pos.copy(this.posIn).addScaledVector(pupa.A, 0.55 * smooth(out / 0.3)).sub(this.pivot).applyQuaternion(_q).add(this.pivot);
    } else {
      const e = smooth(out);
      sc.quat.slerpQuaternions(this.q0, this.qEnd, e);
      sc.pos.lerpVectors(this.posIn, this.posEnd, e).addScaledVector(this.padN, 0.3 * Math.sin(Math.PI * e));
    }
    const w = smooth((out - 0.35) / 0.65);
    sc.scale = lerp(0.7, 1, smooth(out / 0.8));
    sc.flap = lerp(-1.25, bf.closedAngle - 0.05, w);
    sc.sweepFore = lerp(-1.3, hangs ? -0.75 : -0.4, w);
    sc.sweepHind = lerp(-1.0, hangs ? -0.45 : -0.12, w);
    sc.wingGrow = grown;
    sc.abFat = lerp(1.45, 1, grown);
    sc.abdomen = -0.12;
    sc.antLift = lerp(1.1, 0.3, w);
    sc.tuck = 1 - w;
    const to = hangs ? FEET_GRIP : FEET_UNDER;
    bf.legs.forEach((leg, i) => {
      const a = FEET_TUCK[leg.pair];
      const b = to[leg.pair];
      sc.feet[i].set(leg.side * lerp(a[0], b[0], w), lerp(a[1], b[1], w), lerp(a[2], b[2], w));
    });
    // Wings hang down as they fill, so look a little lower and from a little further back.
    sc.focus.copy(sc.pos).addScaledVector(DOWN, 1.3 * grown);
    this.emergeScale = 0.5 + 0.42 * grown;
  }

  _emerge(dt) {
    const { pupa, beh, bf, sc } = this;
    const ev = this.event;
    const hangs = !pupa.isGirdle;
    ev.t += dt;
    if (ev.phase === 'clear') {
      const e = smooth(ev.t / 4.5);
      this._pupa({ clear: e, gold: 1 - e });
      this._emergePose(0, 0);
      if (ev.t > 4.5) {
        this.subject = 'bf';
        this._phase('out');
        this._step(1);
      }
    } else if (ev.phase === 'out') {
      const e = clamp(ev.t / 4.4, 0, 1);
      this._pupa({ clear: 1, gold: 0, thin: lerp(1, 0.9, e) });
      this._emergePose(e, 0);
      if (e >= 1) {
        this._phase('pump');
        this._step(2);
      }
    } else if (ev.phase === 'pump') {
      this._emergePose(1, smooth(ev.t / 8));
      sc.coil = 0.5 + 0.5 * Math.cos(ev.t * 2.6);
      if (ev.t > 9) {
        this._phase('dry');
        this._step(3);
      }
    } else if (ev.phase === 'dry') {
      // Slow fanning while the wings stiffen, settling into an ordinary resting pose.
      this._emergePose(1, 1);
      const settle = smooth(ev.t / 2.5);
      const fan = Math.max(0, Math.sin(ev.t * 2.1)) ** 2;
      sc.flap = lerp(bf.closedAngle - 0.03, 0.8, fan * settle * (ev.t < 5.2 ? 1 : 0));
      sc.sweepFore = lerp(sc.sweepFore, -0.28, settle);
      sc.sweepHind = lerp(sc.sweepHind, 0, settle);
      sc.coil = damp(sc.coil, 1, 4, dt);
      if (ev.t > 6) {
        const out = new THREE.Vector3().copy(this.padH).multiplyScalar(-0.85).addScaledVector(this.perp, 0.4);
        out.y = hangs ? -0.3 : -0.45;
        beh.endScript('fly', out.normalize());
        this._pupa({ clear: 1, gold: 0, thin: 0.9 });
        this._finish();
      }
    }
  }

  // ── A moth's cocoon, to compare ────────────────────────────────────────────

  _cocoon(on) {
    const { pupa, leaf: L } = this;
    if (on) {
      L.toLocal(this.padP.x, this.padP.z, _l2);
      const d = L.dirToLocal(this.padH.x, this.padH.z);
      L.toWorld(_l2[0] + d[0] * 2.9, _l2[1] + d[1] * 2.9, _v);
      pupa.cocoon.position.copy(_v).y -= 0.86;
      _w.crossVectors(this.perp, UP);
      _m.makeBasis(this.perp, UP, _w);
      pupa.cocoon.quaternion.setFromRotationMatrix(_m);
      pupa.showCocoon(true);
      this.subject = 'pair';
      this.labels = [
        { text: 'Chrysalis', at: this.labelA },
        { text: 'Cocoon (a moth’s)', at: this.labelB },
      ];
    } else {
      this.subject = 'pupa';
      this.labels = [];
    }
  }
}
