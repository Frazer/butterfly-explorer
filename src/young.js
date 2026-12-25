// The earlier life stages of each species: egg, caterpillar and chrysalis.
// Looks are simplified but based on the real animals; durations are typical summer values.
//
// Caterpillar skins are painted with SkinPainter: u runs from the tail (0) to the head (1) across
// 13 segments, and a runs from the middle of the back (0) round to the belly (1).

// u of a point on segment s (0 = just behind the head … 12 = the tail), f of the way back along it.
const at = (s, f) => (13 - s - f) / 13;
const eachSeg = (fn, from = 0, to = 12) => {
  for (let s = from; s <= to; s++) fn(s);
};
// A band across one segment between fractions f0 and f1 (measured from its front edge).
const ring = (p, s, f0, f1, color, a0 = 0, a1 = 1, alpha = 1) => p.band(at(s, f1), at(s, f0), color, a0, a1, alpha);

const plainHead = (color, shade) => (g, w, h) => {
  g.fillStyle = color;
  g.fillRect(0, 0, w, h);
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(255,255,255,0.12)');
  grad.addColorStop(1, shade);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
};

export const YOUNG = {
  monarch: {
    plant: 'milkweed',
    adult: '2 to 6 weeks in summer; the generation that migrates lives up to 8 months',
    egg: {
      shape: 'cone',
      h: 0.12,
      r: 0.046,
      ribs: 22,
      color: '#f3ecc6',
      days: 'about 4 days',
      note: 'Cream-colored and ridged like a tiny lantern, about 1.2 mm tall. A monarch glues each egg to a milkweed plant, usually under a young leaf, one egg per plant. She may lay several hundred.',
    },
    cat: {
      title: 'Stripes that say “poison”',
      note: 'White, yellow and black bands warn birds that this caterpillar tastes terrible. It gets its poison from the milkweed it eats, and keeps it for life.',
      days: 'about 2 weeks',
      hatch: '#cfd3b4',
      legs: '#17130f',
      prolegs: '#1b1712',
      paint(p) {
        p.fill('#f4f1e4');
        eachSeg((s) => {
          ring(p, s, 0.0, 0.13, '#17130f');
          ring(p, s, 0.13, 0.33, '#f1c61c');
          ring(p, s, 0.33, 0.5, '#17130f');
          ring(p, s, 0.68, 0.8, '#17130f');
          ring(p, s, 0.8, 0.94, '#f1c61c', 0, 0.62);
        });
        p.band(0, 1, '#1d1a16', 0.8, 1);
        p.band(0, 0.03, '#17130f');
      },
      head(g, w, h) {
        g.fillStyle = '#16130f';
        g.fillRect(0, 0, w, h);
        g.strokeStyle = '#f1c61c';
        g.lineWidth = h * 0.085;
        for (const k of [0.6, 1.25]) {
          g.beginPath();
          g.ellipse(w * 0.25, h * 0.62, w * 0.075 * k, h * 0.3 * k, 0, Math.PI * 1.02, Math.PI * 1.98);
          g.stroke();
        }
        g.fillStyle = '#f4f1e4';
        g.beginPath();
        g.moveTo(w * 0.25, h * 0.56);
        g.lineTo(w * 0.225, h * 0.78);
        g.lineTo(w * 0.275, h * 0.78);
        g.fill();
      },
      filaments: true,
      special: {
        name: 'Tentacles',
        text: 'Not antennae and not stingers. These soft black tentacles twitch when the caterpillar is disturbed and probably help it feel what is around it. The longer pair is at the front.',
      },
    },
    pupa: {
      title: 'Jade and gold',
      note: 'Smooth jade green with a crown of gold dots. It hangs straight down from a button of silk, usually under a leaf or twig.',
      days: 'about 10 days',
      style: 'hang',
      len: 2.5,
      flat: 0.94,
      rough: 0.3,
      metal: 0,
      profile: [[0, 0.1], [0.07, 0.36], [0.17, 0.58], [0.25, 0.65], [0.33, 0.6], [0.5, 0.5], [0.7, 0.4], [0.86, 0.27], [0.96, 0.13], [1, 0.02]],
      wing: '#3f9a70',
      paint(p) {
        p.fill('#79c99b');
        p.band(0.3, 1, '#8fd6a8', 0, 0.45, 0.5);
        for (const u of [0.06, 0.11, 0.16]) p.band(u, u + 0.006, '#4f9f78', 0, 1, 0.55);
        p.band(0.237, 0.262, '#15120f', 0, 0.58);
        p.band(0.262, 0.272, '#e8c34a', 0, 0.58, 0.8);
      },
      gold: [
        [0.25, 0.05, 1], [0.25, 0.15, 1], [0.25, 0.25, 1], [0.25, 0.35, 1], [0.25, 0.45, 1], [0.25, 0.54, 0.8],
        [0.52, 0.1, 1.1], [0.7, 0.42, 1], [0.88, 0.3, 1.1], [0.93, 0.62, 0.9],
      ],
      special: {
        name: 'Gold dots',
        text: 'Nobody is sure what they are for. They are not metal: the shine comes from thin layers in the skin that reflect light, a little like the blue of a morpho wing. They may help the chrysalis hide by looking like drops of dew.',
      },
    },
  },

  morpho: {
    plant: 'plants of the pea family',
    adult: 'about 3 or 4 weeks',
    egg: {
      shape: 'dome',
      h: 0.1,
      r: 0.085,
      ribs: 0,
      color: '#cfe8b0',
      days: 'a week or two',
      note: 'A pale green dome, like a drop of dew. Laid one at a time on the leaves its caterpillar will eat.',
    },
    cat: {
      title: 'Hairy and colorful',
      note: 'Red-brown with bright yellow-green patches and tufts of hair that can irritate skin. It rests by day and feeds mostly at night.',
      days: 'about 2 months',
      hatch: '#c9a58a',
      legs: '#3a1c12',
      prolegs: '#6b2c1c',
      paint(p) {
        p.fill('#7c2f1e');
        p.speckle(500, '#57190f', 0.02, 0.06, 3, 0.5);
        for (const s of [3, 4, 8, 9]) {
          p.dot(at(s, 0.5), 0, 0.3, '#cfe04a');
          p.dot(at(s, 0.5), 0, 0.17, '#eef58a');
        }
        eachSeg((s) => p.dot(at(s, 0.5), 0.52, 0.06, '#f0d9b0'));
        p.stripe(0.62, 0.05, '#e9d2a8', 0, 1, 0.6);
      },
      head: plainHead('#8a3320', 'rgba(40,0,0,0.35)'),
      spines: { per: 8, len: 0.42, thick: 0.012, color: '#ead9c2', fan: 0.7, a: [0.12, 0.34, 0.55, 0.7] },
      special: {
        name: 'Hair tufts',
        text: 'Tufts of long hairs make the caterpillar look bigger and are unpleasant to bite. On some caterpillars the hairs can irritate skin, so wild ones are best left untouched.',
      },
    },
    pupa: {
      title: 'An unripe fruit',
      note: 'Plump and pale jade green, like a small unripe fruit hanging among the leaves.',
      days: 'about 2 weeks',
      style: 'hang',
      len: 2.6,
      flat: 0.95,
      rough: 0.35,
      metal: 0,
      profile: [[0, 0.1], [0.08, 0.38], [0.2, 0.6], [0.36, 0.7], [0.55, 0.7], [0.74, 0.58], [0.89, 0.36], [0.97, 0.15], [1, 0.02]],
      wing: '#6dab64',
      paint(p) {
        p.fill('#a9dc9c');
        p.band(0.25, 1, '#c1e9b0', 0, 0.4, 0.5);
        for (const u of [0.07, 0.13, 0.19]) p.band(u, u + 0.006, '#7fbb72', 0, 1, 0.5);
        for (const [u, a] of [[0.3, 0.2], [0.45, 0.35], [0.62, 0.22]]) p.dot(u, a, 0.035, '#f1ee9a');
      },
      gold: [],
    },
  },

  swallowtail: {
    plant: 'trees such as tulip tree, wild cherry and ash',
    adult: 'about 2 weeks',
    egg: {
      shape: 'ball',
      h: 0.1,
      r: 0.055,
      ribs: 0,
      color: '#b9d77a',
      days: 'about a week',
      note: 'A smooth green ball about a millimetre across, laid one at a time on top of a leaf, often high in a tree.',
    },
    cat: {
      title: 'Dressed as a snake',
      note: 'When small it looks like a bird dropping. When big it turns green, with two fake eyes on its swollen shoulders, so that a hungry bird sees a little snake instead.',
      days: '3 to 4 weeks',
      hatch: '#6a5a44',
      legs: '#7a6a3c',
      prolegs: '#5d9a3c',
      bulge: (x) => 0.2 * Math.exp(-((x - 10.3) ** 2) / 1.6),
      paint(p) {
        p.fill('#5fae3a');
        p.band(0, 1, '#86c45a', 0.62, 1, 0.8);
        p.speckle(700, '#4a9330', 0.015, 0.04, 9, 0.5);
        eachSeg((s) => {
          p.dot(at(s, 0.5), 0.22, 0.028, '#7fb8ff');
          p.dot(at(s, 0.5), 0.5, 0.024, '#7fb8ff');
        }, 4, 11);
        ring(p, 3, 0.72, 0.9, '#f3d64a');
        ring(p, 3, 0.9, 1.0, '#16130f');
        const eu = at(2, 0.42);
        p.dot(eu, 0.24, 0.165, '#f3d64a');
        p.dot(eu, 0.24, 0.13, '#16130f');
        p.dot(eu - 0.004, 0.24, 0.085, '#f3d64a');
        p.dot(eu - 0.006, 0.24, 0.058, '#16130f');
        p.dot(eu - 0.012, 0.2, 0.026, '#9cc9ff');
      },
      head: plainHead('#9a7a4c', 'rgba(60,30,0,0.3)'),
      special: {
        name: 'Fake eyes',
        at: [10.42, 0.24],
        text: 'Those are not eyes: the real ones are tiny and down on the head. These spots make the front end look like a small snake. If that doesn’t work, the caterpillar pokes out a smelly orange fork from behind its head.',
      },
    },
    pupa: {
      title: 'A broken twig',
      note: 'Brown and rough like a snapped-off twig. It doesn’t hang: it leans back in a belt of silk, like a window cleaner in a harness. Late-summer ones stay like this all winter.',
      days: 'about 2 weeks in summer',
      style: 'girdle',
      len: 3.0,
      flat: 0.9,
      rough: 0.92,
      metal: 0,
      horns: 0.22,
      profile: [[0, 0.07], [0.08, 0.26], [0.25, 0.44], [0.45, 0.52], [0.62, 0.5], [0.8, 0.42], [0.93, 0.3], [1, 0.14]],
      wing: '#5a4026',
      paint(p) {
        p.fill('#8a6a45');
        p.speckle(900, '#5f452a', 0.02, 0.08, 4, 0.45);
        p.speckle(500, '#b89a70', 0.015, 0.05, 5, 0.4);
        p.stripe(0.5, 0.1, '#c8ad7e', 0.05, 0.95, 0.55);
        p.stripe(0, 0.12, '#5a4026', 0.05, 0.95, 0.5);
        for (const u of [0.08, 0.14, 0.2, 0.26]) p.band(u, u + 0.007, '#4a341e', 0, 1, 0.6);
      },
      gold: [],
      special: {
        name: 'Silk belt',
        text: 'A loop of silk the caterpillar spun around its own middle before it changed. Together with the hook at the tail, it holds the chrysalis against its twig.',
      },
    },
  },

  peacock: {
    plant: 'stinging nettles',
    adult: 'up to 11 months, because it sleeps through the winter',
    egg: {
      shape: 'barrel',
      h: 0.085,
      r: 0.04,
      ribs: 8,
      color: '#a9cf6a',
      days: 'about 2 weeks',
      note: 'Green with eight bold ribs. Peacocks pile hundreds of eggs in a heap under a nettle leaf. We are following just one of them.',
    },
    cat: {
      title: 'Safety in numbers',
      note: 'Velvet black, speckled with white and covered in spines. Peacock caterpillars live together in a silk web on nettles, and when something disturbs them they all jerk at once.',
      days: 'about a month',
      hatch: '#8f9a78',
      legs: '#15120f',
      prolegs: '#b06a36',
      paint(p) {
        p.fill('#151312');
        p.speckle(1500, '#f4f1ea', 0.012, 0.028, 12, 0.95, 0, 0.8);
        p.band(0, 1, '#2a231d', 0.82, 1);
      },
      head: plainHead('#0e0c0b', 'rgba(0,0,0,0.3)'),
      glossyHead: true,
      spines: { per: 6, len: 0.3, thick: 0.03, color: '#15120f', fan: 0.25, a: [0.1, 0.36, 0.6] },
      special: {
        name: 'Spines',
        text: 'Rows of branching black spines make this caterpillar a prickly mouthful. They look fierce, but they do not sting.',
      },
    },
    pupa: {
      title: 'Spiky and shimmering',
      note: 'Grey-green or brown, with two rows of points and a metallic shimmer. Touch it and it wriggles hard to scare off attackers.',
      days: '2 to 4 weeks',
      style: 'hang',
      len: 2.3,
      flat: 0.9,
      rough: 0.45,
      metal: 0.25,
      horns: 0.2,
      spikes: [0.2, 0.28, 0.36, 0.45, 0.56, 0.68],
      profile: [[0, 0.09], [0.1, 0.3], [0.28, 0.5], [0.48, 0.56], [0.68, 0.5], [0.86, 0.34], [0.96, 0.18], [1, 0.05]],
      wing: '#5c5a40',
      paint(p) {
        p.fill('#8f8a68');
        p.speckle(700, '#5f5a40', 0.02, 0.06, 6, 0.4);
        p.stripe(0, 0.2, '#a6a07a', 0.1, 0.9, 0.5);
        for (const u of [0.09, 0.15, 0.21]) p.band(u, u + 0.007, '#55503a', 0, 1, 0.6);
      },
      gold: [[0.3, 0.12, 0.9], [0.4, 0.12, 0.9], [0.5, 0.14, 0.8], [0.62, 0.3, 0.8]],
      special: {
        name: 'Metallic spots',
        text: 'Small patches that gleam like metal. The shine comes from thin layers in the skin that reflect light, not from any real metal.',
      },
    },
  },

  white: {
    plant: 'cabbages and their relatives, such as broccoli, kale and mustard',
    adult: 'about 3 weeks',
    egg: {
      shape: 'bottle',
      h: 0.1,
      r: 0.027,
      ribs: 12,
      color: '#f1e59a',
      days: 'about a week',
      note: 'Shaped like a tiny yellow skittle standing on end, about a millimetre tall. Laid one at a time, often under a cabbage leaf.',
    },
    cat: {
      title: 'Green on green',
      note: 'Velvety green with a thin yellow line down its back, which makes it almost invisible on a cabbage leaf. Gardeners call it the cabbage worm.',
      days: '2 to 3 weeks',
      hatch: '#d6dc9a',
      legs: '#8faa58',
      prolegs: '#7fae4e',
      paint(p) {
        p.fill('#7fae4e');
        p.speckle(2200, '#5d8a36', 0.008, 0.02, 14, 0.7);
        p.speckle(900, '#a4cc70', 0.008, 0.018, 15, 0.6);
        p.stripe(0, 0.035, '#dcd64e');
        eachSeg((s) => p.dot(at(s, 0.5), 0.5, 0.045, '#dcd64e', 0.9));
        p.band(0, 1, '#93bf62', 0.7, 1, 0.8);
      },
      head: plainHead('#7aa64a', 'rgba(20,50,0,0.3)'),
      special: {
        name: 'Velvet coat',
        at: [6.5, 0.12],
        text: 'The velvety look comes from thousands of very short hairs. Many of them carry a tiny bead of oily liquid at the tip that ants and other small attackers can’t stand.',
      },
    },
    pupa: {
      title: 'Matches its background',
      note: 'Angular and speckled. It may be green or brown, depending on what the caterpillar was sitting on when it changed. Held on by a silk belt, like the swallowtail’s.',
      days: '1 to 2 weeks in summer',
      style: 'girdle',
      len: 2.0,
      flat: 0.88,
      rough: 0.6,
      metal: 0,
      horns: 0,
      spikes: [0.42],
      profile: [[0, 0.06], [0.1, 0.22], [0.3, 0.4], [0.5, 0.48], [0.68, 0.44], [0.84, 0.3], [0.95, 0.15], [1, 0.03]],
      wing: '#6e9440',
      paint(p) {
        p.fill('#9bbf5c');
        p.speckle(380, '#1d1d16', 0.012, 0.022, 8, 0.85);
        p.stripe(0.5, 0.05, '#e0db70', 0.05, 0.95, 0.8);
        p.stripe(0, 0.05, '#e0db70', 0.05, 0.95, 0.7);
        for (const u of [0.09, 0.15, 0.21, 0.27]) p.band(u, u + 0.007, '#6f9440', 0, 1, 0.6);
      },
      gold: [],
      special: {
        name: 'Silk belt',
        text: 'A loop of silk the caterpillar spun around its own middle before it changed. Together with the hook at the tail, it holds the chrysalis in place.',
      },
    },
  },

  glasswing: {
    plant: 'poisonous plants of the nightshade family',
    adult: 'several weeks',
    egg: {
      shape: 'bottle',
      h: 0.09,
      r: 0.034,
      ribs: 16,
      color: '#eef0d8',
      days: 'a few days',
      note: 'A tiny pale egg laid on plants that are poisonous to most animals. The mother picks them on purpose.',
    },
    cat: {
      title: 'Poison eater',
      note: 'It eats leaves that are poisonous to most animals and stores the poison in its own body. The bright stripes along its sides are a warning.',
      days: 'a few weeks',
      hatch: '#d5e0b0',
      legs: '#86a85a',
      prolegs: '#8fc95a',
      paint(p) {
        p.fill('#8fc95a');
        p.band(0, 1, '#b2dd80', 0, 0.2, 0.6);
        p.stripe(0.4, 0.06, '#8b4fb3');
        p.stripe(0.5, 0.05, '#d94a3a');
        p.band(0, 1, '#a9d67a', 0.7, 1, 0.8);
      },
      head: plainHead('#8dbf58', 'rgba(20,60,0,0.3)'),
      special: {
        name: 'Warning stripes',
        at: [6.5, 0.45],
        text: 'Bright stripes tell birds this caterpillar is not good to eat. The poison comes from its food plant, and the adult butterfly keeps it too.',
      },
    },
    pupa: {
      title: 'A drop of chrome',
      note: 'As shiny as polished metal. It mirrors the leaves around it, which makes it surprisingly hard to spot.',
      days: 'a week or two',
      style: 'hang',
      len: 1.8,
      flat: 0.92,
      rough: 0.16,
      metal: 0.95,
      profile: [[0, 0.09], [0.1, 0.34], [0.3, 0.56], [0.5, 0.62], [0.72, 0.52], [0.9, 0.3], [0.98, 0.12], [1, 0.02]],
      wing: '#8aa894',
      paint(p) {
        p.fill('#cfe6d4');
        for (const u of [0.08, 0.14, 0.2]) p.band(u, u + 0.008, '#93b3a0', 0, 1, 0.6);
        p.stripe(0.5, 0.03, '#7c8f5a', 0.1, 0.9, 0.5);
      },
      gold: [],
      special: {
        name: 'Mirror skin',
        text: 'The whole chrysalis works like a tiny curved mirror. Layers in its skin bounce light back, so it shows you the leaves around it instead of itself.',
      },
    },
  },
};
