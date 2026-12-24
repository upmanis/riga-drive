// Downloads what the street signs need and data/osm.json lacks: shops, offices, tourism, crafts, advertising and address points. Data © OpenStreetMap contributors, ODbL 1.0.
import { writeFileSync } from 'node:fs'; import { bbox } from './fetch-osm.mjs'; // the same window
const keys = ['shop', 'office', 'tourism', 'craft', 'advertising', 'amenity', 'healthcare', 'leisure', 'addr:housenumber', 'entrance'];
const q = `[out:json][timeout:180];(${keys.map(k => `node["${k}"](${bbox});` + (['entrance', 'addr:housenumber'].includes(k) ? '' : `way["${k}"](${bbox});`)).join('')});out tags center qt;`;
const KEEP = new Set(['name', 'name:lv', 'level', 'shop', 'office', 'amenity', 'tourism', 'craft', 'leisure', 'healthcare', 'advertising', 'entrance', 'addr:housenumber', 'addr:street']); // only what the signs use: no phone numbers, web or e-mail addresses
/** Drops everything else, and the names of sworn notaries and advocates who work alone: they are private people, so their signs only say what they do. */
export function signTags(tags) { const t = Object.fromEntries(Object.entries(tags).filter(([k]) => KEEP.has(k))), m = /zv[eē]rin[aā]t[sa] (advok|not[aā]r)/i.exec(`${t.name || ''} ${t['name:lv'] || ''}`); if (m) t.office = /^n/i.test(m[1]) ? 'notary' : 'lawyer'; if (['notary', 'lawyer'].includes(t.office)) { delete t.name; delete t['name:lv']; } return t; }
if (process.argv[1]?.endsWith('fetch-signs.mjs')) {
for (let n = 0; n < 7; n++) { if (n) await new Promise(f => setTimeout(f, 7500 * 2 ** n));
for (const h of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter']) {
  try {
    const r = await fetch(h, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'osm-city-builder/0.1' } }); if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json(); if (!j.elements?.length || /error|timed out/i.test(j.remark || '')) throw new Error('empty or incomplete: ' + j.remark);
    const seen = new Set(), l = j.elements.filter(e => !seen.has(e.type + e.id) && seen.add(e.type + e.id)).map(e => ({ type: e.type, id: e.id, lat: e.lat ?? e.center.lat, lon: e.lon ?? e.center.lon, tags: signTags(e.tags) })).sort((a, b) => a.id - b.id);
    writeFileSync(new URL('../data/osm-signs.json', import.meta.url), JSON.stringify({ osm_base: j.osm3s?.timestamp_osm_base, elements: l }).replaceAll('},{"type"', '},\n{"type"')); console.log(h, l.length, 'elements', j.osm3s?.timestamp_osm_base); process.exit(0);
  } catch (e) { console.error(h, e.message, e.cause?.code ?? ''); }
} }
process.exit(1);
}
