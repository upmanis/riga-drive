// Downloads what the street signs need and data/osm.json lacks: shops, offices, tourism, crafts, advertising and address points. Data © OpenStreetMap contributors, ODbL 1.0.
import { writeFileSync } from 'node:fs';
const bbox = '56.9472,24.1040,56.9615,24.1225', keys = ['shop', 'office', 'tourism', 'craft', 'advertising', 'amenity', 'healthcare', 'leisure', 'addr:housenumber', 'entrance']; // same window as tools/fetch-osm.mjs
const q = `[out:json][timeout:90];(${keys.map(k => `node["${k}"](${bbox});` + (['entrance', 'addr:housenumber'].includes(k) ? '' : `way["${k}"](${bbox});`)).join('')});out tags center qt;`;
const DROP = /^(contact:|phone|email|website|url|fax|operator:|opening_hours|image|wikidata|wikipedia|wikimedia|source|note|description|check_date|survey|payment:|diet:|internet|brand:|ref|mapillary|name:(?!lv)|old_name|start_date|drive_through|toilets|wheelchair|capacity|fixme|created_by|currency)/; // only what a sign can show is kept
for (const h of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter']) {
  try {
    const r = await fetch(h, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'osm-city-builder/0.1' } }); if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json(); if (!j.elements?.length) throw new Error('empty: ' + j.remark);
    const seen = new Set(), l = j.elements.filter(e => !seen.has(e.type + e.id) && seen.add(e.type + e.id)).map(e => ({ type: e.type, id: e.id, lat: e.lat ?? e.center.lat, lon: e.lon ?? e.center.lon, tags: Object.fromEntries(Object.entries(e.tags).filter(([k]) => !DROP.test(k))) })).sort((a, b) => a.id - b.id);
    for (const { tags: t } of l) if (['notary', 'lawyer'].includes(t.office)) for (const k of Object.keys(t)) if (/name|operator/.test(k)) delete t[k]; // these are private people: their signs only say what they do
    writeFileSync(new URL('../data/osm-signs.json', import.meta.url), JSON.stringify({ osm_base: j.osm3s?.timestamp_osm_base, elements: l }).replaceAll('},{"type"', '},\n{"type"')); console.log(h, l.length, 'elements', j.osm3s?.timestamp_osm_base); process.exit(0);
  } catch (e) { console.error(h, e.message); }
}
process.exit(1);
