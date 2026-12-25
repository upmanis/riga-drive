import { TouchKeys, noPinch } from './touch';
import { Car, EDGE, type Input } from './car';
import { Renderer, type CarState, type Mood, type View } from './renderer';
import { World } from './world';
import { Stream } from './stream';
import { Loose } from './loose';
import { Sound } from './audio';
import { Traffic } from './traffic';
import { Trams } from './trams';
import { Player } from './player';
import { Crowd } from './crowd';
import { RESTS } from './people';
import { Minimap, type Place } from './minimap';
import { clockText, daylight, readClock, sunOn } from './daytime';
import { Live, rigaHour } from './live';
import { Weather, inWeather, rainfall } from './weather';
import { clamp, mix, type V3 } from './math';
import { language, onLanguage, t as tr, tError, type Text } from './language';
/** Key T and ?mood=0..5: the hour, the weather (weather.ts) and, where it differs from what that weather brings, how wet the streets are */
const MOODS: [hour: number, weather: number, wet?: number][] = [
  [19, 0.08, 0.85],
  [15.5, 0.75],
  [20.75, 0.7],
  [23.5, 0.75],
  [15, 0],
  [14, 0.25],
];
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const cv = $<HTMLCanvasElement>('view');
let status = () => tr('Starting…');
const say = () => {
    $('status').textContent = status();
  },
  msg = (s: Text | (() => string), bad = false) => {
    status = typeof s === 'string' ? () => tr(s) : s;
    say();
    $('load').classList.toggle('bad', bad);
  };
onLanguage(say);
/** The stages of loading and how much of the bar each fills: the shared models, the programs of the graphics card, the streets around the car. The first two go on at the same time. The last hundredth is the first picture. */
const STAGES = { city: 0.4, light: 0.3, streets: 0.29 },
  got = { city: 0, light: 0, streets: 0 };
