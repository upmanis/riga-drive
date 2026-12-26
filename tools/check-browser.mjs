// Run against a production build. Only the parked-car fixture changes game state directly.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } });
const url = server.resolvedUrls.local[0] + '?place=alberta&time=12:00';
let browser;
try {
  browser = await chromium.launch({
    ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }),
    args: ['--enable-unsafe-webgpu', '--mute-audio', ...(process.platform === 'linux' ? ['--use-webgpu-adapter=swiftshader'] : [])],
  });
  for (const touch of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 800, height: 480 }, hasTouch: touch, isMobile: touch });
    page.setDefaultTimeout(90000);
    const errors = [];
    const fail = message => { errors.push(message); console.error(message); };
    page.on('pageerror', e => fail(e.stack || e.message));
    page.on('console', m => { if (m.type() === 'error') fail(m.text()); });
    page.on('response', r => { if (r.status() >= 400) fail(r.status() + ' ' + r.url()); });
    try {
      console.log(touch ? 'Touch' : 'Keyboard', url);
      await page.route('**/api/me', route => route.fulfill({ json: { signIn: false } }));
      await page.goto(url);
      await ready(page);
      if (touch) await mobile(page);
      else await desktop(page);
      await page.evaluate(() => game.dev.queue.onSubmittedWorkDone());
      assert.deepEqual(errors, []);
    } catch (error) {
      console.error('Game status:', await page.locator('#status').textContent({ timeout: 2000 }).catch(() => 'unavailable'));
      throw error;
    } finally {
      await page.context().close();
    }
  }
  console.log('Browser checks passed');
} finally {
  await browser?.close();
  await server.close();
}

async function ready(page) {
  await page.waitForFunction(() => window.game && !document.querySelector('#hud').hidden && document.querySelector('#load').hidden);
  await page.waitForFunction(() => game.player.driving && document.querySelector('canvas').width > 0);
  // Sample the composited canvas, since a successful WebGPU startup can still leave a blank screen.
  const png = await page.locator('#view').screenshot();
  const range = await page.evaluate(async data => {
    const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(data), c => c.charCodeAt(0))], { type: 'image/png' }));
    const ctx = new OffscreenCanvas(64, 36).getContext('2d');
    ctx.drawImage(bitmap, 0, 0, 64, 36);
    bitmap.close();
    const green = ctx.getImageData(0, 0, 64, 36).data.filter((_, i) => i % 4 === 1);
    return Math.max(...green) - Math.min(...green);
  }, png.toString('base64'));
  assert.ok(range > 12, 'Blank driving view');
  console.log('Game started');
}

async function hold(page, key, until, arg) {
  await page.keyboard.down(key);
  try { await page.waitForFunction(until, arg); }
  finally { await page.keyboard.up(key); }
  console.log('Passed', key);
}

async function desktop(page) {
  const press = key => page.keyboard.press(key);
  await press('c');
  await page.waitForFunction(() => game.cameraKind === 1);
  await press('Escape');
  const stats = page.locator('#menustats');
  const next = !(await stats.isChecked());
  await stats.setChecked(next);
  await page.locator('#menuclose').click();
  await page.locator('#menu').waitFor({ state: 'hidden' });
  await hold(page, 'a', () => game.car.steer > 0.05);
  await hold(page, 'd', () => game.car.steer < -0.05);
  const start = await page.evaluate(() => [game.car.x, game.car.z]);
  await hold(page, 'w', ([x, z]) => game.car.speed > 3 && Math.hypot(game.car.x - x, game.car.z - z) > 1, start);
  await hold(page, 's', () => game.car.reversing && game.car.speed < -0.5);
  await page.reload();
  await ready(page);
  await press('Escape');
  assert.equal(await stats.isChecked(), next);
  await page.locator('#menuclose').click();
  await page.locator('#menu').waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => game.cameraKind), 1);
  console.log('Camera and settings survived reload');
  await press('e');
  await page.waitForFunction(() => game.player.mode === 'foot');
  const position = await page.evaluate(() => [game.player.walker.x, game.player.walker.z]);
  await hold(page, 'w', ([x, z]) => Math.hypot(game.player.walker.x - x, game.player.walker.z - z) > 0.15, position);
  // Place a stationary Octavia beside the walker, on the side away from the original car.
  await page.evaluate(() => {
    const { walker: w, vehicle: v } = game.player;
    const yaw = Math.atan2(v.z - w.z, w.x - v.x);
    game.traffic.stand('octavia', null, w.x + 1.55 * Math.cos(yaw), w.z - 1.55 * Math.sin(yaw), yaw, w.y);
  });
  await press('e');
  await page.waitForFunction(() => game.player.driving && game.car.profile.id === 'octavia');
  console.log('Entered the Octavia');
}

async function mobile(page) {
  await page.locator('[data-key=KeyC]').tap();
  await page.waitForFunction(() => game.cameraKind === 1);
  const pedal = await page.locator('[data-key=KeyW]').boundingBox();
  assert.ok(pedal, 'Touch accelerator missing');
  const session = await page.context().newCDPSession(page);
  const point = { x: pedal.x + pedal.width / 2, y: pedal.y + pedal.height / 2 };
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  try { await page.waitForFunction(() => game.car.speed > 1); }
  finally { await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
  await page.waitForFunction(() => !document.querySelector('[data-key=KeyW]').classList.contains('on'));
  console.log('Touch camera and accelerator');
}
