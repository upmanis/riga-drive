// Starts the game and keeps it going: loads the city, puts car, traffic, people and trams into it, and moves and draws everything.
// The parts with a life of their own are in game/: page, sky, settings, controls, camera, atlas, hud.
import { entry, played } from './account';
import './changelog';
import { noPinch } from './touch';
import { Car, type Input } from './car';
import { Renderer, type CarState, type View } from './renderer';
import { World } from './world';
import { Stream } from './stream';
import { Loose } from './loose';
import { Sound } from './audio';
import { Traffic } from './traffic';
import { Trams } from './trams';
import { NearCars } from './game/nearcars';
import { Player } from './player';
import { Bikes } from './cycle/bikes';
import { Knocked } from './cycle/knocked';
import { Crowd } from './crowd';
import { Birds } from './birds';
import { rainfall } from './weather';
import { clamp } from './math';
import { t as tr, tError } from './language';
import { Atlas } from './game/atlas';
import { Camera } from './game/camera';
import { Wanted } from './game/wanted';
import { PoliceSign } from './game/police-sign';
import { Controls } from './game/controls';
import { Horn } from './game/horn';
import { Hud } from './game/hud';
import { Menu } from './game/menu';
import { $, msg, progress } from './game/page';
import { Quality, kept, switched } from './game/settings';
import { Sky } from './game/sky';
import { startAt } from './game/start';

const cv = $<HTMLCanvasElement>('view');

