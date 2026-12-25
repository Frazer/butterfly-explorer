// The words: what each stage, movement, change and body part is about.
// Functions get (species, young) where young is that species' entry in young.js.

export const STAGES = [
  { id: 'egg', label: 'Egg' },
  { id: 'caterpillar', label: 'Caterpillar' },
  { id: 'chrysalis', label: 'Chrysalis' },
  { id: 'butterfly', label: 'Butterfly' },
];

// The button that plays the change to the next stage.
export const NEXT = {
  egg: 'Hatch',
  caterpillar: 'Make a chrysalis',
  chrysalis: 'Come out',
  butterfly: 'Lay an egg',
};

export const MODES = {
  egg: [
    {
      id: 'rest',
      label: 'Egg',
      title: 'The egg',
      text: (s, y) =>
        `Every butterfly starts as an egg about the size of a pinhead. Inside, a single cell is busy turning into a caterpillar. The mother has glued it to exactly the kind of plant her caterpillar will need to eat: ${y.plant}.`,
      stat: (s, y) => `A ${s.name.toLowerCase()} egg hatches after ${y.egg.days}`,
    },
  ],

  caterpillar: [
    {
      id: 'crawl',
      label: 'Crawl',
      title: 'Crawling',
      text: () =>
        `A caterpillar walks in a wave. Its back legs let go and step forward first, then each pair in front follows, so a ripple runs from tail to head. Watch the body bunch up where the wave is passing. The stumpy legs grip with rings of tiny hooks.`,
      stat: () => `Sixteen legs: six real ones and ten stumpy “false legs”`,
    },
    {
      id: 'eat',
      label: 'Eat',
      title: 'Eating',
      text: (s, y) =>
        `A caterpillar is an eating machine. It reaches out and swings its head in an arc, slicing off a strip of leaf with jaws that close sideways like scissors. Then it shuffles forward and starts the next arc. A ${s.name.toLowerCase()} caterpillar eats ${y.plant}.`,
      stat: () => `Look at the scalloped edge it leaves behind`,
    },
    {
      id: 'grow',
      label: 'Grow',
      stat: () => `A caterpillar sheds its skin four times before it becomes a chrysalis`,
      steps: [
        {
          title: 'Growing: size 1 of 5',
          text: (s, y) =>
            `Time-lapse: ${y.cat.days} squeezed into half a minute. A new caterpillar is pale and only a couple of millimetres long. Its one job is to eat.`,
        },
        {
          title: 'Growing: size 2 of 5',
          text: () =>
            `First moult. A caterpillar’s skin can only stretch so far. When it gets too tight, the caterpillar splits it open and wriggles out wearing a new, roomier one. Now its real colors show.`,
        },
        {
          title: 'Growing: size 3 of 5',
          text: () =>
            `Watch the head. It is a hard capsule that can’t stretch at all, so it stays the same size while the body swells, then jumps up a size at each moult.`,
        },
        {
          title: 'Growing: size 4 of 5',
          text: () => `It eats more every day. Many caterpillars eat their old skin too, so nothing goes to waste.`,
        },
        {
          title: 'Growing: size 5 of 5',
          text: () =>
            `The last and biggest size, when most of the growing happens. A monarch caterpillar ends up about 2,000 times heavier than it was when it hatched.`,
        },
      ],
    },
  ],

  chrysalis: [
    {
      id: 'rest',
      label: 'Chrysalis',
      title: 'The chrysalis',
      text: () =>
        `This is not a case the caterpillar built. It is the animal itself, in its pupa stage, wearing a hard new skin. It can’t walk or eat, though it can wriggle if something touches it. Inside, most of the caterpillar’s body is being taken apart and rebuilt as a butterfly.`,
      stat: (s, y) => `A ${s.name.toLowerCase()} stays a chrysalis for ${y.pupa.days}`,
    },
    {
      id: 'compare',
      label: 'Chrysalis or cocoon?',
      title: 'Chrysalis or cocoon?',
      text: () =>
        `They are not the same thing. A chrysalis is the pupa of a butterfly: bare and hard-skinned, with no wrapping. A cocoon is a silk sleeping bag that many moth caterpillars spin around themselves before they change. The moth’s pupa lies inside it. Butterflies don’t spin cocoons.`,
      stat: () => `Chrysalis = the animal itself · Cocoon = a silk wrapper around it`,
    },
  ],

  butterfly: [
    {
      id: 'fly',
      label: 'Fly',
      title: 'Flying',
      text: () =>
        `Each downstroke pushes air down and bounces the light body up; each upstroke lets it sink again. That is why butterflies flutter and bob instead of flying in a straight line. Watch the wingtips bend and trail behind on every beat.`,
      stat: (s) => `A ${s.name.toLowerCase()} beats its wings about ${s.flapHz} times a second`,
    },
    {
      id: 'glide',
      label: 'Glide',
      title: 'Gliding',
      text: () =>
        `A few quick flaps, then the wings lock into a shallow V and the butterfly coasts. Gliding costs almost no energy. Migrating monarchs ride rising warm air this way, like tiny hawks, to travel thousands of kilometres.`,
      stat: () => `Flap, flap, flap… glide`,
    },
    {
      id: 'walk',
      label: 'Walk',
      title: 'Walking',
      text: (s) =>
        s.family === 'nymphalid'
          ? `Look closely: this butterfly walks on only four legs. Its front pair is tiny and stays folded against its chest. The legs move in diagonal pairs, and sensors on the feet taste the leaf with every step.`
          : `Six legs move in two teams of three, so a tripod of feet is always on the ground. Sensors on the feet taste the leaf with every step. That is how a mother butterfly checks she has found the right plant for her eggs.`,
      stat: (s) => (s.family === 'nymphalid' ? `Four walking legs, two tiny folded ones` : `Six walking legs, three down at a time`),
    },
    {
      id: 'sip',
      label: 'Sip nectar',
      title: 'Sipping nectar',
      text: () =>
        `Butterflies can’t chew. They unroll a long drinking straw called a proboscis, dip it into a flower and pump sugary nectar up with muscles in the head. Switch on “See inside” to watch the nectar travel down into its nectar tank.`,
      stat: () => `The proboscis rolls up like a party blower when not in use`,
    },
    {
      id: 'bask',
      label: 'Bask',
      title: 'Basking',
      text: () =>
        `Butterflies can’t make their own body heat. Before flying they spread their wings in the sun like solar panels to warm up the flight muscles in the thorax, which need to be about 30 °C (86 °F) or warmer.`,
      stat: () => `Too cold to fly? Sunbathe first`,
    },
  ],
};

