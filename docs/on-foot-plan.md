# Plan: walking, and taking over any car

Branch `on-foot`. To be built by several agents, merged to `main` and released.

## What the player gets

- `E` when the car stands still: step out by the driver's door. The car stays where it is.
- Walk with `W A S D` or arrows, run with `Shift`. The camera follows; dragging looks around.
- `E` beside **any car** takes it:
  - **with a driver** (traffic): you pull the driver out; they stumble, fall, get up and run off; you get in and drive.
  - **parked** (1,276 in the city) or left by you: you just get in.
- All seven models drive differently: E36, Octavia, Corolla, Bolt estate, XC60, Model 3, Sprinter.
- The round map shows the car you left. Keyboard, touch and gamepad; English and Latvian.

Limits: a car must be standing or nearly so (below 1.5 m/s). Step in front of one and it brakes for you. Bicycles came later: `README.md`, "Bicycles". Only front doors open, and only for the player. People walking by do not walk round an open door. Nobody on foot can be run over as the player yet.

## Main idea

- **One driven car.** There is a single `Car` object with full tyre physics. Taking another vehicle gives it another *profile* and place. So `Crowd`, `Traffic` and `Sound` keep their reference to it. `car.on` says whether somebody sits in it; when false, everybody ignores it.
- **Every other car is a traffic `Vehicle`.** Those can already stand, be hit, slide, be driven around and be drawn. Leaving a car makes it a `Vehicle` without a driver. Taking one turns it into the `Car`.
- **`focus`** is where the player is, on foot or driving. The city loads and fills around it.

## Parts

### Profiles: `src/vehicles.ts` (new), `src/car.ts`

One row per model; `Car` has no numbers of its own. A row holds: size and axles; mass, turning inertia, centre of mass; torque by revs, gears, shift points, front/rear drive; brakes; tyre grip on asphalt, setts and grass, stiffness, slide calming; steering lock and rate; air and rolling resistance; springs, dive and lean; collision hull; doors; camera distances; engine sound.

The E36 row holds **exactly today's numbers**, including two rounded ones that do not follow from its track (2.85 for the side slope, 1.42 for the roll). Sizes hidden elsewhere move to the row too: wheel places and hull in `crowd.ts`, bonnet and roof in `loose.ts`, the 2.6 m wall search in `Car.collide`, the length in `World.fits`. A van needs larger ones. Sizes and weights of the others come from their `SPEC`. Character to tune towards:

| Model | Drive | Character |
|---|---|---|
| E36 | as today | as today |
| Octavia, 1,400 kg | front, 6 gears | calm, runs wide at the limit |
| Corolla, 1,350 kg | front, stepless | light, slow, easy |
| Bolt estate, 1,430 kg | front, stepless | as Corolla, a little lazier |
| XC60, 1,900 kg | all wheels, 8 gears | heavy, sure grip, leans |
| Model 3, 1,750 kg | rear, one gear | instant push, flat, strongest grip |
| Sprinter, 2,300 kg | rear, 6 gears | slow, tall, long braking, big turning circle |

### Traffic: `src/traffic.ts`

- `focus` for `place`, `behind`, the pull in `extend`, sight checks and distances in `decide`, and `step` for fallen couriers (`behind` measures from `focus` itself); the car for `player`, `touches`, `parked`, `crash`, braking.
- Vehicles without a driver: never `decide`, `rejoin` or `place`; they slide when hit and stop. They stay when cars are switched off (`V`) and freeze, picture included, unless `stream.ready` holds around them: heights near a missing tile are wrong, not empty.
- A taken traffic car is replaced by one out of sight, so the streets stay full.
- At most 6 left cars besides the E36; the oldest one out of sight and over 80 m away disappears.

### Parked cars: `src/parked.ts` (new), `src/world.ts`

Built like `loose.ts`: knows the parked cars of each loaded tile. Taking one hides its instance (`R.move` with a zero matrix) and removes its eight wall pieces, found by position. It stays gone when the tile is loaded again.

### People: `src/crowd.ts`, `src/body.ts`

- Place 0 of the 256 is the player, places 1 to 7 are thrown-out drivers, the rest the crowd. So people walk around the player and drivers brake for them without extra code. Place 0 is `here` only on foot, or traffic would stop for nobody, and starts `fresh` each time. The walker is also pushed gently out of people.
- `Crowd.solid` moves to `World.solid`.
- New poses beside `pose()`: sitting, holding the handle, reaching in, pulling, being pulled out, getting in.
- From the moment of letting go, the driver uses what exists: falling body, lying, getting up, running away. Speeds are kept low enough not to injure.

### Takeover: `src/takeover.ts` (new)

| Seconds | Player | Door | Driver |
|---|---|---|---|
| up to 1.2 | walks to the end of the driver's door | | car is held still |
| 0.5 | takes the handle, pulls | swings open | sits at the wheel |
| 0.35 | steps into the doorway, reaches in | open | |
| 0.7 | pulls, steps back | open | dragged out, bent, arms up |
| then | lets go, turns to the car | open | thrown 2 m/s away from the car: stumbles, falls, gets up, runs |
| 0.6 | gets in | open | |
| 0.34 | sits | falls shut | |

