// How the butterfly moves: where it is in the garden, and the pose of every moving part.
//
// Flight notes (what the numbers below are imitating):
//  • Wings sweep from nearly touching above the back to well below level, several times a second.
//  • Wings are bendy: the tips and trailing edges lag behind the base on every stroke.
//  • The body is light, so every downstroke bounces it upward and every upstroke lets it sink.
//  • The body tilts nose-up through the downstroke, and the abdomen swings the other way to balance.

import * as THREE from 'three';
import { BODY } from './bodyspec.js';

const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
const damp = (cur, target, rate, dt) => lerp(cur, target, 1 - Math.exp(-rate * dt));
const wrapPi = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
const dampAngle = (cur, target, rate, dt) => cur + wrapPi(target - cur) * (1 - Math.exp(-rate * dt));
// An ease from 0 to 1 with chosen starting and ending speeds.
const ease = (u, m0, m1) => {
  const u2 = u * u;
  const u3 = u2 * u;
  return (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) + (u3 - u2) * m1;
};

export const AIR_MODES = { fly: true, glide: true };

// How high the body is carried above the surface it stands on.
const STAND = { sip: 1.0, walk: 0.92, bask: 0.78, lay: 1.12 };
const standHeight = (mode, t) => STAND[mode] + (mode === 'walk' ? 0.025 * Math.sin(((TAU * t) / WALK.cycle) * 2) : 0);

const FLY_SPEED = 30;
const TRANSIT_SPEED = 24;
export const WALK = { speed: 2.2, cycle: 0.5, duty: 0.62, radius: 2.6, lift: 0.3 };

// Where each foot rests when standing: [sideways, forward] for the front, middle and hind pair.
const NEUTRAL6 = [
  [0.95, 1.7],
  [1.45, 0.5],
  [1.2, -0.95],
];
const NEUTRAL4 = [
  [0.3, 1.0],
  [1.35, 1.1],
  [1.3, -0.65],
];
// Where the feet tuck away in flight (body space).
const TUCK = [
  [0.2, -0.52, 1.02],
  [0.26, -0.6, 0.62],
  [0.24, -0.56, -0.25],
];
const TUCK_SMALL = [0.11, -0.46, 0.98];

const SIP_YAW = -2.2;
const BASK_YAW = 0.9;

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _inv = new THREE.Matrix4();
const _pp = { pos: new THREE.Vector3(), yaw: 0 };
const _pp2 = { pos: new THREE.Vector3(), yaw: 0 };
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _qa = new THREE.Quaternion();

export class Behavior {
  constructor(bf, garden) {
    this.bf = bf;
    this.garden = garden;
    this.mode = 'fly';
    this.state = 'air'; // 'air' (circling), 'transit' (flying to or from a perch), 'perch'
    this.s = 0.6;
    this.pos = new THREE.Vector3();
    this.dir = new THREE.Vector3(0, 0, 1);
    this.focus = new THREE.Vector3();
    this.yaw = 0;
    this.roll = 0;
    this.climb = 0;
    this.flight = 1;
    this.phase = 0;
    this.beats = 0;
    this.glide = 0;
    this.gliding = false;
    this.glideT = 0;
    this.sink = 0;
    this.t = 0;
    this.perchT = 0;
    this.perchMode = 'sip';
    this.pendingPerch = null;
    this.coil = 1;
    this.nectar = 0;
    this.crop = 0.12;
    this.heart = 0;
    this.feetW = Array.from({ length: 6 }, () => new THREE.Vector3());
    // Egg laying: where to stand, and how far the abdomen is curled down.
    this.laySpot = { x: 0, z: 0, yaw: 0 };
    this.layAngle = -0.1;
    // Scripted poses (coming out of the chrysalis), and the blend back to normal afterwards.
    this.script = null;
    this.blendQ = new THREE.Quaternion();
    this.blendT = 0;
    this.takeoffDir = null;
    this.pose = {
      flap: 0,
      twist: 0,
      sweepFore: 0,
      sweepHind: 0,
      flexSpan: 0,
      flexChord: 0,
      abdomen: 0,
      antLift: 0.2,
      antSpread: 0.28,
      antWave: [0, 0],
      coil: 1,
      probe: 0,
      feet: Array.from({ length: 6 }, () => new THREE.Vector3()),
      tuck: 1,
      heart: 0,
      downMuscle: 0,
      upMuscle: 0,
      crop: 0.12,
      nectar: 0,
      wingGrow: 1,
      abFat: 1,
    };
    this._loop(this.s, this.pos);
    this._loopDir(this.s, this.dir);
    this.yaw = Math.atan2(this.dir.x, this.dir.z);
    this.focus.copy(this.pos);
  }

