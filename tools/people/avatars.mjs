// Makes the people of the game out of avatars of Microsoft Rocketbox: public/people/people.bin with their bodies in three levels of detail, and one or
// more pictures for each. Who there is: src/human/cast.ts. How a vertex is stored: `Body` in src/people.ts.
// Needs Node 22.18 or later, because it reads TypeScript.
// Usage: node tools/people/avatars.mjs <folder of Microsoft-Rocketbox> [pictures: only those whose names begin with one of these, or `mesh`: none]; after
// skeleton.mjs and motion.mjs
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { createServer } from 'vite';
import * as carried from './carried.mjs';
import { load } from './fbx.mjs';
import { eyes, hollows, rims } from './finish.mjs';
import { simpler } from './levels.mjs';
import { dot, mul, point, unit, way } from './matrix.mjs';
import { layersOf, picture, written } from './pictures.mjs';
import { linings, rounded, tucked } from './round.mjs';
import { draped, fitted, rounded as trimmed } from './player.mjs';
import { bare, turban } from './turban.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const [box, only] = process.argv.slice(2);
if (!box) throw new Error('Name the folder of Microsoft-Rocketbox');
const out = join(root, 'public/people');
mkdirSync(out, { recursive: true });
const vite = await createServer({ root, configFile: false, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const cast = await vite.ssrLoadModule('/src/human/cast.ts');
const rig = await vite.ssrLoadModule('/src/human/rig.ts');
const figure = await vite.ssrLoadModule('/tools/people/guard/figure.ts');
const { LOOKS, CIVIL, COURIER, GUARD, ME, POLICEMAN, POLICEWOMAN, UPPER, EXTRA, SCREEN, FACE, TOP, LEGS, HANDS, FEET, CARD, GEAR } = cast;
const worn = await vite.ssrLoadModule('/src/human/extras.ts');
const { duty, CLINGS } = await vite.ssrLoadModule('/tools/people/duty.ts');
const { boots, footOf } = await vite.ssrLoadModule('/tools/people/boots.ts');
const { PELVIS, SPINE, SPINE1, CHEST, NECK, SKULL, ARM, FOREARM, HAND, THIGH, CALF, FOOT, TOE, CLAVICLE, WRIST, FINGERS, TIPS, THUMB, UMBRELLA, PHONE, RIG } = rig;
const rigs = JSON.parse(readFileSync(join(root, 'src/human/rigs.json'), 'utf8'));

/** triangles for each level of detail, without what people carry */
const LEVELS = [Infinity, 3900, 1430];
/** how many of them are for the head, so that eyes, nose and mouth stay what they are */
const HEADS = [Infinity, 1400, 520];
/** and for the two guards, whose coat is made of many pieces */
const GUARD_LEVELS = [Infinity, 5000, 2600];
/** and for police officers, who have much on their belts */
const POLICE_LEVELS = [Infinity, 4400, 1650];
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ---- bones: those of the avatars, and which of the 32 they become
const PLAIN = { Pelvis: PELVIS, Spine: SPINE, Spine1: SPINE1, Spine2: CHEST, Neck: NECK, Head: SKULL };
const SIDED = { UpperArm: ARM, Forearm: FOREARM, Hand: HAND, Thigh: THIGH, Calf: CALF, Foot: FOOT, Toe0: TOE, Clavicle: CLAVICLE };
function boneOf(name) {
  const n = name.replace(/^Bip01 /, '');
  if (n in PLAIN) return PLAIN[n];
  const [, side, rest] = /^([LR]) (.+)$/.exec(n) ?? [];
  const s = side === 'R' ? 1 : 0;
  if (rest in SIDED) return SIDED[rest] + s;
  const f = /^Finger(\d)(\d?)/.exec(rest ?? '');
  if (f) return (f[1] === '0' ? THUMB : f[2] ? TIPS : FINGERS) + s;
  if (/^Toe/.test(rest ?? '')) return TOE + s;
  return SKULL; // the many bones of the face
}

// ---- how the loose standing body lies, to know where each point is with the arms down
const motion = readFileSync(join(root, 'src/human/motion.bin'));
const size = motion.readUInt32LE(0);
const clips = JSON.parse(motion.subarray(4, 4 + size).toString());
const LOOSE = ['m_idle_neutral_02', 'f_idle_neutral_01'].map(n => {
  const { at } = clips.find(c => c.name === n);
  return Float32Array.from({ length: 80 }, (_, k) => motion.readInt16LE(4 + size + (at + 45 + k) * 2) / 32000);
});
const STILL = [false, true].map(woman => {
  const R = woman ? rigs.women : rigs.men;
  const M = new Float32Array(RIG * 12);
  rig.draw(R, { scale: 1, girth: 1, turn: 0 }, R.rest, [0, 0, 1, 0, 0, 1], LOOSE[+woman], M, 0);
  return M;
});
/** a point moved by the matrices M */
const moved = (M, p, j, w) =>
  [0, 1, 2].map(r => {
    let v = 0;
    for (let k = 0; k < 4; k++) {
      const o = j[k] * 12 + r * 4;
      if (w[k]) v += w[k] * (M[o] * p[0] + M[o + 1] * p[1] + M[o + 2] * p[2] + M[o + 3]);
    }
    return v;
  });

// ---- an avatar as a list of triangles with corners of their own
const links = {};
for (const [sex, file] of [
  ['men', 'Adults/Male_Adult_02'],
  ['women', 'Adults/Female_Adult_01'],
])
  links[sex] = read(file).bones.find(b => b.name === 'Bip01 Pelvis').link;
function read(avatar) {
  const name = avatar.split('/')[1];
  return load(join(box, 'Assets/Avatars', avatar, 'Export', `${name}.fbx`)).meshes().sort((a, b) => b.p.length - a.p.length)[0];
}
function avatar(path, woman) {
  const m = read(path);
  const base = mul(woman ? links.women : links.men, m.bones.find(b => b.name === 'Bip01 Pelvis').mesh);
  const n = m.p.length / 3;
  const R = woman ? rigs.women : rigs.men;
  const share = Array.from({ length: n }, () => new Map());
  for (const b of m.bones) {
    const k = boneOf(b.name);
    b.index.forEach((v, i) => share[v].set(k, (share[v].get(k) ?? 0) + b.weight[i]));
  }
  const points = [];
  const place = v => point(base, [m.p[v * 3], m.p[v * 3 + 1], m.p[v * 3 + 2]]).map(q => q / 100);
  const life = eyes(m.bones, place);
  for (let v = 0; v < n; v++) {
    const p = place(v);
    const S = share[v];
    // the skin of the forearm turns with the hand, the more the nearer it is
    for (const s of [0, 1]) {
      const w = S.get(FOREARM + s);
      if (!w) continue;
      const J = R.mesh;
      const k = woman ? 0.96 : 1;
      const a = [0, 1, 2].map(r => J[(3 + s) * 3 + r] * k);
      const d = [0, 1, 2].map(r => J[(5 + s) * 3 + r] * k - a[r]);
      const t = d.reduce((q, x, r) => q + x * (p[r] - a[r]), 0) / d.reduce((q, x) => q + x * x, 0);
      const f = smooth(0.1, 1, t);
      S.set(WRIST + s, w * f);
      S.set(FOREARM + s, w * (1 - f));
    }
    const l = [...S].filter(([, w]) => w > 0).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = l.reduce((q, [, w]) => q + w, 0) || 1;
    if (!l.length) l.push([SKULL, 1]);
    while (l.length < 4) l.push([0, 0]);
    points.push({ p, j: l.map(q => q[0]), w: l.map(q => q[1] / sum), t: life.get(v) ?? 0 });
  }
  // pieces of the picture that hang together
  const boss = Array.from({ length: m.uv.v.length / 2 }, (_, k) => k);
  const top = k => {
    while (boss[k] !== k) k = boss[k] = boss[boss[k]];
    return k;
  };
  const corners = m.poly.length;
  for (let c = 0; c < corners; c += 3) for (const o of [1, 2]) boss[top(m.uv.i[c + o])] = top(m.uv.i[c]);
  const tris = [];
  const mirrored = base[0] * (base[5] * base[10] - base[6] * base[9]) - base[4] * (base[1] * base[10] - base[2] * base[9]) + base[8] * (base[1] * base[6] - base[2] * base[5]) < 0;
  for (let c = 0; c < corners; c += 3) {
    const mat = m.mats[m.mat.by === 'AllSame' ? 0 : m.mat.v[c / 3]];
    const v = [0, 1, 2].map(o => {
      const i = m.poly[c + o] < 0 ? ~m.poly[c + o] : m.poly[c + o];
      const u = m.uv.i[c + o] * 2;
      const q = m.n.i ? m.n.i[c + o] : c + o;
      const N = way(base, [m.n.v[q * 3], m.n.v[q * 3 + 1], m.n.v[q * 3 + 2]]);
      const l = Math.hypot(...N) || 1;
      return { ...points[i], n: N.map(x => x / l), uv: [m.uv.v[u], 1 - m.uv.v[u + 1]] };
    });
    if (mirrored) v.reverse();
    tris.push({ v, picture: mat.replace(/^[a-z]+\d+_/i, ''), piece: top(m.uv.i[c]), slot: 0, layer: 0 });
  }
  // the inside of the mouth: pieces that lie wholly in the lower left corner of the picture of the head
  const outside = new Set(tris.filter(t => t.v.some(q => q.uv[0] > 0.21 || q.uv[1] < 0.6)).map(t => t.piece));
  for (const t of tris) t.mouth = t.picture === 'head' && !outside.has(t.piece);
  return tris;
}
/** how much of a triangle moves with one of these bones */
const held = (t, ...bones) => t.v.reduce((q, v) => q + v.j.reduce((s, b, k) => s + (bones.includes(b) || bones.includes(b - 1) ? v.w[k] : 0), 0), 0) / 3;

/** What each triangle is: head, clothes above or below, bare skin, shoes, or hair with holes. */
function sort(tris, look, body) {
  const pieces = new Map();
  for (const t of tris) {
    if (t.picture === 'head') t.slot = FACE;
    else if (t.picture === 'opacity') t.slot = CARD;
    else if (t.picture !== 'body') t.slot = GEAR;
    else {
      if (!pieces.has(t.piece)) pieces.set(t.piece, []);
      pieces.get(t.piece).push(t);
    }
  }
  for (const list of pieces.values()) {
    const legs = list.reduce((q, t) => q + held(t, THIGH, CALF) + held(t, FOOT, TOE), 0) / list.length;
    const y = list.reduce((q, t) => q + t.v[0].p[1], 0) / list.length;
    const byHand = t => held(t, HAND, FINGERS) + held(t, TIPS, THUMB) > 0.5;
    const byFoot = t => held(t, FOOT, TOE) > 0.5;
    // a cuff or a hem moves with the hand or foot, but is a piece of the sleeve or leg
    const much = f => list.filter(f).length / list.length > 0.3;
    const hand = much(byHand) && (list.length < 200 || much(t => held(t, FINGERS, TIPS) + held(t, THUMB) > 0.5));
    const foot = much(byFoot);
    // the shafts of boots are pieces of their own, which no trousers are
    const shaft = list.every(t => !byFoot(t) && held(t, THIGH) < 0.3) && list.filter(t => held(t, CALF) > 0.5).length / list.length > 0.9;
    for (const t of list) {
      t.slot = legs > 0.45 || y < 0.8 ? LEGS : TOP;
      if (hand && byHand(t)) t.slot = HANDS;
      else if (shaft || (foot && byFoot(t))) t.slot = FEET;
    }
  }
  // bare arms and legs have the colour of the hands
  const at = t => {
    const c = [0, 1].map(k => t.v.reduce((q, v) => q + v.uv[k], 0) / 3);
    return body.at(c[0], c[1]);
  };
  const hands = tris.filter(t => t.slot === HANDS).map(at);
  if (!hands.length) return;
  const mean = [0, 1, 2].map(k => hands.reduce((q, c) => q + c[k], 0) / hands.length);
  const skin = c => {
    const a = c[0] + c[1] + c[2] + 1;
    const b = mean[0] + mean[1] + mean[2];
    return Math.hypot(c[0] / a - mean[0] / b, c[1] / a - mean[1] / b) < 0.035 && a > b * 0.55;
  };
  const found = tris.filter(t => {
    const part = t.slot === TOP ? 'upper' : t.slot === LEGS ? 'lower' : '';
    return part && !look.plain?.includes(part) && skin(at(t));
  });
  // skin is more than a spot: a piece of a sleeve in the light may have its colour, too
  const key = p => p.map(q => Math.round(q * 2e4)).join();
  const alone = rims(found, key);
  for (const t of found) if (![0, 1, 2].every(k => alone(t.v[k], t.v[(k + 1) % 3]))) t.slot = HANDS;
}

/** Every triangle becomes four, and the new points are lifted onto the curve that the normals tell of; where the net ends it keeps its line. */
function finer(tris) {
  const key = p => p.map(q => Math.round(q * 2e4)).join();
  const rim = rims(tris, key);
  const soft = new Map();
  for (const t of tris)
    for (const v of t.v) {
      const k = key(v.p);
      const n = soft.get(k) ?? soft.set(k, [0, 0, 0]).get(k);
      for (let r = 0; r < 3; r++) n[r] += v.n[r];
    }
  for (const n of soft.values()) {
    const l = Math.hypot(...n) || 1;
    for (let r = 0; r < 3; r++) n[r] /= l;
  }
  const middle = (a, b) => {
    const q = a.p.map((x, r) => (x + b.p[r]) / 2);
    const lift = rim(a, b) ? 0 : 0.65;
    const drop = v => {
      const n = soft.get(key(v.p));
      const d = q.reduce((s, x, r) => s + (x - v.p[r]) * n[r], 0);
      return q.map((x, r) => x - d * n[r]);
    };
    const [A, B] = [drop(a), drop(b)];
    const w = new Map();
    for (const v of [a, b]) v.j.forEach((j, k) => v.w[k] && w.set(j, (w.get(j) ?? 0) + v.w[k] / 2));
    const l = [...w].sort((x, y) => y[1] - x[1]).slice(0, 4);
    const sum = l.reduce((s, x) => s + x[1], 0);
    while (l.length < 4) l.push([0, 0]);
    const n = a.n.map((x, r) => x + b.n[r]);
    const len = Math.hypot(...n) || 1;
    return {
      p: q.map((x, r) => x * (1 - lift) + ((A[r] + B[r]) / 2) * lift),
      n: n.map(x => x / len),
      uv: [(a.uv[0] + b.uv[0]) / 2, (a.uv[1] + b.uv[1]) / 2],
      j: l.map(x => x[0]),
      w: l.map(x => x[1] / sum),
      t: (a.t + b.t) / 2,
    };
  };
  return tris.flatMap(t => {
    const [a, b, c] = t.v;
    const [x, y, z] = [middle(a, b), middle(b, c), middle(c, a)];
    return [
      [a, x, z],
      [x, b, y],
      [z, y, c],
      [x, y, z],
    ].map(v => ({ ...t, v }));
  });
}

/** Skulls and caps stand out against the sky, so they are made round: what lies above the brow, but no eyes or lids. */
function rounder(tris) {
  const top = Math.max(...tris.filter(t => t.slot === FACE).flatMap(t => t.v.map(v => v.p[1])));
  const fine = t => t.slot === GEAR || (t.slot === FACE && t.v.every(v => !v.t && v.p[1] > top - 0.13 && (v.p[1] > top - 0.07 || v.p[2] < 0.05)));
  return [...tris.filter(t => !fine(t)), ...finer(tris.filter(fine))];
}

/** Strips of hair lie one over the other, some turned inside out: light sees them as one surface, round about the head and the neck. */
function comb(tris) {
  const top = Math.max(...tris.filter(t => t.slot === FACE).flatMap(t => t.v.map(v => v.p[1])));
  for (const t of tris) {
    if (t.slot !== CARD) continue;
    for (const v of t.v) {
      const [x, y, z] = v.p;
      const out = unit([x, Math.max(0, y - (top - 0.12)), z - 0.01]);
      const side = Math.sign(dot(v.n, out)) || 1;
      v.n = unit(v.n.map((q, r) => q * side * 0.5 + out[r]));
    }
  }
}

/** whether a triangle belongs to an arm, from the shoulder down */
const ofArm = t => {
  const arm = j => (j >= ARM && j < THIGH) || (j >= WRIST && j < UMBRELLA);
  return t.v.reduce((q, v) => q + v.j.reduce((s, j, i) => s + (arm(j) ? v.w[i] : 0), 0), 0) > 1.5;
};
/** For what is painted on the trunk or on the sleeves: sleeves are marked by a place further out, see `arm` in people.wgsl. */
const APART = 0.2;
function sleeves(tris, slot, woman) {
  const M = STILL[+woman];
  for (const t of tris)
    if (t.slot === slot && ofArm(t))
      t.v = t.v.map(v => {
        const l = v.l ?? moved(M, v.p, v.j, v.w);
        return { ...v, l: [l[0] + Math.sign(l[0]) * APART, l[1], l[2]] };
      });
}

/** Points, triangles and levels of detail. Triangles with holes come last. `gear`: what they carry, made for each level by itself */
function build(tris, woman, wanted = LEVELS, gear = () => []) {
  const M = STILL[+woman];
  const index = new Map();
  const V = [];
  /** the body, the head, and what has holes; each is made simpler by itself */
  const parts = [[], [], []];
  /** the inside of jackets: from afar it is left out, or it would come through the cloth, which is coarser there */
  const inside = [];
  const held = wanted.map(() => []);
  const all = [tris, ...wanted.map((_, level) => gear(level))].flatMap((list, n) => list.map(t => [t, held[n - 1]]));
  for (const [t, own] of all)
    for (const v of t.v) {
      const l = v.l ?? moved(M, v.p, v.j, v.w);
      const row = { p: v.p, n: v.n, uv: v.uv, j: v.j, w: v.w, l, t: v.t ?? 1, dark: v.dark ?? 0, mouth: t.mouth, fix: v.fix, code: t.slot * 256 + t.layer, till: v.till || 9 };
      const key = [row.code, ...v.p.map(q => Math.round(q * 2e4)), ...v.n.map(q => Math.round(q * 60)), ...v.uv.map(q => Math.round(q * 8192)), v.j.join('.'), Math.round((v.t ?? 1) * 64)].join();
      let k = index.get(key);
      if (k === undefined) {
        k = V.length;
        index.set(key, k);
        V.push(row);
      }
      (own ?? (t.inner ? inside : parts[t.slot === CARD ? 2 : +(t.slot === FACE)])).push(k);
    }
  const P = Float32Array.from(V.flatMap(v => v.p));
  const attributes = Float32Array.from(V.flatMap(v => [...v.n, ...v.uv.map(q => q * 2), +ofArm({ v: [v, v, v] })]));
  const total = (parts.reduce((q, l) => q + l.length, 0) + inside.length) / 3;
  // where the head meets the clothes nothing may move, or a gap would open
  const seam = new Uint8Array(V.length);
  const places = parts.slice(0, 2).map(l => new Set(l.map(k => V[k].p.map(q => Math.round(q * 2e3)).join())));
  V.forEach((v, k) => {
    const p = v.p.map(q => Math.round(q * 2e3)).join();
    seam[k] = +(v.fix || (places[0].has(p) && places[1].has(p)));
  });
  const heads = wanted !== GUARD_LEVELS ? HEADS : wanted.map(most => (most * parts[1].length) / 3 / total);
  // small things are left out where nobody sees them, before they become splinters; and teeth
  const keep = (level, I) => I.filter((_, n) => {
    const t = [0, 1, 2].map(r => V[I[n - (n % 3) + r]]);
    return t.every(v => v.till > level) && !(level && t.every(v => v.mouth));
  });
  const levels = simpler({ V, P, attributes, parts, seam, wanted, heads, keep });
  levels[0][0] = Uint32Array.from([...levels[0][0], ...inside]);
  levels.forEach((l, level) => {
    l[0] = Uint32Array.from([...l[0], ...held[level]]);
  });
  const buf = Buffer.alloc(V.length * 32);
  const s16 = q => Math.max(-32767, Math.min(32767, Math.round((q / 2) * 32767)));
  const s8 = q => Math.max(-127, Math.min(127, Math.round(q * 127)));
  V.forEach((v, k) => {
    const o = k * 32;
    v.p.forEach((q, r) => buf.writeInt16LE(s16(q), o + r * 2));
    buf.writeInt16LE(v.code, o + 6);
    v.n.forEach((q, r) => buf.writeInt8(s8(q), o + 8 + r));
    buf.writeInt8(Math.min(127, Math.round(v.t * 64)), o + 11);
    v.uv.forEach((q, r) => buf.writeUInt16LE(Math.max(0, Math.min(65535, Math.round(q * 65535))), o + 12 + r * 2));
    const w = v.w.map(q => Math.round(q * 255));
    w[0] += 255 - w.reduce((a, b) => a + b, 0);
    v.j.forEach((q, r) => buf.writeUInt8(q, o + 16 + r));
    w.forEach((q, r) => buf.writeUInt8(q, o + 20 + r));
    v.l.forEach((q, r) => buf.writeInt16LE(s16(q), o + 24 + r * 2));
    buf.writeInt16LE(Math.round(v.dark * 127) * 258, o + 30);
  });
  return { buf, n: V.length, levels };
}

// ---- things made from code: the greatcoat, umbrellas and telephones
/** triangles of a Shape; `place` gives a point its place in the mesh, its bones and weights */
function made(m, place) {
  const n8 = new Int8Array(m.v.buffer);
  const u8 = new Uint8Array(m.v.buffer);
  const at = k => {
    const p = [...m.v.slice(k * 8, k * 8 + 3)];
    const e = u8.slice(k * 32 + 28, k * 32 + 32);
    const n = [0, 1, 2].map(r => n8[k * 32 + 12 + r] / 127);
    return { ...place(p, n, e), l: p, uv: [0, 0], t: u8[k * 32 + 24] / 200, slot: e[3] };
  };
  const tris = [];
  for (let k = 0; k < m.i.length; k += 3) {
    const v = [at(m.i[k]), at(m.i[k + 1]), at(m.i[k + 2])];
    tris.push({ v, slot: v[0].slot, layer: 0 });
  }
  return tris;
}
const rigid = bone => (p, n) => ({ p, n, j: [bone, 0, 0, 0], w: [1, 0, 0, 0] });
/** what people carry; it is only drawn where its bone has a size, and bags, hats and scarves where their colour says so. `k`: number of the build */
const things = (k, tris) => level => {
  const out = [...carried.umbrella(level, EXTRA, UMBRELLA, worn), ...carried.telephone(level, EXTRA, SCREEN, PHONE, worn)];
  const wants = worn.EXTRAS[k];
  if (wants) out.push(...carried.extras(level, tris, { slots: { ...cast, ...worn }, bones: rig, layers: worn, wants, woman: !!LOOKS[k].woman, arm: ofArm }));
  return out;
};

/** The greatcoat is made with the arms down; here it is laid round the spread arms of the avatars, bone by bone. */
function coat() {
  const from = figure.PLACES;
  const to = rigs.men.mesh;
  const [A, B] = [from, to].map(J => {
    const F = new Float64Array(180);
    rig.plain(J, [0, 0, 1, 0, 0, 1], 0, F);
    return F;
  });
  const mid = (J, a) => [0, 1, 2].map(r => (J[a * 3 + r] + J[a * 3 + 3 + r]) / 2);
  const at = (J, j) => J.slice(j * 3, j * 3 + 3);
  const far = (a, b) => Math.hypot(...a.map((q, k) => q - b[k]));
  /** old bone: frame, where it begins and ends */
  const bone = b => {
    if (b === 0) return [PELVIS, J => mid(J, 7), J => mid(J, 1)];
    if (b === 1) return [CHEST, J => mid(J, 1), J => mid(J, 7)];
    if (b === 2) return [SKULL, J => at(J, 0)];
    const s = (b + 1) % 2;
    if (b < 5) return [ARM + s, J => at(J, 1 + s), J => at(J, 3 + s)];
    if (b < 7) return [FOREARM + s, J => at(J, 3 + s), J => at(J, 5 + s)];
    if (b < 9) return [THIGH + s, J => at(J, 7 + s), J => at(J, 9 + s)];
    if (b < 11) return [CALF + s, J => at(J, 9 + s), J => at(J, 11 + s)];
    return [FOOT + s, J => at(J, 11 + s)];
  };
  const carry = (b, p, n) => {
    const [f, start, end] = bone(b);
    const o = start(from);
    const q = start(to);
    const k = end ? far(q, end(to)) / far(o, end(from)) : 1;
    const g = f * 9;
    const local = (v, along) => [0, 1, 2].map(c => (A[g + c * 3] * v[0] + A[g + c * 3 + 1] * v[1] + A[g + c * 3 + 2] * v[2]) * (c === 1 ? along : 1));
    const world = v => [0, 1, 2].map(r => B[g + r] * v[0] + B[g + 3 + r] * v[1] + B[g + 6 + r] * v[2]);
    const wide = b < 2 ? 1.06 : 1;
    const x = local(p.map((v, r) => v - o[r]), k);
    x[0] *= wide;
    x[2] *= wide;
    return { p: world(x).map((v, r) => v + q[r]), n: world(local(n, 1)) };
  };
  return made(figure.guardsman(0), (p, n, e) => {
    if (e[0] === 13) return rigid(UMBRELLA)(p, n);
    const w = e[2] / 255;
    const [a, b] = [carry(e[0], p, n), carry(e[1], p, n)];
    if (e[0] === 0 && p[1] < 0.95) {
      // the skirt of the coat: as long in the middle as on the thighs
      const [l, r] = [carry(7, p, n), carry(8, p, n)];
      const f = smooth(0.95, 0.8, p[1]);
      a.p = a.p.map((q, k) => q * (1 - f) + ((l.p[k] + r.p[k]) / 2) * f);
    }
    const mix = (x, y) => x.map((q, r) => q * (1 - w) + y[r] * w);
    const S = new Map();
    const add = (k, v) => v > 0 && S.set(k, (S.get(k) ?? 0) + v);
    for (const [old, v] of [
      [e[0], 1 - w],
      [e[1], w],
    ]) {
      if (old > 1) {
        add(bone(old)[0], v);
        continue;
      }
      // the trunk bends in four places
      const u = Math.min(3, Math.max(0, (p[1] - 0.98) / 0.115));
      const k = Math.min(2, Math.floor(u));
      add([PELVIS, SPINE, SPINE1, CHEST][k], v * (1 - (u - k)));
      add([PELVIS, SPINE, SPINE1, CHEST][k + 1], v * (u - k));
    }
    const l = [...S].sort((x, y) => y[1] - x[1]).slice(0, 4);
    const sum = l.reduce((q, x) => q + x[1], 0);
    while (l.length < 4) l.push([0, 0]);
    return { p: mix(a.p, b.p), n: mix(a.n, b.n), j: l.map(x => x[0]), w: l.map(x => x[1] / sum) };
  });
}

/** bones and shares of the point that lies nearest to p */
function nearest(points, p) {
  const far = v => (v.p[0] - p[0]) ** 2 + (v.p[1] - p[1]) ** 2 + (v.p[2] - p[2]) ** 2;
  const { j, w } = points.reduce((a, b) => (far(b) < far(a) ? b : a));
  return { j, w };
}
/** How far these triangles reach from the middle of the body, at an angle (0 in front, to their left) and a height. */
function outside(tris) {
  return (a, y) => {
    const d = [Math.sin(a), Math.cos(a)];
    let best = 0.05;
    for (const t of tris) {
      // seen along the ray a triangle is flat: beside it, and up
      const [A, B, C] = t.v.map(v => [v.p[0] * d[1] - v.p[2] * d[0], v.p[1] - y, v.p[0] * d[0] + v.p[2] * d[1]]);
      const f = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
      if (!f) continue;
      const u = (B[0] * C[1] - B[1] * C[0]) / f;
      const v = (C[0] * A[1] - C[1] * A[0]) / f;
      if (u >= 0 && v >= 0 && u + v <= 1) best = Math.max(best, A[2] * u + B[2] * v + C[2] * (1 - u - v));
    }
    return best;
  };
}
/** Laced boots in place of the shoes of an avatar, which they bend with: each point does as the nearest one of the shoe did. */
function shod(shoes, lugs) {
  const old = shoes.flatMap(t => t.v);
  const feet = [1, -1].map(s => footOf(old.filter(v => v.p[0] * s > 0).map(v => v.p), s > 0));
  const tris = made(boots(feet, lugs), (p, n, e) => ({ p, n, ...nearest(old, p), till: e[2] }));
  for (const t of tris) for (const v of t.v) delete v.l;
  return tris;
}

// ---- everybody
const files = [];
const pictures = new Map();
/** the number of a picture in the list; `crop`: part of it, enlarged */
const layer = (name, make) => {
  if (!pictures.has(name)) {
    pictures.set(name, files.length);
    files.push(name);
    if (!only || only.split(',').some(q => name.startsWith(q))) make(join(out, name));
  }
  return pictures.get(name);
};
const folderOf = path => {
  const dir = join(box, 'Assets/Avatars', path, 'Textures');
  const all = readdirSync(dir);
  return (part, kind) => {
    // not the glasses, which are called f015_glasses_opacity_color
    const f = all.find(n => n.replace(/^[a-z]+\d+_/i, '') === `${part}_${kind}.tga`);
    return f && join(dir, f);
  };
};
const chunks = [];
const people = [];
let at = 0;
const store = b => {
  chunks.push(b);
  at += b.length;
};
const LEGS_OF = 'Adults/Male_Adult_10';

LOOKS.forEach((look, k) => {
  const woman = !!look.woman;
  const files0 = folderOf(look.avatar);
  const name = look.avatar.split('/')[1].toLowerCase().replaceAll('_', '-');
  let tris = avatar(look.avatar, woman);
  let shade;
  /** boots made from code */ let on = [];
  tris = tris.filter(t => ['body', 'head', look.neat ? 'head' : 'opacity', 'hat'].includes(t.picture));
  sort(tris, look, picture(files0('body', 'color')));
  comb(tris);
  if (k === ME) {
    // chest, arms and head of the one, trousers and shoes of the other
    const other = avatar(LEGS_OF, false);
    const files1 = folderOf(LEGS_OF);
    sort(other, { plain: ['lower'] }, picture(files1('body', 'color')));
    tris = [...tris.filter(t => t.slot !== LEGS && t.slot !== FEET && !(t.slot === HANDS && held(t, THIGH, CALF) + held(t, FOOT, TOE) > 0.5)), ...other.filter(t => t.picture === 'body' && (t.slot === LEGS || t.slot === FEET))];
    fitted(tris, picture(files0('body', 'color')));
    tris = rounder(finer(tris));
    trimmed(tris);
    draped(tris);
    tris = [...tris.filter(t => t.slot !== LEGS), ...finer(tris.filter(t => t.slot === LEGS))];
    shade = layersOf.player(tris, { files: files0, legs: files1, layer });
  } else {
    if (k === GUARD) {
      on = shod(tris.filter(t => t.slot === FEET), false);
      tris = tris.filter(t => t.slot === FACE || (t.slot === HANDS && t.v.some(v => v.j.some((j, i) => v.w[i] > 0.02 && (j === HAND || j === HAND + 1 || j >= FINGERS)))));
      tris.push(...longer(tris.filter(t => t.slot === FACE)));
      const gear = coat();
      fit(tris, gear);
      tris.push(...gear);
    }
    if (k === COURIER) tris = tris.filter(t => t.slot !== FACE);
    if (k === POLICEMAN || k === POLICEWOMAN) on = shod(tris.filter(t => t.slot === FEET), true);
    shade = layersOf.usual(tris, { look, name, files: files0, layer, police: k === POLICEMAN || k === POLICEWOMAN });
    if (k === COURIER) {
      const face = bare(avatar(look.head, false).filter(t => t.picture === 'head'));
      for (const t of face) t.slot = FACE;
      layersOf.usual(face, { look: {}, name: look.head.split('/')[1].toLowerCase().replaceAll('_', '-'), files: folderOf(look.head), layer });
      tris.push(...face);
    }
  }
  if (k !== ME) tris = rounder(tris);
  if (k < CIVIL) linings(tris, LEGS, TOP);
  if (look.hem) tucked(tris, t => t.slot === LEGS, look.hem);
  if (k < CIVIL) tris = rounded(tris, t => t.slot === TOP || t.slot === LEGS, 0.075);
  // his cap is on the picture of his head
  const capped = v => v.uv[0] > 0.3 && v.uv[1] > 0.66 && v.p[1] > 1.6;
  if (k === POLICEMAN) for (const t of tris) if (t.slot === FACE && t.v.every(capped)) t.slot = GEAR;
  if (k === POLICEMAN || k === POLICEWOMAN) tris = under(tris);
  hollows(tris, t => t.slot >= TOP && t.slot !== CARD);
  hollows(tris.filter(t => t.slot !== CARD), t => t.slot === FACE, 0.07, (v, sees) => (v.dark = 1 - sees)); // eyes under their lids, ears, nostrils, the throat
  if (k === COURIER) tris.push(...turban(tris.filter(t => t.slot === FACE), SKULL, EXTRA));
  if (k === POLICEMAN || k === POLICEWOMAN) {
    sleeves(tris, TOP, woman);
    const cloth = tris.filter(t => (t.slot === TOP || t.slot === LEGS) && !ofArm(t)).flatMap(t => t.v);
    const around = (a, y) => {
      const near = cloth.filter(v => Math.abs(v.p[1] - y) < 0.035 && Math.cos(Math.atan2(v.p[0], v.p[2]) - a) > 0.96);
      return Math.max(0.05, ...near.map(v => Math.hypot(v.p[0], v.p[2])));
    };
    const close = outside(tris.filter(t => (t.slot === TOP || t.slot === LEGS) && !ofArm(t)));
    const carried = made(duty(around, close, woman ? 0.985 : 0.975), (p, n, e) => ({
      ...(e[0] === CLINGS ? { p, n, ...nearest(cloth, p) } : rigid(PELVIS)(p, n)),
      till: e[2],
    }));
    tris.push(...carried);
  }
  if (k === GUARD) sleeves(tris, UPPER, woman);
  if (k === COURIER) sleeves(tris, TOP, woman);
  // of the shoes only the shafts stay, inside the trousers
  if (on.length) tris = [...tris.filter(t => t.slot !== FEET || t.v.every(v => v.p[1] > 0.085)), ...on];
  const m = build(tris, woman, k === GUARD ? GUARD_LEVELS : k === POLICEMAN || k === POLICEWOMAN ? POLICE_LEVELS : LEVELS, k < CIVIL || k === ME ? things(k, tris) : undefined);
  const first = at / 32;
  store(m.buf);
  people.push({ v0: first, n: m.n, lods: m.levels, shade });
  console.log(k, look.name, m.n, 'points', m.levels.map(([a, b]) => `${a.length / 3}+${b.length / 3}`).join(' '));
});
/** A head without what its cap hides: skin and hair would look through the cap where both are made of fewer triangles. */
function under(tris) {
  const cap = tris.filter(t => t.slot === GEAR).map(t => t.v.map(v => v.p));
  const less = (a, b) => a.map((q, r) => q - b[r]);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  /** whether there is cap in this direction */
  const meets = (o, d) =>
    cap.some(([a, b, c]) => {
      const [e, f, s] = [less(b, a), less(c, a), less(o, a)];
      const [h, q] = [cross(d, f), cross(s, e)];
      const det = dot(e, h);
      const [u, v, far] = [dot(s, h) / det, dot(d, q) / det, dot(f, q) / det];
      return u >= 0 && v >= 0 && u + v <= 1 && far > -0.004 && far < 0.16;
    });
  const known = new Map();
  const hidden = v => {
    const key = v.p.map(q => q.toFixed(5)).join();
    if (!known.has(key)) {
      const [x, , z] = unit([v.p[0] + 1e-5, 0, v.p[2] - 0.02]);
      // up, to the side, and down past the peak, below which the brow is seen
      known.set(key, [[0, 1, 0], [x, 0.3, z], [x, -0.45, z]].every(d => meets(v.p, unit(d))));
    }
    return known.get(key);
  };
  return tris.filter(t => t.slot !== FACE || !t.v.every(hidden));
}
/** The neck goes on down into the collar: it ends where the shirt of the avatar began. */
function longer(face) {
  const rim = rims(face, p => p.map(q => Math.round(q * 2e4)).join());
  // it ends higher behind than in front
  const open = v => v.p[1] < (v.p[2] < 0.03 ? 1.66 : 1.57);
  // a ring where the collar is fitted, see below, and one inside the coat
  const ring = v => ({ ...v, p: [v.p[0], Math.min(v.p[1] - 0.001, 1.545), v.p[2]] });
  const low = v => ({ ...v, p: [v.p[0] * 0.9, 1.45, v.p[2] * 0.9] });
  return face.flatMap(t =>
    [0, 1, 2].flatMap(k => {
      const [a, b] = [t.v[k], t.v[(k + 1) % 3]];
      if (!open(a) || !open(b) || !rim(a, b)) return [];
      const rows = [a, ring(a), low(a)].map((v, n) => [v, [b, ring(b), low(b)][n]]);
      return [0, 1].flatMap(n => [
        { ...t, v: [rows[n][1], rows[n][0], rows[n + 1][0]] },
        { ...t, v: [rows[n][1], rows[n + 1][0], rows[n + 1][1]] },
      ]);
    }),
  );
}
/** The cap of the guard sits on the head of the avatar, and no hair looks out of it. */
function fit(tris, gear) {
  const cap = gear.filter(t => t.v.every(v => v.j[0] === SKULL && v.l[1] > 1.6));
  const heads = tris.flatMap(t => (t.slot === FACE ? t.v : []));
  // the collar stands up round the neck of the avatar
  const near = heads.filter(v => v.p[1] > 1.53 && v.p[1] < 1.56);
  const [n0, n1, n2, n3] = [0, 2].flatMap(r => [Math.min(...near.map(v => v.p[r])), Math.max(...near.map(v => v.p[r]))]);
  const [cx, cz, kx, kz] = [(n0 + n1) / 2, (n2 + n3) / 2, ((n1 - n0) / 2 + 0.004) / 0.06, ((n3 - n2) / 2 + 0.004) / 0.06];
  const moved = new Set();
  for (const t of gear)
    for (const v of t.v) {
      if (moved.has(v) || t.slot !== UPPER || v.l[1] < 1.415 || Math.hypot(v.l[0], v.l[2] + 0.01) > 0.115) continue;
      moved.add(v);
      const f = smooth(1.415, 1.45, v.l[1]);
      const to = [cx + v.l[0] * kx, v.p[1] + 0.035, cz + (v.l[2] + 0.01) * kz];
      v.p = v.p.map((q, r) => q * (1 - f) + to[r] * f);
    }
  const Y = 1.715; // the forehead of the avatars, under the brim
  const ring = heads.filter(v => Math.abs(v.p[1] - Y) < 0.012);
  const span = (r, f) => f(...ring.map(v => v.p[r]));
  const [x0, x1, z0, z1] = [span(0, Math.min), span(0, Math.max), span(2, Math.min), span(2, Math.max)];
  const c = [(x0 + x1) / 2, (z0 + z1) / 2];
  const wide = [(x1 - x0) / 2 / 0.0745, (z1 - z0) / 2 / 0.0955];
  const done = new Set();
  for (const t of cap)
    for (const v of t.v) {
      if (done.has(v)) continue;
      done.add(v);
      v.p = [c[0] + v.l[0] * wide[0], Y + (v.l[1] - 1.68) * 1.05, c[1] + (v.l[2] + 0.001) * wide[1]];
    }
  for (const v of heads)
    if (v.p[1] > Y - 0.005 && !done.has(v)) {
      done.add(v);
      const f = smooth(Y - 0.005, Y + 0.02, v.p[1]);
      const s = 1 - 0.12 * f;
      v.p = [c[0] + (v.p[0] - c[0]) * s, Math.min(Y + 0.06, v.p[1]), c[1] + (v.p[2] - c[1]) * s];
    }
}

await written();
const indices = [];
let i0 = 0;
const table = people.map(({ v0, lods }) => ({
  v0,
  lods: lods.map(([a, b]) => {
    const o = { i0, n: a.length, holes: b.length };
    for (const l of [a, b]) {
      const u = Uint16Array.from(l);
      indices.push(Buffer.from(u.buffer));
    }
    i0 += a.length + b.length;
    return o;
  }),
}));
// how bright the cloth is that wardrobe.ts dyes
if (only !== 'mesh') writeFileSync(join(root, 'src/human/shades.json'), `[\n${people.map(p => `  [${p.shade.map(v => +v.toFixed(4)).join(', ')}]`).join(',\n')}\n]\n`);
const head = Buffer.from(JSON.stringify({ points: at / 32, people: table, pictures: files }));
const pad = Buffer.alloc((4 - ((4 + head.length) % 4)) % 4, 32);
const length = Buffer.alloc(4);
length.writeUInt32LE(head.length + pad.length);
const whole = gzipSync(Buffer.concat([length, head, pad, ...chunks, ...indices]), { level: 9 });
writeFileSync(join(out, 'people.bin'), whole);
console.log(`${at / 32} points, ${i0 / 3} triangles, ${files.length} pictures, ${(whole.length / 1e6).toFixed(1)} MB`);
await vite.close();