noPinch(); // from the loading page on
async function start() {
  if (!navigator.gpu) return msg('This browser does not support WebGPU. Try a current version of Chrome, Edge or Safari on a computer.', true);
  await entry; // nobody plays without signing in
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
    world.head.spawn = startAt(world, new URLSearchParams(location.search).get('place'));
  }
  /* ?place=alberta starts there */ msg('Preparing surfaces and light…');
  await programs;
  R.init(world);
  const loose = (world.loose = new Loose(world)) /* before the first tile, because each brings its own signs and benches */,
    stream = new Stream(world, R);
  await stream.start(world.head.spawn.x, world.head.spawn.z, progress('streets'));
  await sounds;
  const car = new Car(world),
    bikes = new Bikes(world, world.head.traffic?.cars ?? []),
    traffic = new Traffic(world, car, world.head.traffic?.cars, undefined, asks.get('traffic') === '0') /* ?traffic=0: no other cars */,
    ask = asks.get('people') /* ?people=0: empty streets, or another number */,
    crowd = new Crowd(world, car, ask !== '0', (x, z, r) => stream.ready(x, z, r));
  if (traffic.cars.length && world.head.trams && world.head.traffic?.tram) traffic.trams = new Trams(world, traffic, world.head.trams, world.head.traffic.tram);
  traffic.folk = crowd.folk;
  const nearCars = new NearCars(world, traffic, R);
  crowd.others = () => [...traffic.solids(), ...bikes.boxes()];
  crowd.tram = (x, y, z) => traffic.trams?.wants(x, y, z) ?? null;
  const birds = new Birds(world, car, crowd, asks.get('birds') !== '0', (x, z, r) => stream.ready(x, z, r)); /* ?birds=0: none */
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
  const player = new Player(world, car, traffic, crowd, bikes);
  const wanted = new Wanted({ W: world, car, player, crowd, traffic });
  let hunted = asks.get('chase') === '1'; /* the player is wanted from the start */
  crowd.riders = () => traffic.out.filter(c => c.spec.cycle);
  traffic.struck = (...hit) => crowd.struck(...hit);
  const knocked = new Knocked({ crowd, traffic, bikes });
  if (+(ask ?? 0) > 0) crowd.want = Math.min(256, +ask!);
  const knock = () => {
    const cars = [
      ...(car.on ? [{ ...car.body, tops: car.profile.tops, x: car.x, y: car.y, z: car.z, yaw: car.yaw, vx: car.vx, vz: car.vz, w: car.w }] : []),
      ...traffic.solids(),
    ];
    const [jx, jz] = loose.step(cars, car.on);
    bikes.step(cars);
    if (!car.on) return;
    car.vx += jx / car.body.mass;
    car.vz += jz / car.body.mass;
  };
  const sky = new Sky(R, asks),
    quality = new Quality(R),
    camera = new Camera(car, player, world, cv),
    hud = new Hud(car, player, R),
    view = kept('camera', 0, 3, k => (camera.kind = k)),
    sound = switched('sound', true, on => snd.mute(!on)),
    stats = switched('stats', false, on => hud.showStats(on));
  /* the police come after a player who gives them a reason; ?chase=0 or 1 goes before the choice in the menu */
  switched('chase', true, on => wanted.turn(on), asks.get('chase'));
  let lights = -1 /* key L: -1 as the light asks for, else off or on */,
    paused = false,
    last = performance.now(),
    acc = 0,
    time = 0,
    landed = true; /* false: after a jump, until there is ground */
  /** E: in or out, but not while the ground is still loading */
  const use = () => {
    if (landed && !wanted.over && stream.ready(player.focus.x, player.focus.z)) player.use();
  };
  const atlas = new Atlas(world, {
    pose: () =>
      player.driving
        ? { x: car.x, z: car.z, yaw: car.yaw, speed: car.speed }
        : { x: player.focus.x, z: player.focus.z, yaw: camera.yaw, speed: player.walker.v },
    waiting: () => {
      const bike = player.riding.last;
      if (player.driving) return null;
      return bike && bikes.list.includes(bike) ? bike.cycle : player.vehicle;
    },
    ready: (x, z) => stream.ready(x, z),
    jump: to => {
      wanted.leave();
      player.seat();
      landed = false;
      car.teleport(to.x, to.z, to.yaw);
      camera.jump();
      acc = 0;
    },
    open: on => {
      controls.clear();
      snd.hush(on);
    },
  });
  const menu = new Menu(world.head.traffic?.cars ?? [], on => {
    controls.clear();
    snd.hush(on || document.hidden);
  });
  const controls = new Controls(() => snd.start(), {
    KeyT: () => sky.nextMood(),
    KeyC: () => view.turn(),
    KeyE: use,
    KeyR: e => {
      if (wanted.over) return;
      if (player.driving) car.reset(e!.shiftKey && !wanted.active); // no way out of a chase
      else if (!wanted.active) player.seat();
    },
    KeyL: () => {
      lights = lights < 0 ? (sky.light.lamps > 0 ? 0 : 1) : 1 - lights;
    },
    KeyH: () => horn.press(),
    KeyN: () => sound.turn(),
    KeyM: () => atlas.open($('atlas').hidden === true),
    Escape: e => {
      if (atlas.shown) atlas.back();
      else menu.open(e);
    },
    KeyQ: () => quality.turn(),
    KeyF: () => stats.turn(),
  });
  const horn = new Horn(car, player, traffic, () => controls.down('KeyH'));
  document.addEventListener('visibilitychange', () => {
    if ($('atlas').hidden && !menu.shown) snd.hush(document.hidden);
  });
  player.sound = what => {
    if (what === 'grab' || what === 'lift') return snd.bike(what === 'grab' ? 0.5 : 1);
    if (what === 'door') snd.door();
    else snd.door(0.45);
  };
  player.walker.heard = (gain, grass) => snd.step(gain, grass);
  player.moved = cut => {
    camera.moved(cut);
    acc = 0;
    document.body.dataset.mode = player.driving ? 'drive' : 'foot';
    car.hit = 0;
  };
  document.body.dataset.mode = 'drive';
  const police = new PoliceSign(wanted);
  // let go again on the nearest street, in the player's own car
  wanted.free = () => {
    const { x, z, yaw } = player.focus,
      g = atlas.near(x, z, yaw) ?? world.head.spawn;
    player.release(g.x, g.z, g.yaw);
    camera.jump();
    camera.land();
  };
  /** one step of everything that moves */
  const move = (i: Input) => {
    if (wanted.over) i = { ...i, throttle: 0, brake: car.speed > 0.3 ? 1 : 0, steer: 0, hand: true };
    car.wet = sky.weather.wet;
    if (player.driving) {
      car.step(1 / 120, player.steer(i));
      player.carried();
    } else {
      const w = wanted.over ? { right: 0, ahead: 0, run: false } : controls.walk();
      player.step(1 / 120, w.right, w.ahead, w.run, camera.yaw + camera.orbit);
    }
    if (hunted && !wanted.active) wanted.crime(1);
    hunted = false;
    wanted.step(1 / 120);
    traffic.step(1 / 120);
    knocked.step(1 / 120);
    crowd.step();
    birds.step();
    knock();
  };
  /** false: nothing has moved */
  const tick = (dt: number, i: Input) => {
    const { x, z } = player.focus;
    stream.update(x, z);
    if (!stream.ready(x, z)) {
      acc = 0;
      stream.waits++;
      return false;
    } /* the car stands still until there is ground under it */
    if (!landed) {
      landed = true;
      const g = atlas.near(car.x, car.z, car.yaw);
      if (g) {
        car.teleport(g.x, g.z, g.yaw);
        camera.land();
      }
    } /* only now is it known what stands at the end of a jump */
    acc += dt;
    while (acc >= 1 / 120) {
      move(i);
      acc -= 1 / 120;
    }
    return true;
  };
  /** the E36, driven or standing somewhere */
  let own: CarState | null = null;
  const draw = (dt: number) => {
    time += dt;
    const on = lights < 0 ? +(sky.light.lamps > 0) : lights;
    const v = camera.view(dt),
      e36 = car.on && car.profile.id === 'e36',
      { x, y, z } = player.focus;
    traffic.lamps = on;
    crowd.view.eyes = camera.eyes;
    crowd.frame(dt, v.eye, v.at, sky.hour, rainfall(sky.weather.at));
    R.people.update(crowd.view);
    birds.frame(dt);
    R.birds.update(birds.view);
    loose.show(R);
    nearCars.show(v.eye[0], v.eye[2]);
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
    R.hour = sky.hour;
    R.render(v, own, others);
  };
  const loop = (t: number) => {
    requestAnimationFrame(loop);
    if (paused || atlas.shown || menu.shown) {
      last = t;
      hud.rest(t);
      return;
    }
    const raw = (t - last) / 1000,
      beats = Math.round(raw * 120),
      /* times of pictures tremble a little; without this some would get a step of 1/120 s too many and the next one too few, and the street would jerk */
      dt = beats && beats < 6 && Math.abs(raw * 120 - beats) < 0.12 ? (beats + 1e-6) / 120 : Math.min(raw, 0.05);
    last = t;
    if (raw <= 0) return;
    hud.tick(t, raw);
    controls.poll();
    const i = controls.drive(),
      sweep = +controls.keys.has('BracketRight') - +controls.keys.has('BracketLeft');
    if (sweep) sky.turnTime(sweep * dt * 2);
    sky.step(dt);
    const pace = tick(dt, i) ? Math.abs(player.driving ? car.speed : player.walker.v) : 0;
    // a bicycle is driven like a car, but its kilometres are neither by car nor on foot
    played.step(raw, player.driving && !car.cycle ? pace * dt : 0, player.mode === 'foot' ? pace * dt : 0, pace > 0.3);
    draw(dt);
    snd.update(car, i.throttle, i.hand, dt, player.driving && camera.kind === 2, sky.light.rain, player.driving);
    snd.fountain(camera.now, player.driving && !car.cycle && camera.kind === 2);
    snd.siren(traffic.siren, camera.kind === 2);
    snd.beep(horn.beeps, camera.kind === 2);
    atlas.update(dt);
    hud.show();
    police.show();
    snd.hunted(wanted.sirens, camera.kind === 2);
    horn.show();
    quality.adapt(t, hud.fps);
  };
  // test hook: deterministic stepping and fixed cameras for automated checks
  Object.assign(window, {
    game: {
      player,
      use,
      keys: controls.keys,
      car,
      traffic,
      wanted,
      crowd,
      birds,
      loose,
      bikes,
      world,
      R,
      stream,
      dev,
      snd,
      setMood: (i: number) => sky.setMood(i),
      setTime: (h: number, smooth?: boolean) => sky.setTime(h, smooth),
      setWeather: (w: number, smooth?: boolean) => sky.setWeather(w, smooth),
      setLive: (on: boolean, stay?: boolean) => sky.setLive(on, stay),
      live: sky.live,
      sky: sky.weather,
      pause: (p: boolean) => (paused = p),
      look: (v: View | null) => {
        camera.override = v;
      },
      setAuto: (a: boolean) => (quality.auto = a),
      cam: (c: number) => (camera.kind = c),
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
