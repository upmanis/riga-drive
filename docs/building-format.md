# Building records, version 1

`data/buildings/<district>.json` holds one record per building, keyed by OpenStreetMap ID. Districts: `old-town`, `centre`, `north`, … `avoti`, `latgale`, and along the strip to the airport `vienibas`, `ulmana-bierini`, `ulmana-pleskodale`, `ulmana-west`, `airport` (split in `tools/list-buildings.mjs`). `tools/tile-houses.mjs` turns them into 3D. Only `source` is required; what else is missing comes from the map, then from a sensible default for the style. A building with a folder in `data/buildings/detailed/` is built from that instead; behind detailed fronts, the record still gives the other walls and the roof.

| Field | Meaning |
|---|---|
| `label` | Address or name, only to help people read the file |
| `detail` | Folder in `data/buildings/detailed/` that has a detailed front or model, see "Building models" in the README |
| `style` | `medieval`, `baroque`, `classicism`, `eclectic`, `jugendstil`, `national-romantic`, `gothic-revival`, `interwar`, `stalinist`, `soviet`, `modern`, `glass`, `wooden`, `church`, `utility`, `villa` (detached house); and the halls of `tools/kit-halls.mjs`: `hall` (warehouse, big shop, showroom), `hangar`, `greenhouse` |
| `levels`, `eave_m`, `roof_m` | Floors above ground, height of the roof edge, height of the roof above it. Only where better than the map |
| `parts` | For a building with parts of very different height: two or more of `{outline, holes, from_m, eave_m, roof_m, shape, slope, levels}`, which together fill its outline on the map. `from_m`: height where a part starts that stands on top of another, such as a lantern on a tower. `outline`: corners `[x, z]` in metres of the game map; `holes`: yards inside the part, each a list of corners; `shape` and `slope`: as in `roof`, `flat` if missing. They replace the parts that the map gives. Looks come from the rest of the record; `bays`, `balconies`, `corner`, `gable` and `dormers` go to the first part, so put the part on the street first |
| `wall`, `trim`, `frame`, `base` | Colours `#rrggbb` in neutral daylight: main wall, ornament, window frames, ground floor |
| `material`, `base_material` | `plaster`, `brick`, `stone`, `rusticated`, `grooved`, `granite`, `wood`, `glass`, `concrete`, `panel`, `sheet` (painted metal with upright ribs), `cladding` (smooth panels 1.1 m high) |
| `windows` | `{shape, w, h, pitch, panes:[across, up], surround, group}`. `shape`: `rect`, `arch`, `segment`, `pointed`, `oval`, `ribbon`; metres; `surround`: `none`, `frame`, `lintel`, `pediment`, `hood`, `keystone`; `group`: 1 to 3 side by side |
| `top_windows` | Same, for the top floor only |
| `ground` | `shops`, `windows`, `arcade`, `blank`, `gates` |
| `front` | Halls only: the direction that the side with the big doors or the glass faces, in degrees from +x towards +z. Missing: the longest side on a street |
| `entrance` | `plain`, `portal`, `columns`, `canopy`, `gate` |
| `corner` | Treatment of a street corner: `none`, `cut`, `round`, `turret`, `dome`, `spire` |
| `bays` | Bay windows: `{count, w, depth, floors:[first, last], plan}`; `plan`: `flat`, `angled`, `round` |
| `balconies` | `{count, kind, floors:[first, last]}`; `kind`: `iron`, `stone`, `solid`, `glass`. `count` is per street front |
| `ornament` | `none`, `light`, `rich` |
| `motifs` | Names of carvings from `docs/facade-format.md` that suit the front |
| `cornice` | `none`, `string`, `band`, `heavy`, `deep` |
| `ground_m` | Height of a very tall ground floor, whose windows then sit in the middle of it, with cellar windows under them |
| `frieze_m` | Height of a band in the trim colour with plants in relief under the cornice |
| `quoins` | `true` or `false`: corner stones |
| `gable` | `{shape, count, w, h}`; `shape`: `triangle`, `stepped`, `curved`, `round`, `scroll` |
| `roof` | `{shape, slope, material, colour, dormers, chimneys}`; `shape`: `flat`, `gabled`, `hipped`, `mansard`, `pyramid`, `dome`, `skillion` (a single slope); `slope`: only for `skillion`, the direction in which it goes down, in degrees from +x towards +z, with `eave_m` at its low side; `material`: `tile`, `metal`, `slate`, `copper`, `bitumen`; `dormers` per street front |
| `look` | Optional, only what is known: `{door, door_colour, rail, relief}`. `door`: `panel`, `glazed`, `planks`, `oval`, `steel`; `door_colour`: `#rrggbb`, no lighter than about `#cbcbcb`; `rail` (iron balconies): `hoops`, `lattice`, `curls`, `bars`; `relief` (upper floors): `none`, `panels` between the windows, `strips` between the columns, `both`. What is missing is picked by chance to suit the style; `relief` only when `source` is `typical` |
| `source` | `photo` (looked at), `text` (reliable description), `map` (tags only), `typical` (guess from street, date and use) |
| `refs` | Page addresses of the photos or texts, with licence for photos |
| `confidence`, `notes` | 0 to 1; what is unsure |

In a `hall`, `ground` says what is on the main side: `gates` (doors for goods, with docks from 5,000 m²), `shops` (glass with an entrance; `windows.glazed`, 0 to 1, is the share of the side) or `blank`. `levels` above 1 adds rows of office windows, `windows.shape` `ribbon` a strip of light under the roof, `cornice` `band` a stripe in the colour `trim` along the top. `roof.slope` of a gabled hall is the direction in which one of its two slopes goes down; without it the ridge runs along the longer side.

A canopy (`building=roof` on the map) uses only `eave_m`, the height of its underside.

Floors count from 0 (ground floor). `source` must be honest: a guess is `typical`, never `photo`.

Houses that are only a guess (no record, or `typical`) also get what most fronts in Riga have: brick side walls, mouldings on every floor, bare brick or worn paint, now and then a grooved first floor, rough strips or blocks above the cornice. `dress` in `tools/kit-more.mjs` chooses, with random numbers of the house itself. A `wall`, `base`, `material` or `trim` in the record keeps its colour, and any other `source` switches all of it off.

A house with a roof in `data/roofs/` gets that measured shape; `roof.shape` and `roof_m` then do nothing, see "Roofs in their measured shape" in the README.