/** f: how much of this stage is done, 0 to 1. The number never goes back. */
const progress = (stage: keyof typeof STAGES) => (f: number) => {
  got[stage] = Math.max(got[stage], clamp(f, 0, 1));
  const sum = STAGES.city * got.city + STAGES.light * got.light + STAGES.streets * got.streets,
    n = Math.floor(sum * 100 + 1e-6);
  $('bar').style.transform = `scaleX(${sum})`;
  $('percent').textContent = `${n}%`;
  $('track').setAttribute('aria-valuenow', String(n));
};
noPinch(); // from the loading page on
async function start() {
  if (!navigator.gpu) return msg('This browser does not support WebGPU. Try a current version of Chrome, Edge or Safari on a computer.', true);
  // the city is on its way while the browser looks for the graphics card, which can take seconds, and while the card's programs are prepared
  msg('Loading the city…');
  const asks = new URLSearchParams(location.search),
    snd = new Sound(),
    sounds = snd.prepare(),
    city = World.load(
      'world/base.pack',
      progress('city'),
      /^\d+x\d+$/.test(asks.get('repeat') ?? '')
        ? (asks
            .get('repeat')!
            .split('x')
            .map(n => clamp(+n, 1, 40)) as [number, number])
        : undefined,
    );
  city.catch(() => {}); /* reported below */
  const ad = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!ad) return msg('No suitable graphics card was found for WebGPU.', true);
  const dev = await ad.requestDevice({
    requiredFeatures: (['timestamp-query', 'texture-compression-bc'] as GPUFeatureName[]).filter(f => ad.features.has(f)),
    requiredLimits: { maxBufferSize: Math.min(ad.limits.maxBufferSize, 1 << 28) },
  });
  let errs = 0;
  dev.onuncapturederror = e => {
    if (errs++ < 6) console.error('GPU:', e.error.message);
  };
  dev.lost.then(i => {
    if (i.reason !== 'destroyed') {
      $('load').hidden = false;
      msg('The graphics device stopped. Reload the page to continue.', true);
    }
  });
  const ctx = cv.getContext('webgpu')!,
    fmt = navigator.gpu.getPreferredCanvasFormat();
  ctx.configure({ device: dev, format: fmt, alphaMode: 'opaque' });
  const R = new Renderer(dev, ctx, cv, fmt),
    programs = R.prepare(progress('light'));
  programs.catch(() => {});
  /* reported below */ const world = await city;
  /* ?repeat=11x10 sets the city down 110 times, to test a large map */ {
    const at = world.head.spawns?.[new URLSearchParams(location.search).get('place') ?? ''];
    if (at) world.head.spawn = at;
  }
  /* ?place=alberta starts there */ msg('Preparing surfaces and light…');
  await programs;
  R.init(world);
  const loose = (world.loose = new Loose(world)) /* before the first tile, because each brings its own signs and benches */,
    stream = new Stream(world, R);
  await stream.start(world.head.spawn.x, world.head.spawn.z, progress('streets'));
  await sounds;
  const car = new Car(world),
    traffic = new Traffic(world, car, world.head.traffic?.cars, undefined, asks.get('traffic') === '0') /* ?traffic=0: no other cars */,
    ask = asks.get('people') /* ?people=0: empty streets, or another number */,
    crowd = new Crowd(world, car, ask !== '0', (x, z, r) => stream.ready(x, z, r));
  if (traffic.cars.length && world.head.trams && world.head.traffic?.tram) traffic.trams = new Trams(world, traffic, world.head.trams, world.head.traffic.tram);
  traffic.folk = crowd.folk;
  crowd.others = () => traffic.solids();
  const later = (what: 'doors' | 'monument', then = () => {}, wait = 3000) => {
    world
      .late(what, (...m) => R.fill(...m))
      .then(
        ok => {
          if (ok) then();
        },
        e => {
          console.warn(e.message);
          setTimeout(later, wait, what, then, Math.min(60000, wait * 2));
        },
      );
  };
  if (asks.get('photos') !== '0') /* ?photos=0: painted surfaces, to compare */ R.photos().catch(e => console.warn(e.message));
  later('doors', () => {
    traffic.doors = world.head.traffic?.doors ?? {};
  });
  later('monument');
  traffic.ready = (x, z, r) => stream.ready(x, z, r);
  const player = new Player(world, car, traffic, crowd);
  crowd.riders = () => (traffic.hidden ? [] : traffic.out.filter(c => c.spec.cycle));
  traffic.struck = (...hit) => crowd.struck(...hit);
  traffic.rest.forEach((m, k) => crowd.view.stains.set(m, RESTS + k * 16));
  if (+(ask ?? 0) > 0) crowd.want = Math.min(256, +ask!);
  const knock = () => {
    const [jx, jz] = loose.step(
      [
        ...(car.on ? [{ ...car.body, tops: car.profile.tops, x: car.x, y: car.y, z: car.z, yaw: car.yaw, vx: car.vx, vz: car.vz, w: car.w }] : []),
        ...traffic.solids(),
      ],
      car.on,
    );
    if (!car.on) return;
    car.vx += jx / car.body.mass;
    car.vz += jz / car.body.mass;
  };
  const keys = new Set<string>(),
    touch = new TouchKeys(
      $('touch'),
      () => snd.start(),
      c => {
        if (c === 'KeyC') nextCam();
        if (c === 'KeyE') use();
      },
    );
  let mood = clamp(+(new URLSearchParams(location.search).get('mood') ?? 4) | 0, 0, 5),
    cam = 0,
    lights = -1,
    orbit = 0,
    tilt = 0,
    idle = 9,
    drag = false,
    paused = false,
    stats = false,
    auto = true;
  // the light follows from two things: the hour, which the player sets, and the weather, which also wanders by itself; or both from Riga as it is now (live.ts)
  let hour = 0,
    light: Mood,
    stale = 0;
  const sky = new Weather(),
    dial = $<HTMLInputElement>('time'),
    vane = $<HTMLInputElement>('weather');
  const relight = (smooth = false) => {
    stale = 0;
    const now = Date.now();
    if (live.on) hour = rigaHour(now);
    light = inWeather(live.on ? daylight(hour, sunOn(now)) : daylight(hour), sky.at, sky.wet, sky.fog);
    if (live.on && live.report?.name) light.name = live.report.name;
    R.setMood(light, smooth);
    $('clock').textContent = clockText(live.on ? Math.floor(hour * 60 + 1e-6) / 60 : hour);
    $('reporttext').textContent = live.failed
      ? tr('No weather data')
      : tr('Riga now') + (live.report ? ` ${String(live.report.degrees).replace('-', '−')} °C` : '');
    dial.value = String(Math.round(hour * 60) % 1440);
    dial.setAttribute('aria-valuetext', clockText(hour));
    $('mood').textContent = tr(light.name);
    vane.value = String(sky.at * 100);
    vane.setAttribute('aria-valuetext', tr(light.name));
  };
  // the switch above the sliders. Custom brings back what the player had set, except when a key changes the time or the weather: that goes on from what is there now
  let mine: [hour: number, weather: number, wet: number] = [0, 0, 0],
    arrived = false;
  const live = new Live(() => {
    if (live.report) {
      sky.follow(live.report, !arrived);
      arrived = true;
    }
    relight(arrived);
  });
  const setLive = (on: boolean, stay = false) => {
    if (on === live.on) return;
    live.on = on;
    $('light').classList.toggle('live', on);
    $('report').hidden = !on;
    document.querySelector<HTMLInputElement>(`#source [value=${on ? 'live' : 'custom'}]`)!.checked = true;
    try {
      localStorage.setItem('sky', on ? 'live' : 'custom');
    } catch {
      /* private window */
    }
    if (on) {
      mine = [hour, sky.at, sky.wet];
      arrived = !!live.report;
      if (live.report) sky.follow(live.report, true);
      live.poll();
    } else if (stay) sky.follow(null);
    else {
      hour = mine[0];
      sky.set(mine[1], mine[2]);
    }
    relight();
  };
  const setMood = (i: number) => {
      setLive(false, true);
      mood = i;
      const [h, w, wet] = MOODS[i];
      hour = h;
      sky.set(w, wet);
      relight();
    },
    setTime = (h: number, smooth = false) => {
      setLive(false, true);
      hour = ((h % 24) + 24) % 24;
      relight(smooth);
    },
    setWeather = (w: number, smooth = false) => {
      setLive(false, true);
      sky.set(w);
      relight(smooth);
    };
  let wants = asks.get('live') === '1';
  try {
    wants ||= localStorage.getItem('sky') === 'live' && !['mood', 'time', 'weather', 'live'].some(k => asks.has(k));
  } catch {
    /* private window */
  }
  setMood(mood);
  {
    const h = readClock(asks.get('time')),
      w = asks.get('weather');
    if (h !== null) setTime(h);
    if (w !== null && isFinite(+w)) setWeather(+w / 100);
  }
  /* ?time=18:30&weather=75 */ if (wants) setLive(true); /* ?live=1, or as it was left last time */
  dial.addEventListener('input', () => setTime(+dial.value / 60, true));
  vane.addEventListener('input', () => setWeather(+vane.value / 100, true));
  for (const s of document.querySelectorAll<HTMLInputElement>('#source input'))
    s.addEventListener('change', () => {
      setLive(s.value === 'live');
      s.blur();
    });
  for (const s of [dial, vane]) s.addEventListener('change', () => s.blur()); // the arrow keys belong to the car
  // picture quality: how many pixels the finished picture has, and the range in which the drawn ones adapt to the speed of the computer; remembered in this browser
  const QUALITY: Text[] = ['Automatic', 'Sharp', 'Fast'];
  let quality = 0,
    range = [0.8, 1.5];
  const setQuality = (q: number) => {
    quality = q;
    auto = q < 2;
    const d = Math.min(devicePixelRatio || 1, 2);
    range = q === 1 ? [Math.min(1, d), d] : [0.8, Math.min(1.5, d)];
    R.out = q === 1 ? d : q === 0 ? Math.min(1.5, d) : 1;
    R.scale = q === 2 ? 0.8 : 1;
    $('quality').textContent = tr(QUALITY[q]);
    try {
      localStorage.setItem('quality', String(q));
    } catch {
      /* private window */
    }
  };
  try {
    quality = clamp(+(localStorage.getItem('quality') ?? 0) | 0, 0, 2);
  } catch {
    /* private window */
  }
  setQuality(quality);
  const setCars = (on: boolean) => {
    traffic.hide(!on);
    $('cars').textContent = tr(on ? 'On' : 'Off');
    try {
      localStorage.setItem('cars', on ? '1' : '0');
    } catch {
      /* private window */
    }
  };
  try {
    if (localStorage.getItem('cars') === '0') setCars(false);
  } catch {
    /* private window */
  } // key V: other cars on the streets, or none
  let map: Minimap | null = null;
  const pose = () =>
      player.driving ? { x: car.x, z: car.z, yaw: car.yaw, speed: car.speed } : { x: player.focus.x, z: player.focus.z, yaw: cy, speed: player.walker.v },
    waiting = () => (player.driving ? null : player.vehicle); // the car left behind
  // a click on the big map marks the nearest place on a street and asks before the car jumps there
  let goal: Place | null = null,
    landed = true;
  const drawAtlas = () => {
    if (!map || $('atlas').hidden) return;
    const sheet = $<HTMLCanvasElement>('atlasmap'),
      box = $('jump');
    map.atlas(sheet, pose(), EDGE, [innerWidth - 48, innerHeight - 130], goal, waiting());
    box.hidden = !goal;
    if (!goal) return;
    $('jumpstreet').textContent = goal.street;
    const [x, y] = map.spot(goal.x, goal.z),
      w = box.offsetWidth,
      h = box.offsetHeight;
    box.style.left = clamp(x - w / 2, 4, Math.max(4, sheet.clientWidth - w - 4)) + 'px';
    box.style.top = (y - h - 18 < 4 ? y + 18 : y - h - 18) + 'px';
  };
  const setGoal = (g: Place | null) => {
    goal = g;
    drawAtlas();
    if (!$('atlas').hidden) $(g ? 'jumpgo' : 'atlasclose').focus();
  };
  let early = false;
  /* the big map was asked for before it had loaded */ const openAtlas = (on: boolean) => {
    if (!map) {
      early = on;
      return;
    }
    if (on !== ($('atlas').hidden === true)) return;
    goal = null;
    $('jump').hidden = true;
    $('atlas').hidden = !on;
    keys.clear();
    touch.clear();
    snd.hush(on);
    if (on) {
      drawAtlas();
      $('atlasclose').focus();
    } else $('atlasclose').blur();
  }; // the game waits while the map is open
  $('map').addEventListener('click', () => openAtlas(true));
  $('atlas').addEventListener('click', e => {
    const on = e.target as Element;
    if (on.id === 'atlasmap') {
      const p = map?.at(e.offsetX, e.offsetY, EDGE);
      setGoal(p ? map!.nearest(p[0], p[1], pose().yaw, EDGE, (x, z, a) => !stream.ready(x, z) || world.fits(x, z, a)) : null);
    } else if (!on.closest('#jump')) openAtlas(false);
  });
  $('jumpno').addEventListener('click', () => setGoal(null));
  $('jumpgo').addEventListener('click', () => {
    if (!goal) return;
    player.seat();
    landed = false;
    car.teleport(goal.x, goal.z, goal.yaw);
    cy = car.yaw;
    orbit = tilt = shake = acc = 0;
    eyeY = car.y + car.profile.cam.near[1];
    openAtlas(false);
  });
  $('jump').addEventListener('keydown', e => {
    if (e.code === 'Space' || e.code === 'Enter') e.stopPropagation();
  }); // these press the button
  addEventListener('resize', drawAtlas);
  document.addEventListener('visibilitychange', () => {
    if ($('atlas').hidden) snd.hush(document.hidden);
  });
  onLanguage(() => {
    const [w, h] = world.head.size,
      n = (v: number) => v.toLocaleString(language());
    $('atlassize').textContent = `${n(w)} × ${n(h)} m`;
    relight(true);
    $('cars').textContent = tr(traffic.hidden ? 'Off' : 'On');
    $('quality').textContent = tr(QUALITY[quality]);
  });
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey) return;
    if ((e.target as Element).closest?.('#source') && /^(Arrow|Space)/.test(e.code)) return;
    /* they work the switch while it has the focus */ if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) {
      snd.start();
      if (e.code === 'KeyT') setMood((mood + 1) % 6);
      if (e.code === 'KeyC') nextCam();
      if (e.code === 'KeyE') use();
      if (e.code === 'KeyR') {
        if (player.driving) car.reset(e.shiftKey);
        else player.seat();
      }
      if (e.code === 'KeyL') lights = lights < 0 ? (light.lamps > 0 ? 0 : 1) : 1 - lights;
      if (e.code === 'KeyN') snd.toggle();
      if (e.code === 'KeyM') openAtlas($('atlas').hidden === true);
      if (e.code === 'Escape') {
        if (goal) setGoal(null);
        else openAtlas(false);
      }
      if (e.code === 'KeyQ') setQuality((quality + 1) % 3);
      if (e.code === 'KeyV') setCars(traffic.hidden);
      if (e.code === 'KeyF') {
        stats = !stats;
        $('stats').hidden = !stats;
      }
    }
    keys.add(e.code);
  });
  for (const k of ['pointerup', 'touchend', 'click']) addEventListener(k, () => snd.start()); // anywhere on the page; browsers differ in which of these allows sound
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => {
    keys.clear();
    touch.clear();
  });
  cv.addEventListener('pointerdown', e => {
    drag = true;
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointerup', () => (drag = false));
  cv.addEventListener('pointermove', e => {
    if (!drag) return;
    orbit -= e.movementX * 0.005;
    tilt = clamp(tilt + e.movementY * 0.003, player.driving ? -0.12 : cam === 2 ? -0.8 : -0.3, 0.9);
    idle = 0;
  });
  Minimap.load('world/map/overview.json', $<HTMLCanvasElement>('map'), $('street'), world).then(
    m => {
      map = m;
      $('gps').hidden = false;
      if (early) openAtlas(true);
    },
    e => console.warn(e),
  ); // the game runs without it
  const nextCam = () => {
    cam = (cam + 1) % 3;
  };
  /** E: in or out, but not while the ground is still loading */ const use = () => {
    if (landed && stream.ready(player.focus.x, player.focus.z)) player.use();
  };
  let pads = false; // gamepad Y, once per press
  player.sound = what => {
    if (what === 'door') snd.door();
    else snd.door(0.45);
  };
  player.walker.heard = (gain, grass) => snd.step(gain, grass);
  /** the camera glides from where it was, or jumps there at once */ let glide = 1,
    was: View | null = null,
    shown: View | null = null;
  player.moved = cut => {
    const on = player.driving;
    cy = on ? car.yaw : cy + orbit;
    orbit = tilt = shake = 0;
    idle = 9;
    acc = 0;
    was = cut ? null : shown;
    glide = was ? 0 : 1;
    eyeY = player.focus.y + (on ? car.profile.cam.near[1] : 1.7);
    dist = on ? car.profile.cam.near[0] : 2.9;
    document.body.dataset.mode = on ? 'drive' : 'foot';
    car.hit = 0;
  };
  document.body.dataset.mode = 'drive';
  /** which way the player wants to walk */ const walk = () => {
    const k = (...c: string[]) => +c.some(q => keys.has(q) || touch.has(q)),
      p = navigator.getGamepads?.().find(g => g?.connected),
      dead = (v = 0) => (Math.abs(v) > 0.15 ? v : 0);
    return {
      right: clamp(k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + dead(p?.axes[0]), -1, 1),
      ahead: clamp(k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') - dead(p?.axes[1]), -1, 1),
      run: !!k('ShiftLeft', 'ShiftRight', 'Space') || !!p?.buttons[0]?.pressed,
    };
  };
  const input = (): Input => {
    const k = (...c: string[]) => +c.some(q => keys.has(q) || touch.has(q));
    const p = navigator.getGamepads?.().find(g => g?.connected);
    const ax = p ? p.axes[0] : 0;
    return {
      throttle: Math.max(k('KeyW', 'ArrowUp'), p?.buttons[7]?.value ?? 0),
      brake: Math.max(k('KeyS', 'ArrowDown'), p?.buttons[6]?.value ?? 0),
      steer: clamp(k('KeyA', 'ArrowLeft') - k('KeyD', 'ArrowRight') - (Math.abs(ax) > 0.12 ? ax : 0), -1, 1),
      hand: !!k('Space') || !!p?.buttons[0]?.pressed,
    };
  };
  let last = performance.now(),
    acc = 0,
    cy = car.yaw,
    dist = 6.2,
    eyeY = car.y + 1.95,
    fps = 60,
    fpsN = 0,
    fpsT = last,
    tAdj = last + 3000,
    time = 0,
    shake = 0,
    override: View | null = null;
  /** on foot: behind the player, further back, or through their eyes */
  const afoot = (dt: number): View => {
    const w = player.walker;
    cy += orbit;
    orbit = 0;
    idle += dt;
    if (idle > 1.2 && w.v > 0.3 && player.mode === 'foot') {
      const d = w.yaw - cy;
      cy += Math.sin(d) * (1 + Math.cos(d)) * 0.5 * dt * 1.5;
    }
    /* swings behind them, but not when they walk towards the camera */ const s = Math.sin(cy),
      k = Math.cos(cy);
    if (cam === 2 && player.mode === 'foot') {
      const y = w.y + 1.66,
        x = w.x + s * 0.1,
        z = w.z + k * 0.1,
        a = -0.04 - tilt;
      eyeY = y;
      return { eye: [x, y, z], at: [x + s * Math.cos(a) * 10, y + Math.sin(a) * 10, z + k * Math.cos(a) * 10], fov: 1.15 };
    }
    const far = cam === 1 ? 5.4 : player.mode === 'busy' ? 4.3 : 2.9,
      side = cam === 1 ? 0 : 0.28 /* a little over the right shoulder */,
      px = w.x - k * side,
      pz = w.z + s * side,
      hit = world.ray(px, pz, -s, -k, far + 0.5, w.y) - 0.3;
    dist = hit < dist ? Math.max(0.7, hit) : mix(dist, Math.min(far, hit), 1 - Math.exp(-dt * 5));
    const ex = px - s * dist,
      ez = pz - k * dist,
      ey = w.y + (cam === 1 ? 2.3 : 1.78) + tilt * dist * 0.9;
    eyeY = mix(eyeY, Math.max(ey, world.groundH(ex, ez, w.y) + 0.25), 1 - Math.exp(-dt * 12));
    return { eye: [ex, eyeY, ez], at: [px + s * 2.5, w.y + 1.42, pz + k * 2.5], fov: 1.0 };
  };
  const view = (dt: number): View => {
    if (override) return override;
    let v = player.driving ? behind(dt) : afoot(dt);
    if (glide < 1 && was) {
      glide = Math.min(1, glide + dt / 0.6);
      const t = glide * glide * (3 - 2 * glide),
        a = was,
        m = (p: V3, q: V3) => p.map((n, i) => mix(n, q[i], t)) as V3;
      v = { eye: m(a.eye, v.eye), at: m(a.at, v.at), fov: mix(a.fov, v.fov, t) };
    }
    return (shown = v);
  };
  const behind = (dt: number): View => {
    const C = car.profile.cam,
      s = car.speed;
    idle += dt;
    if (idle > 2 && Math.abs(s) > 2) {
      orbit *= Math.exp(-dt * 2.5);
      tilt *= Math.exp(-dt * 2.5);
    }
    const vyaw = Math.hypot(car.vx, car.vz) > 4 && s > 0 ? Math.atan2(car.vx, car.vz) : car.yaw;
    let dy = car.yaw + Math.atan2(Math.sin(vyaw - car.yaw), Math.cos(vyaw - car.yaw)) * 0.45 - cy;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    cy += dy * (1 - Math.exp(-dt * 5.5));
    const f: V3 = [Math.sin(car.yaw), 0, Math.cos(car.yaw)];
    shake = Math.max(shake * Math.exp(-dt * 7), car.hit * 0.012);
    const jx = (Math.random() - 0.5) * shake,
      jy = (Math.random() - 0.5) * shake;
    if (cam === 2) {
      const a = car.yaw + orbit,
        [b, up] = C.bonnet,
        h = car.y + up;
      return {
        eye: [car.x + f[0] * b + jx, h + jy, car.z + f[2] * b],
        at: [car.x + f[0] * b + Math.sin(a) * 10, h - 0.3 - tilt * 6 - car.pitch * 6, car.z + f[2] * b + Math.cos(a) * 10],
        fov: 1.1,
      };
    }
    const [far, high] = cam === 1 ? C.far : C.near,
      a = cy + orbit,
      want = far + clamp(s, 0, 40) * 0.035,
      dx = -Math.sin(a),
      dz = -Math.cos(a),
      hit = world.ray(car.x, car.z, dx, dz, want + 0.5, car.y) - 0.45;
    dist = hit < dist ? Math.max(1.6, hit) : mix(dist, Math.min(want, hit), 1 - Math.exp(-dt * 4));
    const ey = car.y + high + tilt * dist * 0.9,
      ex = car.x + dx * dist,
      ez = car.z + dz * dist;
    eyeY = mix(eyeY, Math.max(ey, world.groundH(ex, ez, car.y) + 0.35), 1 - Math.exp(-dt * 10));
    return { eye: [ex + jx, eyeY + jy, ez], at: [car.x + Math.sin(a) * 2.2, car.y + 1.12, car.z + Math.cos(a) * 2.2], fov: 1.0 + clamp(s, 0, 45) * 0.0052 };
  };
  /** one step of everything that moves */ const move = (i: Input) => {
    if (player.driving) car.step(1 / 120, i);
    else {
      const w = walk();
      player.step(1 / 120, w.right, w.ahead, w.run, cy + orbit);
    }
    traffic.step(1 / 120);
    crowd.step();
    knock();
  };
  const tick = (dt: number, i: Input) => {
    const { x, z } = player.focus;
    stream.update(x, z);
    if (!stream.ready(x, z)) {
      acc = 0;
      stream.waits++;
      return;
    }
    /* the car stands still until there is ground under it */ if (!landed) {
      landed = true;
      const g = map?.nearest(car.x, car.z, car.yaw, EDGE, (x, z, a) => stream.ready(x, z) && world.fits(x, z, a));
      if (g) {
        car.teleport(g.x, g.z, g.yaw);
        cy = car.yaw;
        eyeY = car.y + car.profile.cam.near[1];
      }
    }
    /* only now is it known what stands at the end of a jump */ acc += dt;
    while (acc >= 1 / 120) {
      move(i);
      acc -= 1 / 120;
    }
  };
  /** the E36, driven or standing somewhere */ let own: CarState | null = null;
  const draw = (dt: number) => {
    time += dt;
    const on = lights < 0 ? +(light.lamps > 0) : lights;
    const v = view(dt),
      e36 = car.on && car.profile.id === 'e36',
      { x, y, z } = player.focus;
    traffic.lamps = on;
    crowd.view.eyes = player.mode === 'foot' && cam === 2 && glide === 1;
    crowd.frame(dt, v.eye, v.at, hour, rainfall(sky.at));
    R.people.update(crowd.view);
    loose.show(R);
    const others = traffic.view(),
      left = others.e36;
    if (e36 || !own)
      own = {
        mats: car.matrices(),
        pos: [car.x, car.y, car.z],
        yaw: car.yaw,
        lights: on,
        brake: +car.braking,
        reverse: +car.reversing,
        time,
        focus: [x, y, z],
        own: true,
      };
    else own = { ...own, ...left, lights: 0, brake: 0, reverse: 0, time, focus: [x, y, z], own: false };
    world.parked?.show(R);
    R.render(v, own, others);
  };
  const dec = (v: number) => v.toLocaleString(language(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const loop = (t: number) => {
    requestAnimationFrame(loop);
    if (paused || $('atlas').hidden === false) {
      last = fpsT = t;
      fpsN = 0;
      return;
    }
    const raw = (t - last) / 1000,
      dt = Math.min(raw, 0.05);
    last = t;
    if (raw <= 0) return;
    fps = mix(fps, 1 / raw, 0.05);
    fpsN++;
    if (t - fpsT >= 500) {
      $('fps').textContent = String(Math.round((fpsN * 1000) / (t - fpsT)));
      fpsN = 0;
      fpsT = t;
    }
    /* shown rate: frames counted over half a second */ const y = !!navigator.getGamepads?.().find(g => g?.connected)?.buttons[3]?.pressed;
    if (y && !pads) use();
    pads = y;
    const i = input(),
      sweep = +keys.has('BracketRight') - +keys.has('BracketLeft');
    if (sweep) setTime(hour + sweep * dt * 2, true);
    stale += +sky.step(dt) * dt;
    if (live.on) {
      live.poll();
      if (Math.abs(rigaHour(Date.now()) - hour) > 1 / 720) relight(true); /* every five seconds */
    }
    if (stale > 0.25) relight(true);
    /* the sky is drawn anew each time, so not in every picture */ tick(dt, i);
    draw(dt);
    snd.update(car, i.throttle, i.hand, dt, player.driving && cam === 2, light.rain, player.driving);
    map?.update(pose(), dt, waiting());
    {
      const t = player.mode === 'foot' ? player.target : null,
        h = $('hint');
      if (h.hidden !== !t) h.hidden = !t;
      if (t) {
        const text = tr(t.driver ? 'Take this car' : 'Get in');
        if ($('hinttext').textContent !== text) $('hinttext').textContent = text;
      }
    }
    $('speed').textContent = String(Math.round(Math.abs(car.speed) * 3.6));
    $('gear').textContent =
      car.reversing || car.speed < -0.5
        ? 'R'
        : Math.abs(car.speed) < 0.3
          ? 'N'
          : ['corolla', 'bolt', 'model3'].includes(car.profile.id)
            ? 'D' /* no steps between gears */
            : String(car.gear);
    if (stats)
      $('stats').textContent =
        `GPU ${R.gpuMs ? dec(R.gpuMs) + ' ms' : tr('n/a')} · ${R.w}×${R.h} · ${dec(R.tris / 1e6)}${tr('M triangles')} · ${R.draws} ${tr('draws')}`;
    // drawn pixels follow the speed of the graphics card; the finished picture keeps its size
    if (auto && t > tAdj && R.gpuMs) {
      tAdj = t + 1000;
      const [lo, hi] = range,
        next = Math.min(hi, R.scale + 0.1);
      if (fps < 54 && R.gpuMs > 12 && R.scale > lo) {
        R.scale = Math.max(lo, R.scale * Math.max(0.75, Math.min(0.93, Math.sqrt(13 / R.gpuMs))));
        R.gpuMs = 0;
      } else if (fps > 57 && R.scale < hi && R.gpuMs * (next / R.scale) ** 2 < 12) {
        R.scale = next;
        R.gpuMs = 0;
      }
    }
  };
  // test hook: deterministic stepping and fixed cameras for automated checks
  Object.assign(window, {
    game: {
      player,
      use,
      keys,
      car,
      traffic,
      crowd,
      loose,
      world,
      R,
      stream,
      dev,
      snd,
      setMood,
      setTime,
      setWeather,
      setLive,
      live,
      sky,
      pause: (p: boolean) => (paused = p),
      look: (v: View | null) => {
        override = v;
      },
      setAuto: (a: boolean) => (auto = a),
      cam: (c: number) => (cam = c),
      sim: (sec: number, i: Partial<Input>) => {
        for (let k = 0; k < sec * 120; k++) move({ throttle: 0, brake: 0, steer: 0, hand: false, ...i });
        return { x: +car.x.toFixed(2), z: +car.z.toFixed(2), kmh: +(car.speed * 3.6).toFixed(1), yaw: +car.yaw.toFixed(3), slip: +car.slip.toFixed(2) };
      },
      frames: (n: number) => {
        for (let k = 0; k < n; k++) draw(1 / 60);
      },
    },
  });
  draw(1 / 60);
  $('load').hidden = true;
  $('hud').hidden = false;
  requestAnimationFrame(loop);
  setTimeout(() => R.mirrors().catch(e => console.warn(e.message)), 300);
}
start().catch(e => {
  console.error(e);
  msg(() => `${tr('Something went wrong while starting:')} ${tError(e instanceof Error ? e.message : String(e))}`, true);
});
