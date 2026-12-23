// Downloads the raw OpenStreetMap extract for the block. Data © OpenStreetMap contributors, ODbL 1.0.
import { writeFileSync } from 'node:fs';
const bbox = '56.9474,24.1045,56.9556,24.1216';
const q = `[out:json][timeout:90];(way(${bbox});relation[building](${bbox});relation["building:part"](${bbox});relation[natural](${bbox});relation[leisure](${bbox});relation[landuse](${bbox});node[natural=tree](${bbox});node[highway](${bbox});node[historic](${bbox});node[amenity](${bbox}););out body;>;out skel qt;`;
const hosts = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
for (const h of hosts) {
  try {
    const r = await fetch(h, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'osm-city-builder/0.1' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const t = await r.text(); const j = JSON.parse(t);
    if (!j.elements?.length) throw new Error('empty: ' + j.remark);
    writeFileSync(new URL('../data/osm.json', import.meta.url), t);
    console.log(h, j.elements.length, 'elements', (t.length / 1e6).toFixed(1), 'MB', j.osm3s?.timestamp_osm_base); process.exit(0);
  } catch (e) { console.error(h, e.message); }
}
process.exit(1);
