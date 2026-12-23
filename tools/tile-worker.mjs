// Builds the tiles city.mjs hands out and leaves each in the cache.
import { parentPort } from 'node:worker_threads'; import { renameSync, writeFileSync } from 'node:fs'; import { serialize } from 'node:v8'; import { deflateRawSync } from 'node:zlib';
import { buildTile } from './build-city.mjs';
parentPort.on('message', ({ job, file }) => {
  const tmp = file + '.' + process.pid; writeFileSync(tmp, deflateRawSync(serialize(buildTile(job)), { level: 1 })); renameSync(tmp, file); parentPort.postMessage('done');
});