  // The lazy circuit the butterfly flies around the garden.
  _loop(s, out) {
    return out.set(
      34 * Math.cos(s) + 5 * Math.sin(2 * s),
      17 + 2.2 * Math.sin(2 * s + 0.5) + 1.0 * Math.sin(3 * s),
      27 * Math.sin(s) + 5 * Math.cos(2 * s + 1.3),
    );
  }

  _loopDir(s, out) {
    this._loop(s + 0.002, _a);
    this._loop(s - 0.002, _b);
    out.subVectors(_a, _b);
    const len = out.length();
    out.divideScalar(len);
    return len / 0.004;
  }

  _nearestLoop(p) {
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < 120; i++) {
      const s = (i / 120) * TAU;
      const d = this._loop(s, _a).distanceToSquared(p);
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    return best;
  }

  _surface(mode) {
    const g = this.garden;
    return mode === 'sip' ? g.flower : mode === 'bask' ? g.rock : g.leaf;
  }

  // Where the butterfly stands (and which way it faces) for a perched mode at time t.
  _perchPose(mode, t, out) {
    const surf = this._surface(mode);
    let x;
    let z;
    let yaw;
    if (mode === 'sip') {
      yaw = SIP_YAW;
      x = surf.center.x - Math.sin(yaw) * 1.55;
      z = surf.center.z - Math.cos(yaw) * 1.55;
    } else if (mode === 'bask') {
      yaw = BASK_YAW;
      x = surf.center.x - Math.sin(yaw) * 0.3;
      z = surf.center.z - Math.cos(yaw) * 0.3;
    } else if (mode === 'lay') {
      yaw = this.laySpot.yaw;
      x = this.laySpot.x;
      z = this.laySpot.z;
    } else {
      const a = 0.4 + (WALK.speed / WALK.radius) * t;
      x = surf.center.x + WALK.radius * Math.cos(a);
      z = surf.center.z + 0.3 + WALK.radius * Math.sin(a);
      yaw = -a;
    }
    out.pos.set(x, surf.height(x, z), z);
    out.yaw = yaw;
    return out;
  }

  _footAt(mode, pp, leg, out) {
    const n = (this.bf.reducedFront ? NEUTRAL4 : NEUTRAL6)[leg.pair];
    const lx = leg.side * n[0];
    const lz = n[1];
    const cs = Math.cos(pp.yaw);
    const sn = Math.sin(pp.yaw);
    const x = pp.pos.x + lx * cs + lz * sn;
    const z = pp.pos.z - lx * sn + lz * cs;
    return out.set(x, this._surface(mode).height(x, z), z);
  }

  // Walking uses the insect "alternating tripod": front+hind on one side move with the middle
  // leg of the other side, so three feet are always planted.
  _walkFoot(leg, t, out) {
    const off = (leg.pair + (leg.side > 0 ? 0 : 1)) % 2 ? 0.5 : 0;
    const cyc = t / WALK.cycle + off + 1000;
    const n = Math.floor(cyc);
    const ph = cyc - n;
    const plant = (k, target) => {
      const tp = (k - off - 1000) * WALK.cycle + (WALK.duty * WALK.cycle) / 2;
      return this._footAt('walk', this._perchPose('walk', tp, _pp2), leg, target);
    };
    plant(n, out);
    if (ph > WALK.duty) {
      const s = (ph - WALK.duty) / (1 - WALK.duty);
      plant(n + 1, _w);
      out.lerp(_w, smooth(s));
      out.y += WALK.lift * Math.sin(Math.PI * s);
    }
    return out;
  }

