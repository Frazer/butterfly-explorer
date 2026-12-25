// Six butterflies: wing shapes, painted patterns, and the story behind their colors.
// Wing outlines are lists of [u, v] points running clockwise from the hinge:
// along the leading edge to the wingtip (apex), down the outer edge to the rear corner
// (tornus), then back along the trailing edge.

const INK = '#16110e';

const monarch = {
  id: 'monarch',
  name: 'Monarch',
  sci: 'Danaus plexippus',
  family: 'nymphalid',
  flapHz: 8,
  span: 'about 10 cm (4 in)',
  accent: '#e8730f',
  colorTitle: 'Warning colors',
  colorText:
    'Bright orange and black is a warning sign: “Don’t eat me!” Monarch caterpillars munch on milkweed, which fills their bodies with bitter poison that lasts into adulthood. A bird that tries one gets sick, and remembers the pattern.',
  extra: 'Every autumn, monarchs from Canada and the U.S. fly up to 4,000 km to the same mountain forests in Mexico.',
  body: { shell: '#15110f', hair: '#2e2823', dots: '#f4f1ea', leg: '#1b1613', eye: '#22140c' },
  wing: { rough: 0.72, metal: 0, glow: 0.05 },
  fore: {
    ctrl: [
      [0, 0], [0.9, 0.62], [2.2, 1.3], [3.6, 1.8], [4.65, 1.95], [5.2, 1.7], [5.2, 1.05],
      [4.85, 0.2], [4.3, -0.75], [3.75, -1.5], [2.6, -1.2], [1.3, -0.72], [0.3, -0.3],
    ],
    apex: 5,
    tornus: 9,
    cell: { len: 0.5, width: 0.5, shift: 0.16 },
    veins: { from: 0.66, to: 2.0, front: 3, mid: 3, rear: 3 },
  },
  hind: {
    ctrl: [
      [0, 0], [0.8, 0.5], [2.0, 0.7], [3.1, 0.35], [3.7, -0.5], [3.85, -1.5], [3.5, -2.6],
      [2.7, -3.4], [1.6, -3.75], [0.7, -3.3], [0.25, -2.2], [0.08, -1.0],
    ],
    apex: 3,
    tornus: 8,
    cell: { len: 0.42, width: 0.55, shift: 0.05, aim: 1.5 },
    veins: { from: 0.75, to: 2.0, front: 2, mid: 3, rear: 3, anal: [2.3, 2.55], sub: 0 },
  },
  paint: {
    foreTop(p) {
      p.fill(p.lin(0, 0, 5, 0.4, [[0, '#c9560a'], [0.35, '#e8730f'], [1, '#f38c22']]));
      p.blob([[3.05, 2.2], [3.45, 1.5], [4.0, 0.95], [4.6, 0.55], [5.1, 0.32], [5.7, 0.5], [5.8, 2.3], [4.4, 2.6]], INK);
      p.spot(3.98, 1.38, 0.3, 0.13, -0.55, '#f6a44c');
      p.spot(4.42, 1.1, 0.27, 0.12, -0.6, '#f6a44c');
      p.spot(4.8, 0.84, 0.19, 0.1, -0.65, '#f6a44c');
      p.veins(INK, 0.085);
      p.band(p.m(0, 1), 0.2, INK);
      p.band(p.m(1, 2), 0.5, INK);
      p.band(p.m(2, 3), 0.1, INK);
      p.dots(p.m(1, 2), { inset: 0.15, r: 0.058, n: 15, from: 0.03, to: 0.97 });
      p.dots(p.m(1, 2), { inset: 0.35, r: 0.075, n: 10, from: 0.1, to: 0.94 });
      p.dots(p.m(0.45, 1), { inset: 0.1, r: 0.045, n: 7 });
      p.spot(3.62, 1.52, 0.11, 0.06, 0.3, '#fff');
      p.spot(4.02, 1.7, 0.1, 0.055, 0.2, '#fff');
      p.spot(4.5, 1.6, 0.09, 0.05, -0.2, '#fff');
      p.finish();
    },
    hindTop(p) {
      p.fill(p.lin(0, 0, 3.5, -2.6, [[0, '#cf5d0b'], [0.5, '#ec7a14'], [1, '#f38d25']]));
      p.veins(INK, 0.085);
      p.band(p.m(0, 1), 0.13, INK);
      p.band(p.m(1, 2), 0.5, INK);
      p.band(p.m(2, 3), 0.1, '#3b2a1e');
      p.dots(p.m(1, 2), { inset: 0.15, r: 0.058, n: 18, from: 0.02, to: 0.98 });
      p.dots(p.m(1, 2), { inset: 0.35, r: 0.07, n: 13, from: 0.05, to: 0.95 });
      p.finish();
    },
    foreUnder(p) {
      p.fill(p.lin(0, 0, 5, 0.4, [[0, '#d9731f'], [0.55, '#ee8f35'], [1, '#e9b77a']]));
      p.blob([[3.05, 2.2], [3.45, 1.5], [4.0, 0.95], [4.6, 0.55], [5.1, 0.32], [5.7, 0.5], [5.8, 2.3], [4.4, 2.6]], '#2a201a');
      p.spot(3.98, 1.38, 0.32, 0.15, -0.55, '#f1cf9a');
      p.spot(4.42, 1.1, 0.29, 0.14, -0.6, '#f1cf9a');
      p.spot(4.8, 0.84, 0.2, 0.11, -0.65, '#f1cf9a');
      p.veins(INK, 0.08);
      p.band(p.m(0, 1), 0.2, INK);
      p.band(p.m(1, 2), 0.5, INK);
      p.band(p.m(2, 3), 0.1, INK);
      p.dots(p.m(1, 2), { inset: 0.15, r: 0.07, n: 15, from: 0.03, to: 0.97 });
      p.dots(p.m(1, 2), { inset: 0.35, r: 0.085, n: 10, from: 0.1, to: 0.94 });
      p.dots(p.m(0.45, 1), { inset: 0.1, r: 0.05, n: 7 });
      p.finish({ dust: 'rgba(30,22,18,0.6)' });
    },
    hindUnder(p) {
      p.fill(p.lin(0, 0, 3.5, -2.6, [[0, '#e5b574'], [0.6, '#f0c98c'], [1, '#f3d19a']]));
      p.veins('rgba(255,250,235,0.9)', 0.17);
      p.veins(INK, 0.085);
      p.band(p.m(0, 1), 0.13, INK);
      p.band(p.m(1, 2), 0.52, INK);
      p.band(p.m(2, 3), 0.1, '#3b2a1e');
      p.dots(p.m(1, 2), { inset: 0.15, r: 0.075, n: 18, from: 0.02, to: 0.98 });
      p.dots(p.m(1, 2), { inset: 0.36, r: 0.09, n: 13, from: 0.05, to: 0.95 });
      p.finish({ dust: 'rgba(30,22,18,0.6)' });
    },
  },
};

