// Draws people without starting the game: moved by pose() and act() of src/body.ts, drawn by src/people.ts, in a plain light.
// Usage: node tools/draw-people.mjs [out.png] [set]    set: all (default), me, faces, police, guard, courier, rise, walk, run, move, sides, far, or a list of pictures as JSON, see SHOT
// CHROME=path names another browser. How somebody looks in the city itself is decided by its light: this shows shape, paint and movement.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { BICYCLES } from './traffic/bicycles.mjs';

const root = fileURLToPath(new URL('../', import.meta.url)),
  [out = join(tmpdir(), 'people.png'), set = 'all'] = process.argv.slice(2);
/** one picture. who: number in src/human/cast.ts, 18 and 19 = police officers, 20 = the honour guard, 21 = the player, 22 = a bicycle courier; v: speed; at: height looked at; yaw: where the camera stands, 0 = in front;
 *  has: phone or umbrella; open: how far that is raised and opened, 0 to 1; does: what they do while they stand, see src/human/idle.ts, t seconds after they began; mate: [who, does, t] of somebody opposite; act: see body.ts, or post = as the honour guard stands, or ride = as a courier sits on his bicycle, which is not drawn, or rise = t seconds after they began to get up from their back, or with phase 1 from their belly;
 *  or film = the player t seconds after he began to be steered along legs, see film.ts; night: it is dark, and the player's car lights them from so many metres */
const SHOT = { who: 21, v: 0, phase: 0, yaw: 0.5, up: 0.12, at: 0.92, dist: 5.4, fov: 0.42, w: 260, h: 520, lod: 0, has: '', act: '', t: 0, seed: 1, time: 3 };
const BUILDS = [21, ...Array(21).keys(), 22],
  face = { at: 1.64, dist: 1.5, fov: 0.28, w: 330, h: 380 };
const SETS = {
  all: BUILDS.map(who => ({ who, seed: who + 3 })),
  me: [0, 0.8, 1.57, 2.4, 3.14].map(yaw => ({ yaw, w: 330, h: 640 })),
  faces: [21, 0, 4, 8, 9, 12, 15].flatMap(who => [0, 0.75].map(yaw => ({ who, yaw, seed: who + 3, ...face }))),
  police: [18, 19].flatMap(who => [0.4, 1.57, 3.14].map(yaw => ({ who, yaw, seed: who + 3, w: 330, h: 640 }))),
  guard: [
    ...[0.4, 1.57, 3.14, -1].map(yaw => ({ yaw, w: 330, h: 640 })),
    ...[0, 0.8].map(yaw => ({ yaw, at: 1.62, dist: 1.7, fov: 0.3, w: 330, h: 640 })),
    { yaw: -0.5, at: 0.5, dist: 3, w: 330, h: 640 },
    { yaw: 0.5, lod: 1, w: 330, h: 640 },
    { yaw: 0.5, lod: 2, w: 330, h: 640 },
  ].map(s => ({ who: 20, act: 'post', ...s })),
  courier: [
    ...[0, 0.25, 0.5, 0.75].map(phase => ({ yaw: 1.57, phase, v: 6 })),
    { yaw: 0.5, v: 6, phase: 0.1 },
    { yaw: 2.6, v: 6, phase: 0.1 },
    { yaw: -0.8, t: 1, phase: 0.25 },
  ].map(s => ({ who: 22, act: 'ride', w: 400, h: 520, seed: 3, ...s })),
  rise: [0, 1].flatMap(phase => [0, 0.35, 0.6, 0.95, 1.3, 1.65, 2.05, 2.4].map(t => ({ act: 'rise', phase, t, yaw: 1.2, up: 0.25, at: 0.7, w: 300, h: 420 }))),
  walk: Array.from({ length: 8 }, (_, k) => ({ v: 1.5, phase: k / 8, yaw: 1.57 })),
  run: Array.from({ length: 8 }, (_, k) => ({ v: 4.5, phase: k / 8, yaw: 1.57 })),
  move: [0, 1.5, 3, 4.5].flatMap(v => [3.6, 2.6].map((yaw, k) => ({ v, phase: 0.1 + k * 0.35, yaw }))),
  sides: [1, 8, 10, 15].flatMap(who => [1.57, 3.14].map(yaw => ({ who, yaw, seed: who + 3 }))),
  far: [0, 1, 2].flatMap(lod => [21, 3, 12].map(who => ({ who, lod, seed: who + 3 }))),
};
const shots = (SETS[set] ?? JSON.parse(set)).map(s => ({ ...SHOT, ...s }));

const bicycle = BICYCLES.map(b => b.SPEC).find(s => s.id === 'bikeCourier');
const PAGE = '/draw-people.html',
  ANSWER = '/draw-people-result';
const page = `<!doctype html><script type="module">
const say = r => fetch('${ANSWER}', { method: 'POST', body: JSON.stringify(r) });
try {
  const { draw } = await import('/tools/people-page.ts');
  await say({ png: await draw(${JSON.stringify(shots)}, ${JSON.stringify(bicycle)}) });
} catch (e) { await say({ error: e.stack ?? String(e) }); }
</script>`;
let answered;
const answer = new Promise(ok => {
  answered = ok;
});
const answers = s => {
  s.middlewares.use((q, r, next) => {
    if (q.url === PAGE) {
      r.setHeader('Content-Type', 'text/html');
      r.end(page);
      return;
    }
    if (q.url !== ANSWER) {
      next();
      return;
    }
    let b = '';
    q.on('data', c => {
      b += c;
    }).on('end', () => {
      r.end();
      answered(JSON.parse(b));
    });
  });
};
const vite = await createServer({
  root,
  logLevel: 'error',
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
  server: { host: '127.0.0.1', port: 0, hmr: false, ws: false, watch: null },
  plugins: [{ name: 'people', configureServer: answers }],
});
await vite.listen();
const app = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(
  p => p && existsSync(p),
);
if (!app) throw new Error('Chrome was not found: name it with CHROME=path');
const dir = mkdtempSync(join(tmpdir(), 'riga-people-')),
  extra = process.env.CHROME_ARGS?.split(' ') ?? [];
const url = `http://127.0.0.1:${vite.httpServer.address().port}${PAGE}`;
const p = spawn(app, ['--headless=new', '--enable-unsafe-webgpu', '--no-first-run', '--mute-audio', `--user-data-dir=${dir}`, ...extra, url], {
  stdio: 'ignore',
});
p.once('error', e => answered({ error: e.message }));
p.once('exit', c => answered({ error: `Chrome ended without an answer (${c})` }));
const timer = setTimeout(() => answered({ error: 'No answer from Chrome in 3 minutes' }), 180000);
const r = await answer;
clearTimeout(timer);
const gone = new Promise(ok => p.once('exit', ok));
p.kill();
await Promise.race([gone, new Promise(ok => setTimeout(ok, 3000))]);
try {
  rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
} catch {} // Chrome may still be writing there: it is in the folder for temporary files
await vite.close();
if (r.error) {
  console.error(r.error);
  process.exit(1);
}
writeFileSync(out, Buffer.from(r.png.split(',')[1], 'base64'));
console.log(`${out}: ${shots.length} pictures`);
process.exit(0);
