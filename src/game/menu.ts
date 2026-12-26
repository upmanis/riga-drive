// The menu of key Escape. The game waits while it is open. It has the settings, such as the police chase, and lists every
// car of the game: the player's own and each model in traffic.
import { language, onLanguage, t, type Text } from '../language';
import { FLEET, type Spec } from '../traffic';
import { PROFILES, type Profile } from '../vehicles';
import type { Atlas } from './atlas';
import { $ } from './page';

/** Full names, and what is special about a car. One that is not here appears under the name in its SPEC. */
const NAMES: Record<string, [name: string, role?: Text]> = {
  e36: ['BMW E36', 'Your car'],
  superb: ['Škoda Superb', 'Police'],
  octavia: ['Škoda Octavia', 'Taxi'],
  corolla: ['Toyota Corolla'],
  bolt: ['Toyota Corolla Touring Sports', 'Bolt taxi'],
  xc60: ['Volvo XC60'],
  model3: ['Tesla Model 3'],
  sprinter: ['Mercedes Sprinter'],
  vaz2106: ['VAZ-2106'],
  porsche911: ['Porsche 911 Turbo S'],
  gclass: ['Mercedes-AMG G 63'],
};

/** taken by npm run car-pictures; a car without one is listed without a picture */
const PICTURES = import.meta.glob<string>('../cars/*.webp', { eager: true, query: '?url', import: 'default' });

/** the most power its engine gives in the game */
function horsepower(p: Profile) {
  let kw = 0;
  for (let rpm = 100; rpm <= p.limit; rpm += 50) kw = Math.max(kw, (p.torque(rpm) * rpm) / 9549);
  return Math.round(kw * 1.36);
}

/** every model once: the player's own first, then as in FLEET */
const models = (specs: Spec[]) =>
  [...new Set(['e36', ...FLEET.map(([id]) => id)])].map(id => {
    const [name, role] = NAMES[id] ?? [specs.find(s => s.id === id)?.name ?? id];
    return { name, role, picture: PICTURES[`../cars/${id}.webp`], power: PROFILES[id] ? horsepower(PROFILES[id]) : null };
  });

export class Menu {
  private box = $<HTMLDialogElement>('menu');

  private select!: (index: number) => void;

  /** changed: the menu was opened or closed */
  constructor(
    specs: Spec[],
    atlas: Atlas,
    private changed: (on: boolean) => void,
  ) {
    const { box } = this,
      cars = models(specs);
    onLanguage(() => {
      $('carcount').textContent = String(cars.length);
      $('cars').replaceChildren(
        ...cars.map(({ name, role, picture, power }) => {
          const item = document.createElement('li'),
            image = document.createElement('img'),
            title = document.createElement('b'),
            about = document.createElement('span'),
            strength = document.createElement('span');
          image.alt = ''; // the name stands beside it
          image.width = 960;
          image.height = 540;
          image.loading = 'lazy'; // not before the menu is opened
          if (picture) image.src = picture;
          else image.hidden = true;
          title.textContent = name;
          about.textContent = role ? t(role) : '';
          strength.textContent = power === null ? '' : `${power.toLocaleString(language())} ${t('hp')}`;
          item.append(image, title, about, strength);
          return item;
        }),
      );
    });
    const tabs = [...box.querySelectorAll<HTMLButtonElement>('[role=tab]')];
    const room = $('maproom'), canvas = $<HTMLCanvasElement>('citysheet');
    let zoom = 1;
    const draw = () => {
      if (!box.open || $('panel2').hidden || !room.clientWidth) return;
      const w = room.clientWidth, h = room.clientHeight;
      const factor = Math.min(zoom, 4096 / (Math.max(w, h) * Math.min(devicePixelRatio || 1, 2)));
      const status = atlas.preview(canvas, [w * factor, h * factor]);
      canvas.hidden = status !== 'ready';
      $('mapstatus').hidden = !canvas.hidden;
      if (status !== 'ready') $('mapstatus').textContent = t(status);
      else {
        canvas.style.width = parseFloat(canvas.style.width) * zoom / factor + 'px';
        canvas.style.height = parseFloat(canvas.style.height) * zoom / factor + 'px';
      }
      $('fitmap').textContent = zoom * 100 + '%';
      $<HTMLButtonElement>('outward').disabled = zoom === 1;
      $<HTMLButtonElement>('inward').disabled = zoom === 4;
    };
    const scale = (next: number) => {
      const x = (room.scrollLeft + room.clientWidth / 2) / room.scrollWidth;
      const y = (room.scrollTop + room.clientHeight / 2) / room.scrollHeight;
      zoom = Math.max(1, Math.min(4, next));
      draw();
      room.scrollLeft = x * room.scrollWidth - room.clientWidth / 2;
      room.scrollTop = y * room.scrollHeight - room.clientHeight / 2;
    };
    $('inward').onclick = () => scale(zoom + .5);
    $('outward').onclick = () => scale(zoom - .5);
    $('fitmap').onclick = () => scale(1);
    atlas.onReady(draw);
    new ResizeObserver(draw).observe(room);
    this.select = index => {
      tabs.forEach((tab, i) => {
        tab.tabIndex = i === index ? 0 : -1;
        tab.setAttribute('aria-selected', String(i === index));
        $('panel' + i).hidden = i !== index;
      });
      draw();
    };
    tabs.forEach((tab, i) => {
      tab.onclick = () => this.select(i);
      tab.onkeydown = e => {
        const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!step) return;
        e.preventDefault();
        const next = (i + step + tabs.length) % tabs.length;
        this.select(next);
        tabs[next].focus();
      };
    });
    box.addEventListener('close', () => {
      zoom = 1;
      canvas.width = canvas.height = 0;
      if (!$('accountmenu').hidden) $('accountbutton').click();
    });
    $('menubutton').hidden = false;
    $('menubutton').addEventListener('click', () => this.open());
    $('menuclose').addEventListener('click', () => box.close());
    box.addEventListener('click', e => {
      const r = box.getBoundingClientRect();
      if (e.target === box && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) box.close(); // beside the menu
    });
    box.addEventListener('close', () => changed(false));
    box.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.code === 'Escape' && e.repeat) e.preventDefault();
    });
    // nothing drives while the menu is open; its own keys, such as Escape and Tab, still work
    addEventListener(
      'keydown',
      e => {
        if (!box.open || (e.target instanceof Node && box.contains(e.target))) return;
        e.stopImmediatePropagation();
        if (e.code === 'Escape' && e.repeat) e.preventDefault(); // the press that opened it is still held
      },
      true,
    );
  }
  get shown() {
    return this.box.open;
  }
  /** e: the press of Escape, which would otherwise close the menu again at once */
  open(e?: KeyboardEvent) {
    e?.preventDefault();
    if (this.box.open) return;
    this.select(0);
    this.box.showModal();
    $('cars').scrollTop = 0;
    this.changed(true);
  }
}
