import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Butterfly, renderThumb } from './butterfly.js';
import { Garden } from './garden.js';
import { Behavior, AIR_MODES } from './behavior.js';
import { LifeCycle } from './lifecycle.js';
import { SPECIES } from './species.js';
import { YOUNG } from './young.js';
import { STAGES, MODES, NEXT, EVENTS, PARTS, SPECIES_STORY } from './content.js';
import './style.css';

const $ = (id) => document.getElementById(id);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const TAU = Math.PI * 2;
const wrapPi = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
const smooth = (x) => x * x * (3 - 2 * x);

// ───────────────────────── scene ─────────────────────────

const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.localClippingEnabled = true;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 1200);
const garden = new Garden(scene, renderer);
const butterfly = new Butterfly(renderer);
scene.add(butterfly.root);
butterfly.setSpecies(SPECIES[0]);
const behavior = new Behavior(butterfly, garden);
const life = new LifeCycle(scene, garden, butterfly, behavior);

const controls = new OrbitControls(camera, canvas);
controls.enablePan = false;
controls.enableDamping = true;
controls.dampingFactor = 0.09;
controls.minDistance = 3;
controls.maxDistance = 70;
controls.maxPolarAngle = 2.7;
controls.rotateSpeed = 0.8;

const state = {
  species: SPECIES[0],
  paused: false,
  speeds: { air: 0.25, perch: 1 },
  xray: false,
  part: null,
  hover: null,
  actor: null,
};
const young = () => YOUNG[state.species.id];
// Some of the words depend on the species: those are written as functions.
const say = (x) => (typeof x === 'function' ? x(state.species, young()) : x);

// ───────────────────────── camera ─────────────────────────
// The camera rides along with the animal and turns with it, so "side view" stays a side view.
// Distances are in butterfly-sized units and shrink for the smaller stages (camScale).

const VIEWS = {
  chase: { az: Math.PI - 0.6, pol: 1.08, r: 21 },
  side: { az: Math.PI / 2, pol: 1.42, r: 18 },
  top: { az: Math.PI, pol: 0.1, r: 23 },
  front: { az: 0.25, pol: 1.36, r: 17 },
  under: { az: Math.PI + 0.5, pol: 2.3, r: 18 },
};
// Pull the camera back a little when there is less room on screen.
let fit = 1;
let camScale = 1;
const offset = new THREE.Vector3();
const Y = new THREE.Vector3(0, 1, 0);
let camYaw = life.yaw;
let viewAnim = null;
let viewSeen = life.viewId;
let leafFade = 0;

function snapToView(name, r = VIEWS[name].r) {
  const v = VIEWS[name];
  viewAnim = null;
  offset.setFromSphericalCoords(r * fit * camScale, v.pol, v.az + camYaw);
  controls.target.copy(life.focus);
  camera.position.copy(life.focus).add(offset);
}

function currentView() {
  offset.subVectors(camera.position, controls.target);
  const r = offset.length();
  return { r: r / camScale, pol: Math.acos(clamp(offset.y / r, -1, 1)), az: Math.atan2(offset.x, offset.z) - camYaw };
}

function goToAngles(az, pol, r) {
  viewAnim = { t: 0, from: currentView(), to: { az, pol, r: r * fit } };
}
const goToView = (name) => goToAngles(VIEWS[name].az, VIEWS[name].pol, VIEWS[name].r);

// Move in closer without changing the viewing angle.
function zoomTo(r) {
  const from = currentView();
  if (from.r > r * fit) viewAnim = { t: 0, from, to: { ...from, r: r * fit } };
}
controls.addEventListener('start', () => (viewAnim = null));