const morphoEye = [
  [1, '#e3c06a'],
  [0.84, '#17110e'],
  [0.62, '#7a3320'],
  [0.4, '#17110e'],
  [0.15, '#f8f4ea', -0.12, 0.12],
];

const morpho = {
  id: 'morpho',
  name: 'Blue Morpho',
  sci: 'Morpho peleides',
  family: 'nymphalid',
  flapHz: 5,
  span: 'about 12 cm (5 in)',
  accent: '#1e86f5',
  colorTitle: 'Color without paint',
  colorText:
    'There is no blue pigment in these wings. Each scale is covered in microscopic ridges that bounce blue light straight back at you, the way a soap bubble or the back of a CD makes color. Scientists call it structural color.',
  extra: 'Underneath, the wings are brown with eyespots. As it flaps, the morpho seems to flash on and off, which makes it very hard for a bird to follow. Orbit below it to see.',
  body: { shell: '#17120f', hair: '#3a2c22', leg: '#1b1613', eye: '#2a1a10' },
  wing: { rough: 0.34, metal: 0.55, glow: 0.3 },
  fore: {
    ctrl: [
      [0, 0], [1.0, 0.85], [2.6, 1.75], [4.2, 2.3], [5.3, 2.45], [5.85, 2.15], [5.75, 1.3],
      [5.4, 0.2], [5.0, -0.9], [4.5, -1.85], [3.0, -1.5], [1.5, -0.9], [0.35, -0.35],
    ],
    apex: 5,
    tornus: 9,
    cell: { len: 0.46, width: 0.6, shift: 0.2 },
    veins: { from: 0.68, to: 2.0, front: 3, mid: 3, rear: 3 },
  },
  hind: {
    ctrl: [
      [0, 0], [0.9, 0.55], [2.4, 0.8], [3.7, 0.4], [4.4, -0.6], [4.55, -1.8], [4.1, -3.0],
      [3.2, -3.9], [2.0, -4.25], [0.9, -3.7], [0.3, -2.4], [0.1, -1.1],
    ],
    apex: 3,
    tornus: 8,
    cell: { len: 0.4, width: 0.6, shift: 0.05, aim: 1.5 },
    veins: { from: 0.75, to: 2.0, front: 2, mid: 3, rear: 3, anal: [2.3, 2.55], sub: 0 },
  },
  paint: {
    foreTop(p) {
      p.fill(p.rad(0.6, 0.2, 0.3, 6.6, [[0, '#2a5fd6'], [0.3, '#1f84f2'], [0.62, '#3fb4ff'], [1, '#1c6fe2']]));
      p.veins('rgba(8,30,110,0.5)', 0.045);
      p.band(p.m(0, 1), 0.2, '#0b0b12', 0.55);
      p.band(p.m(1, 2), 1.05, '#0b0b12', 0.42);
      p.band(p.m(2, 3), 0.08, '#0b0b12');
      p.dots(p.m(1, 1.7), { inset: 0.4, r: 0.085, r2: 0.05, n: 6, from: 0.08, to: 1 });
      p.dots(p.m(0.72, 0.98), { inset: 0.3, r: 0.06, n: 3 });
      p.finish({ dust: 'rgba(12,16,40,0.7)', grain: 0.4 });
    },
    hindTop(p) {
      p.fill(p.rad(0.4, -0.4, 0.3, 5.2, [[0, '#2a5fd6'], [0.35, '#1f84f2'], [0.7, '#3fb4ff'], [1, '#1c6fe2']]));
      p.veins('rgba(8,30,110,0.5)', 0.045);
      p.band(p.m(0, 1), 0.16, '#0b0b12');
      p.band(p.m(1, 2), 0.5, '#0b0b12', 0.55);
      p.band(p.m(2, 3), 0.3, '#2b241f');
      p.finish({ dust: 'rgba(12,16,40,0.7)', grain: 0.4 });
    },
    foreUnder(p) {
      p.fill(p.lin(0, 0, 5.5, 0.5, [[0, '#523825'], [1, '#7a573a']]));
      const edge = p.m(1, 2);
      p.line(p.inset(edge, 0.18), 0.05, '#d8c8a6');
      p.line(p.inset(edge, 0.36), 0.07, '#c7ad82');
      p.line(p.inset(edge, 0.58), 0.05, '#a98a5e');
      p.wedge([3.1, 2.0], [3.5, 0.2], 0.16, 0.1, '#c9b188');
      p.wedge([2.2, 1.6], [2.5, 0.3], 0.12, 0.08, '#b89d74');
      p.veins('rgba(30,18,10,0.45)', 0.035);
      for (const [t, r] of [[0.2, 0.3], [0.47, 0.24], [0.74, 0.36]]) {
        const q = p.along(edge, t, 1.25);
        p.eyespot(q.u, q.v, r, morphoEye);
      }
      p.finish({ dust: 'rgba(25,16,10,0.6)' });
    },
    hindUnder(p) {
      p.fill(p.lin(0, 0, 4, -3, [[0, '#523825'], [1, '#7a573a']]));
      const edge = p.m(1, 2);
      p.line(p.inset(edge, 0.18), 0.05, '#d8c8a6');
      p.line(p.inset(edge, 0.36), 0.07, '#c7ad82');
      p.line(p.inset(edge, 0.58), 0.05, '#a98a5e');
      p.wedge([1.2, 0.5], [2.4, -2.6], 0.14, 0.08, '#c9b188');
      p.veins('rgba(30,18,10,0.45)', 0.035);
      for (const [t, r] of [[0.1, 0.42], [0.4, 0.27], [0.6, 0.27], [0.82, 0.36]]) {
        const q = p.along(edge, t, 1.3);
        p.eyespot(q.u, q.v, r, morphoEye);
      }
      p.finish({ dust: 'rgba(25,16,10,0.6)' });
    },
  },
};