// The changes from one stage to the next, told step by step.
export const EVENTS = {
  lay: {
    stat: () => `Butterflies lay their eggs only on plants their caterpillars can eat`,
    steps: [
      {
        title: 'Finding the right plant',
        text: (s, y) =>
          `A mother butterfly won’t lay just anywhere. Her caterpillars can only eat certain plants (for her, ${y.plant}), so she lands and tastes the leaf with her feet to make sure.`,
      },
      {
        title: 'Gluing down an egg',
        text: () =>
          `She curls her abdomen down to the leaf and glues on a single egg. It comes out soft and hardens in the air. Many kinds tuck their eggs underneath the leaf; ours lays on top so you can watch.`,
      },
      {
        title: 'Off she goes',
        text: () =>
          `That is all the care the egg gets. She flies on to lay more, and it is on its own. Many butterflies lay several hundred eggs, a few at a time, over their short lives.`,
      },
    ],
  },

  hatch: {
    stat: (s, y) => `${s.name} eggs hatch after ${y.egg.days}`,
    steps: [
      {
        title: 'Ready to hatch',
        text: () =>
          `The top of the egg has turned dark. That is the caterpillar’s head showing through the shell: it is fully formed and ready to come out.`,
      },
      {
        title: 'Chewing its way out',
        text: () => `There is no door, so it eats one. The caterpillar chews a hole in the top of the shell and squeezes through.`,
      },
      {
        title: 'First meal: the eggshell',
        text: () =>
          `Out at last, and only a couple of millimetres long. Many new caterpillars turn straight round and eat their own eggshell. It is rich food, and it leaves no clue for hunters.`,
      },
    ],
  },

  pupate: {
    stat: () => `The chrysalis forms underneath the caterpillar’s last skin`,
    steps: [
      {
        title: 'Time to stop eating',
        text: () =>
          `Fully grown, the caterpillar stops eating and goes looking for somewhere sheltered. The underside of a leaf will do nicely.`,
      },
      {
        title: 'Spinning a silk button',
        text: () =>
          `Swinging its head from side to side, it weaves a small pad of silk from the nozzle under its mouth. This button is what the chrysalis will hold on to.`,
      },
      {
        title: (s, y) => (y.pupa.style === 'hang' ? 'Hanging in a J' : 'Tying a safety belt'),
        text: (s, y) =>
          y.pupa.style === 'hang'
            ? `It grips the silk with its last pair of legs, lets go with all the others, and hangs head-down in the shape of a J. It stays like this for about a day.`
            : `This kind doesn’t hang head-down. It hooks its tail into the silk, spins a loop of thread around its own middle and leans back in it, like a window cleaner in a harness.`,
      },
      {
        title: 'Shedding its skin one last time',
        text: () =>
          `The skin splits behind the head and the caterpillar wriggles it up toward its tail, like peeling off a sock. But what is underneath is not a caterpillar any more. It is the chrysalis.`,
      },
      {
        title: 'The chrysalis hardens',
        text: () =>
          `It twists to hook its tail into the silk and lets the old skin drop. Over the next hour or so it shrinks into its final shape, and its soft new skin hardens into a shell.`,
      },
      {
        title: 'Still growing',
        text: () => `It isn’t big enough yet. First it has to finish eating and growing.`,
      },
    ],
  },

  emerge: {
    stat: () => `A butterfly comes out full size. It will never grow again.`,
    steps: [
      {
        title: 'Ready to come out',
        text: () =>
          `The shell itself is clear: the color you saw was the animal inside. Now the butterfly is finished, and you can see it through the shell.`,
      },
      {
        title: 'Out it climbs',
        text: () =>
          `The shell splits and the butterfly pulls itself out, then holds on tight with its feet. Its wings are tiny, soft and crumpled, and its body is fat with fluid.`,
      },
      {
        title: 'Pumping up its wings',
        text: () =>
          `It pumps fluid from its body into the veins of its wings, and they unfold like a balloon being blown up. Meanwhile it zips the two halves of its proboscis together to make a single straw.`,
      },
      {
        title: 'Drying off',
        text: () =>
          `The wings have to hang down until they dry and stiffen, which takes an hour or two in real life. If the butterfly fell now, they could stay crumpled for good.`,
      },
    ],
  },
};

