// The admin page. Text from the server is only ever put in as text, never as HTML.
const $ = id => document.getElementById(id),
  SVG = 'http://www.w3.org/2000/svg';
const make = (tag, props = {}, ...inside) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...inside);
  return e;
};
const draw = (tag, at = {}, text) => {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(at)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  return e;
};
const number = (n, digits = 0) => n.toLocaleString('en-GB', { maximumFractionDigits: digits }),
  few = n => number(n, n < 10 ? 1 : 0),
  hours = s => s / 3600,
  km = m => m / 1000,
  time = s => (s < 3600 ? `${Math.round(s / 60)} min` : `${few(hours(s))} h`),
  date = (d, year) =>
    new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/Riga', ...(year ? { year: 'numeric' } : {}) }),
  sum = (days, f) => days.reduce((n, d) => n + f(d), 0);

async function ask(path) {
  const r = await fetch(path);
  if (!r.ok) throw new Error(`The server answered ${r.status}`);
  return r.json();
}
/** Shows what went wrong instead of leaving old numbers without a word. */
async function doing(work) {
  $('wrong').hidden = true;
  try {
    await work();
  } catch (e) {
    $('wrong').textContent = `The numbers could not be loaded. ${e.message}. Reload the page to try again; you may have to log in again.`;
    $('wrong').hidden = false;
  }
}

// ---------- charts ----------
const CHARTS = [
  { title: 'Players a day', value: d => d.players, unit: n => (n === 1 ? 'player' : 'players') },
  { title: 'New accounts a day', value: d => d.joined, unit: n => (n === 1 ? 'new account' : 'new accounts') },
  { title: 'Hours played a day', value: d => hours(d.seconds), unit: () => 'h', part: true },
  { title: 'Kilometres driven a day', value: d => km(d.metres), unit: () => 'km', part: true },
];
/** a round number at or above n, for the top of the axis; people come in whole numbers */
const top = (n, part) => {
  if (!part && n <= 2) return 2;
  if (!n) return 1;
  const p = 10 ** Math.floor(Math.log10(n));
  return [1, 2, 3, 4, 5, 6, 8, 10].map(k => k * p).find(k => k >= n && (part || k % 2 === 0));
};
function chart({ title, value, unit, part }, days, width) {
  const H = 180,
    L = 44,
    B = H - 22,
    T = 8,
    W = width - L,
    max = top(Math.max(...days.map(value)), part),
    svg = draw('svg', { viewBox: `0 0 ${width} ${H}`, role: 'group', 'aria-label': title }),
    step = W / days.length,
    wide = Math.max(2, Math.min(24, step - 2));
  for (const v of [0, max / 2, max]) {
    const y = B - (v / max) * (B - T);
    svg.append(draw('line', { class: 'grid', x1: L, x2: width, y1: y, y2: y }), draw('text', { x: L - 8, y: y + 4, 'text-anchor': 'end' }, number(v, 2)));
  }
  const every = Math.ceil(days.length / Math.min(6, Math.floor(W / 80)));
  days.forEach((d, i) => {
    const v = value(d),
      x = L + i * step + (step - wide) / 2,
      h = (v / max) * (B - T),
      r = Math.min(4, wide / 2, h),
      says = `${date(d.day)}: ${number(v, part ? 1 : 0)} ${unit(v)}`,
      g = draw('g', { tabindex: i === days.length - 1 ? 0 : -1, role: 'img', 'aria-label': says });
    g.append(draw('rect', { class: 'hit', x: L + i * step, y: T, width: step, height: B - T }));
    if (h > 0) g.append(draw('path', { class: 'bar', d: `M${x} ${B}v${r - h}q0 ${-r} ${r} ${-r}h${wide - 2 * r}q${r} 0 ${r} ${r}v${h - r}z` }));
    for (const on of ['pointerenter', 'focus']) g.addEventListener(on, () => tip(g, says));
    for (const off of ['pointerleave', 'blur']) g.addEventListener(off, () => ($('tip').hidden = true));
    svg.append(g);
    // the last day always has its date
    const side = i === days.length - 1 && step < 40 ? 'end' : 'middle';
    if ((days.length - 1 - i) % every === 0) svg.append(draw('text', { x: L + (i + 0.5) * step, y: H - 4, 'text-anchor': side }, date(d.day)));
  });
  // one stop for the Tab key in each chart, and the arrows go from day to day
  svg.addEventListener('keydown', e => {
    const all = [...svg.querySelectorAll('g')],
      next = all[all.indexOf(document.activeElement) + { ArrowLeft: -1, ArrowRight: 1 }[e.key]];
    if (!next) return;
    e.preventDefault();
    for (const g of all) g.setAttribute('tabindex', g === next ? 0 : -1);
    next.focus();
  });
  return svg;
}
function tip(of, text) {
  const t = $('tip'),
    b = of.getBoundingClientRect();
  t.textContent = text;
  t.hidden = false;
  t.style.left = `${Math.max(8, Math.min(innerWidth - t.offsetWidth - 8, b.x + b.width / 2 - t.offsetWidth / 2))}px`;
  t.style.top = `${Math.max(8, b.y - t.offsetHeight - 4)}px`;
}

// ---------- the period ----------
let shown = null,
  range = 30;
