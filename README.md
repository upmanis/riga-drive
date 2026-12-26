# Riga Drive

A drivable piece of Riga (3,328 × 3,328 m: the Old Town and the centre, the station and the Central Market, Ķīpsala, Zaķusala and Pārdaugava, with every bridge between them, and in the east Avoti, Grīziņkalns and the Latgale suburb) that runs in the browser. The engine is our own TypeScript and WebGPU code; there is no game engine or 3D library. The surfaces (plaster, brick, asphalt and so on) are [photo scans](#surfaces); all shapes are made in code. The logo also uses a photo, see `docs/logo/`. Only Vite and TypeScript (build tools) and Earcut (polygon triangulation, offline) are used.

    npm install
    npm run cities     # first time: build the city and the small map from the map data (about two minutes)
    npm run dev        # play locally, needs a browser with WebGPU
    npm run check      # tests types, driving, traffic, people and shaders in about 10 s, without opening the game
    npm run build      # static site in dist/, upload to any host with HTTPS
    npm run city       # rebuild only what changed, in seconds (larger file)
                       # which command for which change: "Testing quickly" in CLAUDE.md. Only one city build runs at a time; others wait
    npm run osm        # download fresh map data

| Path | What it does |
|---|---|
| `tools/city.mjs` | Builds the city in `public/world/`: cuts the map into 256 m tiles and works out the changed ones side by side, step by step, see below |
| `tools/tile-ground.mjs`, `tools/tile-houses.mjs`, `tools/build-city.mjs` | The first three steps, from map data to one tile: its ground with kerbs and water; its houses; everything on the streets (markings, rails, bridges, walls), put together with the first two. The parts of the third are in `tools/streets/`: `markings`, `lamps`, `walls`, `furniture`, `far`. `tools/tile-common.mjs` is what all three use |
| `tools/join-city.mjs`, `tools/steps/` | The steps after it, also one tile at a time: lamps and trees, signs, traffic lights, colliders, lanes, things that stand in the streets, footpaths, and the files themselves |
| `tools/pool.mjs`, `tools/store.mjs` | Runs the steps in several threads, and keeps their results so that only what changed is worked out again |
| `tools/shared-cache.mjs` | Finds the folder that all worktrees share, and lets only one city build run at a time |
| `tools/fetch-terrain.mjs`, `tools/terrain.mjs`, `tools/check-terrain.mjs` | The height of the ground: makes `data/terrain.bin` from the laser scan, reads it, checks the finished city against the scan. See below |
| `tools/world-files.mjs` | Writes the files in `public/world/`, one per tile, and reads them back for checks |
| `data/buildings/detailed/` | Buildings with more detail than their record, one folder each: `front.json` (described front) or `model.mjs` (hand-coded). See [Building models](#building-models) |
| `tools/detailed.mjs`, `tools/face.mjs` | Loads these folders for the tiles that see them; the facade kit the models use |
| `…/detailed/brivibas-19`, `-21`, `-30`, `-32`, `raina-11` | The five Brīvības bulvāris buildings, modelled one by one from photographs |
| `tools/detail.mjs`, `tools/kit-styles.mjs`, `tools/kit-models.mjs`, `tools/roof.mjs` | The building kit: walls, bays, towers, gables and roofs of every other building, from its record in `data/buildings` and its map tags; the styles; the shared window, door, shop, balcony and roof models |
| `tools/kit-more.mjs` | Variety for the kit: which door, gate, shopfront, awning, railing, dormer, chimney, flower box, cellar window and wall panels a house gets, and the models of those parts. Picked by chance to suit the style, not from real data, and the same in every build; a record can fix some of it with `look` (`docs/building-format.md`) |
| `tools/car.mjs` | Your car, see [Car models](#car-models) |
| `tools/furniture.mjs` | Clipped limes, traffic lights, road signs, bus stop signs, planters |
| `tools/street-models.mjs` | Bins, bollards, bicycle stands and bicycles, and the parked cars: the cars in traffic without what cannot be seen from outside, in three levels of detail. Those take some seconds to work out and are kept in `node_modules/.cache/parked` |
| `tools/street-objects.mjs` | Where those stand, all from the map: mapped bins, bicycle parkings and bollards, and cars in mapped parking places and along streets marked for parking. Everything keeps clear of walls, posts, trees, tram tracks, crossings, junctions and the lanes other cars drive on |
| `tools/poster-column.mjs` | The cast-iron poster column beside the Laima clock, by eye from photographs; the other poster columns are plain and made in `tools/signage.mjs` |
| `tools/monument.mjs` | The Freedom Monument: puts stone, letters and sculptures together at measured sizes, three levels of detail |
| `tools/monument/` | Its sculptures, made in code after photographs: body parts, faces and cloth (`kit`), the four corner groups, the figures, the reliefs, and the thinning of their surfaces |
| `…/detailed/meierovica-18` | The house at Meierovica bulvāris 18 with McDonald's. The names and arches are trademarks of McDonald's Corporation, shown only because they are on the real building; `BRANDS=0 npm run cities` builds it without them |
| `…/detailed/apsara` | The Apsara tea house (now Tējo) by the canal, Krišjāņa Barona iela 2A: glass octagon, timber frame, slatted pagoda roof, as in photographs from about 2013. `BRANDS=0 npm run cities` builds it without the signs |
| `…/detailed/kolonade` | The restaurant Kolonāde beside the Laima clock: red pavilion inside a colonnade of Ionic columns, glass wing and terrace with awnings. The back and the glass wing are a guess. The name is a trademark of its owner, shown only because it is on the real building; `BRANDS=0 npm run cities` builds it without |
| `tools/laima.mjs` | The Laima clock: lit letter panels, name bands, screen, four dials |
| `…/detailed/opera` | The National Opera: columned portico, old house, stage house and the new hall of 2001 |
| `…/detailed/national-theatre` | The Latvian National Theatre: front with the two atlases and the arms of Riga, curved terraces, cupolas and stage house. The park side mirrors the Kronvalda bulvāris side, and the low wing at the back is a guess: no open photograph shows it |
| `…/detailed/radisson` | The Radisson Blu Latvija at Elizabetes iela 55: 27-storey tower, Skyline bar, roof sign, outside stair, podium and the glass house on the corner. The Baznīcas iela side of the podium is a guess: no open photograph shows it. The name is a trademark of its owner, shown only because it is on the real building; `BRANDS=0 npm run cities` builds it without |
| `…/detailed/nativity-cathedral`, `art-museum`, `art-academy`, `powder-tower`, `cat-house` | The Nativity Cathedral, the National Museum of Art, the Art Academy, the Powder Tower and the Cat House. Each `model.mjs` says at its top what was measured and what is a guess |
| `…/detailed/` old town | `st-peters`, `riga-cathedral`, `st-james`, `st-john`, `our-lady-of-sorrows`, `st-saviours`, `st-mary-magdalene`, `reformed-church`, `riga-castle`, `blackheads`, `town-hall`, `occupation-museum`, `three-brothers`, `great-guild`, `small-guild`, `saeima`, `riga-bourse`, `dannenstern-house`, `mencendorff-house`. The extension of the Occupation Museum is newer than the scan, so it comes from photographs only |
| `…/detailed/` station and market | `central-station`, `origo`, `origo-one`, `bus-station`, `forum-stockmann` and the five halls `market-*`. The names Origo, Forum Cinemas, Stockmann and Latvijas Dzelzceļš are trademarks of their owners, shown only because they are on the real buildings; `BRANDS=0 npm run cities` builds them without. The heights of `origo-one`, newer than the scan, are a guess |
| `…/detailed/` centre and suburb | `old-gertrude`, `alexander-nevsky`, `university`, `corner-house`, `world-trade-centre` (heights measured, façades a guess), `peter-paul-church`, `bank-of-latvia`, `latvian-society`, `riga-circus`, `academy-of-sciences`, `jesus-church`, `annunciation-church`, `ghetto-museum-house` and three warehouses `spikeri-*` |
| `…/detailed/` Avoti and Latgale suburb | `st-francis`, `all-saints`, `grebenshchikov-church`, `matthew-church`, `salvation-temple`: heights measured, street sides from photographs, hidden sides a guess. `st-francis/kit.mjs` holds their shared parts. Old houses of Avotu iela: `stabu-87`, `avotu-41b`, `avotu-32`, `avotu-27a`, `avotu-27`, `matisa-85a`; `stabu-87/kit.mjs` builds low town houses over any outline |
| `…/detailed/kongresu-nams`, `kongresu-pyramid` | The Riga Congress Centre in Kronvalda parks: rounded blocks of pink dolomite with strips of windows, entrance steps, flower bed with flagpoles; and the glass pyramid in front of it. Towards the canal and at the south-eastern end it is a green glass front over columns. The narrow ends of the front are partly a guess, and walls no open photograph shows are plain |
| `…/detailed/dailes-theatre` | The Dailes Theatre: glass foyer on columns, the hall with its folded concrete relief (`relief.mjs`, a sheet of flat facets that checks itself for gaps), chamber hall, stage tower. The rear is a guess and the posters are invented; `BRANDS=0 npm run cities` builds it without the names |
| `…/detailed/` Lāčplēša iela | `lacplesa-43` (plate 43/45; `plates.mjs` has the plates and dormers all three use), `lacplesa-47` and the corner house `caka-39`, with their signs of April 2025. The side of `caka-39` on Aleksandra Čaka iela is partly a guess. The names MILU, URiS, CENTRS, LABI, tev.lv and KEBAB HUT are trademarks of their owners, shown only because they are on the real buildings; `BRANDS=0 npm run cities` builds them without |
| `…/detailed/kempinski` | The Grand Hotel Kempinski at Aspazijas bulvāris 22: rusticated base, granite portico on Teātra iela, giant pilasters on the boulevard, attic and parapet; `kit.mjs` has what the sides share. Most of the ground floor on Vaļņu iela, the far half of the boulevard front and the yards are a guess. The name is a trademark of its owner, shown only because it is on the real building; `BRANDS=0 npm run cities` builds it without |
| `…/detailed/galerija-centrs` | Galerija Centrs, with its wing Audēju iela 14: the department store of 1938 (`store`), the cream house with the arcade and the glass entrance beside it (`north`), the steel and glass wing (`glass`) and the grey west wing (`passage`, as in 2018). The walls to Riharda Vāgnera iela are plain: no open photograph shows them. The names Galerija Centrs, H&M, Douglas, myfitness, Drogas and Pandora are trademarks of their owners, shown only because they are on the real building; `BRANDS=0 npm run cities` builds it without |
| `…/detailed/` left bank | `national-library`, `saules-akmens` (Swedbank), `radisson-daugava`, `lu-nature-house`, `lu-science-house`, `lu-letters-house` (almost all a guess: no open photograph), `tv-centre`, `railway-museum`. The names Swedbank and Radisson Blu are trademarks of their owners, shown only because they are on the real buildings; `BRANDS=0 npm run cities` builds them without |
| `…/detailed/` airport | `airport-terminal`, `airport-tower` (both control towers and the offices round them), `airport-station` (Rail Baltica, a bare frame; almost all a guess). They share `airport-terminal/kit.mjs`. Plans and heights are measured, the walls are by eye from a few open photographs; the first lines of each model name the guesses. `BRANDS=0 npm run cities` leaves out the letters on the roof |
| `data/splits.json` | Outlines of the map that hold more than one house, and how they are cut |
| `data/bridges.json`, `data/bridges/`, `tools/bridges.mjs` | The bridges, see [Bridges](#bridges) |
| `tools/tracks.mjs` | Railway tracks |
| `tools/tramway.mjs` | Tram tracks in the streets: grooved rails, the wire above them, and the poles or wall hooks that hold it |
| `tools/trams.mjs`, `tools/fetch-trams.mjs` | The tram lines: where each one runs, its stops and its traffic lights; the second downloads which tracks a line uses (`data/tram-lines.json`) |
| `tools/draw-building.mjs`, `tools/draw-bridge.mjs` | Draws a whole building, or a bridge, without the game |
| `…/detailed/opera/figures.mjs` | Its sculptures: gable relief, winged lions, spirit with a lion, muses with a lyre |
| `tools/fronts.mjs` | What hand-modelled house fronts share: shopfronts, number plates, and the code that puts fronts in place of plain walls |
| `tools/props.mjs` | Other models: windows, shopfronts, trees, lamps |
| `tools/sculpt.mjs`, `tools/carvings.mjs` | Statues, faces and ornament, sculpted in code and turned into models with three levels of detail |
| `src/signs.json`, `src/signs.ts` | Every shop sign, road sign and number plate, painted at start-up. City code reads the list only through `tools/drawn.mjs` |
| `src/renderer.ts`, `src/render/`, `src/*.wgsl`, `src/scene/` | Renderer: shadows, one bounce of sunlight, or the shade under a covered sky (`bounce.wgsl`), wet-road reflections, ambient occlusion, sky, automatic exposure, temporal anti-aliasing |
| `src/road.wgsl` | Wear on the streets, drawn by the ground shader without any geometry: cracks, tar seams, repaired patches, manhole covers, drains along the kerb. Places are chosen by chance from the position on the map, not from real data. The crack pattern itself is drawn once at the start (`crackMap` in `src/texgen.wgsl`) |
| `src/wall.wgsl` | Walls seen from less than 24 m: the grain of plaster, brick and stone, small chips (most near the ground) and hairline cracks. The grain is one extra picture made at the start (`wallMap` in `src/texgen.wgsl`) |
| `src/flare.wgsl` | The flare of the lens when the sun is in the picture and not behind a house: a faint star and three reflections. Strongest from the bonnet, none through the eyes of the player. After the LensFlare of [Shaders](https://github.com/shader-effects-inc/shaders) (MIT, the licence is in the file) |
| `src/beacon.wgsl` | The glow of the blue and red lamps on the police car, over the finished picture. It never gets smaller than a share of the view, so it is seen from far away, also by day; what stands in front hides it |
| `src/fountain.wgsl`, `src/fountain.ts`, `src/fountainsound.ts`, `src/fountain.json` | The fountain in front of the Riga Congress Centre: its measurements, and its water as drops over the finished picture, like the rain, with the sound of it falling, heard up to 90 m away. Its granite is built by `tools/streets/fountain.mjs` from the same measurements |
| `src/grass.ts`, `src/grass.wgsl` | Grass blades (to 26 m) and fallen leaves (to 30 m) around the camera. The graphics card makes up each one from its number and the ground map, so nothing is stored or loaded; the TypeScript half picks the square metres in view. Leaves lie under trees and along kerbs. They cast no shadow and are left out of the road mirror |
| `src/streets.ts`, `tools/streets.mjs` | Lanes and footpaths, cut by tile and joined again in the game |
| `src/stream.ts`, `src/tile-worker.ts` | Loads and drops tiles around the car; fetching and unpacking happen in two background workers |
| `src/car.ts`, `src/springs.ts`, `src/vehicles.ts` | Tyre physics, suspension and [jumps](#jumps), collisions; and how each of the ten models drives, see [Driving other cars](#on-foot-and-driving-other-cars) |
| `src/player.ts`, `src/walker.ts`, `src/takeover.ts`, `src/parked.ts`, `src/focus.ts` | The player on foot, getting in and out, taking over cars, parked cars that can be taken; see [On foot](#on-foot-and-driving-other-cars) |
| `src/traffic.ts`, `tools/traffic/` | The other cars, see below |
| `src/crew.ts` | Those who sit in the cars, whose windows are clear: a driver, or two officers in a police car, and what the second one does when the player pulls the first one out |
| `src/crowd.ts`, `src/body.ts`, `src/human/`, `src/outfit.ts`, `src/people.ts`, `src/people.wgsl`, `src/blood.ts` | People on the pavements: walking, being hit, blood; see below. `?people=0` empties the streets, `?people=256` is the most |
| `tools/aircraft/`, `tools/streets/apron-things.mjs`, `data/airport-stands.json` | The parked aircraft at the airport, the boarding bridges and the vehicles round them, see [Aircraft](#aircraft) |
| `src/birds.ts`, `src/bird-places.ts`, `src/bird-model.ts`, `src/birds.wgsl`, `src/render/birds.ts` | Pigeons and gulls, see below. `?birds=0`: none |
| `src/trams.ts` | The trams, see below |
| `src/loose.ts` | Signs on posts, bus stop signs, traffic lights, tall and old-style lamp posts, benches, bins and bicycles: solid until a car drives into them, then they fall, slide and can be pushed about. They stay down, with their lamps off, until the page is reloaded. Trees, bollards and parked cars stay solid |
| `src/knockable.ts` | How heavy each of those things is: one row of numbers per object (weight, speed that breaks it, what it costs the car) |
| `src/main.ts` | Starts the game and keeps it going; test hooks on `window.game` |
| `src/guards.ts` | The two soldiers of the honour guard at the Freedom Monument: where and how they stand |
| `src/game/` | Parts of `main.ts`: `controls` (keys, touch, gamepad), `camera`, `sky` (hour and weather, with ready-made pairs: `?mood=0..5`, key T; 4 = clear morning at 08:00, the default, 5 = bright cloud), `settings` (quality, traffic), `start` (the places where the car can stand at first, one of them chosen by chance; `?place=laima` names one), `atlas` (the maps), `horn` (key H: horn, or lamps and siren of a police car), `chase` and `pilot` (a police car that hunts the player), `menu` (key Escape), `hud`, `page` |
| `src/touch.ts` | On-screen W A S D, handbrake, camera and horn keys, shown on tablets and other touch screens |
| `src/daytime.ts` | The sun and the light at any hour, see below |
| `src/live.ts` | Riga's clock and weather at this moment, see "Real time" |

`groundH` in `src/world.ts` must stay in step with `heights` in `tools/shared.mjs`.

## Heights

Every height in the game is in metres above sea level (LAS-2000.5). The ground comes from the airborne laser scan of Latvia by the Latvian Geospatial Information Agency (LĢIA), flown over central Riga in 2016. The city canal lies at 0.44 m, most streets at 3 to 11 m, the top of Bastejkalns at 16 m.

- `data/terrain.bin` holds one height per metre for the map and one per 16 m for the land around it. It is in the repository, so the scan is only needed to change it: `node tools/fetch-terrain.mjs` downloads 3.2 GB once.
- The height of a place is the road surface; pavements and grass lie a kerb (12 cm) higher.
- A house stands level at the height of the pavement in front of it, and its walls go down to the lowest ground around it. Models made by hand are lifted the same way.
- Under a bridge there are two heights, that of the deck and that of the ground or street below it; see [Bridges](#bridges).
- Not in the scan, so worked out: ground under houses, the bed of canal and ponds. Stairwells and other pits narrower than 6 m are closed, outdoor stairs are ramps. Roof heights come from the building records, see [Roofs](#roofs), and from the map.
- Wet roads and water are reflected in one plane, laid along the road in front of the camera (`level` in `src/render/passes.ts`). Where the ground lies far from it, the reflection fades into the sky.
- `node tools/check-terrain.mjs points.json` compares the built city with points of the scan that were left out of the grid.

Ground heights © Latvian Geospatial Information Agency, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), [source](https://www.lgia.gov.lv/en/atvertie-dati), evened out and filled in. Keep the on-screen credit when publishing.

## The ground of the strip

Between the old city and the airport the map says little about the land that is neither street nor building. In the strip (every box of `tools/places.mjs` but the first) it is therefore measured. In the old city, unmapped land is paving, as it always was.

- `data/strip-ground.bin` has one number for every square metre: grass, asphalt yard, narrow paving, soil, gravel yard or wood. `tools/strip/classify-ground.py` works it out from the infrared and the colour orthophoto, the laser scan and the map; its first lines say how, and what is a guess. The pictures themselves are not kept.
- `tools/cover.mjs` puts it into the fields of the ground. Yards count as road: they lie level with the streets, with no kerb between. Pavements, paths and grass lie a kerb higher. Soil, slabs and the floor of woods are kept in the channels of the grass and the setts below zero, where the numbers mean nothing else.
- `src/scene/strip.wgsl` draws it: verges with an edge of soil instead of a kerb stone, meadows with dry patches, leaves under trees, gravel, and pavements of old asphalt.
- `data/strip-around.json` says where the land beyond the edge of the strip is open, town or wood, in squares of 32 m (`tools/strip/ground/around.py`, from the buildings and woods of Overture Maps, which are mostly OpenStreetMap). `tools/open-land.mjs` puts invented houses only where there is a town.

The classes come from the orthophoto of Latvia, 6th cycle, © Latvian Geospatial Information Agency, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), [source](https://www.lgia.gov.lv/en/atvertie-dati). It is some years older than the map, so ground that has changed since may be wrong.

## The airfield

Everything inside the fence of the airport is ground to drive on: runway 18/36, taxiways, aprons, helipads and the grass between them.

- **Ways in.** Two gates of the map stand open. By car from the city: Dzirnieku iela to its western end, x -8268, z 4228, onto the southern apron. From the road between Jaunmārupe and Skulte: the service road on the western side, x -8967, z 3571. In reality both are shut; the other gates of the fence are shut in the game too.
- `data/airfield.json` holds the outline, what is asphalt and what is concrete, every painted line, and where things stand. `tools/strip/trace-airfield.py` works it out from the orthophoto and the map; its first lines say what was measured and what is only typical.
- `tools/airfield.mjs` puts it into the fields of the ground. The whole airfield counts as road, so there are no kerbs or pavements, and nothing of a street is invented there. Its grass counts as grass as well and slows a car. Concrete is kept in the channel of the setts below zero, where the game does not take it for setts. People do not walk there and no cars are parked there.
- `src/scene/airfield.wgsl` draws the asphalt with grooves and rubber, the slabs with joints and stains, and the mown grass.
- `tools/streets/airfield.mjs` lays the markings and places lights, signs, windsocks, masts, fence and gates. Their models are in `tools/airfield-models.mjs`. The small lights only glow; the floodlight masts are lamps like those of the streets.
- `tools/airfield-heaps.mjs` takes off what the scan took for ground and is not: heaps of earth from the building of the southern apron, parts of aircraft and jet bridges.
- The heights are evened out like those of streets: `BOX=8 node tools/fetch-terrain.mjs`, then `node tools/join-terrain.mjs`, after a change to what is paved.

Lines and surfaces of the airfield were traced on the orthophoto of Latvia, 6th cycle, © Latvian Geospatial Information Agency, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), [source](https://www.lgia.gov.lv/en/atvertie-dati). Keep the on-screen credit when publishing.

## Roofs

Height of the roof edge (`eave_m`), height of the roof above it (`roof_m`) and roof type are in the building records. Their `notes` say where they were measured:

- "laser scan of 2016": the airborne scan of LĢIA, see above. Most of the districts `castle`, `east`, `south`, `south-old-town` and `left-bank`.
- "3D model of the city of Riga": the city's [LOD2 building models](https://data.gov.lv/dati/eng/dataset/rigas-apkaimju-lod2-modeli) of the neighbourhoods Centrs and Vecpilsēta, made from a laser scan of 2022. 631 buildings, mostly in `old-town`, `centre` and `north`. The records take only numbers from it; for shapes see below.

The roof edge is the median height of the model's roof along the outline, 0.8 m inside it, taken back to the wall along the slope. On 628 buildings that the scan of 2016 had already measured, it is typically 0.2 m off, and within 1.5 m on 95 of 100. A record was changed only if one building of the model covers more than 85 % of the outline, the edge has roughly one height, and the floors seen in a photograph or given by the map fit that height. The other 429 were settled one by one from the model's roof planes, the photographs and the map: those with wings of different height or roof have `parts`, and where a photograph clearly contradicts the model, the photograph wins and `notes` says so.

### Roofs in their measured shape

Houses in `data/roofs/*.json` do not get one of the roof types but the real shape from the city's LOD2 model: ridges, mansards, turrets, large dormers. So far these are 43 houses on Elizabetes iela and 768 along the strip to the airport (`strip.json`, made by the scripts in `tools/strip/`).

- `node tools/fetch-roofs.mjs elizabetes "Elizabetes iela"` makes the file again; another name and other words from the labels add another street of the neighbourhood Centrs. It downloads 100 MB once. It lists the houses that it leaves out and why: flat roofs, records with `parts` or a detailed folder, outlines that differ from the model, edges of two heights.
- The file holds the part of the model above the roof edge, with heights counted from there. The edge itself stays where `eave_m` of the record puts it, and so do the colour and material of the roof. `shape` and `roof_m` are not used then.
- `tools/roof-planes.mjs` builds it, with a flat lid at the edge below, so that no house is open. Dormers of the record are added only where the slope is free.

Roof heights © Rīgas valstspilsētas pašvaldība (Riga City Council), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), [source](https://data.gov.lv/dati/eng/dataset/rigas-apkaimju-lod2-modeli), simplified to one height per building or part, or cut off at the roof edge (`data/roofs`). Keep the on-screen credit when publishing.

## Bridges

A bridge is a pair of levels, so that cars and people can be on it and under it. `data/bridges.json` lists every bridge by the outlines the map gives it (`areas`):

| Field | Meaning |
|---|---|
| `thick` | Metres from the road down to the underside |
| `rail` | The deck carries tracks. Then the ground height is that of the street, and the deck is the second level (`overT`); for a road bridge it is the other way round (`lowT`) |
| `width` | For a bridge that the map draws only as a line: its width, from which it gets an outline |
| `under` | Streets that the map calls tunnels but which run through a railway embankment under this bridge. The ground is dug out for them |

- `tools/fetch-terrain.mjs` works out both levels: the deck from the scan, without vehicles and masts, and the ground below it from what lies on either side. Run it again after changing `data/bridges.json`. Where the land goes on level with a deck, `tools/abutments.mjs` then brings the ground up to it, or there would be a trench along the edge, and fills holes along the roads that leave a deck; low ground that the scan measured there stays.
- In the game, `groundH`, `land`, `field` and `near` of `src/world.ts` take the height of whoever asks. More than 1.6 m below the deck counts as under it. Leave the height out only for things that are always on top. People of the city walk on decks, never under them; the player can do both. Colliders can belong to one level (1 = on the deck, 2 = under it).
- `data/bridges/<name>/model.mjs` draws the bridge: `export default { soffit, sides, rails, lamps, slab, build(ctx), far(ctx) }`. `false` leaves out that part of the plain deck; `build` adds piers, arches, cables, the real railing; `far` is the version for the distance. Each file says at its top what was measured in the scan, what comes from photographs and what is a guess. No open photograph shows the railings of the bridges `kronvalda-west`, `krastmala`, `muitas`, `mukusalas`, `buru` and `library-footbridge`: they are plain.
- `node tools/draw-bridge.mjs vansu out.png 0 15 4` draws one without the game.
- Not built: the Rail Baltica bridge over the Daugava, which was under construction in the map data. Its viaduct at the airport, `airport-viaduct`, stands as a building site: piers, girders and a bare deck.

## Streaming

The game never holds the whole city. `base.pack` has the shared models; everything else is loaded around the car:

| Distance from the car | What is shown |
|---|---|
| up to 520 m | whole tiles (`t_I_J.pack`): ground, houses, models, colliders, lamps. Dropped again beyond 630 m, so at most 6 x 6 are loaded |
| up to 4 km | a simple version (`f_I_J.pack`, 4 x 4 tiles per file): house outlines with painted windows, coarse ground, simple trees, about 2,900 triangles per tile |
| around the edge of the map | `rim.pack`, invented houses |

- The game starts once the tiles within 230 m are there. If the ground under the car is missing, the car waits for it.
- Each loaded tile has its own fixed place in the ground texture, the lamp grid, the list of models and the colliders (`slot` in `src/stream.ts`), so nothing is moved when tiles come and go.
- `?repeat=11x10` sets the city down 110 times (173 km²) from the same files, to test a large map. `window.game.stream` shows what is loaded.
- `doors.pack` has the cars with open front doors (5 MB). It is fetched once the game runs (`late` in `src/world.ts`), so that nobody waits for it; until it is there, doors stay shut. `monument.pack` is the finest version of the Freedom Monument (`head.fine`), drawn only within 45 m; until it is there, the next one is drawn.
- The corners of the meshes lie in the files byte by byte and as differences (`tools/planes.mjs`), which makes the city about a third smaller to download; `openPack` in `src/tile-worker.ts` puts them back in order (`src/planes.ts`), and everything after it sees 32 bytes per corner. Only `doors.pack` stays plain, because it would grow.
- The list of files comes in blocks of 16 x 16 tiles (`l_I_J.json`, 4 x 4 km), loaded when the car is within 4 km. `base.pack` only names the blocks. Where the list is not there yet, the car waits as it does for a tile. `LIST=4 npm run city` makes small blocks, to test this.
- Signs belong to their tile: the tile loader paints them in the background, and `src/signstore.ts` finds each design a place in one shared picture. A design shown in several tiles is kept once; its place is free again when the last of these tiles is dropped. The build makes the picture as high as the busiest 6 x 6 tiles need.
- Street plates, house numbers and business signs are kept as the distance to the edges of their lettering (`outline()` in `src/citysigns.ts`), and `letters()` in `src/scene/letters.wgsl` draws the edges from it. They stay sharp at any distance with a small picture.
- Road signs, bus stops, car number plates and shop signs have up to four colours: a ground (`bg`) and up to three layers over it (`inks` in `src/signs.json`), whose edge distances share the red, green and blue of the picture (`inLayers()` in `src/signs.ts`, `layered()` in `src/scene.wgsl`). Posters work the same way (`parts()`, `posters()`), with three colours on their ground at most. A sign without `inks` is an ordinary picture.
- Lanes for traffic and paths for people belong to the tile they begin in (`tools/streets.mjs`), and `src/streets.ts` joins them to those of the tiles around. Cars and people are only ever on loaded tiles; after a jump the streets fill up at once, also in sight, as soon as everything around is there: within 115 m for people, 128 m for cars. `node tools/check-streets.mjs` checks the joints.
- The build works tile by tile too, from the ground to the signs, lanes and footpaths, so its work grows in step with the area. What still covers the whole map at once is small: the OpenStreetMap extract, which is read whole, and lists such as which lane leads to which. In a test with the same map laid out 2 × 2, a full build took about 5.5 times the computing time, and its peak memory rose from 2.3 to 3.3 GB. What decides the peak is mostly the number of threads (up to six), not the size of the map.

## Tiles

The build is a row of steps, and each runs for one tile at a time: `base` (ground), `houses`, `tile` (streets, and the three put together), `furnish` (lamps, trees), `signs`, `lights` (traffic lights), `solid` (colliders), `lanes`, `things` (bins, bollards, bicycles), `parked` (cars), `walk` (footpaths) and `pack` (the files). A step gets the results of earlier steps for its own tile and the ones it needs around it. Where neighbours have to agree, as with the spacing of lamps or parked cars, the tiles take turns in four rounds, so that two neighbours never decide at once.

Results are kept in `.cache/tiles` of the main checkout (at most about 12 GB), shared by all worktrees, under a hash of everything that went into them: the code of the step, the map data around the tile, the descriptions of the houses in it and the earlier results it reads. If a step gives the same result as before, the steps after it do not run again. A new colour for one house works out that tile and its neighbours again, but no lanes or footpaths. The last line of the build says how many tiles each step did. `FRESH=1 npm run city` ignores what is kept.

What a change builds again:

| Changed | Built again |
|---|---|
| Text, colours or font of a sign in `src/signs.json` | Nothing: the game paints it |
| A sign added or moved in the picture | What shows that sign |
| `tools/detail.mjs`, the kit, `tools/tile-houses.mjs` | Houses, then `tile` to put them in; the ground stays |
| `tools/build-city.mjs`, `tools/streets/` | `tile`; ground and houses stay |
| `tools/tile-ground.mjs` | The ground, and houses only where the masks they stand on changed |
| `tools/geom.mjs`, `tools/shared.mjs`, `tools/tile-common.mjs` | Everything. Look at one place first, with `--near` |

`npm run city -- --near alberta` builds only the tile of a place and the eight around it. The place is `monument`, an area of `tools/places.mjs`, a folder in `data/buildings/detailed/` or a point `x,z` in metres. All other tiles stay as the last build in this worktree made them, so it needs one whole build first, and beyond those tiles the city may be out of date or not fit at the edges. `npm run build` refuses such a city until a whole build has run.

Because the cache is shared, a new worktree only works out what differs from what any other worktree has built. Two things keep this safe:

- Only one city build runs at a time on a computer, whatever worktree it is in, first come, first served; another one says which build it is waiting for. The turn ends with the process, also if it is killed.
- If a file in `tools/` or `data/`, or a `.json` in `src/`, changes while a build runs, the results from then on are used but not kept, and the build says so at the end. Run it again.

`CACHE=folder npm run city` uses another place for both. Worktrees from before this change still have their own cache in `node_modules/.cache/tiles` and do not wait.

Rules for a step:

- It may read only its `job`, the results named in it, the modules it imports, and data files those modules name in a plain `new URL('...json', import.meta.url)` or `.bin`. `data/buildings/` is counted per building: a record by itself, a folder in `detailed/` with all the code it imports. Anything else must go into the job in `tools/join-city.mjs` or `tools/city.mjs`, or old results are used after it changes.
- Read `src/signs.json` only through `S`, `drawn` and `signsLike` in `tools/drawn.mjs`. The file is not part of the hash; instead each result keeps the questions it asked there, and counts as long as the answers are the same.
- Build a thing only if the tile owns its place (`own(point)`, `ownerOf`), so that no two tiles build it. Houses next door are only claimed, so that shared walls stay hidden. Ground fields are right only near what the tile owns; `tools/ground.mjs` puts neighbouring tiles together and stops with an error where one is missing.
- For chance, use `hash` of the map element (`tools/shared.mjs`), never one random sequence for the whole city: a change in one street would then change all the others.
- The same job must always give the same result, down to the byte.
- Read large results one after another where you can (`get` inside the loop). Six threads run at once, so whatever one job holds counts six times. Each step gets new threads, because old ones never give memory back.
- Raise `FORMAT` in `tools/store.mjs` when results are stored in another way.

Map data © OpenStreetMap contributors, available under the [ODbL](https://www.openstreetmap.org/copyright). Keep the on-screen credit when publishing. Building heights are measured for many buildings (see [Roofs](#roofs)), and otherwise come from the map or are estimated; every building has a record in `data/buildings/` that says where its look comes from: 860 of 5,493 from open photographs (credits in `data/buildings-credits/`), the rest from map data or a typical design for the street, marked as such; shop names come from the map. On those five, heights and proportions were measured by eye from photographs, so expect small errors. Shop names on 30, 32 and Raiņa 11 follow the photographs, in our own lettering; names on 19 and 21 are invented. The photographs were only looked at, never copied into the game; they are credited in `data/photo-credits.json`.

## The eastern districts

The 768 m east of x = 1064 (`avoti` north of the railway, `latgale` south of it) were added as a test of how to extend the map without a photograph of every house. Measured: streets and outlines (map), ground and bridges (laser scan of 2016), and the edge, height and type of 1,913 of 2,004 roofs. The look of the walls is a guess that suits the height, the date on the map and the street; the records say `typical`. There are no hand-made landmarks here yet, so the churches are plain.

- Roofs come from the city's [LOD2 building models](https://data.gov.lv/dati/eng/dataset/rigas-apkaimju-lod2-modeli) where they cover at least 85 % of an outline, otherwise from the laser scan of 2016; `notes` in the record says which. Only numbers were taken, no shapes. On 1,677 buildings measured in both, the two are typically 0.16 m apart at the roof edge, and within 1.5 m on 99 of 100.
- One height per building: parts of different height are shown as one, and the record says so.
- Buildings newer than both sources have a guessed height.

Credit for the roof heights: see [Roofs](#roofs).

### Houses along the strip to the airport

About 4,170 buildings, in the districts `vienibas`, `ulmana-bierini`, `ulmana-pleskodale`, `ulmana-west` and `airport` (split by x in `tools/list-buildings.mjs`). They were made in the same way as the eastern districts, by scripts in `tools/strip/`:

1. `outlines.mjs` lists the buildings with their tags and the roads and aprons around them.
2. `measure-buildings.py` measures them in the LOD2 models (twelve neighbourhoods, for Riga only) and in the laser scan of 2016. It splits buildings into parts of different height and takes the shape of roofs that fit no simple type.
3. `write-buildings.mjs` writes the records and `data/roofs/strip.json`. What is known by name is in `known-buildings.mjs`. Run it again instead of editing its records by hand, or the next run undoes the edit.
4. `draw-houses.mjs` draws a house among its neighbours, from above or from the height of a driver's eye, without a city build.

- Heights measured in the city's model: 2,704 buildings; in the scan: 734; neither: 730, among them many sheds. 250 have parts of different height. On 2,440 buildings in both sources the roof edges are typically 0.11 m apart, and within 1.5 m on 97 of 100.
- The look is a guess everywhere, also the colours of the shopping centres, showrooms and hangars: no photo with an open licence was found. The records say `typical`.
- Houses newer than both sources have a height worked out from the floors on the map or guessed from use and size; `confidence` is 0.15 instead of 0.3, and `notes` says so.
- Halls, hangars and greenhouses are built by `tools/kit-halls.mjs`, not by the building kit.

### Trees along the strip to the airport

The map has few trees there, so they come from the laser scan of 2016 (Latvian Geospatial Information Agency, open data): 62,600 trees and bushes, each with its measured place, height and width of crown, in `data/strip-trees.bin`. The old city keeps the trees of the map.

- `tools/strip/find-trees.py` finds the crowns, `tools/strip/tree-kinds.py` tells conifers from broadleaved trees, `tools/strip/write-trees.mjs` leaves out what cannot stand there today (roads, paths, tracks, buildings, car parks, building sites, the airfield) and thins the inside of woods. How to run them is at the top of each file. Run `write-trees.mjs` again after a change of the map.
- `tools/strip-trees.mjs` gives a tile its trees. A single tree of the map stays where it is and takes the measured size; where the scan shows none, it becomes a young tree. A row of trees is only a line on the map, so the trees of the scan replace it where there are any.
- `tools/strip-tree-models.mjs` has the shapes, each in three versions, and the bodies that stand for them in the distance. Birches and other broadleaved trees are the city's own bare trees, scaled to the measured size. Pine, spruce and the evergreen bush are in `tools/strip-conifers.mjs`: cards with needles, which `src/render/needles.ts` paints beside the bare twigs.
- What is a guess: conifer or not is right for about three trees of four where no orthophoto was at hand (all but the airport); pine or spruce goes by the shape of the crown; birch or not is chance, unless the map says it. Trees felled or planted since 2016 are only known where the map shows what was built instead.

## Roads to the airport

Kārļa Ulmaņa gatve, Vienības gatve and the road to the airport lie in the strip west of the city. The map has few lane counts there, so they are kept apart from it:

- `data/strip-roads.json`: lanes, widths, turning lanes and speed limits by number of the original way of OpenStreetMap. `null` takes a tag away; `"source:width": "typical"` marks a width that is a guess. The others were measured in the laser scan of 2016. `tools/strip/roads.mjs` puts them on the streets whenever the map is read, so `data/osm.json` itself is not changed.
- `data/strip-highway.json`: guard rails that the laser scan shows, and beams with direction signs. The signs say what the map gives as destinations; how the boards share a beam is a guess. `tools/streets/highway.mjs` draws them, and also guard rails from the map, lines at the edges, turning arrows and speed limits.
- `data/bridges/highway-kit.mjs`: the parts of the concrete bridges there. `heights` in `data/bridges.json` gives the measured height along a footbridge whose ramps are folded.

## Building models

Read this before adding or changing a building. Models are made in code from descriptions and measurements: no downloaded models, no mesh files in git. Photo textures are welcome; the shared ones are under [Surfaces](#surfaces).

### Pick the lowest level that is enough

| Level | Use it for | Where | Examples |
|---|---|---|---|
| 1. Record | Every building. Style, floors, colours, windows, roof; the building kit (`tools/detail.mjs`) does the rest | `data/buildings/<district>.json`, format: `docs/building-format.md` | every one, about 5,500 |
| 2. Described front | A street front that must look like the real one | `data/buildings/detailed/<name>/front.json`, format: `docs/facade-format.md` | Alberta iela |
| 3. Hand-coded fronts | Fronts the format cannot describe. The kit still makes the other walls and the roof | `data/buildings/detailed/<name>/model.mjs` with `replaces: 'fronts'` | Brīvības bulvāris 19 to 32 |
| 4. Whole model | A landmark whose shape is not an outline with walls and a roof | the same, with `replaces: 'building'` | Opera, Radisson, Apsara, Cat House |

- Each level still needs the record of level 1. For levels 2 and 3 it gives the colours, windows and roof of everything behind the fronts. Bays, balconies, gables, corner, carvings and dormers count as part of the front, so the kit leaves them out; the roof is always 2.6 m high there, because the fronts are fitted to it, and a front with a mansard draws its slope itself.
- For levels 2 to 4, the record names the folder: `"detail": "opera"`. Folder names use small letters, digits and hyphens: street and number, or the name of a landmark.
- `from` and `to` in a `front.json` are metres of the map. With `"area": "alberta"` they count from the origin of that area in `AREAS` (`tools/places.mjs`). A second front of the same house is `front-2.json`.
- A change in a folder rebuilds only the tiles that see its building. That holds as long as nothing in `tools/` imports from a folder.

### Research first

1. Find the OpenStreetMap ID, outline and tags: `node tools/list-buildings.mjs centre` (or another file name in `data/buildings/`). The outline decides position and width; do not move it to fit a photo.
2. Use photos with an open licence, such as those on Wikimedia Commons, or Google Street View (allowed by the owner since 25 December 2026). Look at them for shapes, sizes and colours; never copy pixels into the game, and do not commit the photos.
3. Measure instead of guessing. `tools/photo/straighten.py` works out the height of a front from its known width.
4. Write down every photo used, for Street View the address and the date of the picture: `refs` in the record (level 1), `source` in the description (level 2), `data/photo-credits.json` (levels 3 and 4).
5. Be honest about gaps. A guess is `typical`, never `photo`; sides no photo shows stay plain and are named in `notes` or in the comment at the top of the file.

### Rules for the geometry

- Metres; x east, y up, z south. Use the `Mesh` tools in `tools/geom.mjs`, and `Face` in `tools/face.mjs` for walls: `u` runs left to right as seen from the street, `v` up from the pavement, `d` out of the wall. `new Face(mesh, left, right)` with the ends swapped builds the wall inside out.
- Corners run counter-clockwise seen from outside. Faces seen from behind are invisible in the game.
- Model heights from the pavement, not from sea level. The build lifts the building onto the terrain and closes the gap down to the lowest ground.
- Give openings real depth: a hole, a reveal, a frame and glass (`Face.bay`), not a window painted on the wall. Cornices, sills, balconies and bays stand out from the wall. Surfaces must not lie in the same plane, or they flicker; keep them about 1 cm apart.
- Colours are `hex('#rrggbb')` as in neutral daylight, without the light or shade of the photo. Materials come from `M`; use an existing one before adding a new one to `src/scene.wgsl`. Painted plaster is `M.PLASTER`: `M.STONE` draws block joints.
- Windows use `M.GLASS` or `M.WINDOW`, so that rooms light up in the evening. Vary the seed from window to window, or all light up at once.
- Anything random uses a fixed seed (`rng`). Two builds of the same input must give the same files.
- Sculpture and ornament come from `tools/carvings.mjs`. Add an entry there if one is missing. Carvings only one building uses go in a file of their own in its folder, named under `carvings`, as the Opera does.
- Shopfronts, number plates and other parts that several fronts share are in `tools/fronts.mjs`.
- Spend triangles where the driver sees them: the street side up to about the second floor, and the outline against the sky. Leave out hidden faces. Parts that repeat are placed with `put(...)` as shared models, not written into the mesh again and again. A model that is placed needs a coarser version for the distance (`meshes` of the Apsara).
- Lettering and logos of real companies only if they are on the real building, in our own drawing, switched off by `BRANDS=0`, with a trademark note in the file and in this README. Painted signs are entries in `src/signs.json`.

### Writing a model.mjs (levels 3 and 4)

Its default export is an object. Shared code is imported from `../../../../tools/`.

| Field | Meaning |
|---|---|
| `id`, `parts` | Map ID of the building, and of a canopy or other parts it also stands for. The records of all of them name the folder |
| `replaces` | `'fronts'` or `'building'` |
| `carvings` | `[new URL('./figures.mjs', import.meta.url), FIGURES]`: carvings only this building uses. That file may import only `tools/sculpt.mjs` |

For `'fronts'` (follow `brivibas-30`):

| Field | Meaning |
|---|---|
| `fronts` | `[left, right, f => …]` for each front, `f` being its `Face` |
| `eave` | Height of the roof edge. The colours of the other walls and the roof come from the record |
| `ownSigns` | `true`: no house number or shop signs from `tools/signage.mjs` |

For `'building'` (follow `radisson`). These get no signs from `tools/signage.mjs`:

| Field | Meaning |
|---|---|
| `ownFoot` | `true`: the model builds the wall between the pavement and lower ground around the building itself, down to `lo`; otherwise it is plain grey |
| `ownWalls` | `true`: only the `walls` and `circles` that `build` returns are solid, not the outline from the map. For an outline that holds more than the building, such as the boarding bridges of `airport-terminal` |
| `build({ mesh, far, put, ground, rings, lo, base })` | Builds into the mesh of the tile. `rings` is the outline from the map, the outer one first; `lo` is the lowest ground around it, usually below 0; `base` is the height of the pavement above sea level; `far` is the mesh for the distance, for a shape that `shells` cannot show (follow `national-library`). The outline becomes a collider by itself. Returns the parts below |
| `place({ at, put, groundH })` | Instead of `build`, for a model that is only placed, on the ground as it is (follow `apsara`). `at` is the middle of its outline. May return `walls` and `circles` |
| `meshes()` | Shared models that `place` or `build` puts, by name: `[near, far]` |
| `barrier(p)` | Height of a wall on the map that starts at `p`, where the map has none; otherwise nothing |

What `build` returns:

| Part | Meaning |
|---|---|
| `lights` | Lamps: `[x, y, z, strength]` |
| `walls`, `circles` | Extra colliders, `[from, to, kind]` and `[x, z, radius]`, for columns, stairs and walls outside the outline. Kinds: 0 stone, 1 metal, 2 wood, 3 hedge |
| `shells` | The simple shape seen from far away: `{r, y0, y1, top, wall, roof}`; without `r` it takes the map outline. Without shells, and with nothing in `far`, the building vanishes in the distance |

The rules under [Tiles](#tiles) apply: a model may read only its imports and JSON files named in a plain `new URL(...)`.

### Check before the pull request

    node tools/check-buildings.mjs                                # records: fields, values, map IDs
    node tools/photo/preview.mjs front.json out.png               # level 2: draws the front; magenta = inside out
    python3 tools/photo/compare.py front.json photo.jpg out.jpg   # level 2: next to the straightened photo
    node tools/draw-building.mjs cat-house out.png 45 20          # level 4: draws the model, turned 45 and tilted 20 degrees
    npm run city && node tools/check-signs.mjs
    BRANDS=0 npm run cities                                       # only if it has brands; run `npm run city` again after it
    npm run check

Then look at it in the game, beside the photos: from the street, from the side, from above and from far away (the simple version), by day and at night. Drive into it: the car must stop at the wall, not before it or inside it. Doors must meet the pavement. The console must be free of errors. For a large model compare `game.R.prof` and `game.R.count` with and without it (see [Finding what is slow](#finding-what-is-slow)).

Add a line for a new file to the table at the top, and say in the pull request what was measured, what was guessed, and that others need `npm run cities` after merging.

## Alberta iela

Part of the same map, 900 m north of the monument; `?place=alberta` starts there. All 14 house fronts come from descriptions in `data/buildings/detailed/alberta-*/front.json`, written automatically from open photos and map data. The format is in `docs/facade-format.md`.

- `tools/places.mjs`: the window of the world that is built, and areas with their own details. Descriptions are in metres from their area's own origin, so an area never has to be measured again when the map grows. To enlarge the map, change the window there and `bbox` in `tools/fetch-osm.mjs`, then `npm run osm` and `npm run cities`
- `tools/described.mjs`: turns a description into a 3D wall
- `tools/shapes.mjs`: outlines for windows (oval, horseshoe, T and others) and for gables
- `tools/street-walls.mjs`: finds the walls facing a street, from the map
- `tools/photo/`: `straighten.py` straightens a photo and measures height, `preview.mjs` renders one description as a 3D picture without starting the game, `compare.py` puts photo and 3D side by side, `credits.mjs` collects credits
- `data/facades/alberta-credits.json`: credits for the 75 photos used. The fronts contain descriptions only, nothing from the photos themselves.

## Street signs and posters

Street name plates, house numbers, business signs, poster columns and boards are placed when the city is built, from OpenStreetMap.

- `tools/fetch-signs.mjs` downloads shops, offices, hotels, advertising and address points into `data/osm-signs.json`. Names of notaries and lawyers are not kept: they are private people, and their signs only say what they do.
- `tools/signage.mjs` finds the street each wall faces and a free, flat spot on the wall, and places the signs. Models with `ownSigns` bring their own.
- `tools/signtext.mjs` holds the Latvian words, colours, poster titles and plate sizes.
- `src/citysigns.ts` paints the signs of a tile when it is loaded, see [Streaming](#streaming). `src/signs.json` stays for hand-made signs.
- To change a building, edit its record in `data/buildings/` (format: `docs/building-format.md`); `node tools/list-buildings.mjs` lists the buildings and `node tools/check-buildings.mjs` checks every record.
- `node tools/check-signs.mjs` (Node 23.6 or newer) checks the last build: street names, house numbers, text sizes, overlaps, posters off the road, and on a long simulated drive that the shared picture never runs out of room.

The plates follow the drawings of [Riga council regulation RD-24-289-sn](https://likumi.lv/ta/id/353464) (blue RAL 5013, white border, street name and number on one plate, 2.5 m above ground, near the right corner), enlarged 1.4 times so they can be read from the car. Business names and types are real map data in our own lettering, not the companies' logos. A business without a name on the map shows its kind only, and an empty shopfront keeps a plain board. The twelve poster designs are our own and show real places, without events or dates.

## Car

A black BMW E36 saloon at real size (4.43 x 1.70 m, wheelbase 2.70 m), with the bumpers of 1990 to 1996 and BMW roundels (`BRANDS=0` leaves them off). The shape is in `tools/car.mjs` (then `npm run city`), lamps, panel gaps and paint in `src/scene/car.wgsl` (material 13), size and handling in `src/vehicles.ts` (the row `E36`). The number plate's text is the entry `plate` in `src/signs.json`. How to change it: [Car models](#car-models).

## On foot and driving other cars

Key `E` (`Y` on a gamepad) gets you out of a car, by a jump if it moves, and into the nearest one within 1.3 m: your own, one you left, a parked one, or one in traffic that stands or nearly stands. If somebody sits at the wheel, you open the door and pull them out; they fall, get up and run. Walk with W A S D, run with Shift; `R` puts you back at the wheel of the car you drove last. How it was planned, and its limits: `docs/on-foot-plan.md`.

- `src/player.ts`: driving, on foot or busy, and which car `E` would take. More things to do on foot begin in `use()`.
- `src/outfit.ts`: the colours of the player's clothes (`PLAYER`): vest, trousers and umbrella. `game.player.wear({ ...outfit, ... })` changes them while the game runs. Body and clothes themselves are photos, see [People](#people).
- The walk and the run are `pose` in `src/body.ts`, shared with everybody else in the city.
- Drivers watch the player closely: whoever is on their lane, or will be within `WATCH` seconds (`src/traffic.ts`) if they walk on like this, is let across.
- `src/bailout.ts`: jumping out of a car that moves, with the same key. Below 13 km/h (`RUNS`) the player lands on their feet and runs it off. Faster, they dive out, fall, roll and slide with the physics of `src/crowd.ts`. How badly the road hurts them follows from the speed over the ground (`harm`): bruises, then grazes that leave drops and a trail, then a pool where they come to lie. The worse it was, the longer they lie there and the more they limp afterwards; the limp goes away in about a minute. They always get up again. The empty car rolls on until it has lost its speed or hits something (`src/coast.ts`). With a wall or a car on both sides there is no way out. `tools/check-bailout.mjs`, part of `npm run check`, jumps at four speeds.
- `src/takeover.ts`: the sequence of getting in and out, with the time each part takes. The poses are in `act()` in `src/body.ts`.
- Two officers sit in a police car (`src/crew.ts`). The one on your side is pulled out; the other opens the door on their own side, gets out and runs away. If there is no room on their side, they follow by your door, and you get in after them.
- `src/vehicles.ts`: one row per model with weight, engine, gears, brakes, grip, steering, suspension and cameras. A new model needs a row here.
- Wet streets take grip away from every model, for braking, bends and pulling away: `WET` in `src/vehicles.ts`; bicycles too, in `src/cycle/ride.ts`. It follows how wet the streets look, so it lasts until they have dried.
- `src/traffic.ts`: cars without a driver (`left`), six at most besides the E36, and how far their doors are open (`open`).
- Front doors: `tools/traffic/doors.mjs` cuts them out of the finished body of each car when the city is built. The models with open doorways are drawn only while a door moves. See `docs/traffic-car-format.md`.

### Jumps

A car that comes over the brow of a hill fast enough leaves the road (`src/springs.ts`), the player's as well as the police car that chases them. The springs of each axle push the body up but never pull it down, so nothing starts a jump: it flies on with the speed it had upwards as soon as the road falls away faster than it can. In the air the wheels hang down, the tyres have no grip, neither steering nor brakes do anything, the engine revs up, and the nose turns slowly to where the car flies. It lands with a thud, on the axle that comes down first. An axle that carries little has little grip, also without a jump.

Riga is flat: at 50 km/h the car stays on nearly every road, and from about 90 km/h it takes off mostly at the ramps of the bridges. Heights that rise more steeply than `STEEP` are walls in the height map and throw nobody up. Bicycles do not jump. `tools/check-jumps.mjs`, part of `npm run check`, drives every model over a hill, a kerb, a slope and off a quay.

What is solid has a height (`src/above.ts`). A car on the road runs into all of it. One in the air clears what is lower than its underside, hits what is higher, and comes down on what is under it: a wall, a railing, a parked car, a car in traffic, a tram. There it lies, slides or rolls off, and with the throttle held it works itself free. It hands its momentum to the car below, whose driver stops, and on a roof the tyres hold on to that roof and not to the road. A bench or a bin gives way under it. The police car follows the same rules. Bonnet, roof and boot of a car come from `tops` in `src/vehicles.ts`; trams are boxes. Nobody gets out while the car lies on something; `R` puts it back on the road.

Walls, posts and railings get their height where the city is built: `tall(kind, metres)` in `tools/tall.mjs` packs it with the material, and the tiles carry it as `segH` and `cirH`, one character each, in tenths of a metre. What has no height is as high as a house: houses, trees, lamps, signs, and what belongs to a detailed building. `tools/check-tops.mjs`, part of `npm run check`, throws cars over, onto and into all of this.

### Bicycles

`E` also takes a bicycle: one in a rack, one that lies on the ground, one you left, or one with a courier on it, who is pushed off, gets up and runs. W pedals, S brakes, A and D steer and lean, `E` gets off and leaves it on its stand. Hit something hard, or get hit, and you fall off; the bicycle stays where it falls, and you can pick it up again.

- `src/cycle/bikes.ts`: the bicycles somebody has touched. The others stay part of their tile (`src/loose.ts`) until then.
- `src/cycle/mount.ts`: getting on and off as rows of poses. Beside it, or a fallen one is picked up first: bend, grip, lift, leg over. In a tight rack it is drawn out by the saddle or the handlebar.
- `src/cycle/riding.ts`: which bicycle can be reached, whether there is room, getting on, getting off, falling off.
- `src/cycle/ride.ts`: pedalling, balance, lean, a foot on the ground when standing. `src/cycle/rider.ts`: the body on it; `hold` puts a palm on a grip.
- `src/cycle/profiles.ts`: weight, speed, grip and cameras of each kind. `src/cycle/couriers.ts`: couriers in traffic, each somebody of the crowd in a place of his own (`RIDERS` in `src/people.ts`), bent onto his bicycle by the same `rider.ts`. `src/cycle/afoot.ts`: a courier without a bicycle, and the box on his back.
- `src/cycle/knocked.ts`: a courier you, a car or a tram runs into comes off his bicycle, rolls over the road and gets up again, unless the blow was too hard (`DEADLY` in `src/traffic.ts`). Only your blows kill. The bicycle falls by itself and can be taken. How people roll and slide is in `src/rolling.ts`, which `src/bailout.ts` uses too.
- `tools/check-bicycles.mjs`, part of `npm run check`: takes, rides, crashes, picks up and leaves bicycles, and fails if a joint jumps.

## Other cars

Twenty cars of today drive around, ten models in different colours: a police car (Škoda Superb), a green Bolt taxi (Toyota Corolla Touring Sports), Škoda Octavia taxi, Toyota Corolla, Volvo XC60, Tesla Model 3, Mercedes Sprinter, one old VAZ-2106, one Porsche 911 Turbo S and one Mercedes-AMG G 63, at real size and with the badges the real ones carry in front and at the back. The names and emblems of the makers and of Bolt are trademarks of their owners, in our own drawing, shown only because such cars are part of the streets of Riga; `BRANDS=0 npm run cities` leaves them off. They follow the real streets and one-way rules, keep right, slow down for bends, give way, brake for you, go around you when there is room, and can be crashed into. They stay near you however fast you drive: a car left behind is moved to a street around you, mostly up ahead, where you cannot see it appear. `?traffic=0` empties the streets. They stop at red lights and for people on the road, and make no engine sound. There are no dark lines between their panels (doors, bonnet, tailgate, bumpers), on purpose: they look drawn on.

- `tools/traffic/<car>.mjs`: one file per car, in the format of `docs/traffic-car-format.md`. `node tools/traffic/preview.mjs octavia out.png` draws a car without the game; `npm run cars` puts changed cars into the finished city in seconds, parked ones too. How they are built: [Car models](#car-models)
- `tools/traffic/badges.mjs`: emblems and lettering of the makers, laid on the finished body
- `tools/traffic/overlay.mjs`: draws a car over a photograph or a drawing of the real one, to measure where the model is off. How to use it is at the top of the file
- `tools/traffic/bolt.mjs`: the Bolt taxi's colour, lettering and roof sign; the estate body comes from `build({ estate: true })` in `corolla.mjs`
- `tools/traffic/superb.mjs`: the police car in the livery of the State Police. The stripes are cut into the paint and throw headlights back; the lettering is a film from the atlas of signs, drawn in `src/police-film.ts`. It is in traffic only, never parked, so it is in `MOVING` but not in `CARS` of `tools/traffic/index.mjs`. Its lamps have the kinds .9 (blue) and 1 (red), see `case 35u` in `src/scene.wgsl`; their light on the street is in `src/scene/light.wgsl`. Two officers sit in it. Its lamps and siren are off, in traffic too, until the player drives it and presses H, which switches both on and off (`alarm` in `src/traffic.ts`); they go off when the player leaves. The siren is calculated in `src/siren.ts`
- `tools/traffic/vaz2106.mjs`: the VAZ-2106, after photographs of real ones. It has a back seat and a shelf of its own
- `tools/traffic/gclass.mjs`: the Mercedes-AMG G 63, in one file per area, all called `gclass-….mjs`
- `tools/traffic/clear.mjs`: the clear windows of all cars. `clearPanes` gives the panes a share of points to draw, and `fsMask` in `src/scene/model.wgsl` leaves out the others; `clearCabin` adds back seat, shelf and lining behind the front seats, and with `cut` opens skin that lies behind a pane. Cars in traffic, the one you drive and those left behind are therefore always drawn with cabin, doors and driver (`crewed` in `src/traffic.ts`). Of the parked cars, the sixteen nearest within 24 m are drawn so (`src/game/nearcars.ts`); further off they keep dark glass. `preview.mjs <car> out.png front34 --open=0 --clear` leaves the panes out
- `tools/traffic/courier.mjs`: the bicycle and the green box of the bicycle courier; he himself, a bearded man in a turban, is one of the [people](#people) (`COURIER` in `src/human/cast.ts`, the turban in `tools/people/turban.mjs`). Turban, jacket and bicycle come in different colours (`TURBANS`, `JACKETS`, `BIKES` in `src/traffic.ts`). There are as many of them as cars (`COURIERS` in `src/traffic.ts`). They ride at the right edge of the lane and obey the lights; cars pass them when the road is free. He pedals to keep his speed, rolls with level pedals to slow down and stands with his right foot on the road (`pedal` in `src/traffic.ts`). Hit one and he falls over, then gets up and rides on; a blow of more than about 22 km/h kills him, with blood as for people on foot (`struck`, `bleed` and `injure` in `src/crowd.ts`), and he lies there until the player has gone. The box says BOLT in plain capitals, not the company's logo; `BRANDS=0` leaves the word off. `?traffic=0` takes them away with the cars
- `tools/traffic/roads.mjs`: the lanes, from the map. Narrow two-way streets and lanes that touch a wall are left out. Where a street ends, cars turn round (`back`); where it crosses the edge of the map, they leave and others come in (`away`, `come`). At a bridge the ground decides whether a lane runs over it or under it, not the map, which does not always say so (`levels`); railings and walls of the other level do not matter. Only lanes from which a car can always drive on are kept (`strongest` in `tools/streets.mjs`), so a single blocked place can empty a whole district: the build says how many are left ("traffic lanes 1387 of 1411"). Fences on the map that stand in a street with traffic are cut there (`beside` in `tools/build-city.mjs`)
- `tools/traffic/signals.mjs`: the traffic lights, from the map: a post and a stopping place for every road into a junction with signals, in two groups that are never green together
- `src/traffic.ts`: which cars are out and in what colour (`FLEET`), driving, giving way, collisions, and the clock of the traffic lights (`lightsAt`). Each tile carries the lanes that begin in it. A car whose road leads out of what is loaded, or whose tile is dropped, is moved to a street that is loaded


### Police chase

The police come after you when you hit a person, drive into a police car, take a car while officers see it or during a chase, or steal a police car. "Police chase" in the menu (key Escape) switches this off and on; it is on at first, and the choice is kept in the account. `?chase=0` and `?chase=1` go before that choice, and `?chase=1` also starts wanted. In the browser's console `game.wanted.crime(1)` does what a crime does.

- **How it ends**: held for 3 seconds in a car that stands, or grabbed on foot, you are caught, and go on from the nearest street in your own car. Out of sight for about 20 seconds, you have got away: 3 in which they still know where you are, 16 in which they look around where they lost you.
- **How many**: one police car at first, two and three after more crimes or a long chase. The second one tries to get in front of you. They take the places of ordinary cars that you do not see, so that there are never more cars than the renderer has room for.
- **On foot**: if you stand or walk, both officers get out and run after you, for the first seconds a little faster than you. Meanwhile their car is empty, and you can take it.
- A jump on the big map ends the chase. Key R does not bring you home while you are wanted.

The files, all in `src/game/`:

- `wanted.ts`: the rules, with all their numbers at the top. `police-sign.ts` shows them on the page.
- `chase.ts`: which way a police car takes. Near you, with nothing in between, it drives straight at you; otherwise along the way you took, or a shorter one through the streets, past red lights and if need be against a one-way street. If it falls far behind out of your sight, another one takes over from a street nearby. `EAGER` is the strength of its engine against the real one, `CATCH` what is added when it is far behind.
- `pilot.ts`: the officer at the wheel. It presses the pedals and turns the wheel of a `Car` as the player does, slows down for bends, steers around cars, people and walls, turns round with the handbrake, and backs up when it is stuck.
- `squad.ts`: the officers on foot. `backup.ts`: more police cars, and back to ordinary ones.
- `src/traffic.ts` moves a car that has a `pilot` with that instead of its own driving, and still works out the collisions.

`tools/check-chase.mjs` and `tools/check-wanted.mjs` are part of `npm run check`. `node tools/check-chase-far.mjs` lets a police car hunt a fast car through the city and measures how it does; with `--wanted 1` it plays whole chases and says how they end. That takes minutes.

## Trams

Eight low-floor trams (Škoda 15T, as in Riga: three bodies, 31.5 m) run on the tracks of the map along the real lines 1, 5, 7, 8, 10, 11 and 14, in both directions. They stop at the real stops, turn back at Ausekļa iela and Centrāltirgus, and leave the map where the tracks do.

- **Lights**: a tram waits at the traffic lights of the cars, on the same clock (`lightsAt` in `src/traffic.ts`). `lightsOf` in `tools/trams.mjs` finds the place: beside the cars that go the same way, or, where the tracks only cross a street, in front of it, with green while the cars there have red. A junction has one light for a tram, the first, and at a stop just before a light people get in before the light, so that no tram waits in the middle of a junction.
- **Right of way**: cars and couriers give way to trams. Trams brake for whoever is on the track, also for you, and for a tram that comes from another track first. They cannot be pushed off the rails or driven. People leave the track for a tram that wants to pass (`wants`).
- **Full junctions**: a car does not go in on green while somebody stands on its way across (`full` in `src/traffic.ts`). If a car and a tram block each other all the same, the car backs up, and those behind it make room (`yield`); after 12 s the tram pushes it aside at a walking pace (`nudge`).
- **Advertisements**: one tram for each, so no two are alike. An advertisement is an entry `tram_ad_…` in `src/signs.json` (`bg` is the colour of the whole film) and a drawing in `src/tram-ads.ts`; `tram_st_…` is its text on the panels over the bogies and `tram_no_…` the number of the tram. They lie on their side in the picture (`turn`) to make the most of its size, about 280 texels to the metre. `src/sign-worker.ts` paints them just after the start. All are in Latvian and made up; none is for a real company. For one more, add both, and raise the `8 * 11` in `CARS` in `src/render/types.ts` and the size of `dynPrev` in `src/common.wgsl` by 11.
- **Displays** above the windscreen and in a side window: `tram_rt_<line> <terminus>` in `src/signs.json`. Each texel is one lamp, drawn round by `leds()` in `src/scene/letters.wgsl`.
- **Windows**: `aboard()` in `src/scene/windows.wgsl` works out seats, poles and passengers for each pixel, without any triangles.
- **Shape**: `tools/traffic/tram.mjs`; `npm run cars` puts a changed one into the finished city. `node tools/traffic/preview.mjs tram out.png` draws it.
- **Tracks**: rails and trams follow the same smooth line, `track()` in `tools/tramway.mjs`. The street between the rails is paved with setts.
- `npm run osm`, then `node tools/fetch-trams.mjs`, brings new map data. The build warns if a line has a gap.

## Car models

How the shapes are made and what to touch for a change. Everything is code: there are no model files. All sizes are metres; +x is the car's left, y up, +z forwards, and the origin is on the road midway between the axles. The full rules for the cars in traffic (axes, `SPEC`, surfaces, triangle limits) are in `docs/traffic-car-format.md`; read that first when changing one.

There are two separate systems. Do not mix them up:

| | Your car (E36) | Cars in traffic and parked cars |
|---|---|---|
| Shape | `carBody()`, `wheelMesh()` in `tools/car.mjs` | `SPEC`, `body()`, `wheel()` in `tools/traffic/<id>.mjs` |
| Helpers | its own copies of `cr`, `curve`, `Soup` in that file, on `tools/geom.mjs` | `tools/traffic/kit.mjs`, plus cutting tools inside each file |
| Lamps | drawn by position in `src/scene/car.wgsl`, with the panel gaps | geometry, with a lamp material from `MAT`; no panel gaps, on purpose |
| Paint | black, set in the same shader block | `MAT.paint(hex(...))` in the file, other colours in `FLEET` |
| Triangles now, body / wheel | 53,286 / 13,028 | 23,700 to 29,000 / 2,400 to 4,900 (limits 30,000 / 5,000; the Porsche has 36,000 in the body and the G 63 has 32,000) |
| Names in `base.pack` | `carBody`, `wheel` | `tr_<id>`, `trw_<id>`, parked `pk_<id>` |
| Check without the game | none | `node tools/traffic/preview.mjs <id> out.png` |
| Into the game | `npm run city` | `npm run cars` |

### How a body is made

1. **Feature lines.** A few control points give the outline from above and the heights of sill, bumper, shoulder and roof. `cr(points, n)` draws a smooth line through points, `curve([[z, value], ...])` is a smooth function of one number.
2. **Skin.** The lines are joined into a grid of four-cornered faces, for one half of the car only, and mirrored. The cabin is a second grid between a loop at the waist and one at the roof. Bonnet and boot are `deck(x, z)`, a height for each place.
3. **Details.** Windows, lamps, grille, gaps and wheel arches are cut into the skin or laid on it. This differs per car, see below.
4. **Parts.** Mirrors, handles, wipers, plates and underbody are added with `box`, `tube`, `plate` and small grids.
5. **Normals.** `Soup.into(mesh, deg)` smooths across folds flatter than `deg` and keeps sharper ones.

Wheels are made once, with the outer face towards +x. The game places four; those on the right are turned round, not mirrored.

### Where things are in each traffic car

| File | How details get onto the skin | To move or reshape something |
|---|---|---|
| `octavia.mjs` | Cuts: `s.paint` (new material), `s.sink` (sunken area) | `ST` is the outline from above, `LINES` the feature lines. Outlines are given in `zy` (side), `nose` and `tail` coordinates, the last two measured along the bumper. Also has `roofSign`, which the Bolt taxi uses |
| `corolla.mjs` | Patches laid on top: `sheet` and `line`, a few mm above the skin | `NET` is the grid of control points. `F`, `R`, `S`, `T` place a patch from the front, rear, side and top, `G` on the glass. "patch misses the skin" means a point lies outside the body. `build({ estate: true })` makes the estate |
| `bolt.mjs` | The Corolla estate, with lettering added in `extra` | Colour, lettering and roof sign only. A change to `corolla.mjs` changes this car too |
| `xc60.mjs` | Cuts: `k.fill(view, outline, material)`, where `null` makes a hole, and `k.line` | `PLAN` is the outline from above. `view` is `side`, `front`, `top`, `back` or `nose` (`VIEW`) |
| `model3.mjs` | Cuts: regions `{ f, m, in }`, inside where every function in `f` is below 0 | `ROWS` are the feature lines, `BELT` and `CTR` the heights, `FOOT`, `RX`, `RY`, `TOP` the cabin |
| `vaz2106.mjs` | Cuts: `fill(view, outline, material)`, where `null` makes a hole, and `crease` (shut line, a fold in the paint without a dark strip) | `PLAN` is the outline from above, `wing` and `deck` the heights, `FOOT` and `HEAD` the cabin. `view` is `zy` (side), `xy` (ends) or `xz` (top) |
| `porsche911.mjs` | Cuts as in `vaz2106.mjs`, and `pit` (opening with walls and floor), `slab` and `strip` (raised or sunken pieces) | `PLAN` is the outline from above, `top(x, z)` the height of everything above it: `LID` and `WING` in front, `ROOF`, `WAIST` and `BOW` for the cabin. `V` holds the four views; the tail is unrolled (`round2`) |
| `testarossa.mjs` | Cuts and openings as in `porsche911.mjs`; the five side strakes are `fin` strips raised on the skin, the buttresses are lofted on the deck, the engine lid is a `pit` between them with slats | `PLAN` is the outline from above, `top(x, z)` the height: `WING` and `LID` for the deck, `ROOF`, `WAIST` and `SAIL` for cabin and buttresses |
| `gclass.mjs` | Cuts: `fill(view, outline, material, on)` in the `cuts` of each area; `bumper`, `round`, `block` and `pair` for parts of their own | `gclass-lines.mjs` has the outlines and tools; then one file per area: `-front`, `-rear`, `-side`, `-wheels`, `-cabin` |
| `sprinter.mjs` | Cuts: `cut(T, group, outline, material)`, `seam` (stripe), `stamp` (pressed panel) | `LW`, `WA` and the tables after them are the outlines. `group` is the part of the van, such as `'side'` or `'bonnet'` |

Each file starts with a comment on its method, and comments such as `// headlamps` or `// mirrors` mark the parts: search for those instead of reading the whole file.

### Changing a traffic car

1. Edit `tools/traffic/<id>.mjs`. Keep `SPEC` in step with the shape: the preview compares them, and `src/traffic.ts` uses `SPEC` for collisions, wheel places and driving.
2. `node tools/traffic/preview.mjs <id> out.png front34` draws one view, which is quicker than the six it draws without a view. Close-ups: `yaw,pitch,distance,x,y,z`. Pink is a face seen from behind. The size and triangle checks run every time.
3. `npm run cars` puts it into a finished city, parked cars included. Reload the page. If the length or width in `SPEC` changed, run `npm run cities` instead: `npm run cars` leaves parked cars and their collision boxes where they were.

Things that go wrong:

- The limit of 30,000 triangles is near: the Octavia has 29,922, the police Superb 29,890, the Sprinter 29,884, the Porsche 29,826 and the Bolt taxi 28,524. Take some away before adding detail, and check `bolt` after changing `corolla`.
- A colour in `FLEET` replaces **all** `MAT.paint` surfaces, white lettering too. That is why the two taxis have no colour there.
- Paint looks darker in the preview than in the game: `MAT.paint` stores 0.45 of the colour. The same factor is in the vertex shader in `src/scene/model.wgsl`; change both or neither.
- The kind of a lamp is the second number of its `extra`, 0.1 to 0.7. `case 35u` in `src/scene.wgsl` reads it. A new kind needs both.
- Parked cars are worked out from the same files (`tools/street-models.mjs`): unseen faces removed, three levels of detail, lamps off. There is no separate model to edit.

### Adding a traffic car

One car is one model file and a line in eight other places. `<id>` is a short lower-case name, the same everywhere: the file, `SPEC.id`, the plate, the profile, the picture. Take the steps in this order; each needs the ones before it.

1. **Measure first, before any shape.** Get the factory dimensions: length, width without mirrors, height, wheelbase, front and rear track, tyre sizes, kerb weight. Get a four-view drawing (front, side, rear, top) and photographs taken from straight ahead, straight from the side and straight behind, from far away with a long lens, so that perspective does not mislead; they are needed again in step 4. From these write `SPEC` down: axes as in `docs/traffic-car-format.md` (+x is the car's left, y up, +z forwards, origin on the road midway between the axles); `front` and `rear` from the origin to the bumpers, both positive, `front + rear = length`; `axle` half the wheelbase; `track` between the wheel centres; `wheelR` the rolling radius of the tyre (`wheelR` of the Porsche's 255/35 R20 is .343); `mass` in kg. If the rear wheels are others than those in front, `back: { track, wheelR }` too. Note what is measured and what is guessed: the top comment of the file says it.
2. **The model, `tools/traffic/<id>.mjs`.** Pick the car in the table "Where things are in each traffic car" whose method fits (`porsche911.mjs` for a low car with cuts and a `top(x, z)` height, `corolla.mjs` for patches laid on the skin, `gclass.mjs` for a boxy car split into files) and copy its structure, not its numbers. The file starts with a comment that names the car and year, the sources, and what is measured and what is guessed. It exports `SPEC`, `body()` and `wheel()`; the shape is written in code, from `./kit.mjs` and the other files of `tools/traffic/`, no downloaded models or textures. Rear wheels that differ: `wheel`, `backWheel` and `frontCalliper` in a file of their own, as in `porsche-wheels.mjs`, exported again from the car's file, and `export const PARTS = [['trw_', wheel], ['trb_', backWheel], ['trk_', frontCalliper]]`; the rear callipers are part of the body. Paint is one constant, `MAT.paint(hex('#rrggbb'))`, the colour as seen in sunlight. Makers' badges come only from `tools/traffic/badges.mjs` (`letters`, `emblem`); an emblem that only this car carries may be drawn in the file, but only inside `if (SHOWN)`. At the end `DOORS = { outline, window, mirror, hinge, paint, cabin }`, see `openDoors()` in `doors.mjs`: `outline` follows the gap of the front door and the window frame, `hinge` is `[x, z]` of the left door's axis, `cabin` has the floor, dash, seats (`seat`) and the steering wheel (`wheel: [x, y, z]`, the middle of the rim). Then `export const doors = () => clearCabin(openDoors(body(), DOORS), DOORS.cabin, { seat, shelf, end })`, which makes the windows clear and furnishes the back.
3. **Preview.** `node tools/traffic/preview.mjs <id> out.png` draws six views and checks: body from `-rear` to `front` within 3 cm, height within 3 cm of `height`, half width below the windows within 4 cm of `width / 2`, nothing lower than 0.1 m, wheel radius within 5 mm of `wheelR`, the wheel centred on its axle, no corner with missing or non-finite values, and the triangles (aim at 15,000 and 3,000; the limits for the game are 30,000 and 5,000). `front34`, `rear34`, `side`, `front`, `rear` or `top` after the file name draws one view large, `yaw,pitch,distance,x,y,z` a close-up. Pink is a face with its corners the wrong way round: it is invisible in the game. `--open=1.1` opens both front doors; with `--open=0` the car must look exactly like `body()`.
4. **Compare with the photographs.** Render the three straight views: `node tools/traffic/preview.mjs <id> front.png front`, the same with `side` and `rear`. They are orthographic on a grey background. Open `tools/traffic/compare.html` in a browser straight from the file system, no server: choose the photograph and the render, or drop both on the page. The photo fills the page, the render lies over it. Drop the two yellow marks on the wheel centres of the photo and the two blue ones on the same wheels of the render, press **fit wheels**: the render is moved and scaled so that its wheels sit on the photo's. Tick **flip horizontally** if the photo shows the other side. Then lower the opacity, or choose the **difference** blend, or **key out grey**, and go through the car part by part: roof line, belt line, window outlines, pillars, wheel arches, lamps, grille, bumper edges, sills, mirrors. Write down every place where the model is off and by how much (the scale after the fit gives the pixels per metre). Change the lines in the model file, render again, compare again, until the outlines agree in all three views. Use only photographs taken from straight ahead, straight from the side and straight behind and from far away: a near wide-angle shot bends the car and the model will be wrong. The `?place=` views of the game are not needed for this.
5. **Number plate.** `plate_<id>` in `src/signs.json`: copy another car's entry (`plate_porsche911`), `inks` included, since they keep it sharp, and give it a free `rect` of 400 × 86 in the picture, or a smaller one of the same shape when there is no room left (the G 63 and the Testarossa have 320 × 69 and 280 × 60, with a smaller `s`).
6. **`tools/traffic/index.mjs`**: `import * as <id> from './<id>.mjs'` and add it to `CARS`. From then on `npm run cars` builds it, and `preview.mjs` already works without this.
7. **`src/traffic.ts`, `FLEET`**: which cars drive and in what colour. The order is the right of way, first before next. 20 at most, so replace one, or raise `CARS` in `src/render/types.ts` and the size of `dynPrev` in `src/common.wgsl`. A colour here replaces **all** `MAT.paint` surfaces of the model, so lettering painted in the file goes too.
8. **`tools/street-objects.mjs`, `FLEET`**: `['<id>', weight, colours]` for the parked cars. `weight` is how often it is seen against the others (the Corolla has 34, the Porsche 2). `colours`: `1` picks from the shared `PAINT` palette, an array of `'#rrggbb'` picks only from those colours, `0` leaves the paint of the file.
9. **`src/vehicles.ts`**: how it drives. `const X = shape(front, rear, width, mass)` with the numbers of `SPEC`, then a `Profile`: `...on(axle, track)`, `wr: wheelR`, `back: { track, wheelR }` the same as in `SPEC` if it has one (then `src/axles.ts` gives it the three wheel models), `cg`, `torque: pull(T, kW, full, top)`, `idle`, `limit`, gear changes, `gears`, `final`, `front` (the share of the drive on the front wheels), `brake`, `grip`, steering, `drag`, springs, `hull(X, bonnet, top, cabin, screen, roof, back)` for people who hit it, `tops` for things that fall on it, `door: [X.hw, z, height]` where the driver's hips are, `seatX` how far the front seats are from the middle, `cam` and `engine` for the sound. Add it to `PROFILES`. Write a comment with the factory figures above it, like the others. The Porsche stays the best car: `tools/check-game.mjs` measures every profile in the sprint to 100 km/h, top speed, stopping from 100 km/h and g in a bend, and fails if any car beats the Porsche in any of the four. A new car must lose all four, so tune `drag`, `brake` and `grip` until it does.
10. **`src/atwheel.ts`, `PLACES`**: `wheel` is the middle of the steering wheel, exactly the `cabin.wheel` of `DOORS` (`tools/check-seats.mjs` allows 5 mm); `hips` and `beside` are z of the hips of the driver and the one beside them, `back` how far the trunk leans back. The same check sits four body sizes in the seat and needs both hands within 6 cm of the rim, straight and turned, and lets them get in and out: no foot in the road, no joint that jumps. Move `hips` and `door` until it passes.
11. **`src/game/menu.ts`, `NAMES`**: the full name, with a role if it has one (`'Taxi'`, `'Police'`).
12. **Check and build.** `npm run check` is the test of the feature; it runs the two checks above. Then, in the batch: `npm run cities`, because parked cars have to be placed (`npm run cars` is not enough), and `npm run car-pictures -- <id>` for the picture in the menu, `src/cars/<id>.webp`, which needs Chrome and a built city (`ZOOM` in `tools/car-pictures.mjs` if the car does not fit the frame). The list of assets in the admin pages picks the car up by itself from the built city.
13. **Commit message**: say what changes for players, such as "A Ferrari Testarossa drives and parks in the city", since the changelog is written from it.

### Changing your car

In `tools/car.mjs`, `PLAN` is the outline from above, `BELT` and `CTR` the heights of shoulder and centre line, `tail()` and `nose()` the two ends, `base` and `roof` the loops of the cabin, and `edges` the borders between glass and pillars. Rubbing strips, handles, mirrors, arches, exhaust, plates, grille and wipers follow in `carBody()`, each with a comment.

Faces with `P = [1, 0, 0, 0]` as their extra numbers get the drawn details of `case 13u`. These use the place on the body in metres (`l.x`, `l.y`, `l.z`), so **moving the shape does not move the lamps, gaps or bumper strips**: change the numbers in the shader too.

Some sizes are repeated by hand. Change them together:

| Size | Places |
|---|---|
| Half the wheelbase, 1.35 | `AXLE` in `tools/car.mjs`; `a`, `b` in `src/vehicles.ts`; `arch()` in `src/scene/model.wgsl` |
| Wheel radius, 0.316 | `WHEEL_R` in `tools/car.mjs`; `wr` in `src/vehicles.ts`; `arch()` in `src/scene/model.wgsl` |
| Wheel centre to the middle of the car, 0.712 | `tr` in `src/vehicles.ts`; brake calipers in `tools/car.mjs` |
| Body length and width | `PLAN` in `tools/car.mjs`; `body` in `src/vehicles.ts` |
| Seats, dashboard, steering wheel | `cabin()` in `src/scene/windows.wgsl`, seen through the windows, and `DOORS.cabin` in `tools/car.mjs`, seen through an open door |
| Edges of the front doors | drawn in `src/scene/car.wgsl`, cut along the same lines by `DOORS` in `tools/car.mjs` |

The wheel arches are holes made by `arch()` in the shader; `tools/car.mjs` only adds their edge and liner. Then run `npm run city` for a changed shape, or just reload for a changed shader, and look at it in the game from all sides, by day and at night with the lamps on.

## Aircraft

The aircraft on the aprons are models in code, like the cars. A type is a table of numbers (`tools/aircraft/a220.mjs`, `jets.mjs`, `props.mjs`, `heli.mjs`): lines of the fuselage from the side and from above, sections of the wings, engines, wheels, doors, windows. `airframe.mjs` makes the body from it, `ground.mjs` the vehicles of the apron, `bridge.mjs` the boarding bridges. Length, span, height and fuselage are type data, the lines in between are by eye. The colours are plain, with the name of the airline in our own letters (`BRANDS=0` leaves the names out); no logo and no registration.

- What stands where is in `data/airport-stands.json`: one line per aircraft with the tip of its nose, its direction and what goes on round it (`work`: `bridge`, `steps`, `quiet`, `museum`). `tools/aircraft/stands.mjs` places the vehicles, cones and chocks from that. `source` says what is known: most aircraft are `typical`, a guess, and so are the places of the two at Skulte.
- Three versions of each model, and one of about 120 triangles in the far version of a tile. The finest one of an airliner comes late, in `monument.pack`.
- Walls: wheels, low engines, propellers, vehicles, and a fuselage whose belly is lower than 1.5 m. Under a wing a car can drive.
- `node tools/check-stands.mjs` finds what stands in something else, in a building or too near a taxiway. `node tools/aircraft/draw.mjs a220 out.png` draws a model without the game, `--stands=x,z,turn` a part of the apron; magenta is a surface seen from behind.

## Time of day

Drag the upper slider in the top right corner, or hold `[` or `]`, to set any time from 00:00 to 23:59. Sun, shadows, sky, street lamps, lit windows and headlights follow. `?time=18:30` starts at that time. The clock does not run by itself.

The sun follows its real path over Riga in late April (`src/daytime.ts`, which gives the light of a clear day). Moving the clock leaves the weather as it is.

## Weather

The slider below the clock goes from clear through bright cloud, overcast and rain to rain with fog, and works at every hour. By itself the weather wanders slowly along the same scale: the whole slider takes four minutes, with pauses, and after you set it, it stays for 45 seconds. The slider and the name above it always show the weather of the moment. Streets get wet with the rain and need up to four minutes to dry, so sun after a shower falls on wet asphalt ("After the rain"). `src/weather.ts` holds the kinds of weather and the wandering. Once no sun comes through (from 37.5 on the slider), the three shadow maps look straight up instead of at the sun, and `dome` in `src/bounce.wgsl` works out from them how much of the grey sky each spot sees: soft shade under trees and cars and along walls, in place of the bounced sunlight and at about the same cost. Rain begins a little past Overcast and gets heavier up to the end of the slider: drops slant with the wind and the speed of the camera, splash on whatever is seen below them (road, car roofs, umbrellas) and make rings on puddles (`src/rain.wgsl`). It also falls under bridges and roofs. Its sound (`src/rainsound.ts`) grows with it, from single drops to a steady wash, with drumming on the roof in the camera inside the car.

`?weather=75` starts at that point of the slider (0 to 100). Key `T` steps through six ready-made pairs of hour and weather (`?mood=0..5`).

## Real time

The switch above the two sliders chooses between **Custom** (the sliders, as described above) and **Real time**: the time in Riga now, whatever the player's own time zone, under the sun of today's date, with the weather Riga has now. The choice is remembered in the browser; `?live=1` starts with it, and `?time=`, `?weather=` or `?mood=` start with Custom. Going back to Custom restores what was set before. Keys `[`, `]` and `T` also switch to Custom.

The weather comes from [Open-Meteo](https://open-meteo.com/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), so keep the credit in the panel). It needs no key; the browser asks it directly, every 15 minutes and only while Real time is on. Its free service is for non-commercial use, up to 10,000 requests a day. When it cannot be reached, the clock still runs, the last weather stays, and the game tries again every minute.

`src/live.ts` puts the answer on the game's scale: cloud cover gives clear to overcast, the amount of rain gives its strength, the last hour's rain wets the streets, and visibility gives haze and fog. Falling snow is not drawn: the panel says "Snow", under a grey sky with short sight and damp streets.

## Small map

The round map in the bottom left corner turns with the car; N marks north, and the current street is named below it. `npm run map` rebuilds its data (`public/world/map/`, one file per 512 m square and an overview for the big map) from the saved OpenStreetMap extract. Run it after changing `data/` or `tools/places.mjs`. Drawing is in `src/minimap.ts`.

Key `M`, or a click on the round map, opens the whole area with street names and the line the car cannot cross. The game waits while it is open. Click a place on it to jump there: after the question "Teleport?" the car stands on the nearest street.

## People

About 150 people at a time walk the real footpaths, pavements, squares and crossings within 115 m of the car, fewer at night and in rain (then some carry umbrellas). All of them are adults, 18 different ones (`LOOKS` in `src/human/cast.ts`), in clothes of random colours, taller or smaller, slim or stout. Some have a backpack, a shoulder bag, a scarf or a woollen hat (`src/human/extras.ts`, made by `tools/people/carried.mjs`). Two more are police officers: they sit in police cars (`src/crew.ts`) and never walk the streets on their own; panels, POLICIJA, flag and badges are painted by `police` in `src/people.wgsl`.

Bodies, faces, clothes and movements come from [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), a library of avatars with photographic textures and motion capture (© 2020 Microsoft Corporation, MIT licence, a copy is in `public/people/LICENSE`; keep it there).

- `tools/steps/walk.mjs` works out the network they walk on from the saved OpenStreetMap extract and the finished walls and kerbs, as a step of the city build. Each tile carries the stretches that begin in it.
- Everybody breathes (`src/human/breath.ts`): four seconds a breath at rest, faster and deeper after running, not at all when dead. Chest and belly widen, shoulders and head rise by some millimetres.
- Four police officers walk the pavements around the player, two and two, by day and by night (`src/game/patrol.ts`; how many: `PATROL`). They step out of the way of a car, but do not run from an accident.
- The honour guard at the Freedom Monument (`src/guards.ts`) is a build of its own: two soldiers in the brown winter greatcoat, with an M16A1 at the right foot, on rubber mats before the corners of the base. They only breathe, and are there at any hour and in any weather; in reality they are on duty only by day and not in severe weather. Coat, cap, belt, rifle and mat are made by code in `tools/people/guard/`, head and hands are those of an avatar; buttons, collar tabs, buckle and the badge and band of the cap are painted by `guard` in `src/people.wgsl`. `node tools/draw-people.mjs out.png guard` draws them.
- `tools/people/` makes everything from a copy of Rocketbox (several GB, not needed to build or play the game; the results are in the repository). In this order: `node tools/people/skeleton.mjs <folder>` measures the skeletons (`src/human/rigs.json`), `motion.mjs` packs the recorded movements (`src/human/motion.bin`) and what people do while they stand (`src/human/idle.bin`, listed in `idle.mjs`; `idle` as second word makes only that), `avatars.mjs` the bodies and photos (`public/people/`, 19 MB, and `src/human/shades.json`; needs `ffmpeg` with AV1 and takes a minute; with `mesh` as second word it leaves the photos as they are, in seconds). A new person is a new line in `LOOKS`, plus the numbers below it.
- Three levels of detail: 39,000 triangles for the player and 9,000 to 14,000 for most others within 11 m, then 4,000, then 1,500; the head has a share of its own (1,400 and 420), so that the face stays a face. Loading does not hold up the game: bodies come first, then the photos, the player's before all others, and whoever is not complete yet is not drawn (`src/people.ts`, `src/human/skins.ts`).
- `src/wardrobe.ts` chooses the colours. Each photo knows which of its cloth may be dyed, so folds, seams and wear stay as they are.
- `src/people.wgsl` lights photos and relief (`pictured`), and what is made from code; `fleshLight` adds what the sun does to skin, hair and wool. Hair has holes, so it has a pass of its own.
- `src/human/motion.ts` makes everybody walk and run from the recordings: three walks for men and three for women, each from slow to fast, mixed by speed, and running. Steps are as long and as quick as recorded for each speed, heels land first and toes push off, and hips, shoulders, back, wrists and head move as they did. `src/human/rig.ts` carries the 32 bones of the bodies to the 15 joints of the game, and closes hands round a wheel, a phone or an umbrella.
- `node tools/draw-people.mjs out.png faces` draws them without the game, in a few seconds: `all`, `me` (the player), `faces`, `walk`, `run`, `sides`, `far`, or a list of pictures of your own.
- The player starts, stops and turns all the time, so `src/human/steps.ts` also keeps their feet where they stand, lets them follow kerbs and sets them right after a stop; `src/human/afoot.ts` leans the player into it, turns the head and chest ahead of the hips, bends the knees under a hard stop and shifts the weight from leg to leg while they wait (`tools/check-afoot.mjs`; `act: film` in `tools/draw-people.mjs` draws any of it). `npm run check` measures how far the soles slide, for the player and for every way of walking at every speed (`tools/check-gait.mjs`).
- Everybody walks in a way of their own (`src/human/manner.ts`): tired, strolling, ordinary or in a hurry, with hands in the pockets or behind the back.
- Whoever stands shifts their weight, folds their arms, looks at the watch or the telephone (`src/human/idle.ts`), looks about with the eyes first, then the head, then the shoulders, or talks with somebody a metre away (`src/human/company.ts`).
- Eyes blink and look about (`src/human/gaze.ts`). `tools/people/finish.mjs` stores in each corner of a head how far it moves with the lid, or where in the eyeball it is, and in each corner of the body how much sky it sees, so that folds, sleeves and armpits are dark. It also paints the caps of the police. `tools/check-bodies.mjs` makes sure that nobody lacks finger tips or has eyes that do not move.
- They wait at the kerb for a car that is coming, and run when it comes at them, but late and not very fast, so they are easy to hit (`NOTICE`, `DASH` and `nerve` in `src/crowd.ts`).
- The joints that make them walk are the same ones that fall: from the moment of the blow a person is a set of weighted points held together by bones, with limits for knees, elbows, hips and neck, stepped 120 times a second (`fall` in `src/crowd.ts`). The bodywork, walls, posts and ground push them, and the push goes back into the car. Wheels go over people who lie on the road, which bumps the car.
- Below roughly 22 km/h most people get up again and limp away; harder blows kill.
- Blood: flying drops, marks on clothes and on the car, smears, pools and tyre tracks. What is on the ground is painted into a picture of 2048 x 2048 that travels with the car (`src/blood.ts`), so it is gone once the car is about 50 m away.

## Birds

Grey pigeons and white gulls walk and peck on the pavements and in the gutters, swim on the Daugava and circle above the roofs. At most 640 at a time, within 125 m of the player, those in the air within 190 m.

- `src/bird-places.ts` deals them out to squares of 32 m from the place on the map alone, so a corner has the same flocks each time: spread evenly, about 65 in reach on an ordinary street, but 430 to 480 at the Central Station and the bus station (`CRUMBS`) and 150 to 320 along the Daugava (`river`, which leaves out the canal). More gulls live at the river, more pigeons at the stations.
- `src/bird-model.ts` makes both from code, in three levels of detail (about 2,700, 900 and 270 triangles), with wings twice: folded and spread. `src/birds.wgsl` moves and paints them. A joint that moves in one of the two files must move in the other.
- They fly up from cars and from people who run, and the flock follows. Each has its own `nerve`: some leave too late for a fast car. Then they circle, and come back once the player is gone.
- Above 8 km/h the player's car kills them: the bumper throws them or they go under it, with feathers and a little blood; wheels flatten those that lie on the road. Other cars only scare them. `game.birds.kills` counts.

## Menu

Key `Escape` opens the menu, and the game waits while it is open; Escape again, Continue or a click beside it goes on. While the big map is open, Escape closes that instead. Touch screens have a button for it at the top. The menu has the police chase, the sound, the performance details and the picture quality, and lists every car of the game with its power: your own and each model in `FLEET` (`src/traffic.ts`). A new car appears by itself, under the name in its `SPEC`; its full name goes into `NAMES` in `src/game/menu.ts`.

The pictures of the cars are in `src/cars/`, one `<id>.webp` of 960 x 540 for each model, all from the same angle and in the same light. `npm run car-pictures` takes them from the built city with the studio of the admin pages (`tools/car-pictures.mjs`); run it after `npm run cars` when a car is new or looks different, `npm run car-pictures -- xc60` for one of them. A car without a picture is listed without one.

## Language

The menu in the top right corner, or key `G`, switches the interface between English and Latvian (Latviski), also while driving. The choice is remembered in the browser. Until there is one, the game starts in Latvian for players in Latvia and in English for all others. Two things say that somebody is in Latvia: the time zone of the computer, which is known at once, and the country that Cloudflare sees, which `/api/me` answers with a yes or no. All texts are in `src/language.ts`, with the English text as the key. Signs and street names in the city stay as they are.

## Sound

Everything is calculated while you play; there are no recordings. Key `N` switches it off. Browsers allow sound only after a key press or, on a touch screen, once a finger lifts; every touch therefore asks again. On an iPad or iPhone it also plays in silent mode.

- `src/engine.ts`: five kinds of engine (`engine` in `src/vehicles.ts`): six cylinders, four, flat six, diesel and electric. The E36 has a straight-six like the BMW M50. Six cylinders fire in the order 1-5-3-6-2-4 into two exhaust branches, a pipe and a silencer; the intake opens up with the throttle.
- `src/impact.ts`: collisions as short bursts of noise (weight, folding metal, plastic, glass) with nothing that rings, from the speed of the blow and what was hit (stone, metal, wood or hedge), and scraping along walls.
- `src/beep.ts`: the horn of every ordinary car, as long as key H or its button is held. In a police car the same key works lamps and siren, see `src/game/horn.ts`.
- `src/audio.ts`: revs, gear changes, tyres, wind, rain, volume and direction. What things are made of is stored in the city file (`kinds`).

## Surfaces

Asphalt, slabs, setts, plaster, brick, grass, sheet metal, ashlar, roof tiles and granite are photo scans from [Poly Haven](https://polyhaven.com/textures) (CC0: free to use, no credit needed), in `public/materials`.

- `node tools/fetch-materials.mjs` makes them again, or only some: `… brick tiles`. The table `LIST` says which scan each surface uses. It needs `brew install jpeg-turbo libavif`.
- A photo only says how much lighter or darker each spot is than the surface as a whole. The colour itself comes from the building, so one plaster serves every house. Large light and dark patches are mostly taken out, because they show that a picture repeats.
- How many metres a picture covers is in `src/scene.wgsl` and `src/scene/`, at each `tx(...)`. It should be near the real size of the scan.
- The seams of the metal roofs are drawn onto a photo of plain sheet metal; there was no free scan of such a roof. The joints of the ashlar are drawn too, between stones cut out of the photo, because its own are too faint to be seen from the street.
- `src/materials.ts` loads the photos once the game runs. Until then, or if they cannot be loaded, the painted surfaces of `src/texgen.wgsl` are shown. `?photos=0` keeps those, to compare.
- `src/compress.wgsl` packs the photos on the graphics card (BC7 and BC5), so 2048 x 2048 pixels take about as much memory as 1024 x 1024 unpacked. Cards without these formats, mostly phones, get 1024 x 1024.

## Picture quality

Press `Q` in the game to switch. The choice is kept in the account.

| Setting | Finished picture | Drawn each frame |
|---|---|---|
| **Automatic** (start value) | up to 1.5 pixels per page pixel | 0.8 to 1.5, adapts to the speed |
| **Sharp** | every screen pixel, up to 2 per page pixel | 1 to 2, adapts to the speed |
| **Fast** | 1 | 0.8 |

When fewer pixels are drawn than shown, the `grow` step in `src/post.wgsl` collects the missing ones from earlier frames.

## Finding what is slow

In the browser console:

- `game.R.prof` gives milliseconds per drawing step. Steps overlap on Apple chips, so do not add them up.
- `game.R.count` gives triangles per step.
- `game.R.skip = new Set(['refl'])` leaves a step or a model out. The time saved is its real cost. Steps: `pre` (needs `main` off too), `main`, `refl`, `shadow`, `ao`, `aoBlur`, `bounce`, `bounceSoft`, `bloom`, `final`, `rain`, `flare`, `hidden` (then everything behind buildings is drawn too).
- Models are picked one by one each frame (`choose` in `src/render/passes.ts`), one draw call per model and detail level. Squares of 44 m that stand fully behind buildings are left out; the answer comes a few frames late, so they have a margin of 5 m.

A Mac in Low Power Mode draws several times slower. Compare old and new versions back to back.

## Public site

Production is https://rigadrive.com, on Cloudflare. To update it after "Releasing a batch" in `CLAUDE.md`, from a clean checkout of the newest `main`:

    npm run release live

### Versions

Every release to production has a version, with one sentence in English and Latvian that says what is new. Players read the list in the account menu, "What is new". `changelog.json` holds it, the newest first, and the version in `package.json` is always that of its first entry.

`npm run release live` makes the version by itself. Claude Code on this computer reads the commits since the last release, chooses the number (`minor` for something new, `patch` for a release that only repairs) and writes the sentence. It goes to `main` through its own pull request, which the command merges, and then the release goes on. So write in commit messages what changes for players. `npm run version:auto` shows what it would write and changes nothing; it uses your Claude account, and the commits are all it sees.

This needs Claude Code signed in on the command line, once: `claude auth login`. Without that, the command stops at the start and shows the commits. Whoever releases then gives the version along, and the rest goes on by itself:

    npm run release live -- minor "Trams run on the real lines of Riga." "Pa īstajām Rīgas līnijām kursē tramvaji."

To write it yourself, for example for a new chapter (`major`), do so in the branch that is merged last; the release then takes yours:

    npm run version:new -- minor "Trams run on the real lines of Riga." "Pa īstajām Rīgas līnijām kursē tramvaji."

If the newest version has not been released yet, write one sentence for both and add `--replace`. Write for players: what they see or can do, not how it is made. Commit the three files that it changes.

No release goes out without its sentence: if Claude cannot write it, the command stops before anything is built. When the site serves the new version, it makes the release on GitHub with the same number (such as the tag `v1.6.0`) and sentence. If only that last step fails, the site is already right: run `npm run version:publish` from the same checkout. It makes every release that GitHub does not have, old ones too.

The versions up to 1.7.0 were written down afterwards, from the lists of releases at Netlify and Cloudflare; `commit` says what each was built from. Newer ones need no `commit`: their tag says it. `tools/changelog.mjs` does all this, `src/changelog.ts` shows the list, and `npm run check` tests it.

### Netlify, the old address

https://riga-drive.netlify.app (site id `c3028076-82a2-4072-889e-dbbf9b3d845a`) sends its start page to https://rigadrive.com, for now with a temporary redirect (302). **Do not deploy `dist/` there: that removes the redirect.** The other files stay, for games that were open before. The redirect is a file `_redirects` that exists only in that deploy, because Cloudflare would read it as well and send players round in circles:

    /            https://rigadrive.com/  302!
    /index.html  https://rigadrive.com/  302!

To send players back to Netlify, publish the deploy before it again, on the "Deploys" page of the site.

The speedometer sits above the corner because Netlify's free plan showed a badge there.

### Cloudflare

Cloudflare does not charge for downloads. There are two environments:

| Address | What it is for |
|---|---|
| Production: https://rigadrive.com | For players. From the newest `main` only |
| Staging: https://riga-drive-test.riga-block.workers.dev | For trying things out, from any branch. Hidden from search engines |

    npm run release test    staging
    npm run release live    production

Each builds the city and the site, brings the database up to date, uploads everything and checks that the address serves what was built. `live` refuses to run with changes that are not committed, or if the checkout is not the newest `main`. A file over Cloudflare's limit of 25 MiB stops the release. Sign in once before the first release: `npx -y -p node@22 -p wrangler@4.177.0 wrangler login`.

To go back to the release before, city included (use the name `riga-drive-test` for staging):

    npx -y -p node@22 -p wrangler@4.177.0 wrangler rollback --name riga-drive --message "why"

The database stays as it is then, so every migration has to leave the release before working.

The domain is registered at Namecheap, and its nameservers are Cloudflare's. `wrangler.jsonc` attaches it to production. Two settings are only in the Cloudflare dashboard, under `rigadrive.com`: "Always Use HTTPS" (browsers offer WebGPU on https only) and a redirect rule from `www` to `rigadrive.com`.

To look at the site as Cloudflare serves it, locally, run `npm run cloudflare` and start `riga-cloudflare` from `.claude/launch.json`. The settings are in `wrangler.jsonc`.

## Accounts

Players sign in with Google before the game starts, and have their settings on every computer. `src/main.ts` waits for `entry` in `src/account.ts`, which shows the way in on the loading page. The game starts without it only where signing in is not possible at all: with `npm run dev` and `npm run preview`, and in an environment that does not have its secrets yet. The files of the game and the city are still public, so this keeps out visitors, not somebody who takes the code apart. `worker/` runs on Cloudflare and answers `/api/`; everything else is still files, which cost nothing.

| Address | What it does |
|---|---|
| `GET /api/me` | Whether one can sign in here, who is signed in, their name, address and settings, and how far they have come. Asked once per visit |
| `PUT /api/settings` | Saves the settings that are named |
| `POST /api/stats` | Adds seconds, metres by car (`metres`) and on foot (`walked`) to today and to the session, and answers with the distances, see "Player stats" |
| `DELETE /api/me` | Deletes the player and everything known about them |
| `/api/auth/…` | Signing in and out, by [Better Auth](https://better-auth.com) |

- Whoever saves or deletes says for which player, in the header `X-Player`. A tab that was open before somebody else signed in is refused, and then shows who is playing.
- Of what Better Auth offers, `worker/index.ts` lets through only what the game uses.
- Staging and production have a database each (Cloudflare D1, kept in the EU): `riga-drive-test` and `riga-drive`. The tables are in `migrations/`.
- `src/settings.ts` holds the choices in the browser, and `src/account.ts` takes them to the server and back. A choice that has not reached the server yet wins over what the server says. The time and weather that the player has set by hand are one setting, `light`; an address with `?time=`, `?weather=`, `?mood=` or `?live=` goes before what is saved. To add a setting that follows the player: `src/settings.ts` and the list in `worker/settings.ts`. The other choices are `chase`, `quality`, `sound`, `camera` and `stats`: numbers, kept with `kept` in `src/game/settings.ts`. Whatever follows the player to a phone needs a place in the menu or a button there, because a phone has no keys. The headlights are not kept: they follow the light at each start.
- From Google only the full name, the address and the account number are kept. The name is renewed at each sign-in; who has not signed in since names are kept has an empty name in the database, and the account menu then shows the address alone. `public/privacy.html` says so to players, and also that Cloudflare Web Analytics, switched on in the dashboard for rigadrive.com, counts visits: change it when anything more is stored or measured. `npm run check` fails if a picture or key from Google is kept.

### Switching it on

Without its three secrets an environment lets everybody play and shows no account button. **So production needs them before the release that should ask for a sign-in.** For each environment once:

1. In the [Google Cloud console](https://console.cloud.google.com/auth/clients) make a client of the type "Web application". Use one for staging and another for production. Redirect address: for production `https://rigadrive.com/api/auth/callback/google`, for staging `https://riga-drive-test.riga-block.workers.dev/api/auth/callback/google`. On the consent screen, name `https://rigadrive.com/privacy` as the privacy page and publish the app; until then only test users can sign in.
2. Release to it once, so that it exists with its database.
3. Give it the secrets. Each command asks for the value; for production write `--env live`:

       npx -y -p node@22 -p wrangler@4.177.0 wrangler secret put GOOGLE_CLIENT_ID --env ""
       npx -y -p node@22 -p wrangler@4.177.0 wrangler secret put GOOGLE_CLIENT_SECRET --env ""
       openssl rand -base64 32 | npx -y -p node@22 -p wrangler@4.177.0 wrangler secret put BETTER_AUTH_SECRET --env ""

A new `BETTER_AUTH_SECRET` signs everybody out. To try it locally, put the three in `.dev.vars`, which is not in git, and add `http://localhost:5250/api/auth/callback/google` to the client for staging.

## Player stats

For signed-in players the database keeps one row for each day (of Riga): visits, seconds played and metres driven, in the table `stats`. Not where somebody drives.

The table `plays` has one row for each session: `started` and `seen` (its last report) in seconds since 1970, `seconds` played, and the metres `driven` and `walked`. A session ends after half an hour without a report, so loading the page again goes on with it. The totals of a player are the sums of their rows; nothing else keeps them. Riding a bicycle counts as time played, but not as kilometres. The game shows this session over the speed, and the totals in the account menu. The admin pages show driving only, from `stats`. All sessions of a player:

    select datetime("started", 'unixepoch') "began", "seconds" / 60 "minutes", "driven" / 1000.0 "km by car", "walked" / 1000.0 "km on foot"
    from "plays" where "userId" = '…' order by "started" desc

- `src/played.ts` counts while something moves and for a minute after, and `src/account.ts` sends it every minute and when the page is left.
- `worker/stats.ts` cuts down what cannot be true: more time than has passed, or speeds no car reaches. The numbers still come from the browser, so do not give prizes for them. After half an hour without a report it is a new visit and a new session.
- Deleting an account deletes them. `public/privacy.html` says what is kept: change it when that changes.

### Admin pages

`admin/` is a Worker of its own that only reads the database. The game has no way into it.

| Address | Database |
|---|---|
| Production: https://admin.rigadrive.com | `riga-drive` |
| Staging: https://riga-drive-admin-test.riga-block.workers.dev | `riga-drive-test` |

Cloudflare Access asks for a login before anything reaches it, and `admin/access.ts` checks the signed pass of Access once more, so without the setup below nobody gets in. The list of players shows their full names and email addresses.

The tab "Players" has the numbers. The tab "Assets" has a card for every vehicle, bicycle, animal, tree and person of the game, which can be turned, with all its variations and what is known about it.

- `tools/cloudflare-assets.mjs` takes the models from the built city (this worktree's, or else that of the main checkout) and writes them to `admin/page/assets/`, which is not in git. `npm run admin` and `npm run release:admin` do this first.
- `admin/assets/catalogue.ts` makes the cards from those models and from the lists of the game itself. A new car, tree, bird or person appears by itself; a new kind of variation needs a line there. `npm run check` tries every variation.
- `admin/assets/studio.ts` draws them with the shaders of the game, on an empty floor. It needs WebGPU.

The commands:

    npm run admin                 the pages with made-up players, at http://localhost:5670
    npm run release:admin test    staging, after `npm run release test`, which makes the table
    npm run release:admin live    production, after `npm run release live`

Setting it up, for each environment once:

1. Release it. It answers "No entry" to everybody.
2. In the Cloudflare dashboard, under Zero Trust > Access > Applications, add a self-hosted application for the whole address, without a path. Its policy: Allow, with the email addresses of those who may see it. Never "Everyone".
3. Give the Worker the name of the team (`TEAM` in `https://TEAM.cloudflareaccess.com`) and the "Application Audience (AUD) Tag" of the application. For production write `--env live`:

       npx -y -p node@22 -p wrangler@4.177.0 wrangler secret put ACCESS_TEAM -c admin/wrangler.jsonc --env ""
       npx -y -p node@22 -p wrangler@4.177.0 wrangler secret put ACCESS_AUD -c admin/wrangler.jsonc --env ""
