// Every asset with all its variations, as cards. What there is comes from the built city (assets.json) and from the lists of the game itself, so that
// a new car, coat or person shows up here by itself. A choice on a card is one variation; the scene is what the studio draws for it.
import { FEATHER, GULL, PIGEON, SIZES, birdMesh } from '../../src/bird-model';
import { calliper, type Axle } from '../../src/axles';
import { FLY } from '../../src/birds';
import { EXTRA, HAIR, INNER, LOOKS, LOWER, ME, SHOE, SKIN, SOLE, UMB, UPPER, bodyMesh, pose, type Look } from '../../src/body';
import { Person } from '../../src/crowd';
import { GUARD_SCALE, POST } from '../../src/guards';
import { show } from '../../src/cycle/afoot';
import { Cycle, PIECES, PROPPED } from '../../src/cycle/cycle';
import type { M4, V3 } from '../../src/math';
import { CLOTH, PLAYER, coloursOf, lookOf } from '../../src/outfit';
import { LOOK } from '../../src/people';
import signs from '../../src/signs.json';
import { BIKES, FLEET, JACKETS, TURBANS, Traffic, Vehicle, dye, rgb, type Spec, type TrafficView } from '../../src/traffic';
import { PROFILES, type Profile } from '../../src/vehicles';
import { hex, soleOf, wardrobe } from '../../src/wardrobe';
import { bytes, colourName, hexOf, shown } from './colours';
import type { Listed } from './library';
import type { Part, Scene } from './scene';

export interface Option {
  name: string;
  value: unknown;
  /** its colour on the screen */ swatch?: string;
  /** where or how often it is seen */ note?: string;
}
export interface Choice {
  key: string;
  name: string;
  options: Option[];
}
export const GROUPS = ['Vehicles', 'Bicycles', 'Animals', 'Trees', 'Humans'] as const;
export type Group = (typeof GROUPS)[number];
export interface Card {
  id: string;
  group: Group;
  name: string;
  about: string;
  facts: [string, string][];
  /** the first option of each is shown at the start */ choices: Choice[];
  /** `of` gives the value chosen for a key */ scene: (of: <T>(key: string) => T) => Scene;
}

const number = (n: number, digits = 0) => n.toLocaleString('en-GB', { maximumFractionDigits: digits }),
  metres = (n: number) => `${number(n, 2)} m`,
  between = (a: number, b: number, unit: string, digits = 2) => `${number(a, digits)}–${number(b, digits)} ${unit}`,
  plain = (name: string, value: unknown = name, note?: string): Option => ({ name, value, note }),
  capital = (s: string) => s[0].toUpperCase() + s.slice(1),
  IDENTITY: M4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const DETAIL = ['Finest', 'Middle', 'Simplest'];

/** colours as options; the value is what the game gives to the model */
const swatches = (l: string[], value: (c: string) => unknown = c => c, notes?: (c: string, times: number) => string | undefined): Option[] =>
  [...new Set(l)].map(c => ({ name: capital(colourName(c)), value: value(c), swatch: c, note: notes?.(c, l.filter(o => o === c).length) }));
/** triangles of a model, for each level of detail */
const triangles = (list: Listed, names: string[], lod = 0) => names.reduce((n, k) => n + (list.meshes[k]?.lods[lod]?.ni ?? 0) / 3, 0);

// ---------- vehicles ----------
const at = (x: number, y: number, z: number, yaw = 0): M4 =>
  new Float32Array([Math.cos(yaw), 0, -Math.sin(yaw), 0, 0, 1, 0, 0, Math.sin(yaw), 0, Math.cos(yaw), 0, x, y, z, 1]);
/** four wheels as in Traffic.models: left before right, front before rear */
const wheels = (axle: number, track: number, r: number, steer: number) =>
  [1, -1].flatMap(z => [1, -1].map(g => at((g * track) / 2, r, z * axle, (z > 0 ? steer : 0) + (g < 0 ? Math.PI : 0))));
/** wheels in front and behind that differ, and the callipers in front: [mesh, matrices] */
const ownWheels = (id: string, axle: number, front: Axle, back: Axle, steer: number): [string, M4[]][] => [
  [`trw_${id}`, wheels(axle, front.track, front.wheelR, steer).slice(0, 2)],
  [`trb_${id}`, wheels(axle, back.track, back.wheelR, 0).slice(2)],
  [`trk_${id}`, [1, -1].map(g => calliper([(g * front.track) / 2, front.wheelR, axle], steer, g))],
];
/** a front door, turned about its hinge as in Traffic.doorsAt */
function door([hx, hz]: number[], side: number, open: number): M4 {
  const S = Math.sin(open * side),
    K = Math.cos(open * side),
    x = side * hx;
  return new Float32Array([K, 0, S, 0, 0, 1, 0, 0, -S, 0, K, 0, x - x * K + hz * S, 0, hz - x * S - hz * K, 1]);
}
/** bits as in TrafficView.lamps */
const LAMPS: Option[] = [
  plain('Off', 16, 'at night the headlights are on by themselves'),
  plain('Headlights', 32),
  plain('Braking', 33),
  plain('Left indicator', 18),
  plain('Right indicator', 20),
  plain('Reversing', 24),
];
const OWN_LAMPS: Option[] = [
  plain('Off', [0, 0, 0]),
  plain('Headlights', [1, 0, 0]),
  plain('Braking', [0, 1, 0]),
  plain('Reversing', [0, 0, 1]),
];
const OPEN = 1.1; /* radians */
const DOORS: Option[] = [plain('Shut', [0, 0]), plain('Left open', [OPEN, 0]), plain('Right open', [0, OPEN]), plain('Both open', [OPEN, OPEN])];
const ENGINES = { six: 'Petrol, six cylinders', four: 'Hybrid, four cylinders', flat: 'Petrol, flat six, two turbochargers', diesel: 'Diesel', electric: 'Electric' };