function charts() {
  if (!shown) return;
  $('charts').replaceChildren(...CHARTS.map(c => make('figure', {}, make('figcaption', { textContent: c.title }))));
  const width = $('charts').firstChild.clientWidth - 32;
  [...$('charts').children].forEach((f, i) => f.append(chart(CHARTS[i], shown.days, width)));
}
const pair = (name, ...values) => make('div', {}, make('dt', { textContent: name }), ...values.map(v => make('dd', { textContent: v })));
const table = (heads, rows) => [
  make('thead', {}, make('tr', {}, ...heads.map(h => make('th', { scope: 'col', textContent: h })))),
  make('tbody', {}, ...rows.map(line)),
];
const line = cells => make('tr', {}, ...cells.map(c => make('td', {}, c)));
const NAMES = {
  language: ['Language', { en: 'English', lv: 'Latvian' }],
  sky: ['Time and weather', { live: 'Real time', custom: 'Custom' }],
  cars: ['Other cars', { 0: 'Off', 1: 'On' }],
};
let turn = 0;
const period = days =>
  doing(async () => {
    const mine = ++turn;
    range = days;
    for (const b of $('range').children) b.setAttribute('aria-pressed', String(+b.dataset.days === days));
    const o = await ask(`/api/overview?days=${days}`);
    if (mine !== turn) return; // another period was chosen meanwhile
    shown = o;
    $('who').textContent = `Logged in as ${o.who}`;
    $('tiles').replaceChildren(
      pair('Accounts in total', number(o.accounts)),
      pair('New accounts', number(sum(o.days, d => d.joined))),
      pair('Active players', number(o.active)),
      pair('Visits', number(sum(o.days, d => d.visits))),
      pair('Time played', time(sum(o.days, d => d.seconds))),
      pair('Distance driven', `${few(km(sum(o.days, d => d.metres)))} km`),
    );
    charts();
    $('days').replaceChildren(
      ...table(
        ['Day', 'Players', 'New accounts', 'Visits', 'Time played', 'Distance'],
        o.days.toReversed().map(d => [date(d.day, true), number(d.players), number(d.joined), number(d.visits), time(d.seconds), `${few(km(d.metres))} km`]),
      ),
    );
    $('choices').replaceChildren(
      ...Object.entries(NAMES).map(([key, [name, values]]) => {
        const rows = o.settings.filter(s => s.key === key);
        return pair(name, ...(rows.length ? rows.map(s => `${values[s.value] ?? s.value}: ${number(s.n)}`) : ['Nobody has chosen yet']));
      }),
    );
  });

// ---------- the players ----------
let list = 0;
const more = fresh =>
  doing(async () => {
    if (fresh) $('more').hidden = true; // the old list must not go on in the new order
    const mine = ++list,
      body = $('players').tBodies[0],
      from = fresh || !body ? 0 : body.rows.length,
      r = await ask(`/api/players?sort=${$('sort').value}&from=${from}`);
    if (mine !== list) return;
    const rows = r.players.map(p => {
      const show = make('button', { type: 'button', textContent: 'Show' });
      show.setAttribute('aria-label', `Show the email address of player ${p.id.slice(0, 6)}`);
      show.addEventListener('click', () =>
        doing(async () => {
          show.replaceWith((await ask(`/api/email?id=${encodeURIComponent(p.id)}`)).email);
        }),
      );
      const last = p.last ? date(p.last, true) : 'Not yet',
        far = `${few(km(p.metres))} km`;
      return [p.id.slice(0, 6), show, date(p.joined, true), last, number(p.days), number(p.visits), time(p.seconds), far];
    });
    if (from) body.append(...rows.map(line));
    else $('players').replaceChildren(...table(['Player', 'Email', 'Joined', 'Last played', 'Days', 'Visits', 'Time played', 'Distance'], rows));
    if (!from && !rows.length) $('players').replaceChildren(make('caption', { textContent: 'There are no accounts yet.' }));
    $('more').hidden = !r.more;
  });

for (const b of $('range').children) b.addEventListener('click', () => period(+b.dataset.days));
$('sort').addEventListener('change', () => more(true));
$('more').addEventListener('click', () => more(false));
let wait = 0;
addEventListener('resize', () => {
  clearTimeout(wait);
  wait = setTimeout(charts, 150);
});

// ---------- the tabs, each filled when it is opened for the first time ----------
const TABS = {
  '#players': ['stats', () => Promise.all([period(range), more(true)])],
  '#assets': [
    'assets',
    async () => {
      try {
        await (await import('/assets/app.js')).open($('assets'));
      } catch (e) {
        console.error(e);
        if (!$('assets').children.length) $('assets').append(make('p', { textContent: 'The assets could not be loaded. Load the page again.' }));
      }
    },
  ],
};
const filled = new Set();
function tab() {
  const now = TABS[location.hash] ? location.hash : '#players';
  for (const [hash, [id]] of Object.entries(TABS)) {
    $(id).hidden = hash !== now;
    const link = document.querySelector(`nav a[href="${hash}"]`);
    if (hash === now) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  document.querySelector('header').classList.toggle('broad', now === '#assets');
  if (!filled.has(now)) {
    filled.add(now);
    void TABS[now][1]();
  } else if (now === '#players') charts(); // the window may have another size now
}
addEventListener('hashchange', tab);
tab();
