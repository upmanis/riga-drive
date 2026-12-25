import { forget, onChoice, receive, saved, setting, settled, unsaved, type Shared } from './settings';
import { inLatvia, language, onLanguage, t } from './language';
import { Played, type Distances } from './played';
// Signing in with Google, and the player's settings on the server: worker/ and "Accounts" in README.md. Nobody plays without signing in. Only where that
// is not possible at all, as with `npm run dev` or before a copy of the site has its secrets, the game starts at once.
const $ = (id: string) => document.getElementById(id)!,
  box = $('account'),
  button = $('accountbutton'),
  menu = $('accountmenu'),
  gate = $('gate');
type Me = {
  signIn: boolean;
  latvia?: boolean;
  player: { id: string; name: string | null; email: string; settings: Partial<Record<Shared, string>>; distances: Distances } | null;
};
/** who this page believes is playing. The server compares it, because another tab may have signed in somebody else meanwhile */
let player: string | null = null;
class Refused extends Error {
  constructor(
    path: string,
    readonly status: number,
  ) {
    super(`${path} (${status})`);
  }
}
/** nobody is signed in any more, or somebody else */
const stranger = (e: unknown) => e instanceof Refused && (e.status === 401 || e.status === 409);
const call = async (method: string, path: string, body?: unknown, keepalive = false) => {
  const r = await fetch(path, {
    method,
    keepalive,
    signal: AbortSignal.timeout(15e3),
    headers: { ...(player ? { 'X-Player': player } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) throw new Refused(path, r.status);
  return r.json();
};
let told: Parameters<typeof t>[0] | null = null;
const tell = (s: typeof told) => {
  told = s;
  const note = $(gate.hidden ? 'accountnote' : 'gatenote');
  note.hidden = !s;
  if (s) note.textContent = t(s);
};
onLanguage(() => tell(told));

let timer = 0,
  sending = false;
/** Sends the new choices, one request after the other, so that an older one cannot arrive last. What does not arrive is sent with the next choice or visit. */
async function send() {
  if (sending) return; // it will see the newest choices itself
  sending = true;
  try {
    while (player) {
      const sent: Partial<Record<Shared, string>> = {};
      for (const k of unsaved()) {
        const v = setting(k);
        if (v !== null) sent[k] = v;
      }
      if (!Object.keys(sent).length) break;
      await call('PUT', '/api/settings', sent);
      saved(sent);
    }
  } catch (e) {
    console.warn((e as Error).message);
    if (stranger(e)) {
      player = null;
      if ((e as Refused).status === 409) forget(); // these were choices of somebody else
      void begin();
    }
  }
  sending = false;
}
/** a moment after the last choice */
const save = (wait = 1500) => {
  if (!player) return;
  clearTimeout(timer);
  timer = window.setTimeout(send, wait);
};
onChoice(save);

/** what main.ts counts */
export const played = new Played();
/** Sends how much was played since the last time. leaving: the page may be gone before the answer comes. */
async function report(leaving = false) {
  const r = player && played.take();
  if (!r) return;
  try {
    played.arrived(r, (await call('POST', '/api/stats', r, leaving)).distances);
  } catch (e) {
    console.warn((e as Error).message);
    if (!stranger(e)) return played.back(r);
    player = null;
    void begin();
  }
}
setInterval(report, 60e3);
/** metres as kilometres, the finer the shorter */
const km = (m: number) => {
  const digits = m < 1e4 ? 2 : m < 1e5 ? 1 : 0;
  return `${(m / 1000).toLocaleString(language(), { minimumFractionDigits: digits, maximumFractionDigits: digits })} km`;
};
const write = (id: string, s: string) => {
  if ($(id).textContent !== s) $(id).textContent = s;
};
/** The kilometres: of this session over the picture, by car or on foot as the player is now, and all of them in the menu. */
function distances() {
  $('trip').hidden = !played.on;
  if (!played.on) return;
  const { session, total } = played.distances;
  write('tripcar', km(session.driven));
  write('tripfoot', km(session.walked));
  if (menu.hidden) return;
  write('sessioncar', km(session.driven));
  write('sessionfoot', km(session.walked));
  write('totalcar', km(total.driven));
  write('totalfoot', km(total.walked));
}
setInterval(distances, 500);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) void report(true);
});

