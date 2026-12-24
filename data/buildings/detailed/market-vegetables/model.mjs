// Vegetable pavilion of Riga Central Market. Shape and measures: market-meat/hall.mjs. Photographs from the air show the two skylights of the north-east side near the square; those of the other side are a guess.
import { pavilion } from '../market-meat/hall.mjs';
const SPEC = { o: [51.14, 851.47], d: [.4989, .8667], portals: [36.6, 36.6], skylights: [[16, 20.4, 52, 56.4], [54, 59.5]], masts: [[.7, .9, 2.4]], start: .71 };
export default { id: 87570096, replaces: 'building', build: ({ mesh, ground, lo }) => { const { lights, walls, shells } = pavilion({ mesh, ground, lo, ...SPEC }); return { lights, walls, shells }; } };
