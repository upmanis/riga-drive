// Sculptures and carvings take minutes to work out. They are kept in node_modules/.cache/ under names with a hash of their code; here these folders become links to one place for all worktrees.
import { createHash } from 'node:crypto';
import { closeSync, existsSync, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, rmSync, statSync, symlinkSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SHARED } from './shared-cache.mjs';
const OWN = fileURLToPath(new URL('../node_modules/.cache/', import.meta.url)), KINDS = ['carvings', 'monument'], KEEP = 1e9;
/** A build that was stopped may leave half a file, and here it would trouble everybody. A whole one ends with its bracket. */
function whole(file) {
  const f = openSync(file, 'r'), end = Buffer.alloc(1), { size } = fstatSync(f);
  if (size) readSync(f, end, 0, 1, size - 1);
  closeSync(f);
  return end.toString() === ']';
}
/** Call it in a build that has its turn, before anything reads a shape. */
export function shareShapes() {
  // their names do not tell the version of geom.mjs, which numbers the materials and lays out the corners
  const version = createHash('sha1').update(readFileSync(new URL('./geom.mjs', import.meta.url))).digest('hex').slice(0, 12), all = [];
  mkdirSync(OWN, { recursive: true });
  for (const kind of KINDS) {
    const to = join(SHARED, 'shapes', version, kind), own = join(OWN, kind), is = lstatSync(own, { throwIfNoEntry: false });
    mkdirSync(to, { recursive: true });
    // what this worktree made before may come from an older geom.mjs, so it is not handed on
    if (is) rmSync(own, { recursive: true });
    symlinkSync(to, own, 'junction');
    for (const n of readdirSync(to)) if (!whole(join(to, n))) unlinkSync(join(to, n));
  }
  for (const v of readdirSync(join(SHARED, 'shapes'))) {
    for (const kind of KINDS) {
      const dir = join(SHARED, 'shapes', v, kind);
      if (existsSync(dir)) all.push(...readdirSync(dir).map(n => ({ file: join(dir, n), s: statSync(join(dir, n)) })));
    }
  }
  let sum = 0;
  for (const { file, s } of all.sort((a, b) => b.s.mtimeMs - a.s.mtimeMs)) if ((sum += s.size) > KEEP) unlinkSync(file);
}
