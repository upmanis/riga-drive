// Gastronomy pavilion of Riga Central Market. Shape and measures: market-meat/hall.mjs. Photographs from the air show the skylights of the north-east side near the square; those of the other side are a guess.
import { pavilion } from '../market-meat/hall.mjs';
const SPEC = { o: [95.09, 824.39], d: [.554, .8325], portals: [36.4, 36.4], skylights: [[14, 17.4, 20.8, 50, 53.4, 56.8], [46, 50.4, 54.8, 59.2]], masts: [[-.8, 1, 1.8], [1, 72.4, 2.2]], start: .53 };
export default { id: 87570101, replaces: 'building', build: ({ mesh, ground, lo }) => { const { lights, walls, shells } = pavilion({ mesh, ground, lo, ...SPEC }); return { lights, walls, shells }; } };