const YEL = '#f6d548';
const swallowtailHind = (p, yellow, blue, orange) => {
  p.fill(p.lin(0, 0, 3, -3, [[0, yellow], [1, yellow]]));
  p.wedge([0.95, 0.75], [2.15, -2.75], 0.42, 0.1, INK);
  p.veins(INK, 0.04);
  p.band(p.m(0.82, 2.08), 0.9, INK, 0.8);
  p.band(p.m(2.05, 3), 0.3, INK, 0.36);
  p.band(p.m(0, 0.85), 0.12, INK);
  p.dots(p.m(1.0, 1.42), { inset: 0.62, r: 0.15, n: 5, style: blue, stretch: 1.5 });
  p.dots(p.m(1.0, 1.44), { inset: 0.24, r: 0.1, n: 5, style: yellow, stretch: 1.9 });
  p.spot(1.85, -3.42, 0.24, 0.14, 0.35, orange);
  p.spot(2.25, -3.3, 0.2, 0.12, 0.2, blue);
  p.spot(3.4, -0.12, 0.17, 0.1, -1.0, orange);
};

const swallowtail = {
  id: 'swallowtail',
  name: 'Tiger Swallowtail',
  sci: 'Papilio glaucus',
  family: 'papilionid',
  flapHz: 7,
  span: 'about 11 cm (4½ in)',
  accent: '#e3b21a',
  colorTitle: 'Stripes and a decoy',
  colorText:
    'Black tiger stripes break up the butterfly’s outline against sun-dappled leaves. The long “tails” and bright spots on the hindwings may act as a decoy. A bird that grabs the wrong end gets a scrap of wing while the butterfly escapes.',
  extra: 'Swallowtails walk on all six legs. Many other butterflies, like the monarch, tuck their tiny front pair away.',
  body: { shell: '#1a1510', hair: '#5a4a25', stripe: '#e9c53c', leg: '#1b1613', eye: '#22140c' },
  wing: { rough: 0.72, metal: 0, glow: 0.05 },
  fore: {
    ctrl: [
      [0, 0], [1.0, 0.8], [2.5, 1.6], [4.0, 2.15], [5.0, 2.3], [5.55, 2.0], [5.45, 1.2],
      [5.05, 0.2], [4.5, -0.8], [3.9, -1.65], [2.7, -1.3], [1.3, -0.8], [0.3, -0.32],
    ],
    apex: 5,
    tornus: 9,
    cell: { len: 0.48, width: 0.55, shift: 0.18 },
    veins: { from: 0.68, to: 2.0, front: 3, mid: 3, rear: 3 },
  },
  hind: {
    ctrl: [
      [0, 0], [0.9, 0.55], [2.2, 0.75], [3.3, 0.4], [3.85, -0.5], [3.95, -1.5], [3.75, -2.4],
      [3.35, -3.2], [3.15, -3.85], [3.25, -4.6], [2.95, -4.95], [2.65, -4.55], [2.6, -3.85],
      [2.1, -3.95], [1.5, -3.75], [0.95, -3.2], [0.42, -2.3], [0.12, -1.1],
    ],
    apex: 3,
    tornus: 14,
    cell: { len: 0.4, width: 0.55, shift: 0.05, aim: 1.4 },
    veins: { from: 0.75, to: 2.0, front: 2, mid: 3, rear: 3, anal: [2.3, 2.55], sub: 0 },
  },
  paint: {
    foreTop(p) {
      p.fill(p.lin(0, 0, 5, 1, [[0, '#f0c535'], [1, '#f8dc58']]));
      p.wedge([0.78, 0.95], [1.55, -1.0], 0.46, 0.3, INK);
      p.wedge([1.95, 1.6], [2.45, -0.55], 0.42, 0.1, INK);
      p.wedge([2.95, 2.0], [3.25, 0.2], 0.38, 0.07, INK);
      p.wedge([3.85, 2.3], [4.0, 1.05], 0.3, 0.06, INK);
      p.veins(INK, 0.04);
      p.band(p.m(1, 2), 0.95, INK, 0.85);
      p.band(p.m(0, 1), 0.2, INK);
      p.band(p.m(2, 3), 0.1, INK);
      p.dots(p.m(1, 2), { inset: 0.3, r: 0.12, n: 8, style: YEL, stretch: 1.6, from: 0.06, to: 0.94 });
      p.finish();
    },
    hindTop(p) {
      swallowtailHind(p, YEL, 'rgba(72,128,236,0.95)', '#ee7428');
      p.finish();
    },
    foreUnder(p) {
      p.fill(p.lin(0, 0, 5, 1, [[0, '#eed77a'], [1, '#f5e59a']]));
      p.wedge([0.78, 0.95], [1.55, -1.0], 0.44, 0.28, '#231c16');
      p.wedge([1.95, 1.6], [2.45, -0.55], 0.4, 0.1, '#231c16');
      p.wedge([2.95, 2.0], [3.25, 0.2], 0.36, 0.07, '#231c16');
      p.wedge([3.85, 2.3], [4.0, 1.05], 0.28, 0.06, '#231c16');
      p.veins('#231c16', 0.04);
      p.band(p.m(1, 2), 0.95, '#231c16', 0.85);
      p.band(p.m(0, 1), 0.2, '#231c16');
      p.ribbon(p.m(1.04, 1.96), 0.2, 0.42, '#f1de8a');
      p.finish({ dust: 'rgba(30,22,18,0.55)' });
    },
    hindUnder(p) {
      swallowtailHind(p, '#f3e290', 'rgba(96,150,240,0.95)', '#f08a3a');
      p.dots(p.m(1.0, 1.44), { inset: 0.42, r: 0.09, n: 5, style: '#f08a3a', stretch: 1.6 });
      p.finish({ dust: 'rgba(30,22,18,0.55)' });
    },
  },
};

