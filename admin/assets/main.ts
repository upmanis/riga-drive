// The tab "Assets" of the admin pages: a card for every model of the game. admin.js calls open() when somebody goes there for the first time.
import { GROUPS, catalogue, type Card, type Choice, type Option } from './catalogue';
import { Library } from './library';
import { Studio, type Light, type Look3 } from './studio';

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...inside: (Node | string)[]) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...inside);
  return e;
};
const button = (textContent: string, label = textContent) => {
  const b = make('button', { type: 'button', textContent });
  if (label !== textContent) b.setAttribute('aria-label', label);
  return b;
};
const press = (all: Iterable<Element>, on: Element) => {
  for (const b of all) b.setAttribute('aria-pressed', String(b === on));
};
const START: Look3 = { turn: 0.6, tilt: 0.2, zoom: 1 },
  /** for how long after the last change it stays a quick picture, in ms */ CALM = 180;

/** One card: what is chosen on it, from where one looks at it, and whether its picture is still right. */
class Shown {
  readonly el: HTMLElement;
  readonly canvas = make('canvas', { tabIndex: 0 });
  private look = { ...START };
  private note = make('p', { className: 'state', hidden: true });
  private chosen: Record<string, Option>;
  private context: GPUCanvasContext | null = null;
  seen = false;
  /** 2 = needs a new picture, 1 = has a quick one, 0 = done */ stale = 2;
  private touched = 0;
  /** goes up with every change, so that an old picture does not come after a new one */ private turn = 0;

