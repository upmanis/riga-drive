// What all worktrees on this computer share: the folder with finished build results, and the turn to build. Both live in .cache/ of the main checkout, which git ignores.
// CACHE=folder uses another place.
import { execFileSync } from 'node:child_process'; import { linkSync, mkdirSync, readFileSync, readdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs'; import { join, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('../', import.meta.url));
/** The main checkout. In a worktree, .git is a file with the line "gitdir: MAIN/.git/worktrees/NAME". */
function mainCheckout() { try { const m = readFileSync(join(ROOT, '.git'), 'utf8').match(/^gitdir: (.+?)[\\/]\.git[\\/]worktrees[\\/]/); if (m) return resolve(ROOT, m[1]); } catch { /* .git is a folder: this is the main checkout; or there is no git */ } return ROOT; }
export const SHARED = process.env.CACHE ? resolve(process.env.CACHE) : join(mainCheckout(), '.cache');

// ---------- one city build at a time ----------
// First come, first served. Each turn is a file QUEUE/N that names its process. The highest N counts, and N + 1 can be made only once the process of N has ended. A file is made whole or not at all, and by one process only.
const QUEUE = join(SHARED, 'queue');
/** When a process started, so that a later one with the same number is not mistaken for it. '' if it has ended, 'running' where ps cannot tell. */
const startOf = pid => { try { const t = execFileSync('ps', ['-o', 'lstart=', '-p', String(pid)], { encoding: 'utf8', env: { ...process.env, LC_ALL: 'C', TZ: 'UTC' }, stdio: ['ignore', 'pipe', 'ignore'] }).trim(); if (t) return t; } catch { /* ended, or no ps here */ } try { process.kill(pid, 0); return 'running'; } catch (e) { return e.code === 'EPERM' ? 'running' : ''; } };
const busy = ({ pid, start }) => { const now = startOf(pid); return now !== '' && (now === start || now === 'running' || start === 'running'); };
const turns = () => readdirSync(QUEUE).filter(f => /^\d+$/.test(f)).map(Number).sort((a, b) => b - a), drop = f => { try { unlinkSync(join(QUEUE, f)); } catch { /* gone already */ } };
/** Does a build that waits for longer than this one come first? Each waits under QUEUE/new-PID, a file that is written once. */
const behind = mine => { const own = statSync(join(QUEUE, mine)).mtimeMs; return readdirSync(QUEUE).some(f => { if (!f.startsWith('new-') || f === mine) return false; try { const t = statSync(join(QUEUE, f)).mtimeMs; return (t < own || t === own && f < mine) && busy(JSON.parse(readFileSync(join(QUEUE, f), 'utf8'))); } catch { return false; /* its turn has come, or it ended */ } }); };
/** Waits until no other city build runs on this computer, in any worktree. The turn ends with the process, also if it is killed. */
export async function myTurn() {
  mkdirSync(QUEUE, { recursive: true }); const me = JSON.stringify({ pid: process.pid, start: startOf(process.pid), root: ROOT }), tmp = `new-${process.pid}`; let said = '', t0 = Date.now(); writeFileSync(join(QUEUE, tmp), me);
  try {
    for (;;) {
      const [top = 0] = turns(); let last; if (top) try { last = JSON.parse(readFileSync(join(QUEUE, String(top)), 'utf8')); } catch { continue; } // replaced just now
      if (!last || !busy(last)) {
        if (behind(tmp)) { await new Promise(ok => setTimeout(ok, 300)); continue; }
        try { linkSync(join(QUEUE, tmp), join(QUEUE, String(top + 1))); } catch (e) { if (e.code === 'EEXIST') continue; throw e; }
        const all = turns(); if (all[0] === top + 1) { all.slice(1).forEach(n => drop(String(n))); if (said) console.log(`my turn after ${Math.round((Date.now() - t0) / 1000)}s`); return; }
        drop(String(top + 1)); continue; // others were faster, and had tidied up
      }
      if (said !== last.root) console.log(`waiting for the city build in ${said = last.root} (process ${last.pid}) to end`);
      await new Promise(ok => setTimeout(ok, 1000));
    }
  } finally { drop(tmp); }
}

// ---------- has anything changed under the build? ----------
let since = Infinity; const inputs = ['tools', 'data', 'src'].map(d => join(ROOT, d));
/** The latest change in a folder, new and removed files included. Of src/ the build reads only the .json files, so saving other code there does not count. */
const newest = (dir, all) => { let t = all ? statSync(dir).ctimeMs : 0; for (const e of readdirSync(dir, { withFileTypes: true })) if (e.isDirectory()) t = Math.max(t, newest(join(dir, e.name), all)); else if (all || e.name.endsWith('.json')) t = Math.max(t, statSync(join(dir, e.name)).ctimeMs); return t; };
/** Call it before the build reads its first file. */
export const watchInputs = () => { since = Date.now(); };
/** False once a file that the build reads was changed after it began. Its hash may then be that of the old file and the result that of the new one, so such a result must not be kept for others. */
export const steady = () => since !== Infinity && inputs.every((d, i) => newest(d, i < 2) < since);
