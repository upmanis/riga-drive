// Step 3: what the map knows about the ground of the strip, as lines and outlines in metres, exactly as the city build reads it. Usage: node map.mjs out.json
import { readFileSync, writeFileSync } from 'node:fs';
import { AIRFIELD } from '../../airfield.mjs';
import { CAR, mergeOsm, readOsm } from '../../osm.mjs';
import { PLACE } from '../../places.mjs';
import { roadW } from '../../roads-width.mjs';

const { Wy, areas, roads, pts } = readOsm(mergeOsm(JSON.parse(readFileSync(new URL('../../../data/osm.json', import.meta.url))).elements));
const boxes = PLACE.boxes.slice(1);
const near = l => boxes.some(([x, z, w, h]) => l.some(p => p[0] > x - 60 && p[0] < x + w + 60 && p[1] > z - 60 && p[1] < z + h + 60));
const loose = t => /unpaved|gravel|ground|dirt|compacted|sand|earth/.test(t.surface || '') || (t.highway === 'track' && !/asphalt|concrete|paved/.test(t.surface || ''));
const lines = [];
for (const w of roads) {
  const t = w.tags;
  const p = pts(w);
  if (p.length < 2 || !near(p)) continue;
  const car = CAR.has(t.highway);
  const walk = /footway|path|pedestrian|cycleway|steps/.test(t.highway || '');
  if (!car && !walk && t.highway !== 'track') continue;
  const up = !!((t.bridge && t.bridge !== 'no') || t.tunnel);
  const kind = car ? (t.highway === 'service' ? 'service' : /^(trunk|primary)/.test(t.highway) ? 'main' : 'street') : walk ? 'walk' : 'track';
  const side = t.footway === 'sidewalk';
  const width = car ? roadW(t) : t.highway === 'track' ? 3 : +t.width || (t.highway === 'pedestrian' ? 5 : t.footway === 'crossing' ? 0 : 2.6);
  lines.push({ kind, side, up, width, loose: loose(t), surface: t.surface ?? null, p });
}
for (const w of Wy.values()) {
  const p = pts(w);
  if (/^(tram|rail)$/.test(w.tags.railway || '') && p.length > 1 && near(p)) lines.push({ kind: 'rail', side: false, up: !!w.tags.bridge || !!w.tags.tunnel, width: 3.6, loose: true, surface: null, p });
}
const outlines = [];
for (const a of areas) {
  if (!near(a.rings[0])) continue;
  const t = a.tags;
  let kind;
  if (t.building && t.building !== 'no') kind = t.building === 'roof' ? 'roof' : 'building';
  else if (t.natural === 'water') kind = 'water';
  else if (t.amenity === 'parking' && t.parking !== 'underground') kind = 'parking';
  else if (/grass|flowerbed|meadow/.test(t.landuse || '') || /grassland|scrub|shrubbery/.test(t.natural || '')) kind = 'grass';
  else if (t.natural === 'wood' || t.landuse === 'forest') kind = 'wood';
  else if (t.leisure === 'park' || t.leisure === 'garden') kind = 'park';
  else if (t.highway === 'pedestrian' || t.highway === 'footway' || t['area:highway']) kind = 'square';
  if (kind) outlines.push({ kind, loose: loose(t), rings: a.rings });
}
for (const p of AIRFIELD.zone) outlines.push({ kind: 'airfield', rings: p });
writeFileSync(process.argv[2], JSON.stringify({ lines, outlines }));
console.log(lines.length, 'lines', outlines.length, 'outlines');