function updateCamera(rdt) {
  if (life.viewId !== viewSeen) {
    viewSeen = life.viewId;
    goToAngles(life.view.az, life.view.pol, 20);
  }
  const prevYaw = camYaw;
  const prevScale = camScale;
  camYaw += wrapPi(life.yaw - camYaw) * (1 - Math.exp(-2.4 * rdt));
  camScale *= Math.pow(life.viewScale / camScale, 1 - Math.exp(-3 * rdt));
  offset.subVectors(camera.position, controls.target);
  if (viewAnim) {
    viewAnim.t = Math.min(1, viewAnim.t + rdt / 0.9);
    const e = smooth(viewAnim.t);
    const { from, to } = viewAnim;
    offset.setFromSphericalCoords(
      lerp(from.r, to.r, e) * camScale,
      lerp(from.pol, to.pol, e),
      from.az + wrapPi(to.az - from.az) * e + camYaw,
    );
    if (viewAnim.t >= 1) viewAnim = null;
  } else {
    offset.applyAxisAngle(Y, camYaw - prevYaw).multiplyScalar(camScale / prevScale);
  }
  controls.minDistance = Math.max(0.3, 3 * camScale);
  const near = clamp(0.15 * camScale, 0.012, 0.1);
  if (Math.abs(near - camera.near) > camera.near * 0.02) {
    camera.near = near;
    camera.updateProjectionMatrix();
  }
  controls.target.copy(life.focus);
  camera.position.copy(controls.target).add(offset);
  controls.update();
  if (camera.position.y < 0.6) camera.position.y = 0.6;

  // When the animal is under the leaf and we look from above, let the leaf go see-through.
  const blocked = life.underLeaf && camera.position.y > garden.leaf.height(life.focus.x, life.focus.z) - 0.3;
  leafFade = lerp(leafFade, blocked ? 1 : 0, 1 - Math.exp(-6 * rdt));
  garden.leaf.setFade(leafFade);
}

// ───────────────────────── layout ─────────────────────────

const panel = $('panel');
const dock = $('dock');
const titleCard = document.querySelector('.title');

function layout() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const narrow = w <= 760;
  document.body.classList.toggle('panel-open', !narrow && !panel.classList.contains('collapsed'));
  const dockH = dock.offsetHeight;
  const titleH = titleCard.offsetHeight;
  const root = document.documentElement.style;
  root.setProperty('--dock-h', `${dockH}px`);
  root.setProperty('--title-h', `${titleH}px`);
  // Nudge the picture so the animal sits in the middle of the free space, not under a panel,
  // and pull the camera back when that free space is small.
  let px = document.body.classList.contains('panel-open') ? (panel.offsetWidth + 16) / 2 : 0;
  const topH = narrow ? titleH + (w <= 600 ? 70 : 16) : 0;
  let py = clamp((dockH - topH) / 2, 0, h * 0.22);
  const freeW = w - px * 2;
  const freeH = h - dockH - topH;
  fit = clamp(Math.max(780 / freeW, 520 / freeH), 1, 2.4);
  if (!narrow) {
    // Two open areas: beside the title card, and below it. Aim between them, weighted by size.
    const tr = titleCard.getBoundingClientRect();
    const right = w - px * 2;
    const bottom = h - dockH - 16;
    const a = Math.max(0, right - tr.right) * bottom;
    const b = right * Math.max(0, bottom - tr.bottom);
    if (a + b > 0) {
      px = w / 2 - (a * (tr.right + right) * 0.5 + b * right * 0.5) / (a + b);
      py = h / 2 - (a * bottom * 0.5 + b * (tr.bottom + bottom) * 0.5) / (a + b);
    }
  }
  camera.setViewOffset(w, h, px, py, w, h);
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', layout);
new ResizeObserver(layout).observe(dock);
new ResizeObserver(layout).observe(titleCard);

// ───────────────────────── life cycle ─────────────────────────