function driving(p: Profile): [string, string][] {
  let power = 0,
    torque = 0;
  for (let rpm = 100; rpm <= p.limit; rpm += 50) {
    torque = Math.max(torque, p.torque(rpm));
    power = Math.max(power, (p.torque(rpm) * rpm) / 9549);
  }
  const wheels = p.front === 1 ? 'Front wheels' : p.front === 0 ? 'Rear wheels' : `All wheels, ${number(p.front * 100)} % in front`;
  return [
    ['Engine', ENGINES[p.engine]],
    ['Power', `${number(power)} kW (${number(power * 1.36)} hp)`],
    ['Torque', `${number(torque)} N m`],
    ['Gears', p.gears.length === 1 ? 'One' : number(p.gears.length)],
    ['Drive', wheels],
    ['Grip on asphalt, setts, grass', p.grip.map(g => number(g, 2)).join(' · ')],
    ['Brakes', `${number(p.brake / p.body.mass, 1)} m/s²`],
    ['Steering lock', `${number((p.lock * 180) / Math.PI)}°`],
  ];
}

function vehicle(list: Listed, spec: Spec): Card {
  const { id } = spec,
    mine = id === 'e36',
    parked = `pk_${id}`,
    stand = list.paints[parked] ?? {},
    hinge = list.traffic.doors[id]?.hinge,
    seen = FLEET.filter(([k]) => k === id),
    traffic = new Map<string, number>();
  for (const [, c] of seen) traffic.set(c ?? '', (traffic.get(c ?? '') ?? 0) + 1);
  // a parked car without a colour of its own is stored as white
  const known = [...new Set([...traffic.keys(), ...Object.keys(stand).map(c => (c === '#ffffff' ? '' : c))])],
    colours = known.length ? known : [''],
    note = (c: string) =>
      [
        traffic.get(c) && `${traffic.get(c)} in traffic`,
        stand[c || '#ffffff'] && `${number(stand[c || '#ffffff'])} parked`,
      ]
        .filter(Boolean)
        .join(', '),
    lods = list.meshes[parked]?.lods.length ?? 0;
  const back = spec.back,
    whole = back
      ? triangles(list, [`tr_${id}`]) + 2 * triangles(list, [`trw_${id}`, `trb_${id}`, `trk_${id}`])
      : triangles(list, mine ? ['carBody'] : [`tr_${id}`]) + 4 * triangles(list, mine ? ['wheel'] : [`trw_${id}`]);
  const choices: Choice[] = [];
  if (!mine)
    choices.push({
      key: 'paint',
      name: 'Colour',
      options: colours.map(c => (c ? { name: capital(colourName(c)), value: rgb(c), swatch: c, note: note(c) } : plain('As modelled', null, note(c)))),
    });
  if (lods)
    choices.push({
      key: 'model',
      name: 'Model',
      options: [
        plain('Driving', -1, `${number(whole)} triangles`),
        ...Array.from({ length: lods }, (_, k) => plain(`Parked, ${DETAIL[k].toLowerCase()}`, k, `${number(triangles(list, [parked], k))} triangles`)),
      ],
    });
  if (hinge) choices.push({ key: 'doors', name: 'Doors', options: DOORS });
  choices.push(
    { key: 'lamps', name: 'Lamps', options: mine ? OWN_LAMPS : LAMPS },
    { key: 'steer', name: 'Front wheels', options: [plain('Straight', 0), plain('To the left', 0.5), plain('To the right', -0.5)] },
  );
  const p = PROFILES[id];
  return {
    id,
    group: 'Vehicles',
    name: mine ? 'BMW E36' : spec.name,
    about: mine ? 'The car the player starts with' : 'In traffic and parked; can be taken and driven',
    facts: [
      ['Name in the code', id],
      ['Length, width, height', [spec.front + spec.rear, spec.width, spec.height].map(n => number(n, 2)).join(' × ') + ' m'],
      ['Wheelbase', metres(spec.axle * 2)],
      ['Track', back ? `${metres(spec.track)} in front, ${metres(back.track)} behind` : metres(spec.track)],
      ['Wheel', back ? `${number(spec.wheelR * 200)} cm across in front, ${number(back.wheelR * 200)} behind` : `${number(spec.wheelR * 200)} cm across`],
      ['Mass', `${number(spec.mass)} kg`],
      ...(p ? driving(p) : []),
      ['Colours', mine ? 'One, black' : colours.length === 1 && !colours[0] ? 'One, as modelled' : number(colours.length)],
      ['In traffic', mine ? 'Only the player’s' : `${seen.length} of ${FLEET.length} cars`],
      ['Parked in the city', number(list.count[parked] ?? 0)],
      ['Triangles', number(whole)],
    ],
    choices,
    scene: of => {
      const paint = mine ? null : of<number[] | null>('paint'),
        lod = lods ? of<number>('model') : -1;
      if (lod >= 0) return { parts: [{ mesh: parked, lod, mats: [IDENTITY], paint }] };
      const [left, right] = hinge ? of<number[]>('doors') : [0, 0],
        more = { paint, lamps: mine ? 0 : of<number>('lamps'), moves: true },
        body = hinge ? /* as in the game: with a cabin behind clear windows */ `tro_${id}` : mine ? 'carBody' : `tr_${id}`,
        parts: Part[] = [
          { mesh: body, mats: [IDENTITY], ...more },
          ...(back
            ? ownWheels(id, spec.axle, spec, back, of<number>('steer')).map(([mesh, mats]) => ({ mesh, mats, ...more }))
            : [{ mesh: mine ? 'wheel' : `trw_${id}`, mats: wheels(spec.axle, spec.track, spec.wheelR, of<number>('steer')), ...more }]),
        ];
      if (hinge) parts.push({ mesh: `trl_${id}`, mats: [door(hinge, 1, left)], ...more }, { mesh: `trr_${id}`, mats: [door(hinge, -1, right)], ...more });
      const [lights, brake, reverse] = mine ? of<number[]>('lamps') : [];
      return { parts, e36: mine ? { lights, brake, reverse } : undefined };
    },
  };
}
/** The E36 is not among the models of the traffic: its size is in vehicles.ts. */
function own(): Spec {
  const { id, body: B, a, b, tr, wr, tops } = PROFILES.e36;
  const ends = { front: B.hl + B.zc, rear: B.hl - B.zc };
  return { id, name: id, width: B.hw * 2, height: tops.roof, ...ends, axle: (a + b) / 2, track: tr * 2, wheelR: wr, mass: B.mass };
}

