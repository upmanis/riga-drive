# Notes for finishing the visual pass

Working notes for this branch. **Delete this file before the pull request.**

## Goal and direction

A quality that would impress somebody who makes games for a living; small things count, such as one tree or the water in the
background looking fake. What still looks wrong after a few tweaks is thrown out and built anew.
Decided: mid-May in Riga, clear morning, young leaves, clipped box-shaped limes on the boulevards, dark spruces where the map
has them, cumulus clouds, a dark calm canal that mirrors its banks. Restrained, not saturated.

## What is here

| Part | Files |
|---|---|
| Trees, hedges, grass | `tools/trees.mjs`, `tools/streets/greenery.mjs`, `src/render/leaves*.ts`, `src/scene/leaves.wgsl`, `src/grass.*` |
| Water and banks | `src/scene/water.wgsl`, `src/render/mirror.ts`, `tools/banks.mjs`, `tools/streets/shore.mjs`, `data/terrain.bin` |
| Sky and light | `src/atmosphere.ts`, `src/clouds.wgsl`, `src/sky.wgsl`, `src/render/sky.ts`, `src/daytime.ts`, `src/weather.ts` |
| Paving, kerbs, walls, windows | `src/scene/paving.wgsl`, `src/scene/street.wgsl`, `tools/streets/kerbline.mjs`, `tools/streets/laid.mjs`, `src/road.wgsl` |
| Fix | `src/bounce.wgsl`: the sky overflowed a 16-bit float, which drew black halos |

## State

- The four parts are merged and the game starts without shader errors, but **nobody has looked at them together**, and the whole
  city has not been built from the merged code. Run `npm run city` first.
- `npm run check`: all parts pass except `shaders`, which got no answer within 60 s from a computer without a graphics card.
  It has to pass on a real one.
- Merge conflicts were settled by hand in `tools/tile-ground.mjs` (banks and kerbs) and `src/scene/street.wgsl`: look at
  kerbs near water and under bridges.

## Not looked at yet

- The last tree change (more gaps, crisper edges, more variety) and the last bank change (grey stones, the patch between the ponds)
- Kerb holes where a strip of pavement is narrow: from [128,1.5,-96] towards [136,-.2,-105]
- Water at dusk, at night, in rain and in motion; whether wet streets still mirror correctly
- Evening light after the last exposure change (pale stone at 20:15 was close to white); rain and 23:00
- The moment when one painted cloud picture is exchanged for the next (every 80 to 480 frames)
- Driving: old town, traffic and people, braking, a kerb, a turn

## Known weak points

1. Zebra crossings are worn like salt and pepper; the wear belongs in the wheel tracks (`case 17u` in `src/scene.wgsl`).
2. Asphalt is a little blotchy close up; ground at dusk is dark; clouds overhead look soft in half cloudy weather.
3. In the Daugava the skyline shows only as faint streaks.
4. The kerb runs in waves on the quay road by the river: from [-655,2.2,408] towards [-1000,4,700].
5. Overhead wires, the edge of the hotel tower and near kerbs shimmer a little when the camera moves slowly.
6. The edge of the shadow on the road in Alberta iela is a regular zigzag.

## Speed: measure against `main`

- The mirror pass draws 1.7 to 3.7 times as many triangles in the views of the river (`src/render/mirror.ts`, 700 m).
- `pavers()` and `setts()` in `src/scene/paving.wgsl` stop too late with distance, and may not need their detail in the mirror pass.
- The whole cloud picture (4096 x 640) is painted in one frame at the start and at each hard change of light. It may hitch.
- Water takes 8 mirror samples and up to 6 octaves of noise for each pixel.
