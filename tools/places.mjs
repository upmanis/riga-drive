// The part of the world that is built, as one map. Coordinates: metres east (x) and south (z) of lat/lon (the Freedom Monument).
// The map can be any set of whole tiles: `boxes` lists them as [x, z, width, height] in metres; x0..h is the window around all of them. Each box has its own
// sheet of heights in data/terrain.bin, in the same order. The first box is the city; its corner and all others lie on the same 256 m grid.
const BOXES = [
  [-1496, -1084, 3328, 3328],
  [-1752, 2244, 768, 1536], // Vienības gatve
  [-2264, 3012, 512, 768], // Kārļa Ulmaņa gatve, from here to the interchange
  [-2776, 2500, 512, 1024],
  [-4824, 2244, 2048, 768],
  [-5848, 2244, 1024, 768],
  [-6616, 1732, 768, 1280], // the interchange with the road to the airport
  [-7384, 2244, 768, 1280],
  [-9176, 1732, 1792, 3584], // the airport, with the whole runway
];
const LO = [0, 1].map(k => Math.min(...BOXES.map(b => b[k])));
const HI = [0, 1].map(k => Math.max(...BOXES.map(b => b[k] + b[k + 2])));
export const PLACE = { osm: 'osm.json', out: 'city.pack', lat: 56.9515, lon: 24.1133, boxes: BOXES, x0: LO[0], z0: LO[1], w: HI[0] - LO[0], h: HI[1] - LO[1], monument: [-1.2, 4.2] };
/** Areas with their own details. A description of a house front is written in metres from its area's lat/lon; x0..h is the area in those metres. */
export const AREAS = {
  alberta: { lat: 56.95975, lon: 24.1085, x0: -240, z0: -160, w: 480, h: 320, treeScale: .5 /* street trees here are clipped to about 6 m in the photos */, street: 'Alberta iela' }
};
export const scale = p => [111320 * Math.cos(p.lat * Math.PI / 180), 111132]; // metres per degree east, north
/** Turns metres of an area into metres of the map. */
export const toMap = (a, P = PLACE) => { const [ax, az] = scale(a), [px, pz] = scale(P); return ([x, z]) => [(a.lon + x / ax - P.lon) * px, -(a.lat - z / az - P.lat) * pz]; };
/** The area a point of the map lies in, if any. */
export const areaAt = (x, z) => { for (const a of Object.values(AREAS)) { a.o ??= toMap(a)([0, 0]); const u = x - a.o[0], v = z - a.o[1]; if (u > a.x0 && u < a.x0 + a.w && v > a.z0 && v < a.z0 + a.h) return a; } };