/** metres from the joint of a tram to the middle of its sections, as in trams.ts */ const PIVOT = 4.25;
function tram(list: Listed): Card {
  const { traffic: { tram: T }, meshes } = list,
    ads = signs.filter(s => s.id.startsWith('tram_ad_')).map(s => s.id.slice(8)),
    sections = ['a', 'b', 'c'],
    names = Object.keys(meshes).filter(k => /^tr_tram/.test(k)),
    { spec } = T,
    /* sections and wheels, and one advertisement and one display */
    bare = triangles(list, names) + 4 * triangles(list, ['trw_tram']),
    films = T.films.map((_, n) => triangles(list, sections.map(s => `trx_ad${n}${s}`))),
    displays = Object.values(T.routes).map(n => triangles(list, [`trx_rt${n}`])),
    [least, most] = [Math.min, Math.max].map(f => bare + f(...films) + f(...displays));
  return {
    id: 'tram',
    group: 'Vehicles',
    name: spec.name,
    about: 'Three sections on rails; runs on its lines and cannot be driven',
    facts: [
      ['Name in the code', 'tram'],
      ['Length, width, height', [4 * PIVOT + 2 * spec.front, spec.width, spec.height].map(n => number(n, 2)).join(' × ') + ' m'],
      ['Sections', number(names.length)],
      ['Wheel', `${number(spec.wheelR * 200)} cm across`],
      ['Mass of a section', `${number(spec.mass)} kg`],
      ['Advertisements', `${T.films.length}, one tram for each`],
      ['Lines', `${new Set(Object.keys(T.routes).map(r => r.split(' ')[0])).size}, ${Object.keys(T.routes).length} displays`],
      ['Triangles', least === most ? number(least) : between(least, most, 'with advertisement and line', 0)],
    ],
    choices: [
      { key: 'ad', name: 'Advertisement', options: T.films.map((c, n) => ({ name: capital(ads[n] ?? `Number ${n + 1}`), value: n, swatch: hexOf(c) })) },
      { key: 'route', name: 'Line', options: Object.entries(T.routes).map(([name, n]) => plain(name, n)) },
      { key: 'lamps', name: 'Lamps', options: [plain('Driving', 0), plain('Braking', 1)] },
    ],
    scene: of => {
      const n = of<number>('ad'),
        z = (k: number) => (1 - k) * 2 * PIVOT,
        parts: Part[] = sections.flatMap((s, k) => [
          { mesh: `tr_tram${s}`, mats: [at(0, 0, z(k))], paint: T.films[n], lamps: of<number>('lamps'), moves: true },
          { mesh: `trx_ad${n}${s}`, mats: [at(0, 0, z(k))], moves: true },
        ]);
      parts.push(
        { mesh: `trx_rt${of<number>('route')}`, mats: [at(0, 0, z(0))], moves: true },
        { mesh: 'trw_tram', mats: [3, 1, -1, -3].map(k => at(0, 0, k * PIVOT)), moves: true },
      );
      return { parts };
    },
  };
}

// ---------- bicycles ----------
/** colours in the city file are kept in linear light */
const dyed = (paints: Record<string, number>): Option[] =>
  Object.entries(paints)
    .sort((a, b) => b[1] - a[1])
    .map(([c, n]) => {
      const swatch = hexOf(shown(bytes(c)));
      return { name: capital(colourName(swatch)), value: bytes(c), swatch, note: `${number(n)} in the city` };
    });

