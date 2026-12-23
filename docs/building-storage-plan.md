# Plan: one way to store simple and detailed buildings

Status, 24 December 2026: agreed, not started. **Do not start before the `real-terrain` branch is merged**: it changes the same parts of `tools/build-city.mjs` and `tools/detail.mjs`. Line numbers and signatures will have moved by then, so read the code again first.

## Goal

Every building keeps its short record in `data/buildings/<district>.json`. A building with more detail also has a folder of its own. Adding or changing one touches that folder and its record, not the city compiler.

## Today

| Detail | Buildings | Where |
|---|---|---|
| Record, about 600 bytes | all 1,272 | `data/buildings/*.json` |
| Described street front | 14, Alberta iela | `data/facades/alberta/*.json` |
| Hand-coded fronts | 6: Brīvības bulvāris 19, 21, 30, 32, Raiņa bulvāris 11, Meierovica bulvāris 18 | `tools/brivibas.mjs`, `tools/mcdonalds.mjs` |
| Whole building hand-coded | 3: Opera, Radisson (with its canopy, a second map ID), Apsara | `tools/opera.mjs`, `tools/radisson.mjs`, `tools/apsara.mjs` |

Problems:

1. The three whole buildings each have their own code path in `build-city.mjs` (`HAND`, `operaAt`, `hotelAt`, `teaHouseAt`). `OWN_SIGNS` in `signage.mjs` holds the ID of Meierovica bulvāris 18.
2. All of their code is part of `CODE` in `city.mjs`, the hash shared by every tile. Changing one landmark rebuilds the whole city. Records and described fronts are already counted per building.
3. For the 20 buildings with detailed fronts, `Kit.city` in `detail.mjs` puts fixed values in place of the record, so their side walls and roofs lose the recorded style.

## Target

    data/buildings/
      old-town.json, centre.json, north.json   one record per building, one line each, as today
      detailed/
        alberta-9/     front.json              described front
        brivibas-21/   model.mjs               hand-coded fronts
        opera/         model.mjs, figures.mjs  whole building

- A record names its folder: `"detail": "opera"`. Without the field the building kit does everything. Records stay in the district files.
- `front.json` keeps the format of `docs/facade-format.md`, plus `area` (such as `alberta`), because its metres count from the origin of its area and the folder no longer says which one that is.
- Prefer `front.json`. Use `model.mjs` only for shapes the format cannot describe.
- Finished meshes are not stored in git. They are built, as now.
- The game and the files in `public/world/` do not change.

### Interface of `model.mjs` (draft)

    export default {
      ids: [6210668, 417885610],   // map IDs it stands for; the first one has the record that names the folder
      replaces: 'building',        // or 'fronts': the kit still builds the other walls and the roof
      ownSigns: true,              // no signs from signage.mjs
      build(ctx) { return { walls, circles, lights, shells }; },
      meshes: { apsara: [lod => mesh] }   // only for models that are placed, not built into the tile
    };

`ctx` has `mesh`, `put`, `groundH`, the building's outline and the kerb height. `walls` and `circles` are colliders with their material, `shells` the simple shape for the distance. A model with `replaces: 'fronts'` gives its eave height, wall colour and fronts (`from`, `to`, function), as `HERO` does today. `front.json` files go through the same path, with `described.mjs` as their builder.

## Steps

One pull request each. Before each step, keep a copy of `public/world/` built with `FRESH=1 npm run cities` from the commit it starts at.

1. **Shared helpers.** Move `shopfront`, `plate`, `buildHero` and `onHero` out of `brivibas.mjs`; `mcdonalds.mjs`, `detail.mjs` and `signage.mjs` use them. `carvings.mjs` imports `opera-figures.mjs`: let a model bring its own carvings, or leave the figures shared and accept that changing them rebuilds everything.
2. **Interface and folders.** Add a loader, then move the 3 whole buildings, the 6 hand-coded fronts and the 14 described fronts. Remove `HAND`, `OWN_SIGNS` and the special cases. Update `check-buildings.mjs` (new field, folder exists, every folder is named by exactly one record, no ID claimed twice), `tools/photo/credits.mjs`, both format documents and the README.
3. **A hash per folder.** Load models with a dynamic `import()`, so that `follow` in `city.mjs` does not count them for every tile. Add a hash of the folder's files, and of any shared code only that model imports, to the tiles that see any of its `ids`. Shared code that `build-city.mjs` also imports stays in `CODE`.
4. **Use the records behind detailed fronts.** Side walls, roof and colours come from the record; the model still decides its fronts and eave height. This is the only step that is meant to change the picture. Check the 20 records first: some are only `typical` or `map`.

## Checks

- Steps 1 to 3: every file in `public/world/` is the same, byte for byte, as in the copy. Keep the order in which buildings are added to the mesh, or this fails without a visible difference.
- Repeat with `BRANDS=0`.
- Step 3: change one number in the Opera, run `npm run city`, and see in its first log line that only the tiles near it are built. Undo it and see that none are.
- Step 4: compare pictures of all 20 buildings from the front, the side and above.
- Always: `node tools/check-buildings.mjs`, `node tools/check-signs.mjs`, `npm run build`, and the game starts without console errors.
