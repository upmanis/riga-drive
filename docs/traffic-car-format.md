# Format of a traffic car

One car is one file, `tools/traffic/<id>.mjs`, that exports:

    export const SPEC = { id, name, length, width, height, front, rear, axle, track, wheelR, mass };
    export function body()  // Mesh: everything except the wheels
    export function wheel() // Mesh: one wheel, used four times

Import only from `./kit.mjs`. No downloaded models, textures or packages; the shape is written in code.

## Axes and sizes

Metres, real size. x = the car's left (+x), y = up, z = forwards (+z). The origin is on the road, midway between the axles.

- `axle`: half the wheelbase; the axles are at z = +axle and z = -axle.
- `front`, `rear`: distance from the origin to the front and rear bumper, both positive; `front + rear = length`.
- `width`: without mirrors. `height`: without a roof sign. `track`: distance between the wheel centres. `mass`: kg.
- Wheel: centred on its axle, axle along x, outer face towards +x. Build it with `lathe` around y and pass it through `wheelFrom`.
- Body limit 30,000 triangles, wheel 5,000. Aim for about 15,000 and 3,000. Nothing lower than 0.1 m. Only three cars have more:
  the Porsche, the best car of the game, about 36,000 in the body, the G 63 about 32,000, and the Kairos V12 with its open engine at most 40,000.
- Other wheels behind than in front, or brake callipers that do not turn with the wheel (the Porsche, the G 63, the Kairos): `back: { track, wheelR }` in SPEC, and `PARTS` names the models: `trw_` front wheel, `trb_` rear wheel,
  `trk_` front brake calliper, which steers but does not turn. The rear callipers are part of the body. The game reads the same sizes from `back` in
  `src/vehicles.ts`; which models a car has is in `src/axles.ts`.
- A cabin of its own in place of the plain seats and dashboard: `furnish(mesh, cabin)` in the cabin given to `openDoors`, see `porsche-cabin.mjs`.

## Surfaces

Every surface takes an entry of `MAT`. Lamps light up by themselves in the game: `head` and `drl` (white, front), `tail`, `brake`, `amber`, `reverse`, `sign(colour)`. `lens` is the unlit clear housing. `glass` is dark tinted in `body()`; in `doors()` give the result of `openDoors` to `clearCabin` in `clear.mjs`, which makes the windows clear and furnishes the back. Nothing but the cabin may lie behind a pane, or pass `cut: true`. Paint comes from `MAT.paint(hex('#rrggbb'))`; the colour is the one seen in sunlight in the game, and the preview shows it darker.

- Corners counter-clockwise seen from outside. A wrong side shows pink in the preview and is invisible in the game.
- Wheel arches must be real openings: leave the body surface out around the wheel, and add a dark liner behind it.
- No dark lines between panels (doors, bonnet, tailgate, bumpers): they look drawn on, and the owner of the game does not want them.
- Door handles, mirrors, wipers and grille bars are geometry. Set thin dark strips 2 to 3 mm above the surface; two surfaces in the same place flicker.
- Number plates: `plate(m, id, [0, y, z], 1)` in front and `-1` behind.
- Makers' emblems and names come only from `tools/traffic/badges.mjs`, in our own drawing, where the real car has them, front and back.
  An emblem that only one car carries may be drawn in the file of that car, like the crest in `porsche911.mjs`.
  They are trademarks of their owners; `BRANDS=0` leaves them off, like the lettering of the Bolt taxi.

## Checking

    node tools/traffic/preview.mjs <id> /path/out.png            six views and the checks above
    node tools/traffic/preview.mjs <id> /path/out.png front34    one large view
    node tools/traffic/preview.mjs <id> /path/out.png 0.5,0.1,4,0.6,0.7,2.0   close-up: yaw, pitch, distance, point looked at

Views use a yaw of 0 for the front and 3.14 for the rear.

## Front doors

Both front doors open when somebody gets in or out. A car that has them also exports:

    export const DOORS = { outline, window, mirror, hinge, min, paint, cabin, more };  // see openDoors() in tools/traffic/doors.mjs
    export const doors = () => openDoors(body(), DOORS);

`openDoors` cuts both doors out of the finished `body()`, which stays as it is, and gives them an edge, an inner side, glass and a door frame; the rest of the body gets a cabin. The game shows these three models only while a door moves, so with the doors shut they must look exactly like `body()`.

- `outline` follows the middle of the gap that is drawn on the body, and the edge of the window frame above it.
- `hinge` is [x, z] of the left door's upright axis, near the front edge of the door and just inside the skin.
- The driver sits on the left. A person in the seat has their hips at `door` in `src/vehicles.ts`: [_, z, height above the road].

        node tools/traffic/preview.mjs <id> out.png 2.2,.15,6,.6,.8,.3 --open=1.1      both doors open by 1.1 radians
        node tools/traffic/preview.mjs <id> out.png 2.2,.15,6,.6,.8,.3 --open=0        shut: compare with the same view without --open
