// Takes a picture of every car for the menu, all from the same angle and in the same light: npm run car-pictures
// It draws the models of the built city with the studio of the admin pages, in a Chrome without a window, and writes src/cars/<id>.webp.
// Run it after a car was added or its shape or paint changed. Names after the command take only those: npm run car-pictures -- xc60 bolt
// CHROME=path names another browser.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { assets } from './cloudflare-assets.mjs';

/** the picture: size, and from where the car is seen, as in Look3 of admin/assets/studio.ts */
const WIDTH = 960, // times 4 a multiple of 256, as WebGPU wants it
  HEIGHT = 540,
  LOOK = { turn: 0.6, tilt: 0.2, zoom: 1.1 },
  /** cars that need another zoom: an aerial moves the middle of the picture up */ ZOOM = { vaz2106: { zoom: 0.95 }, gclass: { zoom: 1.03 }, sprinter: { zoom: 1 } },
  LIMIT = 280; /* seconds for one picture: about 75 without a graphics card */
const root = fileURLToPath(new URL('../', import.meta.url)),
  to = join(root, 'src/cars'),
  only = process.argv.slice(2),
  linux = process.platform === 'linux',
  chrome = [
    process.env.CHROME,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/opt/pw-browsers/chromium',
  ].find(p => p && existsSync(p));
if (!chrome) throw new Error('Chrome was not found: name it with CHROME=path');

const page = `<!doctype html><script type="module">
const say = (path, body) => fetch(path, { method: 'POST', body });
try {
  const { Library } = await import('/admin/assets/library.ts'),
    { catalogue } = await import('/admin/assets/catalogue.ts'),
    { Studio } = await import('/admin/assets/studio.ts'),
    { FLEET } = await import('/src/traffic.ts'),
    only = ${JSON.stringify(only)},
    ids = ['e36', ...new Set(FLEET.map(([id]) => id))],
    library = await Library.open(),
    cards = catalogue(library.list).filter(c => ids.includes(c.id) && (!only.length || only.includes(c.id)));
  if (!cards.length) throw new Error('No such car: there are ' + ids.join(', '));
  const studio = await Studio.open(library, () => {}),
    { device, format } = studio,
    /* a texture stands in for the canvas, because not every browser can read a canvas of WebGPU back */
    texture = device.createTexture({ size: [${WIDTH}, ${HEIGHT}], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC }),
    buffer = device.createBuffer({ size: ${WIDTH * HEIGHT * 4}, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }),
    canvas = new OffscreenCanvas(${WIDTH}, ${HEIGHT}),
    paper = canvas.getContext('2d');
  for (const card of cards) {
    const scene = card.scene(key => card.choices.find(c => c.key === key).options[0].value);
    await studio.load(scene);
    const look = { ...${JSON.stringify(LOOK)}, ...${JSON.stringify(ZOOM)}[card.id] };
    await studio.draw({ getCurrentTexture: () => texture }, ${WIDTH}, ${HEIGHT}, scene, look, false);
    const e = device.createCommandEncoder();
    e.copyTextureToBuffer({ texture }, { buffer, bytesPerRow: ${WIDTH * 4} }, [${WIDTH}, ${HEIGHT}]);
    device.queue.submit([e.finish()]);
    await buffer.mapAsync(GPUMapMode.READ);
    const dots = new Uint8ClampedArray(buffer.getMappedRange().slice());
    buffer.unmap();
    if (format.startsWith('bgra')) for (let k = 0; k < dots.length; k += 4) [dots[k], dots[k + 2]] = [dots[k + 2], dots[k]];
    paper.putImageData(new ImageData(dots, ${WIDTH}, ${HEIGHT}), 0, 0);
    await say('/picture?' + card.id, await canvas.convertToBlob({ type: 'image/webp', quality: 0.86 }));
  }
  await say('/done', '');
} catch (e) { await say('/done', e.message); }
</script>`;

await assets();
mkdirSync(to, { recursive: true });
let finish;
const done = new Promise(ok => (finish = ok)),
  timer = setTimeout(() => finish(`No picture within ${LIMIT} s`), LIMIT * 1000),
  body = async q => {
    const parts = [];
    for await (const c of q) parts.push(c);
    return Buffer.concat(parts);
  };
const serve = async (q, r, next) => {
  const [path, id] = q.url.split('?');
  if (path === '/car-pictures') return r.setHeader('Content-Type', 'text/html').end(page);
  if (/^\/assets\/[\w-]+\.(json|pack)$/.test(path)) return r.end(readFileSync(join(root, 'admin/page', path)));
  if (q.method !== 'POST') return next();
  const sent = await body(q);
  if (path === '/picture' && /^\w+$/.test(id)) {
    writeFileSync(join(to, `${id}.webp`), sent);
    timer.refresh();
    console.log(`src/cars/${id}.webp ${(sent.length / 1000).toFixed(0)} kB`);
  } else finish(String(sent));
  r.end();
};
const vite = await createServer({
    root,
    logLevel: 'error',
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
    server: { host: '127.0.0.1', port: 0, hmr: false, ws: false, watch: null },
    plugins: [{ name: 'car-pictures', configureServer: s => void s.middlewares.use(serve) }],
  }),
  profile = mkdtempSync(join(tmpdir(), 'riga-cars-'));
await vite.listen();
const flags = ['--headless=new', '--enable-unsafe-webgpu', '--no-first-run', '--no-default-browser-check', `--user-data-dir=${profile}`];
if (linux) flags.push('--no-sandbox', '--use-webgpu-adapter=swiftshader'); // a server without a graphics card works it out itself, slowly
const browser = spawn(chrome, [...flags, `http://127.0.0.1:${vite.httpServer.address().port}/car-pictures`], { stdio: 'ignore' }),
  ended = new Promise(ok => browser.once('exit', ok));
browser.once('error', e => finish(e.message));
browser.once('exit', () => finish('Chrome ended without an answer'));
const wrong = await done;
clearTimeout(timer);
browser.kill();
await ended;
await vite.close();
rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
if (wrong) console.error(wrong);
process.exit(wrong ? 1 : 0);
