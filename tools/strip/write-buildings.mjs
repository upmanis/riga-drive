// Writes the records of the buildings along the strip to the airport: data/buildings/vienibas.json, ulmana-*.json, airport.json and the measured roofs
// in data/roofs/strip.json.
// Usage: node tools/strip/write-buildings.mjs outlines.json measured.json roofs.json (from outlines.mjs and measure-buildings.py)
// Heights and roofs are measured; style, material and colour are guesses from use, size, height, shape and neighbourhood, the same for the same house
// every time.
import { readFileSync, writeFileSync } from 'node:fs';
import { rng } from '../geom.mjs';
import { KNOWN, NO_SHAPE, TERMINAL } from './known-buildings.mjs';

const read = f => JSON.parse(readFileSync(f, 'utf8'));
const [outlines, measured, roofs] = process.argv.slice(2).map(read);
for (const id of NO_SHAPE) delete roofs[id];
const DATA = new URL('../../data/', import.meta.url);
const r1 = v => Math.round(v * 10) / 10;
const C = l => l.split(' ').map(c => '#' + c);

const SHEET = C('c9ccca b4b8b8 d4d3cc a7adb0 8f979b 6f787c c9c2ae a9b3a8 9fb0bd d9d9d4');
const BRIGHT = C('4a5257 2f4a72 6d3a34 3f5a4a 5a5f62 8a6a2e 34638a 7a2f2c');
const OLD_HALL = { brick: C('8b5a45 9a6a52 a89c8c b5a996'), plaster: C('b8b2a2 a9a497 c4b99c 9f9c92'), panel: C('b0afa8 a3a39c bdb9ac') };
const VILLA = {
  plaster: C('d9cfb8 e2d9c4 cfc3a4 d8c9a0 c9c6bb d6c2a6 c7b8a2 dcd8cc c8b48c b8bcae cfa98a'),
  brick: C('c8c2b4 bdb6a6 9a6650 8e5a46 b08a6c'),
  wood: C('a8895a 8d8a72 7f8f86 b59a62 9c6a4a 8a6a4c 6f7a6a'),
};
const TILES = C('8a4a38 7a4032 94583f 5a4038 4a4644');
const TIN = C('5f6467 6b4038 4d5a50 74797a 4a4d50 7a5a48');
const ETERNIT = C('7d7f7c 8a8a85 6f726f');
/** how high a house without any measurement is: [roof edge, roof above it, shape] */
const GUESS = {
  greenhouse: [2, 0.8, 'gabled'],
  roof: [4.6, 0, 'flat'],
  hangar: [7, 3, 'gabled'],
  warehouse: [9.5, 0, 'flat'],
  industrial: [7.5, 0, 'flat'],
  retail: [6.5, 0, 'flat'],
  office: [10.8, 0, 'flat'],
  hotel: [13.5, 0, 'flat'],
  apartments: [14.6, 0, 'flat'],
  hospital: [10.5, 0, 'flat'],
  parking: [9, 0, 'flat'],
  school: [10.8, 0, 'flat'],
};

/** Width and length of the narrowest box around an outline. */
function size(r) {
  let best = [1e9, 1e9];
  r.forEach((p, i) => {
    const q = r[(i + 1) % r.length];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (l < 1) return;
    const [ex, ez] = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
    const u = r.map(c => c[0] * ex + c[1] * ez);
    const v = r.map(c => c[1] * ex - c[0] * ez);
    const [a, b] = [Math.max(...u) - Math.min(...u), Math.max(...v) - Math.min(...v)];
    if (a * b < best[0] * best[1]) best = a < b ? [a, b] : [b, a];
  });
  return best;
}

/** The measurement to trust: { r, from }, or nothing. */
function measurement(b, m) {
  const ok = r => r && r.top > 1.9 && r.eave > 1.4 && r.eave < 45;
  // a pole or a tree over a hut
  if (b.area < 45 && !(m.model_cover >= 0.85) && !(parseFloat(b.tags['building:levels']) > 2) && !KNOWN[b.id] && (m.scan ?? m.high)?.eave > 6)
    return undefined;
  if (m.model_cover >= 0.85 && ok(m.model)) return { r: m.model, from: 'the 3D model of the city of Riga', model: 1 };
  if (m.scan_cover >= 0.6 && ok(m.scan)) return { r: m.scan, from: 'the laser scan of 2016' };
  if (m.high_cover >= 0.6 && m.scan_ground < 0.35 && ok(m.high) && m.high.miss < 1.2 && m.high.eave < 13)
    return { r: m.high, from: 'the laser scan of 2016', rough: 1 };
}