About 3.5 s in all. A car without a driver leaves out the driver's rows. Getting out is the same backwards: the door opens, the player steps out, round the end of the door, and shuts it. The door opens as wide as there is room (0.65 to 1.1 radians); with no room on the left, the other front door is used and the player climbs across. If a takeover is broken off, the door falls shut by itself.

### Walking: `src/walker.ts` (new)

120 steps a second; 1.5 m/s, running 4.5 m/s; direction relative to the camera. Each step: move, out of vehicles, then out of walls and posts, so no car pushes you through a wall. Water and the map edge stop you.

### Player: `src/player.ts` (new), `src/main.ts`

State `drive`, `foot` or `busy` (in a takeover), key `E`, focus, foot camera (near, far, eyes) with a 0.6 s glide. Leaving needs a speed below 1 m/s and a free place, tried at both doors, the corners, behind and in front. `R` on foot and a jump on the map seat you in the last car first, so you are never stranded. That is a camera cut, not a glide. `E` does nothing while a jump or the ground is still loading. On foot the car's knocks do not shake the camera, and the camera does not swing round while you walk towards it.

### Drawing: `src/renderer.ts`, `src/scene.wgsl`, `src/rain.wgsl`, `src/common.wgsl`

- The E36 keeps its own model, places 1 to 6 and `F.car`, driven or left. Other cars, driven or left, are drawn as traffic, with room for 7 more (35 matrices) and for the doors of 4 (8 more; `dynPrev` 446 to 489).
- New `focus: vec4f` at the end of `Frame` for the blood area, the splash guess and the height of distant ground, which use `F.car` today.
- Through the eyes, the player's body is left out of the picture but keeps its shadow (`people.ts`).
- Blood stains on paint only while driving the E36.

### Screen, map, sound: `index.html`, `language.ts`, `touch.ts`, `minimap.ts`, `audio.ts`, `engine.ts`

Hints "Get in" and "Take this car", key list per mode, one new touch button, handbrake button runs on foot; gamepad Y and A. Car marker on both maps. On foot no engine, tyre or wind noise, and rain sounds as outside. Engines: straight six (as now), four cylinders, diesel, electric hum.

## Who builds what

First the shared interfaces, by one hand. Then, at the same time, each agent only in its own files:

| Agent | Files |
|---|---|
| Vehicles | `vehicles.ts`, `car.ts` |
| Traffic | `traffic.ts`, `parked.ts`, `world.ts`, `loose.ts` |
| People | `crowd.ts`, `body.ts`, `people.ts` |
| Screen and sound | `index.html`, `language.ts`, `touch.ts`, `minimap.ts`, `audio.ts`, `engine.ts` |
| Lead | `player.ts`, `walker.ts`, `takeover.ts`, `main.ts`, renderer and shaders, joining it all |

Decided after review, because the parts depend on it:

- A car without a driver has a life of its own: it only slides, stops and stands. It takes no part in giving way, never gets a lane, shows no lamps, and is kept in `traffic.left`, which `V` and `?traffic=0` do not touch.
- The limit of 6 left cars besides the E36 is hard: if none is out of sight, the furthest one goes.
- A thrown-out driver does not touch the car they came from until clear of it, and takes no injury from the fall.
- `Car.take` clears all motion and sets the safe place, so `R` never leads back to where the last car stood.
- The wall pieces of a parked car may lie in two tiles; they are looked for again whenever a tile is added.

## Checks

- **The E36 drives as before**: `?traffic=0&people=0`, loop paused, everything near loaded, all fields of the car set to fixed values; fixed drives match a recording from the old code in `x, z, yaw, vx, vz, w` to the last digit.
- **City as before while driving**: the same with traffic and people on, chance seeded before the game starts, tiles handed over in the order they were asked for (without this the result differs from run to run), `sim` and `frames` taking turns; all cars and people compared.
- **Each model**: 0 to 100 km/h, braking, turning circle, no spinning on its own, no tipping, standing still on a slope.
- **Takeover**: each model, from both sides, in a queue, at a red light, beside a wall; the driver never ends up in a wall or in the car. Take a car, leave it, take it again; take several in a row.
- **Parked cars**: taken one disappears from its place with its walls, also after driving 700 m away and back.
- **On foot**: walls, trees, canal, bridge, map edge, moving cars; a car left in a lane; a 630 m walk and back; `R` and map jump.
- `?people=0`, `?traffic=0`, `V`, rain, night, all cameras, both languages, touch size.
- Frame rate no worse than before. `npm run build` passes, no console errors.

## Risks

| Risk | Answer |
|---|---|
| E36 handling changes | exact comparison |
| An opening door looks different from the closed car | the doors are cut out of the finished body (`tools/traffic/doors.mjs`), compared shut against the plain car |
| Drivers wait forever for a player standing in the road | accepted for now |
| Agents get in each other's way | separate files, interfaces fixed first |
