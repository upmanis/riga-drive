# Facade description, version 0.2

One JSON file, `data/buildings/detailed/<name>/front.json`, describes one flat street front. Left and right are as seen from the street. Files written for version 0.1 still work. The compiler (`tools/described.mjs`) builds a 3D wall from it and knows nothing else about the building.

| Field | Meaning |
|---|---|
| `building`, `no`, `from`, `to`, `width_m` | Copied from the map: OpenStreetMap ID, address, left end, right end, width |
| `area` | Area in `tools/places.mjs` whose origin `from` and `to` count from. Without it they are metres of the map |
| `eave_m` | Height from pavement to the main roof edge, in metres |
| `wall`, `trim`, `frame` | Main wall, ornament and window-frame colours, `#rrggbb`, as in neutral daylight |
| `material` | `plaster`, `brick`, `stone`, `rusticated` (blocks with joints), `grooved` (horizontal lines only), `rough` |
| `bays` | Relative widths of the vertical window columns, left to right |
| `floors` | From the ground up. Floor heights `h` are relative; the total is scaled to `eave_m` |
| `floors[].wall`, `.material` | Override for that floor (optional) |
| `floors[].cornice_above` | `none`, `string`, `band`, `heavy` |
| `floors[].cells` | One entry per bay, left to right |
| `projections` | Parts that stand forward: `{bays:[first,last], floors:[first,last], depth_m}`. Bays and floors count from 0. Shallow risalit about 0.2, bay window 0.6 to 1.2 |
| `pilasters` | `{x, floors:[first,last], w_m, colour}` |
| `panels` | Ornament: `{x, y, w_m, h_m, kind, colour, depth_m}`; `kind` is `colour`, `round`, `relief`, `mask` (face) or `figure` |
| `attic` | `{parapet_m, colour, gables:[{x, w_m, h_m, shape, window_m, colour}], turrets:[{x, w_m, base_m, h_m, shape, colour}]}`; gable `shape`: `triangle`, `round`, `curved`, `stepped`, `square`; turret `shape`: `cone`, `dome` |
| `source` | Photos used: `[{photo, licence, author, page}]` |
| `confidence` | 0 to 1 |
| `notes` | What was hidden, guessed, or could not be expressed in this format |

`x` counts bays (0 = left edge, 1.5 = middle of the second bay). `y` counts floors in the same way, and may go past the last floor to place ornament on gables and parapets.

**Cell:** `{type, w, sill, top, arch, group, panes, surround, balcony, wall, wall_material}`

- `type`: `window`, `shop`, `door`, `gate`, `blank`
- `w`: opening width as a share of the bay (total width when `group` is above 1)
- `sill`, `top`: bottom and top of the opening as a share of the floor height; `top` includes the arch
- `arch`: 0 flat, 1 full half-circle
- `group`: number of windows side by side; `panes`: 1, 2 or 3
- `surround`: `none`, `arch`, `frame`, `lintel`, `pediment`, `hood`; `balcony`: `none`, `stone`, `iron`
- `wall`, `wall_material`: colour and material of this cell only


## New in 0.2: things placed in metres

The grid above suits regular windows. Everything irregular goes in the lists below, which are placed freely. `u` is metres from the left end of the front, `v` is metres above the pavement. A pair such as `"u": [3, 9]` is a range. For a single item, `u` is its middle and `v` its **bottom** edge, except for `ornaments`, where `v` is the middle. If a grid cell is replaced by a free opening, set that cell to `blank`: overlapping openings are an error.

