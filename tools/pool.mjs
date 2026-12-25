// Runs one step of the build for many tiles, side by side, and only where something it depends on has changed.
import { readFileSync } from 'node:fs'; import { availableParallelism } from 'node:os'; import { Worker } from 'node:worker_threads'; import { FORMAT, find, save, sha, use } from './store.mjs'; import { steady } from './shared-cache.mjs';
/** Everything that code reads: the modules it imports at the top, and the data these name in a plain new URL('...json', import.meta.url), or .bin. */
export function filesOf(...start) {
  const files = new Set(), follow = u => { if (files.has(u.href)) return; files.add(u.href); if (!u.href.endsWith('.mjs')) return; const s = readFileSync(u, 'utf8'); for (const m of s.matchAll(/from '(\.[^']+)'|new URL\('([^'`]+\.(?:json|bin))', import\.meta\.url\)/g)) follow(new URL(m[1] || m[2], u)); };
  start.forEach(follow); return [...files].sort().map(f => new URL(f));
}
const codes = new Map(); function codeOf(step) {
  let c = codes.get(step); if (!c) codes.set(step, c = sha(step, ...filesOf(new URL(`./steps/${step}.mjs`, import.meta.url)).map(f => readFileSync(f)), readFileSync(new URL('../node_modules/earcut/package.json', import.meta.url)), process.env.BRANDS ?? '', process.version, FORMAT)); return c;
}
export class Pool {
  constructor() { this.idle = []; this.all = []; this.wait = []; this.size = Math.min(6, Math.max(1, availableParallelism() - 2)); this.made = {}; this.fresh = []; this.looked = 0; this.unkept = 0; }
  /** Keeps the new results, if no file has changed since the build began. Looking takes some milliseconds, so it is done for many results together. */
  keep() { const ok = steady(); for (const [key, r] of this.fresh) { if (ok) save(key, r); else this.unkept++; use(key, r, ok); } this.fresh = []; this.looked = Date.now(); }
  worker() { const w = new Worker(new URL('./tile-worker.mjs', import.meta.url)); this.all.push(w); return w; }
  async one(task) {
    const w = this.idle.pop() ?? (this.all.length < this.size ? this.worker() : await new Promise(ok => this.wait.push(ok)));
    try { return await new Promise((ok, no) => { w.once('message', ok); w.once('error', no); w.postMessage(task); }).finally(() => { w.removeAllListeners('message'); w.removeAllListeners('error'); }); } finally { const next = this.wait.shift(); if (next) next(w); else this.idle.push(w); }
  }
  /** Runs a step for each name in `names` and returns a Map of name → { parts, meta }. jobOf(name) is asked for late, a few at a time, so that the jobs of a large map are never all in memory. */
  async run(step, names, jobOf) {
    if (step !== this.step) { await this.close(); this.all = []; this.idle = []; this.step = step; } // new threads for each step: old ones never give back the memory they once needed
    const out = new Map(names.map(n => [n, undefined])), todo = names.values(); this.made[step] ??= [0, 0];
    await Promise.all(Array.from({ length: this.size * 2 }, async () => { for (const n of todo) { const job = jobOf(n), key = sha(codeOf(step), JSON.stringify(job)); let r = process.env.FRESH ? undefined : find(key); if (!r) { this.made[step][0]++; r = await this.one({ step, job }).catch(e => { e.message = `${step} ${n}: ${e.message}`; throw e; }); this.fresh.push([key, r]); if (Date.now() > this.looked + 2000) this.keep(); } else use(key, r); this.made[step][1]++; out.set(n, r); } }));
    if (this.fresh.length) this.keep();
    return out;
  }
  close() { return Promise.all(this.all.map(w => w.terminate())); }
}