let inside = false,
  enter = () => {};
/** Resolves when this visitor may play. main.ts waits for it before it loads the city. */
export const entry = new Promise<void>(ok => {
  enter = () => {
    inside = true;
    ok();
  };
});
/** Shows the way in instead of the game. dead: the server does not answer, so there is nothing to sign in to. */
function shut(dead: boolean) {
  gate.hidden = false;
  $('load').classList.add('gate');
  $('gatetext').hidden = $('signin').hidden = dead;
  $('again').hidden = !dead;
  if (dead) tell('Signing in is not possible right now. Check your connection and try again.');
}
$('again').addEventListener('click', () => location.reload());

async function begin() {
  let me: Me;
  try {
    me = await call('GET', '/api/me');
  } catch (e) {
    if (inside) return;
    // no server part here: the address is not known, or answers with the page of the game
    return e instanceof SyntaxError || (e instanceof Refused && e.status === 404) ? enter() : shut(true);
  }
  settled();
  if (me.latvia) inLatvia();
  if (!me.signIn) return enter();
  const p = me.player;
  player = p?.id ?? null;
  played.start(!!p, p?.distances);
  if (!p && inside) return location.reload(); // signed out in another tab, or after 60 days: back to the way in
  box.hidden = !p;
  button.classList.toggle('in', !!p);
  if (p) {
    $('accountname').textContent = p.name;
    $('accountname').hidden = !p.name;
    $('accountmail').textContent = p.email;
    receive(p.settings);
    save(0);
    enter();
  } else shut(false);
  const u = new URL(location.href);
  if (u.searchParams.has('signin')) {
    u.searchParams.delete('signin');
    u.searchParams.delete('error');
    u.searchParams.delete('error_description');
    history.replaceState(null, '', u);
    if (!p) tell('Signing in did not work. Please try again.');
  }
}

const open = (on: boolean) => {
  menu.hidden = !on;
  distances();
  button.setAttribute('aria-expanded', String(on));
  tell(null);
  ask(false);
  if (on) dispatchEvent(new Event('handsoff')); // a key that is held down would go on driving
  if (on) menu.querySelector<HTMLElement>('button')?.focus();
  else if (box.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
}; // give the keys back to the car
/** Deleting is asked twice. */ const ask = (on: boolean) => {
  $('deleteask').hidden = !on;
  $('accountdelete').hidden = on;
};
const doing = (id: string, work: () => Promise<void>) =>
  $(id).addEventListener('click', async () => {
    const b = $(id) as HTMLButtonElement;
    b.disabled = true;
    tell(null);
    try {
      await work();
    } catch (e) {
      console.warn((e as Error).message);
      if (stranger(e)) {
        ask(false);
        await begin();
      }
      tell('That did not work. Please try again.');
    }
    b.disabled = false;
  });
doing('signin', async () => {
  const here = location.pathname + location.search,
    bad = new URL(location.href);
  bad.searchParams.set('signin', 'failed');
  const { url } = await call('POST', '/api/auth/sign-in/social', { provider: 'google', callbackURL: here, errorCallbackURL: bad.pathname + bad.search });
  location.assign(url);
  await new Promise(() => {}); /* until the page has gone */
});
doing('signout', async () => {
  await report();
  await call('POST', '/api/auth/sign-out', {});
  forget();
  location.reload();
});
doing('deleteyes', async () => {
  await call('DELETE', '/api/me');
  forget();
  location.reload();
});
$('accountdelete').addEventListener('click', () => {
  ask(true);
  $('deleteno').focus();
});
$('deleteno').addEventListener('click', () => {
  ask(false);
  $('accountdelete').focus();
});
button.addEventListener('click', () => open(!!menu.hidden));
box.addEventListener('keydown', e => {
  if (menu.hidden) {
    if (e.code === 'Enter' || e.code === 'Space') e.stopPropagation();
    return;
  }
  if (e.metaKey || e.ctrlKey) return;
  e.stopPropagation();
  /* nothing drives while the menu is open */ if (e.code === 'Escape') open(false); // without the focus on the button: Space, the handbrake, would press it
});
addEventListener('pointerdown', e => {
  if (!menu.hidden && !box.contains(e.target as Node)) open(false);
});
void begin();
