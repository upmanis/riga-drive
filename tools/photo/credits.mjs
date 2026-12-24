// Collects the credits for the photos named in data/buildings/detailed/alberta-*/front.json into data/facades/alberta-credits.json.
// Usage: node tools/photo/credits.mjs <path to meta.json>
// Facts come from meta.json only; where a description says something else, that is listed under `problems`.
// The licence address is worked out from the licence name, as meta.json does not hold one.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const metaPath = process.argv[2];
if (!metaPath) { console.error('usage: node credits.mjs <path to meta.json>'); process.exit(1); }
const dir = new URL('../../data/buildings/detailed/', import.meta.url);
const out = new URL('../../data/facades/alberta-credits.json', import.meta.url);

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const plain = s => String(s ?? '').replace(/<[^>]*>/g, ' ')
  .replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, h, d, n) => h ? String.fromCodePoint(parseInt(h, 16)) : d ? String.fromCodePoint(+d) : ENT[n] ?? all)
  .replace(/\s+/g, ' ').trim();
const decode = s => { try { return decodeURIComponent(s); } catch { return s; } };
const titleKey = s => plain(s).replace(/_/g, ' ').replace(/^File:\s*/i, '').normalize('NFC');
const pageKey = s => titleKey(decode(String(s ?? '').replace(/^.*\/wiki\//, '')));
const natural = (a, b) => a.localeCompare(b, 'en', { numeric: true });

/** Address of an open licence, or null when the licence is not one we accept as open (NC, ND, unknown). */
function licenceUrl(name) {
  const cc = /^CC (BY|BY-SA) (\d\.\d)(?: ([a-z]{2}))?$/i.exec(name);
  if (cc) return `https://creativecommons.org/licenses/${cc[1].toLowerCase()}/${cc[2]}/${cc[3] ? cc[3].toLowerCase() + '/' : ''}`;
  if (/^CC0( 1\.0)?$/i.test(name)) return 'https://creativecommons.org/publicdomain/zero/1.0/';
  if (/^(public domain|PDM?( 1\.0)?)$/i.test(name)) return 'https://creativecommons.org/publicdomain/mark/1.0/';
  return null;
}

const meta = JSON.parse(readFileSync(metaPath, 'utf8')), byTitle = new Map();
for (const [id, m] of Object.entries(meta)) byTitle.set(titleKey(m.title), id);

const used = new Map(), problems = [], houses = [];
for (const file of readdirSync(dir).filter(n => n.startsWith('alberta-')).sort(natural).map(n => n + '/front.json')) {
  let d;
  try { d = JSON.parse(readFileSync(new URL(file, dir), 'utf8')); }
  catch (e) { problems.push({ file, problem: 'description cannot be read', detail: e.message }); continue; }
  const house = d.no ?? file.replace('/front.json', '');
  houses.push(house);
  if (!Array.isArray(d.source) || !d.source.length) { problems.push({ file, house, problem: 'no photos in source list' }); continue; }
  for (const s of d.source) {
    const photo = typeof s === 'string' ? s : s?.photo ?? s?.title ?? '';
    const id = byTitle.get(titleKey(photo)) ?? (s?.page ? byTitle.get(pageKey(s.page)) : undefined);
    if (!id) { problems.push({ file, house, photo, problem: 'photo not in meta.json' }); continue; }
    const m = meta[id];
    const differs = (field, said, truth, same) => { if (!same) problems.push({ file, house, id, photo, problem: `${field} differs from meta.json`, description: said ?? null, meta: truth ?? null }); };
    differs('title', photo, m.title, titleKey(photo) === titleKey(m.title));
    differs('author', s.author, plain(m.by), plain(s.author) === plain(m.by));
    differs('licence', s.licence, m.lic, plain(s.licence) === plain(m.lic));
    differs('page', s.page, m.page, !!s.page && /^https:\/\/commons\.wikimedia\.org\/wiki\//.test(s.page) && pageKey(s.page) === pageKey(m.page));
    if (!used.has(id)) used.set(id, new Set());
    used.get(id).add(house);
  }
}

const photos = [...used].map(([id, h]) => {
  const m = meta[id], licence = plain(m.lic);
  return { id, title: m.title, author: plain(m.by), licence, licence_url: licenceUrl(licence), page: m.page, houses: [...h].sort(natural) };
}).sort((a, b) => natural(a.houses[0], b.houses[0]) || natural(a.title, b.title));
for (const p of photos) {
  if (!p.author) problems.push({ id: p.id, photo: p.title, problem: 'author missing in meta.json' });
  if (!p.licence) problems.push({ id: p.id, photo: p.title, problem: 'licence missing in meta.json' });
  else if (!p.licence_url) problems.push({ id: p.id, photo: p.title, problem: 'licence not recognised as open', meta: p.licence });
}

writeFileSync(out, JSON.stringify({ photos, problems }, null, 1) + '\n');
const count = {}; for (const p of photos) count[p.licence || '(none)'] = (count[p.licence || '(none)'] ?? 0) + 1;
console.log(`${houses.length} houses (${houses.join(', ')}), ${photos.length} photos, ${problems.length} problems`);
console.log(count);
for (const p of problems) console.log(JSON.stringify(p));
