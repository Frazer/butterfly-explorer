# Butterfly Explorer

An interactive 3D butterfly, and its whole life cycle, built with [Three.js](https://threejs.org).
Everything on screen (wings, bodies, organs, garden) is generated in code; there are no image or
model files.

**Try it: https://frazer.github.io/butterfly-explorer/**

## What you can do

- **Follow the whole life cycle**: egg → caterpillar → chrysalis → butterfly, and round again.
  Each stage has a button that plays the change to the next one at a pace you can watch
  (Lay an egg, Hatch, Make a chrysalis, Come out). Clicking any stage in the bar at the top
  left fast-forwards through the cycle until it gets there.
- **Butterfly**: Fly, Glide, Walk, Sip nectar and Bask. Slow flight down to one-tenth speed,
  or pause, to see how the wings bend and how the body bobs with each beat.
- **Caterpillar**: Crawl (watch the wave run from tail to head), Eat (it leaves a scalloped
  leaf edge) and Grow (a time-lapse through its five sizes, shedding its skin each time).
- **Chrysalis**: look at it up close, or press "Chrysalis or cocoon?" to hang a moth's cocoon
  beside it and read what the difference is.
- **Change the species**: Monarch, Blue Morpho, Tiger Swallowtail, Peacock, Cabbage White and
  Glasswing. Each has its own egg, caterpillar and chrysalis as well as its own wings, with a
  short note about each. Some chrysalises hang; others (swallowtail, cabbage white) are tied
  on with a silk belt.
- **Look inside**: on the butterfly and the caterpillar, "See inside" makes the body
  see-through. Click any part, inside or out, at any stage for a plain-language explanation.
- **Look around**: drag to orbit, scroll or pinch to zoom, or use the View buttons.
  Space bar pauses.

The biology is simplified: timings are typical summer values, sizes are a little exaggerated
so small things can be seen, and the insides are diagrams rather than exact anatomy.

## Run it

```bash
npm install
npm run dev
```

Then open the address it prints (usually http://localhost:5173).

To make a single file you can double-click or send to someone (no server or internet needed):

```bash
npm run build
```

This writes `dist/index.html`.

The live site is rebuilt and published by GitHub Actions every time `main` is pushed
(see `.github/workflows/deploy.yml`).

## Where things are

| File | What it holds |
| --- | --- |
| `src/species.js` | Wing outlines, painted patterns and color facts for each species |
| `src/young.js` | Each species' egg, caterpillar and chrysalis: shapes, colors, notes |
| `src/wingart.js` | The 2D toolkit that draws veins, bands, dots and eyespots onto wings |
| `src/skin.js` | The 2D toolkit that paints caterpillar and chrysalis skins |
| `src/butterfly.js` | The butterfly: body, fur, legs, antennae, proboscis, bendy wings |
| `src/anatomy.js` | The butterfly's organs shown by "See inside" |
| `src/behavior.js` | Flight, gliding, walking gait, landing, feeding, basking, egg laying |
| `src/caterpillar.js` | The caterpillar: body, legs, crawling wave, eating, growth, organs |
| `src/egg.js` | The egg |
| `src/pupa.js` | The chrysalis, and the moth cocoon it is compared with |
| `src/lifecycle.js` | The stages and the changes between them, including fast-forward |
| `src/garden.js` | Sky, meadow, the flower, the leaf (which can be bitten) and the rock |
| `src/parts.js` | Shared code for clickable, highlightable body parts |
| `src/content.js` | All the explanatory text |
| `src/main.js` | Scene setup, camera and on-screen controls |

To add a species, copy one of the entries in `src/species.js`, change its outline points and
paint steps, and add it to the `SPECIES` list at the bottom. Then give it an entry with the
same id in `src/young.js` for its egg, caterpillar and chrysalis.