function bicycle(list: Listed, spec: Spec): Card {
  const { id } = spec,
    lods = list.meshes[id]?.lods.length ?? 0,
    stand = list.paints[id],
    pieces = [['tr_', 1] as [string, number], ...PIECES].map(([k]) => k + id),
    pace = PROFILES[id]?.cycle,
    paints = stand ? dyed(stand) : swatches(BIKES, rgb),
    degrees = (l: number[]) => l.map(a => `${number((a * 180) / Math.PI)}°`).join(' · ');
  const choices: Choice[] = [
    { key: 'paint', name: 'Colour', options: paints },
    {
      key: 'how',
      name: 'Stands',
      options: [plain('On its leg', 'leg'), plain('As ridden', 'ridden'), plain('Handlebar to the left', 'left'), plain('Handlebar to the right', 'right')],
    },
  ];
  if (lods)
    choices.push({
      key: 'model',
      name: 'Model',
      options: [
        plain('Moving parts', -1, `${number(triangles(list, pieces))} triangles`),
        ...Array.from({ length: lods }, (_, k) => plain(`In a stand, ${DETAIL[k].toLowerCase()}`, k, `${number(triangles(list, [id], k))} triangles`)),
      ],
    });
  return {
    id,
    group: 'Bicycles',
    name: spec.name,
    about: stand ? 'Stands in the city; can be taken and ridden' : 'Left behind by a courier who was thrown off; can be ridden',
    facts: [
      ['Name in the code', id],
      ['Length', metres(spec.front + spec.rear)],
      ['Wheelbase', metres(spec.axle * 2)],
      ['Wheel', `${number(spec.wheelR * 200)} cm across`],
      ['Mass', `${number(spec.mass)} kg`],
      ...(spec.bike ? ([['Saddle', `${metres(spec.bike.saddle[0])} high`]] as [string, string][]) : []),
      ...(pace
        ? ([
            ['Power of the rider', `${number(pace.power)} W`],
            ['Brakes', `${number(pace.brake, 1)} m/s²`],
            ['Leans on asphalt, setts, grass', degrees(pace.lean)],
          ] as [string, string][])
        : []),
      ['Colours', number(paints.length)],
      ['In the city', stand ? number(list.count[id] ?? 0) : 'Only after an accident'],
      ['Triangles', number(triangles(list, pieces))],
    ],
    choices,
    scene: of => {
      const paint = of<number[]>('paint'),
        lod = lods ? of<number>('model') : -1;
      if (lod >= 0) return { parts: [{ mesh: id, lod, mats: [IDENTITY], paint }] };
      const c = new Cycle(spec, paint),
        how = of<string>('how');
      c.place(0, 0, 0, 0, how === 'leg' ? PROPPED : 0);
      c.leg = +(how === 'leg');
      c.steer = how === 'left' ? 0.5 : how === 'right' ? -0.5 : 0;
      // frame and handlebar have the colour
      return { parts: c.matrices().map((m, k) => ({ mesh: pieces[k], mats: [m], paint: k < 2 ? paint : null, moves: true })) };
    },
  };
}

function courier(list: Listed, spec: Spec): Card {
  const pieces: [string, number][] = [['tr_', 1], ...(spec.parts ?? [])];
  return {
    id: spec.id,
    group: 'Bicycles',
    name: spec.name,
    about: 'Rides in traffic, stops at red lights and can be thrown off',
    facts: [
      ['Name in the code', spec.id],
      ['Length, width, height', [spec.front + spec.rear, spec.width, spec.height].map(n => number(n, 2)).join(' × ') + ' m'],
      ['Mass with rider', `${number(spec.mass)} kg`],
      ['Moving parts', number(pieces.reduce((n, [, k]) => n + k, 0))],
      ['In traffic', `As many as cars, ${FLEET.length}`],
      ['Combinations of colours', number(TURBANS.length * JACKETS.length * BIKES.length)],
      ['Triangles', number(pieces.reduce((n, [k, m]) => n + m * triangles(list, [k + spec.id]), 0))],
    ],
    choices: [
      { key: 'turban', name: 'Turban', options: swatches(TURBANS, dye) },
      { key: 'jacket', name: 'Jacket', options: swatches(JACKETS, dye) },
      { key: 'paint', name: 'Bicycle', options: swatches(BIKES, rgb) },
      {
        key: 'how',
        name: 'Doing',
        options: [
          plain('Pedalling', { crank: 0.9, cadence: 6 }),
          plain('Rolling', { crank: Math.PI / 2 }),
          plain('Waiting at a light', { crank: Math.PI / 2, stand: 1 }),
          plain('Turning', { crank: Math.PI / 2, steer: 0.3, roll: -0.2 }),
          plain('Fallen', { crank: Math.PI / 2, tip: 1, fell: 1 }),
        ],
      },
    ],
    scene: of => {
      const c = Object.assign(new Vehicle(spec, 0), of<Partial<Vehicle>>('how')),
        mats: M4[] = [],
        paint = of<number[]>('paint'),
        jacket = of<number[]>('jacket'),
        turban = of<number[]>('turban'),
        /* as in Traffic.view */ paints: (number[] | null)[] = [paint, jacket, turban, paint, ...Array(9).fill(null), ...Array(4).fill(jacket)];
      Traffic.prototype['cyclist'].call(null as never, c, mats);
      let k = 0;
      return { parts: pieces.map(([name, n]) => ({ mesh: name + spec.id, mats: mats.slice(k, k + n), paint: paints[(k += n) - n], moves: true })) };
    },
  };
}