const ICONS = {
  egg: '<ellipse cx="12" cy="13" rx="5.6" ry="7.6"/>',
  caterpillar: '<circle cx="5" cy="15" r="3.6"/><circle cx="11.5" cy="12.6" r="3.9"/><circle cx="18" cy="15" r="3.6"/>',
  chrysalis: '<path d="M12 2.5v3M12 5c3.6 1.2 5 5.2 3.6 10-.9 3.2-2.4 6-3.6 6s-2.7-2.8-3.6-6C7 10.200 8.400 6.200 12 5z"/>',
  butterfly:
    '<path d="M12 12.300C9.500 5.200 2.300 4.800 3 10c.4 2.900 3.500 3.700 6.200 3.200-3 1-4.200 4.600-1.700 5.700 2.500 1 4-2.300 4.500-5.300.5 3 2 6.300 4.500 5.300 2.500-1.100 1.300-4.700-1.700-5.700 2.700.5 5.800-.3 6.200-3.200.7-5.200-6.500-4.800-9 2.300z"/>',
};

const stageButtons = STAGES.map((st) => {
  const b = document.createElement('button');
  b.className = 'stage';
  b.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">${ICONS[st.id]}</svg><span>${st.label}</span>`;
  b.addEventListener('click', () => {
    if (st.id === life.stage && !life.event) return;
    setPaused(false);
    life.goTo(st.id);
  });
  $('stages').append(b);
  return b;
});

function refreshStages() {
  STAGES.forEach((st, i) => {
    const b = stageButtons[i];
    const here = !life.event && st.id === life.stage;
    b.setAttribute('aria-current', here ? 'step' : 'false');
    b.classList.toggle('going', life.busy && life.fast && st.id === life.dest);
    b.classList.toggle('passing', !!life.event && st.id === life.stage);
  });
}

// ───────────────────────── species ─────────────────────────

const speciesButtons = SPECIES.map((spec) => {
  const b = document.createElement('button');
  const c = document.createElement('canvas');
  c.width = 240;
  c.height = 176;
  renderThumb(spec, c);
  b.append(c, spec.name);
  b.addEventListener('click', () => setSpecies(spec));
  $('speciesGrid').append(b);
  return b;
});

function setSpecies(spec) {
  state.species = spec;
  butterfly.setSpecies(spec);
  life.setSpecies(spec);
  speciesButtons.forEach((b, i) => b.setAttribute('aria-pressed', SPECIES[i] === spec));
  document.documentElement.style.setProperty('--accent', spec.accent);
  $('spName').textContent = spec.name;
  $('spSci').textContent = spec.sci;
  renderChips();
  selectPart(state.part);
  refreshStory();
  refreshCaption();
}

function refreshStory() {
  const story = SPECIES_STORY[life.stage](state.species, young());
  $('colorTitle').textContent = story.title;
  $('colorText').textContent = story.text;
  $('colorExtra').textContent = story.extra;
  $('colorExtra').hidden = !story.extra;
  $('spMeta').textContent = story.meta;
}

// ───────────────────────── movement + speed ─────────────────────────

const SPEEDS = [
  { v: 1, label: 'Real speed', short: 'real speed' },
  { v: 0.5, label: '½', short: 'half speed' },
  { v: 0.25, label: '¼', short: 'quarter speed' },
  { v: 0.1, label: '⅒', short: 'one-tenth speed' },
];

const speedButtons = SPEEDS.map((s) => {
  const b = document.createElement('button');
  b.textContent = s.label;
  b.addEventListener('click', () => {
    state.speeds[speedKey()] = s.v;
    setPaused(false);
    refreshCaption();
  });
  $('speeds').append(b);
  return b;
});

// Slow motion is remembered separately for flying, where it matters most.
const speedKey = () => (life.stage === 'butterfly' && !life.event && AIR_MODES[life.mode] ? 'air' : 'perch');