| List | Fields |
|---|---|
| `openings` | `{type, u, v, w, h, shape, arch, panes:[across, up], surround, trim, frame, colour, sill_ledge, depth_m}` |
| `masses` | Parts that stand forward or lie back: `{u:[a,b], v:[a,b], depth_m, plan, foot_m}`. `plan`: `flat`, `round` (curved bay or round tower), `angled` (bay with slanted sides). Negative `depth_m` is a recess. `foot_m` tapers the underside of a bay that starts above the ground |
| `balconies` | One entry per real balcony, however long: `{u:[a,b], v, depth_m, kind, plan, rail_m, brackets, colour}`. `v` is the floor of the balcony. `kind`: `iron`, `stone` (balusters), `piers` (iron between stone piers), `solid`. `plan`: `straight`, `curved`, `angled` |
| `roofline` | Where the wall ends higher than `eave_m`: `{u:[a,b], top_m, cornice, wall, material}`. Use several for steps. `eave_m` is the **lowest** wall top |
| `cornices` | A cornice or ledge over part of the front: `{u:[a,b], v, kind, colour}` |
| `gables` | `{u, v, w, h, shape, colour, material}`. `shape`: `triangle`, `round`, `square`, `clipped`, `stepped`, `curved`, `scroll`, `bell` |
| `dormers` | Small roofed windows on a sloping roof: `{u, v, w, h, shape, window_shape, z_m, colour}`; `z_m` is distance in front of (+) or behind (-) the wall |
| `roofs` | Visible sloping roof: `{u:[a,b], v, h, back_m, hip, crest, material, colour}`; `material`: `slate`, `tile`, `metal` |
| `turrets` | `{u, v, w, base_m, h, shape, z_m, wall, colour}`; `shape`: `cone`, `dome`, `spire`, `onion`, `lantern`; `base_m` is a round drum below the cap |
| `columns` | `{u, v:[a,b], w, round, colour}` |
| `ornaments` | `{u, v, w, h, kind, colour, depth_m}`; `kind`: `relief`, `mask`, `figure`, `lion`, `garland`, `shell`, `round`, `urn`, `ball`, `bracket`, `panel`, `colour`. Optional `motif` names the carving to use (see below), `turn_deg` turns it sideways |
| `canopies` | Metal and glass roof on brackets: `{u:[a,b], v, depth_m, curve_m, colour}`; `curve_m` is how far the middle rises |

**Opening types:** `window`, `shop`, `door`, `gate`, `loggia` (deep open recess with a door behind, `depth_m` 0.4 to 3), `open` (a hole you see the sky through), `blind` (closed niche or panel).

**Opening shapes:** `rect` (add `arch` 0 to 1 for a curved top), `oval`, `round`, `horseshoe` (round top on a narrower stem), `tee` (wide top, narrow below), `pointed`, `clipped` (cut corners). `w` and `h` are the full outer size. An arch of 1 rises half the width.

**Surround:** `none`, `arch` (curved part only), `frame`, `wide`.

**Cells** may also use `split: [1, 2, 1]` for a group of unequal windows, `gap_m` for the space between them, `surround: "columns"` for small columns between them, and any type or shape above.

**Cornice kinds:** `string`, `band`, `heavy` (small teeth), `deep` (large, on brackets).

**One opening, one entry.** A large oval window divided by posts is one `oval` with `panes`, not three windows.

**Fine control (all optional):** `z_m` on `ornaments`, `columns` and `roofs` moves them forward from the wall, for example onto a balcony front. `rail_colour` on `balconies`. `back_m` on `gables` gives them a pitched roof running back that far, in `roof_colour`. `z_m` on `gables` lets them overhang the wall. `coping: false` leaves out the moulding along the top. `cap: false` on a `roofline` step leaves out its top ledge. `panel` (0 to 1) on a door or gate is the share of its height that is solid.

## Carvings

`motif` on an ornament picks a real 3D model from `tools/carvings.mjs`. It is scaled to `w`, `h` and `depth_m` and takes the ornament's `colour`. Put `~` in front for the mirrored version. Without `motif` a plain default for the `kind` and proportions is used.

- **Faces:** `calm`, `cry` (screaming), `maiden` (tall head-dress), `hood`, `turban`, `faun`, `elder`, `pharaoh`, `lionhead`, `wingface`, `wings` (head with long wings), `shellface`, `helmet` (profile, looks right), `medallion`
- **Figures:** `lion` (standing, looks right), `griffin` (looks left), `sphinx`, `torch`, `robed`, `bust`, `eagle`
- **Ornament:** `acanthus`, `scroll`, `wreath`, `tulip`, `festoon`, `drape`, `pendant`, `cartouche`, `crest`, `plaque`, `bouquet`, `daisies`, `tendril`, `plant`, `lyre`, `ankh`, `fanleaf`, `treemask`, `console`, `finial`

A new carving is one entry in `CARVINGS`: soft shapes joined together, with a box and a grid step. The first build computes it; later builds reuse the result until `carvings.mjs` or `sculpt.mjs` changes. A carving that only one building uses can live in that building's folder instead, named under `carvings` in its `model.mjs` as the Opera does; it is then computed again when its own file changes.
