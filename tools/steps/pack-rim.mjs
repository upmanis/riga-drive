// The file with what lies outside the map.
import { packRim } from '../world-files.mjs';
export function run({ geom, insts, names }, get) { const all = {}; for (const f of insts) for (const [k, l] of Object.entries(get(f))) (all[k] ||= []).push(...l); const { file, max } = packRim({ mesh: get(geom), insts: all, names }); return { parts: { file }, meta: { max } }; }
