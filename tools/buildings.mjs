// Reads the building records in data/buildings/*.json. The format is in docs/building-format.md.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
const DIR = new URL('../data/buildings/', import.meta.url);
const ROOFS = new URL('../data/roofs/', import.meta.url);
/** Gives the records the measured shape of their roofs, see tools/roof-planes.mjs. */
function addRoofs(records) {
  if (!existsSync(ROOFS)) return records;
  for (const f of readdirSync(ROOFS).filter(f => f.endsWith('.json')).sort()) {
    for (const [id, planes] of Object.entries(JSON.parse(readFileSync(new URL(f, ROOFS))))) {
      if (!records[id]) throw new Error(`data/roofs/${f} has a roof for ${id}, which has no record`);
      records[id].planes = planes;
    }
  }
  return records;
}
/** All records, by OpenStreetMap id. */
export function loadBuildings() { const out = {}; if (existsSync(DIR)) for (const f of readdirSync(DIR).filter(f => f.endsWith('.json')).sort()) for (const [id, r] of Object.entries(JSON.parse(readFileSync(new URL(f, DIR))))) { if (out[id]) throw new Error(`Building ${id} is described twice (${f})`); out[id] = r; } return addRoofs(out); }