  constructor(
    readonly card: Card,
    private wake: () => void,
  ) {
    this.chosen = Object.fromEntries(card.choices.map(c => [c.key, c.options[0]]));
    const zoom = [button('−', `${card.name}: smaller`), button('+', `${card.name}: larger`)];
    zoom.forEach((b, k) => b.addEventListener('click', () => this.move(0, 0, k ? 1.25 : 0.8)));
    const facts = make('dl', { className: 'facts' });
    for (const [name, value] of card.facts) facts.append(make('div', {}, make('dt', { textContent: name }), make('dd', { textContent: value })));
    this.el = make(
      'article',
      { id: `asset-${card.id}` },
      make('div', { className: 'view' }, this.canvas, this.note, make('div', { className: 'zoom' }, ...zoom)),
      make('h2', { textContent: card.name }),
      make('p', { className: 'note', textContent: card.about }),
      ...card.choices.map(c => this.choice(c)),
      facts,
    );
    this.handle();
  }
  private choice(c: Choice) {
    const now = make('span'),
      name = make('span', { className: 'key', textContent: c.name }),
      row = make('div', { className: c.options[0].swatch ? 'dots' : 'chips' });
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', c.name);
    const tell = (o: Option) => (now.textContent = [o.name, o.note].filter(Boolean).join(', '));
    const all = c.options.map(o => {
      const b = button(o.swatch ? '' : o.name, o.name);
      if (o.swatch) {
        b.className = 'dot';
        b.style.backgroundColor = o.swatch;
      }
      b.title = [o.name, o.note].filter(Boolean).join(', ');
      b.addEventListener('click', () => {
        this.chosen[c.key] = o;
        press(all, b);
        tell(o);
        this.change();
      });
      return b;
    });
    press(all, all[0]);
    tell(c.options[0]);
    row.append(...all);
    return make('div', { className: 'choice' }, make('p', {}, name, ` ${c.options.length} · `, now), row);
  }
  /** turning with mouse, finger and keys */
  private handle() {
    const c = this.canvas;
    c.setAttribute('role', 'slider');
    c.setAttribute('aria-label', `${this.card.name}, turned by`);
    c.setAttribute('aria-valuemin', '0');
    c.setAttribute('aria-valuemax', '360');
    this.say();
    c.addEventListener('pointerdown', e => {
      if (e.button) return;
      c.setPointerCapture(e.pointerId);
      c.classList.add('held');
    });
    c.addEventListener('pointermove', e => {
      if (c.hasPointerCapture(e.pointerId)) this.move(-e.movementX * 0.011, e.movementY * 0.008);
    });
    c.addEventListener('lostpointercapture', () => c.classList.remove('held'));
    c.addEventListener('dblclick', () => this.reset());
    const keys: Record<string, () => void> = {
      ArrowLeft: () => this.move(0.15, 0),
      ArrowRight: () => this.move(-0.15, 0),
      ArrowUp: () => this.move(0, 0.1),
      ArrowDown: () => this.move(0, -0.1),
      '+': () => this.move(0, 0, 1.25),
      '-': () => this.move(0, 0, 0.8),
      Home: () => this.reset(),
    };
    c.addEventListener('keydown', e => {
      if (!keys[e.key] || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      keys[e.key]();
    });
  }
  private say() {
    const turned = Math.round((this.look.turn * 180) / Math.PI);
    this.canvas.setAttribute('aria-valuenow', String(((turned % 360) + 360) % 360));
  }
  private move(turn: number, tilt: number, zoom = 1) {
    const l = this.look;
    l.turn += turn;
    l.tilt = Math.min(1.35, Math.max(0.02, l.tilt + tilt));
    l.zoom = Math.min(6, Math.max(0.6, l.zoom * zoom));
    this.say();
    this.change();
  }
  private reset() {
    this.look = { ...START };
    this.say();
    this.change();
  }
  change() {
    this.stale = 2;
    this.turn++;
    this.touched = performance.now();
    this.wake();
  }
  tell(text: string, failed = false) {
    // read out by screen readers, unlike the passing "Loading…"
    if (failed) this.note.setAttribute('role', 'alert');
    else this.note.removeAttribute('role');
    this.note.textContent = text;
    this.note.hidden = !text;
  }
  /** whether there is something to draw now, or only after a moment of rest */
  due(now: number): 'now' | 'later' | null {
    if (!this.seen || !this.stale) return null;
    return this.stale === 2 || now - this.touched > CALM ? 'now' : 'later';
  }
  async draw(studio: Studio) {
    const turn = this.turn,
      quick = performance.now() - this.touched < CALM,
      c = this.canvas,
      sharp = Math.min(2, devicePixelRatio),
      /* even, because half of it is used too */ [w, h] = [c.clientWidth, c.clientHeight].map(n => Math.max(2, Math.round((n * sharp) / 2) * 2));
    try {
      const scene = this.card.scene(<T>(key: string) => this.chosen[key].value as T);
      if (!this.context) this.tell('Loading…');
      await studio.load(scene);
      if (turn !== this.turn) return; // changed meanwhile: it is still stale
      if (!this.context) {
        this.context = c.getContext('webgpu')!;
        this.context.configure({ device: studio.device, format: studio.format, alphaMode: 'opaque' });
      }
      if (c.width !== w || c.height !== h) Object.assign(c, { width: w, height: h });
      await studio.draw(this.context, w, h, scene, this.look, quick, () => turn === this.turn);
      this.tell('');
      if (turn === this.turn) this.stale = quick ? 1 : 0;
    } catch (e) {
      console.error(e);
      this.tell(`${this.card.name}: ${(e as Error).message}`, true);
      if (turn === this.turn) this.stale = 0; // the next change tries again
    }
  }
}

/** Fills the tab. */
export async function open(root: HTMLElement) {
  const state = make('p', { className: 'note', textContent: 'Loading the models…' });
  state.setAttribute('role', 'status');
  root.replaceChildren(state);
  let library: Library;
  try {
    library = await Library.open();
  } catch (e) {
    state.textContent = `${(e as Error).message}.`;
    throw e;
  }
  let running = false,
    studio: Studio | null = null,
    /** kept here too, because it can be chosen before the studio is ready */ lit: Light = 'day';
  const later = () => {
    if (!running && studio) {
      running = true;
      requestAnimationFrame(work);
    }
  };
  const cards = catalogue(library.list).map(c => new Shown(c, later));
  /** one picture after another; what is being turned comes first */
  async function work() {
    const now = performance.now(),
      held = (c: Shown) => +(c.canvas === document.activeElement),
      due = cards.filter(c => c.due(now) === 'now').sort((a, b) => b.stale - a.stale || held(b) - held(a));
    if (due.length) {
      await due[0].draw(studio!);
      await studio!.device.queue.onSubmittedWorkDone();
    }
    running = false;
    if (cards.some(c => c.due(performance.now()))) later();
  }

  const grid = make('div', { className: 'cards' }, ...cards.map(c => c.el)),
    groups = make('div', { className: 'pick' }),
    lights = make('div', { className: 'pick' }),
    pick = (into: HTMLElement, label: string, names: [string, () => void][]) => {
      into.setAttribute('role', 'group');
      into.setAttribute('aria-label', label);
      const all = names.map(([name, go]) => {
        const b = button(name);
        b.addEventListener('click', () => {
          press(all, b);
          go();
        });
        return b;
      });
      press(all, all[0]);
      into.append(...all);
    };
  const only = (g: string | null) => () => {
    for (const c of cards) c.el.hidden = !!g && c.card.group !== g;
  };
  pick(groups, 'Kind of asset', [
    [`All ${cards.length}`, only(null)],
    ...GROUPS.map(g => [`${g} ${cards.filter(c => c.card.group === g).length}`, only(g)] as [string, () => void]),
  ]);
  const light = (l: Light) => () => {
    lit = l;
    studio?.setLight(l);
    for (const c of cards) c.change();
  };
  pick(lights, 'Light', [
    ['Day', light('day')],
    ['Night', light('night')],
  ]);
  state.textContent = 'Preparing the graphics…';
  root.replaceChildren(make('div', { className: 'row' }, groups, lights), state, grid);

  const watch = new IntersectionObserver(
    l => {
      for (const { target, isIntersecting } of l) cards.find(c => c.canvas === target)!.seen = isIntersecting;
      later();
    },
    { rootMargin: '200px' },
  );
  const sizes = new ResizeObserver(l => {
    for (const { target } of l) cards.find(c => c.canvas === target)!.change();
  });
  try {
    studio = await Studio.open(library, f => (state.textContent = `Preparing the graphics… ${Math.round(f * 100)} %`));
  } catch (e) {
    console.error(e);
    state.textContent = `${(e as Error).message}. The lists below are complete without it.`;
    return;
  }
  studio.setLight(lit);
  state.textContent = 'Drag a model to turn it, or use the arrow keys. A double click turns it back.';
  void studio.gone.then(() => {
    studio = null;
    state.textContent = 'The connection to the graphics card was lost. Load the page again.';
  });
  for (const c of cards) {
    watch.observe(c.canvas);
    sizes.observe(c.canvas);
  }
}