/**
 * A small house whose roof fits no simple shape was measured as flat at the middle height of that roof. It gets a hipped roof with the same middle
 * height and top.
 */
function pitch(r, area) {
  if (r.kind !== 'flat' || r.miss < 0.55 || area > 450 || r.top - r.eave < 0.8 || r.top - r.eave > 4) return r;
  const eave = Math.max(2.4, r.eave - (r.top - r.eave) * 0.6);
  return { ...r, eave, roof: r.top - eave, kind: 'hipped', worked: 1 };
}

const TOWN = new Set(['vienibas']);
const SMALL = /^(garage|garages|shed|kiosk|service|toilets|hut|carport|guardhouse|farm_auxiliary|barn|storage_tank|bunker|ruins)$/;
const HOME = /^(house|detached|semidetached_house|semi|terrace|cabin|bungalow|static_caravan|farm)$/;
const BLOCK = /^(apartments|residential|dormitory)$/;
const WORK = /^(industrial|warehouse|manufacture|storage|hall|sports_hall|sports_centre|stable)$/;
const TRADE = /^(retail|commercial|supermarket)$/;

/** On the land of the airport, where nobody lives. */
const airside = ({ rings: [[[x, z]]] }) => x > -8900 && x < -7600 && z > 2300 && z < 3650;