const peacockUnder = (p, a0, a1) => {
  p.fill(p.lin(0, 0, 4, 0, [[0, '#17120f'], [1, '#261d17']]));
  const edge = p.m(a0, a1);
  for (let i = 1; i <= 9; i++) {
    const d = 0.22 + i * 0.33;
    p.line(p.inset(edge, (t) => d + 0.07 * Math.sin(t * 38 + i * 1.7)), 0.035, i % 3 === 0 ? 'rgba(125,100,72,0.55)' : 'rgba(70,56,44,0.6)');
  }
  p.veins('rgba(0,0,0,0.5)', 0.035);
};

const peacock = {
  id: 'peacock',
  name: 'Peacock',
  sci: 'Aglais io',
  family: 'nymphalid',
  flapHz: 10,
  span: 'about 6 cm (2½ in)',
  accent: '#c2432a',
  colorTitle: 'Scary fake eyes',
  colorText:
    'Four big eyespots stare out from the wings. When a hungry bird comes close, the peacock snaps its wings open and suddenly the bird is looking at what seems to be the face of an owl. That moment of surprise is enough to get away.',
  extra: 'With its wings shut the peacock is nearly black, like a dead leaf. Watch it rest in “Sip nectar” to see both sides.',
  body: { shell: '#1c1512', hair: '#5b3a2a', leg: '#1b1613', eye: '#22140c' },
  wing: { rough: 0.75, metal: 0, glow: 0.05 },
  fore: {
    ctrl: [
      [0, 0], [0.8, 0.65], [2.0, 1.3], [3.2, 1.75], [4.0, 1.9], [4.55, 1.75], [4.5, 1.1],
      [4.15, 0.4], [4.05, -0.3], [3.6, -1.25], [2.4, -1.05], [1.2, -0.65], [0.28, -0.28],
    ],
    apex: 5,
    tornus: 9,
    cell: { len: 0.46, width: 0.48, shift: 0.14 },
    veins: { from: 0.68, to: 2.0, front: 3, mid: 3, rear: 3 },
  },
  hind: {
    ctrl: [
      [0, 0], [0.8, 0.5], [1.9, 0.65], [2.8, 0.35], [3.3, -0.4], [3.4, -1.3], [3.25, -2.1],
      [2.75, -2.75], [2.1, -3.2], [1.4, -3.15], [0.75, -2.7], [0.3, -1.8], [0.1, -0.85],
    ],
    apex: 3,
    tornus: 9,
    cell: { len: 0.4, width: 0.5, shift: 0.05, aim: 1.5 },
    veins: { from: 0.75, to: 2.0, front: 2, mid: 3, rear: 3, anal: [2.3, 2.55], sub: 0 },
  },
  paint: {
    foreTop(p) {
      p.fill(p.lin(0, 0, 4.5, 0.5, [[0, '#9e2d1a'], [0.5, '#bd3d23'], [1, '#c94a2a']]));
      p.veins('rgba(60,14,8,0.5)', 0.04);
      p.band(p.m(1, 2), 0.36, '#5d5045', 0.3);
      p.line(p.inset(p.m(1, 2), 0.36), 0.05, 'rgba(25,18,14,0.7)');
      // Dark and cream bars along the leading edge.
      p.wedge([1.55, 1.3], [1.75, 0.55], 0.5, 0.3, '#17110e');
      p.wedge([2.35, 1.65], [2.5, 1.0], 0.42, 0.34, '#e6d394');
      p.wedge([2.95, 1.9], [3.05, 1.05], 0.5, 0.36, '#17110e');
      p.band(p.m(0, 0.72), 0.13, '#3a2a20');
      // The big eyespot near the wingtip.
      p.eyespot(3.78, 1.2, 0.66, [
        [1, '#e9d79c'],
        [0.8, '#19121c'],
        [0.74, '#8ea0ea', 0.12, -0.1],
        [0.52, '#701f24', -0.14, 0.1],
        [0.22, '#2a1014', -0.2, 0.14],
      ]);
      p.dots(p.m(1.1, 1.5), { inset: 0.55, r: 0.045, n: 4, style: '#f4f0ff' });
      p.finish({ dust: 'rgba(40,24,16,0.75)' });
    },
    hindTop(p) {
      p.fill(p.lin(0.3, 0.2, 3.2, -2.6, [[0, '#3a2a22'], [0.28, '#6e2c1c'], [0.5, '#b93c22'], [1, '#c64828']]));
      p.veins('rgba(60,14,8,0.5)', 0.04);
      p.band(p.m(1, 2), 0.36, '#5d5045', 0.3);
      p.line(p.inset(p.m(1, 2), 0.36), 0.05, 'rgba(25,18,14,0.7)');
      p.band(p.m(0, 1), 0.35, '#4a3a30');
      p.band(p.m(2, 3), 0.28, '#4a3a30');
      p.eyespot(2.4, -0.62, 0.6, [
        [1, '#e7e0c4'],
        [0.8, '#15101a'],
        [0.5, '#6f82e6', 0.1, 0.14],
        [0.3, '#9fb0f2', -0.2, -0.16],
        [0.22, '#15101a', 0.3, -0.3],
      ]);
      p.finish({ dust: 'rgba(40,24,16,0.75)' });
    },
    foreUnder(p) {
      peacockUnder(p, 0.5, 2.2);
      p.finish({ dust: 'rgba(0,0,0,0.5)' });
    },
    hindUnder(p) {
      peacockUnder(p, 0.6, 2.4);
      p.finish({ dust: 'rgba(0,0,0,0.5)' });
    },
  },
};

