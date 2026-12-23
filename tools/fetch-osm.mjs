// Downloads the raw OpenStreetMap extract for the map. Data © OpenStreetMap contributors, ODbL 1.0.
import { writeFileSync } from 'node:fs';
const bbox = '56.9472,24.1040,56.9615,24.1225'; // the window in tools/places.mjs plus about 20 m
const q = `[out:json][timeout:90];(way(${bbox});relation[building](${bbox});relation["building:part"](${bbox});relation[natural](${bbox});relation[leisure](${bbox});relation[landuse](${bbox});node[natural=tree](${bbox});node[highway](${bbox});node[historic](${bbox});node[amenity](${bbox}););out body;>;out skel qt;`;
const CONTACT = /^contact:|(^|:)(phone|mobile|fax|email|website|url|ssid)(:|$)/, VALUE = /[\w.+-]+@[\w-]+\.\w|\+371[\s\d]{8}|(instagram|facebook)\.com/i;
/** Drops phone numbers, e-mail and web addresses and social media links: the city does not use them, and the repository is public. */
export function mapTags(tags) { return Object.fromEntries(Object.entries(tags).filter(([k, v]) => !CONTACT.test(k) && !VALUE.test(v))); }
if (process.argv[1]?.endsWith('fetch-osm.mjs')) {
const hosts = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
for (const h of hosts) {
  try {
    const r = await fetch(h, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'osm-city-builder/0.1' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const t = await r.text(); const j = JSON.parse(t); if (!j.elements?.length) throw new Error('empty: ' + j.remark);
    for (const e of j.elements) if (e.tags) e.tags = mapTags(e.tags);
    const small = JSON.stringify(j);
    writeFileSync(new URL('../data/osm.json', import.meta.url), small);
    console.log(h, j.elements.length, 'elements', (small.length / 1e6).toFixed(1), 'MB', j.osm3s?.timestamp_osm_base); process.exit(0);
  } catch (e) { console.error(h, e.message); }
}
process.exit(1);
}
