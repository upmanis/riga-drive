// The models for the tab "Assets" of the admin pages: one file for each asset, taken from the built city, and the page's own code.
// Called by check-admin.mjs --serve and cloudflare-admin.mjs. Nothing here is a second list of assets: what the city holds is found by the names of its models.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import { build } from 'vite';
import { SHARED } from './shared-cache.mjs';
const root = fileURLToPath(new URL('../', import.meta.url)),
  to = join(root, 'admin/page/assets'),
  /** counted in the city */ STANDS = /^(pk_|tree|bike(?!Stand))/,
  /** a tile, or the hills round the city */ PLACES = /^(t_.*|rim)\.pack$/;

/** the city of this worktree, or that of the main checkout */
export function city() {
  const all = [join(root, 'public/world'), join(SHARED, '../public/world')],
    found = all.find(d => existsSync(join(d, 'base.pack')));
  if (!found) throw new Error('There is no built city to take the models from: run npm run city');
  return { dir: found, own: found === all[0] };
}
/** the start of every file of the city: 'RIGA', length of the head, the head; then the numbers it points to */
export function open(file) {
  const raw = gunzipSync(readFileSync(file)),
    n = raw.readUInt32LE(4);
  return { head: JSON.parse(raw.subarray(8, 8 + n)), data: raw.subarray(8 + n) };
}

/** which file a model goes into; open doors are large and come only when asked for */
function packOf(name) {
  if (/^tr[olr]_/.test(name) && !name.endsWith('_courier')) return `${name.slice(4)}-doors`;
  if (name === 'carBody' || name === 'wheel') return 'e36';
  if (/^trx_|_tram[abc]?$/.test(name)) return 'tram';
  return name.replace(/^(tr[a-z]?|pk)_/, '');
}
function models(dir) {
  const base = open(join(dir, 'base.pack')),
    late = open(join(dir, 'doors.pack')),
    { head } = base,
    packs = new Map(),
    meshes = {};
  const take = (name, lods, data) => {
    const pack = packOf(name);
    if (!packs.has(pack)) packs.set(pack, { parts: [], size: 0 });
    const p = packs.get(pack);
    const put = (at, bytes) => {
      const o = p.size;
      p.parts.push(data.subarray(at, at + bytes));
      p.size += bytes;
      return o;
    };
    meshes[name] = { pack, lods: lods.map(m => ({ v: put(m.v, m.nv * 32), nv: m.nv, i: put(m.i, m.ni * 4), ni: m.ni, ...(m.d ? { d: 1 } : {}) })) };
  };
  const wanted = /^(tr[a-z]?_|pk_|bike(?!Stand)|tree|carBody$|wheel$)/;
  for (const [k, l] of Object.entries(head.meshes)) if (wanted.test(k)) take(k, l, base.data);
  for (const [k, l] of Object.entries(head.late.meshes)) take(k, l, late.data);
  return { head, packs, meshes };
}

/** how many of each model stand in the city, and in which colours */
function count(dir, names) {
  const n = {},
    paints = {};
  for (const f of readdirSync(dir).filter(f => PLACES.test(f))) {
    const { head, data } = open(join(dir, f));
    for (const { r } of head.cells ?? [])
      for (let e = 0; e < r.length; e += 3) {
        const kind = names[r[e]],
          [first, many] = [r[e + 1], r[e + 2]];
        if (!STANDS.test(kind)) continue;
        n[kind] = (n[kind] ?? 0) + many;
        if (kind.startsWith('tree')) continue;
        const mine = (paints[kind] ??= {});
        for (let i = first; i < first + many; i++) {
          const colour = '#' + data.toString('hex', head.c + i * 4, head.c + i * 4 + 3);
          mine[colour] = (mine[colour] ?? 0) + 1;
        }
      }
  }
  return { n, paints };
}

/** The list without the numbers of the city, which take a while: enough for the check. Nothing if there is no city. */
export function listed() {
  try {
    const { head, meshes } = models(city().dir);
    return { meshes, traffic: head.traffic, count: {}, paints: {} };
  } catch (e) {
    if (/no built city/.test(e.message)) return null;
    throw e;
  }
}

/** Makes admin/page/assets anew. */
export async function assets() {
  const { dir, own } = city(),
    { head, packs, meshes } = models(dir),
    { n, paints } = count(dir, head.names);
  if (!own) console.log('note: this worktree has no city, so the assets come from that of the main checkout');
  rmSync(to, { recursive: true, force: true });
  mkdirSync(to, { recursive: true });
  let size = 0;
  for (const [name, p] of packs) {
    const file = gzipSync(Buffer.concat(p.parts));
    size += file.length;
    writeFileSync(join(to, `${name}.pack`), file);
  }
  writeFileSync(join(to, 'assets.json'), JSON.stringify({ meshes, traffic: head.traffic, count: n, paints }));
  await build({
    configFile: false,
    root,
    base: '/assets/',
    publicDir: false,
    logLevel: 'warn',
    build: {
      target: 'esnext',
      outDir: to,
      emptyOutDir: false,
      assetsDir: '',
      modulePreload: false,
      chunkSizeWarningLimit: 2000,
      rollupOptions: { input: join(root, 'admin/assets/main.ts'), preserveEntrySignatures: 'strict', output: { entryFileNames: 'app.js' } },
    },
  });
  console.log(`Assets: ${packs.size} files, ${(size / 1e6).toFixed(1)} MB`);
}
