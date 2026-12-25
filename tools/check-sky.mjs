// The time and weather that a player has chosen are there again at the next start: part of npm run check. It has stand-ins for the page.
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
const need = (ok, what) => {
  if (!ok) throw new Error(what);
};
const nothing = () => {},
  elements = new Map(),
  store = new Map();
const element = id => {
  if (elements.has(id)) return elements.get(id);
  const heard = {};
  const e = {
    value: '',
    style: {},
    dataset: {},
    classList: { toggle: nothing, add: nothing, remove: nothing },
    setAttribute: nothing,
    getAttribute: () => null,
    querySelectorAll: () => [],
    querySelector: () => null,
    contains: () => false,
    blur: nothing,
    addEventListener: (what, f) => (heard[what] = [...(heard[what] ?? []), f]),
    /** as if the player had moved or pressed it */
    use(what, value = e.value) {
      e.value = value;
      for (const f of heard[what] ?? []) f({});
    },
    forget: () => Object.keys(heard).forEach(k => delete heard[k]),
  };
  elements.set(id, e);
  return e;
};
const custom = element('custom'),
  live = element('live');
custom.value = 'custom';
live.value = 'live';
globalThis.NodeFilter = { SHOW_TEXT: 4, SHOW_ELEMENT: 1 };
globalThis.addEventListener = nothing;
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
globalThis.document = {
  body: element('body'),
  documentElement: element('html'),
  getElementById: element,
  querySelector: s => (s.includes('live') ? live : s.includes('custom') ? custom : element(s)),
  querySelectorAll: s => (s === '#source input' ? [custom, live] : []),
  createTreeWalker: () => ({ nextNode: () => null }),
  addEventListener: nothing,
};
globalThis.fetch = async () => new Promise(nothing); // the weather in Riga does not come
const vite = await createServer({
  root: fileURLToPath(new URL('../', import.meta.url)),
  logLevel: 'error',
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
});
try {
  const S = await vite.ssrLoadModule('/src/settings.ts'),
    { Sky } = await vite.ssrLoadModule('/src/game/sky.ts');
  const start = (asks = '') => {
    for (const e of elements.values()) e.forget();
    return new Sky({ setMood: nothing }, new URLSearchParams(asks));
  };
  const is = (sky, on, hour, weather, what) =>
    need(
      sky.live.on === on && (on || (Math.abs(sky.hour - hour) < 0.01 && Math.abs(sky.weather.at - weather) < 0.01)),
      `${what}: ${sky.live.on ? 'real time' : `${sky.hour.toFixed(2)} h, weather ${sky.weather.at}`}`,
    );
  is(start(), false, 8, 0, 'The first start');
  element('time').use('input', '1110');
  element('weather').use('input', '75');
  need(S.setting('light') === '1110,75,100' && S.unsaved().includes('light'), `Saves ${S.setting('light')}`);
  let sky = start();
  is(sky, false, 18.5, 0.75, 'The next start after custom');
  for (let i = 0; i < 400; i++) sky.step(1);
  element('time').use('input', '1200');
  need(S.setting('light') === '1200,75,100', `A new time saves where the weather has wandered to: ${S.setting('light')}`);
  element('time').use('input', '1110');
  sky = start();
  live.use('change');
  sky = start();
  is(sky, true, 0, 0, 'The next start after real time');
  custom.use('change');
  is(sky, false, 18.5, 0.75, 'Back to custom after a start in real time');
  is(start('time=10:00'), false, 10, 0, 'An address with a time');
  need(S.setting('light') === '1110,75,100', 'An address changes what is saved');
  start().nextMood();
  is(start(), false, 14, 0.25, 'The next start after key T');
  store.clear();
  sky = start();
  S.receive({ sky: 'live', light: '600,50,5' });
  is(sky, true, 0, 0, 'Real time from the account');
  custom.use('change');
  is(sky, false, 10, 0.5, 'Custom after the account has answered');
  store.set('light', 'nonsense');
  is(start(), false, 8, 0, 'A start with a broken setting');
  console.log('custom time and weather, and real time, are there again at the next start');
} finally {
  await vite.close();
}
