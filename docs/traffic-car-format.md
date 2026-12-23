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
- Body limit 30,000 triangles, wheel 5,000. Aim for about 15,000 and 3,000. Nothing lower than 0.1 m.

## Surfaces

Every surface takes an entry of `MAT`. Lamps light up by themselves in the game: `head` and `drl` (white, front), `tail`, `brake`, `amber`, `reverse`, `sign(colour)`. `lens` is the unlit clear housing. `glass` is dark tinted, and nothing behind it is visible, so no interior is needed. Paint comes from `MAT.paint(hex('#rrggbb'))`; the colour is the one seen in sunlight in the game, and the preview shows it darker.

- Corners counter-clockwise seen from outside. A wrong side shows pink in the preview and is invisible in the game.
- Wheel arches must be real openings: leave the body surface out around the wheel, and add a dark liner behind it.
- Panel gaps, door handles, mirrors, wipers and grille bars are geometry. Set thin dark strips 2 to 3 mm above the surface; two surfaces in the same place flicker.
- Number plates: `plate(m, id, [0, y, z], 1)` in front and `-1` behind.
- No maker's badges, names or logos anywhere. The one exception is the lettering of the Bolt taxi, which `BRANDS=0` leaves off.

## Checking

    node tools/traffic/preview.mjs <id> /path/out.png            six views and the checks above
    node tools/traffic/preview.mjs <id> /path/out.png front34    one large view
    node tools/traffic/preview.mjs <id> /path/out.png 0.5,0.1,4,0.6,0.7,2.0   close-up: yaw, pitch, distance, point looked at

Views use a yaw of 0 for the front and 3.14 for the rear.
