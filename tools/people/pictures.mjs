// The pictures of the people, for avatars.mjs: reads those of the avatars, finds which cloth can be dyed, and writes two files for each layer:
// `-color.avif`, and `-relief.avif` with the slope of the surface in red and green. What blue is depends on the layer: on a body how far the cloth takes
// a dye, on a head whether it is hair and how oily skin is (hair.mjs), on hair how dense it is. src/human/skins.ts puts blue into the alpha of the colour.
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { cpus } from 'node:os';
import { FACE, FEET, HANDS, LEGS, TOP, CARD, GEAR } from '../../src/human/cast.ts';
import { badge, project, word } from './finish.mjs';
import { coat } from './hair.mjs';
import { plumb, sewn } from './player.mjs';

const SIZE = 1024;
const clamp = q => Math.max(0, Math.min(1, q));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const line = q => (q / 255) ** 2.2;
const light = (d, o) => line(d[o]) * 0.2126 + line(d[o + 1]) * 0.7152 + line(d[o + 2]) * 0.0722;

/** a picture as red, green, blue, alpha, `size` wide and high */
export function picture(file, size = SIZE) {
  const args = ['-v', 'error', '-i', file, '-vf', `scale=${size}:${size}:flags=area,format=rgba`, '-f', 'rawvideo', '-'];
  const d = execFileSync('ffmpeg', args, { maxBuffer: 1 << 28 });
  return { d, size, at: (u, v) => at(d, size, u, v) };
}
function at(d, size, u, v) {
  const x = Math.min(size - 1, Math.max(0, Math.floor(u * size)));
  const y = Math.min(size - 1, Math.max(0, Math.floor(v * size)));
  return [...d.subarray((y * size + x) * 4, (y * size + x) * 4 + 3)];
}
const empty = size => ({ d: Buffer.alloc(size * size * 4, 255), size });