const INK = '#3a3330';

export const PARTS = {
  egg: [
    {
      id: 'eshell',
      name: 'Shell',
      group: 'outside',
      color: '#e9dfae',
      text: 'A tough case that keeps the egg from drying out. The ridges make it stronger, like the folds in corrugated cardboard, and tiny pores between them let air in so the growing caterpillar can breathe.',
    },
    {
      id: 'eglue',
      name: 'Glue',
      group: 'outside',
      color: '#cdbf7a',
      text: 'The mother fixes each egg in place with a dab of glue that sets hard. It has to hold through wind and rain until the caterpillar hatches.',
    },
    {
      id: 'ebaby',
      name: 'Caterpillar inside',
      group: 'outside',
      color: '#2b2620',
      text: 'The egg starts as a single cell. Over a few days it becomes a tiny caterpillar, curled up tight. Just before hatching, its dark head shows through the top of the shell.',
    },
  ],

  caterpillar: [
    {
      id: 'chead',
      name: 'Head',
      group: 'outside',
      color: '#5b5048',
      text: 'A hard capsule that holds the jaws, the eyes and a pair of very short antennae. Because it can’t stretch, it only gets bigger when the caterpillar sheds its skin.',
    },
    {
      id: 'ceyes',
      name: 'Simple eyes',
      group: 'outside',
      color: '#0b0908',
      text: 'Six tiny eyes on each side, twelve in all. They can tell light from dark and not much more, so a caterpillar finds its way mostly by touch, taste and smell.',
    },
    {
      id: 'jaws',
      name: 'Jaws',
      group: 'outside',
      color: '#241a12',
      text: 'Strong jaws that close sideways like a pair of scissors, not up and down like ours. They slice off bites of leaf. A butterfly has no jaws at all: these disappear in the chrysalis.',
    },
    {
      id: 'spinneret',
      name: 'Silk nozzle',
      group: 'outside',
      color: '#e9dfc4',
      text: 'A tiny nozzle under the mouth squirts liquid silk that hardens into thread. The caterpillar lays a silk trail to grip as it walks, and later spins the button its chrysalis hangs from.',
    },
    {
      id: 'tlegs',
      name: 'True legs',
      group: 'outside',
      color: INK,
      text: 'Six jointed legs, each ending in a claw, on the three segments behind the head. These become the butterfly’s six legs. A caterpillar uses them mostly for holding its food.',
    },
    {
      id: 'prolegs',
      name: 'False legs',
      group: 'outside',
      color: '#6b5a48',
      text: 'Five pairs of soft, stumpy legs called prolegs. Each ends in a pad ringed with tiny hooks that grip like Velcro. They do most of the walking, and they vanish in the chrysalis.',
    },
    {
      id: 'skin',
      name: 'Skin & segments',
      group: 'outside',
      color: '#f1c61c',
      text: 'Thirteen soft segments behind the head: three will become the butterfly’s thorax and ten its abdomen. Under the skin are around 4,000 muscles. You have about 650.',
    },
    {
      id: 'cspir',
      name: 'Breathing holes',
      group: 'outside',
      color: '#0d0a08',
      text: 'Nine holes along each side: one near the head and eight on the abdomen. Air goes in through them. Caterpillars have no lungs and don’t breathe through their mouths.',
    },
    {
      id: 'cspecial',
      group: 'outside',
      color: '#15120f',
      name: (s, y) => y.cat.special.name,
      text: (s, y) => y.cat.special.text,
    },
    {
      id: 'cgut',
      name: 'Gut',
      group: 'inside',
      color: '#7bc043',
      text: 'Most of a caterpillar is stomach. One long tube runs from mouth to tail, and chewed leaf moves along it like a conveyor belt. The pellets that come out of the far end are called frass.',
    },
    {
      id: 'csilk',
      name: 'Silk glands',
      group: 'inside',
      color: '#f6eecf',
      text: 'Two long, wavy tubes that make liquid silk. They are really giant spit glands, and they meet at the nozzle under the mouth.',
    },
    {
      id: 'cheart',
      name: 'Heart',
      group: 'inside',
      color: '#ef4444',
      text: 'A tube along the back that squeezes in a wave from tail to head, pushing blood forward. Insect blood is not red and does not carry oxygen: it washes around the organs, delivering food.',
    },
    {
      id: 'cnerve',
      name: 'Brain & nerve cord',
      group: 'inside',
      color: '#ffd23f',
      text: 'A small brain in the head, and a nerve cord that runs along the belly with a knot of nerves in each segment. Each knot helps to run its own stretch of the body.',
    },
    {
      id: 'ctrachea',
      name: 'Breathing tubes',
      group: 'inside',
      color: '#8fd3ff',
      text: 'Air from the breathing holes travels down these tubes, which branch finer and finer until they reach every part of the body.',
    },
    {
      id: 'cbuds',
      name: 'Wing buds',
      group: 'inside',
      color: '#e8730f',
      text: 'A hidden surprise: even a caterpillar has the beginnings of wings. Four little pads of cells inside its body wait until the chrysalis stage, then grow into the butterfly’s four wings.',
    },
  ],

  chrysalis: [
    {
      id: 'pshell',
      name: 'Shell',
      group: 'outside',
      color: '#79c99b',
      text: 'The chrysalis’s own hardened skin. Look closely and you can see the butterfly’s shape pressed into it: wings, antennae, legs and proboscis, all folded flat against the body.',
    },
    {
      id: 'pwings',
      name: 'Wing cases',
      group: 'outside',
      color: '#3f9a70',
      text: 'The future wings lie folded here, each no bigger than a fingernail. A day before the butterfly comes out, the shell turns clear and their colors show through.',
    },
    {
      id: 'pcrem',
      name: 'Hook & silk button',
      group: 'outside',
      color: '#14110e',
      text: 'A black stalk tipped with tiny hooks, called the cremaster, pushed into a pad of silk like Velcro. It is what holds the chrysalis up.',
    },
    {
      id: 'pspecial',
      group: 'outside',
      color: '#f2c14a',
      show: (s, y) => !!y.pupa.special,
      name: (s, y) => y.pupa.special.name,
      text: (s, y) => y.pupa.special.text,
    },
    {
      id: 'cocoon',
      name: 'Cocoon',
      group: 'compare',
      color: '#d9c9a4',
      text: 'A case of silk that a moth caterpillar spins around itself. A silkworm’s cocoon is one unbroken thread up to about 900 metres long. We have cut this one open so you can see inside.',
    },
    {
      id: 'mothpupa',
      name: 'Moth pupa',
      group: 'compare',
      color: '#5b2e17',
      text: 'This is the moth’s pupa, lying inside its cocoon. It is the part that matches the butterfly’s chrysalis: the animal itself, changing shape. The cocoon is only its wrapping.',
    },
  ],

  butterfly: [
    {
      id: 'head',
      name: 'Head',
      group: 'outside',
      color: '#5b5048',
      text: 'The sensing end. It carries the eyes, the antennae and the mouthparts, with a small brain inside.',
    },
    {
      id: 'eyes',
      name: 'Compound eyes',
      group: 'outside',
      color: '#6b3d1f',
      text: 'Each big eye is made of thousands of tiny lenses packed together. Butterflies see almost all the way around themselves at once, and they can see ultraviolet colors that are invisible to us.',
    },
    {
      id: 'antennae',
      name: 'Antennae',
      group: 'outside',
      color: INK,
      text: 'Two feelers with clubbed tips. They smell flowers and other butterflies from far away and help with balance in flight. Monarchs also use theirs as part of a built-in sun compass when they migrate.',
    },
    {
      id: 'proboscis',
      name: 'Proboscis',
      group: 'outside',
      color: '#6a4a36',
      text: 'A drinking straw for a mouth. It is really two long half-tubes that the butterfly zips together right after it comes out of its chrysalis. It stays coiled under the head until it is time to drink.',
    },
    {
      id: 'thorax',
      name: 'Thorax',
      group: 'outside',
      color: '#4a413b',
      text: 'The middle section is the engine room. All four wings and all six legs attach here, and nearly all the space inside is filled with flight muscle.',
    },
    {
      id: 'wings',
      name: 'Wings & scales',
      group: 'outside',
      color: '#e8730f',
      text: 'Each wing is a thin clear skin stretched over a frame of veins. It is covered in thousands of tiny scales that overlap like roof tiles, and the scales carry all the color. The front and back wings overlap and beat together as one.',
    },
    {
      id: 'legs',
      name: 'Legs',
      group: 'outside',
      color: INK,
      text: 'Six jointed legs with tiny claws at the end for gripping. Butterflies taste with their feet: sensors on the last segment tell them if they are standing on something sweet. In many species the front pair is tiny and stays tucked away.',
    },
    {
      id: 'abdomen',
      name: 'Abdomen',
      group: 'outside',
      color: '#4a413b',
      text: 'The long, bendy back section. It holds the heart, most of the gut, breathing tubes and, in females, the eggs. In flight it swings up and down to help balance the body.',
    },
    {
      id: 'muscles',
      name: 'Flight muscles',
      group: 'inside',
      color: '#e9806e',
      text: 'The wings are not pulled directly. Two sets of muscles squeeze the springy thorax instead. One set pulls its roof down, which levers the wings up. The other set shortens the thorax so the roof pops back up and the wings snap down. Watch them take turns lighting up while it flies.',
    },
    {
      id: 'heart',
      name: 'Heart',
      group: 'inside',
      color: '#ef4444',
      text: 'A long tube that runs along the back. It squeezes in a wave from tail to head, pushing blood forward. Insect blood (called hemolymph) is not red and does not carry oxygen. It just washes around the organs, delivering food.',
    },
    {
      id: 'trachea',
      name: 'Breathing tubes',
      group: 'inside',
      color: '#8fd3ff',
      text: 'Butterflies have no lungs and do not breathe through a mouth. Air enters through a row of tiny holes along each side, called spiracles, and travels through branching tubes (tracheae) straight to every part of the body.',
    },
    {
      id: 'brain',
      name: 'Brain',
      group: 'inside',
      color: '#ff9ec4',
      text: 'About as big as a pinhead. Much of it is devoted to seeing and smelling: the large lobes at the sides wire straight into the eyes.',
    },
    {
      id: 'nerve',
      name: 'Nerve cord',
      group: 'inside',
      color: '#ffd23f',
      text: 'Our main nerve runs down our back, but an insect’s runs along its belly. Knots of nerves along the way, called ganglia, work like mini-brains that help run the legs and wings.',
    },
    {
      id: 'crop',
      name: 'Nectar pump & tank',
      group: 'inside',
      color: '#f59e0b',
      text: 'A muscular pump in the head sucks nectar up the proboscis. It flows down a thin food pipe through the thorax into the crop, a stretchy storage tank, and is passed on to the stomach a little at a time.',
    },
    {
      id: 'stomach',
      name: 'Stomach',
      group: 'inside',
      color: '#34d399',
      text: 'The midgut. This is where the sugar in nectar is broken down and soaked up to fuel all that flapping.',
    },
    {
      id: 'hindgut',
      name: 'Intestine & kidney tubes',
      group: 'inside',
      color: '#b0835a',
      text: 'Thread-like tubes (the pale purple squiggles) filter waste out of the blood, like our kidneys do, and empty it into the intestine. The intestine saves as much water as it can before the rest leaves the body.',
    },
    {
      id: 'ovaries',
      name: 'Eggs',
      group: 'inside',
      color: '#e6dfb0',
      text: 'This butterfly is a female. Eggs form in strings inside her abdomen, like beads on a necklace. She may lay several hundred, gluing each one to the right kind of plant for her caterpillars. Press “Lay an egg” to watch.',
    },
  ],
};

// What the "Species" panel says at each stage.
export const SPECIES_STORY = {
  butterfly: (s, y) => ({
    title: s.colorTitle,
    text: s.colorText,
    extra: s.extra,
    meta: `Wingspan ${s.span} · about ${s.flapHz} wingbeats a second · adult life: ${y.adult}`,
  }),
  egg: (s, y) => ({ title: `The ${s.name.toLowerCase()} egg`, text: y.egg.note, extra: '', meta: `Egg stage: ${y.egg.days}` }),
  caterpillar: (s, y) => ({
    title: y.cat.title,
    text: y.cat.note,
    extra: `It eats ${y.plant}.`,
    meta: `Caterpillar stage: ${y.cat.days}`,
  }),
  chrysalis: (s, y) => ({ title: y.pupa.title, text: y.pupa.note, extra: '', meta: `Chrysalis stage: ${y.pupa.days}` }),
};
