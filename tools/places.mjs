// The part of the world that is built, as one map. Coordinates: metres east (x) and south (z) of lat/lon (the Freedom Monument).
export const PLACE = { osm: 'osm.json', out: 'city.pack', lat: 56.9515, lon: 24.1133, x0: -536, z0: -1084, w: 1064, h: 1544, monument: [-1.2, 4.2], hill: [-178, -45, 24, 6.5] };
/** Areas with their own details. A description of a house front is written in metres from its area's lat/lon; x0..h is the area in those metres. */
export const AREAS = {
  alberta: { lat: 56.95975, lon: 24.1085, x0: -240, z0: -160, w: 480, h: 320, treeScale: .5 /* street trees here are clipped to about 6 m in the photos */, street: 'Alberta iela' }
};
export const scale = p => [111320 * Math.cos(p.lat * Math.PI / 180), 111132]; // metres per degree east, north
/** Turns metres of an area into metres of the map. */
export const toMap = (a, P = PLACE) => { const [ax, az] = scale(a), [px, pz] = scale(P); return ([x, z]) => [(a.lon + x / ax - P.lon) * px, -(a.lat - z / az - P.lat) * pz]; };
/** The area a point of the map lies in, if any. */
export const areaAt = (x, z) => { for (const a of Object.values(AREAS)) { a.o ??= toMap(a)([0, 0]); const u = x - a.o[0], v = z - a.o[1]; if (u > a.x0 && u < a.x0 + a.w && v > a.z0 && v < a.z0 + a.h) return a; } };