function renderModes() {
  const box = $('modes');
  box.replaceChildren();
  const add = (label, cls, fn) => {
    const b = document.createElement('button');
    b.textContent = label;
    if (cls) b.className = cls;
    b.addEventListener('click', fn);
    box.append(b);
    return b;
  };
  if (life.busy) {
    const note = document.createElement('span');
    note.className = 'status';
    const dest = STAGES.find((s) => s.id === life.dest).label.toLowerCase();
    if (life.fast || life.growFast) note.textContent = `Fast-forwarding to the ${dest}…`;
    else {
      note.textContent = 'Watch what happens…';
      add('Skip ahead', 'next skip', () => {
        setPaused(false);
        life.skip();
      });
    }
    box.prepend(note);
    return;
  }
  const modes = MODES[life.stage];
  if (modes.length > 1) {
    for (const m of modes) add(m.label, '', () => life.setMode(m.id)).setAttribute('aria-pressed', m.id === life.mode);
  }
  add(NEXT[life.stage], 'next', () => {
    setPaused(false);
    life.next();
  });
}

function setPaused(p) {
  state.paused = p;
  $('pause').setAttribute('aria-pressed', p);
  $('pause').setAttribute('aria-label', p ? 'Play' : 'Pause');
}
$('pause').addEventListener('click', () => setPaused(!state.paused));
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !['BUTTON', 'INPUT'].includes(document.activeElement?.tagName)) {
    e.preventDefault();
    setPaused(!state.paused);
  }
});

function refreshCaption() {
  const speed = SPEEDS.find((s) => s.v === state.speeds[speedKey()]);
  let step;
  let stat;
  if (life.event) {
    const ev = EVENTS[life.event.name];
    step = ev.steps[life.step];
    stat = ev.stat;
  } else {
    const m = MODES[life.stage].find((x) => x.id === life.mode) || MODES[life.stage][0];
    step = m.steps ? m.steps[life.step] : m;
    stat = m.stat;
  }
  const zip = life.fast || life.growFast;
  $('modeTitle').textContent = say(step.title);
  $('modeText').textContent = say(step.text);
  $('modeStat').textContent = zip ? say(stat) : `${say(stat)} · shown at ${speed.short}`;
  speedButtons.forEach((b, i) => {
    b.setAttribute('aria-pressed', SPEEDS[i] === speed && !zip);
    b.disabled = zip;
  });
}

// ───────────────────────── body parts ─────────────────────────

let chipButtons = {};
const partInfo = (id) => PARTS[life.stage].find((p) => p.id === id);

function renderChips() {
  chipButtons = {};
  const boxes = { outside: $('chipsOutside'), inside: $('chipsInside'), compare: $('chipsCompare') };
  for (const b of Object.values(boxes)) b.replaceChildren();
  const actor = life.actor;
  const count = { outside: 0, inside: 0, compare: 0 };
  for (const part of actor ? PARTS[life.stage] : []) {
    if (part.show && !part.show(state.species, young())) continue;
    if (part.group === 'compare' && life.mode !== 'compare') continue;
    const b = document.createElement('button');
    b.className = 'chip';
    b.textContent = say(part.name);
    b.style.setProperty('--c', part.id === 'wings' ? state.species.accent : part.color);
    b.addEventListener('click', () => selectPart(state.part === part.id ? null : part.id));
    boxes[part.group].append(b);
    chipButtons[part.id] = b;
    count[part.group]++;
  }
  $('headOutside').hidden = !count.outside || !(count.inside || count.compare);
  $('headInside').hidden = !count.inside;
  $('headCompare').hidden = !count.compare;
  $('xraySwitch').hidden = !count.inside;
}

function setXray(on) {
  const actor = life.actor;
  if (on && !(actor && actor.setXray)) on = false;
  state.xray = on;
  $('xray').checked = on;
  if (state.actor && state.actor.setXray) state.actor.setXray(on);
  if (on) zoomTo(life.stage === 'butterfly' ? 9.5 : 13);
  if (!on && state.part && actor && actor.parts[state.part] && actor.parts[state.part].inside) selectPart(null);
}
$('xray').addEventListener('change', (e) => setXray(e.target.checked));

