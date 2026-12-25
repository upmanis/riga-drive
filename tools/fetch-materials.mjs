// Makes public/materials: the photo scans of the ten surfaces. Scans from Poly Haven (polyhaven.com), CC0. Needs djpeg and avifenc: brew install jpeg-turbo libavif
// Each surface becomes two pictures: `-color`, how much lighter or darker (and of what tint) each spot is than the surface as a whole, linear, half is average, so that every house keeps
// its own colour; and `-relief`, the slope in red and green and the roughness in blue. The first row is the bottom one, because walls count their height upwards.
import { execFile } from 'node:child_process'; import { promisify } from 'node:util'; import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { deflateSync } from 'node:zlib'; import { tmpdir } from 'node:os';
const run = promisify(execFile), N = 2048, OUT = new URL('../public/materials/', import.meta.url).pathname.replaceAll('%20', ' '), TMP = `${tmpdir()}/riga-materials`;
/** mean: colour of the surface as a whole, as the painted one in texgen.wgsl has it, for which the colours of the city were chosen. rough: average roughness. even: how much of the large light and dark patches is taken out, because they show that a picture repeats. tint: how much of the photo's own colour differences stays. seams, joints: lines drawn onto it, where the photo has none or too faint ones. faces: clean stones in the photo (from the left, from below, width, in 1/900 of it), laid anew between those joints. */
const LIST = {
  asphalt: { id: 'asphalt_04', mean: [.96, .96, .96], rough: .86, even: .85, tint: .5 },
  slabs: { id: 'concrete_pavers_02', mean: [.86, .86, .85], rough: .74, even: .5, tint: .6 },
  setts: { id: 'cobblestone_floor_07', mean: [.63, .59, .55], rough: .62, even: .4, tint: .8 },
  plaster: { id: 'painted_plaster_wall', mean: [.96, .96, .95], rough: .90, even: .7, tint: .5 },
  brick: { id: 'red_brick', mean: [.98, 1.01, 1.03], rough: .85, even: .5, tint: 1 },
  grass: { id: 'leafy_grass', mean: [.97, .92, .72], rough: .90, even: .85, tint: .7 },
  metal: { id: 'rusty_metal_sheet', mean: [.99, .99, .99], rough: .50, even: .7, tint: .25, seams: 4 },
  ashlar: { id: 'sandstone_blocks_08', mean: [.94, .94, .94], rough: .76, even: .4, tint: .7, joints: [3, 6], faces: [[12, 12, 245], [308, 12, 215], [540, 12, 300], [665, 190, 230], [250, 367, 250], [315, 550, 248], [582, 550, 300], [178, 728, 258], [453, 728, 250]] },
  tiles: { id: 'roof_tiles', mean: [.90, .90, .90], rough: .80, even: .5, tint: .7 },
  granite: { id: 'granular_concrete', mean: [.97, .97, .97], rough: .55, even: .8, tint: .6 },
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), LIN = Float32Array.from({ length: 256 }, (_, k) => k / 255 <= .04045 ? k / 255 / 12.92 : ((k / 255 + .055) / 1.055) ** 2.4);
async function scan(id, map) {
  const f = `${TMP}/${id}_${map}.jpg`;
  if (!existsSync(f)) { const url = `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/${id}/${id}_${map}_2k.jpg`, r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); writeFileSync(f, Buffer.from(await r.arrayBuffer())); }
  const { stdout: b } = await run('djpeg', ['-rgb', '-pnm', f], { encoding: 'buffer', maxBuffer: 1 << 26 }), head = /^P([56])\s+(\d+)\s+(\d+)\s+255\s/.exec(b.subarray(0, 40).toString('latin1')); if (!head || +head[2] !== N || +head[3] !== N) throw new Error(`${id}_${map} is not ${N} pixels wide and high`);
  const n = head[1] === '6' ? 3 : 1, at = head[0].length; return Object.assign((x, y, c) => b[at + ((N - 1 - y) * N + x) * n + (n === 3 ? c : 0)], { slope: map === 'nor_gl' }); // turned upside down
}
/** every second stone is a mirror image, so that the few faces are not noticed again */
const relaid = (f, [w, h], faces) => (x, y, c) => {
  const v = y / N * h, row = Math.floor(v), u = x / N * w + .5 * (row % 2), k = Math.floor(u) % w + row * w, [fx, fy, fw] = faces[k * 5 % faces.length], turn = k > 8, a = turn ? 1 - u % 1 : u % 1, g = f(Math.floor((fx + a * fw) / 900 * N), Math.floor((fy + v % 1 * 155) / 900 * N), c); return turn && f.slope && !c ? 255 - g : g;
};
/** average of the surroundings, across the edges of the picture: three box blurs */
function soft(a, r) {
  let from = a; for (let pass = 0; pass < 6; pass++) { const to = new Float32Array(N * N), s = pass % 2 ? N : 1, t = pass % 2 ? 1 : N; for (let l = 0; l < N; l++) { let sum = 0; for (let k = -r; k <= r; k++) sum += from[l * t + (k + N) % N * s]; for (let k = 0; k < N; k++) { to[l * t + k * s] = sum / (2 * r + 1); sum += from[l * t + (k + r + 1) % N * s] - from[l * t + (k - r + N) % N * s]; } } from = to; }
  return from;
}
const crc = (() => { const t = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n; }); return b => { let c = ~0; for (const v of b) c = t[(c ^ v) & 255] ^ c >>> 8; return ~c >>> 0; }; })();
async function save(name, rgb) {
  const part = (type, data) => { const b = Buffer.alloc(data.length + 12); b.writeUInt32BE(data.length); b.write(type, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, -4)), data.length + 8); return b; };
  const raw = Buffer.alloc(N * (N * 3 + 1)); for (let y = 0; y < N; y++) rgb.copy(raw, y * (N * 3 + 1) + 1, y * N * 3, (y + 1) * N * 3); const head = Buffer.alloc(13); head.writeUInt32BE(N); head.writeUInt32BE(N, 4); head[8] = 8; head[9] = 2;
  const png = `${TMP}/${name}.png`; writeFileSync(png, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', deflateSync(raw, { level: 1 })), part('IEND', Buffer.alloc(0))]));
  await run('avifenc', ['-q', name.endsWith('relief') ? '58' : '60', '-s', '6', '-y', '444', '-j', '4', png, `${OUT}${name}.avif`]); return readFileSync(`${OUT}${name}.avif`).length;
}
async function make(name, { id, mean, rough, even, tint, seams, joints, faces }) {
  const [diff, nor, rou] = await Promise.all([scan(id, 'diff'), scan(id, 'nor_gl'), scan(id, 'rough')]).then(l => faces ? l.map(f => relaid(f, joints, faces)) : l), lum = new Float32Array(N * N), C = new Float32Array(N * N * 3), avg = [0, 0, 0]; let ra = 0;
  for (let y = 0, k = 0; y < N; y++) for (let x = 0; x < N; x++, k++) { for (let c = 0; c < 3; c++) avg[c] += C[k * 3 + c] = LIN[diff(x, y, c)]; ra += rou(x, y, 0) / 255; } for (let c = 0; c < 3; c++) avg[c] /= N * N; ra /= N * N;
  for (let k = 0; k < N * N; k++) { for (let c = 0; c < 3; c++) C[k * 3 + c] /= avg[c]; lum[k] = C[k * 3] * .3 + C[k * 3 + 1] * .6 + C[k * 3 + 2] * .1; } const wide = soft(lum, 110), color = Buffer.alloc(N * N * 3), relief = Buffer.alloc(N * N * 3);
  for (let y = 0, k = 0; y < N; y++) for (let x = 0; x < N; x++, k++) {
    const flat = 1 / (1 + (wide[k] - 1) * even), l = lum[k]; let nx = nor(x, y, 0) / 127.5 - 1, ny = nor(x, y, 1) / 127.5 - 1, shade = 1; // the flipped picture and its slopes both count upwards now
    if (seams) { const d = (x / N * seams + .5) % 1 - .5, e = d / .035; if (Math.abs(e) < 1) { nx = clamp(nx + e * (1 - Math.abs(e)) * 3.2, -.9, .9); shade = 1 - .22 * (1 - Math.abs(e)); } } // sheet metal is folded together every 60 cm
    if (joints) { const [w, h] = joints, v = y / N * h, u = x / N * w + .5 * (Math.floor(v) % 2), a = Math.min(u % 1, 1 - u % 1) / w, b = Math.min(v % 1, 1 - v % 1) / h, d = Math.min(a, b) * 3, e = clamp(1 - (d - .004) / .008, 0, 1), id = Math.sin((Math.floor(u) % w + Math.floor(v) * 7 + 1) * 127.1) * 43758.5; // the blocks are 1 x .5 m, the joints about 1 cm
      shade = (1 - .45 * e) * (.94 + .12 * (id - Math.floor(id))); if (d > .004 && d < .012) { if (a < b) nx = clamp(nx + (u % 1 < .5 ? -.5 : .5), -.9, .9); else ny = clamp(ny + (v % 1 < .5 ? -.5 : .5), -.9, .9); } }
    for (let c = 0; c < 3; c++) color[k * 3 + c] = clamp(Math.round((l + (C[k * 3 + c] - l) * tint) * flat * shade * mean[c] * 127.5), 0, 255);
    relief[k * 3] = clamp(Math.round((nx * .5 + .5) * 255), 0, 255); relief[k * 3 + 1] = clamp(Math.round((ny * .5 + .5) * 255), 0, 255); relief[k * 3 + 2] = clamp(Math.round((rough + rou(x, y, 0) / 255 - ra) * 255), 0, 255);
  }
  const size = await save(`${name}-color`, color) + await save(`${name}-relief`, relief); console.log(name.padEnd(8), id.padEnd(22), `${(size / 1e6).toFixed(2)} MB`); return size;
}
mkdirSync(TMP, { recursive: true }); mkdirSync(OUT, { recursive: true }); const only = process.argv.slice(2), todo = Object.entries(LIST).filter(([k]) => !only.length || only.includes(k)); let sum = 0;
await Promise.all([0, 1].map(async () => { for (let j; j = todo.shift();) { const n = await make(...j); sum += n; } })); console.log(`together ${(sum / 1e6).toFixed(1)} MB`); if (process.env.CLEAN) rmSync(TMP, { recursive: true });