// ---------- trees ----------
/** Sizes as tools/steps/furnish.mjs gives them: least, usual and most, across and in height. */
const GROWN = {
  street: [[0.75, 0.9], [1, 1.02], [1.25, 1.15]],
  lime: [[0.92, 0.9], [1, 1.02], [1.08, 1.15]],
};
function tree(list: Listed, id: string): Card {
  const lime = id.startsWith('treeLime'),
    lods = list.meshes[id].lods.length,
    grown = GROWN[lime ? 'lime' : 'street'];
  return {
    id,
    group: 'Trees',
    name: `${lime ? 'Lime' : 'Street tree'} ${+id.at(-1)! + 1}`,
    about: lime ? 'In the rows along the boulevards' : 'In streets and parks',
    facts: [
      ['Name in the code', id],
      ['Season', 'Winter, without leaves'],
      ['Size', `${number(grown[0][0] * 100)}–${number(grown[2][0] * 100)} % of the model`],
      ['Height', `${number(grown[0][1] * 100)}–${number(grown[2][1] * 100)} % of that`],
      ['Turned', 'Any way, by chance'],
      ['In the city', number(list.count[id] ?? 0)],
      ['Triangles', Array.from({ length: lods }, (_, k) => number(triangles(list, [id], k))).join(' · ')],
    ],
    choices: [
      { key: 'size', name: 'Size', options: [plain('Usual', grown[1]), plain('Smallest', grown[0]), plain('Largest', grown[2])] },
      {
        key: 'lod',
        name: 'Detail',
        options: Array.from({ length: lods }, (_, k) => plain(k ? 'From afar' : 'Close by', k, `${number(triangles(list, [id], k))} triangles`)),
      },
    ],
    scene: of => {
      const sized = ([s, h]: number[]): M4 => new Float32Array([s, 0, 0, 0, 0, s * h, 0, 0, 0, 0, s, 0, 0, 0, 0, 1]);
      // the largest fills the picture, so that sizes can be compared
      return { parts: [{ mesh: id, lod: of<number>('lod'), mats: [sized(of<number[]>('size'))] }], fit: [sized(grown[2])] };
    },
  };
}