const white = {
  id: 'white',
  name: 'Cabbage White',
  sci: 'Pieris rapae',
  family: 'pierid',
  flapHz: 12,
  span: 'about 5 cm (2 in)',
  accent: '#8a9a6c',
  colorTitle: 'Secret patterns',
  colorText:
    'These wings look plain white to us, but butterflies can see ultraviolet light, a color our eyes can’t detect. To another cabbage white, these wings carry markings we can’t see.',
  extra: 'White wings also work like little mirrors. On cool mornings, whites hold them in a V to bounce sunshine onto their bodies and warm up.',
  body: { shell: '#26262a', hair: '#b9b9b0', leg: '#3a3a3c', eye: '#3a4a2a' },
  wing: { rough: 0.8, metal: 0, glow: 0.06 },
  fore: {
    ctrl: [
      [0, 0], [0.75, 0.7], [1.9, 1.4], [3.0, 1.8], [3.7, 1.75], [4.05, 1.3], [4.1, 0.5],
      [3.9, -0.35], [3.45, -1.1], [2.9, -1.5], [1.9, -1.2], [1.0, -0.7], [0.25, -0.28],
    ],
    apex: 5,
    tornus: 9,
    cell: { len: 0.48, width: 0.48, shift: 0.14 },
    veins: { from: 0.68, to: 2.0, front: 3, mid: 3, rear: 3 },
  },
  hind: {
    ctrl: [
      [0, 0], [0.75, 0.5], [1.8, 0.7], [2.7, 0.45], [3.25, -0.3], [3.4, -1.2], [3.2, -2.1],
      [2.6, -2.8], [1.8, -3.1], [1.0, -2.85], [0.4, -2.0], [0.1, -0.95],
    ],
    apex: 3,
    tornus: 8,
    cell: { len: 0.4, width: 0.5, shift: 0.05, aim: 1.5 },
    veins: { from: 0.75, to: 2.0, front: 2, mid: 3, rear: 3, anal: [2.3, 2.55], sub: 0 },
  },
  paint: {
    foreTop(p) {
      p.fill(p.lin(0, 0, 4, 0.5, [[0, '#ecebdf'], [0.4, '#fbfaf3'], [1, '#fdfcf7']]));
      p.veins('rgba(110,110,100,0.32)', 0.028);
      p.fill(p.rad(4.2, 1.65, 0.25, 1.15, [[0, 'rgba(48,48,54,0.97)'], [0.6, 'rgba(52,52,58,0.9)'], [1, 'rgba(60,60,66,0)']]));
      p.spot(2.78, 0.5, 0.21, 0.19, 0, '#35353b');
      p.spot(2.62, -0.52, 0.17, 0.16, 0, '#35353b');
      p.finish({ dust: 'rgba(70,70,74,0.7)', dustR: 1.6, edge: 'rgba(90,90,84,0.45)', grain: 0.3 });
    },
    hindTop(p) {
      p.fill(p.lin(0, 0, 3, -2.5, [[0, '#ecebdf'], [0.4, '#fbfaf3'], [1, '#fdfcf7']]));
      p.veins('rgba(110,110,100,0.32)', 0.028);
      p.spot(2.3, 0.33, 0.2, 0.13, -0.25, '#3c3c42');
      p.finish({ dust: 'rgba(70,70,74,0.7)', dustR: 1.6, edge: 'rgba(90,90,84,0.45)', grain: 0.3 });
    },
    foreUnder(p) {
      p.fill(p.lin(0, 0, 4, 0.5, [[0, '#f1efdf'], [1, '#fbf9ee']]));
      p.fill(p.rad(4.2, 1.65, 0.2, 1.4, [[0, 'rgba(236,224,140,0.95)'], [1, 'rgba(236,224,140,0)']]));
      p.veins('rgba(110,110,100,0.3)', 0.028);
      p.spot(2.78, 0.5, 0.2, 0.18, 0, 'rgba(60,60,66,0.75)');
      p.spot(2.62, -0.52, 0.16, 0.15, 0, 'rgba(60,60,66,0.75)');
      p.finish({ dust: 'rgba(90,90,84,0.5)', edge: 'rgba(90,90,84,0.45)', grain: 0.3 });
    },
    hindUnder(p) {
      p.fill(p.lin(0, 0, 3, -2.5, [[0, '#e8e0a4'], [1, '#f2ecb8']]));
      p.veins('rgba(110,110,90,0.4)', 0.03);
      p.finish({ dust: 'rgba(90,90,70,0.55)', dustR: 2.4, edge: 'rgba(90,90,84,0.45)', grain: 0.5 });
    },
  },
};