  _feetWorld(mode, t) {
    const legs = this.bf.legs;
    if (mode === 'walk') {
      legs.forEach((leg, i) => this._walkFoot(leg, t, this.feetW[i]));
    } else {
      this._perchPose(mode, t, _pp);
      legs.forEach((leg, i) => this._footAt(mode, _pp, leg, this.feetW[i]));
    }
  }

  _startTransit(end, endDir, landing, then) {
    const p0 = this.pos.clone();
    const dist = p0.distanceTo(end);
    const k = clamp(dist * 0.4, 3.5, 15);
    const p1 = p0.clone();
    if (this.takeoffDir) {
      p1.addScaledVector(this.takeoffDir, k * 0.75);
      this.takeoffDir = null;
    } else if (this.state === 'perch') {
      p1.x += Math.sin(this.yaw) * k * 0.35;
      p1.z += Math.cos(this.yaw) * k * 0.35;
      p1.y += k * 0.8;
    } else {
      p1.addScaledVector(this.dir, k);
    }
    const p2 = end.clone().addScaledVector(endDir, -k * (landing ? 0.7 : 1));
    if (landing) p2.y += k * 0.55;
    const curve = new THREE.CubicBezierCurve3(p0, p1, p2, end.clone());
    const fromPerch = this.state === 'perch';
    this.tr = {
      curve,
      u: 0,
      dur: curve.getLength() / TRANSIT_SPEED,
      landing,
      then,
      endYaw: Math.atan2(endDir.x, endDir.z),
      m0: fromPerch ? 0.12 : 1.25,
      m1: landing ? 0.12 : 1.25,
    };
    this.state = 'transit';
    this.sink = 0;
  }

  setMode(mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    if (AIR_MODES[mode]) {
      if (this.state === 'air' || (this.state === 'transit' && this.tr.then === 'air')) return;
      const s = this._nearestLoop(this.pos) + 0.6;
      const end = this._loop(s, new THREE.Vector3());
      const dir = new THREE.Vector3();
      this._loopDir(s, dir);
      this._startTransit(end, dir, false, 'air');
      this.tr.s = s;
      this.pendingPerch = null;
    } else {
      const pp = this._perchPose(mode, 0, _pp);
      const dir = new THREE.Vector3(Math.sin(pp.yaw), 0, Math.cos(pp.yaw));
      const end = pp.pos.clone();
      end.y += standHeight(mode, 0);
      this._startTransit(end, dir, true, 'perch');
      this.pendingPerch = mode;
    }
  }

  _arrive() {
    const tr = this.tr;
    if (tr.then === 'air') {
      this.state = 'air';
      this.s = tr.s;
    } else {
      this.state = 'perch';
      this.perchT = 0;
      this.yaw = tr.endYaw;
    }
    this.tr = null;
  }

  // Where the tip of the abdomen is in the world.
  tailTip(out) {
    return this.bf.abdomen.localToWorld(out.set(0, -0.03, -BODY.abLen));
  }

  // Hand the butterfly over to a script: the caller fills in the returned pose every frame.
  startScript() {
    this.state = 'script';
    this.mode = 'script';
    this.tr = null;
    this.pendingPerch = null;
    this.flight = 0;
    this.glide = 0;
    this.gliding = false;
    this.script = {
      pos: new THREE.Vector3(),
      focus: new THREE.Vector3(),
      quat: new THREE.Quaternion(),
      yaw: 0,
      flap: 0,
      sweepFore: 0,
      sweepHind: 0,
      abdomen: -0.1,
      antLift: 0.25,
      coil: 1,
      tuck: 1,
      wingGrow: 1,
      abFat: 1,
      scale: 1,
      feet: Array.from({ length: 6 }, () => new THREE.Vector3()),
    };
    return this.script;
  }