// ---------- animals ----------
/** h21 in common.wgsl, which gives a bird its plumage by its number */
function chance(x: number, y: number) {
  const fract = (v: number) => v - Math.floor(v),
    q = [x, y, x].map(v => fract(v * 0.1031)),
    d = q[0] * (q[1] + 33.33) + q[1] * (q[2] + 33.33) + q[2] * (q[0] + 33.33);
  return fract((q[0] + q[1] + 2 * d) * (q[2] + d));
}
/** The number of a bird that looks like this; `dark` from 0 to 1. */
function numberOf(dark: number, checked?: boolean) {
  let best = 0.5,
    off = 1e9;
  for (let s = 0.01; s < 0.99; s += 0.0005) {
    const hue = chance(s * 91, 3);
    if (checked !== undefined && (checked ? hue < 0.7 : hue > 0.66)) continue;
    const d = Math.abs(chance(s * 57, 8) - dark);
    if (d < off) [best, off] = [s, d];
  }
  return best;
}
type Pose = Partial<Record<'y' | 'pitch' | 'roll' | 'open' | 'arm' | 'hand' | 'fan' | 'up' | 'out' | 'nod' | 'look' | 'step' | 'tuck', number>>;
/** in the order of Bird in birds.wgsl */
const row = (p: Pose, size: number, seed: number) => [
  ...[0, p.y ?? 0, 0, 0],
  ...[p.pitch ?? 0, p.roll ?? 0, p.open ?? 0, size],
  ...[p.arm ?? 0, p.hand ?? 0, p.fan ?? 0, seed],
  ...[p.up ?? 0, p.out ?? 0, p.nod ?? 0, p.look ?? 0],
  ...[p.step ?? 0, p.tuck ?? 0, 0, 0],
];
const reachOf = (m: { v: Float32Array }, j: number) => {
  let low = 1e9,
    high = -1e9;
  for (let o = j; o < m.v.length; o += 8) {
    low = Math.min(low, m.v[o]);
    high = Math.max(high, m.v[o]);
  }
  return high - low;
};
/** height of a person; every model holds an umbrella, which is only shown in the rain, see pack() in human/shape.ts for the bytes */
function tallness({ v }: { v: Float32Array }) {
  const bone = new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
  let high = 0;
  for (let o = 0; o < v.length; o += 8) if (bone[o * 4 + 28] !== UMB) high = Math.max(high, v[o + 1]);
  return high;
}
const birdDetail = (kind: number): Choice => ({
  key: 'lod',
  name: 'Detail',
  options: DETAIL.map((name, lod) => plain(name, lod, `${number(birdMesh(kind, lod).i.length / 3)} triangles`)),
});
/** as Birds lets go of one that was hit */
const LIMP: Pose = { open: 0.35, arm: -0.1, hand: -0.3, fan: 0.6, tuck: 0.55, up: -0.05, out: 0.02, nod: 0.5, look: 0.5, step: 0.3 };
/** least and most, as Birds.settle gives them */ const GROWTH = [1.04, 1.16];
function bird(kind: number): Card {
  const gull = kind === GULL,
    big = gull ? 1.65 : 1,
    mesh = birdMesh(kind, 0),
    [span, long] = [reachOf(mesh, 0), reachOf(mesh, 2)],
    fly = FLY[kind],
    size = GROWTH[kind],
    air = gull ? 0.5 : 0.35,
    /* neck in the air, see Birds.stretch */ stretched = { up: -0.068 * big, out: 0.028 * big, nod: 0.05, tuck: 1 };
  const poses: [string, Pose][] = [
    ['Standing', {}],
    ['Walking', { step: 0.5, out: 0.01 * big }],
    ['Pecking', { pitch: -0.9, nod: -0.45, up: -0.05 * big, out: 0.09 * big }],
    ['Looking aside', { look: 0.9 }],
    ['Flying, wings up', { y: air, open: 1, arm: 0.6, hand: 0.25, fan: 0.25, pitch: -0.12, ...stretched }],
    ['Flying, wings down', { y: air, open: 1, arm: -0.45, hand: -0.2, fan: 0.25, pitch: -0.12, ...stretched }],
    ['Turning in the air', { y: air, open: 1, arm: 0.12, hand: -0.08, fan: 0.4, roll: 0.6, ...stretched }],
    ['Landing', { y: air * 0.5, open: 1, arm: 0.45, hand: 0.1, fan: 1.7, pitch: 0.65, ...stretched, tuck: 0.15 }],
    ['Dead', { y: 0.075 * big - SIZES[kind].middle * size, roll: 1.5, ...LIMP }],
  ];
  const shades: [string, number][] = [
      ['', 0.5],
      ['light ', 1],
      ['dark ', 0],
    ],
    plumage = gull
      ? shades.map(([k, d]) => plain(capital(`${k}grey back`), numberOf(d)))
      : [false, true].flatMap(c => {
          const [name, note] = c ? ['chequered', 'about one in three'] : ['with two bars', 'about two in three'];
          return shades.map(([k, d]) => plain(capital(k + name), numberOf(d, c), note));
        });
  return {
    id: gull ? 'gull' : 'pigeon',
    group: 'Animals',
    name: gull ? 'Gull' : 'Pigeon',
    about: gull ? 'At the river, the canal and the market; also floats on the water' : 'In flocks on squares and in streets; flies up from cars and people',
    facts: [
      ['Number in the code', number(kind)],
      ['Wingspan', `${number(span * size * 100)} cm`],
      ['Length', `${number(long * size * 100)} cm`],
      ['Size', between(size * 100, (size + 0.14) * 100, '% of the model', 0)],
      ['Speed in the air', `${number(fly.cruise * 3.6)} km/h`],
      ['Climbs', `${number(fly.climb, 1)} m/s`],
      ['Wing beats', `${number(fly.beat, 1)} a second`],
      ['Walks, runs', `${number(fly.walk, 2)} m/s, ${number(fly.run, 2)} m/s`],
      ['Plumage', gull ? 'Back from light to dark grey' : 'With two bars or chequered, each from light to dark'],
    ],
    choices: [
      { key: 'pose', name: 'Doing', options: poses.map(([name, p]) => plain(name, p)) },
      { key: 'seed', name: 'Plumage', options: plumage },
      { key: 'size', name: 'Size', options: [plain('Usual', size + 0.07), plain('Smallest', size), plain('Largest', size + 0.14)] },
      birdDetail(kind),
    ],
    scene: of => {
      const p = of<Pose>('pose'),
        s = of<number>('size'),
        up = !!p.open && p.roll !== 1.5,
        half = up ? span * 0.42 : long * 0.42;
      return {
        bird: { kind, lod: of<number>('lod'), row: row(p, s, of<number>('seed')) },
        box: [
          [-half, 0, -half],
          [half, up ? air + SIZES[kind].middle * 3 : SIZES[kind].middle * 2.3, half],
        ],
      };
    },
  };
}
function feather(): Card {
  return {
    id: 'feather',
    group: 'Animals',
    name: 'Loose feather',
    about: 'Flies off when a bird is hit and sways to the ground',
    facts: [
      ['Number in the code', number(FEATHER)],
      ['Length', between(reachOf(birdMesh(FEATHER, 0), 2) * 0.9 * 0.6 * 100, reachOf(birdMesh(FEATHER, 0), 2) * 1.55 * 1.3 * 100, 'cm', 0)],
      ['Colours', 'Those of its bird'],
    ],
    choices: [
      {
        key: 'of',
        name: 'From',
        options: [plain('A pigeon, light', [0.9, 0.21]), plain('A pigeon, dark', [0.9, 0.55]), plain('A gull', [1.55, 1.5])],
      },
      birdDetail(FEATHER),
    ],
    scene: of => {
      const [size, seed] = of<number[]>('of'),
        r = reachOf(birdMesh(FEATHER, 0), 2) * size * 0.6;
      return {
        bird: { kind: FEATHER, lod: of<number>('lod'), row: row({ y: r * 0.5, pitch: 0.5, roll: 0.3 }, size, seed) },
        box: [
          [-r, 0, -r],
          [r, r, r],
        ],
      };
    },
  };
}

// ---------- humans ----------
/** Least and most, as Crowd.place in crowd.ts gives them: height as a share of the model, and how stout. */
const TALL = { man: [0.97, 1.07], woman: [0.91, 0.99] },
  STOUT = [0.94, 1.18];