/** What kind of house it is. h: { eave, roof, levels, w, l, area, fresh }. */
function choose(b, h, R) {
  const use = b.tags.building;
  const { eave, roof, w, l, area, fresh } = h;
  const town = TOWN.has(b.district);
  const pick = list => list[(R() * list.length) | 0];
  const flat = roof < 0.7;
  if (/church|chapel|cathedral/.test(use) || b.tags.amenity === 'place_of_worship') return { style: 'church' };
  if (use === 'greenhouse') return { style: 'greenhouse' };
  if (use === 'hangar') return { style: 'hangar', wall: pick(SHEET.slice(0, 5)) };
  if (use === 'garages' && area > 60 && eave < 5)
    return {
      style: 'hall',
      ground: 'gates',
      material: pick(['brick', 'panel', 'plaster']),
      wall: pick(OLD_HALL.panel),
      trim: pick(C('6b4038 4d5a50 5f6467 6a5a44')),
    };
  if (area < 45 || (SMALL.test(use) && area < 700 && eave < 6.5)) {
    const gates = /garage|carport/.test(use) || (use !== 'kiosk' && area > 24 && area < 60 && R() < 0.35);
    return { style: 'utility', ground: gates ? 'gates' : 'windows' };
  }
  const villa = () => {
    const wooden = R() < (town ? 0.42 : 0.14) && !fresh && !(flat && area > 60);
    if (wooden && town) return { style: 'wooden' };
    const t = R();
    const material = wooden || (t < 0.14 && !fresh) ? 'wood' : t < 0.36 && !fresh ? 'brick' : 'plaster';
    return {
      style: 'villa',
      material,
      wall: fresh ? pick(C('dedcd4 d0cfc9 8a8d8c c9c0ae 55595b')) : pick(VILLA[material]),
      base: R() < 0.5 ? pick(C('8a857b 9a9488 77736b')) : undefined,
    };
  };
  const hall = (ground, extra) => {
    const old = !fresh && R() < (town ? 0.7 : 0.4) && !TRADE.test(use);
    const material = old ? pick(['brick', 'plaster', 'panel', 'panel']) : pick(['sheet', 'cladding', 'cladding']);
    return {
      style: 'hall',
      ground,
      material,
      wall: pick(old ? OLD_HALL[material] : SHEET),
      trim: old ? '#8d8b84' : pick(BRIGHT),
      cornice: old || R() < 0.45 ? 'none' : 'band',
      windows: old || R() < 0.4 ? { shape: 'ribbon' } : undefined,
      ...extra,
    };
  };
  if (HOME.test(use)) return eave > 9.5 ? { style: 'interwar' } : villa();
  if (use === 'office') return { style: !flat && eave < 13 ? 'interwar' : R() < 0.5 ? 'glass' : 'modern' };
  if (use === 'hotel') return { style: 'modern', ground: 'windows' };
  if (/hospital|school|kindergarten|university|public|clinic/.test(use)) {
    if (!flat && eave < 15) return { style: pick(['eclectic', 'interwar', 'interwar']), ornament: 'none', ground: 'windows' };
    return fresh ? { style: 'modern', ground: 'windows' } : { style: 'soviet', ground: 'windows' };
  }
  if (BLOCK.test(use) || (eave > 8 && (area >= 240 || eave > 10.5) && w < 19 && !WORK.test(use) && !TRADE.test(use) && area < 2500)) {
    if (area < 260 && eave < 7.5) return villa();
    if (fresh) return { style: 'modern', ground: 'windows' };
    if (flat) return eave > 25 && R() < 0.3 ? { style: 'modern', ground: 'windows' } : { style: 'soviet', ground: 'windows' };
    if (eave < 9.5 && town) return { style: pick(['wooden', 'wooden', 'interwar', 'eclectic']), ground: 'windows' };
    return {
      style: town ? pick(['eclectic', 'interwar', 'stalinist', 'eclectic', 'jugendstil']) : pick(['interwar', 'stalinist', 'soviet']),
      ground: 'windows',
    };
  }
  if (TRADE.test(use)) {
    if (area < 300 && !flat) return villa();
    if (use === 'commercial' && area > 5000) return hall('gates');
    if (!flat && w < 24) return { style: 'interwar', ornament: 'none', ground: 'windows' };
    if (use === 'commercial' && eave > 9 && w < 26) return { style: pick(['modern', 'glass']) };
    return hall('shops', { windows: { glazed: 0.5 + ((R() * 5) | 0) / 10 } });
  }
  if (WORK.test(use)) {
    if (eave > 9 && w < 20) return { style: 'soviet', material: pick(['brick', 'panel']), ground: 'windows' };
    return area < 130 ? { style: 'utility', ground: 'gates' } : hall('gates');
  }
  // only `yes`: the shape and the place have to tell
  if (h.airside && area < 800) return area < 90 && eave < 5 ? { style: 'utility', ground: 'windows' } : hall(R() < 0.6 ? 'gates' : 'windows');
  if (area > 800 || (w > 17 && area > 420)) return hall(R() < 0.75 ? 'gates' : 'shops');
  if (area > 330 && flat && eave < 7.5) return hall(R() < 0.6 ? 'gates' : 'windows');
  if (area < 62 && eave < 4.2) return { style: 'utility', ground: R() < 0.3 ? 'gates' : 'windows' };
  if (area > 330 && eave > 6) return { style: flat ? 'soviet' : pick(town ? ['wooden', 'eclectic', 'interwar'] : ['interwar', 'soviet']), ground: 'windows' };
  if (l > 3.2 * w && flat && eave < 4.5) return { style: 'utility', ground: 'gates' };
  return villa();
}

/** The direction of the side with the big doors or the glass: hangars to the apron, shops to the nearest main road, stores to their yard. */
function frontOf(b, style, ground) {
  if (!b.sides.length) return 0; // round
  const long = Math.max(...b.sides.map(s => s.l));
  const sides = b.sides.filter(s => s.l > long * 0.4);
  const near = f => sides.map(s => [f(s), s]).sort((p, q) => p[0] - q[0])[0];
  const road = s => Math.min(s.d[2], s.d[1] + 25, s.d[0] + 60);
  if (style === 'hangar') {
    const [d, s] = near(s => s.air);
    if (d < 130) return s.deg;
  }
  if (ground === 'gates') {
    const [d, s] = near(s => s.d[0]);
    if (d < 60) return s.deg;
  }
  const [d, s] = near(road);
  return d < 200 ? s.deg : sides.sort((p, q) => q.l - p.l)[0].deg;
}