const IDLE_TEXT = {
  butterfly: 'Click any part of the butterfly, or choose one from the lists below. Switch on “See inside” to explore its organs.',
  caterpillar: 'Click any part of the caterpillar, or choose one from the lists below. Switch on “See inside” to explore its organs.',
  chrysalis: 'Click a part of the chrysalis, or choose one below.',
  egg: 'Click the egg, or choose a part below. It is tiny: scroll to zoom right in.',
};

function selectPart(id, fromScene = false) {
  const actor = life.actor;
  const part = actor && id ? partInfo(id) : null;
  if (part && part.show && !part.show(state.species, young())) return selectPart(null);
  state.part = part ? id : null;
  if (state.actor) state.actor.setHighlight(state.part);
  for (const [pid, b] of Object.entries(chipButtons)) b.setAttribute('aria-pressed', pid === state.part);
  $('partName').textContent = part ? say(part.name) : actor ? 'Pick a part' : 'Something is happening…';
  $('partText').textContent = part
    ? say(part.text)
    : actor
      ? IDLE_TEXT[life.stage]
      : 'The body parts come back as soon as this change has finished. Use “Skip ahead” if you are in a hurry.';
  $('callout').hidden = !part;
  if (part) {
    $('callout').textContent = say(part.name);
    if (part.group === 'inside' && !state.xray) setXray(true);
    if (fromScene) showTab('body');
  }
}

// ───────────────────────── keeping the page in step ─────────────────────────

function refreshUI() {
  const actor = life.actor;
  if (actor !== state.actor) {
    // A different animal on stage (or none, while it changes): put everything back to plain.
    if (state.actor) {
      if (state.xray && state.actor.setXray) state.actor.setXray(false);
      state.actor.setHighlight(null);
    }
    state.xray = false;
    $('xray').checked = false;
    state.actor = actor;
    renderChips();
    selectPart(null);
    refreshStory();
  } else if (life.stage === 'chrysalis') {
    renderChips();
    if (state.part && !chipButtons[state.part]) selectPart(null);
    else selectPart(state.part);
  }
  refreshStages();
  renderModes();
  refreshCaption();
  $('labels').replaceChildren(
    ...life.labels.map((l) => {
      const el = document.createElement('div');
      el.className = 'label';
      el.textContent = l.text;
      return el;
    }),
  );
}
life.onChange = refreshUI;

// ───────────────────────── tabs ─────────────────────────

const tabs = [...document.querySelectorAll('[role=tab]')];
function showTab(name, toggle = false) {
  const current = tabs.find((t) => t.getAttribute('aria-selected') === 'true')?.dataset.tab;
  if (toggle && current === name && !panel.classList.contains('collapsed')) {
    panel.classList.add('collapsed');
  } else {
    panel.classList.remove('collapsed');
    tabs.forEach((t) => t.setAttribute('aria-selected', t.dataset.tab === name));
    $('paneWings').hidden = name !== 'wings';
    $('paneBody').hidden = name !== 'body';
  }
  layout();
}
tabs.forEach((t) => t.addEventListener('click', () => showTab(t.dataset.tab, true)));

document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => goToView(b.dataset.view)));

// ───────────────────────── picking ─────────────────────────

const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();

function pickAt(x, y) {
  const actor = life.actor;
  if (!actor) return null;
  ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(actor.pickables, false);
  let fallback = null;
  for (const hit of hits) {
    if (hit.object.userData.off) continue;
    let id = hit.object.userData.part;
    if (actor.resolvePick) id = actor.resolvePick(hit, id);
    const part = actor.parts[id];
    if (!part || part.disabled || !partInfo(id)) continue;
    if (id === 'wings') {
      const art = butterfly.wings[hit.object.userData.wing].art;
      if (!hit.uv || !art.contains(art.min[0] + hit.uv.x * art.side, art.min[1] + hit.uv.y * art.side)) continue;
    }
    if (part.inside) {
      if (state.xray) return id;
      continue;
    }
    if (!state.xray) return id;
    if (!fallback) fallback = id;
  }
  return fallback;
}