const HAIR_CUTS = { crop: 'Very short', short: 'Short', swept: 'Swept back', long: 'Long', bob: 'Bob', bun: 'Bun', tail: 'Ponytail' };
const CLOTHS = Object.fromEntries(Object.entries(CLOTH).map(([k, n]) => [n, k]));
const MOVES: Option[] = [
  plain('Walking', { v: 1.35, phase: 0.12 }),
  plain('Standing', { v: 0 }),
  plain('Running', { v: 4.2, phase: 0.2 }),
  plain('On the telephone', { v: 1.2, phase: 0.12, phone: true }),
  plain('With an umbrella', { v: 1.2, phase: 0.12, umbrella: true }),
];
const POCKETS = plain('Hands in the pockets', { v: 1.1, phase: 0.12, pockets: true });

const ON_POST = [plain('On post', { v: 0, umbrella: true, act: { kind: 'free', t: 0, row: POST } }), plain('Walking', MOVES[0].value)];

function human(K: Look, variant: number): Card {
  const me = variant === ME,
    officer = K.top === 'uniform',
    guard = K.top === 'greatcoat',
    W = wardrobe(K),
    [short, tall] = me ? [1, 1] : guard ? [GUARD_SCALE, GUARD_SCALE] : TALL[K.woman ? 'woman' : 'man'],
    meshes = [0, 1, 2].map(lod => bodyMesh(K, lod)),
    height = tallness(meshes[0]),
    worn = [K.hat && 'hat', K.scarf && 'scarf', K.pack && 'backpack', K.bag && 'bag'].filter(Boolean) as string[],
    /* a shirt shows only under these */ under = K.top === 'jacket' || K.top === 'blazer' || K.top === 'coat',
    choices: Choice[] = [{ key: 'move', name: 'Doing', options: guard ? ON_POST : K.bag || me ? MOVES : [...MOVES, POCKETS] }];
  if (!me) {
    const legs = [
      ...swatches(W.trousers, c => [c, W.trouserCloth], () => (K.top === 'dress' ? 'tights' : 'trousers')),
      ...swatches(W.jeans, c => [c, CLOTH.denim], () => 'jeans'),
      ...(K.top === 'blazer' ? [plain('As the blazer', null, 'a suit, 60 %')] : []),
    ];
    choices.push(
      { key: 'skin', name: 'Skin', options: swatches(W.skin) },
      {
        key: 'hair',
        name: 'Hair colour',
        options: swatches([...W.hair, W.greyHair], undefined, c => {
          if (c === W.greyHair) return 'one in five';
          return W.darkHair.includes(c) ? 'with any skin' : 'with light skin';
        }),
      },
      { key: 'upper', name: capital(K.top), options: swatches(W.upper) },
      { key: 'lower', name: K.top === 'dress' ? 'Legs' : 'Trousers', options: legs },
      { key: 'shoes', name: K.boots ? 'Boots' : 'Shoes', options: swatches(W.shoes) },
    );
    if (worn.length) choices.push({ key: 'extra', name: capital(worn.join(' and ')), options: swatches(W.extras) });
    if (under) choices.push({ key: 'inner', name: 'Shirt', options: swatches(W.inner, undefined, (_, n) => (n > 1 ? 'most often' : undefined)) });
    if (W.checked) choices.push({ key: 'check', name: 'Pattern', options: [plain('Plain', CLOTH.plain), plain('Checked', CLOTH.check, 'one in three')] });
    if (!K.woman && !K.beard) choices.push({ key: 'beard', name: 'Stubble', options: [plain('A little', 0.12), plain('None', 0), plain('Most', 0.4)] });
    choices.push({
      key: 'build',
      name: 'Build',
      options: [
        plain('Usual', [(short + tall) / 2, 1.02]),
        plain('Small', [short, 1.02]),
        plain('Tall', [tall, 1.02]),
        plain('Slim', [(short + tall) / 2, STOUT[0]]),
        plain('Stout', [(short + tall) / 2, STOUT[1]]),
      ],
    });
  }
  choices.push({ key: 'lod', name: 'Detail', options: DETAIL.map((name, k) => plain(name, k, `${number(meshes[k].i.length / 3)} triangles`)) });
  const colours = me ? coloursOf(PLAYER) : null,
    who = K.woman ? 'Woman' : 'Man';
  return {
    id: me ? 'player' : `person${variant}`,
    group: 'Humans',
    name: me ? 'The player' : officer ? `Police${who.toLowerCase()}` : guard ? 'Honour guard' : `${who} in a ${K.top}`,
    about: me ? 'On foot; wears what PLAYER in outfit.ts says' : officer ? 'Sits in a police car' : guard ? 'Stands before the Freedom Monument, one of two' : 'Walks in the streets; without a bag also drives a car',
    facts: [
      ['Number in the code', number(variant)],
      ['Height', me ? metres(height) : between(height * short, height * tall, 'm')],
      ...(me ? [] : ([['Build', between(STOUT[0] * 100, STOUT[1] * 100, '% of the usual width', 0)]] as [string, string][])),
      ['Body', K.woman ? 'Woman' : K.strong ? 'Man, athletic' : 'Man'],
      ['Hair', HAIR_CUTS[K.hair]],
      ['Beard', K.beard ? 'Full' : K.woman ? 'None' : 'Stubble'],
      ['Top', `${capital(K.top)}, ${CLOTHS[me ? colours![2][2] : W.upperCloth]}, ends ${metres(K.hem)} above the ground`],
      ['Trouser legs', K.leg && K.leg !== 1 ? `${number(K.leg * 100)} % of the usual width` : 'Usual width'],
      ['Shoes', K.boots ? `Boots, ${number(K.boots * 100)} cm high` : 'Low'],
      ['Also wears', worn.length ? capital(worn.join(', ')) : 'Nothing else'],
      ...(me
        ? ([['Colours', colours!.filter(([slot]) => slot !== INNER && slot !== EXTRA).map(([, c]) => colourName(c)).join(', ')]] as [string, string][])
        : officer || guard
          ? []
          : ([['Shade of cloth', '85–125 % as bright, by chance']] as [string, string][])),
      ['Triangles', meshes.map(m => number(m.i.length / 3)).join(' · ')],
    ],
    choices,
    scene: of => {
      const L = new Float32Array(LOOK),
        set = (slot: number, c: string, kind = 0) => L.set([...hex(c), kind], slot * 4),
        move = of<{ v: number; umbrella?: boolean }>('move'),
        [scale, girth] = me ? [1, 1] : of<number[]>('build');
      if (colours) for (const [slot, c, kind] of colours) set(slot, c, kind);
      else {
        const upper = of<string>('upper'),
          [lower, cloth] = of<[string, number] | null>('lower') ?? [upper, W.upperCloth],
          shoes = of<string>('shoes');
        set(SKIN, of('skin'), K.woman ? 0 : K.beard ? 1 : of<number>('beard'));
        set(HAIR, of('hair'));
        set(UPPER, upper, W.upperCloth);
        set(LOWER, lower, cloth);
        set(SHOE, shoes, W.shoeCloth);
        set(SOLE, soleOf(shoes));
        set(EXTRA, worn.length ? of('extra') : W.extras[0], W.extraCloth);
        set(INNER, under ? of('inner') : W.inner[0], W.checked ? of<number>('check') : CLOTH.plain);
      }
      const r = 0.42,
        low: V3 = [-r, 0, -r];
      return {
        person: { pose: { variant, scale, girth, time: 3, ...move }, me: me ? K : undefined, colours: L, lod: of<number>('lod') },
        box: [low, [r, move.umbrella ? 2.35 : 1.88, r]],
      };
    },
  };
}

