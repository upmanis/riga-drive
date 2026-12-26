// Lanes, widths, turning lanes and speed limits of the larger streets in the strip to the airport (data/strip-roads.json), put on the streets of data/osm.json.
// The file is by number of the original way of OpenStreetMap; null takes a tag away, "source:width": "typical" marks a width that is a guess and not measured.
// The strip came from Overture Maps, which joins ways: data/strip-pieces.json says which original ways each one holds and at which point each ends
// (tools/strip/match-pieces.py). A street is cut where its lanes change; the first part keeps its number.
import { readFileSync } from 'node:fs';

const read = n => JSON.parse(readFileSync(new URL('../../data/' + n, import.meta.url)));
const ROADS = read('strip-roads.json');
const PIECES = read('strip-pieces.json');
/**
 * Streets that got lost between the city and the strip: 20 m of Vienības gatve, whose city end is a way of its own.
 * On the loop at the airport the road under the new railway station is called a tunnel on the map; it lies level with the ground,
 * so data/strip-roads.json takes that away.
 */
const LOST = [
  {
    type: 'way',
    id: 391001591,
    nodes: [3370017290, 26841285],
    tags: { highway: 'secondary', name: 'Vienības gatve', surface: 'paving_stones', lanes: '4', width: '13.5' },
  },
];

/**
 * Rooms under the raised road at the airport terminal. A road is cut by every house, so these two would close it: here they are roofs,
 * which are not in the way of a street. The model of the terminal stands for them (parts in its model.mjs).
 */
const BELOW_ROAD = new Set([1529650132, 628393739]);

/** The elements of the map with the tags above. Changes nothing outside the strip. */
export function stripRoads(elements) {
  const strip = elements.some(e => e.strip); // not on the maps of other places
  const out = strip ? [...LOST] : [];
  let next = 7e12;
  for (const e of elements) {
    if (e.type === 'way' && BELOW_ROAD.has(e.id)) {
      out.push({ ...e, tags: { ...e.tags, building: 'roof' } });
      continue;
    }
    const pieces = e.type === 'way' && e.strip && e.tags && PIECES[e.id];
    if (!pieces) {
      out.push(e);
      continue;
    }
    const parts = [];
    let from = 0;
    for (const [id, end] of pieces) {
      const to = e.nodes.indexOf(end, from + 1);
      if (to < 0) continue; // the street was drawn anew since
      const tags = { ...e.tags, ...ROADS[id] };
      for (const k in tags) if (tags[k] === null) delete tags[k];
      const last = parts.at(-1);
      if (last && JSON.stringify(last.tags) === JSON.stringify(tags)) last.to = to;
      else parts.push({ from, to, tags });
      from = to;
    }
    if (!parts.length) {
      out.push(e);
      continue;
    }
    parts.at(-1).to = e.nodes.length - 1;
    parts.forEach((p, i) => out.push({ ...e, id: i ? ++next : e.id, nodes: e.nodes.slice(p.from, p.to + 1), tags: p.tags }));
  }
  return out;
}
