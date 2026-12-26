// The small map in the corner and the big one (key M). A click on the big map marks the nearest place on a street and asks before the car jumps there.
import { EDGE } from '../car';
import { language, onLanguage } from '../language';
import { clamp } from '../math';
import { Minimap, type Place, type Pose, type Spot } from '../minimap';
import type { World } from '../world';
import { $ } from './page';

export class Atlas {
  private map: Minimap | null = null;
  private goal: Place | null = null;
  /** the big map was asked for before it had loaded */ private early = false;

  private available = new EventTarget();
  private failed = false;

  onReady(draw: () => void) {
    this.available.addEventListener('ready', draw);
  }

  preview(canvas: HTMLCanvasElement, room: [number, number]) {
    this.map?.atlas(canvas, this.on.pose(), EDGE, room, null, this.on.waiting());
    return this.map ? 'ready' : this.failed ? 'Map unavailable' : 'Loading map…';
  }

  constructor(
    private world: World,
    private on: {
      /** where the player is */ pose: () => Pose;
      /** the car left behind */ waiting: () => Spot | null;
      ready: (x: number, z: number) => boolean;
      jump: (to: Place) => void;
      /** the big map was opened or closed; the game waits while it is open */ open: (on: boolean) => void;
    },
  ) {
    $('map').addEventListener('click', () => this.open(true));
    $('atlas').addEventListener('click', e => {
      const at = e.target as Element;
      if (at.id === 'atlasmap') {
        const p = this.map?.at(e.offsetX, e.offsetY, EDGE);
        this.mark(p ? this.map!.nearest(p[0], p[1], on.pose().yaw, EDGE, (x, z, a) => !on.ready(x, z) || world.fits(x, z, a)) : null);
      } else if (!at.closest('#jump')) this.open(false);
    });
    $('jumpno').addEventListener('click', () => this.mark(null));
    $('jumpgo').addEventListener('click', () => {
      if (!this.goal) return;
      on.jump(this.goal);
      this.open(false);
    });
    $('jump').addEventListener('keydown', e => {
      if (e.code === 'Space' || e.code === 'Enter') e.stopPropagation();
    }); // these press the button
    addEventListener('resize', () => this.draw());
    onLanguage(() => {
      const [w, h] = world.head.size,
        n = (v: number) => v.toLocaleString(language());
      $('atlassize').textContent = `${n(w)} × ${n(h)} m`;
    });
    Minimap.load('world/map/overview.json', $<HTMLCanvasElement>('map'), $('street'), world).then(
      m => {
        this.map = m;
        this.available.dispatchEvent(new Event('ready'));
        $('gps').hidden = false;
        if (this.early) this.open(true);
      },
      e => {
        this.failed = true;
        this.available.dispatchEvent(new Event('ready'));
        console.warn(e);
      },
    ); // the game runs without it
  }
  get shown() {
    return $('atlas').hidden === false;
  }
  open(on: boolean) {
    if (!this.map) {
      this.early = on;
      return;
    }
    if (on !== ($('atlas').hidden === true)) return;
    this.goal = null;
    $('jump').hidden = true;
    $('atlas').hidden = !on;
    this.on.open(on);
    if (on) {
      this.draw();
      $('atlasclose').focus();
    } else $('atlasclose').blur();
  }
  /** key Escape: the question first, then the map */
  back() {
    if (this.goal) this.mark(null);
    else this.open(false);
  }
  update(dt: number) {
    this.map?.update(this.on.pose(), dt, this.on.waiting());
  }
  /** a place near the car where it stands free, once it is known what is there */
  near(x: number, z: number, yaw: number) {
    return this.map?.nearest(x, z, yaw, EDGE, (x, z, a) => this.on.ready(x, z) && this.world.fits(x, z, a));
  }
  private mark(g: Place | null) {
    this.goal = g;
    this.draw();
    if (!$('atlas').hidden) $(g ? 'jumpgo' : 'atlasclose').focus();
  }
  private draw() {
    const { map, goal } = this;
    if (!map || $('atlas').hidden) return;
    const sheet = $<HTMLCanvasElement>('atlasmap'),
      box = $('jump');
    map.atlas(sheet, this.on.pose(), EDGE, [innerWidth - 48, innerHeight - 130], goal, this.on.waiting());
    box.hidden = !goal;
    if (!goal) return;
    $('jumpstreet').textContent = goal.street;
    const [x, y] = map.spot(goal.x, goal.z),
      w = box.offsetWidth,
      h = box.offsetHeight;
    box.style.left = clamp(x - w / 2, 4, Math.max(4, sheet.clientWidth - w - 4)) + 'px';
    box.style.top = (y - h - 18 < 4 ? y + 18 : y - h - 18) + 'px';
  }
}
