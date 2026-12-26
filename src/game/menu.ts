// The menu of key Escape. The game waits while it is open. It has the settings, such as the police chase, and lists every
// car of the game: the player's own and each model in traffic.
import { language, onLanguage, t, type Text } from '../language';
import { FLEET, type Spec } from '../traffic';
import { PROFILES, type Profile } from '../vehicles';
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
  testarossa: ['Ferrari Testarossa'],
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

  /** changed: the menu was opened or closed */
  constructor(
    specs: Spec[],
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
    $('menubutton').hidden = false; // on touch screens, which have no Escape
    $('menubutton').addEventListener('click', () => this.open());
    $('menuclose').addEventListener('click', () => box.close());
    box.addEventListener('click', e => {
      if (e.target === box) box.close(); // beside the menu
    });
    box.addEventListener('close', () => changed(false));
    // nothing drives while the menu is open; its own keys, such as Escape and Tab, still work
    addEventListener(
      'keydown',
      e => {
        if (!box.open) return;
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
    this.box.showModal();
    $('cars').scrollTop = 0;
    this.changed(true);
  }
}
