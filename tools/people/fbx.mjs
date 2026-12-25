// Reads the parts of a binary FBX file that tools/people needs: meshes with their skins, the skeleton, and one animation.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { euler, mul, trs } from './matrix.mjs';

/** The file as nodes: { name, props, kids } */
function parse(b) {
  if (b.toString('latin1', 0, 18) !== 'Kaydara FBX Binary') throw new Error('Not a binary FBX file');
  const wide = b.readUInt32LE(23) >= 7500;
  const num = o => (wide ? Number(b.readBigUInt64LE(o)) : b.readUInt32LE(o));
  const W = wide ? 8 : 4;
  const SIZE = { f: 4, d: 8, l: 8, i: 4, b: 1 };
  const TYPE = { f: Float32Array, d: Float64Array, l: BigInt64Array, i: Int32Array, b: Uint8Array };
  const node = at => {
    const end = num(at);
    if (!end) return [null, at + W * 3 + 1];
    const count = num(at + W);
    const nameLen = b[at + W * 3];
    let o = at + W * 3 + 1;
    const name = b.toString('latin1', o, (o += nameLen));
    const props = [];
    for (let k = 0; k < count; k++) {
      const t = String.fromCharCode(b[o++]);
      if (t === 'Y') (props.push(b.readInt16LE(o)), (o += 2));
      else if (t === 'C') props.push(b[o++]);
      else if (t === 'I') (props.push(b.readInt32LE(o)), (o += 4));
      else if (t === 'F') (props.push(b.readFloatLE(o)), (o += 4));
      else if (t === 'D') (props.push(b.readDoubleLE(o)), (o += 8));
      else if (t === 'L') (props.push(Number(b.readBigInt64LE(o))), (o += 8));
      else if (t === 'S' || t === 'R') {
        const n = b.readUInt32LE(o);
        props.push(t === 'S' ? b.toString('latin1', o + 4, o + 4 + n) : b.subarray(o + 4, o + 4 + n));
        o += 4 + n;
      } else {
        const [n, packed, bytes] = [0, 4, 8].map(q => b.readUInt32LE(o + q));
        const raw = b.subarray(o + 12, o + 12 + (packed ? bytes : n * SIZE[t]));
        const data = Uint8Array.from(packed ? inflateSync(raw) : raw);
        props.push(new TYPE[t](data.buffer, 0, n));
        o += 12 + raw.length;
      }
    }
    const kids = [];
    while (o < end) {
      const [k, next] = node(o);
      o = next;
      if (!k) break;
      kids.push(k);
    }
    return [{ name, props, kids }, end];
  };
  const top = [];
  for (let o = 27; o < b.length - 200; ) {
    const [n, next] = node(o);
    if (!n) break;
    top.push(n);
    o = next;
  }
  return top;
}
export const kid = (n, name) => n?.kids.find(k => k.name === name);
const val = (n, name) => kid(n, name)?.props[0];
const clean = s => s.split('\0')[0];
/** one of the Properties70 of an object */
const prop = (n, name) => kid(n, 'Properties70')?.kids.find(k => k.props[0] === name)?.props.slice(4);
const TICKS = 46186158000;

