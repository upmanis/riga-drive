// Runs the steps that tools/pool.mjs hands out: tools/steps/STEP.mjs, for one tile at a time. The results go to the cache; only their names go back.
import { parentPort } from 'node:worker_threads'; import { get, put, save } from './store.mjs'; import { setFlagsFromString } from 'node:v8'; import { runInNewContext } from 'node:vm';
setFlagsFromString('--expose-gc'); const tidy = runInNewContext('gc'); let last = 0; // left alone, every thread keeps gigabytes of what it no longer needs
const size = () => { const m = process.memoryUsage(); return m.heapUsed + m.external; };
parentPort.on('message', async ({ step, key, job }) => {
  const { run } = await import(`./steps/${step}.mjs`), { parts, meta } = await run(job, get), r = { parts: Object.fromEntries(Object.entries(parts).map(([k, p]) => [k, put(p)])), meta }; save(key, r); parentPort.postMessage(r);
  if (size() > last + 150e6) { tidy(); last = size(); }
});