let down = null;
let hoverXY = null;
canvas.addEventListener('pointerdown', (e) => {
  down = { x: e.clientX, y: e.clientY };
  $('hint').classList.add('gone');
});
canvas.addEventListener('pointerup', (e) => {
  if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6 && life.actor) {
    const id = pickAt(e.clientX, e.clientY);
    selectPart(id, true);
  }
  down = null;
});
canvas.addEventListener('pointermove', (e) => {
  hoverXY = e.buttons ? null : { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointerleave', () => (hoverXY = null));

const tooltip = $('tooltip');
const callout = $('callout');
const _p = new THREE.Vector3();

function toScreen(v) {
  _p.copy(v).project(camera);
  return { x: (_p.x * 0.5 + 0.5) * window.innerWidth, y: (-_p.y * 0.5 + 0.5) * window.innerHeight, front: _p.z < 1 };
}

function updateOverlays() {
  const id = hoverXY ? pickAt(hoverXY.x, hoverXY.y) : null;
  if (id !== state.hover) {
    state.hover = id;
    canvas.style.cursor = id ? 'pointer' : 'grab';
    tooltip.hidden = !id || id === state.part;
    if (id) tooltip.textContent = say(partInfo(id).name);
  }
  if (!tooltip.hidden && hoverXY) tooltip.style.transform = `translate(${hoverXY.x + 14}px, ${hoverXY.y + 16}px)`;

  const actor = life.actor;
  if (state.part && actor && actor.parts[state.part]) {
    const s = toScreen(actor.parts[state.part].anchor.getWorldPosition(_p));
    callout.style.visibility = s.front ? 'visible' : 'hidden';
    callout.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, calc(-100% - 16px))`;
  } else if (!callout.hidden) callout.hidden = true;

  const els = $('labels').children;
  life.labels.forEach((l, i) => {
    const s = toScreen(l.at);
    els[i].style.visibility = s.front ? 'visible' : 'hidden';
    els[i].style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, 6px)`;
  });
}

// ───────────────────────── go ─────────────────────────

setSpecies(SPECIES[0]);
refreshUI();
showTab('wings');
if (window.innerWidth <= 760) panel.classList.add('collapsed');
layout();
snapToView('chase');
setTimeout(() => $('hint').classList.add('gone'), 9000);

let last = performance.now();
let timeScale = state.speeds.air;
function frame(now) {
  const rdt = Math.min(0.05, (now - last) / 1000);
  last = now;
  // Slow motion applies in the air; everything else runs at its own chosen speed,
  // and a fast-forward ignores both the speed buttons and pause.
  const zip = life.fast || life.growFast;
  const want = zip
    ? 1
    : life.stage === 'butterfly' && !life.event
      ? lerp(state.speeds.perch, state.speeds.air, behavior.flight)
      : state.speeds.perch;
  timeScale = lerp(timeScale, want, 1 - Math.exp(-6 * rdt));
  const dt = state.paused && !zip ? 0 : rdt * timeScale * life.rate;
  life.update(dt, rdt);
  updateCamera(rdt);
  garden.follow(life.focus, camScale);
  renderer.render(scene, camera);
  updateOverlays();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Handy for poking at things from the browser console.
window.butterflyLab = {
  butterfly,
  behavior,
  garden,
  life,
  state,
  SPECIES,
  setMode: (id) => life.setMode(id),
  setSpecies,
  setXray,
  selectPart,
  goToView,
  snapToView,
  camera,
  controls,
  // Jump ahead in time (seconds), e.g. to skip a flight across the garden or a slow change.
  skip(seconds, step = 1 / 60) {
    for (let i = 0; i < seconds / step; i++) life.update(step * life.rate, step);
    camYaw = life.yaw;
    offset.subVectors(camera.position, controls.target).multiplyScalar(life.viewScale / camScale);
    camScale = life.viewScale;
    controls.target.copy(life.focus);
    camera.position.copy(life.focus).add(offset);
  },
};