const glassPaint = (fore) => (p) => {
  const features = (col) => {
    p.veins(col.vein, 0.055);
    p.band(p.m(0, 3), 0.2, col.border);
    if (fore) {
      p.blob([[3.25, 1.6], [3.75, 0.95], [4.2, 0.25], [4.75, 0.3], [4.9, 1.2], [4.3, 1.65]], col.border);
      p.wedge([3.2, 1.5], [3.95, 0.3], 0.34, 0.26, col.white);
      p.ribbon(p.m(1.35, 2.6), 0.2, 0.34, col.rust);
    } else {
      p.ribbon(p.m(0.9, 2.3), 0.2, 0.4, col.rust);
    }
  };
  p.fill('#d6e6ea');
  features({ vein: '#2b1d15', border: '#3b2616', white: '#f6f2e4', rust: '#b5551d' });
  p.alphaBase(0.13);
  p.onAlpha(() => features({ vein: '#fff', border: '#fff', white: '#fff', rust: '#fff' }));
  p.finish({ dust: 'rgba(40,26,16,0.8)', dustR: 0.9, grain: 0.3 });
};

const glasswing = {
  id: 'glasswing',
  name: 'Glasswing',
  sci: 'Greta oto',
  family: 'nymphalid',
  flapHz: 10,
  span: 'about 6 cm (2½ in)',
  accent: '#8a5a34',
  colorTitle: 'No color at all',
  colorText:
    'Most of this wing has no colored scales, so you can see straight through it. The clear parts are also covered in tiny bumps, far too small to see, that stop light from glinting off. Fewer reflections means fewer clues for a hungry bird.',
  extra: 'It is one of very few land animals that hides by being transparent, a trick more common in the sea.',
  body: { shell: '#1f1712', hair: '#3b2a1e', leg: '#1b1613', eye: '#22140c' },
  wing: { rough: 0.25, metal: 0, glow: 0.04, clear: true },
  fore: {
    ctrl: [
      [0, 0], [0.8, 0.5], [2.0, 1.0], [3.3, 1.35], [4.2, 1.4], [4.65, 1.1], [4.6, 0.5],
      [4.2, -0.15], [3.6, -0.7], [3.0, -1.05], [2.0, -0.9], [1.0, -0.55], [0.25, -0.22],
    ],
    apex: 5,
    tornus: 9,
    cell: { len: 0.5, width: 0.4, shift: 0.1 },
    veins: { from: 0.7, to: 2.0, front: 3, mid: 3, rear: 2 },
  },
  hind: {
    ctrl: [
      [0, 0], [0.7, 0.4], [1.7, 0.5], [2.5, 0.25], [2.95, -0.4], [3.0, -1.2], [2.75, -1.95],
      [2.2, -2.5], [1.5, -2.7], [0.8, -2.4], [0.3, -1.6], [0.08, -0.75],
    ],
    apex: 3,
    tornus: 8,
    cell: { len: 0.42, width: 0.45, shift: 0.05, aim: 1.5 },
    veins: { from: 0.8, to: 2.0, front: 2, mid: 3, rear: 2, anal: [2.3], sub: 0 },
  },
  paint: { foreTop: glassPaint(true), hindTop: glassPaint(false), foreUnder: glassPaint(true), hindUnder: glassPaint(false) },
};

export const SPECIES = [monarch, morpho, swallowtail, peacock, white, glasswing];
