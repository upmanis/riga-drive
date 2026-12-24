// Dairy pavilion of Riga Central Market, the one with the chimney. Shape and measures: market-meat/hall.mjs. The skylights of the south-west side are a guess after the other side.
import { pavilion } from '../market-meat/hall.mjs';
const SPEC = { o: [139.47, 792.39], d: [.6013, .799], portals: [36.8, 36.8], chimney: [-14.5, 4.2], skylights: [[12, 15.4, 18.8, 22.2, 48, 51.4], [10.5, 14, 17.5, 21, 24.5, 28, 31.5, 35]], masts: [[.6, .8, 2.2], [1.2, 72.6, 2.4]], start: .31 };
export default { id: 87570068, replaces: 'building', build: ({ mesh, ground, lo }) => { const { lights, walls, shells } = pavilion({ mesh, ground, lo, ...SPEC }); return { lights, walls, shells }; } };
