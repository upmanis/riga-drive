// Draws people without starting the game: the meshes of src/body.ts, moved by pose() and act(), painted by src/people.wgsl, in a plain light.
// Usage: node tools/draw-people.mjs [out.png] [set]    set: all (default), me, faces, police, guard, walk, run, move, sides, far, or a list of pictures as JSON, see SHOT
// CHROME=path names another browser. How somebody looks in the city itself is decided by its light: this shows shape, paint and movement.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url)),
  [out = join(tmpdir(), 'people.png'), set = 'all'] = process.argv.slice(2);
/** one picture. who: build, 10 and 11 = police officers, 12 = the honour guard, 13 = the player; v: speed; at: height looked at; yaw: where the camera stands, 0 = in front;
 *  has: phone, umbrella or pockets; act: see body.ts, or post = as the honour guard stands */
const SHOT = { who: 13, v: 0, phase: 0, yaw: 0.5, up: 0.12, at: 0.92, dist: 5.4, fov: 0.42, w: 260, h: 520, lod: 0, has: '', act: '', t: 0, seed: 1, time: 3 };
const BUILDS = [13, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  face = { at: 1.6, dist: 1.5, fov: 0.28, w: 330, h: 380 };
const SETS = {
  all: BUILDS.map(who => ({ who, seed: who + 3 })),
  me: [0, 0.8, 1.57, 2.4, 3.14].map(yaw => ({ yaw, w: 330, h: 640 })),
  faces: [13, 0, 3, 4, 5, 6, 7].flatMap(who => [0, 0.75].map(yaw => ({ who, yaw, seed: who + 3, ...face }))),
  police: [10, 11].flatMap(who => [0.4, 1.57, 3.14].map(yaw => ({ who, yaw, seed: who + 3, w: 330, h: 640 }))),
  guard: [
    ...[0.4, 1.57, 3.14, -1].map(yaw => ({ yaw, w: 330, h: 640 })),
    ...[0, 0.8].map(yaw => ({ yaw, at: 1.62, dist: 1.7, fov: 0.3, w: 330, h: 640 })),
    { yaw: -0.5, at: 0.5, dist: 3, w: 330, h: 640 },
    { yaw: 0.5, lod: 1, w: 330, h: 640 },
    { yaw: 0.5, lod: 2, w: 330, h: 640 },
  ].map(s => ({ who: 12, act: 'post', ...s })),
  walk: Array.from({ length: 8 }, (_, k) => ({ v: 1.5, phase: k / 8, yaw: 1.57 })),
  run: Array.from({ length: 8 }, (_, k) => ({ v: 4.5, phase: k / 8, yaw: 1.57 })),
  move: [0, 1.5, 3, 4.5].flatMap(v => [3.6, 2.6].map((yaw, k) => ({ v, phase: 0.1 + k * 0.35, yaw }))),
  sides: [1, 4, 6, 7].flatMap(who => [1.57, 3.14].map(yaw => ({ who, yaw, seed: who + 3 }))),
  far: [0, 1, 2].flatMap(lod => [13, 3, 6].map(who => ({ who, lod, seed: who + 3 }))),
};
const shots = (SETS[set] ?? JSON.parse(set)).map(s => ({ ...SHOT, ...s }));

const PAGE = '/draw-people.html',
  ANSWER = '/draw-people-result';
const page = `<!doctype html><script type="module">
const say = r => fetch('${ANSWER}', { method: 'POST', body: JSON.stringify(r) });
try {
  const { draw } = await import('/tools/people-page.ts');
  await say({ png: await draw(${JSON.stringify(shots)}) });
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