export function load(file) {
  const top = parse(readFileSync(file));
  const objects = new Map();
  for (const n of top.find(n => n.name === 'Objects').kids) objects.set(n.props[0], n);
  const down = new Map();
  const up = new Map();
  for (const { props } of top.find(n => n.name === 'Connections').kids) {
    const [, a, z, slot] = props;
    if (!down.has(z)) down.set(z, []);
    down.get(z).push([a, slot]);
    if (!up.has(a)) up.set(a, []);
    up.get(a).push([z, slot]);
  }
  const under = (id, name) => (down.get(id) ?? []).map(([a, slot]) => ({ id: a, n: objects.get(a), slot })).filter(o => o.n?.name === name);

  // ---- the skeleton: everything that has a place
  const models = new Map();
  for (const [id, n] of objects) {
    if (n.name !== 'Model') continue;
    const get = (k, or) => prop(n, k) ?? or;
    models.set(id, {
      id,
      name: clean(n.props[1]),
      kind: n.props[2],
      t: get('Lcl Translation', [0, 0, 0]),
      r: get('Lcl Rotation', [0, 0, 0]),
      s: get('Lcl Scaling', [1, 1, 1]),
      pre: get('PreRotation', [0, 0, 0]),
      post: get('PostRotation', [0, 0, 0]),
      /** moves the mesh only */
      own: ['Translation', 'Rotation', 'Scaling'].map(k => get(`Geometric${k}`, k === 'Scaling' ? [1, 1, 1] : [0, 0, 0])),
      parent: null,
      curves: {},
    });
  }
  for (const m of models.values()) m.parent = (up.get(m.id) ?? []).map(([z]) => models.get(z)).find(Boolean) ?? null;

  // ---- animation
  let start = Infinity;
  let end = -Infinity;
  for (const [id, n] of objects) {
    if (n.name !== 'AnimationCurveNode') continue;
    const to = (up.get(id) ?? []).find(([z, slot]) => models.has(z) && slot);
    if (!to) continue;
    const key = { 'Lcl Translation': 't', 'Lcl Rotation': 'r' }[to[1]];
    if (!key) continue;
    const c = (models.get(to[0]).curves[key] = {});
    for (const { n: curve, slot } of under(id, 'AnimationCurve')) {
      const time = Array.from(val(curve, 'KeyTime'), q => Number(q) / TICKS);
      c['XYZ'.indexOf(slot[2])] = { time, value: val(curve, 'KeyValueFloat') };
      start = Math.min(start, time[0]);
      end = Math.max(end, time[time.length - 1]);
    }
  }
  const at = (c, t) => {
    let k = 0;
    while (k < c.time.length - 2 && c.time[k + 1] < t) k++;
    const u = Math.min(1, Math.max(0, (t - c.time[k]) / (c.time[k + 1] - c.time[k] || 1)));
    return c.value[k] + ((c.value[k + 1] ?? c.value[k]) - c.value[k]) * u;
  };
  /** where a model is, at a time or as saved */
  const world = (t, memo = new Map()) => {
    const go = m => {
      if (memo.has(m)) return memo.get(m);
      const v = key => m[key].map((q, k) => (t !== undefined && m.curves[key]?.[k] ? at(m.curves[key][k], t) : q));
      const local = trs(v('t'), mul(euler(m.pre), euler(v('r'))), m.s);
      const w = m.parent ? mul(go(m.parent), local) : local;
      memo.set(m, w);
      return w;
    };
    for (const m of models.values()) go(m);
    return new Map([...memo].map(([m, w]) => [m.name, w]));
  };

  // ---- meshes
  const meshes = () =>
    [...models.values()].flatMap(m =>
      under(m.id, 'Geometry').map(({ id, n }) => {
        const layer = name => kid(n, name);
        const uv = layer('LayerElementUV');
        const nor = layer('LayerElementNormal');
        const mat = layer('LayerElementMaterial');
        const skin = under(id, 'Deformer')[0];
        const bones = under(skin?.id, 'Deformer').map(({ id: c, n: cluster }) => ({
          name: models.get((down.get(c) ?? []).find(([a]) => models.has(a))?.[0])?.name,
          index: val(cluster, 'Indexes') ?? [],
          weight: val(cluster, 'Weights') ?? [],
          /** the mesh and the bone when the skin was made */
          mesh: mul(val(cluster, 'Transform'), trs(m.own[0], euler(m.own[1]), m.own[2])),
          link: val(cluster, 'TransformLink'),
        }));
        return {
          name: m.name,
          p: val(n, 'Vertices'),
          poly: val(n, 'PolygonVertexIndex'),
          uv: { v: val(uv, 'UV'), i: val(uv, 'UVIndex') },
          n: { v: val(nor, 'Normals'), i: val(nor, 'NormalsIndex'), by: val(nor, 'MappingInformationType') },
          mat: { v: val(mat, 'Materials'), by: val(mat, 'MappingInformationType') },
          mats: under(m.id, 'Material').map(o => clean(o.n.props[1])),
          bones,
        };
      }),
    );
  return { models, world, meshes, start, end };
}
