// Landmarks modelled by hand, one file each. A landmark is { id, build }: the OpenStreetMap id of its building, and
// build(mesh, { ground, put, rings }) -> { lights, shells, walls, circles }. Coordinates are metres of the map (x east, z south), heights are above the road;
// the pavement lies at `ground`. put(kind, x, y, z, yaw, ...) sets a shared model. rings: the outline from the map, first the outer one.
// A landmark may also have foot: the colour of the wall between the pavement and lower ground around it.
// lights: [[x, y, z, warmth]]; shells: the simple version seen from far away, [{ r?, y0, y1, top, wall, roof, point? }]; walls: colliders besides the outline, [[p, q, kind?]]; circles: round colliders [[x, z, radius]].
import { nativityCathedral } from './nativity-cathedral.mjs'; import { artMuseum } from './art-museum.mjs'; import { artAcademy } from './art-academy.mjs'; import { powderTower } from './powder-tower.mjs'; import { catHouse } from './cat-house.mjs';
export const LANDMARKS = [nativityCathedral, artMuseum, artAcademy, powderTower, catHouse].filter(l => l.build); // without a model the building kit draws the house