/** A courier who was thrown off: posed like the others, but drawn from the pieces of the rider, see cycle/afoot.ts. */
function thrown(spec: Spec, rider: Spec): Card {
  return {
    id: spec.id,
    group: 'Humans',
    name: spec.name,
    about: 'A bicycle courier who has lost the bicycle: falls, gets up and runs, with the box still on the back',
    facts: [
      ['Name in the code', spec.id],
      ['Height', metres(spec.height)],
      ['Mass', `${number(spec.mass)} kg`],
      ['Also wears', 'Turban, delivery box'],
      ['In the city', 'Only after an accident'],
      ['Combinations of colours', number(TURBANS.length * JACKETS.length)],
    ],
    choices: [
      { key: 'move', name: 'Doing', options: MOVES.slice(0, 3) },
      { key: 'turban', name: 'Turban', options: swatches(TURBANS, dye) },
      { key: 'jacket', name: 'Jacket', options: swatches(JACKETS, dye) },
    ],
    scene: of => {
      const c = Object.assign(new Vehicle(rider, 0), { jacket: of<number[]>('jacket'), turban: of<number[]>('turban') }),
        p = Object.assign(new Person(), { time: 3, ...of<Partial<Person>>('move'), here: true, guise: c }),
        out = { ids: [], first: [], parts: [], owner: [], paint: [], mats: [], hurt: [], lamps: [], at: [] } as unknown as TrafficView,
        parts: Part[] = [];
      pose(p, p.J, p.foot);
      show([p], out);
      out.ids.forEach((id, j) => {
        let k = out.first[j];
        for (const [piece, n] of out.parts[j]) {
          parts.push({ mesh: piece + id, mats: out.mats.slice(k, k + n), paint: out.paint[k], moves: true });
          k += n;
        }
      });
      return { parts, box: [[-0.42, 0, -0.42], [0.42, 1.88, 0.42]] };
    },
  };
}

/** All cards, in the order of the page. */
export function catalogue(list: Listed): Card[] {
  const { cars, tram: T } = list.traffic,
    rider = cars.find(s => s.cycle),
    /* made of pieces, but without a bicycle */ afoot = cars.filter(s => s.parts && !s.cycle && !s.bike);
  return [
    vehicle(list, own()),
    ...cars.filter(s => !s.parts && !s.cycle && !s.bike).map(s => vehicle(list, s)),
    ...(T ? [tram(list)] : []),
    ...cars.filter(s => s.bike).map(s => bicycle(list, s)),
    ...cars.filter(s => s.cycle).map(s => courier(list, s)),
    bird(PIGEON),
    bird(GULL),
    feather(),
    ...Object.keys(list.meshes)
      .filter(k => k.startsWith('tree'))
      .sort()
      .map(k => tree(list, k)),
    human(lookOf(PLAYER), ME),
    ...LOOKS.slice(0, ME).map((K, k) => human(K, k)),
    ...(rider ? afoot.map(s => thrown(s, rider)) : []),
  ];
}
