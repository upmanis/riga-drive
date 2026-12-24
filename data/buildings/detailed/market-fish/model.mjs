// Fish pavilion of Riga Central Market, the one nearest the river. Shape and measures: market-meat/hall.mjs. The skylights are a guess after the other pavilions.
import { pavilion } from '../market-meat/hall.mjs';
const SPEC = { o: [4.65, 877.7], d: [.4823, .876], portals: [36, 36.4], skylights: [[14, 18.4, 50, 54.4, 58.8], [16, 20.4, 52, 56.4]], masts: [[-.6, .7, 2]], start: .17 };
export default { id: 87570079, replaces: 'building', build: ({ mesh, ground, lo }) => { const { lights, walls, shells } = pavilion({ mesh, ground, lo, ...SPEC }); return { lights, walls, shells }; } };