  // Let go and fly off in direction out, easing from the scripted pose into normal flight.
  endScript(mode, out) {
    const { bf } = this;
    bf.legs.forEach((leg, i) => this.feetW[i].copy(this.pose.feet[i]).applyMatrix4(bf.body.matrixWorld));
    this.blendQ.copy(this.script.quat);
    this.blendT = 1;
    bf.root.scale.setScalar(1);
    this.coil = this.script.coil;
    this.yaw = Math.atan2(out.x, out.z);
    this.script = null;
    this.state = 'perch';
    this.perchMode = 'sip';
    this.perchT = 0;
    this.mode = '';
    this.takeoffDir = out.clone();
    this.setMode(mode);
  }

  _updateScript(dt) {
    const { bf, pose } = this;
    const sc = this.script;
    this.pos.copy(sc.pos);
    this.focus.copy(sc.focus);
    this.yaw = sc.yaw;
    this.flight = this.roll = this.climb = 0;
    bf.root.position.copy(sc.pos);
    bf.root.quaternion.copy(sc.quat);
    bf.root.scale.setScalar(sc.scale);
    bf.body.position.set(0, 0, 0);
    bf.body.rotation.set(0, 0, 0);
    pose.flap = sc.flap;
    pose.twist = 0;
    pose.sweepFore = sc.sweepFore;
    pose.sweepHind = sc.sweepHind;
    pose.flexSpan = 0.02;
    pose.flexChord = 0;
    pose.abdomen = sc.abdomen;
    pose.antLift = sc.antLift;
    pose.antSpread = 0.28;
    pose.antWave[0] = pose.antWave[1] = 0;
    pose.coil = sc.coil;
    pose.probe = 0;
    pose.tuck = sc.tuck;
    pose.wingGrow = sc.wingGrow;
    pose.abFat = sc.abFat;
    bf.legs.forEach((leg, i) => {
      if (bf.reducedFront && leg.pair === 0) pose.feet[i].set(leg.side * TUCK_SMALL[0], TUCK_SMALL[1], TUCK_SMALL[2]);
      else pose.feet[i].copy(sc.feet[i]);
    });
    this.heart += dt * TAU * 1.4;
    pose.heart = this.heart;
    pose.downMuscle = pose.upMuscle = 0;
    pose.nectar = 0;
    pose.crop = this.crop;
    bf.root.updateMatrixWorld(true);
  }