const jobs = [];
/** Writes the pictures that were saved, several at a time. */
export async function written() {
  const next = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const p = spawn('ffmpeg', job.args, { stdio: ['pipe', 'inherit', 'inherit'] });
      p.stdin.end(job.d);
      const [code] = await once(p, 'close');
      if (code) throw new Error(`Could not write ${job.args.at(-1)}`);
    }
  };
  await Promise.all(cpus().map(next));
}
/** `quality`: the lower, the better */
function save(p, file, quality) {
  const raw = ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${p.size}x${p.size}`, '-i', '-'];
  const way = ['-vf', 'scale=out_color_matrix=bt709:out_range=full,format=yuv444p', '-color_range', 'pc', '-colorspace', 'bt709'];
  const tags = ['-color_primaries', 'bt709', '-color_trc', 'iec61966-2-1', '-c:v', 'libaom-av1', '-still-picture', '1', '-usage', 'allintra'];
  jobs.push({ d: p.d, args: ['-v', 'error', '-y', ...raw, ...way, ...tags, '-cpu-used', '6', '-crf', String(quality), '-b:v', '0', file] });
}
function cut(p, [u, v, w]) {
  const n = Math.round(p.size * w);
  const [x0, y0] = [Math.round(u * p.size), Math.round(v * p.size)];
  const o = empty(n);
  for (let y = 0; y < n; y++) p.d.copy(o.d, y * n * 4, ((y0 + y) * p.size + x0) * 4, ((y0 + y) * p.size + x0 + n) * 4);
  return o;
}
function half(p) {
  const n = p.size / 2;
  const o = empty(n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      for (let c = 0; c < 4; c++) {
        const k = (y * 2 * p.size + x * 2) * 4 + c;
        o.d[(y * n + x) * 4 + c] = (p.d[k] + p.d[k + 4] + p.d[k + p.size * 4] + p.d[k + p.size * 4 + 4] + 2) >> 2;
      }
  return o;
}

/** which slot each point of the picture belongs to, a little beyond the edges, too */
function areas(tris, size, around = 5) {
  const o = new Uint8Array(size * size);
  for (const t of tris) {
    const [a, b, c] = t.v.map(v => v.uv.map(q => q * size));
    const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
    const x1 = Math.min(size - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
    const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
    const y1 = Math.min(size - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
    const f = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (!f) continue;
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const [X, Y] = [x + 0.5, y + 0.5];
        const p = ((b[0] - X) * (c[1] - Y) - (b[1] - Y) * (c[0] - X)) / f;
        const q = ((c[0] - X) * (a[1] - Y) - (c[1] - Y) * (a[0] - X)) / f;
        if (p >= -0.02 && q >= -0.02 && p + q <= 1.02) o[y * size + x] = t.slot;
      }
  }
  let from = o;
  for (let n = 0; n < around; n++) {
    const to = from.slice();
    for (let y = 1; y < size - 1; y++)
      for (let x = 1; x < size - 1; x++) {
        const k = y * size + x;
        if (!from[k]) to[k] = from[k - 1] || from[k + 1] || from[k - size] || from[k + size];
      }
    from = to;
  }
  return from;
}

/** The colours of one cloth, evened out over `wide` points, for one that is woven of several. */
function blurred({ d, size }, map, slot, wide) {
  let from = new Float32Array(size * size * 4);
  for (let k = 0; k < size * size; k++) if (map[k] === slot) for (let c = 0; c < 4; c++) from[k * 4 + c] = c < 3 ? d[k * 4 + c] : 1;
  for (const step of [1, size]) {
    const to = new Float32Array(from.length);
    for (let line = 0; line < size; line++) {
      const o = line * (step === 1 ? size : 1);
      const sum = [0, 0, 0, 0];
      for (let n = -wide; n < size; n++) {
        for (let c = 0; c < 4; c++) {
          if (n + wide < size) sum[c] += from[(o + (n + wide) * step) * 4 + c];
          if (n - wide - 1 >= 0) sum[c] -= from[(o + (n - wide - 1) * step) * 4 + c];
          if (n >= 0) to[(o + n * step) * 4 + c] = sum[c];
        }
      }
    }
    from = to;
  }
  const o = Buffer.from(d);
  for (let k = 0; k < size * size; k++) if (map[k] === slot && from[k * 4 + 3] > 0.5) for (let c = 0; c < 3; c++) o[k * 4 + c] = from[k * 4 + c] / from[k * 4 + 3];
  return o;
}
/** How far each point takes a dye: like the cloth that there is most of. Returns the mask and how light that cloth is. */
function dyed(p, map, slot, all, wide = 0) {
  const { size } = p;
  const d = wide ? blurred(p, map, slot, wide) : p.d;
  const tone = o => {
    const s = d[o] + d[o + 1] + d[o + 2] + 1;
    return [d[o] / s, d[o + 1] / s];
  };
  const list = [];
  for (let k = 0; k < size * size; k += 7) if (map[k] === slot) list.push(k * 4);
  const mask = new Float32Array(size * size);
  if (!list.length) return { mask, shade: 0 };
  const middle = l => l.sort((a, b) => a - b)[l.length >> 1];
  const [r, g] = [0, 1].map(c => middle(list.map(o => tone(o)[c])));
  const usual = middle(list.map(o => light(d, o)));
  let sum = 0;
  let n = 0;
  for (let k = 0; k < size * size; k++) {
    if (map[k] !== slot) continue;
    const o = k * 4;
    const [a, b] = tone(o);
    const l = light(d, o);
    const dark = Math.min(1, (d[o] + d[o + 1] + d[o + 2]) / 130);
    const off = Math.hypot(a - r, b - g) * dark;
    const m = all ? 1 : (1 - smooth(0.045, 0.09, off)) * (1 - smooth(5, 9, l / (usual + 0.004)));
    mask[k] = m;
    sum += l * m;
    n += m;
  }
  return { mask, shade: sum / (n || 1) };
}
/** Puts what is `by` further over a patch, so that a badge or a word is gone. In shares of the picture. */
function mend(p, [u, v, w, h], [du, dv]) {
  const { d, size } = p;
  const from = Buffer.from(d);
  for (let y = Math.floor((v - h) * size); y < (v + h) * size; y++)
    for (let x = Math.floor((u - w) * size); x < (u + w) * size; x++) {
      const e = Math.max(Math.abs(x / size - u) / w, Math.abs(y / size - v) / h);
      const m = 1 - smooth(0.8, 1, e);
      const o = (y * size + x) * 4;
      const q = ((y + Math.round(dv * size)) * size + x + Math.round(du * size)) * 4;
      for (let c = 0; c < 3; c++) d[o + c] = from[o + c] * (1 - m) + from[q + c] * m;
    }
}
const PATCHES = {
  'security-male-01': [
    [[0.153, 0.522, 0.036, 0.036], [0, 0.085]],
    [[0.858, 0.522, 0.036, 0.036], [0, 0.085]],
    [[0.555, 0.461, 0.03, 0.013], [0, -0.03]],
  ],
  'security-female-01': [
    [[0.497, 0.252, 0.08, 0.026], [0, -0.06]],
    [[0.405, 0.486, 0.032, 0.02], [0, 0.05]],
  ],
};

/** The jacket of the courier is blue, grey and black. Blue and grey become equally light, so that both take the same dye; the black yoke stays. */
function oneCloth(p, map) {
  const { d, size } = p;
  const LIGHT = 0.3;
  const kind = o => {
    const blue = smooth(0.25, 0.5, (d[o + 2] - d[o]) / (d[o + 2] + d[o] + 12));
    const grey = (1 - blue) * smooth(0.03, 0.12, light(d, o));
    return [blue, grey];
  };
  const lists = [[], []];
  for (let k = 0; k < size * size; k += 5) if (map[k] === TOP) kind(k * 4).forEach((q, n) => q > 0.95 && lists[n].push(light(d, k * 4)));
  const usual = lists.map(l => l.sort((a, b) => a - b)[l.length >> 1]);
  const mask = new Float32Array(size * size);
  for (let k = 0; k < size * size; k++) {
    if (map[k] !== TOP) continue;
    const o = k * 4;
    const [x, y] = [(k % size) / size, Math.floor(k / size) / size];
    // the name of a maker on the yoke
    const label = Math.abs(x - 0.54) < 0.022 && Math.abs(y - 0.504) < 0.012;
    const [blue, grey] = label ? [0, 0] : kind(o);
    if (label) for (let c = 0; c < 3; c++) d[o + c] = Math.min(d[o + c], 26);
    const l = light(d, o);
    const to = LIGHT * Math.min(1.7, (blue * l) / usual[0] + (grey * l) / usual[1]);
    mask[k] = blue + grey;
    for (let c = 0; c < 3; c++) d[o + c] = 255 * (line(d[o + c]) * (1 - mask[k]) + to * mask[k]) ** (1 / 2.2);
  }
  return { mask, shade: LIGHT };
}

/** The caps: POLICIJA in place of another word on hers, the badge on the front of his. */
function onCap(p, tris, part) {
  if (part === 'hat') {
    mend(p, [0.6, 0.793, 0.085, 0.045], [0, -0.09]);
    project(p, tris, word(0.0025, 1.6955, 0.0125));
  } else if (!tris.some(t => t.v[0].p[1] > 1.8)) return;
  else
    project(
      p,
      tris.filter(t => t.v.every(v => v.uv[1] > 0.66 && v.p[1] > 1.76)),
      badge(0, 1.8, 0.021),
    );
}

/** slope from one picture, blue from a function of the place */
function relief(normal, blue, size = SIZE) {
  const o = empty(size);
  for (let k = 0; k < size * size; k++) {
    o.d[k * 4] = normal ? normal.d[k * 4] : 128;
    o.d[k * 4 + 1] = normal ? normal.d[k * 4 + 1] : 128;
    o.d[k * 4 + 2] = Math.round(clamp(blue(k)) * 255);
  }
  return o;
}
const shine = spec => k => Math.max(spec.d[k * 4], spec.d[k * 4 + 1], spec.d[k * 4 + 2]) / 85;
/** the colour of hair runs on where there is none, so that its edge is not dark */
function spread(p) {
  const { d, size } = p;
  const sum = [0, 0, 0, 0];
  for (let k = 0; k < size * size; k++) {
    const a = d[k * 4 + 3];
    for (let c = 0; c < 3; c++) sum[c] += d[k * 4 + c] * a;
    sum[3] += a;
  }
  const o = empty(size);
  for (let k = 0; k < size * size; k++) {
    const a = Math.min(1, d[k * 4 + 3] / 90);
    for (let c = 0; c < 3; c++) o.d[k * 4 + c] = d[k * 4 + c] * a + (sum[c] / sum[3]) * (1 - a);
  }
  return o;
}
const COLOUR = 20;
const SLOPE = 24;

export const layersOf = {
  /** One picture each for body, head, hair with holes and hat. Returns how light the cloths are that can be dyed, above and below. */
  usual(tris, { look, name, files, layer, police }) {
    const shade = [0, 0];
    const body = tris.filter(t => [TOP, LEGS, HANDS, FEET].includes(t.slot));
    if (body.length) {
      const p = picture(files('body', 'color'));
      for (const [to, by] of PATCHES[name] ?? []) mend(p, to, by);
      const map = areas(body, SIZE);
      const masks = [];
      [TOP, LEGS].forEach((slot, k) => {
        if (!(police || look.dye?.[k ? 'lower' : 'upper'])) return;
        const own = name === 'male-adult-17' && slot === TOP;
        const m = own ? oneCloth(p, map) : dyed(p, map, slot, (police && !look.woman) || look.even?.includes(k ? 'lower' : 'upper'), name === 'female-adult-05' && !k ? 9 : 0);
        shade[k] = +m.shade.toFixed(4);
        masks.push(m.mask);
      });
      const l = layer(`${name}-body`, to => {
        save(p, `${to}-color.avif`, COLOUR);
        save(relief(picture(files('body', 'normal')), k => masks.reduce((q, m) => q + m[k], 0)), `${to}-relief.avif`, SLOPE);
      });
      for (const t of body) t.layer = l;
    }
    for (const [slot, part] of [
      [FACE, 'head'],
      [GEAR, 'hat'],
      [CARD, 'opacity'],
    ]) {
      const some = tris.filter(t => t.slot === slot && t.picture === part);
      if (!some.length) continue;
      const l = layer(`${name}-${part}`, to => {
        const p = picture(files(part, 'color'));
        if (police) onCap(p, some, part);
        save(slot === CARD ? spread(p) : p, `${to}-color.avif`, COLOUR);
        const gloss = slot === CARD ? null : shine(picture(files(part, 'specular')));
        const blue = slot === FACE ? coat(p, gloss) : gloss;
        const r = slot === CARD ? relief(null, k => p.d[k * 4 + 3] / 255) : relief(picture(files(part, 'normal')), blue);
        save(r, `${to}-relief.avif`, SLOPE);
      });
      for (const t of some) t.layer = l;
    }
    return shade;
  },

  /** The player: a white vest and black trousers with three white stripes, and all of it twice as fine. */
  player(tris, { files, legs, layer }) {
    const N = 2048;
    const body = tris.filter(t => t.slot !== FACE);
    const map = areas(body, N, 8);
    const read = (from, kind) => picture(from('body', kind), N);
    const p = read(files, 'color');
    const normal = read(files, 'normal');
    const other = [read(legs, 'color'), read(legs, 'normal')];
    const mask = new Float32Array(N * N);
    // the vest is blue in two shades; both become white
    const blue = o => smooth(1.05, 1.5, (p.d[o + 2] + 4) / (p.d[o] + 4));
    const shades = [];
    for (let k = 0; k < N * N; k += 11) if (map[k] === TOP && blue(k * 4) > 0.95) shades.push(light(p.d, k * 4));
    shades.sort((a, b) => a - b);
    const [dark, pale] = [shades[Math.floor(shades.length * 0.2)], shades[Math.floor(shades.length * 0.8)]];
    const WHITE = 0.72;
    for (let k = 0; k < N * N; k++) {
      const o = k * 4;
      if (map[k] === LEGS || map[k] === FEET) {
        other[0].d.copy(p.d, o, o, o + 4);
        other[1].d.copy(normal.d, o, o, o + 4);
        continue;
      }
      // beyond the edge of the vest its blue goes on, and would be seen as a dark line
      // and its own dark line round the arms is white, too
      const b = map[k] === TOP ? 1 : blue(o);
      if (!b || (map[k] !== TOP && b < 0.6)) continue;
      const l = light(p.d, o);
      const near = Math.min(...[dark, pale].map(q => Math.abs(Math.log((l + 0.004) / (q + 0.004)))));
      const f = Math.min(1.04, l < Math.sqrt(dark * pale) ? l / dark : l / pale); // a pale thread runs between the two shades
      const white = WHITE * (near < 0.6 ? 1 + (f - 1) * 0.25 : 0.93);
      for (let c = 0; c < 3; c++) p.d[o + c] = 255 * (line(p.d[o + c]) * (1 - b) + white * [1, 0.995, 0.975][c] * b) ** (1 / 2.2);
      mask[k] = b;
    }
    const cloth = dyed(p, map, LEGS);
    stripes(p, map, cloth.mask, cloth.shade, plumb(body, N));
    for (let k = 0; k < N * N; k++) if (map[k] === LEGS) mask[k] = cloth.mask[k];
    sewn(p, normal, body, map, k => 1 - cloth.mask[k]);

    const parts = [
      [0, 0, 0.5],
      [0.5, 0, 0.5],
      [0.25, 0, 0.5],
      [0.25, 0.38, 0.5],
      [0, 0.5, 0.5],
      [0.5, 0.5, 0.5],
    ];
    const deep = relief(normal, k => mask[k], N);
    share(body, 'player-body', parts, p, deep, layer);
    const face = tris.filter(t => t.slot === FACE);
    const head = kind => picture(files('head', kind), N);
    const skin = head('color');
    share(face, 'player-head', [[0.25, 0.04, 0.5]], skin, relief(head('normal'), coat(skin, shine(head('specular'))), N), layer);
    return [WHITE, +cloth.shade.toFixed(4)];
  },
};
/** Gives each triangle a part of the picture at full size, or, where it is in none of them, the whole picture at half the size. */
function share(tris, name, parts, colour, deep, layer) {
  parts.forEach((part, n) => {
    const [u, v, w] = part;
    const e = 0.004;
    const inside = q => q[0] > u + (u ? e : -1) && q[1] > v + (v ? e : -1) && q[0] < u + w - (u + w < 1 ? e : -1) && q[1] < v + w - (v + w < 1 ? e : -1);
    const mine = tris.filter(t => t.v.every(q => inside(q.uv)) && !t.cut);
    if (!mine.length) return;
    const l = layer(`${name}-${n + 1}`, to => {
      save(cut(colour, part), `${to}-color.avif`, COLOUR - 3);
      save(cut(deep, part), `${to}-relief.avif`, SLOPE - 3);
    });
    for (const t of mine) {
      t.cut = true;
      t.layer = l;
      t.v = t.v.map(q => ({ ...q, uv: [(q.uv[0] - u) / w, (q.uv[1] - v) / w] }));
    }
  });
  const rest = tris.filter(t => !t.cut);
  const l = layer(name, to => {
    save(half(colour), `${to}-color.avif`, COLOUR);
    save(half(deep), `${to}-relief.avif`, SLOPE);
  });
  for (const t of rest) t.layer = l;
}
/** Three stripes down the outside of each leg, where these trousers have one thin line. `plumb`: makes a line straight on the leg, see player.mjs */
function stripes(p, map, mask, usual, plumb) {
  const { d, size } = p;
  for (const side of [0.147, 0.857]) {
    const where = [];
    for (let y = 0; y < size * 0.45; y++) {
      let best = -1;
      let most = 0;
      for (let x = Math.floor((side - 0.03) * size); x < (side + 0.03) * size; x++) {
        const l = light(d, (y * size + x) * 4);
        if (map[y * size + x] === LEGS && l > most) {
          most = l;
          best = x;
        }
      }
      where.push(most > 0.12 ? best : -1);
    }
    const known = where.map((x, y) => [y, x]).filter(q => q[1] >= 0);
    const at = y => {
      let [n, sx] = [0, 0];
      for (const [Y, x] of known) {
        const w = Math.exp(-(((Y - y) / 26) ** 2)) + 1e-9;
        n += w;
        sx += x * w;
      }
      return sx / n;
    };
    const straight = plumb(at);
    for (let y = 0; y < size * 0.45; y++) {
      const old = at(y);
      const x0 = straight(y);
      for (let x = Math.floor(x0 - 60); x < x0 + 60; x++) {
        const k = y * size + x;
        if (map[k] !== LEGS) continue;
        const o = k * 4;
        const e = Math.min(...[-23, 0, 23].map(q => Math.abs(x + 0.5 - x0 - q)));
        // the old line goes, the folds stay
        const l = Math.min(light(d, o), usual * 2.2);
        const on = 1 - smooth(5, 6.6, e);
        const white = 0.62 * (0.75 + 0.25 * Math.min(1.6, l / usual));
        for (let c = 0; c < 3; c++) {
          const black = Math.abs(x + 0.5 - old) < 9 ? Math.min(l, usual * 1.3) : line(d[o + c]);
          d[o + c] = 255 * (black * (1 - on) + white * on) ** (1 / 2.2);
        }
        mask[k] = 1 - on;
      }
    }
  }
}