const out = {};
const planes = {};
const stats = {};
for (const b of outlines) {
  if (TERMINAL.has(b.id)) continue;
  const m = measured[b.id];
  const R = rng((b.id * 31 + 7) % 2147483629);
  for (let i = 0; i < 3; i++) R();
  const { building: use } = b.tags;
  const known = KNOWN[b.id] ?? {};
  const [w, l] = size(b.rings[0]);
  const area = b.area;
  const got = known.eave ? undefined : measurement(b, m);
  const fresh = !(m.model_cover >= 0.5) && m.scan_cover < 0.3 && m.scan_ground > 0.35;
  const tagged = parseFloat(b.tags['building:levels']) || undefined;
  let eave;
  let roof;
  let shape;
  let note;
  if (got && !/hall|hangar/.test(known.style) && !SMALL.test(use) && !WORK.test(use) && !roofs[b.id]) {
    got.r = got.r.parts
      ? { ...got.r, parts: got.r.parts.map(p => pitch({ ...p, top: Math.min(got.r.top, p.eave + p.miss * 2) }, p.area)) }
      : pitch(got.r, area);
  }
  if (got) {
    [eave, roof, shape] = [got.r.eave, got.r.roof, got.r.kind];
    note = shape === 'flat' ? `Height and flat roof measured in ${got.from}` : `Eaves, ridge and roof shape measured in ${got.from}`;
    if (got.r.worked) note = `Height of the roof and its top measured in ${got.from}, where the slopes start is worked out from them`;
    if (got.rough) note += ', roughly';
  } else {
    const home = HOME.test(use) || (use === 'yes' && area >= 45 && area < 330);
    const [e, r, s] = known.eave
      ? [known.eave, 0, 'flat']
      : tagged && !GUESS[use]?.[1]
        ? [tagged * 3 + 0.4, home ? 2.6 : 0, home ? 'gabled' : 'flat']
        : area < 45 || SMALL.test(use)
          ? [2.6, area < 45 ? 0.7 : 0, area < 45 ? 'gabled' : 'flat']
          : home
            ? [area > 90 ? 4.6 : 3, 2.8, 'gabled']
            : (GUESS[use] ?? (area > 5000 ? [10.5, 0, 'flat'] : area > 800 ? [7.5, 0, 'flat'] : [5, 0, 'flat']));
    [eave, roof, shape] = [e, r, s];
    if (use === 'roof' && area < 60) eave = 2.8;
    if (use === 'hangar' && area > 1500) [eave, roof] = [10, 4];
    const how = known.why ?? (tagged ? 'height from the number of floors on the map' : 'height is a guess from its use and size');
    note = `Not in the 3D model of the city nor covered by the laser scan of 2016: ${how}`;
  }
  eave = Math.max(2.1, eave);
  if (roof > Math.max(2.5, w * 0.95)) roof = Math.max(2.5, w * 0.95); // steeper than any house: a tree or a mast was measured
  if (got) roof = Math.min(roof, Math.max(0, got.r.top - eave));
  if (roof < 0.3) roof = 0;
  if (!roof) shape = 'flat';
  const across = shape === 'gabled-across';
  const rec = {};
  const label = [
    b.tags['addr:street'] && `${b.tags['addr:street']} ${b.tags['addr:housenumber'] ?? ''}`.trim(),
    b.tags.name && (b.tags['addr:street'] ? `(${b.tags.name})` : b.tags.name),
  ]
    .filter(Boolean)
    .join(' ');
  if (label) rec.label = label;
  const { eave: _, why: __, levels, parts: set, ...own } = known;
  const look = { ...(use === 'roof' ? { style: 'utility' } : choose(b, { eave, roof, w, l, area, fresh, airside: airside(b) }, R)), ...own };
  if (/^(glass|modern)$/.test(look.style)) look.ground ??= 'windows';
  const hall = /^(hall|hangar|greenhouse)$/.test(look.style);
  Object.assign(rec, { style: look.style });
  if (levels) rec.levels = levels;
  else if (hall && look.ground === 'shops' && !(tagged > 1 && area < 2500)) rec.levels = 1; // a closed wall above the glass
  rec.eave_m = r1(use === 'roof' ? Math.min(12, Math.max(2.4, eave)) : eave);
  rec.roof_m = r1(use === 'roof' ? 0 : roof);
  const metal = roof && !hall;
  const t = R();
  const material = !roof
    ? 'bitumen'
    : hall
      ? 'metal'
      : look.style === 'utility'
        ? t < 0.5
          ? 'slate'
          : 'metal'
        : t < 0.36
          ? 'tile'
          : t < 0.76
            ? 'metal'
            : 'slate';
  rec.roof = { shape: across ? (hall ? 'gabled' : 'hipped') : shape, material };
  if (look.style === 'utility' || (look.style === 'villa' && !roof)) rec.roof.chimneys = 0;
  if (metal && /villa|utility|wooden/.test(look.style))
    rec.roof.colour = ((l, v) => l[(v * l.length) | 0])({ tile: TILES, metal: TIN, slate: ETERNIT }[material], R());
  if (roof && hall) rec.roof.colour = look.style === 'greenhouse' ? '#bfc9c5' : ['#8d9294', '#a4a8a8', '#777c7e', '#6a6f72', '#9a9c98'][(R() * 5) | 0];
  if (shape === 'skillion' && got) rec.roof.slope = Math.round(got.r.slope);
  if (across && hall) rec.roof.slope = Math.round(b.sides.find(s => s.l === Math.min(...b.sides.map(q => q.l))).deg);
  // its measured roof, or its parts
  if (set) rec.parts = set;
  const own3d = roofs[b.id];
  const parts = got?.r.parts;
  if (own3d && got?.model && m.edge > 2 && !hall && !parts && use !== 'roof' && !(got.r.miss < 0.12 && b.rings[0].length === 4)) {
    rec.eave_m = r1(m.edge);
    rec.roof.dormers = 0; // its own are in the shape
    planes[b.id] = own3d;
  } else if (parts && use !== 'roof' && look.style !== 'greenhouse' && parts.every(p => p.eave > 1.9 && p.eave < 45)) {
    const face = b.sides.length ? frontOf(b, look.style, look.ground) : 0;
    const [fx, fz] = [Math.cos((face * Math.PI) / 180), Math.sin((face * Math.PI) / 180)];
    const ahead = p => Math.max(...p.outline.map(c => c[0] * fx + c[1] * fz)) - (p.area < area * 0.12 ? 1000 : 0);
    rec.parts = [...parts]
      .sort((p, q) => ahead(q) - ahead(p))
      .map(p => {
        const q = { outline: p.outline };
        if (p.holes.length) q.holes = p.holes;
        q.eave_m = r1(Math.max(2.1, p.eave));
        q.roof_m = p.roof < 0.3 ? 0 : r1(Math.min(p.roof, 12));
        q.shape = !q.roof_m ? 'flat' : p.kind === 'gabled-across' ? 'hipped' : p.kind;
        if (q.shape === 'skillion') q.slope = Math.round(p.slope);
        return q;
      });
    [rec.eave_m, rec.roof_m, rec.roof] = [
      rec.parts[0].eave_m,
      rec.parts[0].roof_m,
      {
        ...rec.roof,
        shape: rec.parts[0].shape,
        material:
          hall || !rec.parts.some(p => p.roof_m) ? (rec.parts.some(p => p.roof_m) ? 'metal' : 'bitumen') : material === 'bitumen' ? 'metal' : material,
      },
    ];
    if (rec.parts[0].slope !== undefined) rec.roof.slope = rec.parts[0].slope;
    note = `Heights of its parts measured in ${got.from}`;
  } else if (got && got.r.miss > 1.2) note += '; parts of different height, shown as one';
  if (/hospital|school|kindergarten|university|hotel|public/.test(use) && !hall) rec.balconies = { count: 0 };
  for (const k of ['wall', 'trim', 'base', 'material', 'windows', 'cornice', 'ground', 'ornament']) if (look[k] !== undefined) rec[k] = look[k];
  if (hall && look.style !== 'greenhouse') rec.front = frontOf(b, look.style, look.ground);
  Object.assign(rec, { source: 'typical', confidence: got ? 0.3 : 0.15, notes: `${note}; the look is a guess` });
  const file = b.district === 'left-bank' ? 'vienibas' : b.district; // the file of the left bank stays as it is
  (out[file] ??= {})[b.id] = rec;
  const s = (stats[file] ??= {});
  s[rec.style] = (s[rec.style] ?? 0) + 1;
  s.measured = (s.measured ?? 0) + !!got;
}
const lines = o =>
  `{\n${Object.keys(o)
    .sort((a, b) => a - b)
    .map(k => `"${k}": ${JSON.stringify(o[k])}`)
    .join(',\n')}\n}\n`;
for (const d in out) writeFileSync(new URL(`buildings/${d}.json`, DATA), lines(out[d]));
writeFileSync(new URL('roofs/strip.json', DATA), lines(planes));
console.log(stats, Object.keys(planes).length, 'roofs in their measured shape');