  update(dt) {
    const { bf, pose } = this;
    const spec = bf.spec;
    this.t += dt;
    if (this.state === 'script') {
      this._updateScript(dt);
      return;
    }
    const prevYaw = this.yaw;
    pose.wingGrow = 1;
    pose.abFat = 1;

    // ── Where is it?
    if (this.state === 'air') {
      const rate = this._loopDir(this.s, this.dir);
      this.s += (FLY_SPEED * dt) / rate;
      this._loop(this.s, this.pos);
      this._loopDir(this.s, this.dir);
      this.yaw = Math.atan2(this.dir.x, this.dir.z);
      this.sink = clamp(this.sink + (this.gliding ? -1.3 : 3.5) * dt, -2.6, 0);
      this.pos.y += this.sink;
    } else if (this.state === 'transit') {
      const tr = this.tr;
      tr.u = Math.min(1, tr.u + dt / tr.dur);
      const e = clamp(ease(tr.u, tr.m0, tr.m1), 0, 1);
      tr.curve.getPoint(e, this.pos);
      tr.curve.getTangent(e, this.dir);
      let yawT = Math.hypot(this.dir.x, this.dir.z) > 0.2 ? Math.atan2(this.dir.x, this.dir.z) : this.yaw;
      if (tr.landing && tr.u > 0.72) yawT = tr.endYaw;
      this.yaw = dampAngle(this.yaw, yawT, 7, dt);
      if (tr.u >= 1) this._arrive();
    } else {
      this.perchT += dt;
      this._perchPose(this.mode, this.perchT, _pp);
      this.pos.copy(_pp.pos);
      this.pos.y += standHeight(this.mode, this.perchT);
      this.yaw = _pp.yaw;
      this.dir.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    }

    const airborne = this.state !== 'perch';
    let fTarget = airborne ? 1 : 0;
    if (this.state === 'transit' && this.tr.landing && this.tr.u > 0.9) fTarget = 0.3;
    this.flight = damp(this.flight, fTarget, 7, dt);
    const k = smooth(this.flight);
    if (this.pendingPerch && (this.flight > 0.9 || this.state === 'perch')) {
      this.perchMode = this.pendingPerch;
      this.pendingPerch = null;
      this.perchT = 0;
    }

    // ── Wingbeat clock, and the flap-flap-gliiide rhythm of glide mode.
    const wantGlide = this.mode === 'glide' && this.state === 'air';
    if (this.gliding) {
      this.glideT -= dt;
      if (!wantGlide || this.glideT <= 0) {
        this.gliding = false;
        this.phase = -Math.PI / 2;
        this.beats = 0;
      }
    }
    if (airborne && !this.gliding) {
      const before = Math.floor((this.phase - Math.PI / 2) / TAU);
      this.phase += TAU * spec.flapHz * dt;
      if (Math.floor((this.phase - Math.PI / 2) / TAU) > before) {
        this.beats++;
        if (wantGlide && this.beats >= 4) {
          this.gliding = true;
          this.glideT = 1.8;
          this.phase = Math.PI / 2;
        }
      }
      if (this.phase > TAU * 64) this.phase -= TAU * 64;
    }
    this.glide = damp(this.glide, this.gliding ? 1 : 0, 9, dt);
    const g = this.glide;
    const beat = 1 - g;
    const c = Math.cos(this.phase);
    const sn = Math.sin(this.phase);

    // ── Wings in the air.
    const airFlap = lerp(0.4 + 0.96 * c, 0.3 + 0.04 * Math.sin(this.t * 1.3), g);
    const airTwist = 0.22 * sn * beat + 0.03 * g;
    const airSweepF = (0.07 + 0.07 * sn) * beat + 0.1 * g;
    const airSweepH = (-0.03 - 0.06 * sn) * beat - 0.04 * g;
    const airFlexS = 0.34 * sn * beat + 0.05;
    const airFlexC = 0.3 * sn * beat;

    // ── Wings and stance on a perch.
    const closed = bf.closedAngle;
    const pt = this.perchT;
    const pm = this.perchMode;
    let pFlap;
    let pSweepF;
    let pSweepH = 0;
    let pPitch;
    let pAb;
    let pAntLift = 0.25;
    let waveL = 0;
    let waveR = 0;
    if (pm === 'sip') {
      const w = Math.pow(0.5 - 0.5 * Math.cos((TAU * pt) / 3.6), 1.6);
      pFlap = lerp(closed - 0.03, 0.55, w);
      pSweepF = lerp(-0.28, 0.04, w);
      pPitch = -0.07;
      pAb = -0.14 + 0.025 * Math.sin(pt * 3.1);
      pAntLift = 0.45;
    } else if (pm === 'walk') {
      const w = Math.pow(Math.max(0, Math.sin((TAU * pt) / 6)), 4);
      const step = (TAU * pt) / WALK.cycle;
      pFlap = lerp(closed - 0.04, 0.95, w);
      pSweepF = lerp(-0.26, 0, w);
      pPitch = 0.05;
      pAb = -0.1 + 0.03 * Math.sin(step);
      waveL = 0.14 * Math.sin(step);
      waveR = -waveL;
      pAntLift = 0.35;
    } else if (pm === 'lay') {
      pFlap = closed - 0.32 + 0.06 * Math.sin(pt * 11);
      pSweepF = -0.12;
      pPitch = -0.1;
      pAb = this.layAngle;
      pAntLift = 0.4;
    } else {
      const flick = Math.pow(Math.max(0, Math.sin((TAU * pt) / 7)), 12);
      pFlap = 0.09 + 0.05 * Math.sin(pt * 0.9) + 0.5 * flick;
      pSweepF = 0.1;
      pSweepH = -0.06;
      pPitch = 0.04;
      pAb = -0.06;
    }

    pose.flap = lerp(pFlap, airFlap, k);
    pose.twist = airTwist * k;
    pose.sweepFore = lerp(pSweepF, airSweepF, k);
    pose.sweepHind = lerp(pSweepH, airSweepH, k);
    pose.flexSpan = lerp(0.02, airFlexS, k);
    pose.flexChord = airFlexC * k;
    pose.abdomen = lerp(pAb, 0.04 - 0.2 * c * beat, k);
    pose.antLift = lerp(pAntLift, 0.12, k);
    pose.antSpread = 0.28;
    pose.antWave[0] = waveL * (1 - k) + 0.03 * sn * k;
    pose.antWave[1] = waveR * (1 - k) + 0.03 * sn * k;

    // ── Whole-body motion.
    this.climb = damp(this.climb, airborne ? Math.asin(clamp(this.dir.y, -1, 1)) : 0, 5, dt);
    const yawRate = dt > 0 ? wrapPi(this.yaw - prevYaw) / dt : 0;
    const rollT = airborne ? clamp(-yawRate * 0.3, -0.45, 0.45) + 0.05 * Math.sin(this.t * 1.1) * g : 0;
    this.roll = damp(this.roll, rollT, 4, dt);
    const airPitch = lerp(0.3 - 0.2 * c, 0.07, g) + this.climb * 0.55;
    const pitch = lerp(pPitch, airPitch, k);
    const bob = -0.42 * c * beat * k;
    const wander = (0.5 * Math.sin(this.t * 1.3) + 0.3 * Math.sin(this.t * 2.9 + 1)) * k;
    bf.root.position.copy(this.pos);
    bf.root.rotation.set(0, this.yaw, this.roll, 'YXZ');
    if (this.blendT > 0) {
      this.blendT -= dt / 0.9;
      _qa.copy(bf.root.quaternion);
      bf.root.quaternion.slerpQuaternions(_qa, this.blendQ, smooth(this.blendT));
    }
    bf.body.position.set(wander, bob, 0);
    bf.body.rotation.set(-pitch, 0.05 * Math.sin(this.t * 2.3) * k, 0);
    this.focus.copy(this.pos);

    // ── Feet.
    if (this.state === 'perch') this._feetWorld(this.mode, this.perchT);
    else if (this.state === 'transit' && this.tr.landing && !this.pendingPerch) this._feetWorld(this.mode, 0);
    bf.root.updateMatrixWorld(true);
    _inv.copy(bf.body.matrixWorld).invert();
    bf.legs.forEach((leg, i) => {
      if (bf.reducedFront && leg.pair === 0) {
        pose.feet[i].set(leg.side * TUCK_SMALL[0], TUCK_SMALL[1], TUCK_SMALL[2]);
        return;
      }
      _v.copy(this.feetW[i]).applyMatrix4(_inv);
      const tk = TUCK[leg.pair];
      _w.set(leg.side * tk[0], tk[1], tk[2]);
      pose.feet[i].lerpVectors(_v, _w, k);
    });
    pose.tuck = k;

    // ── Mouth and insides.
    const sipping = this.mode === 'sip' && this.state === 'perch' && this.perchT > 0.25;
    this.coil = clamp(this.coil + (sipping ? -1 : 1) * dt * 1.25, 0, 1);
    pose.coil = smooth(this.coil);
    pose.probe = sipping ? 0.6 * Math.sin(pt * 2.1) + 0.4 * Math.sin(pt * 3.3) : 0;
    this.nectar = damp(this.nectar, this.coil < 0.03 ? 1 : 0, 5, dt);
    pose.nectar = this.nectar;
    this.crop = clamp(this.crop + (this.nectar > 0.5 ? 0.05 : -0.012) * dt, 0.12, 1);
    pose.crop = this.crop;
    this.heart += dt * TAU * lerp(1.1, 2.6, k);
    pose.heart = this.heart;
    pose.downMuscle = k * beat * Math.pow(Math.max(0, sn), 0.7);
    pose.upMuscle = k * beat * Math.pow(Math.max(0, -sn), 0.7);
  }
}
